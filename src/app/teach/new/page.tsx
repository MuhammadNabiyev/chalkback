"use client";

import { Camera, FileText, ImagePlus, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tabs } from "radix-ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { QuizEditor } from "@/components/QuizEditor";
import { SiteHeader, btn, fieldClass, Label } from "@/components/ui";
import { useRequireTeacher } from "@/lib/client/backend";
import { saveQuiz, startSession, type QuizRow } from "@/lib/client/data";
import { shrinkImage } from "@/lib/client/image";
import { quizIssues } from "@/lib/quiz";
import { sampleQuiz } from "@/lib/samples";
import type { Extraction, QuizDraft } from "@/lib/types";

type Stage = { name: "source" } | { name: "reading" } | { name: "review"; extraction: Extraction; explicitSample?: boolean };

export default function NewQuizPage() {
  const teacher = useRequireTeacher();
  const [stage, setStage] = useState<Stage>({ name: "source" });
  const [draft, setDraft] = useState<QuizDraft | null>(null);

  if (teacher.status !== "in") {
    return (
      <>
        <SiteHeader />
        <p className="mx-auto max-w-6xl px-5 py-10 text-ink-2 sm:px-8" role="status">
          Checking sign-in...
        </p>
      </>
    );
  }

  return (
    <>
      <SiteHeader>
        <Link href="/teach" className={btn("ghost")}>
          Back to my lessons
        </Link>
      </SiteHeader>
      <main className="mx-auto w-full max-w-4xl px-5 pb-32 pt-4 sm:px-8">
        {stage.name === "review" && draft ? (
          <Review
            stage={stage}
            draft={draft}
            setDraft={setDraft}
            restart={() => {
              setStage({ name: "source" });
              setDraft(null);
            }}
          />
        ) : (
          <Source
            reading={stage.name === "reading"}
            onReading={() => setStage({ name: "reading" })}
            onDone={(extraction, explicitSample) => {
              setDraft(extraction.quiz);
              setStage({ name: "review", extraction, explicitSample });
            }}
            onFail={() => setStage({ name: "source" })}
          />
        )}
      </main>
    </>
  );
}

function Source({
  reading,
  onReading,
  onDone,
  onFail,
}: {
  reading: boolean;
  onReading: () => void;
  onDone: (e: Extraction, explicitSample?: boolean) => void;
  onFail: () => void;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"photo" | "text">("photo");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const ready = tab === "photo" ? file !== null : text.trim().length > 10;

  async function read() {
    onReading();
    try {
      const body = new FormData();
      if (tab === "photo" && file) body.set("image", await shrinkImage(file));
      if (tab === "text") body.set("text", text);
      const res = await fetch("/api/extract", { method: "POST", body, credentials: "same-origin" });
      if (res.status === 401) {
        router.replace("/login?next=/teach/new");
        return;
      }
      if (!res.ok) {
        const { error } = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(
          error === "slow_down"
            ? "That was a lot of worksheets in a minute. Wait a moment and try again."
            : error === "too_big"
              ? "That photo is too large. Try a smaller one."
              : error === "format"
                ? "Use a JPEG, PNG or WebP photo."
                : "Could not read the worksheet. Try again.",
        );
        onFail();
        return;
      }
      const { extraction } = (await res.json()) as { extraction: Extraction };
      onDone(extraction);
    } catch {
      toast.error("No connection. Check the signal and try again.");
      onFail();
    }
  }

  return (
    <>
      <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.05] tracking-tight">New quiz from paper.</h1>
      <p className="mt-3 max-w-[56ch] text-ink-2">
        Photograph the worksheet you were going to hand out, or paste its text. English, Azerbaijani and Russian are kept exactly as written. You check every question and the answer key before anything goes to students.
      </p>

      <Tabs.Root value={tab} onValueChange={(v) => setTab(v as "photo" | "text")} className="mt-8">
        <Tabs.List aria-label="Where the worksheet comes from" className="inline-flex rounded-lg border-2 border-ink p-0.5">
          <Tabs.Trigger value="photo" className="inline-flex min-h-10 items-center gap-2 rounded-md px-4 font-semibold data-[state=active]:bg-ink data-[state=active]:text-paper">
            <Camera size={18} strokeWidth={2.25} /> Photo
          </Tabs.Trigger>
          <Tabs.Trigger value="text" className="inline-flex min-h-10 items-center gap-2 rounded-md px-4 font-semibold data-[state=active]:bg-ink data-[state=active]:text-paper">
            <FileText size={18} strokeWidth={2.25} /> Paste text
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="photo" className="mt-6">
          <input
            ref={input}
            id="worksheet-photo"
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <label
            htmlFor="worksheet-photo"
            className="flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-ink bg-white/60 px-6 py-8 text-center transition-colors hover:bg-hi/40 has-[:focus-visible]:outline-3"
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="The worksheet you chose" className="max-h-72 rounded-lg border border-line object-contain" />
            ) : (
              <ImagePlus size={44} strokeWidth={1.75} className="text-ink-2" />
            )}
            <span className="text-[1.25rem] font-semibold">{file ? "Choose a different photo" : "Take a photo or choose an image"}</span>
            <span className="max-w-[40ch] text-[0.9375rem] text-ink-2">Flat on a desk, in good light, the whole page in view. One page at a time.</span>
          </label>
        </Tabs.Content>

        <Tabs.Content value="text" className="mt-6">
          <Label htmlFor="worksheet-text">Worksheet text</Label>
          <textarea
            id="worksheet-text"
            rows={10}
            className={`${fieldClass} min-h-60 resize-y`}
            placeholder={"1. Which fraction is equal to 0.75?\nA) 1/4\nB) 3/4\nC) 7/5\nAnswer: B\n2. Write 1/2 as a decimal.\nAnswer: 0.5"}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Tabs.Content>
      </Tabs.Root>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="button" className={btn("red", "lg")} disabled={!ready || reading} onClick={read}>
          {reading ? "Reading the worksheet..." : "Read the worksheet"}
        </button>
        <button
          type="button"
          className="text-[1rem] font-semibold text-ink underline decoration-2 underline-offset-4 hover:text-red-deep disabled:opacity-50"
          disabled={reading}
          onClick={() =>
            onDone(
              { mode: "sample", quiz: sampleQuiz("en"), note: "This is the built-in sample worksheet, so you can try the whole lesson without a worksheet to hand." },
              true,
            )
          }
        >
          No worksheet handy? Use the sample
        </button>
      </div>
      {reading ? (
        <p role="status" className="mt-4 text-ink-2">
          Reading the worksheet. This usually takes 5 to 15 seconds.
        </p>
      ) : null}
    </>
  );
}

function Review({
  stage,
  draft,
  setDraft,
  restart,
}: {
  stage: Extract<Stage, { name: "review" }>;
  draft: QuizDraft;
  setDraft: (d: QuizDraft) => void;
  restart: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"save" | "start" | null>(null);
  const [showIssues, setShowIssues] = useState(false);
  const issues = quizIssues(draft);
  const { extraction } = stage;

  const source: QuizRow["source"] = extraction.mode === "sample" ? "sample" : extraction.mode === "local" ? "text" : "photo";

  async function save(thenStart: boolean) {
    if (issues.length > 0) {
      setShowIssues(true);
      toast.error("A few things need fixing before this can be saved.");
      return;
    }
    setBusy(thenStart ? "start" : "save");
    try {
      const quiz = await saveQuiz(null, draft, source);
      if (thenStart) {
        const session = await startSession(quiz);
        router.push(`/teach/live/${session.id}`);
      } else {
        toast.success("Quiz saved.");
        router.push("/teach");
      }
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <>
      <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.05] tracking-tight">Check the questions.</h1>
      <Notice extraction={extraction} explicitSample={stage.explicitSample} />
      <div className="mt-8">
        <QuizEditor draft={draft} onChange={setDraft} />
      </div>

      {showIssues && issues.length > 0 ? (
        <div role="alert" className="mt-8 rounded-lg bg-red-tint px-4 py-3.5 text-red-deep">
          <p className="font-bold">Before you can save:</p>
          <ul className="mt-1 list-disc pl-5">
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <button type="button" className={btn("ghost")} onClick={restart} disabled={busy !== null}>
            <RotateCcw size={18} strokeWidth={2.25} /> Start over
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={btn("outline")} onClick={() => save(false)} disabled={busy !== null}>
              {busy === "save" ? "Saving..." : "Save quiz"}
            </button>
            <button type="button" className={btn("red")} onClick={() => save(true)} disabled={busy !== null}>
              {busy === "start" ? "Starting..." : "Save and start session"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function Notice({ extraction, explicitSample }: { extraction: Extraction; explicitSample?: boolean }) {
  if (extraction.mode === "bedrock") {
    return (
      <p className="mt-3 max-w-[60ch] text-ink-2">
        Read by Amazon Nova on Amazon Bedrock. The answer key is a proposal: solve each question yourself and fix anything it got wrong.
      </p>
    );
  }
  const label = extraction.mode === "sample" ? (explicitSample ? "Sample worksheet" : "Sample extraction") : "Split without AI";
  return (
    <div role="status" className="mt-4 max-w-[64ch] rounded-lg bg-hi px-4 py-3.5 text-ink">
      <p className="font-bold">{label}</p>
      <p className="mt-0.5">{extraction.note}</p>
    </div>
  );
}
