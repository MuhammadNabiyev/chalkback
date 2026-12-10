"use client";

import clsx from "clsx";
import { ArrowDown, ArrowUp, Check, Plus, Trash2, X } from "lucide-react";
import { RadioGroup, ToggleGroup } from "radix-ui";
import {
  MAX_CHOICES,
  MAX_QUESTIONS,
  convertQuestion,
  createQuestion,
} from "@/lib/quiz";
import { choiceLetter } from "@/lib/stats";
import type { Question, QuizDraft } from "@/lib/types";
import { btn, fieldClass, Label } from "./ui";

const iconBtn =
  "inline-flex size-11 items-center justify-center rounded text-ink-2 transition-colors hover:bg-paper-2 hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent";

/**
 * Review and edit a worksheet: the title, every question, the choices and the
 * answer key. Controlled: the parent owns the draft.
 */
export function QuizEditor({
  draft,
  onChange,
}: {
  draft: QuizDraft;
  onChange: (next: QuizDraft) => void;
}) {
  const setQuestion = (index: number, q: Question) =>
    onChange({
      ...draft,
      questions: draft.questions.map((old, i) => (i === index ? q : old)),
    });

  const move = (index: number, by: -1 | 1) => {
    const to = index + by;
    if (to < 0 || to >= draft.questions.length) return;
    const next = draft.questions.slice();
    [next[index], next[to]] = [next[to], next[index]];
    onChange({ ...draft, questions: next });
  };

  const remove = (index: number) =>
    onChange({
      ...draft,
      questions: draft.questions.filter((_, i) => i !== index),
    });

  return (
    <div className="editor-layout">
      <nav className="question-nav" aria-label="Questions">
        {draft.questions.map((q, i) => (
          <a key={q.id} href={`#question-${q.id}`}>
            Q{i + 1}
            <span className="q-label">
              {q.type === "choice" ? "Choice" : "Short"}
            </span>
          </a>
        ))}
      </nav>
      <div className="editor-content">
        <div className="max-w-2xl">
          <Label htmlFor="quiz-title">Quiz title</Label>
          <input
            id="quiz-title"
            className={fieldClass}
            value={draft.title}
            maxLength={160}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
          />
        </div>

        <ol className="mt-10 divide-y divide-line border-y border-line">
          {draft.questions.map((q, i) => (
            <li key={q.id} id={`question-${q.id}`} className="question py-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-[1.75rem] font-bold leading-none tnum">
                  Question {i + 1}
                </h2>
                <div className="question-controls">
                  <ToggleGroup.Root
                    type="single"
                    value={q.type}
                    onValueChange={(v) =>
                      v &&
                      setQuestion(i, convertQuestion(q, v as Question["type"]))
                    }
                    aria-label={`Type of question ${i + 1}`}
                    className="question-types"
                  >
                    {(["choice", "short"] as const).map((t) => (
                      <ToggleGroup.Item
                        key={t}
                        value={t}
                        className="question-type"
                      >
                        {t === "choice" ? "Multiple choice" : "Short answer"}
                      </ToggleGroup.Item>
                    ))}
                  </ToggleGroup.Root>
                  <button
                    type="button"
                    className={iconBtn}
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label={`Move question ${i + 1} up`}
                  >
                    <ArrowUp size={20} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className={iconBtn}
                    onClick={() => move(i, 1)}
                    disabled={i === draft.questions.length - 1}
                    aria-label={`Move question ${i + 1} down`}
                  >
                    <ArrowDown size={20} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className={clsx(iconBtn, "hover:text-red-deep")}
                    onClick={() => remove(i)}
                    aria-label={`Delete question ${i + 1}`}
                  >
                    <Trash2 size={20} strokeWidth={2} />
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <Label htmlFor={`q-${q.id}`}>Question text</Label>
                <textarea
                  id={`q-${q.id}`}
                  rows={2}
                  className={clsx(
                    fieldClass,
                    "min-h-[3.5rem] resize-y [field-sizing:content]",
                  )}
                  value={q.prompt}
                  maxLength={600}
                  onChange={(e) =>
                    setQuestion(i, { ...q, prompt: e.target.value })
                  }
                />
              </div>

              {q.type === "choice" ? (
                <ChoiceFields
                  q={q}
                  index={i}
                  onChange={(next) => setQuestion(i, next)}
                />
              ) : (
                <ShortFields
                  q={q}
                  index={i}
                  onChange={(next) => setQuestion(i, next)}
                />
              )}
            </li>
          ))}
        </ol>

        <button
          type="button"
          className={btn("outline", "md", "mt-6")}
          disabled={draft.questions.length >= MAX_QUESTIONS}
          onClick={() =>
            onChange({
              ...draft,
              questions: [...draft.questions, createQuestion("choice")],
            })
          }
        >
          <Plus size={20} strokeWidth={2.25} /> Add a question
        </button>
      </div>
    </div>
  );
}

function ChoiceFields({
  q,
  index,
  onChange,
}: {
  q: Extract<Question, { type: "choice" }>;
  index: number;
  onChange: (q: Question) => void;
}) {
  const setChoice = (ci: number, text: string) =>
    onChange({ ...q, choices: q.choices.map((c, i) => (i === ci ? text : c)) });
  const removeChoice = (ci: number) => {
    const choices = q.choices.filter((_, i) => i !== ci);
    const correct =
      q.correct === ci ? -1 : q.correct > ci ? q.correct - 1 : q.correct;
    onChange({ ...q, choices, correct });
  };

  return (
    <fieldset className="mt-5">
      <legend className="mb-2 text-[0.9375rem] font-semibold">
        Choices{" "}
        <span className="font-normal text-ink-2">(tick the correct one)</span>
      </legend>
      <RadioGroup.Root
        value={q.correct >= 0 ? String(q.correct) : ""}
        onValueChange={(v) => onChange({ ...q, correct: Number(v) })}
        aria-label={`Correct choice for question ${index + 1}`}
        className="choices-edit"
      >
        {q.choices.map((c, ci) => (
          <div key={ci} className="choice-edit">
            <RadioGroup.Item
              value={String(ci)}
              aria-label={`Choice ${choiceLetter(ci)} is correct`}
              className="answer-radio"
            >
              <RadioGroup.Indicator>
                <Check size={20} strokeWidth={3} />
              </RadioGroup.Indicator>
            </RadioGroup.Item>
            <span
              aria-hidden
              className="w-5 font-display text-[1.25rem] font-bold text-ink-2"
            >
              {choiceLetter(ci)}
            </span>
            <input
              className={fieldClass}
              value={c}
              maxLength={200}
              aria-label={`Choice ${choiceLetter(ci)} text`}
              onChange={(e) => setChoice(ci, e.target.value)}
            />
            <button
              type="button"
              className={iconBtn}
              onClick={() => removeChoice(ci)}
              disabled={q.choices.length <= 2}
              aria-label={`Remove choice ${choiceLetter(ci)}`}
            >
              <X size={20} strokeWidth={2} />
            </button>
          </div>
        ))}
      </RadioGroup.Root>
      {q.correct < 0 ? (
        <p className="mt-2 text-[0.9375rem] font-semibold text-red-deep">
          No correct choice is marked yet.
        </p>
      ) : null}
      <button
        type="button"
        className={btn("ghost", "md", "mt-2 -ml-2")}
        disabled={q.choices.length >= MAX_CHOICES}
        onClick={() => onChange({ ...q, choices: [...q.choices, ""] })}
      >
        <Plus size={18} strokeWidth={2.25} /> Add a choice
      </button>
    </fieldset>
  );
}

function ShortFields({
  q,
  index,
  onChange,
}: {
  q: Extract<Question, { type: "short" }>;
  index: number;
  onChange: (q: Question) => void;
}) {
  const list = q.accepted.length > 0 ? q.accepted : [""];
  const set = (ai: number, text: string) =>
    onChange({ ...q, accepted: list.map((a, i) => (i === ai ? text : a)) });
  return (
    <fieldset className="mt-5">
      <legend className="mb-2 text-[0.9375rem] font-semibold">
        Accepted answers{" "}
        <span className="font-normal text-ink-2">
          (any of these counts; case, accents and 0.5 versus 0,5 are forgiven)
        </span>
      </legend>
      <div className="choices-edit">
        {list.map((a, ai) => (
          <div key={ai} className="flex items-center gap-3">
            <input
              className={fieldClass}
              value={a}
              maxLength={200}
              aria-label={`Accepted answer ${ai + 1} for question ${index + 1}`}
              onChange={(e) => set(ai, e.target.value)}
            />
            <button
              type="button"
              className={iconBtn}
              disabled={list.length <= 1}
              onClick={() =>
                onChange({ ...q, accepted: list.filter((_, i) => i !== ai) })
              }
              aria-label={`Remove accepted answer ${ai + 1}`}
            >
              <X size={20} strokeWidth={2} />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className={btn("ghost", "md", "mt-2 -ml-2")}
        disabled={list.length >= 12}
        onClick={() => onChange({ ...q, accepted: [...list, ""] })}
      >
        <Plus size={18} strokeWidth={2.25} /> Add another accepted answer
      </button>
    </fieldset>
  );
}
