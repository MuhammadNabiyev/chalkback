import clsx from "clsx";
import Link from "next/link";

type Variant = "primary" | "red" | "outline" | "ghost" | "hi";
type Size = "md" | "lg";
export function btn(
  variant: Variant = "primary",
  size: Size = "md",
  extra?: string,
) {
  return clsx(
    "btn",
    variant === "outline" && "secondary",
    variant === "ghost" && "quiet",
    variant === "hi" && "accent",
    size === "lg" && "btn-lg",
    extra,
  );
}
export function Wordmark({
  href = "/",
  className,
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link href={href} className={clsx("brand", className)}>
      chalkback<b>.</b>
    </Link>
  );
}
export function SiteHeader({
  children,
  wide,
}: {
  children?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className={clsx("topbar no-print", wide && "wide")}>
        <div className="wrap">
          <Wordmark />
          <nav aria-label="Main">{children}</nav>
        </div>
      </header>
    </>
  );
}
export const fieldClass = "cb-field";
export function Label({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="cb-label">
      {children}
    </label>
  );
}
