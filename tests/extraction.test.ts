import { describe, expect, it, vi } from "vitest";
import { runExtraction, type ModelCaller } from "@/lib/extraction";
import { SAMPLE_EN } from "@/lib/samples";

const image = { bytes: new Uint8Array([1, 2, 3]), format: "jpeg" as const };
const reply = JSON.stringify({ title: "T", language: "en", questions: [{ type: "short", prompt: "2+2?", answer: "4" }] });

describe("runExtraction", () => {
  it("returns the model's questions, validated", async () => {
    const call: ModelCaller = vi.fn().mockResolvedValue(reply);
    const r = await runExtraction({ image }, call);
    expect(r.mode).toBe("bedrock");
    expect(r.quiz.questions).toHaveLength(1);
    expect(r.note).toBeUndefined();
  });

  it("sends the photo and the schema instruction to the model", async () => {
    const call = vi.fn<ModelCaller>().mockResolvedValue(reply);
    await runExtraction({ image, text: "typed bit" }, call);
    const req = call.mock.calls[0][0];
    expect(req.image).toBe(image);
    expect(req.worksheetText).toBe("typed bit");
    expect(req.instruction).toContain('"type": "choice"');
    expect(req.history).toEqual([]);
  });

  it("repairs one invalid reply by showing the model what was wrong", async () => {
    const call = vi.fn<ModelCaller>().mockResolvedValueOnce("Sorry, here are the questions: none").mockResolvedValueOnce(reply);
    const r = await runExtraction({ image }, call);
    expect(r.mode).toBe("bedrock");
    expect(call).toHaveBeenCalledTimes(2);
    const second = call.mock.calls[1][0];
    expect(second.history.map((t) => t.role)).toEqual(["assistant", "user"]);
    expect(second.history[1].text).toContain("could not be used");
  });

  it("falls back to the labelled sample worksheet when the model is unavailable (photo)", async () => {
    const denied = Object.assign(new Error("account is being verified"), { name: "AccessDeniedException" });
    const seen: unknown[] = [];
    const r = await runExtraction({ image }, async () => Promise.reject(denied), (e) => seen.push(e));
    expect(r.mode).toBe("sample");
    expect(r.quiz.title).toBe(SAMPLE_EN.title);
    expect(r.quiz.questions).toHaveLength(SAMPLE_EN.questions.length);
    expect(r.note).toMatch(/sample worksheet/);
    expect(seen).toEqual([denied]);
  });

  it("does not return the shared sample object itself (edits must not leak)", async () => {
    const r = await runExtraction({ image }, async () => Promise.reject(new Error("down")));
    r.quiz.questions[0].prompt = "edited";
    expect(SAMPLE_EN.questions[0].prompt).not.toBe("edited");
  });

  it("parses pasted text locally when the model is unavailable", async () => {
    const text = "1. What is 2+2?\nA) 3\nB) 4\nAnswer: B";
    const r = await runExtraction({ text }, async () => Promise.reject(new Error("down")));
    expect(r.mode).toBe("local");
    expect(r.quiz.questions[0]).toMatchObject({ type: "choice", correct: 1 });
    expect(r.note).toMatch(/without AI/);
  });

  it("falls back after two unreadable replies and says why", async () => {
    const call = vi.fn<ModelCaller>().mockResolvedValue("not json at all");
    const r = await runExtraction({ image }, call);
    expect(r.mode).toBe("sample");
    expect(call).toHaveBeenCalledTimes(2);
    expect(r.note).toMatch(/could not be read/);
  });

  it("refuses an empty request", async () => {
    await expect(runExtraction({ text: "   " }, async () => reply)).rejects.toThrow(/Nothing to extract/);
  });
});
