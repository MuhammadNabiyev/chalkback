import clsx from "clsx";
import Link from "next/link";

type Variant = "primary" | "red" | "outline" | "ghost" | "hi";
type Size = "md" | "lg";

/** Class names for anything that looks like a button: <button>, <Link>, <a>. */
export function btn(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return clsx(
    "inline-flex items-center justify-center gap-2 rounded-lg font-semibold leading-none transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-50 select-none",
    size === "md" && "min-h-11 px-4 text-[1rem]",
    size === "lg" && "min-h-14 px-6 text-[1.125rem]",
    variant === "primary" && "bg-ink text-paper hover:bg-[#2b2f38] active:bg-black",
    variant === "red" && "bg-red text-white hover:bg-red-deep active:bg-[#8c190b]",
    variant === "hi" && "bg-hi text-ink hover:bg-[#d4e03a] active:bg-[#c6d22f]",
    variant === "outline" && "border-2 border-ink text-ink hover:bg-ink hover:text-paper",
    variant === "ghost" && "text-ink hover:bg-paper-2",
    extra,
  );
}

export function Wordmark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={clsx("font-display text-[1.5rem] font-bold tracking-tight text-ink", className)}>
      Chalk<span className="swipe">back</span>
    </Link>
  );
}

export function SiteHeader({ children, wide }: { children?: React.ReactNode; wide?: boolean }) {
  return (
    <header
      className={clsx(
        "no-print mx-auto flex w-full items-center justify-between gap-4 px-5 py-5",
        wide ? "max-w-[96rem] sm:px-10" : "max-w-6xl sm:px-8",
      )}
    >
      <Wordmark />
      <nav className="flex items-center gap-2">{children}</nav>
    </header>
  );
}

export const fieldClass =
  "block w-full rounded-lg border-2 border-ink bg-white px-3.5 py-2.5 text-[1.0625rem] text-ink placeholder:text-[#6b707a] focus:border-red";

export function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[0.9375rem] font-semibold text-ink">
      {children}
    </label>
  );
}
