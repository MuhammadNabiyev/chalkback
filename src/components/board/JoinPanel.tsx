import clsx from "clsx";
import { Qr } from "./Qr";

/** The part of the board the back row reads: where to go and the four letters. */
export function JoinPanel({ code, joinUrl, qrUrl, compact }: { code: string; joinUrl: string; qrUrl: string; compact?: boolean }) {
  const display = joinUrl.replace(/^https?:\/\//, "");
  return (
    <section aria-label="How students join">
      <p className="text-[1.125rem] font-semibold text-ink-2">Open this page on any phone</p>
      <p className={clsx("break-all font-bold tracking-tight text-ink", compact ? "text-[1.25rem]" : "text-[clamp(1.35rem,2.3vw,2rem)]")}>
        {display}
      </p>
      <p className="mt-5 text-[1.125rem] font-semibold text-ink-2">and type this code</p>
      <p
        className={clsx(
          "mt-1 inline-block rounded-xl bg-hi px-[0.18em] py-[0.02em] font-sans font-extrabold uppercase leading-[1.05] text-ink tnum",
          compact ? "text-[clamp(3.5rem,18vw,5.5rem)]" : "text-[clamp(4.5rem,9.5vw,9.5rem)]",
        )}
        style={{ letterSpacing: "0.12em", paddingRight: "0.06em" }}
        aria-label={`Class code ${code.split("").join(" ")}`}
      >
        {code}
      </p>
      <div className="mt-5 flex items-center gap-4">
        <Qr
          value={qrUrl}
          label={`QR code that opens ${qrUrl}`}
          className="w-[8.5rem] shrink-0 rounded-lg bg-white p-1.5 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        />
        <p className="max-w-[12rem] text-[1rem] leading-snug text-ink-2">Or scan this with the phone camera. It fills in the code for you.</p>
      </div>
    </section>
  );
}
