import "server-only";

import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { cookies } from "next/headers";

function backendUrl(): string {
  const url = process.env.AMPLIFY_BACKEND_URL;
  if (!url) throw new Error("AMPLIFY_BACKEND_URL is not set. Run the app with `aws amplifygen3 local run` or deploy it.");
  return url;
}

let admin: ReturnType<typeof createClient> | undefined;

/**
 * A `service_role` client (SigV4-signed, bypasses RLS). Server code only.
 * Students have no accounts, so every student read and write goes through it,
 * after the route has validated the join code and the participant.
 */
export function adminClient() {
  if (!admin) {
    admin = createClient(backendUrl(), { awsCredentialsProvider: fromNodeProviderChain() });
  }
  return admin;
}

export type Teacher = { id: string; email: string | null };

/** The signed-in teacher for this request, or null. Reads the session the browser client keeps in a cookie. */
export async function currentTeacher(): Promise<Teacher | null> {
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!key) return null;
  const auth = createServerAuth({
    baseUrl: `${backendUrl()}/auth`,
    publishableKey: key,
    cookies: await cookies(),
  });
  const { data } = await auth.getUser();
  const user = data?.user;
  if (!user) return null;
  return { id: user.id, email: user.email ?? null };
}
