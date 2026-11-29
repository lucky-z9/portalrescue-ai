import { Link } from 'react-router-dom';
import { SERVICE_DISCOVERY_ITEMS } from '../../data/landingData';
import { MaterialIcon } from '../MaterialIcon';

export function ServiceDiscoverySection() {
  return (
    <section
      id="services"
      className="bg-surface px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle"
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        <div className="max-w-2xl mb-gutter-md md:mb-gutter-xl">
          <span className="hidden md:inline font-label text-label-sm text-primary uppercase tracking-wider">
            Service Discovery
          </span>
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface md:mt-1 mb-1 md:mb-gutter-sm">
            What do you need help with?
          </h2>
          <p className="font-body text-body-md md:text-body-lg text-on-surface-variant">
            <span className="md:hidden">
              Explore common public services and get guidance.
            </span>
            <span className="hidden md:inline">
              Explore common public services and get guidance for the problem you&apos;re facing.
            </span>
          </p>
        </div>

        {/* Desktop 3-column Grid */}
        <div className="hidden md:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
          {SERVICE_DISCOVERY_ITEMS.map((item) => (
            <Link
              key={item.id}
              to={`/workspace?category=${encodeURIComponent(item.id)}`}
              className="h-full text-left bg-surface border border-outline-subtle rounded-lg p-gutter-lg hover:border-primary hover:shadow-sm transition-colors duration-state-change cursor-pointer flex flex-col justify-between gap-gutter-md"
            >
              <div>
                <div className="w-10 h-10 rounded bg-secondary text-primary inline-flex items-center justify-center mb-gutter-md">
                  <MaterialIcon name={item.icon} className="text-[22px]" />
                </div>
                <h3 className="font-title text-title-lg text-on-surface mb-gutter-xs">
                  {item.title}
                </h3>
                <ul className="text-body-sm text-on-surface-variant flex flex-col gap-1">
                  {item.bullets.map((bullet) => (
                    <li key={bullet}>• {bullet}</li>
                  ))}
                </ul>
              </div>
              <span className="inline-flex items-center gap-gutter-xs text-primary font-label text-label-lg">
                <span>Explore Service</span>
                <MaterialIcon name="arrow_forward" className="text-[16px]" />
              </span>
            </Link>
          ))}
        </div>

        {/* Mobile Compact Row Cards */}
        <div className="md:hidden grid grid-cols-1 gap-gutter-sm">
          {SERVICE_DISCOVERY_ITEMS.map((item) => (
            <Link
              key={item.id}
              to={`/workspace?category=${encodeURIComponent(item.id)}`}
              className="p-gutter-md rounded-lg border border-outline-subtle bg-surface hover:border-primary flex items-center justify-between gap-gutter-sm min-h-[56px] transition-colors duration-state-change"
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="w-9 h-9 rounded bg-secondary text-primary inline-flex items-center justify-center shrink-0">
                  <MaterialIcon name={item.icon} className="text-[20px]" />
                </span>
                <div>
                  <h3 className="font-title text-title-md text-on-surface">
                    {item.title}
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {item.mobileSummary}
                  </p>
                </div>
              </div>
              <MaterialIcon
                name="arrow_forward"
                className="text-[18px] text-primary shrink-0"
              />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
