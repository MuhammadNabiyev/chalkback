"use client";

import clsx from "clsx";
import { useMemo } from "react";
import { classSummary } from "@/lib/stats";
import type {
  AnswerRow,
  Participant,
  Question,
  QuestionStat,
} from "@/lib/types";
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
export function LiveBoard({
  title,
  code,
  joinUrl,
  qrUrl,
  questions,
  participants,
  answers,
  ended,
  actions,
  notice,
}: BoardProps) {
  const summary = useMemo(
    () => classSummary(questions, participants, answers),
    [questions, participants, answers],
  );
  const perStudent = useMemo(() => {
    const m = new Map(summary.scores.map((s) => [s.participantId, s]));
    return participants.map((p) => ({
      ...p,
      answered: m.get(p.id)?.answered ?? 0,
    }));
  }, [participants, summary.scores]);

  return (
    <main id="main" className="dark board-shell">
      <div className="wrap live-main">
        <div className="live-head">
          <div>
            <h1>{title}</h1>
            <p className="muted">
              {ended ? "Session ended" : "Live class"} · {participants.length}{" "}
              joined ·{" "}
              {perStudent.filter((p) => p.answered >= questions.length).length}{" "}
              finished
            </p>
          </div>
          <div className="actions no-print">{actions}</div>
        </div>
        {notice ? <div className="board-notice">{notice}</div> : null}
        <div className="live-grid">
          <aside>
            {ended ? null : (
              <JoinPanel code={code} joinUrl={joinUrl} qrUrl={qrUrl} />
            )}
          </aside>
          <section aria-label="Class understanding">
            <ReteachFirst stat={summary.reteach} students={summary.students} />
            <table className="results">
              <caption>Where the class stands</caption>
              <thead>
                <tr>
                  <th scope="col">Question</th>
                  <th scope="col">Correct</th>
                  <th scope="col">Most common wrong answer</th>
                </tr>
              </thead>
              <tbody>
                {summary.stats.map((s) => (
                  <QuestionRow
                    key={s.questionId}
                    stat={s}
                    students={summary.students}
                    isReteach={summary.reteach?.questionId === s.questionId}
                  />
                ))}
              </tbody>
            </table>
          </section>
        </div>
        <Roster people={perStudent} total={questions.length} />
        <p className="live-foot">
          Results update during the lesson. Correct percentages use the students
          who have answered.
        </p>
      </div>
    </main>
  );
}

function Roster({
  people,
  total,
}: {
  people: (Participant & { answered: number })[];
  total: number;
}) {
  return (
    <section className="roster" aria-label="Students in the class">
      <h2>
        {people.length ? `${people.length} students joined` : "No students yet"}
      </h2>
      {people.length ? (
        <ul>
          {people.map((p) => (
            <li key={p.id}>
              {p.name}{" "}
              <span className="roster-count">
                {p.answered}/{total}{" "}
                {p.answered >= total && total > 0 ? "finished" : "answered"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          Open the join link and enter the four-letter code. Names appear here
          as students join.
        </p>
      )}
    </section>
  );
}

function ReteachFirst({
  stat,
  students,
}: {
  stat: QuestionStat | null;
  students: number;
}) {
  if (!stat)
    return (
      <section className="reteach">
        <h2>
          {students === 0 ? "No students yet" : "No question to reteach yet"}
        </h2>
        <p>
          {students === 0
            ? "Share the join code to begin."
            : "The weakest question appears once enough students have answered."}
        </p>
      </section>
    );
  return (
    <section className="reteach" aria-label="Reteach first">
      <h2>Reteach first: question {stat.index + 1}</h2>
      <p className="equation">{stat.prompt}</p>
      <p>
        <strong>{stat.pctCorrect}% correct.</strong>
        {stat.wrong ? (
          <>
            {" "}
            {stat.wrong.count} of {stat.responses} students answered{" "}
            <strong>{stat.wrong.label}</strong>.
          </>
        ) : null}
      </p>
    </section>
  );
}

function QuestionRow({
  stat,
  students,
  isReteach,
}: {
  stat: QuestionStat;
  students: number;
  isReteach: boolean;
}) {
  const pct = stat.pctCorrect;
  return (
    <tr className={clsx(isReteach && "weak-row")}>
      <td>
        <span className="board-question">
          Q{stat.index + 1} · {stat.prompt}
        </span>
      </td>
      <td>
        {pct === null ? (
          <span>No answers yet</span>
        ) : (
          <div className="result-value">
            <strong>{pct}%</strong>
            <span className="result-track" aria-hidden="true">
              <span style={{ width: `${pct}%` }} />
            </span>
          </div>
        )}
        <span className="response-count">
          {stat.responses}/{students} answered
        </span>
      </td>
      <td>
        {stat.wrong ? (
          <>
            {stat.wrong.label}{" "}
            <span className="small">
              ({stat.wrong.count}{" "}
              {stat.wrong.count === 1 ? "student" : "students"})
            </span>
          </>
        ) : (
          "None"
        )}
      </td>
    </tr>
  );
}
