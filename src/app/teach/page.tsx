"use client";

import { ArrowRight, Camera } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SiteHeader, btn } from "@/components/ui";
import { backend, useRequireTeacher } from "@/lib/client/backend";
import { formatDate } from "@/lib/format";
import {
  deleteQuiz,
  listQuizzes,
  listSessions,
  startSession,
  type QuizRow,
  type SessionRow,
} from "@/lib/client/data";

const SOURCE_LABEL: Record<QuizRow["source"], string> = {
  photo: "From a photo",
  text: "From pasted text",
  sample: "Sample worksheet",
  manual: "Written by hand",
};

export default function TeachHome() {
  const teacher = useRequireTeacher();
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<QuizRow[] | null>(null);
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    if (teacher.status !== "in") return;
    let alive = true;
    Promise.all([listQuizzes(), listSessions()])
      .then(([q, s]) => {
        if (!alive) return;
        setQuizzes(q);
        setSessions(s);
      })
      .catch((e) => toast.error((e as Error).message));
    return () => {
      alive = false;
    };
  }, [teacher.status]);

  async function start(q: QuizRow) {
    setStarting(q.id);
    try {
      const s = await startSession(q);
      router.push(`/teach/live/${s.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setStarting(null);
    }
  }

  async function remove(q: QuizRow) {
    try {
      await deleteQuiz(q.id);
      setQuizzes((list) => (list ?? []).filter((x) => x.id !== q.id));
      toast.success("Quiz deleted.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function signOut() {
    await backend().auth.signOut();
    router.replace("/");
  }

  if (teacher.status !== "in") {
    return (
      <>
        <SiteHeader />
        <p
          className="mx-auto max-w-[78rem] px-5 py-10 text-ink-2 sm:px-8"
          role="status"
        >
          Checking sign-in...
        </p>
      </>
    );
  }

  const name = teacher.user.name || teacher.user.email || "teacher";

  return (
    <>
      <SiteHeader>
        <span className="hidden text-[0.9375rem] text-[#d4e1e6] sm:inline">
          {teacher.user.email}
        </span>
        <button type="button" onClick={signOut} className={btn("ghost")}>
          Sign out
        </button>
      </SiteHeader>
      <main
        id="main"
        className="mx-auto w-full max-w-[78rem] px-5 pb-24 pt-12 sm:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h1 className="font-display text-[3rem] sm:text-[4rem] font-bold leading-[1.05] tracking-tight">
            Your lessons, {name.split(" ")[0]}.
          </h1>
          <Link href="/teach/new" className={btn("red", "lg")}>
            <Camera size={22} strokeWidth={2.25} /> New quiz from paper
          </Link>
        </div>

        <section className="mt-14" aria-labelledby="quizzes-h">
          <h2 id="quizzes-h" className="text-[1.5rem] font-bold tracking-tight">
            Quizzes
          </h2>
          {quizzes === null ? (
            <p className="mt-4 text-ink-2" role="status">
              Loading...
            </p>
          ) : quizzes.length === 0 ? (
            <div className="mt-4 max-w-xl border-y border-line py-8">
              <p className="text-[1.25rem] font-semibold">No quizzes yet.</p>
              <p className="mt-1 text-ink-2">
                Take a photo of a worksheet you already have. Chalkback reads
                the questions and proposes an answer key for you to check.
              </p>
              <Link href="/teach/new" className={btn("primary", "md", "mt-5")}>
                Make the first one <ArrowRight size={18} strokeWidth={2.25} />
              </Link>
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {quizzes.map((q) => (
                <li
                  key={q.id}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5"
                >
                  <div className="min-w-0">
                    <p className="break-words text-[1.25rem] font-semibold">
                      {q.title}
                    </p>
                    <p className="text-[0.9375rem] text-ink-2">
                      <span className="tnum">
                        {q.questions.length} questions
                      </span>{" "}
                      · {SOURCE_LABEL[q.source]} · edited{" "}
                      {formatDate(q.updated_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ConfirmDialog
                      trigger={
                        <button
                          type="button"
                          className={btn("ghost", "md", "text-ink-2")}
                          aria-label={`Delete ${q.title}`}
                        >
                          Delete
                        </button>
                      }
                      title="Delete this quiz?"
                      description={`"${q.title}" will be removed. Sessions you already ran keep their results.`}
                      confirmLabel="Delete quiz"
                      onConfirm={() => remove(q)}
                    />
                    <Link
                      href={`/teach/quiz/${q.id}`}
                      className={btn("outline")}
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      className={btn("red")}
                      disabled={starting === q.id || q.questions.length === 0}
                      onClick={() => start(q)}
                    >
                      {starting === q.id ? "Starting..." : "Start session"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-14" aria-labelledby="sessions-h">
          <h2
            id="sessions-h"
            className="text-[1.5rem] font-bold tracking-tight"
          >
            Recent sessions
          </h2>
          {sessions === null ? null : sessions.length === 0 ? (
            <p className="mt-3 text-ink-2">
              Sessions you run appear here, with their printable summary.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4"
                >
                  <div className="min-w-0">
                    <p className="break-words text-[1.125rem] font-semibold">
                      {s.title}
                    </p>
                    <p className="text-[0.9375rem] text-ink-2">
                      <span className="tnum">{formatDate(s.started_at)}</span> ·
                      code{" "}
                      <span className="font-bold tracking-widest text-ink">
                        {s.code}
                      </span>{" "}
                      ·{" "}
                      {s.status === "live" ? (
                        <strong className="text-red-deep">live now</strong>
                      ) : (
                        "ended"
                      )}
                    </p>
                  </div>
                  <Link
                    href={
                      s.status === "live"
                        ? `/teach/live/${s.id}`
                        : `/teach/live/${s.id}/summary`
                    }
                    className={btn("outline")}
                  >
                    {s.status === "live" ? "Open the board" : "Open summary"}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
