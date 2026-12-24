import React from 'react';
import { BookOpen, Database, ExternalLink, X } from 'lucide-react';
import { PUBLIC_MI_DATASET_SOURCES } from '../services/openSourceDatasets';

interface PublicDatasetCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PublicDatasetCatalogModal: React.FC<PublicDatasetCatalogModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="public-dataset-catalog-title"
        className="viewport-modal flex w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Database className="h-5 w-5 text-teal-300" />
            <div>
              <h2 id="public-dataset-catalog-title" className="font-semibold text-white">
                MI dataset sources
              </h2>
              <p className="text-xs text-slate-400">Official access pages and source citations</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close MI dataset sources"
            className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 overflow-y-auto p-4 sm:p-6">
          <p className="mb-5 rounded-lg border border-amber-400/30 bg-amber-400/10 p-4 text-sm leading-relaxed text-amber-100">
            Catalogue only. BD-CMR does not fetch or include these datasets, analyze records,
            benchmark a model, or validate clinical performance here. Review each source&apos;s
            current access, reuse, and citation terms before using its data.
          </p>

          <ul className="space-y-4">
            {PUBLIC_MI_DATASET_SOURCES.map((source) => (
              <li key={source.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <h3 className="font-semibold text-white">{source.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{source.scope}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {source.accessAndReuse}
                </p>
                <p className="mt-3 border-t border-slate-800 pt-3 text-xs leading-relaxed text-slate-300">
                  <span className="font-semibold text-slate-200">Publication: </span>
                  {source.publicationCitation}
                </p>
                <div className="mt-3 flex flex-wrap gap-4 text-sm">
                  <a
                    href={source.datasetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-teal-300 underline underline-offset-4 hover:text-teal-200"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Official dataset page
                  </a>
                  <a
                    href={source.publicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-sky-300 underline underline-offset-4 hover:text-sky-200"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Publication record
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};
