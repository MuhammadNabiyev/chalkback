import { describe, expect, it } from "vitest";
import { generateJoinCode, normalizeJoinCode, CODE_ALPHABET } from "@/lib/code";
import { SAMPLE_AZ, SAMPLE_EN } from "@/lib/samples";
import { SIMULATION_LENGTH_MS, mulberry32, simulateClass } from "@/lib/simulate";
import { isCorrect } from "@/lib/scoring";
import { classSummary } from "@/lib/stats";

const q = SAMPLE_EN.questions;

describe("simulateClass", () => {
  it("is deterministic for a seed and different for another", () => {
    const a = simulateClass({ questions: q, elapsedMs: 60_000 });
    const b = simulateClass({ questions: q, elapsedMs: 60_000 });
    expect(a).toEqual(b);
    expect(simulateClass({ questions: q, elapsedMs: 60_000, seed: 1 })).not.toEqual(a);
  });

  it("only ever adds: a later moment contains everything an earlier one did", () => {
    const early = simulateClass({ questions: q, elapsedMs: 45_000 });
    const late = simulateClass({ questions: q, elapsedMs: 90_000 });
    const lateKeys = new Set(late.answers.map((x) => `${x.participant_id}|${x.question_id}`));
    for (const a of early.answers) expect(lateKeys.has(`${a.participant_id}|${a.question_id}`)).toBe(true);
    expect(late.participants.length).toBeGreaterThanOrEqual(early.participants.length);
    expect(late.answers.length).toBeGreaterThan(early.answers.length);
  });

  it("starts empty and settles with every student having joined", () => {
    expect(simulateClass({ questions: q, elapsedMs: 0 })).toMatchObject({ participants: [], answers: [] });
    const done = simulateClass({ questions: q, elapsedMs: SIMULATION_LENGTH_MS });
    expect(done.settled).toBe(true);
    expect(done.participants).toHaveLength(22);
  });

  it("only answers for students who have joined and grades consistently with the real scorer", () => {
    const s = simulateClass({ questions: q, elapsedMs: 120_000 });
    const joined = new Set(s.participants.map((p) => p.id));
    for (const a of s.answers) {
      expect(joined.has(a.participant_id)).toBe(true);
      const question = q.find((x) => x.id === a.question_id)!;
      expect(isCorrect(question, a.response)).toBe(a.is_correct);
    }
  });

  it("works for the Azerbaijani sample too (same structure)", () => {
    const s = simulateClass({ questions: SAMPLE_AZ.questions, elapsedMs: 150_000 });
    for (const a of s.answers) {
      const question = SAMPLE_AZ.questions.find((x) => x.id === a.question_id)!;
      expect(isCorrect(question, a.response)).toBe(a.is_correct);
    }
  });

  it("makes the decimals-comparison question the weakest, with 'more digits is bigger' as its common wrong answer", () => {
    const s = simulateClass({ questions: q, elapsedMs: SIMULATION_LENGTH_MS });
    const sum = classSummary(q, s.participants, s.answers);
    expect(sum.reteach?.questionId).toBe("q4");
    expect(sum.reteach?.wrong?.label).toBe("B. 0.45");
    expect(sum.reteach!.pctCorrect!).toBeLessThan(45);
  });
});

describe("mulberry32", () => {
  it("repeats for a seed and stays in [0, 1)", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i += 1) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe("join codes", () => {
  it("are four characters from the unambiguous consonant alphabet", () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateJoinCode();
      expect(code).toMatch(/^[BCDFGHJKMNPQRSTVWXZ]{4}$/);
    }
    expect(CODE_ALPHABET).not.toMatch(/[AEIOUL]/);
  });
  it("use the injected random source", () => {
    expect(generateJoinCode(() => 0)).toBe("BBBB");
    expect(generateJoinCode(() => 0.999999)).toBe("ZZZZ");
  });
  it("are forgiving about case and spaces when students type them", () => {
    expect(normalizeJoinCode("bk m z")).toBe("BKMZ");
    expect(normalizeJoinCode(" demo ")).toBe("DEMO");
    expect(normalizeJoinCode("ab")).toBeNull();
    expect(normalizeJoinCode("abcde")).toBeNull();
    expect(normalizeJoinCode("")).toBeNull();
  });
});
