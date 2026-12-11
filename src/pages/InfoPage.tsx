import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

interface InfoPageProps {
  title: string;
  subtitle: string;
  sections: Array<{ heading: string; body: string }>;
}

export function InfoPage({ title, subtitle, sections }: InfoPageProps) {
  useDocumentMeta({
    title: `${title} · TAG ME`,
    description: subtitle,
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="apple-card p-7 sm:p-10 space-y-6 tag-animate-fade-up">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#1D1D1F] tracking-[-0.025em]">
            {title}
          </h1>
          <p className="mt-2 text-sm text-[#6E6E73]">{subtitle}</p>
        </div>

        <div className="divide-y divide-black/[0.06]">
          {sections.map((s) => (
            <div key={s.heading} className="py-5">
              <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
                {s.heading}
              </h2>
              <p className="mt-1.5 text-sm text-[#6E6E73] leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        <Link
          to="/explore"
          className="inline-block px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-sm font-semibold transition-colors"
        >
          Explore TAG ME Services
        </Link>
      </div>
    </div>
  );
}
