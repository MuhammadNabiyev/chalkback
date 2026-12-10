"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** The page's origin, "" while rendering on the server. Used to build the join link and QR code. */
export function useOrigin(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );
}
