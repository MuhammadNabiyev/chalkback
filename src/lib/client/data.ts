"use client";

import { generateJoinCode } from "../code";
import { cleanDraft, parseStoredQuestions } from "../quiz";
import type { AnswerRow, Participant, Question, QuizDraft } from "../types";
import { backend } from "./backend";

export type QuizRow = {
  id: string;
  title: string;
  language: string | null;
  source: "photo" | "text" | "sample" | "manual";
  questions: Question[];
  created_at: string;
  updated_at: string;
};

export type SessionRow = {
  id: string;
  quiz_id: string | null;
  code: string;
  title: string;
  questions: Question[];
  status: "live" | "ended";
  started_at: string;
  ended_at: string | null;
};

export class DataError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

function fail(what: string, error: { message?: string; code?: string }): never {
  throw new DataError(`${what}: ${error.message ?? "unknown error"}`, error.code);
}

function quizRow(r: Record<string, unknown>): QuizRow {
  return { ...(r as unknown as QuizRow), questions: parseStoredQuestions(r.questions) };
}

function sessionRow(r: Record<string, unknown>): SessionRow {
  return { ...(r as unknown as SessionRow), questions: parseStoredQuestions(r.questions) };
}

export async function listQuizzes(): Promise<QuizRow[]> {
  const { data, error } = await backend().from("quizzes").select("*").order("updated_at", { ascending: false }).limit(100);
  if (error) fail("Could not load your quizzes", error);
  return (data ?? []).map(quizRow);
}

export async function getQuiz(id: string): Promise<QuizRow | null> {
  const { data, error } = await backend().from("quizzes").select("*").eq("id", id).maybeSingle();
  if (error) fail("Could not load the quiz", error);
  return data ? quizRow(data) : null;
}

export async function saveQuiz(
  id: string | null,
  draft: QuizDraft,
  source: QuizRow["source"] = "manual",
): Promise<QuizRow> {
  const clean = cleanDraft(draft);
  const values = { title: clean.title, language: clean.language, questions: clean.questions };
  if (id) {
    const { data, error } = await backend()
      .from("quizzes")
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();
    if (error) fail("Could not save the quiz", error);
    return quizRow(data);
  }
  const { data, error } = await backend().from("quizzes").insert({ ...values, source }).select().single();
  if (error) fail("Could not save the quiz", error);
  return quizRow(data);
}

export async function deleteQuiz(id: string): Promise<void> {
  const { error } = await backend().from("quizzes").delete().eq("id", id);
  if (error) fail("Could not delete the quiz", error);
}

/** Start a live session from a saved quiz. Retries with a fresh code if the code is taken by another live session. */
export async function startSession(quiz: Pick<QuizRow, "id" | "title" | "questions">): Promise<SessionRow> {
  let lastError: { message?: string; code?: string } = {};
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const { data, error } = await backend()
      .from("sessions")
      .insert({ quiz_id: quiz.id, code: generateJoinCode(), title: quiz.title, questions: quiz.questions, status: "live" })
      .select()
      .single();
    if (!error) return sessionRow(data);
    lastError = error;
    // A taken code is a unique violation, which the backend reports as WRITE_CONFLICT; anything else will not improve on retry.
    if (error.code !== "WRITE_CONFLICT" && error.code !== "23505") break;
  }
  return fail("Could not start the session", lastError);
}

export async function getSession(id: string): Promise<SessionRow | null> {
  const { data, error } = await backend().from("sessions").select("*").eq("id", id).maybeSingle();
  if (error) fail("Could not load the session", error);
  return data ? sessionRow(data) : null;
}

export async function listSessions(): Promise<SessionRow[]> {
  const { data, error } = await backend().from("sessions").select("*").order("started_at", { ascending: false }).limit(20);
  if (error) fail("Could not load your sessions", error);
  return (data ?? []).map(sessionRow);
}

export async function endSession(id: string): Promise<void> {
  const { error } = await backend()
    .from("sessions")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("id", id);
  if (error) fail("Could not end the session", error);
}

const PAGE = 1000;

/** Everything the board needs: who joined and every answer so far. Pages past the Data API's 1,000-row limit. */
export async function loadClass(sessionId: string): Promise<{ participants: Participant[]; answers: AnswerRow[] }> {
  const db = backend();
  const p = await db.from("participants").select("id, name, joined_at").eq("session_id", sessionId).order("joined_at").limit(PAGE);
  if (p.error) fail("Could not load the class", p.error);

  const answers: AnswerRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("answers")
      .select("participant_id, question_id, response, is_correct")
      .eq("session_id", sessionId)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) fail("Could not load the answers", error);
    answers.push(...(data as AnswerRow[]));
    if ((data?.length ?? 0) < PAGE) break;
  }

  return {
    participants: (p.data ?? []).map((r: { id: string; name: string; joined_at: string }) => ({ id: r.id, name: r.name, joinedAt: r.joined_at })),
    answers,
  };
}
