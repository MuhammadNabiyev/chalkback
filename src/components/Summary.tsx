"use client";

import clsx from "clsx";
import { Printer } from "lucide-react";
import { useMemo } from "react";
import { classSummary } from "@/lib/stats";
import type { AnswerRow, Participant, Question } from "@/lib/types";
import { btn } from "./ui";

/** The end-of-lesson page. Reads well on a screen and prints on one or two sheets of A4. */
export function Summary({
  title,
  dateLabel,
  questions,
  participants,
  answers,
  actions,
}: {
  title: string;
  dateLabel: string;
  questions: Question[];
  participants: Participant[];
  answers: AnswerRow[];
  actions?: React.ReactNode;
}) {
  const s = useMemo(() => classSummary(questions, participants, answers), [questions, participants, answers]);
  const students = [...s.scores].reverse();

  return (
    <article className="print-page mx-auto w-full max-w-4xl px-5 pb-24 pt-4 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[1rem] font-semibold text-ink-2">Class summary · {dateLabel}</p>
          <h1 className="mt-1 text-balance font-display text-[clamp(2rem,4vw,3.25rem)] font-bold leading-[1.05] tracking-tight">{title}</h1>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <button type="button" className={btn("outline")} onClick={() => window.print()}>
            <Printer size={18} strokeWidth={2.25} /> Print
          </button>
          {actions}
        </div>
      </div>

      <p className="mt-5 text-[1.25rem] leading-snug">
        <span className="tnum font-bold">{s.students}</span> {s.students === 1 ? "student" : "students"} gave{" "}
        <span className="tnum font-bold">{s.totalAnswers}</span> {s.totalAnswers === 1 ? "answer" : "answers"}.{" "}
        {s.averagePct === null ? null : (
          <>
            Overall, <span className="tnum font-bold">{s.averagePct}%</span> of answers were correct.
          </>
        )}
      </p>

      <section className="mt-10" aria-labelledby="reteach-h">
        <h2 id="reteach-h" className="font-display text-[1.75rem] font-bold tracking-tight">
          Reteach first
        </h2>
        {s.reteach ? (
          <div className="mt-3 rounded-xl bg-red px-6 py-5 text-white print:border-2 print:border-ink print:bg-white print:text-ink">
            <p className="text-[1.25rem] font-semibold">
              Question <span className="tnum">{s.reteach.index + 1}</span>: {s.reteach.prompt}
            </p>
            <p className="mt-2 text-[1.0625rem]">
              <strong className="tnum">{s.reteach.pctCorrect}%</strong> got it right.
              {s.reteach.wrong ? (
                <>
                  {" "}
                  Most common wrong answer: <strong>{s.reteach.wrong.label}</strong> ({s.reteach.wrong.count} of {s.reteach.responses}).
                </>
              ) : null}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-ink-2">Nothing stands out: either every question was answered correctly, or too few students answered to tell.</p>
        )}
      </section>

      <section className="mt-10" aria-labelledby="qs-h">
        <h2 id="qs-h" className="font-display text-[1.75rem] font-bold tracking-tight">
          Question by question
        </h2>
        <ol className="mt-3 divide-y divide-line border-y border-line">
          {s.stats.map((q) => (
            <li key={q.questionId} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-baseline gap-x-4 py-3.5 [break-inside:avoid]">
              <span className="font-display text-[1.5rem] font-bold text-ink-2 tnum">{q.index + 1}</span>
              <div className="min-w-0">
                <p className="font-semibold">{q.prompt}</p>
                <p className="text-[0.9375rem] text-ink-2">
                  <span className="tnum">
                    {q.responses} of {s.students} answered
                  </span>
                  {q.wrong ? (
                    <>
                      {" "}
                      · Most common wrong answer: <strong className="text-ink">{q.wrong.label}</strong> <span className="tnum">({q.wrong.count})</span>
                    </>
                  ) : null}
                </p>
              </div>
              <p className={clsx("font-display text-[1.75rem] font-bold tnum", q.pctCorrect !== null && q.pctCorrect < 50 ? "text-red-deep" : "text-ink")}>
                {q.pctCorrect === null ? "–" : `${q.pctCorrect}%`}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10" aria-labelledby="st-h">
        <h2 id="st-h" className="font-display text-[1.75rem] font-bold tracking-tight">
          Students
        </h2>
        <p className="text-[0.9375rem] text-ink-2">Lowest score first, so you can see who may need a hand.</p>
        {students.length === 0 ? (
          <p className="mt-3 text-ink-2">Nobody joined this session.</p>
        ) : (
          <table className="mt-3 w-full border-y border-line text-left">
            <thead>
              <tr className="text-[0.9375rem] text-ink-2">
                <th className="py-2 pr-4 font-semibold">Name</th>
                <th className="py-2 pr-4 font-semibold">Correct</th>
                <th className="py-2 font-semibold">Answered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {students.map((st) => (
                <tr key={st.participantId}>
                  <td className="py-2 pr-4 font-semibold">{st.name}</td>
                  <td className="py-2 pr-4 tnum">
                    {st.correct} of {questions.length}
                  </td>
                  <td className="py-2 tnum text-ink-2">
                    {st.answered} of {questions.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </article>
  );
}
