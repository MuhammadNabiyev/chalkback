import { describe, expect, it } from "vitest";
import { isCorrect, normalizeAnswer, parseNumber, sameShortAnswer, scoreStudents } from "@/lib/scoring";
import type { AnswerRow, ChoiceQuestion, ShortQuestion } from "@/lib/types";

const mc: ChoiceQuestion = { id: "q1", type: "choice", prompt: "p", choices: ["a", "b", "c"], correct: 1 };
const short = (accepted: string[]): ShortQuestion => ({ id: "q2", type: "short", prompt: "p", accepted });

describe("normalizeAnswer", () => {
  it("trims, lowercases, collapses spaces and strips edge punctuation", () => {
    expect(normalizeAnswer("  The  Nile. ")).toBe("the nile");
    expect(normalizeAnswer('"Baku"!')).toBe("baku");
  });
  it("folds Azerbaijani and Russian letters typed on a plain keyboard", () => {
    expect(normalizeAnswer("Ağaç")).toBe("agac");
    expect(normalizeAnswer("ÖLKƏ")).toBe("olke");
    expect(normalizeAnswer("İSTANBUL")).toBe("istanbul");
    expect(normalizeAnswer("ISTANBUL")).toBe("istanbul");
    expect(normalizeAnswer("Ёлка")).toBe("елка");
  });
  it("ignores spaces inside anything with a digit", () => {
    expect(normalizeAnswer("3 / 4")).toBe("3/4");
    expect(normalizeAnswer("2 x + 1")).toBe("2x+1");
  });
  it("keeps a leading decimal point", () => {
    expect(normalizeAnswer(".5")).toBe(".5");
    expect(normalizeAnswer("5.")).toBe("5");
  });
});

describe("parseNumber", () => {
  it("reads decimal points, commas and percents", () => {
    expect(parseNumber("0.5")).toBe(0.5);
    expect(parseNumber("0,5")).toBe(0.5);
    expect(parseNumber(".5")).toBe(0.5);
    expect(parseNumber("25%")).toBe(25);
    expect(parseNumber("-3")).toBe(-3);
  });
  it("rejects words and fractions", () => {
    expect(parseNumber("abc")).toBeNull();
    expect(parseNumber("3/4")).toBeNull();
    expect(parseNumber("")).toBeNull();
  });
});

describe("sameShortAnswer", () => {
  it("treats 0.5, 0,5, .5 and 0.50 as one number", () => {
    for (const s of ["0.5", "0,5", ".5", "0.50", " 0,5 "]) expect(sameShortAnswer("0.5", s)).toBe(true);
  });
  it("treats 25% and 25 as the same", () => {
    expect(sameShortAnswer("25", "25%")).toBe(true);
  });
  it("does not confuse different numbers or fractions", () => {
    expect(sameShortAnswer("0.5", "0.05")).toBe(false);
    expect(sameShortAnswer("2/3", "3/2")).toBe(false);
    expect(sameShortAnswer("2/3", "2 / 3")).toBe(true);
  });
  it("never matches an empty answer", () => {
    expect(sameShortAnswer("", "")).toBe(false);
    expect(sameShortAnswer("x", "  ")).toBe(false);
  });
});

describe("isCorrect", () => {
  it("grades choice questions by index", () => {
    expect(isCorrect(mc, "1")).toBe(true);
    expect(isCorrect(mc, " 1 ")).toBe(true);
    expect(isCorrect(mc, "0")).toBe(false);
    expect(isCorrect(mc, "")).toBe(false);
  });
  it("never marks a question without an answer key correct", () => {
    expect(isCorrect({ ...mc, correct: -1 }, "0")).toBe(false);
    expect(isCorrect({ ...mc, correct: 9 }, "9")).toBe(false);
  });
  it("accepts any listed short answer", () => {
    const q = short(["0.5", "half"]);
    expect(isCorrect(q, "Half")).toBe(true);
    expect(isCorrect(q, "0,5")).toBe(true);
    expect(isCorrect(q, "one half")).toBe(false);
    expect(isCorrect(q, "")).toBe(false);
  });
});

describe("scoreStudents", () => {
  const rows: AnswerRow[] = [
    { participant_id: "a", question_id: "q1", response: "1", is_correct: true },
    { participant_id: "a", question_id: "q2", response: "x", is_correct: false },
    { participant_id: "a", question_id: "q2", response: "y", is_correct: true }, // duplicate: first answer wins
    { participant_id: "b", question_id: "q1", response: "0", is_correct: false },
    { participant_id: "ghost", question_id: "q1", response: "1", is_correct: true },
  ];
  it("counts answered and correct per student, first answer wins, strangers ignored", () => {
    expect(scoreStudents(["a", "b", "c"], rows)).toEqual([
      { participantId: "a", answered: 2, correct: 1 },
      { participantId: "b", answered: 1, correct: 0 },
      { participantId: "c", answered: 0, correct: 0 },
    ]);
  });
});
