import { newQuestionId, resolveChoiceAnswer } from "./quiz";
import type { Question, QuizDraft } from "./types";

/**
 * A deterministic parser for worksheets typed or pasted as text. It is the
 * fallback when no model is available, and it handles the shapes teachers
 * actually type:
 *
 *   1. Which fraction is 0.75?        1) Question text
 *   A) 1/4   B) 3/4   C) 7/5          a. one choice per line, A-F or А-Е (Cyrillic)
 *   Answer: B                         Key / Cavab / Ответ also work
 *
 * and a key block at the end: "Answers: 1-B 2-A 3-0.5". A question with no
 * choices becomes a short answer question.
 */

const CYRILLIC_LETTERS = "АБВГДЕ";
const QUESTION_RE = /^\s*(?:Q\s*)?(\d{1,3})\s*[.)\]:]\s*(.*\S.*)$/i;
const CHOICE_RE = /^\s*\(?([A-Fa-fА-Еа-е])\s*[.)\]:]\s*(.*\S.*)$/;
const ANSWER_RE = /^\s*(?:answer|ans|key|cavab|ответ)\s*[:=\-–]\s*(.+?)\s*$/i;
const KEY_BLOCK_RE = /^\s*(?:answers|answer key|keys|cavablar|ответы)\s*[:=\-–]\s*(.+)$/i;

function letterIndex(letter: string): number {
  const upper = letter.toUpperCase();
  const cyr = CYRILLIC_LETTERS.indexOf(upper);
  if (cyr >= 0) return cyr;
  return upper.charCodeAt(0) - 65;
}

type Draftish = { prompt: string; choices: string[]; answer: string | null; number: number };

export function parsePlainText(text: string): QuizDraft | null {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const items: Draftish[] = [];
  const preface: string[] = [];
  const keyPairs = new Map<number, string>();
  let current: Draftish | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (line === "") continue;

    const key = line.match(KEY_BLOCK_RE);
    if (key) {
      for (const m of key[1].matchAll(/(\d{1,3})\s*[-.:)=]\s*([^\s,;]+)/g)) keyPairs.set(Number(m[1]), m[2]);
      continue;
    }
    const ans = line.match(ANSWER_RE);
    if (ans && current) {
      current.answer = ans[1];
      continue;
    }
    // A choice line must come after a question started, and a question line may not look like "A) ...".
    const choice = current ? line.match(CHOICE_RE) : null;
    if (current && choice) {
      // "A) 1/4   B) 3/4   C) 7/5" on one line: split on the markers.
      const inline = splitInlineChoices(line);
      if (inline.length >= 2) current.choices.push(...inline);
      else current.choices.push(choice[2].trim());
      continue;
    }
    const q = line.match(QUESTION_RE);
    if (q) {
      current = { prompt: q[2].trim(), choices: [], answer: null, number: Number(q[1]) };
      items.push(current);
      continue;
    }
    if (current) {
      // A wrapped line belongs to the last choice, or to the prompt before any choice.
      if (current.choices.length > 0) current.choices[current.choices.length - 1] += ` ${line}`;
      else current.prompt += ` ${line}`;
    } else {
      preface.push(line);
    }
  }

  if (items.length === 0) return null;

  const questions: Question[] = items.map((it): Question => {
    const answer = it.answer ?? keyPairs.get(it.number) ?? null;
    if (it.choices.length >= 2) {
      return {
        id: newQuestionId(),
        type: "choice",
        prompt: it.prompt,
        choices: it.choices,
        correct: resolveChoiceAnswer(normalizeLetter(answer), it.choices),
      };
    }
    return { id: newQuestionId(), type: "short", prompt: it.prompt, accepted: answer ? [answer] : [] };
  });

  const title = preface.find((l) => l.length <= 80) ?? "Pasted worksheet";
  return { title: title.replace(/[:.]+$/, ""), language: null, questions };
}

/** Cyrillic answer letters ("Б") to Latin so resolveChoiceAnswer can read them. */
function normalizeLetter(answer: string | null): string | null {
  if (!answer) return answer;
  const m = answer.trim().match(/^\(?([А-Еа-е])[.):]?$/);
  if (!m) return answer;
  return String.fromCharCode(65 + CYRILLIC_LETTERS.indexOf(m[1].toUpperCase()));
}

function splitInlineChoices(line: string): string[] {
  // Markers like "A)" / "B." preceded by start or whitespace, in order A, B, C...
  const re = /(?:^|\s)\(?([A-Fa-fА-Еа-е])\s*[.)\]:]\s+/g;
  const hits: { index: number; end: number; letter: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) hits.push({ index: m.index, end: m.index + m[0].length, letter: m[1] });
  if (hits.length < 2) return [];
  // Only trust it when the letters run A, B, C... in order; otherwise it is prose.
  for (let i = 0; i < hits.length; i += 1) if (letterIndex(hits[i].letter) !== i) return [];
  return hits.map((h, i) => line.slice(h.end, i + 1 < hits.length ? hits[i + 1].index : undefined).trim()).filter(Boolean);
}
