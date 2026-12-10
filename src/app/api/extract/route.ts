import { runExtraction, type ImageInput } from "@/lib/extraction";
import { currentTeacher } from "@/lib/server/backend";
import { callBedrock } from "@/lib/server/bedrock";

const MAX_IMAGE_BYTES = 4_500_000;
const FORMATS: Record<string, ImageInput["format"]> = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

// Best effort per server instance: a signed-in teacher can run a handful of extractions a minute.
const recent = new Map<string, number[]>();
function allowed(userId: string): boolean {
  const now = Date.now();
  const hits = (recent.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= 8) {
    recent.set(userId, hits);
    return false;
  }
  hits.push(now);
  recent.set(userId, hits);
  return true;
}

export async function POST(request: Request) {
  const teacher = await currentTeacher();
  if (!teacher) return Response.json({ error: "signin" }, { status: 401 });
  if (!allowed(teacher.id)) return Response.json({ error: "slow_down" }, { status: 429 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "form" }, { status: 400 });
  }

  const file = form.get("image");
  const text = form.get("text");
  let image: ImageInput | undefined;
  if (file instanceof File && file.size > 0) {
    const format = FORMATS[file.type];
    if (!format) return Response.json({ error: "format" }, { status: 415 });
    if (file.size > MAX_IMAGE_BYTES) return Response.json({ error: "too_big" }, { status: 413 });
    image = { bytes: new Uint8Array(await file.arrayBuffer()), format };
  }
  const pasted = typeof text === "string" ? text : undefined;
  if (!image && !pasted?.trim()) return Response.json({ error: "empty" }, { status: 400 });

  const extraction = await runExtraction({ image, text: pasted }, callBedrock, (error) => {
    const e = error as { name?: string; message?: string };
    console.error("bedrock unavailable:", e.name ?? "Error", (e.message ?? "").slice(0, 200));
  });
  return Response.json({ extraction }, { headers: { "Cache-Control": "no-store" } });
}
