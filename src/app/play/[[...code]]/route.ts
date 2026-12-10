import { studentHtml } from "@/lib/server/student-page";

/**
 * /play and /play/ABCD: the same tiny HTML document for every class code (the
 * script reads the code from the URL), so a CDN can cache it for everyone.
 */
export async function GET() {
  return new Response(studentHtml(), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=86400",
    },
  });
}
