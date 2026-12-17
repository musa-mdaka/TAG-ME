import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function NotFoundPage() {
  useDocumentMeta({
    title: 'Page Not Found · TAG ME',
    noindex: true,
  });

  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center">
      <div className="apple-card p-9 tag-animate-fade-scale">
        <img
          src="/assets/aistudio/WhatsApp_Image_2026-12-17_at_17.32.42_b9baf7b6.jpeg"
          alt="TAG ME logo"
          referrerPolicy="no-referrer"
          className="mx-auto mb-4 h-16 w-auto rounded-2xl object-contain border border-black/[0.06] bg-[#FAF9F6] p-1 shadow-xs"
        />
        <p className="inline-block px-3 py-1 rounded-full bg-[#F5F5F7] font-mono text-xs font-bold text-[#0066CC]">
          404
        </p>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-[#1D1D1F] tracking-[-0.025em]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[#6E6E73]">
          The page or service listing you requested could not be located.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/"
            className="px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-sm font-semibold transition-colors"
          >
            Go Home
          </Link>
          <Link
            to="/explore"
            className="px-6 py-2.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] hover:bg-white text-sm font-semibold text-[#1D1D1F] transition-colors"
          >
            Explore Services
          </Link>
        </div>
      </div>
    </div>
  );
}
