// ---------------------------------------------------------------------------
// engines/temper/data/tones — psalm tones (the Toni Communes)
// ---------------------------------------------------------------------------
// The eight psalm tones and the tonus peregrinus as the Liber Usualis prints
// them [biblio: liber-usualis, graduale-toni-communes]. Pitches are MIDI in
// the frame the modes use (C3 = 48, middle c = 60): D = 50, a = 57, c = 60,
// d = 62. Under the c4 clef the staff runs a (A2, 45) to m (F4, 65), so every
// tone fits it, tone II's C3 = c included.
//
// Each formula is the FLAT PITCH SEQUENCE of the cadence, low-level enough
// that `temperamentum.tonus()` can tune it note by note: a neume on one
// syllable (tone I's accented g-a) appears as its two notes in order. Beside
// it, a POINTING says how the Liber lays that sequence on the text: which notes
// share a syllable, which syllable is accented, and the extra (hollow) note a
// dactyl adds after the accent. `intone` reads it.
//
// PROVENANCE, by field. The tenors are the modes' (MODES[n].tenor, placed in
// the mode's range). Where the shipped corpus prints a pointed verse, the
// formula is read off it:
//   - tones I, II, VII, VIII (intonation, mediant, flex) and IV A* from the LU
//     psalms in the corpus: Dixit Dominus 1g and 1f (gregobase:8130, 18175,
//     LU p. 128), Confitebor 2D (8131, p. 134), Beatus vir 7a (8132, p. 146),
//     Credidi 8c (8133, p. 165), De profundis 4A* (8134, p. 178), and the
//     Magnificat 8 G, G*, c (8149, p. 212);
//   - every termination from the Euouae of the LU antiphons (an office "an",
//     lu.ts), its differentia code confirmed by the Nocturnale's labelled
//     antiphons [biblio: nocturnale-romanum], which print the same melodies
//     under the same codes (lowercase there: "1d", "2d", "8g").
// Tones III, IV E, V and VI have no pointed verse in the corpus. Their
// intonations and mediants are read from the LU's table of the tones (pp.
// 113–116; the third tone's g² termination too), checked against the print on
// 2026-11-03; tone IV's mediant is also IV A*'s attested one a fourth lower.
// Tone III's mediant ends on its tenor c after the b-a clivis (p. 114); an
// earlier reading dropped that c.
//
// The POINTINGS are read off the same table (pp. 113–117), which marks each
// accent, groups each neume, prints the hollow note of a dactyl, and names the
// shape ("Terminations of 1 accent with 2 preparatory syllables"). They are
// checked against the Liber's pointed Dixit Dominus in every tone (pp. 128–133,
// accents in heavy type, preparatory syllables in italics) and the corpus
// psalms above. The peregrinus' hollow note (f in the ending) is Jeffrey
// Pierce's reading of p. 117, which the scan does not resolve. No formula
// carried here lacks a printed accent; `accents: []` is kept for a formula
// not transcribed (the peregrinus mediant).
//
// The flex drops a whole tone from the tenor, or a minor third where a
// semitone lies below it (c → a, F → D), as the corpus's flexes do.
//
// The differentia code names the termination's LAST NOTE: 1g ends on g, 8c on
// c. A capital is the LU's spelling of an ending on the mode's final (1D, 2D,
// 4E, 6F, 8G) or on the final of the transposed fourth mode (4A); a digit
// marks a variant on the same note, and a `*` one that closes on it and then
// rises a step (8G* g a, 4A* a b). ../../../../tests/tones.test.mjs holds every code
// to its last note.

/** One accent of a cadence formula, as the Liber's table of the tones marks it. */
export interface CadenceAccent {
  /** Index into the formula of the accented note: the first note of the accented syllable. */
  note: number;
  /**
   * The hollow note: the pitch sung on the extra syllable when a dactyl
   * follows this accent. null where the table prints none.
   */
  dactyl: number | null;
  /**
   * The dactyl note is ANTICIPATED: sung on the accented syllable itself, the
   * accent's neume (a clivis) moving to the syllable after (LU p. xxxiv; the
   * table's notes on I D², the third tone's mediant and IV E).
   */
  anticipated?: boolean;
}

/** How a cadence formula is laid on syllables. */
export interface Pointing {
  /** Notes per syllable over a spondaic ending, in order; sums to the formula's length. */
  syllables: number[];
  /**
   * The accents, earlier first. The preparatory notes are the syllable groups
   * before the first. Empty where the formula is not transcribed.
   */
  accents: CadenceAccent[];
}

export interface Differentia {
  code: string;
  termination: number[];
  terminationPointing: Pointing;
  // An ending that brings its own psalm-tone body. Tone IV's A endings are
  // sung on the transposed tone (tenor d, not a), with their own intonation,
  // flex and mediant; when a field is present it replaces the tone's.
  tenor?: number;
  intonation?: number[];
  flex?: number[];
  mediant?: number[];
  mediantPointing?: Pointing;
}

export interface PsalmTone {
  mode: number; // 1–8; 0 = Tonus Peregrinus
  nomen: string;
  tenor: number;
  /** The tonus peregrinus' second-half reciting note (g); absent elsewhere. */
  secondTenor?: number;
  intonation: number[];
  flex: number[]; // the tenor, then the note the flex drops to
  mediant: number[];
  mediantPointing: Pointing;
  /**
   * Not transcribed: no tone carries one yet, so a solemn request has nothing
   * to read. One given without a pointing is pointed by syllable count.
   */
  solemnMediant?: number[];
  defaultDiff: string;
  differentiae: Differentia[];
}

// Pitch names in the gamut's own letters (C3 = 48).
const C = 48, D = 50, E = 52, F = 53, G = 55, a = 57, bb = 58, b = 59, c = 60, d = 62, e = 64, f = 65;

// A pointing: notes per syllable, then each accent as [note index, hollow
// note], a third element `true` marking an anticipated dactyl.
type AccentSpec = [number, number | null, true?];
function pt(syllables: number[], ...accents: AccentSpec[]): Pointing {
  return {
    syllables,
    accents: accents.map(([note, dactyl, anticipated]) =>
      anticipated ? { note, dactyl, anticipated } : { note, dactyl }),
  };
}

export const TONES: PsalmTone[] = [
  {
    mode: 1,
    nomen: "Tonus I",
    tenor: a,
    intonation: [F, G, a],          // f g-a (Di-xit)
    flex: [a, G],
    mediant: [bb, a, G, a],         // b♭ (a) a | g (a) a: two accents
    mediantPointing: pt([1, 1, 1, 1], [0, a], [2, a]),
    defaultDiff: "1g",
    // Terminations of one accent with two preparatory syllables: g f | the
    // accent (g or g-a), its hollow g | the last syllable.
    differentiae: [
      { code: "1D",  termination: [G, F, G, a, G, F, E, D], terminationPointing: pt([1, 1, 2, 4], [2, G]) },
      { code: "1D2", termination: [G, F, G, F, D],          terminationPointing: pt([1, 1, 2, 1], [2, G, true]) },
      { code: "1f",  termination: [G, F, G, a, G, F],       terminationPointing: pt([1, 1, 2, 2], [2, G]) },
      { code: "1g",  termination: [G, F, G, a, G],          terminationPointing: pt([1, 1, 2, 1], [2, G]) },
      { code: "1g2", termination: [G, F, G, G, a, G],       terminationPointing: pt([1, 1, 1, 3], [2, G]) },
      { code: "1a",  termination: [G, F, G, a],             terminationPointing: pt([1, 1, 1, 1], [2, a]) },
      { code: "1a2", termination: [G, F, G, G, a],          terminationPointing: pt([1, 1, 1, 2], [2, G]) },
      { code: "1a3", termination: [G, F, G, a, G, a],       terminationPointing: pt([1, 1, 2, 2], [2, G]) },
    ],
  },

  {
    mode: 2,
    nomen: "Tonus II",
    tenor: F,
    intonation: [C, D, F],
    flex: [F, D],
    mediant: [G, F],                // g (f) f: one accent
    mediantPointing: pt([1, 1], [0, F]),
    defaultDiff: "2D",
    differentiae: [
      // One accent with one preparatory syllable: e | c (d) | d.
      { code: "2D",  termination: [E, C, D], terminationPointing: pt([1, 1, 1], [1, D]) },
    ],
  },

  {
    mode: 3,
    nomen: "Tonus III",
    tenor: c,
    intonation: [G, a, c],          // g a-c
    flex: [c, a],
    mediant: [d, c, b, a, c],       // d (c) c | (c) b-a | c: two accents, the second a clivis
    mediantPointing: pt([1, 1, 2, 1], [0, c], [2, c, true]),
    defaultDiff: "3a",
    // a, b: one accent with one preparatory syllable; a², g: with two (each a
    // neume); g²: with three.
    differentiae: [
      { code: "3a",  termination: [a, c, b, a],          terminationPointing: pt([1, 1, 2], [1, c]) },
      { code: "3a2", termination: [c, b, a, b, a, G, a], terminationPointing: pt([2, 2, 1, 2], [4, G]) },
      { code: "3b",  termination: [a, c, b],             terminationPointing: pt([1, 1, 1], [1, c]) },
      { code: "3g",  termination: [c, b, a, b, a, G],    terminationPointing: pt([2, 2, 1, 1], [4, G]) },
      // LU p. 114; no corpus antiphon carries it.
      { code: "3g2", termination: [a, c, b, a, G],       terminationPointing: pt([1, 1, 1, 1, 1], [3, G]) },
    ],
  },

  {
    mode: 4,
    nomen: "Tonus IV",
    tenor: a,
    intonation: [a, G, a],          // a g-a
    flex: [a, G],
    mediant: [G, a, b, a],          // two preparatory notes, accent b (a) a
    mediantPointing: pt([1, 1, 1, 1], [2, a]),
    defaultDiff: "4E",
    differentiae: [
      // Three preparatory syllables, g a b-a, and the dactyl note anticipated
      // before the clivis: (g) g-f | e.
      { code: "4E",  termination: [G, a, b, a, G, F, E], terminationPointing: pt([1, 1, 2, 2, 1], [4, G, true]) },
      // The g ending prints no preparatory notes: a (g) | g.
      { code: "4g",  termination: [a, G],                terminationPointing: pt([1, 1], [0, G]) },
      // The transposed fourth tone, a fourth higher: tenor d, ending on a.
      { code: "4A",  termination: [c, d, e, c, a],    terminationPointing: pt([1, 1, 1, 1, 1], [3, a]),
        tenor: d, intonation: [d, c, d], flex: [d, c], mediant: [c, d, e, d], mediantPointing: pt([1, 1, 1, 1], [2, d]) },
      { code: "4A*", termination: [c, d, e, c, a, b], terminationPointing: pt([1, 1, 1, 1, 2], [3, a]),
        tenor: d, intonation: [d, c, d], flex: [d, c], mediant: [c, d, e, d], mediantPointing: pt([1, 1, 1, 1], [2, d]) },
    ],
  },

  {
    mode: 5,
    nomen: "Tonus V",
    tenor: c,
    intonation: [F, a, c],
    flex: [c, a],
    mediant: [d, c],                // d (c) c: one accent
    mediantPointing: pt([1, 1], [0, c]),
    defaultDiff: "5a",
    differentiae: [
      // Two accents: d (b) b | c (a) a.
      { code: "5a",  termination: [d, b, c, a], terminationPointing: pt([1, 1, 1, 1], [0, b], [2, a]) },
    ],
  },

  {
    mode: 6,
    nomen: "Tonus VI",
    tenor: a,
    intonation: [F, G, a],          // f g-a
    flex: [a, G],
    mediant: [bb, a, G, a],         // b♭ (a) a | g (a) a: two accents, as tone I's.
                                    // The LU's "another formula" (g a f, one
                                    // accent with a preparatory) is not carried.
    mediantPointing: pt([1, 1, 1, 1], [0, a], [2, a]),
    defaultDiff: "6F",
    differentiae: [
      // One accent with two preparatory syllables: f | g-a | g (f) | f.
      { code: "6F",  termination: [F, G, a, G, F], terminationPointing: pt([1, 2, 1, 1], [3, F]) },
    ],
  },

  {
    mode: 7,
    nomen: "Tonus VII",
    tenor: d,
    intonation: [c, b, c, d],       // c-b c-d
    flex: [d, c],
    mediant: [f, e, d, e],          // f (e) e | d (e) e: two accents
    mediantPointing: pt([1, 1, 1, 1], [0, e], [2, e]),
    defaultDiff: "7a",
    // Two accents, e (d) d | c (c), then the last syllable.
    differentiae: [
      { code: "7a",  termination: [e, d, c, b, a], terminationPointing: pt([1, 1, 1, 2], [0, d], [2, c]) },
      { code: "7b",  termination: [e, d, c, b],    terminationPointing: pt([1, 1, 1, 1], [0, d], [2, c]) },
      { code: "7c",  termination: [e, d, c, b, c], terminationPointing: pt([1, 1, 1, 2], [0, d], [2, c]) },
      { code: "7c2", termination: [e, d, c, d, c], terminationPointing: pt([1, 1, 1, 2], [0, d], [2, c]) },
      { code: "7d",  termination: [e, d, c, b, d], terminationPointing: pt([1, 1, 1, 2], [0, d], [2, c]) },
    ],
  },

  {
    mode: 8,
    nomen: "Tonus VIII",
    tenor: c,
    intonation: [G, a, c],
    flex: [c, a],
    mediant: [d, c],                // d (c) c: one accent
    mediantPointing: pt([1, 1], [0, c]),
    defaultDiff: "8G",
    // One accent with two preparatory syllables.
    differentiae: [
      { code: "8G",  termination: [b, c, a, G],    terminationPointing: pt([1, 1, 1, 1], [2, G]) },
      { code: "8G*", termination: [b, c, a, G, a], terminationPointing: pt([1, 1, 1, 2], [2, G]) },
      { code: "8c",  termination: [a, c, d, c],    terminationPointing: pt([1, 1, 1, 1], [2, c]) },
    ],
  },

  // ── Tonus Peregrinus ── two reciting notes: a in the first half, g in the
  // second (the Euouae of "Nos qui vivimus", am gregobase:10440 and LU, recites
  // on g and closes on D). Its intonation and mediant are not in the corpus and
  // are not transcribed here: both are empty, so the first half recites on a.
  {
    mode: 0,
    nomen: "Tonus Peregrinus",
    tenor: a,
    secondTenor: G,
    intonation: [],
    flex: [a, G],
    mediant: [],
    mediantPointing: pt([]),
    defaultDiff: "per",
    differentiae: [
      // One accent with one preparatory syllable: d | f (f) | e-d (p. 117).
      { code: "per", termination: [D, F, E, D], terminationPointing: pt([1, 1, 2], [1, F]) },
    ],
  },
];

/** Look up a PsalmTone by mode number (1–8, or 0 for Peregrinus) */
export function getTone(mode: number): PsalmTone {
  const tone = TONES.find(t => t.mode === mode);
  // A bad mode throws rather than silently singing Tonus VIII: a
  // plausible-looking wrong psalm tone is worse than no answer, and getMode
  // (temper/modes.ts) already holds this line for the modes themselves.
  if (!tone) {
    throw new Error(`getTone: no psalm tone for mode ${mode} (expected 1–8, or 0 for the tonus peregrinus).`);
  }
  return tone;
}

/**
 * A differentia by code, or the tone's default when no code is given. The
 * match ignores case ("4e" is 4E; the Nocturnale writes every code in
 * lowercase), and no two codes of a tone differ by case alone. An unknown code
 * throws with the tone's codes: falling back to the default would sing a
 * plausible ending the caller did not ask for.
 */
export function getDifferentia(tone: PsalmTone, code?: string): Differentia {
  if (code == null) {
    return tone.differentiae.find(d => d.code === tone.defaultDiff) ?? tone.differentiae[0]!;
  }
  const want = code.trim().toLowerCase();
  const d = tone.differentiae.find(d => d.code.toLowerCase() === want);
  if (!d) {
    throw new RangeError(
      `Unknown differentia "${code}" for ${tone.nomen}. ` +
        `Valid: ${tone.differentiae.map(d => d.code).join(", ")}.`,
    );
  }
  return d;
}
