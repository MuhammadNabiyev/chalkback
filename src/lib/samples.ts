import type { QuizDraft } from "./types";

/**
 * The seeded sample worksheet: a Grade 6 fractions and decimals sheet of the
 * kind a teacher prints and hands out. It drives three things: the demo mode,
 * the "sample extraction" fallback when Bedrock is unavailable, and the tests.
 *
 * Question 4 is a classic misconception (more digits means bigger), which is
 * why the demo class gets it wrong and the "reteach first" card has something
 * real to say.
 */
export type SampleLanguage = "en" | "az";

const ids = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8"] as const;

export const SAMPLE_EN: QuizDraft = {
  title: "Fractions and decimals, Grade 6",
  language: "en",
  questions: [
    { id: ids[0], type: "choice", prompt: "Which fraction is equal to 0.75?", choices: ["1/4", "3/4", "7/5", "3/5"], correct: 1 },
    { id: ids[1], type: "choice", prompt: "What is 2/5 + 1/5?", choices: ["3/10", "3/5", "2/25", "1/5"], correct: 1 },
    { id: ids[2], type: "short", prompt: "Write 1/2 as a decimal.", accepted: ["0.5", "0,5", ".5"] },
    { id: ids[3], type: "choice", prompt: "Which of these numbers is the largest?", choices: ["0.6", "0.45", "0.075", "0.5"], correct: 0 },
    { id: ids[4], type: "choice", prompt: "What is 3/4 of 20?", choices: ["5", "15", "12", "17"], correct: 1 },
    { id: ids[5], type: "short", prompt: "What is 10% of 250?", accepted: ["25"] },
    { id: ids[6], type: "choice", prompt: "What is 1/3 + 1/6?", choices: ["2/9", "1/2", "2/6", "1/9"], correct: 1 },
    { id: ids[7], type: "short", prompt: "Simplify 12/18.", accepted: ["2/3"] },
  ],
};

export const SAMPLE_AZ: QuizDraft = {
  title: "Kəsrlər və onluq kəsrlər, 6-cı sinif",
  language: "az",
  questions: [
    { id: ids[0], type: "choice", prompt: "0,75 hansı kəsrə bərabərdir?", choices: ["1/4", "3/4", "7/5", "3/5"], correct: 1 },
    { id: ids[1], type: "choice", prompt: "2/5 + 1/5 neçəyə bərabərdir?", choices: ["3/10", "3/5", "2/25", "1/5"], correct: 1 },
    { id: ids[2], type: "short", prompt: "1/2 kəsrini onluq kəsr kimi yazın.", accepted: ["0,5", "0.5", ".5"] },
    { id: ids[3], type: "choice", prompt: "Bu ədədlərdən hansı ən böyükdür?", choices: ["0,6", "0,45", "0,075", "0,5"], correct: 0 },
    { id: ids[4], type: "choice", prompt: "20-nin 3/4 hissəsi neçədir?", choices: ["5", "15", "12", "17"], correct: 1 },
    { id: ids[5], type: "short", prompt: "250-nin 10 faizi neçədir?", accepted: ["25"] },
    { id: ids[6], type: "choice", prompt: "1/3 + 1/6 neçəyə bərabərdir?", choices: ["2/9", "1/2", "2/6", "1/9"], correct: 1 },
    { id: ids[7], type: "short", prompt: "12/18 kəsrini ixtisar edin.", accepted: ["2/3"] },
  ],
};

export const SAMPLES: Record<SampleLanguage, QuizDraft> = { en: SAMPLE_EN, az: SAMPLE_AZ };

/** A deep copy, so callers can edit it freely. */
export function sampleQuiz(language: SampleLanguage = "en"): QuizDraft {
  return structuredClone(SAMPLES[language]);
}

/**
 * How the simulated demo class behaves, per question index: the chance a
 * student gets it right and what the wrong answers look like. For a choice
 * question `wrong` weights are keyed by choice index; for a short answer by the
 * typed text. These are shared by both languages because the sheets mirror each other.
 */
export type SimProfile = {
  pCorrect: number;
  wrong: { response: string; weight: number }[];
}[];

export const SAMPLE_PROFILE: SimProfile = [
  { pCorrect: 0.88, wrong: [{ response: "0", weight: 5 }, { response: "3", weight: 3 }, { response: "2", weight: 2 }] },
  { pCorrect: 0.55, wrong: [{ response: "0", weight: 8 }, { response: "2", weight: 1 }, { response: "3", weight: 1 }] },
  { pCorrect: 0.9, wrong: [{ response: "0.2", weight: 3 }, { response: "2", weight: 2 }, { response: "5", weight: 1 }] },
  { pCorrect: 0.27, wrong: [{ response: "1", weight: 13 }, { response: "2", weight: 4 }, { response: "3", weight: 3 }] },
  { pCorrect: 0.75, wrong: [{ response: "0", weight: 4 }, { response: "2", weight: 4 }, { response: "3", weight: 2 }] },
  { pCorrect: 0.48, wrong: [{ response: "2.5", weight: 5 }, { response: "10", weight: 3 }, { response: "2500", weight: 2 }] },
  { pCorrect: 0.62, wrong: [{ response: "0", weight: 6 }, { response: "2", weight: 3 }, { response: "3", weight: 1 }] },
  { pCorrect: 0.7, wrong: [{ response: "6/9", weight: 4 }, { response: "4/6", weight: 3 }, { response: "3/2", weight: 2 }] },
];
