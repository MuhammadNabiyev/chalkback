"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { QuizEditor } from "@/components/QuizEditor";
import { SiteHeader, btn } from "@/components/ui";
import { useRequireTeacher } from "@/lib/client/backend";
import {
  getQuiz,
  saveQuiz,
  startSession,
  type QuizRow,
} from "@/lib/client/data";
import { quizIssues } from "@/lib/quiz";
import type { QuizDraft } from "@/lib/types";

export default function EditQuizPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const teacher = useRequireTeacher();
  const [quiz, setQuiz] = useState<QuizRow | null | undefined>(undefined);
  const [draft, setDraft] = useState<QuizDraft | null>(null);
  const [busy, setBusy] = useState<"save" | "start" | null>(null);
  const [showIssues, setShowIssues] = useState(false);

  useEffect(() => {
    if (teacher.status !== "in") return;
    getQuiz(id)
      .then((q) => {
        setQuiz(q);
        if (q)
          setDraft({
            title: q.title,
            language: q.language,
            questions: q.questions,
          });
      })
      .catch((e) => {
        toast.error((e as Error).message);
        setQuiz(null);
      });
  }, [teacher.status, id]);

  const issues = draft ? quizIssues(draft) : [];

  async function save(thenStart: boolean) {
    if (!draft || !quiz) return;
    if (issues.length > 0) {
      setShowIssues(true);
      toast.error("A few things need fixing before this can be saved.");
      return;
    }
    setBusy(thenStart ? "start" : "save");
    try {
      const saved = await saveQuiz(quiz.id, draft);
      setQuiz(saved);
      if (thenStart) {
        const s = await startSession(saved);
        router.push(`/teach/live/${s.id}`);
      } else {
        toast.success("Saved.");
        setBusy(null);
      }
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <>
      <SiteHeader>
        <Link href="/teach" className={btn("ghost")}>
          Back to my lessons
        </Link>
      </SiteHeader>
      <main
        id="main"
        className="mx-auto w-full max-w-[78rem] px-5 pb-16 sm:px-8"
      >
        {teacher.status !== "in" || quiz === undefined ? (
          <p className="text-ink-2" role="status">
            Loading...
          </p>
        ) : quiz === null || !draft ? (
          <div>
            <h1 className="font-display text-[2.5rem] font-bold leading-tight tracking-tight">
              That quiz is not here.
            </h1>
            <p className="mt-2 text-ink-2">
              It may have been deleted, or it belongs to another account.
            </p>
            <Link href="/teach" className={btn("primary", "md", "mt-5")}>
              Back to my lessons
            </Link>
          </div>
        ) : (
          <>
            <div className="steps">
              <Link href="/teach/new">1. Add worksheet</Link>
              <strong className="current">2. Review key</strong>
              <span>3. Go live</span>
            </div>
            <div className="page-head">
              <div>
                <h1>A quick check before class.</h1>
                <p className="muted">
                  {draft.title} ? {draft.questions.length} questions
                </p>
              </div>
            </div>
            <p className="note">
              <strong>You have the final say.</strong> Extraction can misread
              symbols. Check each question and its proposed correct answer.
            </p>
            <div className="mt-8">
              <QuizEditor draft={draft} onChange={setDraft} />
            </div>
            {showIssues && issues.length > 0 ? (
              <div
                role="alert"
                className="mt-8 rounded-lg bg-red-tint px-4 py-3.5 text-red-deep"
              >
                <p className="font-bold">Before you can save:</p>
                <ul className="mt-1 list-disc pl-5">
                  {issues.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="savebar no-print rule">
              <div className="mx-auto flex w-full max-w-[78rem] flex-wrap items-center justify-end gap-2 px-5 py-3 sm:px-8">
                <button
                  type="button"
                  className={btn("outline")}
                  onClick={() => save(false)}
                  disabled={busy !== null}
                >
                  {busy === "save" ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  className={btn("red")}
                  onClick={() => save(true)}
                  disabled={busy !== null}
                >
                  {busy === "start" ? "Starting..." : "Save and start session"}
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}
