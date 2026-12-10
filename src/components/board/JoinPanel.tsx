import clsx from "clsx";
import { Qr } from "./Qr";
export function JoinPanel({
  code,
  joinUrl,
  qrUrl,
  compact,
}: {
  code: string;
  joinUrl: string;
  qrUrl: string;
  compact?: boolean;
}) {
  const display = joinUrl.replace(/^https?:\/\//, "");
  return (
    <section
      className={clsx("join-block", compact && "compact")}
      aria-label="How students join"
    >
      <h2>Join on your phone</h2>
      <div
        className="join-code"
        aria-label={`Class code ${code.split("").join(" ")}`}
      >
        {code}
      </div>
      <p className="join-address">
        <a href={joinUrl}>{display}</a>
      </p>
      <Qr
        value={qrUrl}
        label={`QR code that opens ${qrUrl}`}
        className="join-qr"
      />
      <p className="muted">
        No account needed.
        <br />
        Enter your first name.
      </p>
    </section>
  );
}
