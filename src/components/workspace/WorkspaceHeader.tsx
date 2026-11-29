import { Link } from 'react-router-dom';
import type {
  DetectedLanguage,
  WorkspaceVerificationState,
} from '../../types/portal';
import { getResponseLanguageLabel } from '../../utils/language';
import { BrandMark } from '../BrandMark';
import { MaterialIcon } from '../MaterialIcon';

interface WorkspaceHeaderProps {
  detectedLanguage: DetectedLanguage;
  activeState: WorkspaceVerificationState;
  isEmptySession: boolean;
  onSelectState: (state: WorkspaceVerificationState) => void;
  onClearSession: () => void;
  mobileTab: 'plan' | 'chat';
  onMobileTabChange: (tab: 'plan' | 'chat') => void;
}

const PREVIEW_STATES: { id: WorkspaceVerificationState; label: string }[] = [
  { id: 'preview', label: 'Preview' },
  { id: 'partial', label: 'Partially Confirmed' },
  { id: 'unconfirmed', label: 'Not Confirmed' },
  { id: 'processing', label: 'Processing' },
  { id: 'error', label: 'API Error' },
];

export function WorkspaceHeader({
  detectedLanguage,
  activeState,
  isEmptySession,
  onSelectState,
  onClearSession,
  mobileTab,
  onMobileTabChange,
}: WorkspaceHeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-surface border-b border-outline-subtle">
      {/* Desktop Header */}
      <div className="hidden md:flex max-w-7xl mx-auto px-gutter-lg h-16 items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md shrink-0">
          <Link
            to="/"
            className="inline-flex items-center gap-gutter-xs text-on-surface-variant hover:text-on-surface font-label text-label-lg"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Home</span>
          </Link>
          <span className="text-outline" aria-hidden="true">
            |
          </span>
          <div className="flex items-center gap-gutter-sm">
            <BrandMark size={26} />
            <span className="font-title text-title-md text-on-surface">
              Rescue Workspace
            </span>
          </div>
        </div>

        {/* Prototype Verification State Switcher */}
        <div className="flex items-center gap-gutter-sm overflow-x-auto">
          <span className="font-label text-label-sm text-on-surface-variant uppercase mr-1 hidden xl:inline shrink-0">
            Preview State:
          </span>
          <div
            className="inline-flex items-center rounded border border-outline-subtle bg-surface-subtle p-0.5 gap-0.5"
            role="group"
            aria-label="Verification state preview"
          >
            {PREVIEW_STATES.map((item) => {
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
              Empty
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Header */}
      <div className="md:hidden">
        <div className="px-gutter-md h-14 flex items-center justify-between gap-gutter-sm">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-on-surface-variant font-label text-label-lg min-h-[44px]"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
            <span>Home</span>
          </Link>
          <span className="font-title text-title-md text-on-surface">
            Rescue Workspace
          </span>
          <span className="px-2 py-0.5 rounded bg-secondary text-on-secondary font-label text-label-sm">
            {getResponseLanguageLabel(detectedLanguage).split(' ')[0]}
          </span>
        </div>

        {/* Mobile Tab Switcher: Rescue Plan vs Conversation */}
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
            Rescue Plan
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
            Conversation
          </button>
        </div>
      </div>
    </header>
  );
}
