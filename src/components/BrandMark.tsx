interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 32 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#247B72" />
      <circle cx="16" cy="16" r="9" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M16 10L19 16L16 22L13 16L16 10Z" fill="#FFFFFF" />
      <circle cx="16" cy="16" r="2" fill="#247B72" />
    </svg>
  );
}
