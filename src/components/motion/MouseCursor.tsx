import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

export function MouseCursor() {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [cursorMode, setCursorMode] = useState<'default' | 'interactive' | 'card'>('default');
  const [cursorLabel, setCursorLabel] = useState<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    setEnabled(true);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const ring = ringRef.current;
    const dot = dotRef.current;
    if (!ring || !dot) return;

    const xRing = gsap.quickTo(ring, 'x', { duration: 0.34, ease: 'power3.out' });
    const yRing = gsap.quickTo(ring, 'y', { duration: 0.34, ease: 'power3.out' });
    const xDot = gsap.quickTo(dot, 'x', { duration: 0.1, ease: 'power2.out' });
    const yDot = gsap.quickTo(dot, 'y', { duration: 0.1, ease: 'power2.out' });

    const handleMove = (e: MouseEvent) => {
      setVisible(true);
      xRing(e.clientX);
      yRing(e.clientY);
      xDot(e.clientX);
      yDot(e.clientY);

      const target = e.target as HTMLElement | null;
      if (!target) return;

      const labelHost = target.closest('[data-cursor-label]') as HTMLElement | null;
      const interactive = target.closest('a, button, select, input, textarea, [role="tab"]');

      if (labelHost) {
        setCursorMode('card');
        setCursorLabel(labelHost.getAttribute('data-cursor-label') || '');
      } else if (interactive) {
        setCursorMode('interactive');
        setCursorLabel('');
      } else {
        setCursorMode('default');
        setCursorLabel('');
      }
    };

    const handleLeave = () => setVisible(false);

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[70] transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Trailing frosted cursor halo */}
      <div
        ref={ringRef}
        className={`fixed top-0 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center transition-[width,height,background-color,border-color] duration-200 ease-out ${
          cursorMode === 'card' && cursorLabel
            ? 'w-16 h-16 bg-[#0B0F17]/85 border border-white/25 text-white shadow-lg backdrop-blur-md'
            : cursorMode === 'interactive'
              ? 'w-11 h-11 bg-[#0066CC]/12 border border-[#0066CC]/45'
              : 'w-8 h-8 bg-white/15 border border-[#1D1D1F]/20 backdrop-blur-[2px]'
        }`}
      >
        {cursorMode === 'card' && cursorLabel && (
          <span className="text-[10px] font-semibold tracking-wide text-white">
            {cursorLabel}
          </span>
        )}
      </div>

      {/* Crisp magnetic inner focal dot */}
      <div
        ref={dotRef}
        className={`fixed top-0 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[width,height,background-color,opacity] duration-150 ${
          cursorMode === 'card' && cursorLabel
            ? 'w-0 h-0 opacity-0'
            : cursorMode === 'interactive'
              ? 'w-2 h-2 bg-[#F5B700] shadow-[0_0_10px_rgba(245,183,0,0.7)]'
              : 'w-1.5 h-1.5 bg-[#0066CC]'
        }`}
      />
    </div>
  );
}
