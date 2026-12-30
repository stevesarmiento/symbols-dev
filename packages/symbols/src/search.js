import { keywords } from "./keywords.js";
import { categories, symbols } from "./metadata.js";

// How well one query word matches one part of a symbol name.
const NAME = 10; // the word is a segment of the name
const KEYWORD = 9.5; // the word is a keyword for that part
const NAME_START = 6;
const KEYWORD_START = 4;
const NAME_INSIDE = 3;
const CATEGORY = 2;
// Added when the match is where the name starts: "trash" before "arrow.up.trash".
const LEADING = 3;
const PER_SEGMENT = 0.5;
const WHOLE_NAME = 20;
const VARIANT = 6;

let index;

function build() {
  // keys: the parts a query can match. A segment ("trash") or a run of them ("square.and.arrow.up").
  const runs = Object.keys(keywords).filter((key) => key.includes("."));
  const byWord = new Map();
  for (const [key, words] of Object.entries(keywords)) {
    for (const word of words.split(" ")) {
      if (!byWord.has(word)) byWord.set(word, []);
      byWord.get(word).push(key);
    }
  }

  const segments = new Set();
  const byName = new Map();
  const entries = symbols.map((symbol) => {
    const parts = symbol.name.split(".");
    for (const part of parts) segments.add(part);
    const dotted = "." + symbol.name + ".";
    const keys = new Set(parts);
    const leading = new Set([parts[0]]);
    for (const run of runs) {
      if (!dotted.includes("." + run + ".")) continue;
      keys.add(run);
      if (dotted.startsWith("." + run + ".")) leading.add(run);
    }
    const entry = { symbol, keys: Array.from(keys), leading, length: parts.length, compact: parts.join("") };
    byName.set(symbol.name, entry);
    return entry;
  });

  const vocabulary = new Set([...segments, ...byWord.keys()]);
  const sizes = new Map(runs.map((run) => [run, run.split(".").length]));
  return { entries, byName, byWord, segments: Array.from(segments), vocabulary, sizes };
}

function wordsOf(query, vocabulary) {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  // "magnifying glass" and "sign out" are one word in symbol names and keywords.
  const joined = [];
  for (let i = 0; i < words.length; i++) {
    if (i + 1 < words.length && vocabulary.has(words[i] + words[i + 1])) joined.push(words[i] + words[++i]);
    else joined.push(words[i]);
  }
  return joined;
}

// Scores every key against one query word.
function scoreKeys(word, { byWord, segments }) {
  const scores = new Map();
  const raise = (key, score) => {
    if ((scores.get(key) || 0) < score) scores.set(key, score);
  };
  for (const segment of segments) {
    if (segment === word) raise(segment, NAME);
    else if (segment.startsWith(word)) raise(segment, NAME_START);
    else if (word.length >= 3 && segment.includes(word)) raise(segment, NAME_INSIDE);
  }
  for (const [keyword, keys] of byWord) {
    const score = keyword === word ? KEYWORD : word.length >= 3 && keyword.startsWith(word) ? KEYWORD_START : 0;
    if (score) for (const key of keys) raise(key, score);
  }
  return scores;
}

function scoreWord(word, built) {
  const scores = scoreKeys(word, built);
  // "notifications" and "loading" also find "notification" and "load", a little lower.
  for (const stem of new Set([word.replace(/ies$/, "y"), word.replace(/s$/, ""), word.replace(/es$/, ""), word.replace(/ing$/, "")])) {
    if (stem === word || stem.length < 3) continue;
    for (const [key, score] of scoreKeys(stem, built)) if ((scores.get(key) || 0) < score - 1) scores.set(key, score - 1);
  }
  return scores;
}

/**
 * Finds symbols by name or by meaning: "settings" finds `gearshape`, "delete" finds
 * `trash`. Results are ranked, best first.
 */
export function search(query, options = {}) {
  const { limit = 50, category, deprecated = false } = options;
  index ||= build();
  const words = wordsOf(String(query || ""), index.vocabulary);
  if (words.length === 0) return [];

  const perWord = words.map((word) => scoreWord(word, index));
  const inCategory = words.map((word) => (word.length >= 3 ? categories.filter((name) => name.startsWith(word)) : []));
  // "IconFolderBadgePlus" and "folderbadgeplus" name a symbol outright.
  const whole = words.join("").replace(/^icon(?=.)/, "");

  const found = new Map();
  let mostMatched = 0;
  for (const entry of index.entries) {
    const { symbol } = entry;
    if (category && !symbol.categories.includes(category)) continue;

    let total = 0;
    let matched = 0;
    // Segments the longest matched run accounts for: "square.and.arrow.up" is one idea, not four.
    let covered = 1;
    for (let i = 0; i < words.length; i++) {
      let best = 0;
      for (const key of entry.keys) {
        const score = perWord[i].get(key);
        if (!score) continue;
        best = Math.max(best, score + (entry.leading.has(key) ? LEADING : 0));
        if (score >= KEYWORD_START) covered = Math.max(covered, index.sizes.get(key) || 1);
      }
      if (!best && inCategory[i].some((name) => symbol.categories.includes(name))) best = CATEGORY;
      if (best) matched++;
      total += best;
    }
    if (entry.compact === whole) {
      total += WHOLE_NAME;
      matched = words.length;
    }
    if (!matched) continue;

    total -= (entry.length - covered + 1) * PER_SEGMENT;
    if (symbol.localizes) total -= VARIANT;

    // A deprecated name stands in for the symbol it was renamed to.
    let target = entry;
    if (symbol.aliasOf && !deprecated) {
      target = index.byName.get(symbol.aliasOf);
      total -= 1;
    } else if (symbol.aliasOf) {
      total -= VARIANT;
    }

    mostMatched = Math.max(mostMatched, matched);
    const previous = found.get(target);
    if (!previous || matched > previous.matched || (matched === previous.matched && total > previous.total)) {
      found.set(target, { matched, total });
    }
  }

  // Every word should match. If no symbol manages that, keep the ones that match the most.
  return Array.from(found)
    .filter(([, result]) => result.matched === mostMatched)
    .sort(([a, x], [b, y]) => y.total - x.total || a.symbol.name.length - b.symbol.name.length || (a.symbol.name < b.symbol.name ? -1 : 1))
    .slice(0, limit)
    .map(([entry]) => entry.symbol);
}
