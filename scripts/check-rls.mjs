// Checks the backend half of Chalkback with the SDK, as real users:
//   teacher A owns a quiz, a session and class data; teacher B and a signed-out visitor see none of it;
//   nobody (A included) can write participants or answers through the Data API.
//
// It signs up two throwaway teachers on every run, so run it only against the local stack or a
// `preview` backend, never production. It deletes its rows and prints the two users to delete:
//   aws amplifygen3 local backend user delete --email <email> --yes
//
//   AMPLIFY_BACKEND_URL=http://localhost:3001 AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
//   CHECK_PASSWORD="$(openssl rand -base64 18)" node scripts/check-rls.mjs
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";

const password = process.env.CHECK_PASSWORD;
if (!password) throw new Error("Set CHECK_PASSWORD to a throwaway password.");

async function teacher(tag) {
  const backend = createClientFromEnv(); // in Node each client is its own session
  const email = `check-${tag}-${Date.now()}@example.com`;
  console.log("test user:", email);
  for (const r of [await backend.auth.signUp.email({ email, password, name: tag }), await backend.auth.signIn.email({ email, password })]) {
    if (r.error) throw new Error(`${tag}: ${r.error.message}`);
  }
  return backend;
}

const results = [];
const check = (name, ok) => {
  results.push(ok);
  console.log(ok ? "ok  " : "FAIL", name);
};

const a = await teacher("a");
const b = await teacher("b");
const anon = createClientFromEnv();

const questions = [{ id: "q1", type: "short", prompt: "2 + 2?", accepted: ["4"] }];
const quiz = await a.from("quizzes").insert({ title: "check", questions }).select().single();
if (quiz.error) throw new Error(`insert quiz: ${quiz.error.message}`);
const session = await a.from("sessions").insert({ quiz_id: quiz.data.id, code: "ZZXW", title: "check", questions }).select().single();
if (session.error) throw new Error(`insert session: ${session.error.message}`);

try {
  check("A reads own quiz", (await a.from("quizzes").select("id")).data?.length === 1);
  check("B sees no quiz of A", (await b.from("quizzes").select("id")).data?.length === 0);
  check("anon sees no quiz", ((await anon.from("quizzes").select("id")).data ?? []).length === 0);
  check("A reads own session", (await a.from("sessions").select("id").eq("id", session.data.id)).data?.length === 1);
  check("B sees no session of A", (await b.from("sessions").select("id")).data?.length === 0);
  check("anon sees no session", ((await anon.from("sessions").select("id")).data ?? []).length === 0);

  const forged = await a.from("participants").insert({ session_id: session.data.id, owner_id: "x", name: "Forged" });
  check("A cannot forge a participant", Boolean(forged.error));
  const forgedAnswer = await a.from("answers").insert({ session_id: session.data.id, participant_id: session.data.id, owner_id: "x", question_id: "q1", response: "4", is_correct: true });
  check("A cannot forge an answer", Boolean(forgedAnswer.error));
  check("anon cannot write participants", Boolean((await anon.from("participants").insert({ session_id: session.data.id, owner_id: "x", name: "Anon" })).error));

  const steal = await b.from("sessions").update({ status: "ended" }).eq("id", session.data.id).select();
  check("B cannot end A's session", (steal.data ?? []).length === 0);
  const takeover = await b.from("quizzes").delete().eq("id", quiz.data.id).select();
  check("B cannot delete A's quiz", (takeover.data ?? []).length === 0);
  check("A's quiz survived", (await a.from("quizzes").select("id")).data?.length === 1);
} finally {
  await a.from("sessions").delete().eq("id", session.data.id);
  await a.from("quizzes").delete().eq("id", quiz.data.id);
}

console.log(results.every(Boolean) ? "ALL OK" : "SOME CHECKS FAILED");
process.exitCode = results.every(Boolean) ? 0 : 1;
