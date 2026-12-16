# tonus API

The technical center of tonus: the full public API, the conventions every method
obeys, and the error contract. The API is **thirteen methods on the `tonus`
namespace**, no sub-namespaces.

**[Interactive demo](https://orreliquum.com/)**

```js
import tonus from "tonus";
```

- [The methods](#the-methods) — by engine
- [The appendix](#the-appendix) — the canonical constant tables
- [The entries](#the-entries) — the four subpaths, and what each holds
- [Full contents](#full-contents) — every method and section
- [Conventions](#conventions) — Latin/English, dates, determinism, error contracts, bibliography

## The methods

| Method                           | Page                    | Returns                                                 |
| -------------------------------- | ----------------------- | ------------------------------------------------------- |
| `tonus.festum(query?)`           | [calendar](calendar.md) | `Feast[]` — liturgical calendar lookup                  |
| `tonus.pascha(year)`             | [calendar](calendar.md) | `Pascha` — the anchors of a civil year                  |
| `tonus.datum(input)`             | [calendar](calendar.md) | `Datum \| null` — a day and the date the books give it  |
| `tonus.cantus(query)`            | [chant](chant.md)       | `Chant[]` — cross-corpus chant retrieval / GABC parsing |
| `tonus.corpus(code?)`            | [chant](chant.md)       | `Corpus` — a book's ledger; no arg → the whole shelf    |
| `tonus.proprium(query)`          | [chant](chant.md)       | `Chant[]` — Mass propers                                |
| `tonus.ordinarium(query)`        | [chant](chant.md)       | `OrdinaryChant[]` — Kyriale                             |
| `tonus.officium(query)`          | [chant](chant.md)       | `Chant[]` — Divine Office hours                         |
| `tonus.psalmus(query)`           | [chant](chant.md)       | `Chant[]` — intoned psalm verses                        |
| `tonus.temperamentum(input?)`    | [tuning](tuning.md)     | `Temperamentum` — tuning context                        |
| `tonus.notatio(chant, opts?)`    | [score](score.md)       | `Score` — GABC → musical score                          |
| `tonus.inscriptio(score, opts?)` | [score](score.md)       | `Inscriptio` — `{ svg, geometry }`, the score drawn     |
| `tonus.census(query)`            | [census](census.md)     | `Census` — a chant against the corpus                   |

### Query and builder functions

**Query functions** (`festum`, `cantus`, `proprium`, `ordinarium`,
`officium`, `psalmus`) name what you want and return arrays. Empty matches
return `[]`, never `null`. Calendar results sort by day, then by precedence;
`cantus` results sort by incipit; the day verbs (`proprium`, `ordinarium`,
`officium`) keep the order the liturgy sings, and any of them takes `sort`.

**Lookups** (`pascha`, `datum` and `corpus`) take the query form but return one
record, not an array. `pascha(year)` returns the year's `Pascha`. `datum(input)`
returns one day's `Datum`; a label the Gregorian reform skipped names no day and
returns `null`. `corpus(code)` returns one book's `Corpus`, and `corpus()` the
whole shelf's `CorpusLedger`.

**Builder functions** (`temperamentum`,
`notatio`, and `inscriptio`) construct and return context objects, and throw
`Error` on invalid input. Only `Temperamentum` carries methods; `Score` is a
plain data record, and rendering is the standalone `inscriptio`.

`census` takes the query form but answers for exactly one chant: an id with no
block throws rather than returning `[]`.

Context objects can be passed back into query functions as filters:

```js
const feasts = tonus.festum({ season: "pasc" });
tonus.proprium({ feast: feasts, office: "in" });

const t = tonus.temperamentum({ tuning: "pythagorean" });
t.nota("D4");
```

## The appendix

The canonical constant tables ship as named exports beside the namespace.
Return values are plain data, and the appendix carries tables only, never
functions. It holds the tables a caller would otherwise transcribe: the mode
list, the hour list, the valid `by:` values.

```js
import tonus, { SEASON_LABEL, HORAE, MODES } from "tonus";
```

Names follow the register rule: a table of Latin values takes a Latin name, a
table of codes or English keeps English.

**Calendar**

| Export         | What it holds                                                   |
| -------------- | --------------------------------------------------------------- |
| `SEASON_LABEL` | season code → English display label (`adv` → "Advent")          |
| `TEMPORA`      | season code → the Latin tempus name (`adv` → "Tempus Adventus") |
| `GRADE_ORDER`  | the fourteen grades in dignity order (sort by `indexOf`)        |
| `GRADUS`       | grade code → the Latin rank name                                |

**Chant**

| Export      | What it holds                                                              |
| ----------- | -------------------------------------------------------------------------- |
| `HORAE`     | the eight canonical hours, Matins first — the order is the content         |
| `OFFICIA`   | office code → the Latin genus (`an` → "Antiphona")                         |
| `ORDINARIA` | ordinary code → the Latin name (`ke` → "Kyrie eleison")                    |
| `MODI`      | mode number → the Latin name (`"1"` → "Modus I")                           |
| `MISSAE`    | Kyriale mass number → its Latin name (`1` → "Lux et origo"); XVI and XVII are `null`, as the book leaves them |
| `SOURCES`   | book code → its bibliographic record; the codes `cantus({ source })` takes |

**Tuning**

| Export                 | What it holds                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `MODES`                | the eight modes' doctrine: final, tenor, ambitus, reciting notes, modulations                         |
| `TONES`                | the psalm tones (the Toni Communes of the Liber Usualis), with their differentiae                     |
| `CADENTIAE`            | the **mined** cadence catalogue (`CadentiaGenus`) — genera, their species, share, finality, per mode  |
| `CADENTIAE_POPULATION` | the denominator behind every `share`: all phrase-ends, and the same total per mode                    |
| `CADENTIA_LABEL`       | the English of every word a cadence's `nomen` can contain (`cadens` → "falling a step onto")          |

There is one kind of cadence data, and it is mined: `CADENTIAE` is what the
corpus was measured doing at every phrase-end, any target, so it accounts for
medial closes as well as final ones. `MODES` carries no cadences; a mode reads
its own set out of the table at call (`modus(n).cadences`). See [one key, two
levels](score.md#one-key-two-levels), and
[lift](tuning.md#lift--how-mode-bound-a-close-is) for what `CADENTIAE_POPULATION`
is for.

**Notation**

| Export      | What it holds                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| `GLYPHS`    | every SMuFL glyph tonus inks, baked from Bravura: codepoint hex → `{ name, path, advance, bbox }`, font units, y-up |
| `GLYPH_UPM` | the units per em the outlines are drawn in (1000)                                                               |

tonus draws chant, and its modern species, on one transposing clef. A page
that draws a staff tonus does not, a grand staff of chords beside the chant,
inks it from the same outlines: the plain treble and bass clefs (`E050`,
`E062`), the noteheads (`E0A3`, `E0A4`) and the accidentals (`E260`–`E262`)
are baked for it. Place one as the renderer does, at the glyph's origin,
scaled by the staff space over a quarter of `GLYPH_UPM` and flipped:
`translate(x y) scale(s, -s)`. Spell its pitch with
[`temperamentum().nota`](tuning.md), never a table of your own.

**Census**

| Export          | What it holds                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `CENSUS_GROUPS` | the field groups → `{ offset, count }`; the keys are the valid `by:` values **and** the `profile` keys |
| `CENSUS_ORDER`  | every censused chant id, in block order — so membership is a lookup, not a `try/catch`                 |
| `CENSUS_DICTIONARIES` | `{ trigrams, cadences }`: the fifteen keys each of those groups counts, in slot order; slot sixteen is "other" |

Use these to pool blocks under the census's own distance rule. See [pooling
blocks](census.md#pooling-blocks--the-distance-rule).

## The entries

The thirteen methods and every table above are on the root, and stay there. Four
subpath entries hold what the root index was carrying without being asked to:
the **anatomy** of a return value, and the types whose values a caller had to
spell by hand against a query or an option bag.

```js
import { cantus, corpus } from "tonus/corpus";
import { inscriptio } from "tonus/inscriptio";
import type { Note, Phrase } from "tonus/score";
```

| Entry              | Holds                                                                     |
| ------------------ | ------------------------------------------------------------------------- |
| `tonus/corpus`     | the shelf and its vocabulary — `cantus`, `corpus`, `SOURCES`, `HORAE` …   |
| `tonus/score`      | what a `Score` is made of — `Note`, `Phrase`, `Syllable`, `Metrics` …     |
| `tonus/inscriptio` | the drawing surface — `inscriptio`, `Theme`, `TrackName`, `NoteGeometry`  |
| `tonus/census`     | one chant against the corpus — `census`, `CENSUS_BLOCK_FLOATS`            |

Nothing is hidden by the split. The verbs stay on the namespace — the export law
puts them there — and the types a root signature names (`Score`, `Chant`,
`Cadence`, `Metrics`, `Imprint`) stay on the root as well, because the root's own
signatures name them. What moved off is what only a caller already **holding** a
`Score` could reach.

Each entry also surfaces types that were reachable through a signature but
nameable nowhere: `ChantSource` and `OfficeCode` (the codes `cantus({ source })`
and `office` take), `Theme` and `TrackName` (what an `opts` bag accepts), and
`CENSUS_BLOCK_FLOATS` (the width of one census block, the frame
`CENSUS_GROUPS`' offsets index into; the blocks themselves are not exported,
and `census` returns each group's values). That drift — a value you must pass but cannot name —
is what the entries exist to stop.

## Full contents

Every method and every section, page by page, in dependency order. Pages later in
the list resolve their pitches through the ones before.

**[Tuning](tuning.md)** — the medieval pitch system; depends on nothing else.

- [The context — `temperamentum`](tuning.md#the-context--temperamentum)
- [Pitch input](tuning.md#pitch-input)
- [Pitches — `nota`](tuning.md#pitches--nota)
- [Steps — `gradus`](tuning.md#steps--gradus)
- [Intervals — `intervallum`](tuning.md#intervals--intervallum)
- [Neumes — `neuma`](tuning.md#neumes--neuma)
- [Ratios — `ratio`](tuning.md#ratios--ratio)
- [The gamut — `gamut`](tuning.md#the-gamut--gamut)
- [Modes — `modus`](tuning.md#modes--modus) · [The mode's cadences](tuning.md#the-modes-cadences--modusncadences) · [The corpus catalogue](tuning.md#the-corpus-catalogue--cadentiae)
- [Psalm tones — `tonus`](tuning.md#psalm-tones--tonus)
- [Theory & Context](tuning.md#theory--context) · [Sources](tuning.md#sources)

**[Calendar](calendar.md)** — the Divino Afflatu Roman calendar against Julian/Gregorian-computus Easter.

- [The day's feasts — `festum`](calendar.md#the-days-feasts--festum)
- [Rank — `ritus` and `grade`](calendar.md#rank--ritus-and-grade)
- [Seasons — the temporale](calendar.md#seasons--the-temporale)
- [The year's anchors — `pascha`](calendar.md#the-years-anchors--pascha)
- [The date the books give — `datum`](calendar.md#the-date-the-books-give--datum)
- [Theory & Context](calendar.md#theory--context) · [Sources](calendar.md#sources)

**[Chant](chant.md)** — the Solesmes books in GABC.

- [The corpora](chant.md#the-corpora)
- [The books — `corpus`](chant.md#the-books--corpus)
- [Retrieval — `cantus`](chant.md#retrieval--cantus) · [Reaching the ordinary](chant.md#reaching-the-ordinary--ordinary)
- [The repertoire as of a date — the era view](chant.md#the-repertoire-as-of-a-date--the-era-view)
- [The Mass propers — `proprium`](chant.md#the-mass-propers--proprium)
- [The ordinary — `ordinarium`](chant.md#the-ordinary--ordinarium)
- [The Office — `officium`](chant.md#the-office--officium)
- [Psalms — `psalmus`](chant.md#psalms--psalmus)
- [Theory & Context](chant.md#theory--context) · [Sources](chant.md#sources)

**[Score](score.md)** — GABC parsed into tuned, rhythmicized, drawable notes.

- [The score — `notatio`](score.md#the-score--notatio)
- [Interpretation, the four knobs](score.md#interpretation-the-four-knobs)
- [The note](score.md#the-note)
- [The tabula](score.md#the-tabula)
- [Rendering — `inscriptio`](score.md#rendering) · [theme](score.md#theme--faces-and-ink) · [The analysis tracks](score.md#the-analysis-tracks)
- [The imprint](score.md#the-imprint)
- [Metrics](score.md#metrics)
- [Cadences](score.md#cadences) · [One key, two levels](score.md#one-key-two-levels)
- [Modulations](score.md#modulations)
- [Theory & Context](score.md#theory--context) · [Sources](score.md#sources)

**[Census](census.md)** — one chant measured against the corpus that holds it.

- [Censusing a chant — `census`](census.md#censusing-a-chant--census)
- [Reading the profile — `profile`](census.md#reading-the-profile--profile) · [What a block holds](census.md#what-a-block-holds) · [Typicality](census.md#typicality)
- [Measuring balance — `balance`](census.md#measuring-balance--balance)
- [Finding neighbors — `by` and `k`](census.md#finding-neighbors--by-and-k) · [Ties](census.md#ties)
- [Restricting to an era — `before`](census.md#restricting-to-an-era--before)
- [Censusing a composed chant — `score`](census.md#censusing-a-composed-chant--score)
- [Pooling blocks — the distance rule](census.md#pooling-blocks--the-distance-rule)
- [Theory & Context](census.md#theory--context) · [Sources](census.md#sources)

## Conventions

### Latin and English

The language of a key tells you the register of its value. A Latin key
returns authentic Latin content; an English key returns a machine code or
datum. Where a concept has both registers, they form a pair:

| English  | Latin    |
| -------- | -------- |
| `season` | `tempus` |
| `grade`  | `ritus`  |
| `mode`   | `modus`  |
| `name`   | `nomen`  |

Other fields carry only one register. Latin-only, _e.g._ `genus`, `ordinarium`,
`incipit`, `differentia`, `signum`. English-only, _e.g._ `date`, `velocity`, `hz`.

Display strings live in exported maps (_e.g._ `SEASON_LABEL`),
never as label fields on objects. The maps are [the appendix](#the-appendix).

### Dates

Dates are UTC-canonical. Local-time constructions like
`new Date(2026, 0, 6)` resolve to different days depending on the
machine's timezone. Prefer `new Date("2026-01-06")` instead.

`tonus.festum()` defaults to **1 June 991**, the
symbolic birthday of Guido d'Arezzo. Pass an explicit `date` for any other
day.

### Determinism

All pure transforms are deterministic for identical inputs and options.
No runtime network requests are made. Where variation is wanted (the scatter of
an ensemble) it is seeded, so the same seed yields byte-identical output.

### Error contract

- Query functions return `[]` on no match, never throw. But an **empty or
  unknown-key query** throws (a mistyped filter is a bug, not an empty result):
  `festum({ month: 12 })` and `cantus({})` throw rather than silently resolving a
  plausible-looking answer. Every chant verb (`cantus`, `proprium`,
  `ordinarium`, `officium`, `psalmus`) shares one door: a query whose every
  filter is empty (`{ sort: "id" }`) throws too, and so does a value outside its
  vocabulary (`sort`, `cursus`, an `ordinary` code, a psalm tone's `mode` or
  `differentia`).
- Two empty queries have a sanctioned default instead. `festum()` and
  `festum({})` answer for the epoch date, 1 June 991 (see [Dates](#dates)).
  `corpus()` and `corpus({})` return the whole shelf's ledger.
- Builder functions throw `Error` with a descriptive message on invalid input.
- `notatio` throws on invalid `Chant` input.
- `inscriptio` throws on a non-`Score` argument, an unknown option key, or an
  invalid option value (an unknown notation, accidental channel, scale, track or
  theme role; a non-positive `width` or numeric `scale`), and on `accidentals:
  "heji"` or `"cents"` under quadrata.
- `temperamentum.tonus()` throws if `mode` is `"auto"`. Mode must be set
  explicitly.
- `temperamentum` throws on an unknown option key. A malformed or
  out-of-range `comma` (outside [0, 1]), `root` (not an integer 0–11), `a4`
  (not positive), `transpose` (not an integer), a ratio that is not a positive
  number, an empty `scale`, or a malformed Scala file throws `RangeError`;
  custom scales must supply 7 or 12 steps, beginning at `1/1` (a degree list)
  or ending at `2/1` (Scala convention). A non-positive frequency throws
  `RangeError`, and so does a differentia the tone does not have.
- `pascha` throws `RangeError` on a non-finite year.
- `datum` throws `TypeError` on input that is neither a `Date` nor a label, and
  `RangeError` on a label that names no possible day (a day the month does not
  have, a year before AD 1). A label for one of the ten days skipped in October
  1582 is well formed and returns `null`.
- `corpus` throws on an unknown book code or query key.
- `census` throws on an id with no block (the census covers every shipped
  chant but the _Toni Communes_) and on an unknown query key or field group.

### The bibliography — [`BIBLIOGRAPHY.md`](https://github.com/jeffreypierce/tonus/blob/main/BIBLIOGRAPHY.md)

The single source of truth for citations, each with a stable key. Code
cites by bracketed key (`[biblio: key]`); each page keeps a short `## Sources`
line pointing to the keys it draws on. Nothing outside `BIBLIOGRAPHY.md` restates
a full reference.
