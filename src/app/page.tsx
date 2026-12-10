import Link from "next/link";
import { SiteHeader } from "@/components/ui";
export default function Home() {
  return (
    <>
      <SiteHeader>
        <Link href="/teach/new">New quiz</Link>
        <Link href="/demo">Sample class</Link>
        <Link href="/login">Sign in</Link>
      </SiteHeader>
      <main id="main" className="wrap">
        <section className="hero">
          <div>
            <h1>
              Your worksheet.
              <br />A live class quiz.
            </h1>
            <p>
              Photograph the paper you already teach from. See which questions
              need another explanation, while everyone is still in the room.
            </p>
            <div className="actions">
              <Link className="btn" href="/teach/new">
                New quiz from paper
              </Link>
              <Link className="btn secondary" href="/demo">
                Try a sample class
              </Link>
            </div>
            <p className="small muted">
              The sample needs no account. Students always join for free,
              without signing in.
            </p>
          </div>
          <div className="preview" aria-label="Sample live class results">
            <div className="preview-top">
              <span>Grade 7 · Mathematics</span>
              <span>24 students</span>
            </div>
            <h2>Start here, together.</h2>
            <div className="focus-answer">Q3 · Only 38% correct</div>
            <p>3x + 6 = 18</p>
            <div className="preview-rule">
              <strong>10 students answered x = 6</strong>
              <p>Try subtracting 6 from both sides before dividing.</p>
            </div>
            <div className="bars" aria-hidden="true">
              <div className="" style={{ height: "83%" }}>
                <span>Q1</span>
              </div>
              <div className="" style={{ height: "67%" }}>
                <span>Q2</span>
              </div>
              <div className="weak" style={{ height: "38%" }}>
                <span>Q3</span>
              </div>
              <div className="" style={{ height: "75%" }}>
                <span>Q4</span>
              </div>
              <div className="" style={{ height: "58%" }}>
                <span>Q5</span>
              </div>
              <div className="" style={{ height: "88%" }}>
                <span>Q6</span>
              </div>
            </div>
            <p className="preview-label small">
              Sample results · Correct answers by question
            </p>
          </div>
        </section>
        <section className="workflow" aria-label="How Chalkback works">
          <div>
            <h2>Bring the paper.</h2>
            <p>
              Take a clear photo or paste your worksheet text. English,
              Azerbaijani and Russian stay in their original language.
            </p>
          </div>
          <div>
            <h2>Check the questions.</h2>
            <p>
              Edit the extracted wording and confirm the answer key. You decide
              what goes in front of your class.
            </p>
          </div>
          <div>
            <h2>Teach the next step.</h2>
            <p>
              Students enter four letters on their phones. You see the common
              wrong answers and what to reteach first.
            </p>
          </div>
        </section>
        <section className="home-bottom">
          <div>
            <h2>One projector. The phones they have.</h2>
            <p>
              No student accounts. No app to install. A printable summary when
              the lesson ends.
            </p>
          </div>
          <Link href="/play" className="btn">
            Open the student view
          </Link>
        </section>
        <footer className="page-footer">
          <span>Chalkback · Made for the lesson you’re teaching.</span>
          <span>Sample class results shown</span>
        </footer>
      </main>
    </>
  );
}
