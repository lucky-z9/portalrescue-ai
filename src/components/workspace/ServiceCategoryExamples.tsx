import { useTranslation } from '../../i18n/LanguageContext';
import type { ServiceCategoryId, ServiceDiscoveryItem } from '../../types/portal';
import { MaterialIcon } from '../MaterialIcon';

interface ServiceCategoryExamplesProps {
  selectedCategory: ServiceDiscoveryItem | null;
  onSelectCategory: (categoryId: ServiceCategoryId | null) => void;
  onSelectExampleQuestion: (question: string) => void;
  isSubmitting: boolean;
  activeQuery?: string;
}

export function ServiceCategoryExamples({
  selectedCategory,
  onSelectCategory,
  onSelectExampleQuestion,
  isSubmitting,
  activeQuery,
}: ServiceCategoryExamplesProps) {
  const { t, fontClass } = useTranslation();
  const categories = t.serviceDiscovery.items;
  const ex = t.workspace.examples;

  return (
    <section
      aria-label={ex.servicesLabel}
      className={`bg-surface border border-outline-subtle rounded-lg p-gutter-md md:p-gutter-lg ${fontClass}`}
    >
      {/* Category Selector Pills */}
      <div className="flex flex-wrap items-center gap-gutter-xs md:gap-gutter-sm">
        <span className="font-label text-label-sm text-on-surface-variant uppercase mr-1">
          {ex.servicesLabel}
        </span>
        {categories.map((cat) => {
          const isSelected = selectedCategory?.id === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(isSelected ? null : cat.id)}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-md transition-colors duration-state-change ${
                isSelected
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-subtle border border-outline-subtle text-on-surface-variant hover:text-on-surface hover:border-primary'
              }`}
            >
              <MaterialIcon name={cat.icon} className="text-[16px]" />
              <span>{cat.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Category Details & Example Questions */}
      {selectedCategory && (
        <div className="mt-gutter-md pt-gutter-md border-t border-outline-subtle">
          <div className="flex flex-wrap items-start justify-between gap-gutter-sm mb-gutter-sm">
            <div className="flex items-start gap-gutter-sm">
              <span className="w-9 h-9 rounded bg-secondary text-primary inline-flex items-center justify-center shrink-0">
                <MaterialIcon name={selectedCategory.icon} className="text-[20px]" />
              </span>
              <div>
                <h2 className="font-title text-title-md text-on-surface">
                  {selectedCategory.title}
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {selectedCategory.description}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className="font-label text-label-md text-on-surface-variant hover:text-on-surface px-2 py-1 rounded"
            >
              {ex.hideExamples}
            </button>
          </div>

          <div className="mt-gutter-sm">
            <p className="font-label text-label-sm text-on-surface-variant uppercase mb-gutter-xs">
              {ex.examplePromptHint}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
              {selectedCategory.exampleQuestions.map((question) => {
                const isActiveQuestion = activeQuery === question;
                return (
                  <button
                    key={question}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onSelectExampleQuestion(question)}
                    className={`text-left p-gutter-sm md:p-gutter-md rounded border transition-colors duration-state-change flex flex-col justify-between gap-gutter-xs disabled:opacity-60 ${
                      isActiveQuestion
                        ? 'bg-primary-container/50 border-primary text-on-surface'
                        : 'bg-surface-subtle border-outline-subtle hover:border-primary text-on-surface'
                    }`}
                  >
                    <span className="font-body text-body-sm">{question}</span>
                    <span className="inline-flex items-center gap-1 font-label text-label-sm text-primary">
                      <span>
                        {isSubmitting && isActiveQuestion
                          ? ex.checkingBtn
                          : ex.askQuestionBtn}
                      </span>
                      <MaterialIcon name="arrow_forward" className="text-[14px]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
