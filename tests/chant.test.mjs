import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { getChants, getCorpus } from "../dist/engines/chant/chant.js";
import { getPropers } from "../dist/engines/chant/propers.js";
import { getOrdinary } from "../dist/engines/chant/ordinary.js";
import { getHour } from "../dist/engines/chant/hour.js";
import { getPsalm } from "../dist/engines/chant/psalm.js";
import { getFeast } from "../dist/engines/cal/calendar.js";
import { OFFICIA } from "../dist/engines/chant/types.js";
import {
  COMPLINE_ORDINARY, COMPLINE_SEASONAL, COMPLINE_TRIDUUM, MARIAN_ANTIPHONS,
} from "../dist/engines/chant/data/compline.js";
import { PRIME_ORDINARY, PRIME_SEASONAL } from "../dist/engines/chant/data/prime.js";

// Every id an ordo table names, flattened. resolveChant drops an unknown id,
// so an ordo test that only reads what came back cannot see a dangling one —
// the table is read directly, and each id must resolve through cantus.
const tableIds = (table) =>
  Object.values(table).flatMap((v) => (typeof v === "string" ? [v] : tableIds(v)));
const OPENING = /^Deus in adiutorium \(Tonus ferialis\)$/;

// Every part of the Mass ordinary — the doors to the Kyriale, which is
// addressable but not shelved.
const ORDINARY_CODES = ["ke", "gl", "cr", "sa", "ag", "be", "it", "as", "va"];

describe("getChants", () => {
  test("returns chants filtered by mode", () => {
    const chants = getChants({ mode: 1, limit: 5 });
    assert.ok(chants.length > 0);
    for (const c of chants) assert.equal(c.mode, "1");
  });

  test("returns chants filtered by office code", () => {
    const chants = getChants({ office: "an", limit: 5 });
    assert.ok(chants.length > 0);
    for (const c of chants) assert.equal(c.office, "an");
  });

  test("returns chants filtered by source", () => {
    const chants = getChants({ source: "gr", limit: 5 });
    assert.ok(chants.length > 0);
    for (const c of chants) assert.equal(c.source.code, "gr");
  });

  test("serves the Antiphonale Monasticum (source am)", () => {
    const am = getChants({ source: "am" });
    // Post-cut the corpus is assignment-driven, so a book ships what the liturgy
    // asks of it, not its full contents: AM contributes 467 of its 1,429 chants.
    assert.ok(am.length > 300, `expected AM's shipped chants, got ${am.length}`);
    for (const c of am) {
      assert.equal(c.source.code, "am");
      assert.equal(c.source.book, "Antiphonale Monasticum");
    }
    // AM is an antiphonary — antiphons dominate.
    const antiphons = am.filter((c) => c.office === "an");
    assert.ok(antiphons.length > am.length / 2);
  });

  test("serves the Kyriale by `ordinary`, not as a book — the ordinary is countable", () => {
    // The Kyriale is a PARTITION of the Graduale, not a book of its own (there
    // is no Kyriale in GregoBase — the extractor splits one source), so it is
    // not a `source` and not a row in the shelf. It is still sung repertoire,
    // so it stays addressable: by id, and by the part of the Mass it belongs to.
    // Not a source any more — and an unrecognised source VALUE returns [],
    // the same as any other, since only a malformed KEY is a caller bug.
    assert.deepEqual(getChants({ source: "ky" }), []);
    const ky = ORDINARY_CODES.flatMap((code) => getChants({ ordinary: code }));
    assert.equal(ky.length, 120, `expected the full Kyriale, got ${ky.length}`);
    for (const c of ky) {
      // The bibliographic record survives — a chant still says which book it is
      // printed in, and a singer would be holding the Kyriale.
      assert.equal(c.source.code, "ky");
      // The roll-up genus is `ky` — GregoBase's own code for the Kyriale, and
      // what it files every ordinary chant under. The PART rides `ordinary`.
      assert.equal(c.office, "ky");
      assert.equal(c.genus, "Kyriale");
      assert.ok(c.ordinary, `${c.id}: the per-ordinary code rides \`ordinary\``);
      assert.ok(c.ordinarium, `${c.id}: the Latin name rides \`ordinarium\``);
      assert.ok(c.gabc.length > 0);
      // Not a book, but PRINTED in books — and so citable. `ky` names the
      // printing in `source`; `books` names the volumes a reader can open.
      assert.ok(!c.books.includes("ky"), `${c.id}: \`ky\` is not a volume`);
      assert.deepEqual(c.books, ["lu", "gr"], `${c.id}: printed in both`);
      assert.ok(c.pages.length > 0, `${c.id}: carries a leaf number`);
    }
    // The per-ordinary identity survives into the book: every part is present.
    const parts = new Set(ky.map((c) => c.ordinary));
    for (const code of ["ke", "gl", "cr", "sa", "ag", "it", "as", "va"]) {
      assert.ok(parts.has(code), `kyriale carries ordinary "${code}"`);
    }
  });

  // Which setting a day draws is year-dependent (ordinarium steps through the
  // masses the day permits), so this asserts the IDENTITY property — one record
  // whichever door it comes through — without pinning a particular Kyrie. The
  // fixture used to name "Kyrie IV", which quietly encoded the selector reading
  // the Kyriale's printing order instead of the day's own ranking.
  test("a kyriale chant is one identity whether reached by book or by ordinarium", () => {
    const feast = getFeast({ date: new Date(Date.UTC(2026, 3, 5)) }); // Easter
    const viaOrdo = getOrdinary({ feast }).find((c) => c.ordinary === "ke");
    assert.ok(viaOrdo, "Easter's ordinarium serves a Kyrie");
    const viaBook = getChants({ id: viaOrdo.id })[0];
    assert.ok(viaBook, `${viaOrdo.id} is reachable by id too`);
    assert.deepEqual(viaOrdo, viaBook);
  });

  // The gap this closes: the Kyriale used to ship books: ["ky"] and pages: [],
  // so nothing downstream could cite it — `ky` is a category, not a volume, and
  // a citation section drawing on SOURCES had nothing to draw. The chants were
  // in the Graduale and in the Liber Usualis all along.
  test("a kyriale chant cites the Graduale and the Liber Usualis, each with its own pages", () => {
    // Ite VII: Graduale 28*, Liber Usualis 37. Two books, two leaf numbers, and
    // asking for one must never answer with the other's.
    const [gr] = getChants({ id: "gregobase:31", source: "gr" });
    assert.ok(gr, "the Graduale prints Ite VII");
    assert.equal(gr.source.code, "gr");
    assert.equal(gr.pages[0].page, "28*");

    const [lu] = getChants({ id: "gregobase:31", source: "lu" });
    assert.ok(lu, "the Liber Usualis prints it too");
    assert.equal(lu.source.code, "lu");
    assert.equal(lu.pages[0].page, "37");

    // Reached without naming a book, the record is the owner's — lu is first in
    // the extractor's PRIMARY_ORDER — and its source stays the Kyriale, which
    // is the note a singer holding the book would want.
    const [bare] = getChants({ id: "gregobase:31" });
    assert.equal(bare.source.code, "ky");
    assert.equal(bare.pages[0].page, "37");
  });

  test("every kyriale chant is citable, and `ky` is still not a book", () => {
    const ky = ORDINARY_CODES.flatMap((code) => getChants({ ordinary: code }));
    assert.equal(ky.length, 120);
    for (const c of ky) {
      for (const code of ["gr", "lu"]) {
        const [asBook] = getChants({ id: c.id, source: code });
        assert.ok(asBook, `${c.id} resolves under source "${code}"`);
        assert.equal(asBook.source.code, code);
        assert.ok(asBook.pages.length > 0, `${c.id}: "${code}" cites a page`);
        for (const p of asBook.pages) assert.ok(p.page.length > 0);
      }
    }
    // The shelf is unchanged: the Kyriale is cited BY books, it is not one.
    const shelf = getCorpus();
    assert.ok(!shelf.books.some((b) => b.code === "ky"));
    assert.deepEqual(getChants({ source: "ky" }), []);
  });

  test("citing the Kyriale does not put it on the shelf", () => {
    // The law: you ask for a Kyrie, you do not stumble onto one. `books` now
    // says gr and lu, and a bare book query must STILL not sweep the ordinary
    // in — the default pool is the shelf, and the Kyriale is not on it.
    for (const code of ["gr", "lu"]) {
      const book = getChants({ source: code });
      assert.ok(!book.some((c) => c.office === "ky"), `${code} sweeps no ordinary`);
    }
    // Nor does the ordinary join either book's genre breakdown: `corpus(code)`
    // tallies the shelf, and no Kyriale row appears under either book.
    for (const code of ["gr", "lu"]) {
      assert.ok(!getCorpus(code).genera.some((g) => g.office === "ky"));
    }
  });

  test("accepts array values for mode, office, and source", () => {
    const chants = getChants({ mode: [1, 2], office: ["an", "hy"], limit: 10 });
    assert.ok(chants.length > 0);
    for (const c of chants) {
      assert.ok(c.mode === "1" || c.mode === "2");
      assert.ok(c.office === "an" || c.office === "hy");
    }
  });

  test("searches by incipit substring", () => {
    const chants = getChants({ incipit: "Sanctus", limit: 5 });
    assert.ok(chants.length > 0);
    for (const c of chants) assert.ok(c.incipit.toLowerCase().includes("sanctus"));
  });

  test("looks up a chant by exact id", () => {
    const chants = getChants({ id: "gregobase:1" });
    assert.equal(chants.length, 1);
    assert.equal(chants[0].id, "gregobase:1");
  });

  test("returns empty array for no match", () => {
    const chants = getChants({ id: "nonexistent:99999" });
    assert.equal(chants.length, 0);
  });

  test("throws on an empty or unknown-key query (not a silent empty result)", () => {
    // A real search that finds nothing returns []; a malformed query is a bug.
    assert.throws(() => getChants({}), /empty query/);
    assert.throws(() => getChants({ mdoe: 1 }), /unknown query key/);
  });

  test("an unknown ordinary code throws — including the renamed `ky`", () => {
    // A code outside ORDINARIA names no part of the Mass, so it is a malformed
    // query, not a search that found nothing. `ky` is the case worth naming:
    // it WAS the Kyrie through 0.9.1 and is the Kyriale genus now, so a stale
    // caller would otherwise get [] and read it as an answer.
    assert.throws(() => getChants({ ordinary: "ky" }), /unknown ordinary code/);
    assert.throws(() => getChants({ ordinary: "ky" }), /The Kyrie is "ke" from 0\.10\.0/);
    assert.throws(() => getChants({ ordinary: "zz" }), /unknown ordinary code/);
    // One bad code in a list still throws — a partial answer would hide it.
    assert.throws(() => getChants({ ordinary: ["ke", "ky"] }), /"ky"/);
    // And the door still opens for the real code.
    assert.equal(getChants({ ordinary: "ke" }).length, 31);
  });

  test("respects limit and offset for pagination", () => {
    const page1 = getChants({ mode: 1, limit: 3, offset: 0 });
    const page2 = getChants({ mode: 1, limit: 3, offset: 3 });
    assert.equal(page1.length, 3);
    assert.equal(page2.length, 3);
    assert.notEqual(page1[0].id, page2[0].id);
  });
});

describe("getCorpus", () => {
  test("returns book metadata for a corpus code", () => {
    const am = getCorpus("am");
    assert.equal(am.code, "am");
    assert.equal(am.book, "Antiphonale Monasticum");
    assert.equal(am.year, 1934);
    assert.equal(am.editor, "Solesmes");
    assert.equal(am.edition, "Pro Diurnis Horis"); // GregoBase description, normalized
    // `count` is what tonus SHIPS from the book; `total` is what the book holds.
    // The cut separated the two — before it they were the same number.
    assert.ok(am.count > 300, `am.count = ${am.count}`);
    assert.ok(am.total > am.count, "the book holds more than tonus ships");
  });

  test("the query form and the bare code are the same question", () => {
    // corpus("am") came first; corpus({ book }) matches every other verb. Both
    // must stay one answer, or the two spellings drift into two behaviours.
    assert.deepEqual(getCorpus({ book: "am" }), getCorpus("am"));
  });

  test("corpus() with no argument returns the whole shelf", () => {
    // This used to throw `Unknown corpus code: "undefined"` — the commonest
    // question about a corpus was the one thing the verb could not answer.
    const L = getCorpus();
    // Seven since 2026-08-31: ams, cse and cot were cut after measurement showed
    // each was the SOLE source of nothing — every chant they listed was already
    // on the shelf under gr, lu or am — so removing all three emptied no slot on
    // any day of the year. ky rides inside rather than as its own row.
    // Hildegard's Symphonia (sym) and Ordo Virtutum (ov) joined on 2026-10-22
    // and left again before 0.15.0 (their license is CC BY-NC-SA); they return
    // as an outside shelf.
    assert.equal(L.books.length, 7, "every registered book is in the ledger");
    assert.ok(L.count > 0 && L.listings > 0 && L.total > 0);
    // `count` leads and means chants — each one once, the ordinary included.
    // `listings` is the shelf's length, where a melody printed in two books
    // appears under both, so it exceeds count by exactly the overlap.
    assert.ok(L.listings > L.count, "the shelf lists more rows than there are chants");
    const nameable = new Set([
      ...L.books.flatMap((b) => getChants({ source: b.code })),
      ...ORDINARY_CODES.flatMap((code) => getChants({ ordinary: code })),
    ].map((c) => c.id));
    assert.equal(L.count, nameable.size, "count is every chant tonus can name, deduped");
    assert.ok(L.total > L.count, "the books hold more than tonus ships");
    assert.ok(L.total > L.count, "the books hold more than tonus ships");
  });

  test("every genus the ledger prints has a name, shipped or not", () => {
    // A row printing its own code where every other row prints a Latin genus
    // is the ledger showing its plumbing. This caught `su`, `im` and `pa`:
    // genera tonus does not ship but DOES report, because they appear in a
    // book's pre-cut `full` tally. Being outside the cut is not a reason to
    // be nameless in a table tonus publishes.
    const L = getCorpus();
    const check = (rows, where) => {
      for (const g of rows) {
        assert.ok(OFFICIA[g.office], `${where}: office "${g.office}" has no label`);
        assert.notEqual(g.genus, g.office, `${where}: "${g.office}" prints as its own code`);
      }
    };
    check(L.genera, "shelf");
    for (const b of L.books) {
      check(b.genera, `${b.code} shipped`);
      if (b.full) check(b.full.genera, `${b.code} full`);
    }
  });

  test("the rollup reconciles with its parts", () => {
    const L = getCorpus();
    // Books sum to LISTINGS, not to count — a chant in two books is one chant
    // but two rows, and that is the whole difference between the two numbers.
    assert.equal(L.books.reduce((n, b) => n + b.count, 0), L.listings, "books sum to listings");
    // The breakdowns describe the same population the headline does.
    assert.equal(L.genera.reduce((n, g) => n + g.count, 0), L.count, "genera sum to count");
    assert.equal(L.modes.reduce((n, m) => n + m.count, 0), L.count, "modes sum to count");
    assert.equal(
      L.books.reduce((n, b) => n + (b.full?.total ?? 0), 0),
      L.total,
      "measured book totals sum to the shelf total",
    );
  });

  test("`full` is the ledger of the cut — what was there to keep", () => {
    const am = getCorpus("am");
    assert.ok(am.full, "am is a GregoBase book, so its full tally is measured");
    assert.equal(am.full.total, am.total, "full.total agrees with the overlap total");
    assert.ok(am.full.total > am.count, "the book held more than tonus kept");
    // Same shape as the shipped tallies, so the two are comparable row for row.
    assert.equal(am.full.genera.reduce((n, g) => n + g.count, 0), am.full.total);
    assert.equal(am.full.modes.reduce((n, m) => n + m.count, 0), am.full.total);
    assert.equal(am.full.genera[0].office, "an", "an antiphonary, before the cut too");
  });

  test("no book ships more than it holds", () => {
    for (const b of getCorpus().books) {
      if (!b.full) continue;
      assert.ok(b.count <= b.full.total, `${b.code}: ships ${b.count} of ${b.full.total}`);
    }
  });

  test("every shelved book reports what it HOLDS, including the one outside GregoBase", () => {
    // nr was the last book reporting `full: null`, which read as "not yet
    // measured" — but the tally existed all along in the Nocturnale extract.
    // A shelf where one row cannot answer the question makes the cut
    // unauditable for that book, which is the whole point of `full`.
    for (const book of getCorpus().books) {
      assert.ok(book.full, `${book.code} reports no full tally`);
      assert.ok(book.full.total >= book.count,
        `${book.code}: holds ${book.full.total} but ships ${book.count}`);
    }
    // 1,549 and not the restitution's 1,564 gabc files: fifteen of those are
    // placeholders for responsories not yet restored — a clef and the lyric
    // "res pon so ry place hol der" over empty note groups — and the extractor
    // drops them at the door (tonus-corpus, extract-nocturnale.mjs `isStub`).
    // "Full" is the full BOOK, and a stub is not in the book.
    const nr = getCorpus("nr");
    assert.equal(nr.full.total, 1549, "the full Nocturnale, before the cut");
  });

  test("an unknown query key throws instead of being ignored", () => {
    assert.throws(() => getCorpus({ source: "am" }), /unknown query key\(s\) "source"/);
  });

  test("exposes the full Latin title where GregoBase has one", () => {
    // gr's description contains "Ecclesiae" → full title; am's does not → null.
    assert.match(getCorpus("gr").fullTitle, /Ecclesiae/);
    assert.equal(getCorpus("am").fullTitle, null);
  });

  test("genera are the office distribution, descending by count", () => {
    const am = getCorpus("am");
    assert.equal(am.genera[0].office, "an"); // an antiphonary — antiphons dominate
    assert.equal(am.genera[0].genus, "Antiphona");
    for (let i = 1; i < am.genera.length; i++) {
      assert.ok(am.genera[i - 1].count >= am.genera[i].count, "descending");
    }
  });

  test("mode counts reconcile with the total (the other/none bucket)", () => {
    for (const code of ["gr", "lu", "la", "lh", "am"]) {
      const c = getCorpus(code);
      const sum = c.modes.reduce((s, m) => s + m.count, 0);
      assert.equal(sum, c.count, `${code}: modes sum to count`);
    }
  });

  test("overlap: full total ≥ stored count, and unique ≤ total", () => {
    const la = getCorpus("la");
    // The stored (deduped) count is ≤ what the book actually holds.
    assert.ok(la.total >= la.count, "full total is at least the deduped count");
    // Unique chants are a subset of the total; the rest are shared with ≥1 book.
    assert.ok(la.unique <= la.total);
    assert.ok(la.shared.length > 0 && la.unique < la.total, "LA shares with others");
    // shared is descending by count.
    for (let i = 1; i < la.shared.length; i++) {
      assert.ok(la.shared[i - 1].count >= la.shared[i].count, "descending");
    }
  });

  test("overlap: LU is the omnibus (shares heavily with GR and LA); AM is nearly its own", () => {
    const lu = getCorpus("lu");
    const shareOf = (c, code) => c.shared.find((s) => s.code === code)?.count ?? 0;
    assert.ok(shareOf(lu, "la") > 500, "LU overlaps LA heavily");
    assert.ok(shareOf(lu, "gr") > 500, "LU overlaps GR heavily");
    const am = getCorpus("am");
    assert.ok(am.unique > am.total * 0.9, "AM is >90% its own repertoire");
  });

  test("nr shares nothing, and that is MEASURED rather than unknown", () => {
    // The distinction null vs [] carries real weight here. nr is outside
    // GregoBase, so its overlap could not be computed from chant-id sets and
    // was null; it is now measured from the Nocturnale's own extract, and the
    // answer is that it shares nothing. The crosswalk to GregoBase source 23
    // is ENRICHMENT — a twin for metadata — not a claim that two books print
    // the same chant, so counting those as shared would invent a relationship.
    const nr = getCorpus("nr");
    assert.equal(nr.total, 1549);
    assert.equal(nr.unique, 1549, "every chant it holds is its own");
    assert.deepEqual(nr.shared, [], "measured as sharing nothing, not unmeasured");
    // It used to ship a CUT of what it holds — 470 of 1,564 — because the corpus
    // was assignment-driven and the calendar never reached the rest. Since the
    // ungating the shelf carries the books whole, so the Nocturnale ships all of
    // itself. That the two numbers now agree is the change, not a coincidence.
    assert.equal(nr.count, nr.total, "the book ships whole");
  });

  test("unknown code throws (message lists the known codes)", () => {
    assert.throws(() => getCorpus("zz"), /^Error: corpus: unknown corpus code "zz"/);
    assert.throws(() => getCorpus("zz"), /nr/); // derived list includes nr now
  });
});

describe("the shelf without Hildegard, and what her books left behind", () => {
  // Her two books were pulled before 0.15.0. The machinery they brought stays:
  // transposed modes, the finer office codes, cantusId, folio pages. These
  // pin both halves: the books are gone, the machinery still answers.
  test("sym and ov are not books on the shelf", () => {
    assert.throws(() => getCorpus("sym"), /corpus: unknown corpus code/);
    assert.throws(() => getCorpus("ov"), /corpus: unknown corpus code/);
    assert.equal(getChants({ id: ["symphonia:001", "ordo:001"] }).length, 0);
    assert.ok(!getCorpus().books.some((b) => b.code === "sym" || b.code === "ov"));
  });

  test("the Gregorian shelf is 7,825 chants over 9,735 listings", () => {
    const L = getCorpus();
    assert.equal(L.count, 7825);
    assert.equal(L.listings, 9735);
  });

  test("a transposed mode still reads as its mode, transpositus", () => {
    const [c] = getChants({ gabc: "(c4) A(j) (::)", mode: "1T" });
    assert.equal(c.mode, "1T");
    assert.equal(c.modus, "Modus I transpositus");
    const [h] = getChants({ gabc: "name:x;\nmode:6T;\n%%\n(c4) A(j) (::)" });
    assert.equal(h.modus, "Modus VI transpositus");
  });

  test("the finer office codes keep their names", () => {
    assert.equal(OFFICIA.ap, "Antiphona ad psalmum");
    assert.equal(OFFICIA.av, "Antiphona votiva");
    assert.equal(OFFICIA.ae, "Antiphona in evangelio");
    assert.equal(OFFICIA.sv, undefined);
    assert.equal(OFFICIA.dr, undefined);
  });
});

describe("cantusId on every chant record", () => {
  test("a Gregorian chant carries the id its attestation was read from", () => {
    const [c] = getChants({ id: "gregobase:10" });
    assert.equal(c.cantusId, "g03522c");
  });

  test("a chant with no known id reports null, not undefined", () => {
    const [u] = getChants({ gabc: "(c4) A(g) (::)" });
    assert.equal(u.cantusId, null);
  });
});

describe("getPropers", () => {
  test("returns proper chants for a feast", () => {
    const feasts = getFeast({ date: new Date("2026-12-25") });
    const propers = getPropers({ feast: feasts });
    assert.ok(propers.length > 0);
  });

  test("filters propers by office code", () => {
    const propers = getPropers({ office: "in", limit: 5 });
    assert.ok(propers.length > 0);
    for (const c of propers) assert.equal(c.office, "in");
  });
});

describe("getOrdinary", () => {
  test("returns kyriale chants for a specific mass number", () => {
    const chants = getOrdinary({ mass: 8 });
    assert.ok(chants.length > 0);
    for (const c of chants) assert.equal(c.mass, 8);
  });

  test("returns kyriale chants filtered by ordinary code", () => {
    const chants = getOrdinary({ ordinary: "ke" });
    assert.ok(chants.length > 0);
    for (const c of chants) assert.equal(c.ordinary, "ke");
  });
});

describe("getHour", () => {
  test("returns office chants for laudes", () => {
    const feasts = getFeast({ date: new Date("2026-12-25") });
    // The corpus ships the Roman MASS and the Benedictine OFFICE, so an office
    // hour is asked for in the rite that has chants behind it.
    const chants = getHour({ feast: feasts, hora: "laudes" });
    assert.ok(chants.length > 0);
  });

  test("returns office chants for vesperae", () => {
    const feasts = getFeast({ date: new Date("2026-12-25") });
    const chants = getHour({ feast: feasts, hora: "vesperae" });
    assert.ok(chants.length > 0);
  });

  // This once asserted the ROMAN pattern ("little hours march through Ps 118:
  // Terce 33–80, …"), from when a `rite` option defaulted to romanum. tonus
  // sings one cursus, and the Benedictine little hours take the gradual psalms
  // (RB ch. 18: Terce 119–121, Sext 122–124, None 125–127) on an ordinary
  // weekday, not sections of Ps 118. Same test, the surviving rite's numbers.
  test("little hours take the gradual psalms (Terce 119–121, Sext 122–124, None 125–127)", () => {
    const [f] = getFeast({ date: new Date("2026-12-25") });
    const psalmsAt = (hora) => [...new Set(
      getHour({ feast: f, hora })
        .filter((c) => c.id.startsWith("psalm:"))
        .map((c) => parseInt(c.id.split(":")[1], 10)),
    )].sort((a, b) => a - b);
    assert.deepEqual(psalmsAt("tertia"), [119, 120, 121]);
    assert.deepEqual(psalmsAt("sexta"), [122, 123, 124]);
    assert.deepEqual(psalmsAt("nona"), [125, 126, 127]);
  });

  test("little hours keep the per-feast responsory after the psalms", () => {
    const [f] = getFeast({ date: new Date("2026-12-25") });
    const c = getHour({ feast: f, hora: "tertia" });
    assert.ok(c.some((x) => x.id.startsWith("psalm:")), "has psalmody");
    assert.ok(c.some((x) => !x.id.startsWith("psalm:")), "has the responsory");
    assert.ok(c[0].id.startsWith("psalm:"), "opens with a psalm");
    assert.ok(!c[c.length - 1].id.startsWith("psalm:"), "ends with the responsory");
  });

  test("no-feast little-hours survey returns responsories only, no psalm explosion", () => {
    const c = getHour({ hora: "tertia" });
    assert.ok(c.length > 0);
    assert.equal(c.filter((x) => x.id.startsWith("psalm:")).length, 0,
      "the all-days survey has no per-day psalmody");
  });
});

describe("getHour — the monastic rite", () => {
  // The `rite` option is gone — one cursus, nothing to choose — so the
  // "defaults to romanum" test went with it. What it really guarded was that
  // the untold call and the explicit call agree; that is now a tautology.
  test("a removed option fails loudly — officium rejects rite", () => {
    const [f] = getFeast({ date: new Date("2026-12-25") });
    // The cut left `rite` accepted-but-meaningless: a caller asking for the
    // Roman cursus silently received the monastic one. Guard the guard.
    assert.throws(
      () => getHour({ feast: f, hora: "vesperae", rite: "romanum" }),
      /unknown query key\(s\) "rite"/,
    );
    assert.ok(getHour({ feast: f, hora: "vesperae" }).length > 0, "valid call still answers");
  });

  test("Compline uses the monastic three-psalm scheme (4, 90, 133)", () => {
    const [f] = getFeast({ date: new Date("2026-12-25") });
    const psalms = [...new Set(
      getHour({ feast: f, hora: "completorium" })
        .filter((c) => c.id.startsWith("psalm:"))
        .map((c) => parseInt(c.id.split(":")[1], 10)),
    )];
    // Ps 4, 90, 133 — no Ps 30, which only the cut Roman scheme added.
    assert.deepEqual(psalms, [4, 90, 133]);
  });

  test("monastic office chants come from the Antiphonale Monasticum", () => {
    // A feast with monastic Vespers antiphons; assert they resolve monastic-first.
    const survey = getHour({ hora: "vesperae" });
    const antiphons = survey.filter((c) => c.office === "an");
    assert.ok(antiphons.length > 0, "monastic Vespers survey returns antiphons");

    // This once asserted "never lu" outright. That held only while the Office
    // had no COMMUNE fallback: a saint with no proper antiphons sang nothing, so
    // every antiphon came from the monastic propers. Now a saint's day resolves
    // by category, and a handful of commune texts exist ONLY in the Liber
    // Usualis — "Ecce sacerdos magnus" as an ANTIPHON is in lu alone (am has no
    // setting; the other witnesses are a gradual and responsories, which the
    // genre cap correctly refuses). Singing the right text from the wrong book
    // beats silence, so the guard is now proportional, not absolute.
    const fromLu = antiphons.filter((c) => c.source.code === "lu");
    assert.ok(
      fromLu.length / antiphons.length < 0.05,
      `too many monastic antiphons from LU (${fromLu.length}/${antiphons.length}) — ` +
      `the AM-first book preference has regressed: ${fromLu.map((c) => c.incipit).join(", ")}`,
    );
  });

  test("a responsory is the day's own, not a namesake's", () => {
    // The office matcher once compared five-word incipits, so the Epiphany's
    // "In columbae specie Spiritus Sanctus visus est" took St Scholastica's
    // "In columbae specie Scholasticae anima visa est" from the Antiphonale.
    const [epiphany] = getFeast({ date: new Date(Date.UTC(2026, 0, 6)) });
    const ids = getHour({ feast: epiphany, hora: "matutinum" }).map((c) => c.id);
    assert.ok(ids.includes("nocturnale:0106N1R2"), "the Epiphany's own responsory");
    assert.ok(!ids.includes("gregobase:9694"), "not St Scholastica's");
  });

  test("the commune fills a saint's office when the day has no proper antiphons", () => {
    // The Mass has always resolved proper → seasonal → commune (propers.ts);
    // the Office has the same fallback — and it fills EVERY slot type the
    // commune table ships, not just the antiphons. S. Henrici (2026-07-15)
    // is served by his commune: Matins must carry responsories and Lauds a
    // hymn, or the mined commune data is sitting silent on the shelf again.
    // (An earlier form of this test surveyed antiphon provenance and passed
    // verbatim with the fallback deleted.)
    const [henry] = getFeast({ date: new Date(Date.UTC(2026, 6, 15)) });
    const matins = getHour({ feast: henry, hora: "matutinum" });
    assert.ok(
      matins.some((c) => c.office === "re"),
      "Matins sings the commune's great responsories",
    );
    assert.ok(
      matins.some((c) => c.office === "an"),
      "…alongside antiphons",
    );
    const lauds = getHour({ feast: henry, hora: "laudes" });
    assert.ok(
      lauds.some((c) => c.office === "hy"),
      "Lauds sings the commune's hymn when the day has none of its own",
    );
  });
});

describe("getHour — completorium (Compline)", () => {
  const complineFor = (date) =>
    getHour({ feast: getFeast({ date: new Date(date) }), hora: "completorium" });

  const propers = (chants) => chants.filter((c) => !c.id.startsWith("psalm:"));
  const incipits = (chants) => propers(chants).map((c) => c.incipit);

  test("assembles the monastic ordo: opening, 3 psalms, hymn, responsory, Marian", () => {
    const c = complineFor("2026-12-06"); // Advent
    const psalmVerses = c.filter((x) => x.id.startsWith("psalm:"));
    assert.ok(psalmVerses.length > 20, "the three fixed psalms are included");
    const names = incipits(c).join(" | ");
    assert.match(names, /Deus in adiutorium/, "opening");
    assert.ok(names.includes("Te lucis"), "hymn");
    assert.ok(names.includes("In manus tuas"), "short responsory");
    // The monastic Compline has no Gospel canticle. gregobase:1346 was the
    // Candlemas TRACT Nunc dimittis, sung here as if it were the canticle.
    assert.ok(!names.includes("Nunc dimittis"), "no Gospel canticle");
    assert.ok(!c.some((x) => x.office === "tr"), "no tract in Compline");
  });

  test("the opening is the ferial versicle, not the Introit of the same incipit", () => {
    // ⟨QA⟩ gregobase:501 is "Deus in adjutorium", the INTROIT of the twelfth
    // Sunday after Pentecost (office "in"); both ordos opened with it.
    for (const c of [complineFor("2026-08-15"), getHour({ feast: getFeast({ date: new Date("2026-08-15") }), hora: "prima" })]) {
      assert.match(c[0].incipit, OPENING);
      assert.equal(c[0].office, "or");
      assert.ok(!c.some((x) => x.id === "gregobase:501"));
    }
  });

  test("preserves liturgical order (not sorted by incipit)", () => {
    const c = complineFor("2026-12-06");
    // First item is the opening versicle, not an alphabetically-first antiphon.
    assert.match(c[0].incipit, OPENING);
    const names = incipits(c);
    // Te lucis (hymn) precedes In manus tuas precedes the Marian.
    assert.ok(names.indexOf("Te lucis ante terminum (In Adventu)") <
      names.findIndex((n) => /In manus/.test(n)));
    assert.match(names.at(-1), /Alma/);
  });

  test("the Triduum strips Compline to its psalms and Christus factus est", () => {
    // Good Friday 2026: no opening, hymn, responsory or Marian antiphon.
    const c = complineFor("2026-04-03");
    const sung = propers(c);
    assert.deepEqual(sung.map((x) => x.id), [COMPLINE_TRIDUUM.christusFactusEst]);
    assert.equal(sung[0].office, "an");
    assert.ok(c.filter((x) => x.id.startsWith("psalm:")).length > 20, "the psalms stay");
  });

  test("Marian antiphon rotates by season and the Candlemas date boundary", () => {
    const marian = (date) => {
      const names = incipits(complineFor(date));
      return names.find((n) => /Alma|Ave Regina|Regina caeli|Salve/.test(n));
    };
    assert.match(marian("2026-12-06"), /Alma/, "Advent → Alma");
    assert.match(marian("2026-02-01"), /Alma/, "before Candlemas → Alma");
    assert.match(marian("2026-02-10"), /Ave Regina/, "after Candlemas → Ave Regina");
    assert.match(marian("2026-04-06"), /Regina caeli/, "Eastertide → Regina caeli");
    assert.match(marian("2026-08-15"), /Salve/, "after Pentecost → Salve Regina");
  });

  test("hymn and responsory follow the season", () => {
    assert.ok(incipits(complineFor("2026-12-06")).some((n) => n.includes("In Adventu")));
    assert.ok(incipits(complineFor("2026-04-06")).some((n) => n.includes("Paschali")));
  });

  test("every ordo chant resolves (no dangling ids)", () => {
    const ids = [
      ...tableIds(COMPLINE_ORDINARY), ...tableIds(COMPLINE_SEASONAL),
      ...tableIds(COMPLINE_TRIDUUM), ...tableIds(MARIAN_ANTIPHONS),
    ];
    assert.ok(ids.length > 10);
    for (const id of ids) {
      assert.equal(getChants({ id }).length, 1, `${id} resolves to one chant`);
    }
  });

  test("no-feast completorium resolves to the default epoch", () => {
    const c = getHour({ hora: "completorium" });
    assert.ok(c.length > 0, "returns the default-epoch Compline ordo");
    assert.match(c[0].incipit, OPENING);
  });

  test("Compline uses the exact psalm scheme: 4, 90, 133 — whole psalms", () => {
    const c = complineFor("2026-08-15");
    const byPsalm = {};
    for (const v of c.filter((x) => x.id.startsWith("psalm:"))) {
      const p = v.id.split(":")[1];
      byPsalm[p] = (byPsalm[p] ?? 0) + 1;
    }
    // Ps 30 vv. 2–6 was the ROMAN scheme's partial psalm and went with that
    // scheme. The monastic three are sung whole, so the verse counts are the
    // psalms' own lengths — which is the real assertion here: no truncation.
    assert.equal(byPsalm["30"], undefined, "no Ps 30 — that was the Roman scheme");
    assert.equal(byPsalm["4"], 10, "Ps 4 entire");
    assert.equal(byPsalm["90"], 16, "Ps 90 entire");
    assert.equal(byPsalm["133"], 4, "Ps 133 entire");
    assert.ok(!byPsalm["31"], "no stray psalms");
  });

  test("concurrent feasts collapse to a single Compline ordo (no doubling)", () => {
    // 2026-12-06 is both the 2nd Sunday of Advent and St Nicholas.
    const feasts = getFeast({ date: new Date("2026-12-06") });
    assert.ok(feasts.length >= 2, "the test date has concurrent feasts");
    const c = getHour({ feast: feasts, hora: "completorium" });
    assert.equal(c.filter((x) => !x.id.startsWith("psalm:")).length, 4,
      "the seasonal ordo appears once, not once per feast");
  });
});

describe("getHour — prima (Prime)", () => {
  const primeFor = (date) =>
    getHour({ feast: getFeast({ date: new Date(date) }), hora: "prima" });
  const propers = (chants) => chants.filter((c) => !c.id.startsWith("psalm:"));
  const incipits = (chants) => propers(chants).map((c) => c.incipit);

  test("assembles the sung ordo: opening, hymn, psalms, short responsory", () => {
    const c = primeFor("2026-08-15");
    const psalmVerses = c.filter((x) => x.id.startsWith("psalm:"));
    assert.ok(psalmVerses.length > 20, "the fixed psalms are included");
    const names = incipits(c).join(" | ");
    assert.match(names, /Deus in adiutorium/, "opening");
    assert.ok(/[JI]am lucis/.test(names), "hymn Iam lucis");
    assert.ok(names.includes("Christe Fili Dei"), "short responsory");
  });

  test("preserves liturgical order (opening first, not incipit-sorted)", () => {
    const c = primeFor("2026-08-15");
    assert.match(c[0].incipit, OPENING);
    const names = incipits(c);
    assert.ok(names.indexOf(names.find((n) => /lucis/.test(n))) <
      names.indexOf(names.find((n) => /Christe Fili/.test(n))),
      "hymn precedes the responsory");
  });

  test("short responsory follows the season", () => {
    assert.ok(incipits(primeFor("2026-12-06")).some((n) => n.includes("Adventus")));
    assert.ok(incipits(primeFor("2026-04-06")).some((n) => n.includes("Paschali")));
    assert.ok(incipits(primeFor("2026-08-15")).some((n) => n.includes("per Annum")));
  });

  test("every ordo chant resolves (no dangling ids)", () => {
    for (const id of [...tableIds(PRIME_ORDINARY), ...tableIds(PRIME_SEASONAL)]) {
      assert.equal(getChants({ id }).length, 1, `${id} resolves to one chant`);
    }
  });

  test("no-feast prima resolves to the default epoch", () => {
    const c = getHour({ hora: "prima" });
    assert.ok(c.length > 0);
    assert.match(c[0].incipit, OPENING);
  });

  test("Prime psalmody varies by weekday (DO monastic scheme)", () => {
    const psalmsOn = (date) => {
      const c = primeFor(date);
      return [...new Set(
        c.filter((x) => x.id.startsWith("psalm:")).map((x) => Number(x.id.split(":")[1])),
      )].sort((a, b) => a - b);
    };
    // Anchored to the Benedictine scheme, not the Tridentine: Sunday keeps
    // Ps 118; the weekdays walk Pss 1–19 (RB ch. 18) instead of repeating
    // 53 + 118 daily. The POINT of the test — that Prime is weekday-varied
    // at all — is unchanged.
    assert.deepEqual(psalmsOn("2026-12-06"), [118], "Sunday: Ps 118");
    assert.deepEqual(psalmsOn("2026-12-11"), [15, 16, 17], "Friday: Ps 15,16,17");
  });

  test("Prime takes only the first two sections of Ps 118 (not all 176)", () => {
    const c = primeFor("2026-12-06");
    const p118 = c.filter((x) => x.id.startsWith("psalm:118:"));
    // 118(1-16) + 118(17-32) = 32 verses.
    assert.equal(p118.length, 32, "Ps 118 vv. 1–32 only");
  });
});

describe("getPsalm", () => {
  test("returns intoned GABC for psalm 109 in mode 1", () => {
    const chants = getPsalm({ psalm: 109, mode: 1 });
    assert.ok(chants.length > 0);
    assert.equal(chants[0].office, "ps");
    assert.ok(chants[0].gabc.startsWith("(c4)"));
  });

  // Intoned GABC once read `(note)syllable`, the reverse of what GABC means and
  // of what every corpus chant encodes. The parser counts syllables within each
  // whitespace-separated word, so a leading note group took syllableIndex 0 and
  // the word's real first syllable never scored wordStart: a whole verse parsed
  // as ONE word, the renderer hyphenated between every pair, and the word-aware
  // metrics measured the same lie. Ps 1 v.1 went from 1 "word" to 12.
  test("a verse is words, not one hyphenated word", () => {
    const [v] = getPsalm({ psalm: 1, mode: 1 });
    // Text first, then its notes.
    assert.match(v.gabc, /Be\(f\)á\(g\)tus\(h\)/,
      "syllable precedes its note group");
    assert.ok(!/\(\w+\)Be/.test(v.gabc), "no note group leads a syllable");
  });

  test("in directum recites straight through, with no mediant bar", () => {
    const [normal] = getPsalm({ psalm: 109, mode: 1 });
    const [direct] = getPsalm({ psalm: 109, mode: 1, inDirectum: true });
    // The normal tone splits the verse at the mediant "(:) "; in directum
    // recites the whole verse to the termination as one phrase.
    assert.ok(normal.gabc.includes("(:) "));
    assert.ok(!direct.gabc.includes("(:) "));
    assert.ok(direct.gabc.endsWith("(::)"));
  });
});

describe("corpus data integrity", () => {
  const BOOKS = ["gr", "lu", "la", "lh", "am", "nr"];
  const allChants = BOOKS.flatMap((source) => getChants({ source, limit: 100000 }));

  test("no gabc field carries a literal \\uXXXX escape (the double-escape guard)", () => {
    // The extractor once JSON-sliced instead of JSON-parsing the DB gabc, so
    // non-ASCII was stored as six literal characters (é) rather than the
    // decoded glyph — which made detectVowelAccent dead across the corpus.
    // This asserts the decode holds: real accents, never the escape sequence.
    const offenders = allChants.filter((c) => /\\u[0-9a-fA-F]{4}/.test(c.gabc ?? ""));
    assert.equal(
      offenders.length,
      0,
      `gabc must not contain literal \\uXXXX escapes; ${offenders.length} do` +
        (offenders[0] ? ` (first: ${offenders[0].id})` : ""),
    );
  });

  test("accented syllables are real characters, so accent detection can fire", () => {
    // At least one chant carries a genuine accented vowel in its gabc lyric text
    // — proving the decode produced á/é/… rather than the escape sequence.
    assert.ok(
      allChants.some((c) => /[áéíóúǽæœ]/i.test(c.gabc ?? "")),
      "corpus should contain decoded accented characters",
    );
  });

  test("no gabc field carries a NABC pipe (the neume layer is stripped)", () => {
    // A note group is `(notes)` — never `(notes|nabc)`. The pipe is the St-Gall
    // NABC layer, which tonus does not model; the extractor strips it.
    const offenders = allChants.filter((c) => (c.gabc ?? "").includes("|"));
    assert.equal(
      offenders.length,
      0,
      `gabc must not contain a NABC pipe; ${offenders.length} do` +
        (offenders[0] ? ` (first: ${offenders[0].id})` : ""),
    );
  });
});

describe("canticles by name (number-map regression)", () => {
  // Regression: the name map once pointed magnificat at the Symbolum
  // Athanasium and nunc dimittis at an empty row.
  test("each canticle resolves to its own text", () => {
    const cases = [
      ["benedictus", "Benedíctus"],
      ["magnificat", "Magníficat"],
      ["nunc dimittis", "Nunc dimíttis"],
      ["benedicite", "Benedícite"],
    ];
    for (const [name, incipitStart] of cases) {
      const rows = getPsalm({ psalm: name, mode: 8 });
      assert.ok(rows.length > 0, `${name} returns verses`);
      assert.ok(
        rows[0].incipit.startsWith(incipitStart),
        `${name} → "${rows[0].incipit}" should start "${incipitStart}"`,
      );
    }
  });

  test("psalmus is deterministic — no wall-clock in the source", () => {
    assert.equal(getPsalm({ psalm: 109, mode: 1 })[0].source.year, null);
  });
});

describe("user GABC office-part header (contract regression)", () => {
  test("a Latin genre name normalizes to its OfficeCode", () => {
    const [c] = getChants({ gabc: "name: Test;\noffice-part: Introitus;\n%%\n(c4) A(g)" });
    assert.equal(c.office, "in");
    assert.equal(c.genus, "Introitus");
  });
  test("any casing normalizes; an unknown value falls to va", () => {
    const [a] = getChants({ gabc: "office-part: antiphona;\n%%\n(c4) A(g)" });
    assert.equal(a.office, "an");
    const [u] = getChants({ gabc: "office-part: Varia;\n%%\n(c4) A(g)" });
    assert.equal(u.office, "va");
  });
});

describe("getChants — the id fast path", () => {
  test("id no longer short-circuits the other filters", () => {
    // getChants({source, id}) once ignored `source` entirely and reported a chant
    // from any book as belonging to the asked-for one.
    const nr = getChants({ source: "nr" })[0];
    assert.equal(getChants({ source: "gr", id: nr.id }).length, 0);
    assert.equal(getChants({ source: "nr", id: nr.id }).length, 1);
  });
});

describe("QA — the query contract at every chant door", () => {
  test("an empty query throws at every verb", () => {
    for (const [name, fn] of [
      ["cantus", getChants], ["proprium", getPropers], ["ordinarium", getOrdinary],
      ["officium", getHour], ["psalmus", getPsalm],
    ]) {
      assert.throws(() => fn({}), new RegExp(`${name}: an empty query`), name);
      assert.throws(() => fn(), new RegExp(name), name);
    }
  });

  test("a query with no effective filter throws rather than return the shelf", () => {
    for (const q of [{ sort: "id" }, { gabc: "" }, { incipit: "" }, { id: undefined }, { limit: 5 }, { mode: [] }]) {
      assert.throws(() => getChants(q), /empty query/, JSON.stringify(q));
    }
  });

  test("values outside their vocabulary throw", () => {
    assert.throws(() => getChants({ mode: 1, cursus: "bogus" }), /unknown cursus/);
    assert.throws(() => getChants({ mode: 1, sort: "bogus" }), /unknown sort/);
    assert.throws(() => getPsalm({ psalm: 1, mode: 9 }), /unknown mode 9/);
    assert.throws(() => getPsalm({ psalm: 1, mode: 2, differentia: "6F" }), /tone 2 has no differentia "6F"/);
    // A numeric string is the mode's own spelling, as cantus reads it.
    assert.equal(getPsalm({ psalm: 1, mode: "8" }).length, getPsalm({ psalm: 1, mode: 8 }).length);
  });

  test("gabc is cantus's alone: the day verbs refuse it", () => {
    assert.throws(() => getPropers({ gabc: "(c4) a(f)" }), /unknown query key/);
    assert.throws(() => getHour({ gabc: "(c4) a(f)" }), /unknown query key/);
  });
});

describe("QA — the sprinkle antiphons are the Kyriale's alone", () => {
  // The Liber Usualis prints the Asperges, its two ad libitum settings and the
  // Vidi aquam as antiphons; the Kyriale as the sprinkling rite. The corpus
  // leaves them to the Kyriale, so one id resolves to one record, and the
  // shelf's office door no longer finds them.
  for (const id of ["gregobase:497", "gregobase:905", "gregobase:142", "gregobase:958"]) {
    test(`${id} resolves once, to the Kyriale's record`, () => {
      const all = getChants({ id });
      assert.equal(all.length, 1);
      assert.equal(all[0].office, "ky");
      assert.equal(getChants({ id, office: "an" }).length, 0);
      const ord = getChants({ id, ordinary: ["as", "va"] });
      assert.equal(ord.length, 1);
      assert.ok(["as", "va"].includes(ord[0].ordinary));
    });
  }
});

describe("QA — the day verbs keep the liturgy's order and read the shelf", () => {
  const christmas = () => getFeast({ date: new Date(Date.UTC(2025, 11, 25)) });

  test("proprium keeps the sung order: Introit, Gradual, Alleluia, Offertory, Communion", () => {
    const p = getPropers({ feast: christmas() });
    assert.deepEqual(p.map((c) => c.office), ["in", "gr", "al", "of", "co"]);
    assert.equal(getPropers({ feast: christmas(), sort: "incipit" })[0].office, "al", "sort is still honoured");
  });

  test("a festum list sings its principal feast only", () => {
    // The Immaculate Conception falls on an Advent feria: two entries, one Mass.
    const all = getFeast({ date: new Date(Date.UTC(2025, 11, 8)) });
    assert.ok(all.length >= 2, "8 Dec 2025 also finds the Advent feria");
    assert.deepEqual(
      getPropers({ feast: all }).map((c) => c.id),
      getPropers({ feast: all[0] }).map((c) => c.id),
    );
    const lauds = getHour({ feast: all, hora: "laudes" });
    const nativityOnly = getHour({ feast: all[0], hora: "laudes" });
    assert.deepEqual(lauds.map((c) => c.id), nativityOnly.map((c) => c.id));
    assert.deepEqual(
      getOrdinary({ feast: all }).map((c) => c.id),
      getOrdinary({ feast: all[0] }).map((c) => c.id),
    );
  });

  test("source reads the books a chant is printed in, not where it is filed", () => {
    const p = getPropers({ feast: christmas()[0], source: "gr" });
    assert.equal(p.length, 5, "every Christmas proper is printed in the Graduale");
    assert.ok(p.every((c) => c.source.code === "gr"), "presented as the Graduale");
    const o = getOrdinary({ mass: 1, source: "lu" });
    assert.ok(o.length > 0 && o.every((c) => c.books.includes("lu")));
  });
});

describe("QA — the ordinary's rubrics", () => {
  const day = (y, m, d) => getFeast({ date: new Date(Date.UTC(y, m - 1, d)) })[0];

  test("ordinary takes an array of codes, and limit counts after the filters", () => {
    const parts = getOrdinary({ ordinary: ["ke", "gl"] });
    assert.ok(parts.length > 0);
    assert.ok(parts.every((c) => c.ordinary === "ke" || c.ordinary === "gl"));
    assert.equal(getOrdinary({ ordinary: ["ke", "gl"], limit: 3 }).length, 3);
    assert.equal(getOrdinary({ mass: 1, incipit: "Agnus", limit: 1 }).length, 1);
  });

  test("the sprinkling rite precedes the Sunday Mass only", () => {
    const weekday = getOrdinary({ feast: day(2025, 7, 16) });
    assert.ok(!weekday.some((c) => c.ordinary === "as" || c.ordinary === "va"), "no Asperges on a Wednesday");
    const sunday = getOrdinary({ feast: day(2025, 7, 20) });
    assert.equal(sunday.filter((c) => c.ordinary === "as").length, 1);
    const easter = getOrdinary({ feast: day(2026, 4, 5) });
    assert.equal(easter.filter((c) => c.ordinary === "va").length, 1, "Vidi aquam in Paschaltide");
  });

  test("the double-alleluia Ite belongs to the Easter octave", () => {
    const ite = (f) => getOrdinary({ feast: f }).find((c) => c.ordinary === "it")?.incipit;
    for (const d of [5, 8, 11]) assert.equal(ite(day(2026, 4, d)), "Ite Ia", `April ${d}`);
    for (const d of [12, 15, 30]) assert.equal(ite(day(2026, 4, d)), "Ite Ib", `April ${d}`);
    // Year-independent: the octave decides, not the rotation.
    assert.equal(ite(day(2027, 3, 28)), "Ite Ia");
    assert.equal(ite(day(2027, 4, 7)), "Ite Ib");
  });
});

describe("QA — psalmody: intonation, flex, and the unsung marks", () => {
  test("the intonation opens the first verse only", () => {
    const [v1, v2] = getPsalm({ psalm: 1, mode: 1 });
    assert.match(v1.gabc, /^\(c4\) Be\(f\)á\(g\)tus\(h\)/, "F-G-A on the first verse");
    assert.match(v2.gabc, /^\(c4\) Sed\(h\) in\(h\)/, "the tenor from the second");
  });

  test("an ending with its own body sings over it; the peregrinus takes its second tenor", () => {
    // 4A recites on d (k under c4), not tone IV's a.
    const [, v4a] = getPsalm({ psalm: 1, mode: 4, differentia: "4A" });
    assert.match(v4a.gabc, /^\(c4\) Sed\(k\) in\(k\)/);
    // The peregrinus: first half on a (h), second half on g.
    const [, vp] = getPsalm({ psalm: 1, mode: 0 });
    const [h1, h2] = vp.gabc.split("(:)");
    assert.match(h1, /Sed\(h\) in\(h\)/);
    assert.match(h2, /^ et\(g\) in\(g\)/);
  });

  test("the Benedictus and Magnificat take it on every verse", () => {
    const opening = (v) => /^\(c4\) [^(]+\(([a-m]+)\)/.exec(v.gabc)[1];
    for (const psalm of ["magnificat", "benedictus", "nunc dimittis"]) {
      const sung = getPsalm({ psalm, mode: 8 });
      const bare = getPsalm({ psalm, mode: 8, intonatio: false });
      const intoned = sung.map((v, i) => opening(v) !== opening(bare[i]));
      assert.equal(intoned[0], true, `${psalm}: verse 1`);
      assert.equal(intoned[1], psalm !== "nunc dimittis", `${psalm}: verse 2`);
    }
  });

  test("intonatio overrides the rubric either way", () => {
    assert.ok(getPsalm({ psalm: 1, mode: 1, intonatio: true }).every((v) => /^\(c4\) [^(]+\(f\)/.test(v.gabc)));
    assert.ok(!getPsalm({ psalm: 1, mode: 1, intonatio: false }).some((v) => /^\(c4\) [^(]+\(f\)/.test(v.gabc)));
  });

  test("the flex marks are sung as the flex, never as syllables", () => {
    const [v1] = getPsalm({ psalm: 1, mode: 1 });
    assert.ok(!/[†‡+]/.test(v1.gabc), "no mark is tokenised");
    // Tone 1's flex drops a tone, tenor A to G, on the last syllable.
    assert.match(v1.gabc, /im\(h\)pi\(h\)ó\(h\)rum,\(g\)\(,\)/);
    const [joined] = getPsalm({ psalm: 15, verse: "1", mode: 8 });
    assert.ok(!/\(2\)/.test(joined.gabc.replace(/\([a-m,:;]*\)/g, "")), "the absorbed verse number is not sung");
    const [mag] = getPsalm({ psalm: "magnificat", mode: 8 });
    assert.match(mag.gabc, /^\(c4\) Ma\([a-m]\)gní\([a-m]\)fi\([a-m]\)cat\([a-m]\)\(:\)/,
      "the sign of the cross is not a syllable");
  });
});
