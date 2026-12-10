/** A multiple choice question. `correct` indexes `choices`; -1 means "no answer key yet". */
export type ChoiceQuestion = {
  id: string;
  type: "choice";
  prompt: string;
  choices: string[];
  correct: number;
};

/** A short answer question. Any of `accepted` counts as correct. */
export type ShortQuestion = {
  id: string;
  type: "short";
  prompt: string;
  accepted: string[];
};

export type Question = ChoiceQuestion | ShortQuestion;

export type QuizDraft = {
  title: string;
  /** BCP 47-ish tag of the worksheet language ("en", "az", "ru"), when known. */
  language: string | null;
  questions: Question[];
};

/** A question as a student sees it: no answer key. */
export type PublicQuestion =
  | { id: string; type: "choice"; prompt: string; choices: string[] }
  | { id: string; type: "short"; prompt: string };

export type Participant = { id: string; name: string; joinedAt?: string };

/** One stored answer. For choice questions `response` is the chosen index as text ("0", "1", ...). */
export type AnswerRow = {
  participant_id: string;
  question_id: string;
  response: string;
  is_correct: boolean;
};

export type WrongAnswer = {
  /** Human readable: "B. 3/10" for a choice, the most typed spelling for a short answer. */
  label: string;
  count: number;
  /** count / responses to this question, 0..1 */
  share: number;
};

export type QuestionStat = {
  questionId: string;
  index: number;
  prompt: string;
  /** Students who answered this question. */
  responses: number;
  correct: number;
  /** 0..100, whole percent; null until someone answers. */
  pctCorrect: number | null;
  /** Students who joined but have not answered this question yet. */
  waiting: number;
  wrong: WrongAnswer | null;
};

export type Extraction = {
  /** "bedrock": a real model read the worksheet. "sample": the built-in sample worksheet. "local": parsed from pasted text without a model. */
  mode: "bedrock" | "sample" | "local";
  quiz: QuizDraft;
  /** Why a fallback was used, safe to show to a teacher. */
  note?: string;
};
