export interface Jargon {
  start: number; // offsets relative to the sentence
  end: number;
  term: string;
  suggestion: string;
}

export interface SentenceInfo {
  text: string;
  start: number;
  end: number;
  units: number;
  long: boolean;
  passive: { start: number; end: number }[];
  jargon: Jargon[];
  splitHints: string[];
}

export interface Report {
  sentences: SentenceInfo[];
  words: number;
  sentenceCount: number;
  avgSentenceLength: number;
  longWordShare: number;
  lix: number;
  lixBand: string;
  english: boolean;
  gradeLevel: number | null;
  readingEase: number | null;
  longSentences: number;
  passiveCount: number;
  jargonCount: number;
}

/** Replacements: complicated phrase (lower case) -> plainer option. Longer phrases go first. */
export const JARGON: Record<string, string> = {
  "due to the fact that": "because",
  "in the event that": "if",
  "at this point in time": "now",
  "with regard to": "about",
  "with respect to": "about",
  "in accordance with": "under",
  "subsequent to": "after",
  "prior to": "before",
  "pursuant to": "under",
  "in order to": "to",
  "a number of": "some",
  "per annum": "a year",
  "in excess of": "more than",
  "is able to": "can",
  "notwithstanding": "despite",
  "aforementioned": "earlier",
  "hereinafter": "below",
  "indemnify": "cover the costs of",
  "remuneration": "pay",
  "commencement": "start",
  "commence": "start",
  "terminate": "end",
  "utilise": "use",
  "utilize": "use",
  "endeavour": "try",
  "endeavor": "try",
  "ascertain": "find out",
  "facilitate": "help",
  "assistance": "help",
  "additional": "extra",
  "requirement": "need",
  "obtain": "get",
  "demonstrate": "show",
  "sufficient": "enough",
  "approximately": "about",
  "consequently": "so",
  "therefore": "so",
  "thereof": "of it",
  "herein": "in this document",
  "whereas": "while",
  "remainder": "rest",
  "inform": "tell",
  "numerous": "many",
  "regarding": "about",
  "liable": "responsible",
  "shall": "must",
};

const JARGON_KEYS = Object.keys(JARGON).sort((a, b) => b.length - a.length);
const JARGON_RE = new RegExp(`\\b(${JARGON_KEYS.map((k) => k.replace(/\s+/g, "\\s+")).join("|")})\\b`, "gi");

const PASSIVE_RE =
  /\b(am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?(?:\w{3,}ed|made|done|given|taken|sent|paid|held|kept|shown|seen|known|written|chosen|found|told)\b/gi;

const STOPWORDS = new Set(
  "the of and to a in is that it for on with as are this be by at or from an was not have but they which you your will if has can".split(" "),
);

const LONG_WORD = 7; // letters
export const LONG_SENTENCE_WORDS = 25;

export function isEnglish(text: string): boolean {
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.length < 8) return false;
  const hits = words.filter((w) => STOPWORDS.has(w)).length;
  return hits / words.length >= 0.22;
}

function cjkShare(text: string): number {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return 0;
  const cjk = text.match(/[぀-ヿ㐀-鿿가-힯]/g) ?? [];
  return cjk.length / letters.length;
}

export function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  let s = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = s.match(/[aeiouy]{1,3}/g);
  return Math.max(1, groups ? groups.length : 1);
}

const wordsIn = (s: string) => s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];

export function splitSentences(text: string): { text: string; start: number; end: number }[] {
  const out: { text: string; start: number; end: number }[] = [];
  // Hide the full stops in common abbreviations (same length, so offsets still line up).
  const masked = text.replace(/\b(?:e\.g|i\.e|vs|mr|mrs|ms|dr|approx)\./gi, (a) => a.replace(/\./g, "․"));
  const re = /[^.!?。！？\n]+(?:[.!?。！？]+["')\]”’]*|(?=\n)|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked))) {
    const chunk = text.slice(m.index, m.index + m[0].length);
    const trimmed = chunk.trim();
    if (trimmed.length === 0) continue;
    const lead = chunk.length - chunk.trimStart().length;
    out.push({ text: trimmed, start: m.index + lead, end: m.index + lead + trimmed.length });
  }
  return out;
}

function splitHints(sentence: string): string[] {
  const hints: string[] = [];
  const patterns: [RegExp, string][] = [
    [/;\s/g, "at the semicolon"],
    [/,\s+(?:and|but|so|while|whereas)\s/gi, "before “and / but / so / while”"],
    [/,\s+(?:which|who)\s/gi, "before “which / who”"],
    [/\s(?:because|although|unless|if)\s/gi, "before “because / although / unless / if”"],
  ];
  for (const [re, label] of patterns) if (re.test(sentence)) hints.push(label);
  return hints;
}

function band(lix: number): string {
  if (lix < 30) return "Very easy";
  if (lix < 40) return "Easy";
  if (lix < 50) return "Average";
  if (lix < 60) return "Hard";
  return "Very hard";
}

export function analyse(text: string): Report {
  const spans = splitSentences(text);
  const english = isEnglish(text);
  const cjk = cjkShare(text) > 0.3;

  let totalWords = 0;
  let longWords = 0;
  let syllables = 0;

  const sentences: SentenceInfo[] = spans.map((sp) => {
    const ws = wordsIn(sp.text);
    const units = cjk ? Math.round((sp.text.match(/\p{L}/gu) ?? []).length / 2) : ws.length;
    totalWords += cjk ? units : ws.length;
    for (const w of ws) {
      if (cjk) continue;
      if ((w.match(/\p{L}/gu) ?? []).length >= LONG_WORD) longWords += 1;
      if (english) syllables += countSyllables(w);
    }

    const jargon: Jargon[] = [];
    const passive: { start: number; end: number }[] = [];
    if (english) {
      JARGON_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = JARGON_RE.exec(sp.text))) {
        const key = m[1].toLowerCase().replace(/\s+/g, " ");
        jargon.push({ start: m.index, end: m.index + m[0].length, term: m[0], suggestion: JARGON[key] });
      }
      PASSIVE_RE.lastIndex = 0;
      while ((m = PASSIVE_RE.exec(sp.text))) passive.push({ start: m.index, end: m.index + m[0].length });
    }

    const limit = cjk ? 60 : LONG_SENTENCE_WORDS;
    const long = units > limit;
    return { ...sp, units, long, passive, jargon, splitHints: long ? splitHints(sp.text) : [] };
  });

  const n = sentences.length;
  const avg = n ? totalWords / n : 0;
  const longShare = totalWords ? (longWords / totalWords) * 100 : 0;
  const lix = n && !cjk ? avg + longShare : 0;
  const sylPerWord = totalWords ? syllables / totalWords : 0;

  return {
    sentences,
    words: totalWords,
    sentenceCount: n,
    avgSentenceLength: avg,
    longWordShare: longShare,
    lix,
    lixBand: cjk ? "n/a" : band(lix),
    english,
    gradeLevel: english && n ? 0.39 * avg + 11.8 * sylPerWord - 15.59 : null,
    readingEase: english && n ? 206.835 - 1.015 * avg - 84.6 * sylPerWord : null,
    longSentences: sentences.filter((s) => s.long).length,
    passiveCount: sentences.reduce((t, s) => t + s.passive.length, 0),
    jargonCount: sentences.reduce((t, s) => t + s.jargon.length, 0),
  };
}

/** Swap complicated words and phrases for plain ones, keeping capital letters. */
export function simplify(text: string): string {
  JARGON_RE.lastIndex = 0;
  return text.replace(JARGON_RE, (match) => {
    const key = match.toLowerCase().replace(/\s+/g, " ");
    const plain = JARGON[key];
    if (!plain) return match;
    if (match === match.toUpperCase() && match.length > 3) return plain.toUpperCase();
    return /^[A-Z]/.test(match) ? plain[0].toUpperCase() + plain.slice(1) : plain;
  });
}
