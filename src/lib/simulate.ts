import { SAMPLE_PROFILE, type SimProfile } from "./samples";
import type { AnswerRow, Participant, Question } from "./types";

/** Small, fast, seedable PRNG (mulberry32). Same seed, same class, every time. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAMES = [
  "Aysel", "Nərmin", "Elvin", "Leyla", "Tural", "Səbinə", "Rəşad", "Günel", "Orxan", "Fidan",
  "Kamran", "Ayan", "Murad", "Nigar", "Samir", "Ülvi", "Aydan", "Emin", "Zaur", "Nicat",
  "Xədicə", "Anar", "Dasha", "Kənan",
];

export type SimulationOptions = {
  questions: Question[];
  profile?: SimProfile;
  seed?: number;
  size?: number;
  /** Milliseconds since the demo session started. */
  elapsedMs: number;
};

export type SimulatedClass = {
  participants: Participant[];
  answers: AnswerRow[];
  /** True once every simulated student has either finished or stopped. */
  settled: boolean;
};

function pickWeighted<T extends { weight: number }>(items: T[], r: number): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let x = r * total;
  for (const item of items) {
    x -= item.weight;
    if (x < 0) return item;
  }
  return items[items.length - 1];
}

/**
 * A class of students joining and answering over time, as a pure function of
 * (seed, elapsed time). Each student's whole timeline is drawn from their own
 * seeded stream, so asking for t = 40 s gives exactly the first 40 s of what
 * t = 90 s would show. That is what lets the demo be rewound, paused and tested.
 */
export function simulateClass(options: SimulationOptions): SimulatedClass {
  const { questions, elapsedMs } = options;
  const profile = options.profile ?? SAMPLE_PROFILE;
  const seed = options.seed ?? 20270115;
  const size = Math.min(options.size ?? 22, NAMES.length);

  const participants: Participant[] = [];
  const answers: AnswerRow[] = [];
  let settled = true;
  let joinAt = 1500;

  for (let i = 0; i < size; i += 1) {
    const rng = mulberry32(seed + i * 7919);
    // Students trickle in over the first half minute.
    joinAt += 400 + rng() * 1900;
    const speed = 0.55 + rng() * 1.0;
    const skill = (rng() - 0.5) * 0.36; // -0.18 .. +0.18 on top of the question's difficulty
    // One in ten stops early (battery, bell, distracted).
    const stopAfter = rng() < 0.1 ? 1 + Math.floor(rng() * (questions.length - 1)) : questions.length;

    if (joinAt <= elapsedMs) {
      participants.push({ id: `sim-${i}`, name: NAMES[i] });
    } else {
      settled = false;
    }

    let t = joinAt;
    for (let q = 0; q < questions.length; q += 1) {
      // Always draw the same numbers per question so later questions do not depend on earlier cut-offs.
      const think = (3500 + rng() * 9000) * speed * (questions[q].type === "short" ? 1.4 : 1);
      const roll = rng();
      const pick = rng();
      if (q >= stopAfter) continue;
      t += think;
      if (t > elapsedMs) {
        settled = false;
        continue;
      }
      if (joinAt > elapsedMs) continue;
      const question = questions[q];
      const p = profile[q] ?? { pCorrect: 0.7, wrong: [] };
      const right = roll < Math.min(0.98, Math.max(0.02, p.pCorrect + skill));
      let response: string;
      if (right) {
        response = question.type === "choice" ? String(question.correct) : (question.accepted[0] ?? "");
      } else if (p.wrong.length > 0) {
        response = pickWeighted(p.wrong, pick).response;
      } else {
        response = question.type === "choice" ? String((question.correct + 1) % question.choices.length) : "?";
      }
      answers.push({ participant_id: `sim-${i}`, question_id: question.id, response, is_correct: right });
    }
  }
  return { participants, answers, settled };
}

/** Time (ms) after which nothing more will happen in the simulation, generously. */
export const SIMULATION_LENGTH_MS = 4 * 60 * 1000;
