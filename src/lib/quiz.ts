import { z } from "zod";
import type { ChoiceQuestion, PublicQuestion, Question, QuizDraft } from "./types";

export const MAX_QUESTIONS = 40;
export const MAX_CHOICES = 6;

// ------------------------------------------------------------------ stored shape

const questionBase = {
  id: z.string().min(1).max(40),
  prompt: z.string().trim().min(1).max(600),
};

export const choiceQuestionSchema = z
  .object({
    ...questionBase,
    type: z.literal("choice"),
    choices: z.array(z.string().trim().min(1).max(200)).min(2).max(MAX_CHOICES),
    correct: z.number().int().min(-1),
  })
  .refine((q) => q.correct < q.choices.length, { message: "correct must point at a choice", path: ["correct"] });

export const shortQuestionSchema = z.object({
  ...questionBase,
  type: z.literal("short"),
  accepted: z.array(z.string().trim().min(1).max(200)).max(12),
});

export const questionSchema = z.discriminatedUnion("type", [choiceQuestionSchema, shortQuestionSchema]);

export const quizDraftSchema = z.object({
  title: z.string().trim().min(1).max(160),
  language: z.string().trim().max(16).nullable(),
  questions: z.array(questionSchema).max(MAX_QUESTIONS),
});

/** Parse questions read back from the database (jsonb). Bad rows are dropped, not thrown on. */
export function parseStoredQuestions(value: unknown): Question[] {
  if (!Array.isArray(value)) return [];
  const out: Question[] = [];
  for (const item of value) {
    const r = questionSchema.safeParse(item);
    if (!r.success) continue;
    out.push(r.data as Question);
  }
  return out;
}

// -------------------------------------------------------------- model output

/**
 * What the extraction prompt asks the model for. The schema is strict about
 * structure and tolerant about the things models vary on (answer as a letter,
 * an index or the choice text; numbers sent as strings).
 */
export const modelQuestionSchema = z.object({
  type: z.enum(["choice", "short"]),
  prompt: z.string().trim().min(1).max(1200),
  choices: z.array(z.string()).max(12).optional().nullable(),
  answer: z.union([z.string(), z.number()]).optional().nullable(),
  alternatives: z.array(z.string()).max(12).optional().nullable(),
});

export const modelOutputSchema = z.object({
  title: z.string().trim().max(300).optional().nullable(),
  language: z.string().trim().max(32).optional().nullable(),
  questions: z.array(modelQuestionSchema).min(1).max(120),
});

export type ModelOutput = z.infer<typeof modelOutputSchema>;

export function newQuestionId(): string {
  return `q${Math.random().toString(36).slice(2, 8)}`;
}

/** "A) 3/4", "b. 3/4", "(C) 3/4", "4 - 3/4" -> "3/4". */
export function stripChoiceMarker(text: string): string {
  return text.replace(/^\s*(?:\(?[A-Za-z]\)|[A-Za-z][.:)]|\(?\d{1,2}\)|\d{1,2}[.:)])\s+/, "").trim();
}

/** Turn "B", "(b)", "b)", "2", 2, or the choice text itself into a choice index, or -1. */
export function resolveChoiceAnswer(answer: string | number | null | undefined, choices: string[]): number {
  if (answer === null || answer === undefined) return -1;
  if (typeof answer === "number") {
    // The model counts from 0 or from 1; both are common. Prefer 0-based if it fits.
    return Number.isInteger(answer) && answer >= 0 && answer < choices.length ? answer : -1;
  }
  const a = answer.trim();
  if (a === "") return -1;
  const letter = a.match(/^\(?([A-Za-z])[.):]?$/);
  if (letter) {
    const i = letter[1].toUpperCase().charCodeAt(0) - 65;
    return i < choices.length ? i : -1;
  }
  const lower = a.toLowerCase();
  const exact = choices.findIndex((c) => c.trim().toLowerCase() === lower);
  if (exact >= 0) return exact;
  const lead = a.match(/^\(?([A-Za-z])[.):]\s/);
  if (lead) {
    const i = lead[1].toUpperCase().charCodeAt(0) - 65;
    if (i < choices.length) return i;
  }
  const num = a.match(/^\d+$/);
  if (num) {
    // A digit string: 1-based as printed on worksheets ("answer: 2" = second choice) is rare for models
    // that were told to answer with a letter, so treat it as 0-based only when there is no better reading.
    const n = Number(a);
    return n >= 0 && n < choices.length ? n : -1;
  }
  return -1;
}

/** Validated model output -> a draft the editor can show. Never throws. */
export function normalizeExtraction(raw: ModelOutput): QuizDraft {
  const questions: Question[] = [];
  for (const q of raw.questions) {
    if (questions.length >= MAX_QUESTIONS) break;
    const prompt = q.prompt.replace(/^\s*(?:Q\s*)?\d{1,3}\s*[.)\]:]\s*/i, "").trim();
    if (!prompt) continue;
    const choices = (q.choices ?? []).map(stripChoiceMarker).filter((c) => c.length > 0).slice(0, MAX_CHOICES);

    if (q.type === "choice" && choices.length >= 2) {
      questions.push({
        id: newQuestionId(),
        type: "choice",
        prompt,
        choices,
        correct: resolveChoiceAnswer(q.answer, choices),
      });
      continue;
    }

    // A "short" question, or a "choice" question that lost its choices.
    const accepted = shortAnswers(q.answer, q.alternatives);
    questions.push({ id: newQuestionId(), type: "short", prompt, accepted });
  }

  return {
    title: (raw.title ?? "").trim() || "Untitled worksheet",
    language: raw.language?.trim().toLowerCase().slice(0, 16) || null,
    questions,
  };
}

function shortAnswers(answer: string | number | null | undefined, alternatives?: string[] | null): string[] {
  const list: string[] = [];
  if (answer !== null && answer !== undefined && String(answer).trim() !== "") list.push(String(answer).trim());
  for (const a of alternatives ?? []) {
    const t = a.trim();
    if (t && !list.some((x) => x.toLowerCase() === t.toLowerCase())) list.push(t);
  }
  return list.slice(0, 12);
}

export type ParseResult = { ok: true; quiz: QuizDraft } | { ok: false; error: string };

/** Pull the JSON object out of a model reply (code fences, chatter before and after) and validate it. */
export function parseExtractionText(text: string): ParseResult {
  const body = extractJsonObject(text);
  if (body === null) return { ok: false, error: "The reply contained no JSON object." };
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch (e) {
    return { ok: false, error: `The reply was not valid JSON (${(e as Error).message}).` };
  }
  const parsed = modelOutputSchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: `The JSON did not match the schema at ${first.path.join(".") || "(root)"}: ${first.message}.` };
  }
  const quiz = normalizeExtraction(parsed.data);
  if (quiz.questions.length === 0) return { ok: false, error: "No usable questions were found." };
  return { ok: true, quiz };
}

/** First balanced top-level JSON object in a string, ignoring braces inside strings. */
export function extractJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

// ------------------------------------------------------------------ editing

export function createQuestion(type: Question["type"]): Question {
  if (type === "choice") {
    return { id: newQuestionId(), type: "choice", prompt: "", choices: ["", "", "", ""], correct: -1 };
  }
  return { id: newQuestionId(), type: "short", prompt: "", accepted: [""] };
}

/** Switch a question between multiple choice and short answer, keeping what can be kept. */
export function convertQuestion(q: Question, type: Question["type"]): Question {
  if (q.type === type) return q;
  if (type === "short") {
    const key = q.type === "choice" && q.correct >= 0 ? q.choices[q.correct] ?? "" : "";
    return { id: q.id, type: "short", prompt: q.prompt, accepted: [key] };
  }
  const key = q.type === "short" ? (q.accepted[0] ?? "") : "";
  return { id: q.id, type: "choice", prompt: q.prompt, choices: [key, "", "", ""], correct: key ? 0 : -1 };
}

/** What stops a draft from being saved or started, in plain words for the teacher. */
export function quizIssues(draft: QuizDraft): string[] {
  const issues: string[] = [];
  if (draft.title.trim() === "") issues.push("Give the quiz a title.");
  if (draft.questions.length === 0) issues.push("Add at least one question.");
  if (draft.questions.length > MAX_QUESTIONS) issues.push(`A quiz can have at most ${MAX_QUESTIONS} questions.`);
  draft.questions.forEach((q, i) => {
    const n = i + 1;
    if (q.prompt.trim() === "") issues.push(`Question ${n} has no text.`);
    if (q.type === "choice") {
      const filled = q.choices.filter((c) => c.trim() !== "");
      if (filled.length < 2) issues.push(`Question ${n} needs at least two choices.`);
      if (q.correct < 0 || q.correct >= q.choices.length || q.choices[q.correct]?.trim() === "") {
        issues.push(`Question ${n}: mark the correct choice.`);
      }
    } else if (!q.accepted.some((a) => a.trim() !== "")) {
      issues.push(`Question ${n}: type the correct answer.`);
    }
  });
  return issues;
}

/** Drop blank choices (fixing the answer index) and blank accepted answers, trim everything. Run before saving. */
export function cleanDraft(draft: QuizDraft): QuizDraft {
  return {
    title: draft.title.trim(),
    language: draft.language,
    questions: draft.questions.map((q): Question => {
      if (q.type === "short") {
        return { ...q, prompt: q.prompt.trim(), accepted: q.accepted.map((a) => a.trim()).filter(Boolean) };
      }
      const keep: number[] = [];
      q.choices.forEach((c, i) => {
        if (c.trim() !== "") keep.push(i);
      });
      const correct = keep.indexOf(q.correct);
      return {
        ...q,
        prompt: q.prompt.trim(),
        choices: keep.map((i) => q.choices[i].trim()),
        correct,
      } satisfies ChoiceQuestion;
    }),
  };
}

export function toPublicQuestion(q: Question): PublicQuestion {
  return q.type === "choice"
    ? { id: q.id, type: "choice", prompt: q.prompt, choices: q.choices }
    : { id: q.id, type: "short", prompt: q.prompt };
}
