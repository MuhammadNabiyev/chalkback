import { parsePlainText } from "./plaintext";
import { parseExtractionText } from "./quiz";
import { sampleQuiz } from "./samples";
import type { Extraction } from "./types";

/**
 * Extraction orchestration, kept free of AWS imports so it is unit-testable.
 * The one impure step, calling the model, is injected as `callModel`
 * (see server/bedrock.ts for the real Amazon Nova implementation).
 */

export type ImageInput = {
  bytes: Uint8Array;
  format: "jpeg" | "png" | "gif" | "webp";
};

export type ExtractInput = {
  image?: ImageInput;
  text?: string;
};

export type ModelTurn = { role: "user" | "assistant"; text: string };

export type ModelRequest = {
  image?: ImageInput;
  /** The first user turn is `instruction` (+ the worksheet text); later turns are the repair loop. */
  instruction: string;
  worksheetText?: string;
  /** Previous attempts, for the one repair retry. */
  history: ModelTurn[];
};

export type ModelCaller = (request: ModelRequest) => Promise<string>;

export const SYSTEM_PROMPT =
  "You read school worksheets for teachers and return them as strict JSON. " +
  "You never add commentary. You reply with one JSON object and nothing else: no markdown, no code fences.";

export const EXTRACTION_INSTRUCTION = `Read the worksheet and return this JSON object:

{
  "title": "the worksheet's title, or a short descriptive title, in the worksheet's own language",
  "language": "en" | "az" | "ru" | "other",
  "questions": [
    { "type": "choice", "prompt": "question text", "choices": ["first choice", "second choice"], "answer": "B" },
    { "type": "short", "prompt": "question text", "answer": "the correct answer", "alternatives": ["other accepted spellings"] }
  ]
}

Rules:
- Keep every word in the worksheet's own language (English, Azerbaijani or Russian). Never translate.
- A question with printed lettered or numbered choices is "choice". Put the choice text in "choices" WITHOUT the "A)" or "1." marker. "answer" is the LETTER of the correct choice.
- A question without choices is "short". "answer" is the correct answer, as short as possible. "alternatives" lists other spellings a student could reasonably write (for example "0.5" and "0,5"). Use [] if none.
- If the worksheet prints an answer key, use it. If not, solve each question and give your best answer.
- Skip headers, names, dates, scores and instructions. Skip anything unreadable.
- At most 40 questions, in the order they appear.
- Output ONLY the JSON object.`;

export const MODEL_NOTE_UNAVAILABLE =
  "Amazon Bedrock is not available for this account right now, so these are the questions from the sample worksheet.";

/**
 * Turn a photo or pasted text into a quiz draft.
 *
 * 1. Ask the model (Amazon Nova on Bedrock) for strict JSON, validate with zod,
 *    and give it one chance to repair an invalid reply.
 * 2. If the model is unavailable or keeps failing: pasted text is parsed
 *    locally; a photo falls back to the sample worksheet, clearly labelled.
 */
export async function runExtraction(
  input: ExtractInput,
  callModel: ModelCaller,
  onError: (error: unknown) => void = () => {},
): Promise<Extraction> {
  const text = input.text?.trim() ? input.text.trim().slice(0, 12000) : undefined;
  if (!input.image && !text) throw new Error("Nothing to extract: send a photo or some text.");

  const base: Omit<ModelRequest, "history"> = {
    image: input.image,
    instruction: EXTRACTION_INSTRUCTION,
    worksheetText: text,
  };

  let history: ModelTurn[] = [];
  let lastProblem = "";
  let modelReachable = true;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let reply: string;
    try {
      reply = await callModel({ ...base, history });
    } catch (error) {
      onError(error);
      modelReachable = false;
      break;
    }
    const parsed = parseExtractionText(reply);
    if (parsed.ok) return { mode: "bedrock", quiz: parsed.quiz };
    lastProblem = parsed.error;
    history = [
      { role: "assistant", text: reply.slice(0, 6000) },
      {
        role: "user",
        text: `That reply could not be used: ${parsed.error} Reply again with ONLY the corrected JSON object.`,
      },
    ];
  }

  const why = modelReachable
    ? `The model's reply could not be read (${lastProblem}), so these are the questions from the sample worksheet.`
    : MODEL_NOTE_UNAVAILABLE;

  if (text) {
    const local = parsePlainText(text);
    if (local) {
      return {
        mode: "local",
        quiz: local,
        note: modelReachable
          ? "The model's reply could not be read, so your text was split into questions without AI. Check the answer key."
          : "Amazon Bedrock is not available for this account right now, so your text was split into questions without AI. Check the answer key.",
      };
    }
  }
  return { mode: "sample", quiz: sampleQuiz("en"), note: why };
}
