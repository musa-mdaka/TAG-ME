import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

interface InfoPageProps {
  title: string;
  subtitle: string;
  sections: Array<{ heading: string; body: string }>;
}

export function InfoPage({ title, subtitle, sections }: InfoPageProps) {
  useDocumentMeta({
    title: `${title} · TAG`,
    description: subtitle,
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="rounded-xl bg-white border border-[#E5EAF0] p-7 sm:p-10 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#162D50]">
            {title}
          </h1>
          <p className="mt-2 text-sm text-[#5B6B82]">{subtitle}</p>
        </div>

        <div className="divide-y divide-[#E5EAF0]">
          {sections.map((s) => (
            <div key={s.heading} className="py-5">
              <h2 className="font-display text-lg font-bold text-[#172337]">
                {s.heading}
              </h2>
              <p className="mt-1.5 text-sm text-[#5B6B82] leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        <Link
          to="/explore"
          className="inline-block px-5 py-2.5 rounded-lg bg-[#162D50] text-white text-sm font-semibold"
        >
          Explore TAG Services
        </Link>
      </div>
    </div>
  );
}
