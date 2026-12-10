"use client";

import { useEffect, useRef, useState } from "react";
import { loadClass } from "@/lib/client/data";
import type { AnswerRow, Participant } from "@/lib/types";

export type ClassState = { participants: Participant[]; answers: AnswerRow[] };

/**
 * Poll the class every 2 s while the tab is visible and the session is live.
 * Paused in a background tab (no wasted requests on the teacher's phone) and
 * refreshed the moment the tab comes back. One final load runs when it ends.
 */
export function useClassPoll(sessionId: string, live: boolean) {
  const [state, setState] = useState<ClassState>({ participants: [], answers: [] });
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const failures = useRef(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function tick() {
      try {
        const next = await loadClass(sessionId);
        if (!alive) return;
        failures.current = 0;
        setError(null);
        setLoaded(true);
        setState((prev) =>
          prev.participants.length === next.participants.length && prev.answers.length === next.answers.length ? prev : next,
        );
      } catch (e) {
        if (!alive) return;
        failures.current += 1;
        if (failures.current >= 2) setError((e as Error).message);
      }
      if (alive && live && !document.hidden) timer = setTimeout(tick, 2000);
    }

    function onVisible() {
      if (!document.hidden && live) {
        clearTimeout(timer);
        void tick();
      }
    }

    void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sessionId, live]);

  return { ...state, error, loaded };
}
