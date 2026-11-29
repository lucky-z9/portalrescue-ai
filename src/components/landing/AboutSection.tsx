import { ABOUT_PILLARS } from '../../data/landingData';
import { MaterialIcon } from '../MaterialIcon';

export function AboutSection() {
  return (
    <section
      id="about"
      className="bg-surface md:bg-surface-subtle px-gutter-md py-8 md:px-0 md:py-section border-b border-outline-subtle"
    >
      <div className="max-w-7xl mx-auto md:px-gutter-lg">
        {/* Desktop Layout */}
        <div className="hidden md:grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <div className="lg:col-span-5">
            <span className="font-label text-label-sm text-primary uppercase tracking-wider">
              About PortalRescue AI
            </span>
            <h2 className="font-headline text-headline-lg text-on-surface mt-1 mb-gutter-md">
              Making public-service information easier to understand.
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant mb-gutter-lg">
              PortalRescue AI helps users navigate complex public-service information by connecting their questions with relevant public sources and presenting understandable next steps.
            </p>
            <div className="p-gutter-md rounded-lg bg-secondary text-on-secondary flex items-start gap-gutter-sm">
              <MaterialIcon
                name="verified_user"
                className="text-[20px] text-primary mt-0.5 shrink-0"
              />
              <p className="font-body text-body-sm">
                <strong>Independence statement:</strong> PortalRescue AI is an independent assistance platform and is not affiliated with or operated by any government department.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            {ABOUT_PILLARS.map((pillar) => (
              <div
                key={pillar.id}
                className="bg-surface border border-outline-subtle rounded-lg p-gutter-lg"
              >
                <MaterialIcon
                  name={pillar.icon}
                  className="text-[24px] text-primary mb-gutter-sm"
                />
                <h3 className="font-title text-title-md text-on-surface mb-1">
                  {pillar.title}
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Mobile Layout */}
        <div className="md:hidden">
          <h2 className="font-headline text-headline-lg-mobile text-on-surface mb-gutter-sm">
            Making public-service information easier to understand.
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant mb-gutter-md">
            PortalRescue AI is an independent assistance platform and is not affiliated with or operated by any government department.
          </p>
        </div>
      </div>
    </section>
  );
}
