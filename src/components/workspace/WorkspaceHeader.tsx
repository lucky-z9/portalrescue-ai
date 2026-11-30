import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/LanguageContext';
import type { WorkspaceVerificationState } from '../../types/portal';
import { BrandMark } from '../BrandMark';
import { LanguageSelector } from '../LanguageSelector';
import { MaterialIcon } from '../MaterialIcon';

interface WorkspaceHeaderProps {
  activeState: WorkspaceVerificationState;
  isEmptySession: boolean;
  onSelectState: (state: WorkspaceVerificationState) => void;
  onClearSession: () => void;
  mobileTab: 'plan' | 'chat';
  onMobileTabChange: (tab: 'plan' | 'chat') => void;
}

export function WorkspaceHeader({
  activeState,
  isEmptySession,
  onSelectState,
  onClearSession,
  mobileTab,
  onMobileTabChange,
}: WorkspaceHeaderProps) {
  const { t, fontClass } = useTranslation();
  const h = t.workspace.header;
  const labels = t.workspace.stateLabels;

  const previewStates: { id: WorkspaceVerificationState; label: string }[] = [
    { id: 'preview', label: labels.preview },
    { id: 'partial', label: labels.partial },
    { id: 'unconfirmed', label: labels.unconfirmed },
    { id: 'processing', label: labels.processing },
    { id: 'error', label: labels.error },
  ];

  return (
    <header
      className={`sticky top-0 z-40 bg-surface border-b border-outline-subtle ${fontClass}`}
    >
      {/* Desktop Header */}
      <div className="hidden md:flex max-w-7xl mx-auto px-gutter-lg h-16 items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md shrink-0">
          <Link
            to="/"
            className="inline-flex items-center gap-gutter-xs text-on-surface-variant hover:text-on-surface font-label text-label-lg"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>{h.home}</span>
          </Link>
          <span className="text-outline" aria-hidden="true">
            |
          </span>
          <div className="flex items-center gap-gutter-sm">
            <BrandMark size={26} />
            <span className="font-title text-title-md text-on-surface">
              {h.title}
            </span>
          </div>
        </div>

        {/* Language Selector + Prototype Preview State Switcher */}
        <div className="flex items-center gap-gutter-sm overflow-x-auto">
          <LanguageSelector compact id="workspace-desktop-lang" />

          <span className="font-label text-label-sm text-on-surface-variant uppercase ml-1 hidden xl:inline shrink-0">
            {h.previewStateLabel}
          </span>
          <div
            className="inline-flex items-center rounded border border-outline-subtle bg-surface-subtle p-0.5 gap-0.5"
            role="group"
            aria-label={h.previewStateLabel}
          >
            {previewStates.map((item) => {
              const isSelected = !isEmptySession && activeState === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectState(item.id)}
                  aria-pressed={isSelected}
                  className={`px-2.5 py-1 rounded-sm font-label text-label-md whitespace-nowrap transition-colors duration-state-change ${
                    isSelected
                      ? 'bg-surface text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onClearSession}
              aria-pressed={isEmptySession}
              className={`px-2.5 py-1 rounded-sm font-label text-label-md whitespace-nowrap transition-colors duration-state-change ${
                isEmptySession
                  ? 'bg-surface text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {h.emptyBtn}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Header */}
      <div className="md:hidden">
        <div className="px-gutter-md h-14 flex items-center justify-between gap-gutter-xs">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-on-surface-variant font-label text-label-md min-h-[44px]"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>{h.home}</span>
          </Link>
          <span className="font-title text-title-md text-on-surface truncate">
            {h.title}
          </span>
          <LanguageSelector compact id="workspace-mobile-lang" />
        </div>

        {/* Mobile Tab Switcher */}
        <div className="px-gutter-md pb-gutter-sm flex gap-gutter-xs">
          <button
            type="button"
            onClick={() => onMobileTabChange('plan')}
            className={`flex-1 py-2 rounded font-label text-label-md min-h-[40px] transition-colors duration-state-change ${
              mobileTab === 'plan'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-subtle border border-outline-subtle text-on-surface-variant'
            }`}
          >
            {h.mobilePlanTab}
          </button>
          <button
            type="button"
            onClick={() => onMobileTabChange('chat')}
            className={`flex-1 py-2 rounded font-label text-label-md min-h-[40px] transition-colors duration-state-change ${
              mobileTab === 'chat'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-subtle border border-outline-subtle text-on-surface-variant'
            }`}
          >
            {h.mobileChatTab}
          </button>
        </div>
      </div>
    </header>
  );
}
