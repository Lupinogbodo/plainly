import type { ReactNode } from "react";
import type { Report, SentenceInfo } from "./analyse";

interface Mark {
  start: number;
  end: number;
  kind: "jargon" | "passive";
  title: string;
}

function marksFor(s: SentenceInfo): Mark[] {
  const all: Mark[] = [
    ...s.jargon.map((j) => ({ start: j.start, end: j.end, kind: "jargon" as const, title: `Try “${j.suggestion}”` })),
    ...s.passive.map((p) => ({ start: p.start, end: p.end, kind: "passive" as const, title: "Passive voice: who is doing this?" })),
  ].sort((a, b) => a.start - b.start || (a.kind === "jargon" ? -1 : 1));

  // Drop marks that overlap an earlier one so the markup stays readable.
  const out: Mark[] = [];
  let edge = 0;
  for (const m of all) {
    if (m.start < edge) continue;
    out.push(m);
    edge = m.end;
  }
  return out;
}

function renderSentence(s: SentenceInfo, key: number): ReactNode {
  const marks = marksFor(s);
  const parts: ReactNode[] = [];
  let pos = 0;
  marks.forEach((m, i) => {
    if (m.start > pos) parts.push(s.text.slice(pos, m.start));
    parts.push(
      <mark key={i} className={m.kind} title={m.title}>
        {s.text.slice(m.start, m.end)}
      </mark>,
    );
    pos = m.end;
  });
  if (pos < s.text.length) parts.push(s.text.slice(pos));

  return (
    <span key={key} className={s.long ? "sentence long" : "sentence"} title={s.long ? `${s.units} words. Try splitting this sentence.` : undefined}>
      {parts}
    </span>
  );
}

export function Marked({ text, report }: { text: string; report: Report }) {
  const nodes: ReactNode[] = [];
  let pos = 0;
  report.sentences.forEach((s, i) => {
    if (s.start > pos) nodes.push(text.slice(pos, s.start));
    nodes.push(renderSentence(s, i));
    pos = s.end;
  });
  if (pos < text.length) nodes.push(text.slice(pos));
  return <div className="marked">{nodes}</div>;
}
