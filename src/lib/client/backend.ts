"use client";

import { createClient } from "@aws-amplifygen3/backend-client-js";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

let client: ReturnType<typeof createClient> | undefined;

/**
 * The one browser client: sign-in and the Data API. After sign-in it sends the
 * teacher's JWT, so row level security scopes every query to their own rows.
 * `sessionStore: "cookie"` keeps the session where the app's server routes can
 * read it too (the extraction route checks it before calling Bedrock).
 */
export function backend() {
  if (!client) {
    const url = process.env.AMPLIFY_BACKEND_URL;
    const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("The backend URL and key are missing from this build.");
    client = createClient(url, key, { auth: { sessionStore: "cookie" } });
  }
  return client;
}

export type TeacherState =
  | { status: "loading"; user: null }
  | { status: "out"; user: null }
  | { status: "in"; user: { id: string; email?: string | null; name?: string | null } };

/** The signed-in teacher; sends a signed-out visitor to /login and brings them back afterwards. */
export function useRequireTeacher(): TeacherState {
  const router = useRouter();
  const [state, setState] = useState<TeacherState>({ status: "loading", user: null });

  useEffect(() => {
    let alive = true;
    backend()
      .auth.getSession()
      .then(({ data }) => {
        if (!alive) return;
        const user = data?.session?.user;
        if (user) {
          setState({ status: "in", user });
        } else {
          setState({ status: "out", user: null });
          const next = encodeURIComponent(window.location.pathname + window.location.search);
          router.replace(`/login?next=${next}`);
        }
      })
      .catch(() => {
        if (alive) setState({ status: "out", user: null });
      });
    return () => {
      alive = false;
    };
  }, [router]);

  return state;
}
