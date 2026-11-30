import { LANGUAGE_OPTIONS, type UiLanguage } from '../i18n';
import { useTranslation } from '../i18n/LanguageContext';
import { MaterialIcon } from './MaterialIcon';

interface LanguageSelectorProps {
  compact?: boolean;
  id?: string;
}

export function LanguageSelector({
  compact = false,
  id = 'site-language-selector',
}: LanguageSelectorProps) {
  const { language, setLanguage, t } = useTranslation();

  return (
    <div className="inline-flex items-center gap-1.5 rounded border border-outline-subtle bg-surface-subtle px-2 py-1 min-h-[38px]">
      <MaterialIcon
        name="translate"
        className="text-[16px] text-primary shrink-0"
      />
      {!compact && (
        <label
          htmlFor={id}
          className="hidden xl:inline font-label text-label-sm text-on-surface-variant"
        >
          {t.nav.languageLabel}:
        </label>
      )}
      <select
        id={id}
        aria-label={t.nav.selectLanguageAria}
        value={language}
        onChange={(e) => setLanguage(e.target.value as UiLanguage)}
        className="border-0 bg-transparent py-0 pl-0.5 pr-6 font-label text-label-md text-on-surface focus:ring-0 cursor-pointer"
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.nativeName}
          </option>
        ))}
      </select>
    </div>
  );
}
