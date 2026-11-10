import { describe, test } from "node:test";
import assert from "node:assert/strict";
import tonus from "../dist/index.js";
import { MODES, TONES } from "../dist/index.js";

// The psalm-tone table against the two things it must agree with: the modes'
// tenors, and its own differentia codes, whose letter names the last note.
const LETTER = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const pc = (m) => ((m % 12) + 12) % 12;

describe("TONES — the Toni Communes", () => {
  test("each tone recites on its mode's tenor", () => {
    for (let n = 1; n <= 8; n++) {
      const tone = TONES.find((t) => t.mode === n);
      assert.equal(pc(tone.tenor), MODES.get(n).tenor, `tone ${n}`);
    }
  });

  test("every termination ends on the note its differentia names", () => {
    for (const tone of TONES) {
      for (const d of tone.differentiae) {
        const m = /^[1-8]([A-Ga-g])/.exec(d.code);
        if (!m) continue; // the peregrinus' "per" names no note
        // A starred ending (8G*, 4A*) closes on the named note and then
        // rises a step from it.
        const named = d.code.endsWith("*") ? d.termination.at(-2) : d.termination.at(-1);
        assert.equal(pc(named), LETTER[m[1].toLowerCase()], d.code);
        if (d.code.endsWith("*")) assert.ok(d.termination.at(-1) > named, d.code);
      }
    }
  });

  test("every pitch fits the c4 staff the psalm verses are written on", () => {
    for (const tone of TONES) {
      const all = [tone.tenor, ...tone.intonation, ...tone.flex, ...tone.mediant,
        ...tone.differentiae.flatMap((d) => [...d.termination, ...(d.mediant ?? [])])];
      for (const m of all) assert.ok(m >= 45 && m <= 65, `${tone.nomen}: ${m}`);
    }
  });

  test("the flex drops from the tenor", () => {
    for (const tone of TONES) {
      assert.equal(tone.flex[0], tone.tenor, tone.nomen);
      assert.ok(tone.flex[1] < tone.tenor, tone.nomen);
    }
  });

  test("the attested formulas read as the Liber prints them", () => {
    const t = (n, diff) => tonus.temperamentum({ mode: n }).tonus(diff ? { differentia: diff } : undefined);
    const spn = (ps) => ps.map((p) => p.spn).join(" ");
    // Dixit Dominus 1g (LU p. 128): f g-a | b♭ a g a | g f g-a g
    assert.equal(spn(t(1).intonatio), "F3 G3 A3");
    assert.equal(spn(t(1).mediatio), "Bb3 A3 G3 A3");
    assert.equal(spn(t(1, "1g").terminatio), "G3 F3 G3 A3 G3");
    // Confitebor 2D (LU p. 134): c d f | g f | e c d
    assert.equal(spn(t(2).intonatio), "C3 D3 F3");
    assert.equal(spn(t(2).terminatio), "E3 C3 D3");
    // Beatus vir 7a (LU p. 146): c-b c-d | f e d e | e d c b-a
    assert.equal(spn(t(7).intonatio), "C4 B3 C4 D4");
    assert.equal(spn(t(7).terminatio), "E4 D4 C4 B3 A3");
    // Magnificat 8 G (LU p. 212): g a c | d c | b c a g
    assert.equal(spn(t(8).terminatio), "B3 C4 A3 G3");
  });

  test("the tones without a pointed verse read as the LU table prints them (pp. 113–116)", () => {
    const t = (n, diff) => tonus.temperamentum({ mode: n }).tonus(diff ? { differentia: diff } : undefined);
    const spn = (ps) => ps.map((p) => p.spn).join(" ");
    // Third tone (p. 114): g a-c | c→a | d (c) c | (c) b-a | c | g²: a c b a (g) g
    assert.equal(spn(t(3).intonatio), "G3 A3 C4");
    assert.equal(spn(t(3).mediatio), "D4 C4 B3 A3 C4");
    assert.equal(spn(t(3, "3g2").terminatio), "A3 C4 B3 A3 G3");
    // Fourth tone (p. 115): a g-a | a→g | g a b (a) a | E: g a b-a (g) g-f e
    assert.equal(spn(t(4).intonatio), "A3 G3 A3");
    assert.equal(spn(t(4).mediatio), "G3 A3 B3 A3");
    assert.equal(spn(t(4, "4E").terminatio), "G3 A3 B3 A3 G3 F3 E3");
    // Fifth tone (p. 115): f a c | c→a | d (c) c | d (b) b c (a) a
    assert.equal(spn(t(5).intonatio), "F3 A3 C4");
    assert.equal(spn(t(5).mediatio), "D4 C4");
    assert.equal(spn(t(5).terminatio), "D4 B3 C4 A3");
    // Sixth tone (p. 116), the first formula: f g-a | a→g | b♭ (a) a g (a) a | f g-a g (f) f
    assert.equal(spn(t(6).intonatio), "F3 G3 A3");
    assert.equal(spn(t(6).mediatio), "Bb3 A3 G3 A3");
    assert.equal(spn(t(6).terminatio), "F3 G3 A3 G3 F3");
  });

  test("IV A sings the transposed tone, on the tenor d", () => {
    const tn = tonus.temperamentum({ mode: 4 }).tonus({ differentia: "4A" });
    assert.equal(tn.tenor.spn, "D4");
    assert.equal(tn.intonatio[0].spn, "D4");
    assert.equal(tonus.temperamentum({ mode: 4 }).tonus().tenor.spn, "A3");
  });

  test("a differentia matches without regard to case", () => {
    const T = tonus.temperamentum({ mode: 4 });
    assert.equal(T.tonus({ differentia: "4e" }).differentia, "4E");
  });

  test("an unknown differentia throws with the tone's codes", () => {
    const T = tonus.temperamentum({ mode: 1 });
    assert.throws(() => T.tonus({ differentia: "zz" }), (e) =>
      e instanceof RangeError && /1g/.test(e.message) && /1D2/.test(e.message));
    // A code of another tone is no code of this one.
    assert.throws(() => tonus.temperamentum({ mode: 2 }).tonus({ differentia: "6F" }), RangeError);
  });

  test("the tonus peregrinus keeps its two tenors", () => {
    const per = TONES.find((t) => t.mode === 0);
    assert.equal(pc(per.tenor), 9);
    assert.equal(pc(per.secondTenor), 7);
    assert.equal(pc(per.differentiae[0].termination.at(-1)), 2);
  });

  test("no tone carries a solemn mediant yet", () => {
    for (const tone of TONES) assert.equal(tone.solemnMediant, undefined, tone.nomen);
  });

  test("every pointing covers its formula", () => {
    const check = (name, formula, p) => {
      assert.equal(p.syllables.reduce((x, n) => x + n, 0), formula.length, `${name}: syllables`);
      const starts = p.syllables.map((_, i) => p.syllables.slice(0, i).reduce((x, n) => x + n, 0));
      let prev = -1;
      for (const a of p.accents) {
        assert.ok(starts.includes(a.note), `${name}: accent ${a.note} starts a syllable`);
        assert.ok(a.note > prev, `${name}: accents in order`);
        prev = a.note;
        if (a.dactyl != null) assert.ok(a.dactyl >= 45 && a.dactyl <= 65, `${name}: dactyl on the staff`);
      }
      // Every formula carried is pointed; only an untranscribed one is empty.
      assert.equal(p.accents.length === 0, formula.length === 0, `${name}: accents`);
    };
    for (const tone of TONES) {
      check(`${tone.nomen} mediant`, tone.mediant, tone.mediantPointing);
      for (const d of tone.differentiae) {
        check(d.code, d.termination, d.terminationPointing);
        assert.equal(d.mediant == null, d.mediantPointing == null, `${d.code}: own mediant, own pointing`);
        if (d.mediant) check(`${d.code} mediant`, d.mediant, d.mediantPointing);
      }
    }
  });
});

// The cadences pointed by accent, against the Liber's own pointing of Dixit
// Dominus in each tone ("Vesper Psalms Grouped in Tones", LU pp. 128 ff.:
// accents in heavy type, preparatory syllables in italics, the hollow note for
// a dactyl) and of Credidi (gregobase:8133, LU p. 165). Under c4: f = F, g = G,
// h = a, ixi = b♭, i = b, j = c, k = d.
describe("intone points the cadences by accent", () => {
  const verse = (psalm, mode, differentia, v) =>
    tonus.psalmus({ psalm, mode, differentia }).find((c) => c.id.endsWith(`:${v}`)).gabc;

  test("tone I (LU p. 128): spondee, dactyl, proparoxytone, secondary accent", () => {
    // A spondaic ending: the same as by count. Ps 109 v. 1b, "inimí-cos tú-os".
    assert.match(verse(109, 1, "1g", "1b"), /mí\(ixi\)cos\(h\) tu\(g\)os,\(h\)\(:\)/);
    // A dactyl before the second accent: "Dó-mi-no" takes the hollow a on
    // "mi". By count, b♭ fell on "mi".
    const v1 = verse(109, 1, "1g", "1a");
    assert.match(v1, /Dó\(ixi\)mi\(h\)no\(h\) me\(g\)o:\(h\)\(:\)/);
    // The accent's podatus on one syllable, the preparation on "dex-tris".
    assert.match(v1, /dex\(g\)tris\(f\) me\(gh\)is:\(g\)\(::\)/);
    // A proparoxytone: "órdi-nem Mel-chí-se-dech", the hollow g on "se".
    assert.match(verse(109, 1, "1g", "4"), /di\(h\)nem\(g\) Mel\(f\)chí\(gh\)se\(g\)dech\.\(g\)\(::\)/);
    // Three unaccented syllables after the accent: "génu-i te" accents "i".
    assert.match(verse(109, 1, "1g", "3"), /gé\(g\)nu\(f\)i\(gh\) te\.\(g\)\(::\)/);
  });

  test("tone I D² anticipates the dactyl note before the clivis (LU p. 128)", () => {
    assert.match(verse(109, 1, "1D2", "4"), /Mel\(f\)chí\(g\)se\(gf\)dech\.\(d\)\(::\)/);
    assert.match(verse(109, 1, "1D2", "1a"), /dex\(g\)tris\(f\) me\(gf\)is:\(d\)\(::\)/);
  });

  test("tone VIII (LU p. 133): spondee unchanged, proparoxytone moves", () => {
    const v1 = verse(109, 8, "8G", "1a");
    assert.match(v1, /me\(k\)o:\(j\)\(:\)/);
    assert.match(v1, /dex\(i\)tris\(j\) me\(h\)is:\(g\)\(::\)/);
    // By count: Mel(i) chí(j) se(h) dech(g).
    assert.match(verse(109, 8, "8G", "4"), /di\(j\)nem\(i\) Mel\(j\)chí\(h\)se\(g\)dech\.\(g\)\(::\)/);
    assert.match(verse(109, 8, "8G", "3"), /gé\(i\)nu\(j\)i\(h\) te\.\(g\)\(::\)/);
  });

  test("a final monosyllable keeps the ordinary modulation (Credidi 8c, LU p. 165)", () => {
    // "lo-cú-tus sum": the accent on "cú", the hollow c on "tus". By count the
    // accent fell on "tus".
    const v = verse(115, 8, "8c", "1");
    assert.match(v, /lo\(j\)cú\(k\)tus\(j\) sum:\(j\)\(:\)/);
    assert.match(v, /á\(j\)tus\(h\) sum\(j\) ni\(k\)mis\.\(j\)\(::\)/);
  });

  test("in directum points its termination too", () => {
    const [v] = tonus.psalmus({ psalm: 109, mode: 8, inDirectum: true });
    assert.ok(!v.gabc.includes("(:)"));
    assert.match(v.gabc, /dex\(i\)tris\(j\) me\(h\)is:\(g\)\(::\)$/);
  });
});
