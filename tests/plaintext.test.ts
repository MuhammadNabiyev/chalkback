import { describe, expect, it } from "vitest";
import { parsePlainText } from "@/lib/plaintext";

describe("parsePlainText", () => {
  it("reads numbered questions with lettered choices and an Answer line", () => {
    const q = parsePlainText(`Fractions quiz
1. Which fraction equals 0.75?
A) 1/4
B) 3/4
C) 7/5
Answer: B
2) Write 1/2 as a decimal.
Answer: 0.5`);
    expect(q?.title).toBe("Fractions quiz");
    expect(q?.questions).toHaveLength(2);
    expect(q?.questions[0]).toMatchObject({ type: "choice", choices: ["1/4", "3/4", "7/5"], correct: 1 });
    expect(q?.questions[1]).toMatchObject({ type: "short", accepted: ["0.5"] });
  });

  it("reads an answer key block at the end and inline choices", () => {
    const q = parsePlainText(`1. Pick one
A) red   B) green   C) blue
2. Pick another
a. cat
b. dog
Answers: 1-C 2-b`);
    expect(q?.questions[0]).toMatchObject({ choices: ["red", "green", "blue"], correct: 2 });
    expect(q?.questions[1]).toMatchObject({ choices: ["cat", "dog"], correct: 1 });
  });

  it("reads Russian worksheets with Cyrillic letters and Ответ", () => {
    const q = parsePlainText(`1. Сколько будет 2 + 2?
А) 3
Б) 4
В) 5
Ответ: Б`);
    expect(q?.questions[0]).toMatchObject({ choices: ["3", "4", "5"], correct: 1 });
  });

  it("reads Azerbaijani Cavab lines", () => {
    const q = parsePlainText(`1. Paytaxt hansıdır?\nCavab: Bakı`);
    expect(q?.questions[0]).toMatchObject({ type: "short", accepted: ["Bakı"] });
  });

  it("joins wrapped lines and leaves the key empty when none is given", () => {
    const q = parsePlainText(`1. A very long question that\nwraps onto a second line?\nA) first\nB) second\nthat continues`);
    expect(q?.questions[0]).toMatchObject({ prompt: "A very long question that wraps onto a second line?", correct: -1 });
    expect((q?.questions[0] as { choices: string[] }).choices[1]).toBe("second that continues");
  });

  it("returns null when it finds no questions", () => {
    expect(parsePlainText("just some prose without numbers")).toBeNull();
    expect(parsePlainText("")).toBeNull();
  });
});
