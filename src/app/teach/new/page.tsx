"use client";

import { RotateCcw } from "lucide-react";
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

type Stage =
  | { name: "source" }
  | { name: "reading" }
  | { name: "review"; extraction: Extraction; explicitSample?: boolean };

export default function NewQuizPage() {
  const teacher = useRequireTeacher();
  const [stage, setStage] = useState<Stage>({ name: "source" });
  const [draft, setDraft] = useState<QuizDraft | null>(null);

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

  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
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
      const res = await fetch("/api/extract", {
        method: "POST",
        body,
        credentials: "same-origin",
      });
      if (res.status === 401) {
        router.replace("/login?next=/teach/new");
        return;
      }
      if (!res.ok) {
        const { error } = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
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
      <div className="steps" aria-label="Quiz preparation">
        <strong className="current">1. Add worksheet</strong>
        <span>2. Review key</span>
        <span>3. Go live</span>
      </div>
      <div className="page-head">
        <div>
          <h1>Start with your worksheet.</h1>
          <p className="muted">
            A clear photo is enough. You’ll check every question before students
            see it.
          </p>
        </div>
        <button
          type="button"
          className={btn("outline")}
          disabled={reading}
          onClick={() =>
            onDone(
              {
                mode: "sample",
                quiz: sampleQuiz("en"),
                note: "This is the built-in sample worksheet, so you can try the whole lesson without a worksheet to hand.",
              },
              true,
            )
          }
        >
          Use sample worksheet
        </button>
      </div>
      <div className="two-col">
        <section className="panel">
          <Tabs.Root
            value={tab}
            onValueChange={(v) => setTab(v as "photo" | "text")}
          >
            <Tabs.List aria-label="Worksheet source" className="cb-tabs">
              <Tabs.Trigger value="photo" className="cb-tab">
                Photo or scan
              </Tabs.Trigger>
              <Tabs.Trigger value="text" className="cb-tab">
                Paste text
              </Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="photo">
              <div className="dropzone">
                <h2>Keep all four corners in view.</h2>
                <p className="small muted">
                  Use daylight, flatten the sheet and check that the smallest
                  text is readable.
                </p>
                {preview ? (
                  // This is a local blob preview of the file, not a hosted image.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={preview}
                    alt="The worksheet you chose"
                    className="upload-preview"
                  />
                ) : null}
                <Label htmlFor="worksheet-photo">
                  Choose a worksheet photo
                </Label>
                <input
                  ref={input}
                  id="worksheet-photo"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                <p className="small muted">JPEG, PNG or WebP · Up to 10 MB</p>
              </div>
            </Tabs.Content>
            <Tabs.Content value="text">
              <Label htmlFor="worksheet-text">Worksheet text</Label>
              <textarea
                id="worksheet-text"
                rows={10}
                className={fieldClass}
                placeholder="Paste your questions and answer choices here."
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </Tabs.Content>
          </Tabs.Root>
          {reading ? (
            <div className="extract" role="status">
              <h3>Reading your worksheet…</h3>
              <p>
                Finding the questions and proposing an answer key. You’ll check
                the key in the next step.
              </p>
              <div
                className="progress"
                role="progressbar"
                aria-label="Extracting worksheet"
              >
                <span className="indeterminate" />
              </div>
              <p>This usually takes 5 to 15 seconds.</p>
            </div>
          ) : null}
          <div className="actions upload-actions">
            <button
              type="button"
              className={btn()}
              disabled={!ready || reading}
              onClick={read}
            >
              {reading ? "Reading the worksheet…" : "Extract questions"}
            </button>
          </div>
          <p className="small muted upload-help">
            English, Azerbaijani and Russian stay in their original language.
            Check every question before going live.
          </p>
        </section>
        <aside className="upload-aside">
          <div className="worksheet">
            <h3>{sampleQuiz("en").title}</h3>
            <p className="muted">Sample worksheet · English</p>
            <ol>
              {sampleQuiz("en").questions.map((q) => (
                <li key={q.id}>
                  {q.prompt}
                  {q.type === "choice" ? (
                    <div className="ws-options">
                      {q.choices.map((c, i) => (
                        <span key={i}>
                          {String.fromCharCode(65 + i)}. {c}　
                        </span>
                      ))}
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
          <p className="small muted">
            Sample worksheet · {sampleQuiz("en").questions.length} questions
            <br />
            The original language is preserved when you upload your own.
          </p>
        </aside>
      </div>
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

  const source: QuizRow["source"] =
    extraction.mode === "sample"
      ? "sample"
      : extraction.mode === "local"
        ? "text"
        : "photo";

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
      <div className="steps">
        <span>1. Add worksheet</span>
        <strong className="current">2. Review key</strong>
        <span>3. Go live</span>
      </div>
      <div className="page-head">
        <h1>A quick check before class.</h1>
      </div>
      <Notice extraction={extraction} explicitSample={stage.explicitSample} />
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
        <div className="mx-auto flex w-full max-w-[78rem] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <button
            type="button"
            className={btn("ghost")}
            onClick={restart}
            disabled={busy !== null}
          >
            <RotateCcw size={18} strokeWidth={2.25} /> Start over
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={btn("outline")}
              onClick={() => save(false)}
              disabled={busy !== null}
            >
              {busy === "save" ? "Saving..." : "Save quiz"}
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
      </div>
    </>
  );
}

function Notice({
  extraction,
  explicitSample,
}: {
  extraction: Extraction;
  explicitSample?: boolean;
}) {
  if (extraction.mode === "bedrock") {
    return (
      <p className="mt-3 max-w-[60ch] text-ink-2">
        Read by Amazon Nova on Amazon Bedrock. The answer key is a proposal:
        solve each question yourself and fix anything it got wrong.
      </p>
    );
  }
  const label =
    extraction.mode === "sample"
      ? explicitSample
        ? "Sample worksheet"
        : "Sample extraction"
      : "Split without AI";
  return (
    <div
      role="status"
      className="mt-4 max-w-[64ch] rounded-lg bg-hi px-4 py-3.5 text-ink"
    >
      <p className="font-bold">{label}</p>
      <p className="mt-0.5">{extraction.note}</p>
    </div>
  );
}
