import type { AnswerRow, Question } from "./types";

/**
 * Fold the letters Azerbaijani and Russian students routinely type with a plain
 * keyboard, so "ağaç" and "agac", "ölkə" and "olke", "ёлка" and "елка" match.
 * This is deliberately forgiving: a short answer is graded on what the student
 * meant, not on which keyboard they own.
 */
const FOLD: Record<string, string> = {
  "ə": "e",
  "ı": "i",
  "ş": "s",
  "ç": "c",
  "ğ": "g",
  "ö": "o",
  "ü": "u",
  "ё": "е",
};

const FOLD_RE = /[əışçğöüё]/g;

/** Lowercase, fold, strip decoration. The canonical form used to compare short answers. */
export function normalizeAnswer(input: string): string {
  let s = input.normalize("NFKC").trim();
  // Lowercase first; "İ" becomes "i" + U+0307, which the next line removes.
  s = s.toLowerCase().replace(/̇/g, "");
  s = s.replace(FOLD_RE, (ch) => FOLD[ch] ?? ch);
  // Typographic quotes and dashes become plain ones.
  s = s.replace(/[‘’‚‛]/g, "'").replace(/[“”„]/g, '"');
  s = s.replace(/[‐-―−]/g, "-");
  s = s.replace(/\s+/g, " ");
  // Surrounding punctuation never changes the answer.
  // A leading "." or "," survives when a digit follows: ".5" is a number.
  s = s.replace(/^(?:[\s"'`!?;:([{]|[.,](?!\d))+/, "").replace(/[\s"'`.,;:!?)\]}]+$/, "");
  // Anything with a digit is a number or a formula: spaces carry no meaning.
  if (/\d/.test(s)) s = s.replace(/\s+/g, "");
  return s;
}

const NUMBER_RE = /^[+-]?(?:\d+[.,]?\d*|[.,]\d+)%?$/;

/** Parse "0,5", ".5", "25%" style strings. Returns null when the text is not a plain number. */
export function parseNumber(normalized: string): number | null {
  if (!NUMBER_RE.test(normalized)) return null;
  const n = Number(normalized.replace(/%$/, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Whether two short answers mean the same thing. */
export function sameShortAnswer(a: string, b: string): boolean {
  const na = normalizeAnswer(a);
  const nb = normalizeAnswer(b);
  if (na === "" || nb === "") return false;
  if (na === nb) return true;
  const xa = parseNumber(na);
  const xb = parseNumber(nb);
  // "25%" and "25" are the same number; "0.50" and "0,5" too.
  return xa !== null && xb !== null && xa === xb;
}

/** Is this response correct for this question? An empty response never is. */
export function isCorrect(question: Question, response: string): boolean {
  if (question.type === "choice") {
    if (question.correct < 0 || question.correct >= question.choices.length) return false;
    return response.trim() === String(question.correct);
  }
  if (response.trim() === "") return false;
  return question.accepted.some((a) => sameShortAnswer(a, response));
}

export type StudentScore = { participantId: string; answered: number; correct: number };

/** Per student: how many questions answered and how many correct. Duplicate (student, question) rows count once, first wins. */
export function scoreStudents(participantIds: string[], answers: AnswerRow[]): StudentScore[] {
  const seen = new Set<string>();
  const by = new Map<string, StudentScore>();
  for (const id of participantIds) by.set(id, { participantId: id, answered: 0, correct: 0 });
  for (const a of answers) {
    const key = `${a.participant_id}\u0000${a.question_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const row = by.get(a.participant_id);
    if (!row) continue;
    row.answered += 1;
    if (a.is_correct) row.correct += 1;
  }
  return participantIds.map((id) => by.get(id)!);
}
