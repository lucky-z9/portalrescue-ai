import { BrandMark } from './BrandMark';

export function SiteFooter() {
  return (
    <footer className="bg-surface-subtle md:bg-surface border-t border-outline-subtle py-8 md:py-12">
      {/* Desktop Footer */}
      <div className="hidden md:block max-w-7xl mx-auto px-gutter-lg">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-xl pb-10 border-b border-outline-subtle">
          <div className="md:col-span-1">
            <div className="flex items-center gap-gutter-sm mb-gutter-sm">
              <BrandMark size={28} />
              <span className="font-title text-title-md text-on-surface">
                PortalRescue AI
              </span>
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              An independent public-service assistance platform helping citizens understand portal steps in Hindi, Hinglish, and English.
            </p>
          </div>

          <div>
            <h4 className="font-label text-label-sm text-on-surface uppercase mb-gutter-md">
              Navigation
            </h4>
            <ul className="flex flex-col gap-gutter-sm text-body-sm text-on-surface-variant">
              <li>
                <a href="#home" className="hover:text-on-surface">
                  Home
                </a>
              </li>
              <li>
                <a href="#services" className="hover:text-on-surface">
                  Services
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-on-surface">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#portal-health" className="hover:text-on-surface">
                  Portal Health
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-on-surface">
                  About
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-label text-label-sm text-on-surface uppercase mb-gutter-md">
              Supported Categories
            </h4>
            <ul className="flex flex-col gap-gutter-sm text-body-sm text-on-surface-variant">
              <li>Aadhaar &amp; PAN Services</li>
              <li>Scholarship Services (NSP)</li>
              <li>Government Exams</li>
              <li>Farmer Schemes (PM-KISAN)</li>
              <li>Payments &amp; Benefits</li>
            </ul>
          </div>

          <div>
            <h4 className="font-label text-label-sm text-on-surface uppercase mb-gutter-md">
              Privacy &amp; Safety
            </h4>
            <ul className="flex flex-col gap-gutter-sm text-body-sm text-on-surface-variant">
              <li>Never share Aadhaar, OTP, or passwords.</li>
              <li>Verify final steps on official .gov.in portals.</li>
              <li>
                <a href="#about" className="hover:text-on-surface">
                  About &amp; Contact
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-gutter-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-md text-body-sm text-on-surface-variant">
          <p>
            PortalRescue AI provides informational assistance using publicly available sources. Always refer to the relevant official government portal or department for final instructions and decisions.
          </p>
          <span className="font-mono text-mono-sm shrink-0">
            © 2026 PortalRescue AI
          </span>
        </div>
      </div>

      {/* Mobile Footer */}
      <div className="md:hidden px-gutter-md text-body-sm text-on-surface-variant">
        <p className="font-title text-title-md text-on-surface mb-1">
          PortalRescue AI
        </p>
        <p className="mb-gutter-md">
          PortalRescue AI provides informational assistance using publicly available sources. Always refer to the relevant official government portal or department for final instructions and decisions.
        </p>
        <p className="font-mono text-mono-sm">© 2026 PortalRescue AI</p>
      </div>
    </footer>
  );
}
