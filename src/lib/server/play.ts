import "server-only";

import { DEMO_CODE, normalizeJoinCode } from "../code";
import { parseStoredQuestions, toPublicQuestion } from "../quiz";
import { isCorrect } from "../scoring";
import { SAMPLE_EN } from "../samples";
import type { PublicQuestion } from "../types";
import { adminClient } from "./backend";

/**
 * Everything a student's phone can do, as plain functions returning a status
 * and a JSON body. Students have no account, so these run as service_role and
 * check everything themselves: the session must be live, the participant must
 * belong to it, and the answer is graded here so a phone cannot claim to be right.
 */

export type Reply<T> = { status: number; body: T };

const MAX_CLASS = 120;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(status: number, error: string): Reply<{ error: string }> {
  return { status, body: { error } };
}

/** First names only: trimmed, collapsed, no control characters, at most 24 characters. */
export function cleanName(input: unknown): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 24);
}

type JoinBody = {
  pid: string;
  name: string;
  title: string;
  questions: PublicQuestion[];
  /** question id -> the response already stored, so a reload resumes where the student was. */
  answered: Record<string, string>;
};

export async function joinSession(input: { code?: unknown; name?: unknown; pid?: unknown }): Promise<Reply<JoinBody | { error: string }>> {
  const code = typeof input.code === "string" ? normalizeJoinCode(input.code) : null;
  if (!code) return fail(400, "code");

  const db = adminClient();
  if (code === DEMO_CODE) await ensureDemoSession();

  const { data: session, error: sessionError } = await db
    .from("sessions")
    .select("id, owner_id, title, questions, status")
    .eq("code", code)
    .eq("status", "live")
    .maybeSingle();
  if (sessionError) return fail(502, "backend");
  if (!session) return fail(404, "no_session");

  const questions = parseStoredQuestions(session.questions);
  const publicQuestions = questions.map(toPublicQuestion);

  // Resume: the phone remembered its participant id.
  if (typeof input.pid === "string" && UUID_RE.test(input.pid)) {
    const { data: existing } = await db
      .from("participants")
      .select("id, name")
      .eq("id", input.pid)
      .eq("session_id", session.id)
      .maybeSingle();
    if (existing) {
      const { data: rows } = await db.from("answers").select("question_id, response").eq("participant_id", existing.id);
      const answered: Record<string, string> = {};
      for (const r of rows ?? []) answered[r.question_id] = r.response;
      return { status: 200, body: { pid: existing.id, name: existing.name, title: session.title, questions: publicQuestions, answered } };
    }
  }

  const base = cleanName(input.name);
  if (!base) return fail(400, "name");

  const { data: names, error: namesError } = await db.from("participants").select("name").eq("session_id", session.id).limit(MAX_CLASS + 1);
  if (namesError) return fail(502, "backend");
  if ((names?.length ?? 0) >= MAX_CLASS) return fail(429, "full");

  const taken = new Set((names ?? []).map((n) => n.name.toLowerCase()));
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n += 1) name = `${base.slice(0, 20)} ${n}`;

  if (code === DEMO_CODE) {
    // Judges come and go: forget demo students after three hours.
    const cutoff = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
    await db.from("participants").delete().eq("session_id", session.id).lt("joined_at", cutoff);
  }

  const { data: created, error: insertError } = await db
    .from("participants")
    .insert({ session_id: session.id, owner_id: session.owner_id, name })
    .select("id")
    .single();
  if (insertError || !created) return fail(502, "backend");

  return { status: 200, body: { pid: created.id, name, title: session.title, questions: publicQuestions, answered: {} } };
}

type AnswerBody = { ok: true; answered: number; total: number; score?: { correct: number; total: number } };

export async function submitAnswer(input: { pid?: unknown; qid?: unknown; response?: unknown }): Promise<Reply<AnswerBody | { error: string }>> {
  if (typeof input.pid !== "string" || !UUID_RE.test(input.pid)) return fail(400, "pid");
  if (typeof input.qid !== "string" || input.qid.length === 0 || input.qid.length > 40) return fail(400, "qid");
  if (typeof input.response !== "string") return fail(400, "response");
  const response = input.response.trim().slice(0, 500);

  const db = adminClient();
  const { data: participant, error } = await db
    .from("participants")
    .select("id, session_id, owner_id, sessions(status, questions)")
    .eq("id", input.pid)
    .maybeSingle();
  if (error) return fail(502, "backend");
  if (!participant) return fail(404, "unknown_participant");

  const session = Array.isArray(participant.sessions) ? participant.sessions[0] : participant.sessions;
  if (!session) return fail(404, "unknown_participant");
  if (session.status !== "live") return fail(410, "ended");

  const questions = parseStoredQuestions(session.questions);
  const question = questions.find((q) => q.id === input.qid);
  if (!question) return fail(400, "qid");
  if (question.type === "choice") {
    const i = Number(response);
    if (!/^\d{1,2}$/.test(response) || i >= question.choices.length) return fail(400, "response");
  } else if (response === "") {
    return fail(400, "response");
  }

  const { error: writeError } = await db.from("answers").upsert(
    {
      session_id: participant.session_id,
      participant_id: participant.id,
      owner_id: participant.owner_id,
      question_id: question.id,
      response,
      is_correct: isCorrect(question, response),
    },
    { onConflict: "participant_id,question_id", ignoreDuplicates: true },
  );
  if (writeError) return fail(502, "backend");

  const { data: mine } = await db.from("answers").select("is_correct").eq("participant_id", participant.id);
  const answered = mine?.length ?? 0;
  const total = questions.length;
  const body: AnswerBody = { ok: true, answered, total };
  if (answered >= total) body.score = { correct: (mine ?? []).filter((r) => r.is_correct).length, total };
  return { status: 200, body };
}

// ------------------------------------------------------------------ demo

/** Make sure the always-live demo session exists and holds the current sample worksheet. */
export async function ensureDemoSession(): Promise<string> {
  const db = adminClient();
  const find = () => db.from("sessions").select("id, questions").eq("code", DEMO_CODE).eq("status", "live").maybeSingle();

  let { data } = await find();
  if (!data) {
    const { error } = await db.from("sessions").insert({
      owner_id: "demo",
      code: DEMO_CODE,
      title: SAMPLE_EN.title,
      questions: SAMPLE_EN.questions,
      status: "live",
    });
    // A concurrent request may have created it first; either way it exists now.
    if (error && error.code !== "WRITE_CONFLICT" && error.code !== "23505") throw new Error(`demo session: ${error.message}`);
    ({ data } = await find());
  }
  if (!data) throw new Error("demo session could not be created");
  if (JSON.stringify(data.questions) !== JSON.stringify(SAMPLE_EN.questions)) {
    await db.from("sessions").update({ questions: SAMPLE_EN.questions, title: SAMPLE_EN.title }).eq("id", data.id);
  }
  return data.id;
}

/** Real students who joined the demo from a phone, to merge with the simulated class. */
export async function demoState() {
  const id = await ensureDemoSession();
  const db = adminClient();
  const [participants, answers] = await Promise.all([
    db.from("participants").select("id, name, joined_at").eq("session_id", id).order("joined_at").limit(60),
    db.from("answers").select("participant_id, question_id, response, is_correct").eq("session_id", id).order("id").limit(1000),
  ]);
  return {
    participants: (participants.data ?? []).map((p) => ({ id: p.id, name: p.name, joinedAt: p.joined_at })),
    answers: answers.data ?? [],
  };
}
