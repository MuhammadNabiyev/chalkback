"use client";

import clsx from "clsx";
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
  const s = useMemo(
    () => classSummary(questions, participants, answers),
    [questions, participants, answers],
  );
  const students = [...s.scores].reverse();

  return (
    <main id="main" className="wrap summary-main">
      <div className="page-head no-print">
        <p>Lesson summary</p>
        <div className="actions">
          {actions}
          <button
            type="button"
            className={btn()}
            onClick={() => window.print()}
          >
            Print summary
          </button>
        </div>
      </div>
      <article className="report print-page">
        <header className="summary-title">
          <div>
            <h1>{title}</h1>
            <p>Lesson summary · {dateLabel}</p>
          </div>
          <span className="tag">Class results</span>
        </header>
        <div className="summary-stats">
          <div>
            <strong>
              {s.scores.filter((st) => st.answered >= questions.length).length}{" "}
              / {s.students}
            </strong>
            <span>Students finished</span>
          </div>
          <div>
            <strong>{s.averagePct === null ? "—" : `${s.averagePct}%`}</strong>
            <span>Answers correct</span>
          </div>
          <div>
            <strong>{questions.length}</strong>
            <span>Questions</span>
          </div>
        </div>
        <table className="results">
          <caption>Question-by-question results</caption>
          <thead>
            <tr>
              <th scope="col">Question</th>
              <th scope="col">Correct</th>
              <th scope="col">Common wrong answer</th>
              <th scope="col">Answered</th>
            </tr>
          </thead>
          <tbody>
            {s.stats.map((q) => (
              <tr
                key={q.questionId}
                className={clsx(
                  s.reteach?.questionId === q.questionId && "weak-row",
                )}
              >
                <td>
                  Q{q.index + 1} · {q.prompt}
                </td>
                <td>
                  <strong>
                    {q.pctCorrect === null
                      ? "No answers yet"
                      : `${q.pctCorrect}%`}
                  </strong>
                </td>
                <td>
                  {q.wrong ? (
                    <>
                      {q.wrong.label}{" "}
                      <span className="small">({q.wrong.count})</span>
                    </>
                  ) : (
                    "None"
                  )}
                </td>
                <td>
                  {q.responses}/{s.students}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <section className="reteach" aria-labelledby="reteach-h">
          <h2 id="reteach-h">
            {s.reteach
              ? `Next lesson: revisit question ${s.reteach.index + 1}.`
              : "No question stands out yet."}
          </h2>
          {s.reteach ? (
            <>
              <p className="mt-3">{s.reteach.prompt}</p>
              <p className="mt-3">
                <strong>{s.reteach.pctCorrect}% correct.</strong>
                {s.reteach.wrong ? (
                  <>
                    {" "}
                    Most common wrong answer:{" "}
                    <strong>{s.reteach.wrong.label}</strong> (
                    {s.reteach.wrong.count} of {s.reteach.responses}).
                  </>
                ) : null}
              </p>
            </>
          ) : (
            <p className="mt-3">
              Either every question was answered correctly, or too few students
              answered to tell.
            </p>
          )}
        </section>
        <section className="mt-10" aria-labelledby="st-h">
          <h2
            id="st-h"
            className="font-display text-[1.75rem] font-bold tracking-tight"
          >
            Students
          </h2>
          <p className="text-[0.9375rem] text-ink-2">
            Lowest score first, so you can see who may need a hand.
          </p>
          {students.length === 0 ? (
            <p className="mt-3 text-ink-2">Nobody joined this session.</p>
          ) : (
            <table className="mt-3 w-full border-y border-line text-left">
              <caption className="sr-only">
                Student answers and correct totals
              </caption>
              <thead>
                <tr className="text-[0.9375rem] text-ink-2">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Name
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Correct
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Answered
                  </th>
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
        <p className="small muted rule report-disclaimer">
          Use these results to plan the next lesson. Correct percentages use the
          students who answered each question.
        </p>
      </article>
    </main>
  );
}
