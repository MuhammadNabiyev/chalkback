import Link from "next/link";
import { SiteHeader, btn } from "@/components/ui";

export default function Home() {
  return (
    <>
      <SiteHeader>
        <Link href="/demo" className={btn("ghost")}>
          Demo class
        </Link>
        <Link href="/login" className={btn("outline")}>
          Teacher sign in
        </Link>
      </SiteHeader>

      <main>
        <section className="mx-auto grid w-full max-w-6xl gap-x-14 gap-y-12 px-5 pb-20 pt-8 sm:px-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:pt-14">
          <div>
            <h1 className="text-balance font-display text-[clamp(2.5rem,5vw,4.25rem)] font-black leading-[0.98] tracking-[-0.03em]">
              Know what the class <span className="swipe">missed</span> before the bell.
            </h1>
            <p className="mt-7 max-w-[34rem] text-[clamp(1.125rem,1.5vw,1.375rem)] leading-snug text-ink-2">
              Photograph the paper worksheet you already have. Students answer on any phone with a four-letter code. You see, question by question, what to reteach first.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/demo" className={btn("red", "lg")}>
                Try the demo class
              </Link>
              <Link href="/login" className={btn("outline", "lg")}>
                Teacher sign in
              </Link>
            </div>
            <p className="mt-4 text-[0.9375rem] text-ink-2">No sign-up for the demo. Students never need an account.</p>
          </div>

          <figure className="self-center" aria-label="A sample of what the teacher sees on the projector">
            <p className="inline-block rounded-xl bg-hi px-[0.2em] font-extrabold uppercase leading-[1.05] tracking-[0.12em] text-[clamp(3.25rem,7vw,6rem)]">KDRT</p>
            <div className="mt-5 rounded-2xl bg-red px-6 py-7 text-white">
              <p className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-[1.05] tracking-tight">Reteach question 4 first.</p>
              <p className="mt-3 text-[1.25rem] font-semibold leading-snug">Which of these numbers is the largest?</p>
              <p className="mt-3 text-[1.0625rem]">
                <strong className="tnum">27%</strong> got it right. Most common wrong answer: <strong>B. 0.45</strong>
              </p>
            </div>
            <figcaption className="mt-3 text-[0.9375rem] text-ink-2">The card a teacher reads, minutes into a lesson.</figcaption>
          </figure>
        </section>

        <section className="border-y border-line bg-paper-2/60">
          <div className="mx-auto grid w-full max-w-6xl gap-x-14 gap-y-10 px-5 py-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <h2 className="max-w-[16ch] text-balance font-display text-[clamp(2rem,3.6vw,3.25rem)] font-bold leading-[1.05] tracking-tight">
              Built for the room most software forgets.
            </h2>
            <ul className="divide-y divide-line border-y border-line">
              <li className="py-6">
                <p className="text-[1.375rem] font-bold tracking-tight">One projector, thirty old phones.</p>
                <p className="mt-1 max-w-[52ch] text-ink-2">
                  The student page is one small HTML file with no framework and no webfont, written for old Android Chrome and a weak mobile connection. Answers are saved on the phone first and sent when the signal allows.
                </p>
              </li>
              <li className="py-6">
                <p className="text-[1.375rem] font-bold tracking-tight">The worksheet you already printed.</p>
                <p className="mt-1 max-w-[52ch] text-ink-2">
                  Take a photo and Amazon Nova reads the questions and proposes an answer key. English, Azerbaijani and Russian stay in the language they were written in, and you check every line before students see it.
                </p>
              </li>
              <li className="py-6">
                <p className="text-[1.375rem] font-bold tracking-tight">The answer while it still matters.</p>
                <p className="mt-1 max-w-[52ch] text-ink-2">
                  Percent correct per question, the most common wrong answer, and one card naming the weakest question. Not thirty sheets to mark tonight.
                </p>
              </li>
            </ul>
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-5 py-10 text-[0.9375rem] text-ink-2 sm:px-8">
        <p>Chalkback is built on AWS Amplify Gen 3 with Amazon Bedrock, for the Amplify Your Ideas hackathon.</p>
      </footer>
    </>
  );
}
