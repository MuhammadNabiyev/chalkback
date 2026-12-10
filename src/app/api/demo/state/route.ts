import { demoState } from "@/lib/server/play";

/** Public on purpose: the demo session holds only what judges typed into the demo. */
export async function GET() {
  try {
    return Response.json(await demoState(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("demo state failed", (e as Error).message);
    return Response.json({ error: "backend" }, { status: 502 });
  }
}
