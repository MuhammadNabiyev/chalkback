"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tabs } from "radix-ui";
import { useEffect, useState } from "react";
import { backend } from "@/lib/client/backend";
import { SiteHeader, btn, fieldClass, Label } from "@/components/ui";

type Mode = "signin" | "signup";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD:
    "That email and password do not match. Check both and try again.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "That email already has an account. Switch to Sign in.",
  PASSWORD_TOO_SHORT: "Use a password of at least 8 characters.",
  over_request_rate_limit: "Too many attempts. Wait a minute and try again.",
};

function safeNext(): string {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/teach";
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in: go straight to the teacher page.
  useEffect(() => {
    backend()
      .auth.getSession()
      .then(({ data }) => {
        if (data?.session?.user) router.replace(safeNext());
      })
      .catch(() => {});
  }, [router]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    setBusy(true);
    setError(null);
    try {
      const auth = backend().auth;
      const result =
        mode === "signup"
          ? await auth.signUp.email({
              email,
              password,
              name: name || email.split("@")[0],
            })
          : await auth.signIn.email({ email, password });
      if (result.error) {
        const code =
          (result.error as { code?: string; status?: number }).code ?? "";
        const status = (result.error as { status?: number }).status;
        setError(
          MESSAGES[code] ??
            (status === 0
              ? "Cannot reach the server. Check the connection and try again."
              : "Something went wrong. Try again in a moment."),
        );
        return;
      }
      router.replace(safeNext());
    } catch {
      setError("Cannot reach the server. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteHeader>
        <Link href="/demo" className={btn("ghost")}>
          Try the demo class
        </Link>
      </SiteHeader>
      <main
        id="main"
        className="mx-auto grid w-full max-w-[78rem] gap-x-16 gap-y-10 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-[minmax(0,26rem)_1fr]"
      >
        <div>
          <h1 className="font-display text-[3rem] sm:text-[4rem] font-bold leading-[1.05] tracking-tight">
            {mode === "signin" ? "Welcome back." : "Make a teacher account."}
          </h1>
          <p className="mt-3 text-ink-2">
            Teachers sign in. Students never need an account: they type a
            four-letter code and their first name.
          </p>

          <Tabs.Root
            value={mode}
            onValueChange={(v) => {
              setMode(v as Mode);
              setError(null);
            }}
            className="mt-8"
          >
            <Tabs.List
              aria-label="Sign in or create an account"
              className="cb-tabs"
            >
              <Tabs.Trigger value="signin" className="cb-tab">
                Sign in
              </Tabs.Trigger>
              <Tabs.Trigger value="signup" className="cb-tab">
                Create account
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value={mode} asChild>
              <form
                onSubmit={submit}
                className="mt-6 space-y-5"
                noValidate={false}
              >
                {mode === "signup" ? (
                  <div>
                    <Label htmlFor="name">Your name</Label>
                    <input
                      id="name"
                      name="name"
                      autoComplete="name"
                      className={fieldClass}
                      maxLength={80}
                    />
                  </div>
                ) : null}
                <div>
                  <Label htmlFor="email">Email</Label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <Label htmlFor="password">Password</Label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    className={fieldClass}
                  />
                  {mode === "signup" ? (
                    <p className="mt-1.5 text-[0.9375rem] text-ink-2">
                      At least 8 characters.
                    </p>
                  ) : null}
                </div>
                {error ? (
                  <p
                    role="alert"
                    className="rounded-lg bg-red-tint px-3.5 py-2.5 font-semibold text-red-deep"
                  >
                    {error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={busy}
                  className={btn("red", "lg", "w-full")}
                >
                  {busy
                    ? "One moment..."
                    : mode === "signin"
                      ? "Sign in"
                      : "Create account"}
                </button>
              </form>
            </Tabs.Content>
          </Tabs.Root>
        </div>

        <aside className="hidden self-center lg:block">
          <p className="max-w-[18ch] font-display text-[clamp(2rem,3.4vw,3rem)] font-bold leading-[1.1] tracking-tight text-ink">
            Thirty sheets to mark tonight, or one board to read right now.
          </p>
        </aside>
      </main>
    </>
  );
}
