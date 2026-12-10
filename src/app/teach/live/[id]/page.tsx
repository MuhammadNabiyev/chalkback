"use client";

import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useOrigin } from "@/lib/client/origin";
import { toast } from "sonner";
import { LiveBoard } from "@/components/board/LiveBoard";
import { useClassPoll } from "@/components/board/useClassPoll";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SiteHeader, btn } from "@/components/ui";
import { useRequireTeacher } from "@/lib/client/backend";
import { endSession, getSession, type SessionRow } from "@/lib/client/data";

export default function LivePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const teacher = useRequireTeacher();
  const [session, setSession] = useState<SessionRow | null | undefined>(
    undefined,
  );
  const origin = useOrigin();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (teacher.status !== "in") return;
    getSession(id)
      .then(setSession)
      .catch((e) => {
        toast.error((e as Error).message);
        setSession(null);
      });
  }, [teacher.status, id]);

  const live = session?.status === "live";
  const { participants, answers, error, loaded } = useClassPoll(
    id,
    session !== undefined &&
      session !== null &&
      teacher.status === "in" &&
      live,
  );

  async function end() {
    try {
      await endSession(id);
      router.push(`/teach/live/${id}/summary`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function copy() {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(`${origin}/play/${session.code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the address on the board instead.");
    }
  }

  if (teacher.status !== "in" || session === undefined) {
    return (
      <>
        <SiteHeader />
        <p
          className="mx-auto max-w-6xl px-5 py-10 text-ink-2 sm:px-8"
          role="status"
        >
          Loading the board...
        </p>
      </>
    );
  }

  if (session === null) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
          <h1 className="font-display text-[2.5rem] font-bold leading-tight tracking-tight">
            That session is not here.
          </h1>
          <p className="mt-2 text-ink-2">It may belong to another account.</p>
          <Link href="/teach" className={btn("primary", "md", "mt-5")}>
            Back to my lessons
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader wide>
        <Link href="/teach" className={btn("ghost")}>
          My lessons
        </Link>
      </SiteHeader>
      <LiveBoard
        title={session.title}
        code={session.code}
        joinUrl={`${origin}/play`}
        qrUrl={`${origin}/play/${session.code}`}
        questions={session.questions}
        participants={participants}
        answers={answers}
        ended={!live}
        notice={
          error && live ? (
            <p
              role="alert"
              className="rounded-lg bg-red-tint px-4 py-3 font-semibold text-red-deep"
            >
              The board lost the connection and is still trying. Students keep
              answering meanwhile. ({error})
            </p>
          ) : !loaded ? (
            <p className="text-ink-2" role="status">
              Loading the class...
            </p>
          ) : null
        }
        actions={
          live ? (
            <>
              <button type="button" className={btn("outline")} onClick={copy}>
                {copied ? (
                  <Check size={18} strokeWidth={2.5} />
                ) : (
                  <Copy size={18} strokeWidth={2.25} />
                )}{" "}
                {copied ? "Copied" : "Copy join link"}
              </button>
              <ConfirmDialog
                trigger={
                  <button type="button" className={btn("red")}>
                    End session
                  </button>
                }
                title="End this session?"
                description="Students will no longer be able to answer. You will get a printable summary of the class."
                confirmLabel="End session"
                cancelLabel="Keep class open"
                onConfirm={end}
              />
            </>
          ) : (
            <Link href={`/teach/live/${id}/summary`} className={btn("red")}>
              Open the summary
            </Link>
          )
        }
      />
    </>
  );
}
