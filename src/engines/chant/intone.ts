// ---------------------------------------------------------------------------
// engines/chant/intone — GABC generation for psalm verses sung to psalm tones
// ---------------------------------------------------------------------------
// Psalmody structure follows the Liber Usualis rules [biblio: liber-usualis]:
// each verse is intonation → tenor (reciting note) → mediation → final cadence,
// with the flex a subdivision of a long first half. The intonation is sung on
// the first verse only (unless repeated, as in the Magnificat) — the caller
// says which verse that is through the `intonation` option (psalm.ts decides);
// `inDirectum` recites straight through with no mediant.
//
// THE CADENCES ARE POINTED BY ACCENT, as the Liber points them (LU pp.
// 113–117 and the pointed psalms from p. 128; the rule, p. xxxiv). The tone
// table carries each formula's pointing (tones.ts): the formula's accent falls
// on the half-verse's last accent (a two-accent formula's first on the accent
// before), the preparatory notes on the syllables just before, the rest after,
// and a dactyl takes the table's hollow note on its extra syllable (before the
// clivis, where the table anticipates it). The accents are the text's own: the
// breviary prints the acute on words of three syllables and more, and
// `wordAccent` supplies the unprinted rule (a word of two on its first, a
// monosyllable none). Where three unaccented syllables follow an accent the
// middle one takes a secondary accent, as the Liber prints "génu-i te". A final
// monosyllable or Hebrew word keeps the ordinary modulation (the table's A);
// the abrupt form B is not carried. A member with no accent to point to, or
// too short to hold the formula, falls back to one note a syllable from the
// end, as do the flex and a solemn mediant.
//
// The texts carry the breviary's marks, which are directions, not syllables:
// † (and DO's ‡, where two numbered verses were joined) is the FLEX, + the sign
// of the cross at the Benedictus, Magnificat and Nunc dimittis, and an inline
// "(2)" the number of the verse a joined verse absorbed. All are stripped
// before syllabification; the flex is sung (tone.flex), the others are not.
import { syllabifyPhrase, detectVowelAccent, wordAccent } from "./syllabify.js";
import { getTone, getDifferentia } from "../temper/data/tones.js";
import type { Pointing } from "../temper/data/tones.js";
import { midiToGabc } from "../temper/gabc.js";
import type { PsalmVerse } from "./types.js";

const DEFAULT_CLEF = "c4";
const CLEF = `(${DEFAULT_CLEF}) `;

function midiListToLetters(midis: number[], clef: string): string[] {
  return midis.map((m) => midiToGabc(m, clef));
}

/** A cadence formula as GABC letters, with its pointing when it has one. */
interface Cadence {
  letters: string[];
  /** The formula's notes per syllable, joined: "gh" is a podatus on one syllable. */
  groups?: string[];
  accents?: { group: number; dactyl: string | null; anticipated: boolean }[];
}

function cadence(midis: number[], clef: string, pointing?: Pointing): Cadence {
  const letters = midiListToLetters(midis, clef);
  if (!pointing || pointing.accents.length === 0) return { letters };
  const groups: string[] = [];
  const starts: number[] = [];
  let at = 0;
  for (const n of pointing.syllables) {
    starts.push(at);
    groups.push(letters.slice(at, at + n).join(""));
    at += n;
  }
  const accents = pointing.accents.map((a) => ({
    group: starts.indexOf(a.note),
    dactyl: a.dactyl == null ? null : midiToGabc(a.dactyl, clef),
    anticipated: a.anticipated === true,
  }));
  // A pointing that does not cover its formula is no pointing.
  if (at !== letters.length || accents.some((a) => a.group < 0)) return { letters };
  return { letters, groups, accents };
}

/**
 * Which syllables carry an accent, the space tokens dropped. Each word's accent
 * is its printed acute, else `wordAccent`'s rule; then wherever three or more
 * unaccented syllables follow an accent, the second of them takes a secondary
 * accent (LU p. 128: "génu-i te", "splendóri-bus sanctórum").
 */
function stresses(syllables: string[]): boolean[] {
  const out: boolean[] = [];
  let word: string[] = [];
  const close = () => {
    const accent = wordAccent(word.map(detectVowelAccent));
    word.forEach((_, i) => out.push(i === accent));
    word = [];
  };
  for (const syl of syllables) {
    if (syl === " ") close();
    else word.push(syl);
  }
  close();
  for (let i = 0; i < out.length; i++) {
    if (!out[i]) continue;
    let run = 0;
    while (i + run + 1 < out.length && !out[i + run + 1]) run++;
    if (run >= 3) out[i + 2] = true;
  }
  return out;
}

/**
 * Point a cadence to the accents of the last `n` syllables. Returns the note
 * groups for syllables `start` to the end, or null where the text does not fit
 * the formula's shape (the caller then counts). `floor` is the first syllable
 * the cadence may take (after an intonation).
 */
function pointCadence(
  stress: boolean[],
  cad: Cadence,
  floor: number,
): { start: number; notes: string[] } | null {
  const { groups, accents } = cad;
  if (!groups || !accents) return null;
  const notes: string[] = new Array(stress.length);
  let end = stress.length; // exclusive: the syllables still to be laid
  for (let k = accents.length - 1; k >= 0; k--) {
    const acc = accents[k]!;
    const after = groups.slice(acc.group + 1, k === accents.length - 1 ? groups.length : accents[k + 1]!.group);
    let s = end - 1;
    while (s >= floor && !stress[s]) s--;
    if (s < floor) return null;
    const extra = end - 1 - s - after.length; // 0 spondee, 1 dactyl
    if (extra === 0) {
      notes[s] = groups[acc.group]!;
    } else if (extra === 1 && acc.dactyl != null) {
      if (acc.anticipated) {
        notes[s] = acc.dactyl;
        notes[s + 1] = groups[acc.group]!;
      } else {
        notes[s] = groups[acc.group]!;
        notes[s + 1] = acc.dactyl;
      }
    } else {
      return null;
    }
    after.forEach((g, i) => { notes[end - after.length + i] = g; });
    end = s;
  }
  const prep = groups.slice(0, accents[0]!.group);
  const start = end - prep.length;
  if (start < floor) return null;
  prep.forEach((g, i) => { notes[start + i] = g; });
  return { start, notes: notes.slice(start) };
}

function buildHalf(
  syllables: string[],
  tenor: string,
  cad: Cadence,
  prefixNotes?: string[],
): string {
  if (syllables.length === 0) return "";

  const nonSpace = syllables.filter((s) => s !== " ");
  const total = nonSpace.length;
  const pfxLen = Math.min(prefixNotes?.length ?? 0, total);
  const noteAssignment: string[] = [];
  for (let i = 0; i < pfxLen; i++) noteAssignment.push(prefixNotes![i]!);

  const pointed = pointCadence(stresses(syllables), cad, pfxLen);
  if (pointed) {
    for (let i = pfxLen; i < pointed.start; i++) noteAssignment.push(tenor);
    noteAssignment.push(...pointed.notes);
  } else {
    // One note a syllable from the end.
    const cadLen = Math.min(cad.letters.length, total - pfxLen);
    const midLen = total - pfxLen - cadLen;
    for (let i = 0; i < midLen; i++) noteAssignment.push(tenor);
    for (let i = 0; i < cadLen; i++) noteAssignment.push(cad.letters[i]!);
  }

  let noteIdx = 0;
  const tokens: string[] = [];
  for (const syl of syllables) {
    if (syl === " ") {
      tokens.push(" ");
    } else {
      const note = noteAssignment[noteIdx++] ?? tenor;
      // TEXT FIRST, then its notes — `syl(note)`, which is what GABC means and
      // what every corpus chant encodes. Emitted the other way round, each
      // whitespace-separated word opened with an empty-text syllable that took
      // syllableIndex 0, so the word's real first syllable never scored
      // wordStart and the renderer hyphenated between every pair: a whole verse
      // set as a single word. The word-aware metrics read the same lie.
      tokens.push(`${syl}(${note})`);
    }
  }

  return tokens.join("");
}

export interface IntoneOpts {
  mode?: number;
  differentia?: string;
  intonation?: boolean;
  /** Sing in directum: recite straight through to the termination, no mediant. */
  inDirectum?: boolean;
  /** Use the tone's ornamented mediant for solemn occasions, where it has one. */
  solemn?: boolean;
}

// The flex marks, and the marks that are not sung at all.
const FLEX_MARK = /\s*[†‡]\s*/;
function unsungMarksOut(text: string): string {
  return text
    .replace(/\(\d+[a-z]?\)/g, " ")   // an absorbed verse's number, "(2)"
    .replace(/(^|\s)\+(?=\s|$)/g, " ") // the sign of the cross
    .replace(/\s+/g, " ")
    .trim();
}

export function intone(text: string | PsalmVerse, opts: IntoneOpts = {}): string {
  let rawText: string;
  if (typeof text === "object") {
    rawText = `${text.half1} * ${text.half2}`;
  } else {
    rawText = text;
  }
  rawText = unsungMarksOut(rawText);

  const clef = DEFAULT_CLEF;
  const mode = opts.mode ?? 8;
  const tone = getTone(mode);
  const diff = getDifferentia(tone, opts.differentia);

  // An ending with its own tone body (4A, 4A*) sings over that body; every
  // other ending takes the tone's. The peregrinus recites its second half on
  // its second tenor.
  const tenor = diff.tenor ?? tone.tenor;
  const tenorLetter = midiToGabc(tenor, clef);
  const secondTenorLetter = midiToGabc(tone.secondTenor ?? tenor, clef);
  const solemn = opts.solemn === true && tone.solemnMediant != null;
  const mediant = solemn
    ? cadence(tone.solemnMediant!, clef)
    : diff.mediant
      ? cadence(diff.mediant, clef, diff.mediantPointing)
      : cadence(tone.mediant, clef, tone.mediantPointing);
  const termination = cadence(diff.termination, clef, diff.terminationPointing);
  const intonationLetters = midiListToLetters(diff.intonation ?? tone.intonation, clef);
  const flex = cadence(diff.flex ?? tone.flex, clef);
  const useIntonation = opts.intonation !== false;

  // A half-verse, its flex members first. Each member before a flex mark
  // recites and drops on the flex (the tone's flex notes on its last
  // syllables, counted); the last member carries the half's own cadence,
  // pointed. The intonation opens the first member only.
  const sing = (half: string, close: Cadence, intoned: boolean, recto = tenorLetter): string => {
    const members = half.split(FLEX_MARK).filter((m) => m.trim());
    return members.map((m, i) => {
      const last = i === members.length - 1;
      const sylls = syllabifyPhrase(m.trim());
      const prefix = intoned && i === 0 ? intonationLetters : undefined;
      return buildHalf(sylls, recto, last ? close : flex, prefix);
    }).join("(,) ");
  };

  // In directum ignores the verse's mediant split and its flex: the whole
  // verse recites to the termination as one phrase (a psalm sung with no
  // antiphon framing).
  if (opts.inDirectum) {
    const flat = rawText.replace(" * ", " ").replace(new RegExp(FLEX_MARK.source, "g"), " ");
    return CLEF + buildHalf(syllabifyPhrase(flat.trim()), tenorLetter, termination) + "(::)";
  }

  const starIdx = rawText.indexOf(" * ");
  if (starIdx === -1) {
    return CLEF + sing(rawText, termination, false) + "(::)";
  }

  const h1 = sing(rawText.slice(0, starIdx).trim(), mediant, useIntonation);
  const h2 = sing(rawText.slice(starIdx + 3).trim(), termination, false, secondTenorLetter);

  return `${CLEF}${h1}(:) ${h2}(::)`;
}
