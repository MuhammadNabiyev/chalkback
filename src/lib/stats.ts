import { normalizeAnswer, parseNumber, scoreStudents, type StudentScore } from "./scoring";
import type { AnswerRow, Participant, Question, QuestionStat, WrongAnswer } from "./types";

/** A, B, C ... for choice labels. */
export function choiceLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/** The grouping key for a wrong short answer: "0,50" and "0.5" are one answer. */
function wrongKey(question: Question, response: string): string {
  if (question.type === "choice") return response.trim();
  const n = normalizeAnswer(response);
  const num = parseNumber(n);
  return num !== null ? `#${num}` : n;
}

/** Human label of a response: "B. 3/10" for a choice, the text for a short answer. */
export function describeResponse(question: Question, response: string): string {
  if (question.type === "choice") {
    const i = Number(response);
    const text = Number.isInteger(i) ? question.choices[i] : undefined;
    return text === undefined ? response.trim() : `${choiceLetter(i)}. ${text}`;
  }
  return response.trim();
}

/** Keep the first answer per (student, question); a student cannot change an answer. */
export function dedupeAnswers(answers: AnswerRow[], participantIds?: Set<string>): AnswerRow[] {
  const seen = new Set<string>();
  const out: AnswerRow[] = [];
  for (const a of answers) {
    if (participantIds && !participantIds.has(a.participant_id)) continue;
    const key = `${a.participant_id}\u0000${a.question_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  return out;
}

/** The wrong answer given most often to one question, or null if nobody got it wrong. */
export function mostCommonWrong(question: Question, answers: AnswerRow[]): WrongAnswer | null {
  const groups = new Map<string, { count: number; spellings: Map<string, number>; first: number }>();
  let responses = 0;
  answers.forEach((a, order) => {
    if (a.question_id !== question.id) return;
    responses += 1;
    if (a.is_correct) return;
    if (a.response.trim() === "") return;
    const key = wrongKey(question, a.response);
    let g = groups.get(key);
    if (!g) {
      g = { count: 0, spellings: new Map(), first: order };
      groups.set(key, g);
    }
    g.count += 1;
    const spelling = a.response.trim();
    g.spellings.set(spelling, (g.spellings.get(spelling) ?? 0) + 1);
  });

  let best: { count: number; spellings: Map<string, number>; first: number } | null = null;
  for (const g of groups.values()) {
    if (!best || g.count > best.count || (g.count === best.count && g.first < best.first)) best = g;
  }
  if (!best || responses === 0) return null;

  // Display the spelling students typed most often (first seen wins a tie).
  let spelling = "";
  let top = 0;
  for (const [s, n] of best.spellings) {
    if (n > top) {
      top = n;
      spelling = s;
    }
  }
  return { label: describeResponse(question, spelling), count: best.count, share: best.count / responses };
}

/** Per-question numbers for the live board and the summary. */
export function questionStats(
  questions: Question[],
  participants: Participant[],
  answers: AnswerRow[],
): QuestionStat[] {
  const ids = new Set(participants.map((p) => p.id));
  const clean = dedupeAnswers(answers, ids);
  return questions.map((q, index) => {
    const mine = clean.filter((a) => a.question_id === q.id);
    const correct = mine.filter((a) => a.is_correct).length;
    return {
      questionId: q.id,
      index,
      prompt: q.prompt,
      responses: mine.length,
      correct,
      pctCorrect: mine.length === 0 ? null : Math.round((correct / mine.length) * 100),
      waiting: Math.max(0, participants.length - mine.length),
      wrong: mostCommonWrong(q, mine),
    };
  });
}

export type ReteachOptions = {
  /** Ignore questions with fewer answers than this; avoids naming a question from one lucky or unlucky answer. */
  minResponses?: number;
};

/**
 * The question to reteach first: the one with the lowest share correct among
 * questions with enough answers. Ties go to the question more students answered,
 * then to the earlier question. Returns null when nothing qualifies or when
 * every qualifying question is at 100%.
 */
export function reteachFirst(stats: QuestionStat[], options: ReteachOptions = {}): QuestionStat | null {
  const min = Math.max(1, options.minResponses ?? 3);
  let best: QuestionStat | null = null;
  for (const s of stats) {
    if (s.responses < min) continue;
    if (!best) {
      best = s;
      continue;
    }
    const a = s.correct / s.responses;
    const b = best.correct / best.responses;
    if (a < b || (a === b && s.responses > best.responses)) best = s;
  }
  if (!best || best.correct === best.responses) return null;
  return best;
}

/** How many answers a question needs before it can be called the weakest: 3, or the class size for a tiny class. */
export function minResponsesFor(classSize: number): number {
  return Math.max(1, Math.min(3, classSize));
}

export type ClassSummary = {
  students: number;
  totalAnswers: number;
  /** Share of all answers that were correct, whole percent, or null with no answers. */
  averagePct: number | null;
  stats: QuestionStat[];
  reteach: QuestionStat | null;
  /** Questions ordered weakest first (only those with answers and below 100%). */
  weakest: QuestionStat[];
  scores: (StudentScore & { name: string })[];
};

export function classSummary(
  questions: Question[],
  participants: Participant[],
  answers: AnswerRow[],
): ClassSummary {
  const ids = new Set(participants.map((p) => p.id));
  const clean = dedupeAnswers(answers, ids);
  const stats = questionStats(questions, participants, clean);
  const correct = clean.filter((a) => a.is_correct).length;
  const names = new Map(participants.map((p) => [p.id, p.name]));
  const scores = scoreStudents(
    participants.map((p) => p.id),
    clean,
  )
    .map((s) => ({ ...s, name: names.get(s.participantId) ?? "" }))
    .sort((a, b) => b.correct - a.correct || b.answered - a.answered || a.name.localeCompare(b.name));
  const weakest = stats
    .filter((s) => s.responses > 0 && s.correct < s.responses)
    .sort((a, b) => a.correct / a.responses - b.correct / b.responses || b.responses - a.responses || a.index - b.index);
  return {
    students: participants.length,
    totalAnswers: clean.length,
    averagePct: clean.length === 0 ? null : Math.round((correct / clean.length) * 100),
    stats,
    reteach: reteachFirst(stats, { minResponses: minResponsesFor(participants.length) }),
    weakest,
    scores,
  };
}
