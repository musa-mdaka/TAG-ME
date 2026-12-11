import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

interface StoryFrame {
  id: number;
  step: string;
  title: string;
  caption: string;
  accent: string;
}

const FRAMES: StoryFrame[] = [
  {
    id: 0,
    step: '01',
    title: 'Pin Your Need',
    caption: 'Enter a skill, suburb, or remote preference to locate specialists nearby.',
    accent: '#0066CC',
  },
  {
    id: 1,
    step: '02',
    title: 'Motion Match',
    caption: 'Available pros align across routes, service hours, and verified coverage zones.',
    accent: '#0F766E',
  },
  {
    id: 2,
    step: '03',
    title: 'Send & Quote',
    caption: 'Receive structured pricing, transparent terms, and direct responses.',
    accent: '#D97706',
  },
  {
    id: 3,
    step: '04',
    title: 'Confirmed & Done',
    caption: 'Lock your booking slot without back-and-forth or double bookings.',
    accent: '#21865A',
  },
];

export function SequentialMotionStory() {
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const stageRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % FRAMES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    const svg = stageRef.current;
    if (!svg) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-frame-stage]',
        { opacity: 0, y: 12, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'power3.out' }
      );

      gsap.fromTo(
        '[data-frame-mover]',
        { x: -18, opacity: 0.5 },
        { x: 0, opacity: 1, duration: 0.75, ease: 'power3.out', stagger: 0.08 }
      );
    }, svg);

    return () => ctx.revert();
  }, [frameIdx]);

  const current = FRAMES[frameIdx];

  return (
    <div
      data-cursor-label="Animate"
      className="rounded-[2rem] bg-gradient-to-br from-[#EAF2FB] via-white to-[#ECF6F2] border border-black/[0.06] p-6 sm:p-10 shadow-[0_18px_54px_rgba(11,15,23,0.06)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left: Sequential Narrative & Frame Controls */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0066CC]">
              Sequential Flow · Frame {current.step} / 04
            </p>
            <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#1D1D1F] tracking-[-0.025em]">
              {current.title}
            </h3>
            <p className="mt-2 text-sm sm:text-base text-[#6E6E73] leading-relaxed">
              {current.caption}
            </p>
          </div>

          {/* Frame Selector Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {FRAMES.map((frame, idx) => (
              <button
                key={frame.step}
                type="button"
                onClick={() => {
                  setFrameIdx(idx);
                  setPlaying(false);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  frameIdx === idx
                    ? 'bg-[#0B0F17] text-white shadow-sm'
                    : 'bg-white/85 border border-black/[0.07] text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {frame.step} · {frame.title.split(' ')[0]}
              </button>
            ))}
          </div>

          {/* Playback & Frame Stepping Controls */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              aria-label={playing ? 'Pause frame animation' : 'Play frame animation'}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-black/[0.08] text-xs font-semibold text-[#1D1D1F] hover:border-[#0066CC]/40 cursor-pointer transition-colors"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              aria-label="Previous frame"
              onClick={() => {
                setPlaying(false);
                setFrameIdx((prev) => (prev - 1 + FRAMES.length) % FRAMES.length);
              }}
              className="w-9 h-9 rounded-full bg-white border border-black/[0.08] flex items-center justify-center text-[#1D1D1F] hover:bg-[#0B0F17] hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next frame"
              onClick={() => {
                setPlaying(false);
                setFrameIdx((prev) => (prev + 1) % FRAMES.length);
              }}
              className="w-9 h-9 rounded-full bg-white border border-black/[0.08] flex items-center justify-center text-[#1D1D1F] hover:bg-[#0B0F17] hover:text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right: Animated Sequential SVG Canvas */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl bg-[#0B0F17] p-5 sm:p-7 text-white relative overflow-hidden shadow-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-12 w-56 h-56 rounded-full blur-3xl transition-colors duration-700"
              style={{ backgroundColor: `${current.accent}44` }}
            />

            <svg
              ref={stageRef}
              viewBox="0 0 560 260"
              className="w-full h-auto block relative z-10"
              role="img"
              aria-label={`Animated sequence frame ${current.step}: ${current.title}`}
            >
              <defs>
                <linearGradient id="seqLine" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="50%" stopColor="#F5B700" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>
              </defs>

              {/* Subtle architectural grid */}
              <g stroke="rgba(255,255,255,0.06)" strokeWidth="1">
                <line x1="40" y1="60" x2="520" y2="60" />
                <line x1="40" y1="130" x2="520" y2="130" />
                <line x1="40" y1="200" x2="520" y2="200" />
                <line x1="140" y1="25" x2="140" y2="235" />
                <line x1="280" y1="25" x2="280" y2="235" />
                <line x1="420" y1="25" x2="420" y2="235" />
              </g>

              {/* Continuous motion baseline */}
              <path
                d="M70 175 C 165 175, 200 95, 285 95 C 365 95, 405 150, 485 110"
                fill="none"
                stroke="url(#seqLine)"
                strokeWidth="3"
                strokeDasharray="6 6"
              />

              {/* Frame 01: Seeker drops a pin */}
              {frameIdx === 0 && (
                <g data-frame-stage>
                  <circle cx="140" cy="145" r="52" fill="rgba(0,102,204,0.18)" />
                  <circle cx="140" cy="145" r="30" fill="rgba(56,189,248,0.28)" />
                  <g data-frame-mover>
                    <path
                      d="M140 88 C122 88 108 102 108 120 C108 144 140 172 140 172 C140 172 172 144 172 120 C172 102 158 88 140 88 Z"
                      fill="#0066CC"
                    />
                    <circle cx="140" cy="120" r="11" fill="#F5B700" />
                  </g>
                  <g data-frame-mover>
                    <rect x="235" y="72" width="230" height="72" rx="18" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.16)" />
                    <rect x="255" y="92" width="135" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.88" />
                    <rect x="255" y="114" width="170" height="8" rx="4" fill="#93C5FD" fillOpacity="0.65" />
                  </g>
                </g>
              )}

              {/* Frame 02: Moving Pro & Route Alignment */}
              {frameIdx === 1 && (
                <g data-frame-stage>
                  <circle cx="110" cy="165" r="16" fill="#0F766E" />
                  <circle cx="445" cy="115" r="16" fill="#F5B700" />
                  <g data-frame-mover>
                    <rect x="215" y="68" width="130" height="62" rx="18" fill="#0F766E" />
                    <circle cx="242" cy="134" r="10" fill="#F5B700" />
                    <circle cx="318" cy="134" r="10" fill="#F5B700" />
                    <rect x="234" y="84" width="64" height="10" rx="5" fill="#FFFFFF" />
                    <rect x="234" y="102" width="90" height="7" rx="3.5" fill="rgba(255,255,255,0.6)" />
                  </g>
                  <g data-frame-mover>
                    <rect x="170" y="176" width="220" height="44" rx="22" fill="rgba(255,255,255,0.09)" stroke="rgba(255,255,255,0.18)" />
                    <circle cx="195" cy="198" r="7" fill="#34D399" />
                    <rect x="214" y="194" width="142" height="8" rx="4" fill="#FFFFFF" fillOpacity="0.85" />
                  </g>
                </g>
              )}

              {/* Frame 03: Quote Assembly */}
              {frameIdx === 2 && (
                <g data-frame-stage>
                  <g data-frame-mover>
                    <rect x="115" y="52" width="330" height="156" rx="24" fill="rgba(255,255,255,0.09)" stroke="rgba(255,255,255,0.18)" />
                    <rect x="142" y="78" width="120" height="11" rx="5.5" fill="#F5B700" />
                    <rect x="142" y="106" width="215" height="9" rx="4.5" fill="#FFFFFF" fillOpacity="0.82" />
                    <rect x="142" y="128" width="165" height="8" rx="4" fill="#CBD5E1" fillOpacity="0.5" />
                  </g>
                  <g data-frame-mover>
                    <rect x="142" y="156" width="110" height="30" rx="15" fill="#0066CC" />
                    <rect x="266" y="156" width="110" height="30" rx="15" fill="rgba(255,255,255,0.12)" />
                  </g>
                </g>
              )}

              {/* Frame 04: Confirmed Booking */}
              {frameIdx === 3 && (
                <g data-frame-stage>
                  <circle cx="280" cy="130" r="76" fill="rgba(33,134,90,0.22)" />
                  <circle cx="280" cy="130" r="52" fill="#21865A" />
                  <g data-frame-mover>
                    <path
                      d="M256 130 L273 147 L306 113"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                  <g data-frame-mover>
                    <circle cx="155" cy="88" r="8" fill="#F5B700" />
                    <circle cx="408" cy="96" r="10" fill="#38BDF8" />
                    <circle cx="386" cy="186" r="7" fill="#F5B700" />
                    <circle cx="174" cy="182" r="6" fill="#34D399" />
                  </g>
                </g>
              )}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
