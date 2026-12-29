import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { MODES } from "../dist/engines/temper/modes.js";

// The phrases as printed: each in the case its sentence puts it in, the
// mode's own name or ordinal left out. Guido, Micrologus c. 14
// [biblio: guido-micrologus], names four modes and no more. John of Affligem,
// De musica c. 16, p. 109 [biblio: iohannes-musica], names all eight. Read
// 2026-12-28: Guido from the Latin of the Ljubljana edition (2023), John from
// the Thesaurus Musicarum Latinarum's text of the edition cited.
const GUIDO = {
  3: "fractis saltibus",
  6: "voluptatem",
  7: "garrulitas",
  8: "suavitatem",
};
const IOHANNES = {
  1: "morosa et curialis vagatio",
  2: "rauca gravitas",
  3: "severa et quasi indignans persultatio",
  4: "adulatorius sonus",
  5: "modesta petulantia ac subitaneo ad finalem casu",
  6: "lacrimosa voce",
  7: "mimicos saltus",
  8: "decentem et quasi matronalem canorem",
};

/** The letters two forms of one word share from the front. */
const shared = (a, b) => {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
};

/** The stored phrase is the printed one, word for word, in another case: the
 *  same count of words, each agreeing with its printed form up to the ending
 *  (three letters at most: saltus / saltibus, vox / voce). */
function sameWords(stored, printed, where) {
  const a = stored.split(" "), b = printed.split(" ");
  assert.equal(a.length, b.length, `${where}: "${stored}" against "${printed}"`);
  a.forEach((word, i) => {
    const need = Math.max(2, Math.min(word.length, b[i].length) - 3);
    assert.ok(shared(word, b[i]) >= need, `${where}: "${word}" is not "${b[i]}"`);
  });
}

describe("ModeProfile: the authors' own words", () => {
  test("guido names III, VI, VII and VIII, and is null on the rest", () => {
    for (let m = 1; m <= 8; m++) {
      const { guido } = MODES.get(m).profile;
      if (m in GUIDO) sameWords(guido, GUIDO[m], `guido, mode ${m}`);
      else assert.equal(guido, null, `mode ${m}: Guido gives it no character`);
    }
  });

  test("iohannes names all eight", () => {
    for (let m = 1; m <= 8; m++) {
      sameWords(MODES.get(m).profile.iohannes, IOHANNES[m], `iohannes, mode ${m}`);
    }
  });

  test("the received epithet stands beside them, untouched", () => {
    assert.deepEqual(
      [1, 2, 3, 4, 5, 6, 7, 8].map((m) => MODES.get(m).profile.ethos),
      ["gravis", "tristis", "mysticus", "harmonicus", "laetus", "devotus", "angelicus", "perfectus"],
    );
  });
});
