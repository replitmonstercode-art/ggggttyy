interface BrandLogoProps {
  variant?: "login" | "sidebar" | "compact" | "mark";
  className?: string;
}

/** Keep the supplied artwork; its white-theme colors are defined in index.css. */
export function BrandLogo({ variant = "sidebar", className = "" }: BrandLogoProps) {
  return (
    <div className={`brand-logo brand-logo--${variant} ${className}`}>
      <img
        src="/brand/atlantic-payments-logo.png"
        alt="ATLANTIC PAYMENTS"
        width={640}
        height={640}
        draggable={false}
      />
    </div>
  );
}
