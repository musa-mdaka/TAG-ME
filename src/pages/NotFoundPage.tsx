import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function NotFoundPage() {
  useDocumentMeta({
    title: 'Page Not Found · TAG',
    noindex: true,
  });

  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center">
      <p className="font-mono text-sm font-bold text-[#0F766E]">404</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-[#162D50]">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-[#5B6B82]">
        The page or service listing you requested could not be located.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link
          to="/"
          className="px-5 py-2.5 rounded-lg bg-[#162D50] text-white text-sm font-semibold"
        >
          Go Home
        </Link>
        <Link
          to="/explore"
          className="px-5 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm font-semibold text-[#172337]"
        >
          Explore Services
        </Link>
      </div>
    </div>
  );
}
