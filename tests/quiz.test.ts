import { describe, expect, it } from "vitest";
import {
  cleanDraft,
  convertQuestion,
  createQuestion,
  extractJsonObject,
  normalizeExtraction,
  parseExtractionText,
  parseStoredQuestions,
  quizIssues,
  resolveChoiceAnswer,
  stripChoiceMarker,
  toPublicQuestion,
} from "@/lib/quiz";
import type { Question, QuizDraft } from "@/lib/types";

const good = {
  title: "Fractions",
  language: "en",
  questions: [
    { type: "choice", prompt: "1. Which is 0.75?", choices: ["A) 1/4", "B) 3/4", "C) 7/5"], answer: "B" },
    { type: "short", prompt: "Write 1/2 as a decimal.", answer: "0.5", alternatives: ["0,5", ".5"] },
  ],
};

describe("parseExtractionText", () => {
  it("accepts a clean reply and normalizes it", () => {
    const r = parseExtractionText(JSON.stringify(good));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.quiz.title).toBe("Fractions");
    expect(r.quiz.language).toBe("en");
    const [q1, q2] = r.quiz.questions;
    expect(q1).toMatchObject({ type: "choice", prompt: "Which is 0.75?", choices: ["1/4", "3/4", "7/5"], correct: 1 });
    expect(q2).toMatchObject({ type: "short", accepted: ["0.5", "0,5", ".5"] });
    expect(q1.id).not.toBe(q2.id);
  });

  it("finds the JSON inside code fences and chatter", () => {
    const reply = "Sure! Here you go:\n```json\n" + JSON.stringify(good) + "\n```\nHope that helps {really}.";
    expect(parseExtractionText(reply).ok).toBe(true);
  });

  it("keeps Azerbaijani and Russian text untouched", () => {
    const r = parseExtractionText(
      JSON.stringify({
        title: "Riyaziyyat",
        language: "az",
        questions: [
          { type: "short", prompt: "Ölkəmizin paytaxtı hansı şəhərdir?", answer: "Bakı" },
          { type: "choice", prompt: "Сколько будет 2 + 2?", choices: ["3", "4"], answer: "Б" },
        ],
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.quiz.questions[0]).toMatchObject({ prompt: "Ölkəmizin paytaxtı hansı şəhərdir?", accepted: ["Bakı"] });
    expect(r.quiz.questions[1]).toMatchObject({ prompt: "Сколько будет 2 + 2?" });
  });

  it("rejects text with no JSON, broken JSON and schema violations with a reason", () => {
    expect(parseExtractionText("no json here")).toEqual({ ok: false, error: expect.stringContaining("no JSON") });
    expect(parseExtractionText('{"questions": [')).toEqual({ ok: false, error: expect.stringContaining("no JSON") });
    expect(parseExtractionText('{"questions": [,]}')).toEqual({ ok: false, error: expect.stringContaining("not valid JSON") });
    expect(parseExtractionText('{"questions": []}')).toEqual({ ok: false, error: expect.stringContaining("questions") });
    expect(parseExtractionText('{"questions": [{"type": "essay", "prompt": "x"}]}')).toMatchObject({ ok: false });
    expect(parseExtractionText('{"questions": [{"type": "short"}]}')).toMatchObject({ ok: false });
  });

  it("fails when every question is blank after cleaning", () => {
    const r = parseExtractionText('{"questions": [{"type":"short","prompt":"3."}]}');
    expect(r.ok).toBe(false);
  });
});

describe("extractJsonObject", () => {
  it("ignores braces inside strings and escapes", () => {
    const text = 'x {"a": "}{ \\" }", "b": {"c": 1}} trailing }';
    expect(JSON.parse(extractJsonObject(text)!)).toEqual({ a: '}{ " }', b: { c: 1 } });
  });
  it("returns null for an unbalanced object", () => {
    expect(extractJsonObject('{"a": 1')).toBeNull();
  });
});

describe("resolveChoiceAnswer", () => {
  const choices = ["one", "two", "three"];
  it("reads letters in every common spelling", () => {
    for (const a of ["B", "b", "(B)", "B)", "b.", "B:"]) expect(resolveChoiceAnswer(a, choices)).toBe(1);
  });
  it("reads a numeric index and the choice text", () => {
    expect(resolveChoiceAnswer(2, choices)).toBe(2);
    expect(resolveChoiceAnswer("TWO", choices)).toBe(1);
    expect(resolveChoiceAnswer("C) three", choices)).toBe(2);
  });
  it("is -1 when it cannot be resolved", () => {
    expect(resolveChoiceAnswer("Z", choices)).toBe(-1);
    expect(resolveChoiceAnswer(7, choices)).toBe(-1);
    expect(resolveChoiceAnswer(null, choices)).toBe(-1);
    expect(resolveChoiceAnswer("  ", choices)).toBe(-1);
    expect(resolveChoiceAnswer("something else", choices)).toBe(-1);
  });
});

describe("stripChoiceMarker", () => {
  it("removes A) a. (a) 1. markers but not content", () => {
    expect(stripChoiceMarker("A) 3/4")).toBe("3/4");
    expect(stripChoiceMarker("b. two words")).toBe("two words");
    expect(stripChoiceMarker("(C) x")).toBe("x");
    expect(stripChoiceMarker("2) 12")).toBe("12");
    expect(stripChoiceMarker("Apple")).toBe("Apple");
    expect(stripChoiceMarker("3/4")).toBe("3/4");
  });
});

describe("normalizeExtraction", () => {
  it("turns a choice question that lost its choices into a short answer question", () => {
    const q = normalizeExtraction({ questions: [{ type: "choice", prompt: "Capital of Azerbaijan?", choices: ["Baku"], answer: "A" }] }).questions[0];
    expect(q.type).toBe("short");
  });
  it("caps the question count", () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ type: "short" as const, prompt: `Q${i}`, answer: "x" }));
    expect(normalizeExtraction({ questions: many }).questions).toHaveLength(40);
  });
  it("uses a default title and drops duplicate alternatives", () => {
    const d = normalizeExtraction({ questions: [{ type: "short", prompt: "p", answer: "Yes", alternatives: ["yes", "YES", "ok"] }] });
    expect(d.title).toBe("Untitled worksheet");
    expect((d.questions[0] as { accepted: string[] }).accepted).toEqual(["Yes", "ok"]);
  });
});

describe("quizIssues / cleanDraft", () => {
  const draft = (questions: Question[]): QuizDraft => ({ title: "T", language: null, questions });
  it("explains what blocks saving", () => {
    expect(quizIssues(draft([]))).toContain("Add at least one question.");
    const issues = quizIssues(
      draft([
        { id: "a", type: "choice", prompt: "", choices: ["x", ""], correct: -1 },
        { id: "b", type: "short", prompt: "p", accepted: [" "] },
      ]),
    );
    expect(issues).toEqual([
      "Question 1 has no text.",
      "Question 1 needs at least two choices.",
      "Question 1: mark the correct choice.",
      "Question 2: type the correct answer.",
    ]);
    expect(quizIssues({ ...draft([createQuestion("short")]), title: " " })).toContain("Give the quiz a title.");
  });
  it("accepts a complete quiz", () => {
    expect(
      quizIssues(draft([{ id: "a", type: "choice", prompt: "p", choices: ["x", "y"], correct: 0 }, { id: "b", type: "short", prompt: "p", accepted: ["z"] }])),
    ).toEqual([]);
  });
  it("cleanDraft drops blank choices and remaps the answer index", () => {
    const cleaned = cleanDraft(draft([{ id: "a", type: "choice", prompt: " p ", choices: ["", " x ", "", "y"], correct: 3 }]));
    expect(cleaned.questions[0]).toMatchObject({ prompt: "p", choices: ["x", "y"], correct: 1 });
  });
  it("cleanDraft flags a removed correct choice as unanswered", () => {
    const cleaned = cleanDraft(draft([{ id: "a", type: "choice", prompt: "p", choices: ["x", "", "y"], correct: 1 }]));
    expect((cleaned.questions[0] as { correct: number }).correct).toBe(-1);
  });
});

describe("convertQuestion", () => {
  it("keeps the correct choice as the short answer, and back", () => {
    const mc: Question = { id: "a", type: "choice", prompt: "p", choices: ["x", "y"], correct: 1 };
    const short = convertQuestion(mc, "short");
    expect(short).toMatchObject({ type: "short", accepted: ["y"] });
    expect(convertQuestion(short, "choice")).toMatchObject({ type: "choice", correct: 0 });
    expect(convertQuestion(mc, "choice")).toBe(mc);
  });
});

describe("student-facing questions", () => {
  it("never carries the answer key", () => {
    const pub = toPublicQuestion({ id: "a", type: "choice", prompt: "p", choices: ["x", "y"], correct: 1 });
    expect(JSON.stringify(pub)).not.toContain("correct");
    const pub2 = toPublicQuestion({ id: "b", type: "short", prompt: "p", accepted: ["secret"] });
    expect(JSON.stringify(pub2)).not.toContain("secret");
  });
  it("parseStoredQuestions drops malformed rows instead of throwing", () => {
    const rows = [
      { id: "a", type: "choice", prompt: "p", choices: ["x", "y"], correct: 1 },
      { id: "b", type: "choice", prompt: "p", choices: ["x", "y"], correct: 5 },
      { id: "c", type: "mystery" },
      { id: "d", type: "short", prompt: "p", accepted: ["z"] },
      null,
    ];
    expect(parseStoredQuestions(rows).map((q) => q.id)).toEqual(["a", "d"]);
    expect(parseStoredQuestions("nope")).toEqual([]);
  });
});
