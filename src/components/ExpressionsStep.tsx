import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import type { ExpressionItem } from '../types/skyclip';

interface ExpressionsStepProps {
  expressions: ExpressionItem[];
  onChange: (next: ExpressionItem[]) => void;
  onNext: () => void;
  onClearAll: () => void;
}

export const ExpressionsStep: React.FC<ExpressionsStepProps> = ({
  expressions,
  onChange,
  onNext,
  onClearAll,
}) => {
  const filledExpressions = expressions.filter(
    (e) => e.expression.trim().length > 0
  );
  const uniqueMovies = Array.from(
    new Set(
      filledExpressions
        .map((e) => e.movie.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  const hasEnoughExpressions = filledExpressions.length >= 5;
  const hasMultipleMovies = uniqueMovies.length >= 2;
  const canProceed = hasEnoughExpressions && hasMultipleMovies;

  const handleFieldChange = (
    id: string,
    field: keyof ExpressionItem,
    value: string
  ) => {
    onChange(
      expressions.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  };

  const handleAddRow = () => {
    onChange([
      ...expressions,
      {
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        expression: '',
        koreanMeaning: '',
        movie: '',
      },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (expressions.length <= 1) return;
    onChange(expressions.filter((item) => item.id !== id));
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#2563EB]">Step 1 of 5</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A2433]">
            Collect Movie Expressions
          </h1>
          <p className="text-base sm:text-lg text-[#4E5D73] max-w-2xl">
            Add at least 5 English expressions from 2 or more movies. SkyClip turns your list into a 30-second animated short film.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClearAll}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE4F0] bg-white hover:bg-[#F1F5F9] text-[#4E5D73] font-medium text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Blank
          </button>
          <button
            type="button"
            onClick={handleAddRow}
            className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#BFD5F5] bg-[#EDF4FF] hover:bg-[#DCEAFE] text-[#153E75] font-semibold text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            Add Expression
          </button>
        </div>
      </div>

      {/* Live Validation Warnings */}
      <div className="space-y-3" aria-live="polite">
        {!hasEnoughExpressions && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-[#F5C27A] bg-[#FFF8EB] px-4 py-3.5 text-[#7C4A03]"
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706]" />
            <div className="text-base font-medium">
              Add at least 5 expressions to build a full 30-second story (currently{' '}
              <span className="font-mono-tabular font-bold">{filledExpressions.length}</span> of 5).
            </div>
          </div>
        )}

        {!hasMultipleMovies && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-[#F5C27A] bg-[#FFF8EB] px-4 py-3.5 text-[#7C4A03]"
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706]" />
            <div className="text-base font-medium">
              Include expressions from at least 2 different movies (currently{' '}
              <span className="font-mono-tabular font-bold">{uniqueMovies.length}</span> movie).
            </div>
          </div>
        )}

        {canProceed && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#BCE3D0] bg-[#EFFAF4] px-4 py-3 text-[#145339]">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[#059669]" />
            <p className="text-base font-medium">
              Ready: <span className="font-mono-tabular font-semibold">{filledExpressions.length}</span> expressions across{' '}
              <span className="font-mono-tabular font-semibold">{uniqueMovies.length}</span> movies.
            </p>
          </div>
        )}
      </div>

      {/* Expression Cards */}
      <div className="space-y-4">
        {expressions.map((item, idx) => (
          <div
            key={item.id}
            className="rounded-2xl border border-[#DCE4F0] bg-white p-4 sm:p-5 transition-colors focus-within:border-[#2563EB]"
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="text-sm font-semibold text-[#4E5D73] font-mono-tabular">
                Expression {String(idx + 1).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveRow(item.id)}
                disabled={expressions.length <= 1}
                aria-label={`Remove expression ${idx + 1}`}
                className="min-h-[44px] min-w-[44px] rounded-xl text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-30 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="block text-sm font-semibold text-[#334155]">
                  English Expression
                </span>
                <input
                  type="text"
                  value={item.expression}
                  onChange={(e) =>
                    handleFieldChange(item.id, 'expression', e.target.value)
                  }
                  placeholder="e.g., freak out"
                  className="w-full min-h-[48px] rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] px-4 py-2.5 text-lg font-medium text-[#1A2433] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-sm font-semibold text-[#334155]">
                  Korean Meaning (한국어 뜻)
                </span>
                <input
                  type="text"
                  value={item.koreanMeaning}
                  onChange={(e) =>
                    handleFieldChange(item.id, 'koreanMeaning', e.target.value)
                  }
                  placeholder="e.g., 기겁하다 / 멘붕 오다"
                  className="w-full min-h-[48px] rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] px-4 py-2.5 text-lg text-[#1A2433] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-sm font-semibold text-[#334155]">
                  Movie (영화)
                </span>
                <input
                  type="text"
                  value={item.movie}
                  onChange={(e) =>
                    handleFieldChange(item.id, 'movie', e.target.value)
                  }
                  placeholder="e.g., 인사이드 아웃"
                  className="w-full min-h-[48px] rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] px-4 py-2.5 text-lg text-[#1A2433] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                />
              </label>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={handleAddRow}
          className="min-h-[48px] px-5 py-3 rounded-xl border border-dashed border-[#B7C7DF] bg-white/70 hover:bg-white text-[#334155] font-medium text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          Add Another Expression
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!canProceed}
          className="min-h-[54px] px-8 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#CBD5E1] disabled:text-[#64748B] text-white font-semibold text-lg inline-flex items-center justify-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Next: Set the Scene
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
};
