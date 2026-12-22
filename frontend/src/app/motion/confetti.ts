import { gsap } from 'gsap';

const COLORS = ['#8b7bff', '#22d3ee', '#f472b6', '#fbbf24', '#34d399', '#ffffff'];

/** Short confetti burst from a point on screen (defaults to the top centre). */
export function confetti(originX = innerWidth / 2, originY = innerHeight * 0.3, count = 90) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '9995', overflow: 'hidden' });
  document.body.appendChild(layer);

  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    const size = 6 + Math.random() * 8;
    Object.assign(p.style, {
      position: 'absolute',
      left: `${originX}px`,
      top: `${originY}px`,
      width: `${size}px`,
      height: `${size * (Math.random() > 0.5 ? 0.45 : 1)}px`,
      background: COLORS[i % COLORS.length],
      borderRadius: Math.random() > 0.6 ? '50%' : '2px',
    });
    layer.appendChild(p);
    const angle = Math.random() * Math.PI * 2;
    const power = 180 + Math.random() * 380;
    gsap
      .timeline()
      .to(p, { x: Math.cos(angle) * power, y: Math.sin(angle) * power - 160, rotation: Math.random() * 720 - 360, duration: 0.9, ease: 'power3.out' })
      .to(p, { y: `+=${innerHeight * 0.6}`, opacity: 0, rotationX: 360, duration: 1.6 + Math.random(), ease: 'power1.in' }, '-=0.1');
  }
  setTimeout(() => layer.remove(), 3600);
}
