import { submitAnswer } from "@/lib/server/play";

export async function POST(request: Request) {
  let input: Record<string, unknown> = {};
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "json" }, { status: 400 });
  }
  const reply = await submitAnswer(input).catch((e) => {
    console.error("answer failed", (e as Error).message);
    return { status: 502, body: { error: "backend" } };
  });
  return Response.json(reply.body, { status: reply.status, headers: { "Cache-Control": "no-store" } });
}
