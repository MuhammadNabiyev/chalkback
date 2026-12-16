"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Optional public origin for the join link and QR code, e.g. "https://chalkback.amplify.app".
 * Set it when the board runs on a different host than the one students should open
 * (a local stack, a LAN address, a proxy). Unset: the page's own origin is used.
 */
const PUBLIC_ORIGIN = (process.env.NEXT_PUBLIC_PUBLIC_ORIGIN ?? "").replace(/\/+$/, "");

/** The origin students should open, "" while rendering on the server. Used to build the join link and QR code. */
export function useOrigin(): string {
  return useSyncExternalStore(
    subscribe,
    () => PUBLIC_ORIGIN || window.location.origin,
    () => "",
  );
}
