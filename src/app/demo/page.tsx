"use client";

import { FastForward, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LiveBoard } from "@/components/board/LiveBoard";
import { Summary } from "@/components/Summary";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SiteHeader, btn } from "@/components/ui";
import { useOrigin } from "@/lib/client/origin";
import { DEMO_CODE } from "@/lib/code";
import { formatDate } from "@/lib/format";
import { SAMPLE_EN } from "@/lib/samples";
import { SIMULATION_LENGTH_MS, simulateClass } from "@/lib/simulate";
import type { AnswerRow, Participant } from "@/lib/types";

const START_AT = 28_000; // open on a class already under way

type Real = { participants: Participant[]; answers: AnswerRow[] };

/**
 * Demo mode: the seeded sample worksheet and a simulated class, no sign-up.
 * The simulated students are a pure function of elapsed time. Real phones that
 * join with the code DEMO are read from the server and merged into the same board.
 */
export default function DemoPage() {
  const [elapsed, setElapsed] = useState(START_AT);
  const [ended, setEnded] = useState(false);
  const origin = useOrigin();
  const [real, setReal] = useState<Real>({ participants: [], answers: [] });
  const [endedOn, setEndedOn] = useState("");

  // The simulated clock: it stops moving once nothing more can happen.
  useEffect(() => {
    if (ended) return;
    const t = setInterval(
      () => setElapsed((e) => Math.min(e + 500, SIMULATION_LENGTH_MS)),
      500,
    );
    return () => clearInterval(t);
  }, [ended]);

  // Real students who joined the demo from a phone.
  useEffect(() => {
    if (ended) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      try {
        const res = await fetch("/api/demo/state", { cache: "no-store" });
        if (res.ok && alive) {
          const body = (await res.json()) as Real;
          setReal((prev) =>
            prev.participants.length === body.participants.length &&
            prev.answers.length === body.answers.length
              ? prev
              : body,
          );
        }
      } catch {
        /* the simulated class keeps working offline */
      }
      if (alive && !document.hidden) timer = setTimeout(tick, 2500);
    }
    const onVisible = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        void tick();
      }
    };
    void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ended]);

  const sim = useMemo(
    () => simulateClass({ questions: SAMPLE_EN.questions, elapsedMs: elapsed }),
    [elapsed],
  );
  const participants = useMemo(
    () => [...real.participants, ...sim.participants],
    [real.participants, sim.participants],
  );
  const answers = useMemo(
    () => [...real.answers, ...sim.answers],
    [real.answers, sim.answers],
  );

  function restart() {
    setElapsed(START_AT);
    setEnded(false);
  }

  const notice = (
    <p role="note" className="demo-notice">
      <strong>Demo mode.</strong> The students on this board are simulated and
      answer on their own schedule. Scan the QR code, or open the page and type{" "}
      <strong>{DEMO_CODE}</strong>, to join as a real student: your answers
      appear here too.
    </p>
  );

  return (
    <>
      <SiteHeader wide>
        <Link href="/login" className={btn("outline")}>
          Teacher sign in
        </Link>
      </SiteHeader>
      {ended ? (
        <Summary
          title={SAMPLE_EN.title}
          dateLabel={`${endedOn} · demo`}
          questions={SAMPLE_EN.questions}
          participants={participants}
          answers={answers}
          actions={
            <button type="button" className={btn("red")} onClick={restart}>
              <RotateCcw size={18} strokeWidth={2.25} /> Run the demo again
            </button>
          }
        />
      ) : (
        <LiveBoard
          title={SAMPLE_EN.title}
          code={DEMO_CODE}
          joinUrl={`${origin}/play`}
          qrUrl={`${origin}/play/${DEMO_CODE}`}
          questions={SAMPLE_EN.questions}
          participants={participants}
          answers={answers}
          notice={notice}
          actions={
            <>
              <button
                type="button"
                className={btn("outline")}
                onClick={() =>
                  setElapsed((e) => Math.min(e + 30_000, SIMULATION_LENGTH_MS))
                }
              >
                <FastForward size={18} strokeWidth={2.25} /> Skip ahead 30 s
              </button>
              <button type="button" className={btn("ghost")} onClick={restart}>
                <RotateCcw size={18} strokeWidth={2.25} /> Restart
              </button>
              <ConfirmDialog
                trigger={
                  <button type="button" className={btn("red")}>
                    End session
                  </button>
                }
                title="End the demo session?"
                description="You will get the printable class summary, the same page a teacher gets at the end of a real lesson."
                confirmLabel="End session"
                cancelLabel="Keep class open"
                tone="red"
                onConfirm={() => {
                  setEndedOn(formatDate(new Date().toISOString()));
                  setEnded(true);
                }}
              />
            </>
          }
        />
      )}
    </>
  );
}
