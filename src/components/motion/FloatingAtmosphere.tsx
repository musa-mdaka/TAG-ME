import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function FloatingAtmosphere() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const floaters = gsap.utils.toArray<HTMLElement>('[data-float-object]');
      floaters.forEach((el, idx) => {
        const speed = Number(el.dataset.speed || 28);
        gsap.to(el, {
          y: idx % 2 === 0 ? -speed : speed,
          rotation: idx % 2 === 0 ? 8 : -8,
          ease: 'none',
          scrollTrigger: {
            trigger: document.body,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 1.4,
          },
        });
      });
    }, root);

    const handleMouse = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 18;
      const ny = (e.clientY / window.innerHeight - 0.5) * 18;
      gsap.to('[data-mouse-parallax]', {
        x: nx,
        y: ny,
        duration: 1.1,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    };

    window.addEventListener('mousemove', handleMouse, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleMouse);
      ctx.revert();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {/* Top-right sunlit amber & cobalt atmospheric wash */}
      <div
        data-mouse-parallax
        className="absolute -top-28 -right-24 w-[460px] h-[460px] rounded-full bg-[radial-gradient(circle,rgba(74,144,217,0.16),rgba(245,183,0,0.08)_55%,transparent_72%)] blur-3xl"
      />

      {/* Mid-left meadow teal ambient glow */}
      <div
        data-mouse-parallax
        className="absolute top-[42%] -left-32 w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,rgba(15,118,110,0.13),rgba(74,144,217,0.07)_60%,transparent_75%)] blur-3xl"
      />

      {/* Floating Glass Ring Object (left margin) */}
      <div
        data-float-object
        data-speed="70"
        className="hidden xl:block absolute top-[210px] left-[3.5%] w-16 h-16 tag-animate-float opacity-70"
      >
        <svg viewBox="0 0 80 80" fill="none" className="w-full h-full drop-shadow-sm">
          <defs>
            <linearGradient id="tagRingGrad" x1="0" y1="0" x2="80" y2="80">
              <stop offset="0%" stopColor="#0066CC" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F5B700" stopOpacity="0.4" />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="28" stroke="url(#tagRingGrad)" strokeWidth="7" />
          <circle cx="58" cy="20" r="5" fill="#F5B700" fillOpacity="0.85" />
        </svg>
      </div>

      {/* Floating Botanical Prism Object (right margin) */}
      <div
        data-float-object
        data-speed="95"
        className="hidden xl:block absolute top-[540px] right-[3%] w-20 h-20 tag-animate-float opacity-75"
      >
        <svg viewBox="0 0 96 96" fill="none" className="w-full h-full">
          <defs>
            <linearGradient id="tagPrismGrad" x1="10" y1="10" x2="86" y2="86">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#0F766E" stopOpacity="0.28" />
            </linearGradient>
          </defs>
          <rect
            x="22"
            y="22"
            width="52"
            height="52"
            rx="16"
            transform="rotate(14 48 48)"
            fill="url(#tagPrismGrad)"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1.5"
          />
          <circle cx="34" cy="34" r="4" fill="#0066CC" fillOpacity="0.7" />
        </svg>
      </div>

      {/* Floating Sunlit Pill Disc (lower left) */}
      <div
        data-float-object
        data-speed="55"
        className="hidden xl:block absolute bottom-[18%] left-[5%] w-14 h-14 opacity-60"
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
          <rect
            x="8"
            y="20"
            width="48"
            height="24"
            rx="12"
            transform="rotate(-18 32 32)"
            fill="rgba(245, 183, 0, 0.22)"
            stroke="rgba(245, 183, 0, 0.48)"
            strokeWidth="1.5"
          />
        </svg>
      </div>
    </div>
  );
}
