import { gsap } from 'gsap';

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Flies a copy of the product photo along an arc into the header cart icon, then bumps the icon. */
export function flyToCart(source: Element | null | undefined) {
  const target = document.getElementById('cart-target');
  if (!target) return;
  const bump = () => {
    target.classList.remove('bump');
    void target.offsetWidth;
    target.classList.add('bump');
  };
  if (!source || reduced()) return bump();

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const ghost = source.cloneNode(true) as HTMLElement;
  Object.assign(ghost.style, {
    position: 'fixed',
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    margin: '0',
    zIndex: '9990',
    pointerEvents: 'none',
    borderRadius: '24px',
    objectFit: 'contain',
    background: '#fff',
    boxShadow: '0 30px 80px -10px rgb(139 123 255 / 0.6)',
  });
  document.body.appendChild(ghost);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const tl = gsap.timeline({ onComplete: () => { ghost.remove(); bump(); } });
  tl.to(ghost, { scale: 0.55, duration: 0.25, ease: 'power2.out' })
    .to(ghost, { x: dx, duration: 0.75, ease: 'power1.inOut' }, '<0.1')
    .to(ghost, { y: dy, duration: 0.75, ease: 'back.in(1.6)' }, '<')
    .to(ghost, { scale: 0.08, opacity: 0.4, borderRadius: '50%', duration: 0.75, ease: 'power2.in' }, '<');
}
