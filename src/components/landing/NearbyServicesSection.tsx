import { useState } from 'react';
import { useTranslation } from '../../i18n/LanguageContext';
import { MaterialIcon } from '../MaterialIcon';

export function NearbyServicesSection() {
  const { t, fontClass } = useTranslation();
  const ns = t.nearbyServices;
  const [pinDraft, setPinDraft] = useState('');
  const [showPlannedNote, setShowPlannedNote] = useState(false);

  return (
    <section
      id="nearby-services"
      className={`bg-surface px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle ${fontClass}`}
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-md md:mb-gutter-lg">
          <div className="max-w-2xl">
            <span className="font-label text-label-sm text-primary uppercase tracking-wider">
              {ns.eyebrow}
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface mt-1 mb-1 md:mb-gutter-sm">
              {ns.heading}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {ns.subcopy}
            </p>
          </div>
          <span className="inline-flex items-center gap-gutter-xs px-3 py-1 rounded-full bg-warning-container text-on-warning-container self-start md:self-auto font-label text-label-sm">
            <MaterialIcon name="location_on" className="text-[15px] shrink-0" />
            <span>{ns.plannedBadge}</span>
          </span>
        </div>

        {/* Planned Location Search Placeholder (No live location search implemented) */}
        <div className="bg-surface-subtle border border-outline-subtle rounded-lg p-gutter-md mb-gutter-md md:mb-gutter-lg">
          <label
            htmlFor="nearby-location-placeholder"
            className="block font-label text-label-sm text-on-surface-variant mb-1.5"
          >
            {ns.locationInputLabel}
          </label>
          <div className="flex flex-col sm:flex-row gap-gutter-sm">
            <input
              id="nearby-location-placeholder"
              type="text"
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value)}
              placeholder={ns.locationPlaceholder}
              className="flex-1 rounded border border-outline-subtle bg-surface px-3 py-2 text-body-sm md:text-body-md text-on-surface placeholder:text-on-surface-variant min-h-[42px]"
            />
            <button
              type="button"
              onClick={() => setShowPlannedNote(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded border border-outline bg-surface hover:bg-surface-container text-on-surface font-label text-label-lg min-h-[42px] transition-colors duration-state-change shrink-0"
            >
              <MaterialIcon name="my_location" className="text-[18px] text-primary" />
              <span>{ns.searchSoonBtn}</span>
            </button>
          </div>
          {showPlannedNote && (
            <p
              role="status"
              className="mt-gutter-sm font-body text-body-sm text-on-surface-variant"
            >
              {ns.locationPendingNotice}
            </p>
          )}
        </div>

        {/* Citizen Center Placeholder Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md md:gap-gutter-lg items-stretch">
          {ns.cards.map((card) => (
            <div
              key={card.id}
              className="bg-surface-subtle border border-outline-subtle rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-sm"
            >
              <div>
                <div className="w-10 h-10 rounded bg-secondary text-primary inline-flex items-center justify-center mb-gutter-sm">
                  <MaterialIcon name={card.icon} className="text-[22px]" />
                </div>
                <h3 className="font-title text-title-md md:text-title-lg text-on-surface mb-1">
                  {card.title}
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {card.description}
                </p>
              </div>
              <p className="pt-gutter-sm border-t border-outline-subtle font-body text-body-sm text-on-surface">
                {card.servicesNote}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
