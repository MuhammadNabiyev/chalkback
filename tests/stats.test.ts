import { describe, expect, it } from "vitest";
import { classSummary, describeResponse, mostCommonWrong, questionStats, reteachFirst, minResponsesFor } from "@/lib/stats";
import type { AnswerRow, Participant, Question, QuestionStat } from "@/lib/types";

const questions: Question[] = [
  { id: "q1", type: "choice", prompt: "Largest?", choices: ["0.6", "0.45", "0.075"], correct: 0 },
  { id: "q2", type: "short", prompt: "10% of 250?", accepted: ["25"] },
];
const people = (n: number): Participant[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `S${i}` }));
const ans = (p: string, q: string, response: string, ok: boolean): AnswerRow => ({
  participant_id: p,
  question_id: q,
  response,
  is_correct: ok,
});

describe("mostCommonWrong", () => {
  it("names the most chosen wrong choice with its letter and text", () => {
    const rows = [
      ans("p0", "q1", "1", false),
      ans("p1", "q1", "1", false),
      ans("p2", "q1", "2", false),
      ans("p3", "q1", "0", true),
    ];
    const w = mostCommonWrong(questions[0], rows)!;
    expect(w.label).toBe("B. 0.45");
    expect(w.count).toBe(2);
    expect(w.share).toBe(0.5);
  });
  it("groups short answers that mean the same thing and shows the commonest spelling", () => {
    const rows = [
      ans("p0", "q2", "2.5", false),
      ans("p1", "q2", "2,5", false),
      ans("p2", "q2", "2,5", false),
      ans("p3", "q2", "10", false),
      ans("p4", "q2", "25", true),
    ];
    const w = mostCommonWrong(questions[1], rows)!;
    expect(w.label).toBe("2,5");
    expect(w.count).toBe(3);
  });
  it("breaks ties by who answered first", () => {
    const rows = [ans("p0", "q2", "10", false), ans("p1", "q2", "2.5", false)];
    expect(mostCommonWrong(questions[1], rows)!.label).toBe("10");
  });
  it("is null when nobody is wrong or nobody answered", () => {
    expect(mostCommonWrong(questions[0], [ans("p0", "q1", "0", true)])).toBeNull();
    expect(mostCommonWrong(questions[0], [])).toBeNull();
  });
  it("ignores blank responses and other questions", () => {
    const rows = [ans("p0", "q2", "  ", false), ans("p1", "q1", "1", false)];
    expect(mostCommonWrong(questions[1], rows)).toBeNull();
  });
});

describe("describeResponse", () => {
  it("falls back to the raw text for an out-of-range choice", () => {
    expect(describeResponse(questions[0], "7")).toBe("7");
  });
});

describe("questionStats", () => {
  it("computes responses, percent correct and who is still working", () => {
    const rows = [
      ans("p0", "q1", "0", true),
      ans("p1", "q1", "1", false),
      ans("p2", "q1", "1", false),
      ans("p0", "q2", "25", true),
    ];
    const [s1, s2] = questionStats(questions, people(4), rows);
    expect(s1).toMatchObject({ responses: 3, correct: 1, pctCorrect: 33, waiting: 1 });
    expect(s1.wrong?.label).toBe("B. 0.45");
    expect(s2).toMatchObject({ responses: 1, correct: 1, pctCorrect: 100, waiting: 3, wrong: null });
  });
  it("reports null percent before anyone answers", () => {
    expect(questionStats(questions, people(2), [])[0].pctCorrect).toBeNull();
  });
  it("counts a student's first answer only and ignores answers from strangers", () => {
    const rows = [ans("p0", "q1", "1", false), ans("p0", "q1", "0", true), ans("zzz", "q1", "0", true)];
    const [s1] = questionStats(questions, people(2), rows);
    expect(s1).toMatchObject({ responses: 1, correct: 0, pctCorrect: 0 });
  });
});

const stat = (index: number, responses: number, correct: number): QuestionStat => ({
  questionId: `q${index}`,
  index,
  prompt: `Q${index}`,
  responses,
  correct,
  pctCorrect: responses ? Math.round((correct / responses) * 100) : null,
  waiting: 0,
  wrong: null,
});

describe("reteachFirst", () => {
  it("picks the question with the lowest share correct", () => {
    expect(reteachFirst([stat(0, 10, 9), stat(1, 10, 3), stat(2, 10, 6)])!.index).toBe(1);
  });
  it("ignores questions with too few answers to judge", () => {
    expect(reteachFirst([stat(0, 10, 8), stat(1, 1, 0)])!.index).toBe(0);
    expect(reteachFirst([stat(0, 10, 8), stat(1, 1, 0)], { minResponses: 1 })!.index).toBe(1);
  });
  it("uses exact ratios, not rounded percentages", () => {
    // 4/9 = 44.4% rounds to 44, 9/20 = 45%: 4/9 is weaker.
    expect(reteachFirst([stat(0, 20, 9), stat(1, 9, 4)])!.index).toBe(1);
  });
  it("breaks ties by more responses, then by the earlier question", () => {
    expect(reteachFirst([stat(0, 4, 2), stat(1, 10, 5)])!.index).toBe(1);
    expect(reteachFirst([stat(0, 10, 5), stat(1, 10, 5)])!.index).toBe(0);
  });
  it("returns null when everything is right or nothing qualifies", () => {
    expect(reteachFirst([stat(0, 5, 5), stat(1, 6, 6)])).toBeNull();
    expect(reteachFirst([stat(0, 2, 0)])).toBeNull();
    expect(reteachFirst([])).toBeNull();
  });
});

describe("minResponsesFor", () => {
  it("is 3 for a class, and the class size for a tiny one", () => {
    expect(minResponsesFor(30)).toBe(3);
    expect(minResponsesFor(2)).toBe(2);
    expect(minResponsesFor(0)).toBe(1);
  });
});

describe("classSummary", () => {
  it("ranks students and weakest questions and averages correctly", () => {
    const rows = [
      ans("p0", "q1", "0", true),
      ans("p1", "q1", "1", false),
      ans("p2", "q1", "1", false),
      ans("p0", "q2", "25", true),
      ans("p1", "q2", "25", true),
      ans("p2", "q2", "10", false),
    ];
    const s = classSummary(questions, people(3), rows);
    expect(s.students).toBe(3);
    expect(s.totalAnswers).toBe(6);
    expect(s.averagePct).toBe(50);
    expect(s.reteach?.questionId).toBe("q1");
    expect(s.weakest.map((w) => w.questionId)).toEqual(["q1", "q2"]);
    expect(s.scores[0]).toMatchObject({ name: "S0", correct: 2, answered: 2 });
  });
  it("handles an empty class", () => {
    const s = classSummary(questions, [], []);
    expect(s.averagePct).toBeNull();
    expect(s.reteach).toBeNull();
  });
});
