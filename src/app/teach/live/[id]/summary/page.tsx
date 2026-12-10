"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Summary } from "@/components/Summary";
import { SiteHeader, btn } from "@/components/ui";
import { useRequireTeacher } from "@/lib/client/backend";
import { getSession, loadClass, type SessionRow } from "@/lib/client/data";
import { formatDate } from "@/lib/format";
import type { AnswerRow, Participant } from "@/lib/types";

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>();
  const teacher = useRequireTeacher();
  const [session, setSession] = useState<SessionRow | null | undefined>(undefined);
  const [klass, setKlass] = useState<{ participants: Participant[]; answers: AnswerRow[] } | null>(null);

  useEffect(() => {
    if (teacher.status !== "in") return;
    Promise.all([getSession(id), loadClass(id)])
      .then(([s, c]) => {
        setSession(s);
        setKlass(c);
      })
      .catch((e) => {
        toast.error((e as Error).message);
        setSession(null);
      });
  }, [teacher.status, id]);

  return (
    <>
      <SiteHeader>
        <Link href="/teach" className={btn("ghost")}>
          My lessons
        </Link>
      </SiteHeader>
      {teacher.status !== "in" || session === undefined || !klass ? (
        session === null ? (
          <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
            <h1 className="font-display text-[2.5rem] font-bold leading-tight tracking-tight">That session is not here.</h1>
          </main>
        ) : (
          <p className="mx-auto max-w-6xl px-5 py-10 text-ink-2 sm:px-8" role="status">
            Loading the summary...
          </p>
        )
      ) : session === null ? null : (
        <Summary
          title={session.title}
          dateLabel={formatDate(session.started_at)}
          questions={session.questions}
          participants={klass.participants}
          answers={klass.answers}
          actions={
            session.status === "live" ? (
              <Link href={`/teach/live/${id}`} className={btn("red")}>
                Back to the live board
              </Link>
            ) : null
          }
        />
      )}
    </>
  );
}
