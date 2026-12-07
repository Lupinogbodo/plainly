import { useDeferredValue, useMemo, useState } from "react";
import { analyse, simplify } from "./analyse";
import { Marked } from "./Marked";
import { SAMPLES } from "./samples";

const KEY = "plainly:text";

function initialText(): string {
  try {
    return localStorage.getItem(KEY) ?? SAMPLES[0].text;
  } catch {
    return SAMPLES[0].text;
  }
}

const num = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : "–");

export default function App() {
  const [text, setText] = useState(initialText);
  const deferred = useDeferredValue(text);
  const report = useMemo(() => analyse(deferred), [deferred]);

  const update = (value: string) => {
    setText(value);
    try {
      localStorage.setItem(KEY, value);
    } catch {
      /* optional */
    }
  };

  const grade = report.gradeLevel;
  const verdict = !report.sentenceCount
    ? "Paste some text to begin."
    : report.lix < 40
      ? "Most adults will read this easily."
      : report.lix < 50
        ? "Fine for many readers, but there is room to simplify."
        : "Many people will struggle with this. Aim for shorter sentences and simpler words.";

  const worst = [...report.sentences].sort((a, b) => b.units - a.units).filter((s) => s.long).slice(0, 3);

  return (
    <div className="page">
      <header>
        <p className="kicker">For public services, clinics, NGOs, schools and legal aid</p>
        <h1>Plainly</h1>
        <p className="lede">
          Paste a letter, notice or contract clause. Plainly shows which sentences are too long, which words can be
          simpler, and how readable the whole thing is. Nothing leaves your browser.
        </p>
      </header>

      <section className="editor">
        <div className="samples" role="group" aria-label="Sample texts">
          <span>Try a sample:</span>
          {SAMPLES.map((s) => (
            <button key={s.label} type="button" className="chip" onClick={() => update(s.text)}>{s.label}</button>
          ))}
        </div>
        <label htmlFor="text" className="sr-only">Text to check</label>
        <textarea id="text" value={text} onChange={(e) => update(e.target.value)} rows={9} placeholder="Paste your text here…" spellCheck={false} />
        <div className="toolbar">
          <button type="button" onClick={() => update(simplify(text))} disabled={report.jargonCount === 0}>
            Swap {report.jargonCount || ""} complex word{report.jargonCount === 1 ? "" : "s"} for plain ones
          </button>
          <button type="button" className="ghost" onClick={() => update("")} disabled={!text}>Clear</button>
        </div>
      </section>

      {report.sentenceCount > 0 && (
        <>
          <section className="scores" aria-live="polite">
            <div className="score main">
              <span className="label">Readability</span>
              <b>{report.lixBand}</b>
              <small>{verdict}</small>
            </div>
            <div className="score">
              <span className="label">Reading level</span>
              <b>{grade !== null ? `Grade ${Math.max(1, Math.round(grade))}` : "–"}</b>
              <small>{grade !== null ? "US school grade. Public information works best at 6 to 8." : "Shown for English text only."}</small>
            </div>
            <div className="score">
              <span className="label">Sentence length</span>
              <b>{num(report.avgSentenceLength)} words</b>
              <small>on average. Try to stay under 20.</small>
            </div>
            <div className="score">
              <span className="label">Long words</span>
              <b>{num(report.longWordShare, 0)}%</b>
              <small>of words have 7 or more letters.</small>
            </div>
          </section>

          <section className="review">
            <div className="rhead">
              <h2>Your text, marked up</h2>
              <ul className="key">
                <li><mark className="sentence long">Long sentence</mark></li>
                <li><mark className="jargon">Complex word</mark></li>
                <li><mark className="passive">Passive voice</mark></li>
              </ul>
            </div>
            <Marked text={deferred} report={report} />
            <p className="counts">
              {report.longSentences} long sentence{report.longSentences === 1 ? "" : "s"}
              {report.english && <> · {report.jargonCount} complex word{report.jargonCount === 1 ? "" : "s"} · {report.passiveCount} possible passive</>}
              {!report.english && <> · Word and voice checks are English only. Readability and sentence length work in any spaced language.</>}
            </p>
          </section>

          {(worst.length > 0 || report.jargonCount > 0) && (
            <section className="fixes">
              <h2>What to fix first</h2>
              {worst.length > 0 && (
                <ol className="longs">
                  {worst.map((s) => (
                    <li key={s.start}>
                      <p className="q">“{s.text.length > 150 ? `${s.text.slice(0, 150)}…` : s.text}”</p>
                      <p className="m">
                        {s.units} words.{" "}
                        {s.splitHints.length ? `Try splitting ${s.splitHints.join(", or ")}.` : "Look for a place to start a new sentence."}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
              {report.jargonCount > 0 && (
                <ul className="swaps">
                  {Array.from(
                    new Map(report.sentences.flatMap((s) => s.jargon).map((j) => [j.term.toLowerCase(), j.suggestion])).entries(),
                  ).map(([term, plain]) => (
                    <li key={term}><s>{term}</s> <span>→</span> <b>{plain}</b></li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      <footer>
        <p>
          Readability uses the LIX index, which works in most languages, and for English also the Flesch-Kincaid grade.
          The word list and passive-voice check are simple rules and will sometimes be wrong, so use your judgement. For
          legal or medical text, have a qualified person confirm that the plain version still means the same thing.
        </p>
      </footer>
    </div>
  );
}
