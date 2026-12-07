import { useState } from "react";
import { ArrowUpRight, FileText, X } from "lucide-react";

interface DossierSectionProps {
  onAskClem: (prompt: string) => void;
}

const EXPERIENCES = [
  {
    period: "Since Sept 2026",
    company: "FOGO",
    role: "Chargée d'affaire en alternance",
    summary:
      "B2B commercial prospecting, proposal structuring, end-to-end deal management through signature, and brand representation at events.",
  },
  {
    period: "Sept 2025 – Aug 2026",
    company: "First Conseil",
    role: "Ingénieur d'affaire en alternance",
    summary:
      "Opportunity detection, commercial offer design, new client acquisition, consultant mission steering, and client satisfaction tracking.",
  },
  {
    period: "June 2024 – Aug 2025",
    company: "Grand Frais",
    role: "Primeur",
    summary:
      "Inventory optimization, freshness and food safety compliance, merchandising, and attentive customer advisory.",
  },
  {
    period: "Oct 2024 – Dec 2024",
    company: "Xpel-automobile",
    role: "Commercial",
    summary:
      "Client acquisition, tailored commercial negotiation, deal closing, and post-sale relationship management.",
  },
  {
    period: "June 2023 – Aug 2023",
    company: "Le Printemps",
    role: "Conseillère de vente",
    summary:
      "Client reception, tailored needs assessment, stock replenishment, and floor presentation.",
  },
];

export function DossierSection({ onAskClem }: DossierSectionProps) {
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  return (
    <section
      id="dossier"
      className="max-w-5xl mx-auto px-6 sm:px-10 py-20 border-t border-[#E4DEC9]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#E4DEC9]">
        <div>
          <p className="text-xs tracking-widest uppercase text-[#8C857B] mb-2">
            Reference Dossier
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#1B1917] text-balance">
            Clémence Lamarre
          </h2>
          <p className="mt-2 text-sm text-[#6A655D] max-w-xl leading-relaxed">
            ESCE Business School M2 candidate in Business Engineering. Clem has
            full context of this dossier and can discuss it in French, English,
            Spanish, Portuguese, or Korean.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              onAskClem(
                "Please give me a concise executive summary of Clémence Lamarre's experience and education."
              )
            }
            className="px-4 py-2 text-xs font-medium text-[#1B1917] border border-[#D4CCC0] rounded-lg hover:border-[#1B1917] transition-colors cursor-pointer whitespace-nowrap"
          >
            Ask Clem about this profile
          </button>

          <button
            type="button"
            onClick={() => setShowPdfPreview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#F7F4EC] bg-[#1B1917] rounded-lg hover:bg-[#332F2B] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{showPdfPreview ? "Hide CV Document" : "Preview CV"}</span>
          </button>

          <a
            href="/assets/aistudio/Cle_mence_Lamarre_be35c514.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#6A655D] hover:text-[#1B1917] transition-colors whitespace-nowrap"
          >
            <span>Open PDF</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {showPdfPreview && (
        <div className="mt-8 border border-[#D8D1C3] bg-[#FAF8F3] rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E4DEC9]">
            <span className="text-xs font-medium text-[#6A655D]">
              Clémence Lamarre — Curriculum Vitae (PDF)
            </span>
            <button
              type="button"
              onClick={() => setShowPdfPreview(false)}
              aria-label="Close CV preview"
              className="p-1 text-[#6A655D] hover:text-[#1B1917] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <iframe
            title="Clémence Lamarre CV"
            src="/assets/aistudio/Cle_mence_Lamarre_be35c514.pdf"
            className="w-full h-[540px] bg-white"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pt-10">
        {/* Experience column */}
        <div className="lg:col-span-8">
          <h3 className="text-xs tracking-widest uppercase text-[#8C857B] mb-6">
            Experience
          </h3>
          <div className="divide-y divide-[#E4DEC9]">
            {EXPERIENCES.map((item) => (
              <div
                key={`${item.company}-${item.period}`}
                className="py-5 first:pt-0 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6"
              >
                <div className="sm:col-span-4 text-xs text-[#8C857B] tabular-nums pt-0.5">
                  {item.period}
                </div>
                <div className="sm:col-span-8">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-serif text-xl text-[#1B1917]">
                      {item.company}
                    </span>
                    <span className="text-xs text-[#6A655D]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-sm font-medium text-[#4A453E]">
                      {item.role}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#6A655D] leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Education, Skills & Details */}
        <div className="lg:col-span-4 space-y-8">
          <div>
            <h3 className="text-xs tracking-widest uppercase text-[#8C857B] mb-4">
              Education
            </h3>
            <div className="space-y-4 text-sm">
              <div>
                <p className="font-serif text-lg text-[#1B1917]">
                  ESCE Business School
                </p>
                <p className="text-[#4A453E]">
                  Master Ingénierie d&apos;affaire · 2022–2027
                </p>
                <p className="text-xs text-[#6A655D] mt-0.5">
                  Paris La Défense — Commerce, marketing, communication, sales
                </p>
              </div>
              <div>
                <p className="font-serif text-lg text-[#1B1917]">
                  Lycée Villaroy
                </p>
                <p className="text-[#4A453E]">
                  Baccalauréat général · 2019–2022
                </p>
                <p className="text-xs text-[#6A655D] mt-0.5">
                  Economics, geopolitics, complementary mathematics
                </p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-[#E4DEC9]">
            <h3 className="text-xs tracking-widest uppercase text-[#8C857B] mb-3">
              Capabilities & Languages
            </h3>
            <p className="text-sm text-[#4A453E] leading-relaxed">
              Team collaboration · Commercial strategy · Adaptability · Clear
              communication · Microsoft Office · Canva · Photoshop
            </p>
            <p className="mt-3 text-xs text-[#6A655D]">
              French (Native) · English (B1–B2) · German (A2–B1)
            </p>
          </div>

          <div className="pt-6 border-t border-[#E4DEC9]">
            <h3 className="text-xs tracking-widest uppercase text-[#8C857B] mb-3">
              Leadership & Athletics
            </h3>
            <p className="text-sm text-[#6A655D] leading-relaxed">
              High-level gymnastics (French Championships), Vice President of
              Poms&apos;Up ESCE, Head of Communication at Rooftop ESCE.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
