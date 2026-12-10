# Chalkback

**Photograph a paper worksheet. Students answer on any phone with a four-letter code. The teacher sees, question by question, what the class did not understand, while the lesson is still happening.**

Built for the AWS "Amplify Your Ideas" hackathon (category: social good, education). Hosted on AWS Amplify Gen 3, with a managed Postgres backend, Gen 3 sign-in and Amazon Bedrock (Amazon Nova Lite).

- Live demo (preview environment): see [Live URL](#live-url)
- Try it without signing up: open `/demo`
- Student page: `/play` (or `/play/ABCD` with the code filled in)

## Who it is for

A teacher in a regional school, for example in Azerbaijan: printed worksheets, one projector, no learning platform, students with old Android phones and weak mobile data. Today the teacher collects thirty sheets and marks them at night; by the time they know which question the class got wrong, the lesson has moved on. Chalkback gives that answer during the lesson, from the worksheet they already have.

Worksheets can be in English, Azerbaijani or Russian. The text is kept in its original language, and short answers are graded forgivingly for plain keyboards (`ağaç` equals `agac`, `0,5` equals `0.5`).

## How a lesson goes

1. The teacher signs in (email and password).
2. **New quiz from paper**: take or upload a photo (or paste text). A server route sends it to Amazon Nova Lite on Bedrock, which returns questions, choices and a *proposed* answer key as JSON. The reply is validated with zod and the model gets one chance to repair an invalid reply.
3. The teacher reviews and edits every question and the answer key (multiple choice and short answer), then saves.
4. **Start session**: the projector shows a four-letter join code, the page address and a QR code.
5. Students open the page, type the code and a first name (no account) and answer one question per screen.
6. The live board polls every 2 seconds: who joined, percent correct per question, the most common wrong answer, and a **Reteach first** card naming the weakest question.
7. **End session** gives a printable class summary.

**Demo mode** (`/demo`) runs the seeded sample worksheet with a simulated class of 22 students, no sign-up and no phone. The simulation is a pure function of elapsed time (seeded PRNG), so it is repeatable and unit-tested. A real phone can join the demo with the code `DEMO` and appears on the same board.

## Architecture

```
 Teacher browser (Next.js, React)                       Student phone
   sign-in, quiz editor, live board                     /play  (one ~8 KB HTML file, ES5, no framework)
        |            \                                        |
        | Data API    \  /api/extract (signed-in only)         | /api/play/join, /api/play/answer
        | + JWT, RLS   \                                       |
        v               v                                      v
 +---------------------------------------------- AWS Amplify Gen 3 ------------------------------------------+
 |  Hosting: Next.js 16 (adapter-nextjs), server routes as functions                                          |
 |   - /api/extract   -> Amazon Bedrock Converse, us.amazon.nova-lite-v1:0 (image + text -> strict JSON)       |
 |   - /api/play/*    -> Data API as service_role (SigV4, no key): validates code, participant, grades answer |
 |  Backend: managed Postgres + Gen 3 sign-in + Data API (/rest, /auth)                                       |
 |   quizzes, sessions: owner-only RLS. participants, answers: teacher read-only RLS, written by server only  |
 +------------------------------------------------------------------------------------------------------------+
```

- **Hosting**: `aws amplifygen3 deploy` builds the Next.js app with `@aws-amplifygen3/adapter-nextjs`. Config is in `amplify.jsonc`.
- **Database and sign-in**: Amplify Gen 3 managed Postgres. The schema is one migration, `migrations/20261210093413_chalkback_schema.sql`, with grants, row level security and policies in the same file.
- **Who can read what**:
  - A teacher reads and writes only their own `quizzes` and `sessions` (`owner_id = auth.uid()`), and reads only their own `participants` and `answers`. The browser has no way to insert or change participants or answers.
  - Students have no account and no database access. They call two server routes that run as `service_role`. The routes check that the session is live, that the participant belongs to it, and grade the answer on the server, so a phone cannot claim to be right. The answer key never reaches a student's phone.
  - `scripts/check-rls.mjs` proves this with two real users and a signed-out visitor (run against the local stack and a preview backend).
- **Bedrock**: `src/lib/server/bedrock.ts` is the only file that talks to Bedrock (Converse API). Access comes from an Amplify `bedrock` integration pinned to the Nova Lite inference profile, so the server code gets credentials through the environment's session policy and **no key is stored anywhere**. The extraction route requires a signed-in teacher and is rate limited per instance.
- **Fallback when Bedrock is unavailable**: `src/lib/extraction.ts` returns the seeded sample worksheet's questions, labelled **Sample extraction** in the UI. Pasted text is split by a local deterministic parser instead (labelled **Split without AI**). The rest of the product does not depend on Bedrock.
- **Student page**: `src/lib/server/student-page.ts` serves a single HTML document with inline CSS and ES5 JavaScript (no framework, no webfont, no image). About 8 KB, about 3.3 KB gzipped. Answers are saved to `localStorage` first and sent from a retrying queue, so a dropped connection loses nothing and a reload resumes.
- **Pure logic with tests** (`src/lib`, `tests/`): extraction validation, scoring, most common wrong answer, reteach first, demo simulation, join codes, text parsing.

## How it was built with the AWS Agent Toolkit

Chalkback was built by an AI coding agent using the **`aws-amplify` skill from the AWS Agent Toolkit** (installed at `~/.claude/skills/aws-amplify`; its metadata file `.aws-skill-metadata` reads `{"version": "v3"}`, copied to [`docs/evidence/aws-amplify-skill-metadata.json`](docs/evidence/aws-amplify-skill-metadata.json)). The skill decided the shape of the project:

- It identified a new project as **Amplify Gen 3** (`amplify.jsonc`, `aws amplifygen3`), not Gen 2.
- `local init --type fullstack` scaffolded the backend; migrations with grants, RLS and `(select auth.uid())` policies follow its migration template; `local run` ran the Docker stack and the dev server; `local db lint` audited RLS.
- Its server-side rules shaped the design: the publishable key is the only secret-free value in browser code, anything that bypasses RLS (`service_role`, SigV4) stays in server routes, sessions are read on the server with `createServerAuth`.
- Its `integration connect bedrock --arn <inference profile>` gave the server routes Bedrock access without credentials, and its notes on the system-defined inference profile (`us.amazon.nova-lite-v1:0`, not the bare model id) were followed.
- Deploys went to the `preview` environment with `aws amplifygen3 deploy`; production is untouched.

## Run it locally

Needs Node 22+, Docker, and the AWS CLI v2 with credentials (Bedrock calls use them; everything else works without).

```bash
npm install
aws amplifygen3 local run        # starts the backend in Docker, applies migrations, starts the dev server
```

Open the URL it prints (normally http://localhost:3000). Useful commands:

```bash
npm test                         # unit tests for the pure logic
npm run typecheck && npm run lint
npm run build                    # production build
aws amplifygen3 local db lint --level error     # RLS audit
CHECK_PASSWORD="$(openssl rand -base64 18)" \
AMPLIFY_BACKEND_URL=http://localhost:3001 AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
  npm run check:rls              # two teachers + a visitor: no data leaks (creates two test users, delete them after)
```

Locally, Bedrock uses the AWS profile on your machine. If your account has no Bedrock access yet, extraction falls back to the labelled sample.

## Deploy

```bash
aws amplifygen3 deploy                                   # preview environment (default)
aws amplifygen3 integration connect bedrock --name chalkback_ai --env preview \
  --arn arn:aws:bedrock:us-east-1:<account>:inference-profile/us.amazon.nova-lite-v1:0
```

`deploy` applies `migrations/`, builds, and prints the `Visit:` URL. Production deploys are a separate, explicit step (`deploy -e production`).

## Live URL

Preview environment: see the URL printed by `aws amplifygen3 deploy` (recorded in `docs/PREVIEW_URL.txt`). Amplify's free plan pauses a backend that nobody has used for 7 days (`aws amplifygen3 backend resume` brings it back, data kept); `/demo` itself works from the browser without the backend.

## Running cost

Estimates for a classroom-scale use; check current AWS pricing before relying on them.

| Part | What it costs |
|---|---|
| Amplify Gen 3 hosting, environments, sign-in, managed Postgres | Free on the Amplify Basic plan, within its monthly limits (the free plan pauses an idle backend after 7 days and caps monthly database compute hours). |
| Amazon Bedrock, Nova Lite, one photo (about 3,000 input tokens, about 1,500 output tokens) | About US$0.0005, so about US$0.50 per 1,000 worksheets. This is the only usage-based cost, and a teacher triggers it once per worksheet. |
| Students | None. A join and eight answers is about 10 small requests, a few KB each. |

A school of 30 teachers making 20 worksheets each a term costs well under US$1 per term in model usage.

## Security notes

- No secrets in the repo. `.secrets/`, `.env*` and `amplify.local.json` are git-ignored. The publishable key in the browser grants only `anon` or the signed-in user's role.
- Every URL of a deployment, `preview` included, is public. The only route that spends money (`/api/extract`) requires a signed-in teacher. Use `access-control` on the environment if you want to gate the whole site.
- Join codes are four consonants (19^4 = 130,321). A class code is only valid while its session is live. Students are limited to 120 per session and first names are sanitised.
- Known limits: per-instance rate limiting only; no CSP header yet (Next.js inline scripts need nonces); answers are first-answer-wins.

## Repository map

```
amplify.jsonc                 Amplify Gen 3 app, deploy and backend (sign-in) config
migrations/                   schema, grants, RLS, policies
src/lib/                      pure logic (scoring, stats, quiz schema, extraction, simulation) + tests in tests/
src/lib/server/               server only: Bedrock, Data API as service_role, student page
src/app/                      pages and routes (landing, login, /teach/*, /demo, /play, /api/*)
src/components/               board, editor, summary, dialogs
scripts/check-rls.mjs         RLS proof with real users
DESIGN.md                     design tokens (colours live in src/app/globals.css)
```

## License

MIT
