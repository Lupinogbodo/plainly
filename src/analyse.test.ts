import { describe, expect, it } from "vitest";
import { analyse, countSyllables, isEnglish, simplify, splitSentences } from "./analyse";

describe("splitSentences", () => {
  it("splits on terminal punctuation and keeps offsets", () => {
    const text = "First one. Second one! Third?";
    const s = splitSentences(text);
    expect(s.map((x) => x.text)).toEqual(["First one.", "Second one!", "Third?"]);
    expect(text.slice(s[1].start, s[1].end)).toBe("Second one!");
  });

  it("does not break on common abbreviations", () => {
    const s = splitSentences("Bring ID, e.g. a passport or licence. Then wait.");
    expect(s).toHaveLength(2);
  });

  it("handles unpunctuated lines and blank input", () => {
    expect(splitSentences("Line one\nLine two")).toHaveLength(2);
    expect(splitSentences("   \n  ")).toHaveLength(0);
  });
});

describe("countSyllables", () => {
  it("is close for everyday words", () => {
    expect(countSyllables("cat")).toBe(1);
    expect(countSyllables("water")).toBe(2);
    expect(countSyllables("beautiful")).toBe(3);
    expect(countSyllables("make")).toBe(1);
    expect(countSyllables("")).toBe(0);
  });
});

describe("analyse", () => {
  const plain = "We will call you on Monday. Bring your card. The clinic opens at nine.";
  const dense =
    "Notwithstanding the aforementioned provisions, the policyholder shall endeavour to ascertain, prior to the commencement of any treatment, whether the additional expenditure is covered, and the insurer shall not be liable for sums which were not approved.";

  it("scores plain text as easier than dense text", () => {
    const a = analyse(plain);
    const b = analyse(dense);
    expect(a.lix).toBeLessThan(b.lix);
    expect(a.gradeLevel!).toBeLessThan(b.gradeLevel!);
    expect(a.lixBand).toMatch(/easy/i);
  });

  it("flags long sentences and offers split hints", () => {
    const r = analyse(dense);
    expect(r.longSentences).toBe(1);
    expect(r.sentences[0].splitHints.length).toBeGreaterThan(0);
  });

  it("finds jargon with correct offsets", () => {
    const r = analyse(dense);
    const s = r.sentences[0];
    expect(r.jargonCount).toBeGreaterThanOrEqual(5);
    for (const j of s.jargon) expect(s.text.slice(j.start, j.end).toLowerCase()).toBe(j.term.toLowerCase());
    expect(s.jargon.some((j) => j.term.toLowerCase() === "prior to" && j.suggestion === "before")).toBe(true);
  });

  it("finds passive voice", () => {
    expect(analyse("The form was completed by the nurse and the letter is sent every week.").passiveCount).toBe(2);
    expect(analyse("The nurse completed the form.").passiveCount).toBe(0);
  });

  it("works in other languages with the language-neutral index", () => {
    const fr = analyse("Nous vous appellerons lundi. Apportez votre carte d'identité. La clinique ouvre à neuf heures du matin.");
    expect(fr.english).toBe(false);
    expect(fr.lix).toBeGreaterThan(0);
    expect(fr.gradeLevel).toBeNull();
    expect(fr.jargonCount).toBe(0);
  });

  it("is safe on empty text", () => {
    const r = analyse("");
    expect(r.sentenceCount).toBe(0);
    expect(r.lix).toBe(0);
    expect(Number.isFinite(r.avgSentenceLength)).toBe(true);
  });

  it("detects English", () => {
    expect(isEnglish("This is a sentence that has the words you would expect in English text and more.")).toBe(true);
    expect(isEnglish("Esta es una frase en español con palabras comunes que no son inglesas en absoluto.")).toBe(false);
  });
});

describe("simplify", () => {
  it("swaps words and keeps capitalisation", () => {
    expect(simplify("Prior to commencement, we shall utilize the form.")).toBe("Before start, we must use the form.");
    expect(simplify("In order to apply, obtain a form.")).toBe("To apply, get a form.");
  });
  it("produces readable phrases for common legal openers", () => {
    expect(simplify("Notwithstanding the aforementioned provisions, any additional cost applies.")).toBe(
      "Despite the earlier provisions, any extra cost applies.",
    );
  });
  it("leaves clean text alone", () => {
    const t = "Please bring your card.";
    expect(simplify(t)).toBe(t);
  });
});
