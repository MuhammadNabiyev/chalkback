"use client";

import NumberFlow from "@number-flow/react";
import clsx from "clsx";
import { useMemo } from "react";
import { classSummary } from "@/lib/stats";
import type { AnswerRow, Participant, Question, QuestionStat } from "@/lib/types";
import { JoinPanel } from "./JoinPanel";

export type BoardProps = {
  title: string;
  code: string;
  joinUrl: string;
  qrUrl: string;
  questions: Question[];
  participants: Participant[];
  answers: AnswerRow[];
  ended?: boolean;
  /** Buttons and links for the top right (End session, Back to teacher page...). */
  actions?: React.ReactNode;
  /** Something that must be read before the board, such as "This is a simulated class". */
  notice?: React.ReactNode;
};

/** The teacher's live view, drawn for a projector. Pure: give it rows, it draws the board. */
export function LiveBoard({ title, code, joinUrl, qrUrl, questions, participants, answers, ended, actions, notice }: BoardProps) {
  const summary = useMemo(() => classSummary(questions, participants, answers), [questions, participants, answers]);
  const perStudent = useMemo(() => {
    const m = new Map(summary.scores.map((s) => [s.participantId, s]));
    return participants.map((p) => ({ ...p, answered: m.get(p.id)?.answered ?? 0 }));
  }, [participants, summary.scores]);

  return (
    <div className="mx-auto w-full max-w-[96rem] px-5 pb-16 pt-5 sm:px-10">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          <p className="text-[1rem] font-semibold text-ink-2">{ended ? "Session ended" : "Live now"}</p>
          <h1 className="max-w-[40ch] text-balance text-[clamp(1.5rem,2.4vw,2.25rem)] font-bold leading-tight tracking-tight">{title}</h1>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>
      </div>

      {notice ? <div className="mt-4">{notice}</div> : null}

      <div className="mt-8 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(24rem,32rem)_minmax(0,1fr)]">
        <aside className="min-w-0 space-y-10">
          {ended ? null : <JoinPanel code={code} joinUrl={joinUrl} qrUrl={qrUrl} />}
          <Roster people={perStudent} total={questions.length} />
        </aside>

        <div className="min-w-0 space-y-8">
          <ReteachFirst stat={summary.reteach} students={summary.students} />
          <ol className="divide-y divide-line border-y border-line" aria-label="Questions">
            {summary.stats.map((s) => (
              <QuestionRow key={s.questionId} stat={s} students={summary.students} isReteach={summary.reteach?.questionId === s.questionId} />
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function Roster({ people, total }: { people: (Participant & { answered: number })[]; total: number }) {
  return (
    <section aria-label="Students in the class">
      <h2 className="text-[1.5rem] font-bold tracking-tight">
        In the class <span className="tnum text-ink-2">({people.length})</span>
      </h2>
      {people.length === 0 ? (
        <p className="mt-2 max-w-[28ch] text-[1.0625rem] text-ink-2">Nobody yet. Names appear here the moment a student joins.</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
          {people.map((p) => (
            <li key={p.id} className="flex items-baseline gap-1.5 text-[1.125rem] font-semibold">
              <span>{p.name}</span>
              <span className={clsx("tnum text-[0.875rem] font-medium", p.answered >= total && total > 0 ? "text-ok" : "text-ink-2")}>
                {p.answered}/{total}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReteachFirst({ stat, students }: { stat: QuestionStat | null; students: number }) {
  if (!stat) {
    return (
      <section aria-label="Reteach first" className="rounded-2xl border-2 border-dashed border-line px-6 py-7">
        <h2 className="font-display text-[clamp(1.5rem,2.4vw,2.25rem)] font-bold leading-tight tracking-tight">Reteach first</h2>
        <p className="mt-2 max-w-[44ch] text-[1.125rem] text-ink-2">
          {students === 0
            ? "Waiting for students to join."
            : "The weakest question shows up here once a few students have answered. If everyone gets everything right, it stays empty."}
        </p>
      </section>
    );
  }
  return (
    <section aria-label="Reteach first" className="rounded-2xl bg-red px-6 py-7 text-white sm:px-9 sm:py-9">
      <h2 className="font-display text-[clamp(2rem,3.6vw,3.5rem)] font-bold leading-[1.05] tracking-tight">
        Reteach question {stat.index + 1} first.
      </h2>
      <p className="mt-4 max-w-[34ch] text-[clamp(1.25rem,1.9vw,1.75rem)] font-semibold leading-snug">{stat.prompt}</p>
      <p className="mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-[clamp(1.1rem,1.5vw,1.375rem)]">
        <span>
          <strong className="tnum font-extrabold">{stat.pctCorrect}%</strong> got it right
        </span>
        {stat.wrong ? (
          <span>
            Most common wrong answer: <strong className="font-extrabold">{stat.wrong.label}</strong>
            <span className="tnum"> ({stat.wrong.count} of {stat.responses})</span>
          </span>
        ) : null}
      </p>
    </section>
  );
}

function QuestionRow({ stat, students, isReteach }: { stat: QuestionStat; students: number; isReteach: boolean }) {
  const pct = stat.pctCorrect;
  const weak = pct !== null && pct < 50;
  return (
    <li className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 py-5 sm:grid-cols-[3.25rem_minmax(0,1fr)_auto] sm:gap-x-6">
      <span className="font-display text-[2rem] font-bold leading-none text-ink-2 tnum sm:text-[2.75rem]">{stat.index + 1}</span>
      <div className="min-w-0">
        <p className="text-[clamp(1.125rem,1.6vw,1.5rem)] font-semibold leading-snug">{stat.prompt}</p>
        <div
          className="mt-3 h-3 overflow-hidden rounded-full bg-paper-2"
          role="img"
          aria-label={pct === null ? "No answers yet" : `${pct} percent correct`}
        >
          <div
            className={clsx("h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none", weak ? "bg-red" : "bg-ink")}
            style={{ width: `${pct ?? 0}%` }}
          />
        </div>
        <p className="mt-2 text-[1rem] text-ink-2">
          <span className="tnum">
            {stat.responses} of {students} answered
          </span>
          {stat.wrong ? (
            <>
              {" "}
              <span aria-hidden>·</span> Most common wrong answer:{" "}
              <strong className={clsx("font-bold", isReteach ? "text-red-deep" : "text-ink")}>{stat.wrong.label}</strong>{" "}
              <span className="tnum">({stat.wrong.count})</span>
            </>
          ) : null}
        </p>
      </div>
      <p
        className={clsx(
          "min-w-[3.4ch] text-right font-display text-[clamp(2.25rem,4.4vw,4.25rem)] font-bold leading-none tracking-tight tnum",
          weak ? "text-red-deep" : "text-ink",
        )}
      >
        {pct === null ? <span className="text-ink-2">–</span> : <NumberFlow value={pct} suffix="%" format={{ maximumFractionDigits: 0 }} />}
      </p>
    </li>
  );
}
