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
  const slash = display.indexOf("/");
  const host = slash === -1 ? display : display.slice(0, slash);
  const path = slash === -1 ? "" : display.slice(slash);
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
        {/* Break only between host and path, never inside a word. */}
        <a href={joinUrl}>
          <span className="join-host">{host}</span>
          <wbr />
          <span className="join-path">{path}</span>
        </a>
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
