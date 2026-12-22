import { Component, ElementRef, NgZone, OnDestroy, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import type * as THREE_NS from 'three';
import { MotionService } from '../motion/motion.service';

export interface SceneProduct {
  name: string;
  price: number;
  image: string;
}

type Three = typeof THREE_NS;
type DeviceKey = 'laptops' | 'smartphones' | 'accessories';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/**
 * Real-time WebGL scene: a laptop running the ShopCloud storefront, a phone showing a product page and
 * a smartwatch, lit by a studio environment. Devices float, follow the mouse and can be clicked.
 * three.js is loaded lazily so it never weighs on the first page load.
 */
@Component({
  selector: 'app-device-scene',
  template: `
    <canvas #canvas [class.ready]="ready()" aria-hidden="true"></canvas>
    @if (failed()) {
      <div class="fallback"><ng-content /></div>
    }
    @if (hint() && ready()) {
      <div class="hint">Move your mouse · click a device to shop</div>
    }
  `,
  styles: `
    :host { position: relative; display: block; width: 100%; height: 100%; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; opacity: 0; transition: opacity 1.2s var(--ease); touch-action: pan-y; }
    canvas.ready { opacity: 1; }
    .fallback { position: absolute; inset: 0; }
    .hint {
      position: absolute; left: 50%; bottom: 6px; transform: translateX(-50%); font-size: 0.74rem; letter-spacing: 0.08em;
      text-transform: uppercase; color: var(--c-muted); white-space: nowrap; animation: hint-in 1s 2.2s both var(--ease);
    }
    @keyframes hint-in { from { opacity: 0; transform: translate(-50%, 8px); } }
    @media (max-width: 900px) { .hint { display: none; } }
  `,
})
export class DeviceScene implements OnDestroy {
  readonly variant = input<'hero' | 'login'>('hero');
  readonly products = input<SceneProduct[]>([]);
  readonly hint = input(false);
  readonly pick = output<DeviceKey>();

  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private host = inject(ElementRef<HTMLElement>);
  private zone = inject(NgZone);
  private motion = inject(MotionService);

  protected ready = signal(false);
  protected failed = signal(false);

  private disposers: (() => void)[] = [];
  private destroyed = false;

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => this.init().catch(() => this.failed.set(true))));
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.disposers.forEach((d) => d());
  }

  private async init() {
    const THREE: Three = await import('three');
    const { RoundedBoxGeometry } = await import('three/examples/jsm/geometries/RoundedBoxGeometry.js');
    const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
    const { gsap } = await import('gsap');
    if (this.destroyed) return;

    const canvas = this.canvas().nativeElement;
    let renderer: THREE_NS.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      this.failed.set(true);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const login = this.variant() === 'login';
    camera.position.set(0, login ? 0.4 : 0.2, login ? 12.5 : 11);

    scene.add(new THREE.AmbientLight(0xffffff, 0.25));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(3, 5, 6);
    scene.add(key);
    const violet = new THREE.PointLight(0x8b7bff, 60, 30);
    violet.position.set(-5, 2, 4);
    scene.add(violet);
    const cyan = new THREE.PointLight(0x22d3ee, 45, 30);
    cyan.position.set(5, -3, 3);
    scene.add(cyan);

    const disposables: { dispose(): void }[] = [envTex, pmrem];
    const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

    // ---------- helpers ----------
    const roundedPlane = (w: number, h: number, r: number) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2 + r, -h / 2);
      s.lineTo(w / 2 - r, -h / 2);
      s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      s.lineTo(w / 2, h / 2 - r);
      s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      s.lineTo(-w / 2 + r, h / 2);
      s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      s.lineTo(-w / 2, -h / 2 + r);
      s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
      const g = new THREE.ShapeGeometry(s, 8);
      const pos = g.attributes['position'];
      const uv = g.attributes['uv'];
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
      return track(g);
    };
    const canvasTexture = (w: number, h: number) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const tex = track(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      return { c, ctx: c.getContext('2d')!, tex };
    };
    const screenMat = (tex: THREE_NS.Texture) => track(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const metal = (color: string, roughness = 0.3) =>
      track(new THREE.MeshPhysicalMaterial({ color, metalness: 0.92, roughness, clearcoat: 1, clearcoatRoughness: 0.18 }));
    const blackGlass = track(new THREE.MeshPhysicalMaterial({ color: '#050507', metalness: 0.2, roughness: 0.06, clearcoat: 1 }));

    const products = this.products();
    const images = await Promise.all(
      products.slice(0, 6).map(
        (p) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = p.image;
          })
      )
    );
    await document.fonts?.ready;
    if (this.destroyed) return;
    const font = (size: number, weight = 600, family = 'Space Grotesk Variable') => `${weight} ${size}px '${family}', 'Segoe UI', sans-serif`;

    const fitImage = (ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, x: number, y: number, w: number, h: number) => {
      if (!img) return;
      const s = Math.min(w / img.width, h / img.height);
      ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
    };
    const studio = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
      const g = ctx.createRadialGradient(x + w / 2, y + h * 0.4, 10, x + w / 2, y + h / 2, Math.max(w, h) * 0.7);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#e6e8ef');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
    };
    const gradient = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, '#8b7bff');
      g.addColorStop(0.5, '#5b8cff');
      g.addColorStop(1, '#22d3ee');
      return g;
    };

    // ---------- laptop: the storefront ----------
    const laptopScreen = canvasTexture(1600, 1000);
    {
      const { ctx } = laptopScreen;
      const bg = ctx.createLinearGradient(0, 0, 1600, 1000);
      bg.addColorStop(0, '#0c0b1a');
      bg.addColorStop(1, '#07070d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1600, 1000);
      const glow = ctx.createRadialGradient(1300, 120, 10, 1300, 120, 700);
      glow.addColorStop(0, 'rgba(139,123,255,0.45)');
      glow.addColorStop(1, 'rgba(139,123,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1600, 1000);
      // header
      ctx.fillStyle = gradient(ctx, 60, 40, 110, 90);
      ctx.beginPath();
      ctx.roundRect(60, 40, 54, 54, 14);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = font(34, 800);
      ctx.fillText('S', 77, 79);
      ctx.font = font(36, 600);
      ctx.fillText('ShopCloud', 132, 80);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.roundRect(420, 42, 560, 50, 25);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = font(22, 400, 'Inter Variable');
      ctx.fillText('Search iPhone, MacBook, AirPods…', 450, 75);
      ['Home', 'Shop', 'Cart'].forEach((t, i) => {
        ctx.fillStyle = i === 0 ? '#c4bcff' : 'rgba(255,255,255,0.8)';
        ctx.font = font(24, 500, 'Inter Variable');
        ctx.fillText(t, 1160 + i * 120, 75);
      });
      // hero copy
      ctx.fillStyle = '#c4bcff';
      ctx.font = font(20, 600, 'Inter Variable');
      ctx.fillText('NEW SEASON · UP TO 20% OFF', 60, 190);
      ctx.fillStyle = '#fff';
      ctx.font = font(76, 650);
      ctx.fillText('The latest tech,', 60, 280);
      ctx.fillStyle = gradient(ctx, 60, 300, 700, 360);
      ctx.fillText('beautifully priced.', 60, 365);
      ctx.fillStyle = gradient(ctx, 60, 410, 330, 470);
      ctx.beginPath();
      ctx.roundRect(60, 410, 250, 64, 32);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = font(24, 600, 'Inter Variable');
      ctx.fillText('Shop now  →', 102, 450);
      // product tiles
      const tiles = products.slice(1, 5);
      tiles.forEach((p, i) => {
        const x = 60 + i * 375;
        const y = 540;
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.beginPath();
        ctx.roundRect(x, y, 345, 420, 26);
        ctx.fill();
        studio(ctx, x + 14, y + 14, 317, 260, 18);
        fitImage(ctx, images[i + 1], x + 44, y + 34, 257, 220);
        ctx.fillStyle = '#fff';
        ctx.font = font(24, 600, 'Inter Variable');
        const name = p.name.length > 24 ? p.name.slice(0, 23) + '…' : p.name;
        ctx.fillText(name, x + 22, y + 322);
        ctx.fillStyle = '#c4bcff';
        ctx.font = font(28, 650);
        ctx.fillText(inr.format(p.price), x + 22, y + 370);
        ctx.fillStyle = gradient(ctx, x + 250, y + 340, x + 320, y + 390);
        ctx.beginPath();
        ctx.roundRect(x + 250, y + 340, 72, 44, 22);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = font(30, 500, 'Inter Variable');
        ctx.fillText('+', x + 277, y + 372);
      });
      laptopScreen.tex.needsUpdate = true;
    }

    const laptop = new THREE.Group();
    {
      const alu = metal('#9a9caa', 0.34);
      const base = new THREE.Mesh(track(new RoundedBoxGeometry(3.4, 0.1, 2.25, 4, 0.05)), alu);
      laptop.add(base);
      const deck = new THREE.Mesh(roundedPlane(2.9, 1.0, 0.06), track(new THREE.MeshStandardMaterial({ color: '#16161d', roughness: 0.7 })));
      deck.rotation.x = -Math.PI / 2;
      deck.position.set(0, 0.051, -0.3);
      laptop.add(deck);
      // keys
      const keyGeo = track(new THREE.PlaneGeometry(0.17, 0.15));
      const keyMat = track(new THREE.MeshStandardMaterial({ color: '#0a0a0f', roughness: 0.5 }));
      const keys = new THREE.InstancedMesh(keyGeo, keyMat, 14 * 5);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      let k = 0;
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 14; c++)
          keys.setMatrixAt(k++, m.compose(new THREE.Vector3(-1.3 + c * 0.2, 0.053, -0.7 + r * 0.19), q, new THREE.Vector3(1, 1, 1)));
      laptop.add(keys);
      const pad = new THREE.Mesh(roundedPlane(1.1, 0.62, 0.06), track(new THREE.MeshStandardMaterial({ color: '#7f8190', metalness: 0.6, roughness: 0.25 })));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(0, 0.052, 0.62);
      laptop.add(pad);

      const hinge = new THREE.Group();
      hinge.position.set(0, 0.05, -1.1);
      const lid = new THREE.Mesh(track(new RoundedBoxGeometry(3.4, 2.2, 0.07, 4, 0.035)), alu);
      lid.position.y = 1.1;
      hinge.add(lid);
      const bezel = new THREE.Mesh(roundedPlane(3.3, 2.1, 0.08), blackGlass);
      bezel.position.set(0, 1.1, 0.037);
      hinge.add(bezel);
      const screen = new THREE.Mesh(roundedPlane(3.12, 1.95, 0.03), screenMat(laptopScreen.tex));
      screen.position.set(0, 1.12, 0.039);
      hinge.add(screen);
      hinge.rotation.x = -0.22;
      laptop.add(hinge);
    }

    // ---------- phone: a product page ----------
    const phoneScreen = canvasTexture(720, 1520);
    {
      const { ctx } = phoneScreen;
      const p = products[0];
      const bg = ctx.createLinearGradient(0, 0, 720, 1520);
      bg.addColorStop(0, '#1b1640');
      bg.addColorStop(1, '#071a24');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 720, 1520);
      ctx.fillStyle = '#fff';
      ctx.font = font(34, 600, 'Inter Variable');
      ctx.fillText('9:41', 70, 80);
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.roundRect(260, 34, 200, 58, 29);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = font(40, 600);
      ctx.fillText('ShopCloud', 60, 190);
      studio(ctx, 50, 240, 620, 640, 44);
      fitImage(ctx, images[0], 100, 280, 520, 560);
      if (p) {
        ctx.fillStyle = '#c4bcff';
        ctx.font = font(26, 600, 'Inter Variable');
        ctx.fillText('FEATURED', 60, 960);
        ctx.fillStyle = '#fff';
        ctx.font = font(54, 650);
        ctx.fillText(p.name.length > 18 ? p.name.slice(0, 17) + '…' : p.name, 60, 1035);
        ctx.fillStyle = gradient(ctx, 60, 1060, 500, 1120);
        ctx.font = font(62, 700);
        ctx.fillText(inr.format(p.price), 60, 1120);
      }
      ctx.fillStyle = '#fbbf24';
      ctx.font = font(36, 400, 'Inter Variable');
      ctx.fillText('★★★★★', 60, 1190);
      ctx.fillStyle = gradient(ctx, 60, 1300, 660, 1400);
      ctx.beginPath();
      ctx.roundRect(60, 1290, 600, 110, 55);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = font(38, 600, 'Inter Variable');
      ctx.textAlign = 'center';
      ctx.fillText('Add to cart', 360, 1358);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.roundRect(260, 1470, 200, 10, 5);
      ctx.fill();
      phoneScreen.tex.needsUpdate = true;
    }
    const phone = new THREE.Group();
    {
      const body = new THREE.Mesh(track(new RoundedBoxGeometry(1.0, 2.08, 0.11, 6, 0.13)), metal('#5b4fb0', 0.26));
      phone.add(body);
      const front = new THREE.Mesh(roundedPlane(0.97, 2.05, 0.12), blackGlass);
      front.position.z = 0.056;
      phone.add(front);
      const screen = new THREE.Mesh(roundedPlane(0.92, 1.98, 0.1), screenMat(phoneScreen.tex));
      screen.position.z = 0.058;
      phone.add(screen);
      // camera bump on the back
      const bump = new THREE.Mesh(track(new RoundedBoxGeometry(0.46, 0.46, 0.05, 4, 0.08)), metal('#4a3f96', 0.2));
      bump.position.set(-0.2, 0.7, -0.075);
      phone.add(bump);
      const lensGeo = track(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 32));
      const lensMat = track(new THREE.MeshPhysicalMaterial({ color: '#08080c', metalness: 0.5, roughness: 0.05, clearcoat: 1 }));
      [[-0.3, 0.8], [-0.1, 0.7], [-0.3, 0.6]].forEach(([x, y]) => {
        const lens = new THREE.Mesh(lensGeo, lensMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(x, y, -0.11);
        phone.add(lens);
      });
    }

    // ---------- watch ----------
    const watchScreen = canvasTexture(400, 480);
    const drawWatch = (t: number) => {
      const { ctx } = watchScreen;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 400, 480);
      const rings: [string, number, number][] = [['#fb3a6b', 150, 0.82], ['#a3ff3a', 118, 0.64], ['#22d3ee', 86, 0.9]];
      ctx.lineCap = 'round';
      for (const [color, r, pct] of rings) {
        ctx.lineWidth = 26;
        ctx.strokeStyle = color + '33';
        ctx.beginPath();
        ctx.arc(200, 250, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.beginPath();
        const grow = Math.min(1, t / 2.2);
        ctx.arc(200, 250, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct * grow);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff';
      ctx.font = font(44, 600);
      ctx.textAlign = 'center';
      ctx.fillText('10:09', 200, 266);
      ctx.textAlign = 'left';
      watchScreen.tex.needsUpdate = true;
    };
    drawWatch(this.motion.reduced ? 10 : 0);
    const watch = new THREE.Group();
    {
      const gold = metal('#d9c2a0', 0.28);
      const body = new THREE.Mesh(track(new RoundedBoxGeometry(0.86, 1.02, 0.28, 6, 0.16)), gold);
      watch.add(body);
      const face = new THREE.Mesh(roundedPlane(0.78, 0.94, 0.15), blackGlass);
      face.position.z = 0.141;
      watch.add(face);
      const screen = new THREE.Mesh(roundedPlane(0.7, 0.84, 0.12), screenMat(watchScreen.tex));
      screen.position.z = 0.143;
      watch.add(screen);
      const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 24)), gold);
      crown.rotation.z = Math.PI / 2;
      crown.position.set(0.47, 0.18, 0);
      watch.add(crown);
      const band = track(new THREE.MeshStandardMaterial({ color: '#c9a98a', roughness: 0.85 }));
      const strapGeo = track(new RoundedBoxGeometry(0.66, 0.9, 0.06, 4, 0.03));
      const top = new THREE.Mesh(strapGeo, band);
      top.position.set(0, 0.88, -0.12);
      top.rotation.x = -0.55;
      const bottom = new THREE.Mesh(strapGeo, band);
      bottom.position.set(0, -0.88, -0.12);
      bottom.rotation.x = 0.55;
      watch.add(top, bottom);
    }

    // ---------- floating glass shapes + particles ----------
    const orbMats = [
      track(new THREE.MeshPhysicalMaterial({ color: '#7c6cff', emissive: '#2b1d8f', emissiveIntensity: 0.55, metalness: 0.25, roughness: 0.12, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 })),
      track(new THREE.MeshPhysicalMaterial({ color: '#22d3ee', emissive: '#0b4f63', emissiveIntensity: 0.5, metalness: 0.25, roughness: 0.12, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 })),
    ];
    const orbs = new THREE.Group();
    const orbSpecs: [number, number, number, number][] = login
      ? [[-3.6, 2.3, -1, 0.45], [3.7, 2.4, -2, 0.32], [3.2, -2.5, 0.5, 0.26]]
      : [[-1.9, 2.75, -2.6, 0.36], [3.6, 2.2, -2, 0.3], [-0.6, -2.4, 1, 0.22], [1.4, 2.6, -3, 0.2]];
    for (const [i, [x, y, z, r]] of orbSpecs.entries()) {
      const orb = new THREE.Mesh(track(new THREE.SphereGeometry(r, 48, 48)), orbMats[i % 2]);
      orb.position.set(x, y, z);
      orbs.add(orb);
    }
    const torus = new THREE.Mesh(track(new THREE.TorusGeometry(0.42, 0.13, 32, 96)), metal('#8b7bff', 0.18));
    torus.position.set(login ? -3.2 : 3.9, login ? -2.2 : -1.6, -1);
    orbs.add(torus);
    scene.add(orbs);

    const count = 700;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c1 = new THREE.Color('#8b7bff');
    const c2 = new THREE.Color('#22d3ee');
    for (let i = 0; i < count; i++) {
      const r = 6 + Math.random() * 10;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th) * 0.6, r * Math.cos(ph) - 6], i * 3);
      const c = c1.clone().lerp(c2, Math.random());
      col.set([c.r, c.g, c.b], i * 3);
    }
    const pGeo = track(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const particles = new THREE.Points(
      pGeo,
      track(new THREE.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }))
    );
    scene.add(particles);

    // ---------- layout ----------
    const rig = new THREE.Group();
    scene.add(rig);
    const devices: { obj: THREE_NS.Group; key: DeviceKey; base: THREE_NS.Vector3; rot: THREE_NS.Euler; phase: number; scale: number }[] = [];
    const place = (obj: THREE_NS.Group, key: DeviceKey, p: [number, number, number], r: [number, number, number], scale: number, phase: number) => {
      obj.position.set(...p);
      obj.rotation.set(...r);
      obj.scale.setScalar(scale);
      rig.add(obj);
      devices.push({ obj, key, base: obj.position.clone(), rot: obj.rotation.clone(), phase, scale });
    };
    if (login) {
      place(laptop, 'laptops', [0, 0.1, -0.6], [0.28, -0.3, 0], 1.0, 0);
      place(phone, 'smartphones', [2.5, 0.7, 1.3], [0.05, -0.5, 0.1], 1.0, 1.3);
      place(watch, 'accessories', [-2.6, 1.5, 1.1], [0.1, 0.55, -0.12], 0.9, 2.6);
    } else {
      place(laptop, 'laptops', [-0.3, -0.8, -0.8], [0.3, -0.42, 0], 1.0, 0);
      place(phone, 'smartphones', [2.3, -0.1, 1.2], [0.05, -0.62, 0.12], 1.05, 1.3);
      place(watch, 'accessories', [-1.4, 1.6, 0.3], [0.12, 0.6, -0.15], 0.78, 2.6);
    }

    // ---------- sizing, input, loop ----------
    const host = this.host.nativeElement as HTMLElement;
    const resize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Pull the camera back on narrow screens so all devices stay in frame.
      camera.position.z = (login ? 12.5 : 11) * Math.max(1, 1.25 / camera.aspect);
      camera.updateProjectionMatrix();
      // Resizing clears the canvas: with reduced motion there is no loop, so redraw the still frame.
      if (this.motion.reduced) {
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const ndc = new THREE.Vector2(-9, -9);
    const onMove = (e: PointerEvent) => {
      mouse.tx = (e.clientX / innerWidth) * 2 - 1;
      mouse.ty = (e.clientY / innerHeight) * 2 - 1;
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    addEventListener('pointermove', onMove, { passive: true });

    const ray = new THREE.Raycaster();
    let hovered: (typeof devices)[number] | null = null;
    const deviceOf = (o: THREE_NS.Object3D | null) => {
      while (o) {
        const d = devices.find((x) => x.obj === o);
        if (d) return d;
        o = o.parent;
      }
      return null;
    };
    const onClick = () => {
      if (hovered) this.zone.run(() => this.pick.emit(hovered!.key));
    };
    canvas.addEventListener('click', onClick);

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    // Intro: devices rise into place.
    if (!this.motion.reduced) {
      devices.forEach((d, i) => {
        gsap.from(d.obj.position, { y: d.base.y - 4, duration: 1.8, delay: 0.15 + i * 0.12, ease: 'expo.out' });
        gsap.from(d.obj.rotation, { y: d.rot.y + 1.2, x: d.rot.x + 0.6, duration: 2, delay: 0.15 + i * 0.12, ease: 'expo.out' });
      });
      gsap.from(orbs.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 1.6, delay: 0.5, ease: 'back.out(1.7)' });
    }

    const clock = new THREE.Clock();
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      const t = clock.getElapsedTime();
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;

      const scrollP = login ? 0 : Math.min(1, scrollY / Math.max(1, innerHeight));
      rig.rotation.y = mouse.x * 0.32 + (login ? Math.sin(t * 0.25) * 0.12 : 0);
      rig.rotation.x = mouse.y * 0.14 + scrollP * 0.35;
      rig.position.y = scrollP * 1.6;
      camera.position.x = mouse.x * 0.5;
      camera.position.y = (login ? 0.4 : 0.2) - mouse.y * 0.3;
      camera.lookAt(0, 0, 0);

      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(devices.map((d) => d.obj), true)[0];
      const next = hit ? deviceOf(hit.object) : null;
      if (next !== hovered) {
        hovered = next;
        canvas.style.cursor = hovered ? 'pointer' : '';
        host.classList.toggle('hovering', !!hovered);
        if (hovered) host.setAttribute('data-cursor', 'Shop');
        else host.removeAttribute('data-cursor');
      }

      for (const d of devices) {
        const target = d === hovered ? d.scale * 1.08 : d.scale;
        const s = d.obj.scale.x + (target - d.obj.scale.x) * 0.1;
        d.obj.scale.setScalar(s);
        d.obj.position.y += (d.base.y + Math.sin(t * 0.9 + d.phase) * 0.12 - d.obj.position.y) * 0.08;
        d.obj.rotation.z = d.rot.z + Math.sin(t * 0.6 + d.phase) * 0.04;
      }
      orbs.children.forEach((o, i) => {
        o.position.y += Math.sin(t * 0.8 + i * 1.7) * 0.003;
        o.rotation.x = t * 0.4 + i;
        o.rotation.y = t * 0.3 + i;
      });
      particles.rotation.y = t * 0.02;
      if (t < 2.6) drawWatch(t);

      renderer.render(scene, camera);
    };

    if (this.motion.reduced) {
      // One still frame, no animation loop.
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    } else {
      frame();
    }
    // Next tick so the first frame is on the canvas before fading in.
    requestAnimationFrame(() => this.ready.set(true));

    this.disposers.push(() => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      removeEventListener('pointermove', onMove);
      canvas.removeEventListener('click', onClick);
      gsap.killTweensOf(devices.flatMap((d) => [d.obj.position, d.obj.rotation]));
      disposables.forEach((x) => x.dispose());
      renderer.dispose();
    });
  }
}
