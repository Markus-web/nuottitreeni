// Content facts are recomputed from the staff model, so a text edit cannot silently teach
// something wrong. Also checks locale parity, ids and piece data.
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { KEY_SIGS, PITCH_LESSONS, RHYTHM_LESSONS, barBeats, phraseLesson } from "../../src/content/catalog.js";
import { CATALOG_IDS, PIECES } from "../../src/content/pieces.js";
import { nameChord } from "../../src/core/chords.js";
import { BOTTOM_LINE, staffPosition } from "../../src/core/explain.js";
import { bars, checkBars, parseMelody, pieceSteps } from "../../src/core/notation.js";
import { STEPS, diatonic, hSystemName, letterName, midiOf } from "../../src/core/notes.js";

// Every locale file is checked, so a new translation gets the same tests.
const localeDir = new URL("../../src/content/locales/", import.meta.url);
const LOCALES = {};
for (const f of readdirSync(localeDir).filter((n) => n.endsWith(".js")).sort()) LOCALES[f.slice(0, -3)] = (await import(new URL(f, localeDir).href)).default;
const { fi, en } = LOCALES;
const nameAt = (pos, system) => (system === "h-system" ? hSystemName(STEPS[pos % 7], 0) : letterName(STEPS[pos % 7], 0));
const seq = (start, system) => [0, 2, 4, 6, 8].map((o) => nameAt(start + o, system)).join(" ");
const spaces = (start, system) => [1, 3, 5, 7].map((o) => nameAt(start + o, system)).join(" ");

test("lesson ids are frozen (progress keys)", () => {
	assert.deepEqual(PITCH_LESSONS.map((l) => l.id), ["keys", "treble-c4-g4", "treble-c4-c5", "treble-c4-g5", "bass-c3-c4", "bass-f2-c4", "landmarks", "grand", "ledger", "accidentals", "keysig", "intervals", "triads"]);
	assert.deepEqual(RHYTHM_LESSONS.map((l) => l.id), ["rhythm-values", "rhythm-rests", "rhythm-meter", "rhythm-play"]);
	// Pieces may be added (any order), never renamed or removed.
	const pieceIds = PIECES.map((p) => p.id);
	for (const id of ["ukko-nooa", "tuiki-tuiki", "maijalla-oli-karitsa", "jaakko-kulta", "oodi-ilolle", "menuetti-g"]) assert.ok(pieceIds.includes(id), `piece ${id}`);
	// Lesson ids in synced progress: the pitch lessons, free practice and the phrase levels.
	for (const id of ["free", "phrases-1", "phrases-2", "phrases-3", "phrases-4", "review"]) assert.ok(CATALOG_IDS.lessons.includes(id), id);
	assert.equal(phraseLesson(2).id, "phrases-2");
	assert.equal(phraseLesson(9).id, "phrases-1", "an unknown level falls back to level 1");
});

test("bass lines: complete bars, no rests, every bass note starts with a melody note, bass range", () => {
	const withBass = PIECES.filter((p) => p.left);
	assert.deepEqual(withBass.map((p) => p.id).sort(), ["aamu-niitylla", "enkeli-taivaan", "heinilla-harkien", "hiljainen-lumisade", "joulupuu", "jouluyo", "largo-uusi-maailma", "lyhty-luolassa", "maijalla-oli-karitsa", "no-onkos-tullut-kesa", "oi-sa-riemuisa", "oodi-ilolle", "porsaita-aidin", "toivioretkella", "ukko-nooa"]);
	for (const p of withBass) {
		const left = parseMelody(p.left);
		assert.deepEqual(checkBars(left, barBeats(p.time), { pickup: p.pickup }), [], `${p.id}: bass bars`);
		assert.equal(bars(left).length, bars(parseMelody(p.right)).length, `${p.id}: as many bass bars as melody bars`);
		assert.ok(!left.some((it) => it.type === "rest"), `${p.id}: no rests in the bass`);
		for (const it of left) if (it.type === "note") for (const n of it.notes) assert.ok(midiOf(n) >= 36 && midiOf(n) <= 60, `${p.id}: bass note ${n.step}${n.octave} between C2 and C4`);
		const steps = pieceSteps(p);
		const bassCount = left.filter((it) => it.type === "note").length;
		assert.equal(steps.reduce((a, s) => a + s.notes.filter((n) => n.hand === "left").length, 0), bassCount, `${p.id}: every bass note joins a melody step`);
	}
});

test("every piece has a suggested tempo", () => {
	for (const p of PIECES) assert.ok(p.tempo >= 40 && p.tempo <= 160, `${p.id}: tempo ${p.tempo}`);
});

test("mnemonics in the texts match the staff model", () => {
	for (const [code, loc] of Object.entries(LOCALES)) {
		const sys = loc.meta.noteNames;
		const trebleText = loc.lessons["treble-c4-c5"].learn.join(" ");
		assert.ok(trebleText.includes(seq(BOTTOM_LINE.treble, sys)), `${code} treble lines ${seq(BOTTOM_LINE.treble, sys)}`);
		assert.ok(trebleText.includes(spaces(BOTTOM_LINE.treble, sys)), `${code} treble spaces`);
		const bassText = loc.lessons["bass-c3-c4"].learn.join(" ");
		assert.ok(bassText.includes(seq(BOTTOM_LINE.bass, sys)), `${code} bass lines ${seq(BOTTOM_LINE.bass, sys)}`);
		assert.ok(bassText.includes(spaces(BOTTOM_LINE.bass, sys)), `${code} bass spaces`);
		assert.ok(loc.lessons["treble-c4-g5"].hint.includes(nameAt(BOTTOM_LINE.treble + 8, sys)), `${code} top line`);
		assert.ok(loc.lessons["bass-f2-c4"].hint.includes(nameAt(BOTTOM_LINE.bass, sys)), `${code} bottom bass line`);
	}
});

test("ledger-line statements match the staff model", () => {
	const fiText = fi.lessons.ledger.learn.join(" ");
	assert.ok(fiText.includes(`ensimmäisellä apuviivalla on ${nameAt(BOTTOM_LINE.treble + 10, "h-system")}`));
	assert.ok(fiText.includes(`toisella apuviivalla ${nameAt(BOTTOM_LINE.treble + 12, "h-system")}`));
	assert.ok(fiText.includes(`ensimmäisellä apuviivalla on ${nameAt(BOTTOM_LINE.bass - 2, "h-system")}`));
	assert.ok(fiText.includes(`toisella apuviivalla ${nameAt(BOTTOM_LINE.bass - 4, "h-system")}`));
	const enText = en.lessons.ledger.learn.join(" ");
	assert.ok(enText.includes(`on the first ledger line is ${nameAt(BOTTOM_LINE.treble + 10, "letters")}`));
	assert.ok(enText.includes(`on the second ledger line ${nameAt(BOTTOM_LINE.treble + 12, "letters")}`));
	assert.ok(enText.includes(`on the first ledger line is ${nameAt(BOTTOM_LINE.bass - 2, "letters")}`));
});

test("no wording that teaches the wrong thing", () => {
	// Note positions are "viivalla" (the line runs through the head). Rests may sit on top of a
	// line, so the rhythm texts are not checked for this phrase.
	const positions = JSON.stringify({ lessons: fi.lessons, explain: fi.explain, glossary: fi.glossary, help: fi.help });
	assert.ok(!/viivan päällä|apuviivan päällä/.test(positions), "use 'viivalla', not 'viivan päällä'");
	const all = JSON.stringify(fi);
	assert.ok(!/Duuri tarkoittaa sävellajia/.test(all));
	assert.ok(!/\bgaps?\b/i.test(JSON.stringify(en)), "use 'space', not 'gap'");
});

test("locales have the same keys and parallel lesson texts", () => {
	const keys = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
	const ignore = /^(meta|slugs)\./;
	const ek = keys(en).filter((k) => !ignore.test(k)).sort();
	for (const [code, loc] of Object.entries(LOCALES)) {
		assert.deepEqual(keys(loc).filter((k) => !ignore.test(k)).sort(), ek, `${code} has the same keys as en`);
		for (const k of ["locale", "tag", "name", "ogLocale", "noteNames", "switchLabel"]) assert.ok(loc.meta[k], `${code} meta.${k}`);
		for (const l of PITCH_LESSONS) {
			assert.ok(loc.lessons[l.id], `${code} ${l.id}`);
			assert.equal(loc.lessons[l.id].learn.length, en.lessons[l.id].learn.length, `${code} ${l.id} paragraph count`);
			assert.ok(loc.slugs.lessons[l.id], `${code} ${l.id} slug`);
		}
		for (const r of RHYTHM_LESSONS) assert.ok(loc.rhythm[r.id] && loc.slugs.rhythm[r.id], `${code} ${r.id}`);
		for (const p of PIECES) assert.ok(loc.piecesMeta[p.id] && loc.slugs.pieces[p.id], `${code} ${p.id}`);
		for (const k of Object.keys(en.slugs.pages)) assert.ok(loc.slugs.pages[k], `${code} slugs.pages.${k}`);
		assert.equal(loc.glossary.length, en.glossary.length, `${code} glossary length`);
		assert.equal(loc.help.length, en.help.length, `${code} help length`);
		for (const [k, steps] of Object.entries(en.howto).filter(([, v]) => Array.isArray(v))) assert.equal(loc.howto[k].length, steps.length, `${code} howto.${k} step count`);
	}
});

test("every practice mode has its how-to steps, and worked examples are notes of the lesson", () => {
	for (const k of ["single", "keys", "row", "ear", "name", "free", "quiz", "tap", "piece", "harmony", "harmonyName"]) assert.ok(Array.isArray(en.howto[k]) && en.howto[k].length >= 3, `howto.${k}`);
	for (const l of PITCH_LESSONS) {
		if (!l.staff || l.harmony) {
			assert.equal(l.worked, undefined, `${l.id}: no single note to work through`);
			continue;
		}
		assert.ok(l.worked, `${l.id} has a worked example`);
		const sig = l.exampleKeySig ?? l.keySigs?.[0];
		const same = (n) => n.step === l.worked.step && n.alter === l.worked.alter && n.octave === l.worked.octave && n.clef === l.worked.clef && n.written === l.worked.written;
		assert.ok(l.pool(sig).some(same), `${l.id}: worked note ${l.worked.step}${l.worked.octave} is in the pool`);
	}
});

test("slugs are lowercase, unique per locale", () => {
	for (const loc of Object.values(LOCALES)) {
		const all = [...Object.values(loc.slugs.pages), ...Object.values(loc.slugs.lessons), ...Object.values(loc.slugs.rhythm), ...Object.values(loc.slugs.pieces)];
		for (const s of all) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/);
		for (const group of ["lessons", "rhythm", "pieces"]) {
			const vals = Object.values(loc.slugs[group]);
			assert.equal(new Set(vals).size, vals.length, `${group} slugs unique`);
		}
	}
});

test("lesson pools stay on the piano and key signatures match", () => {
	for (const l of PITCH_LESSONS) {
		for (const ks of l.keySigs ?? [null]) {
			for (const n of l.pool(ks).flatMap((x) => x.notes ?? [x])) {
				if (n.octave == null) continue;
				const m = midiOf(n);
				assert.ok(m >= 21 && m <= 108, `${l.id} ${m}`);
			}
		}
	}
	assert.deepEqual(KEY_SIGS.G.alters, { F: 1 });
	assert.deepEqual(KEY_SIGS.D.alters, { F: 1, C: 1 });
	assert.deepEqual(KEY_SIGS.F.alters, { B: -1 });
});

test("built-in pieces have complete bars and sensible ranges", () => {
	for (const p of PIECES) {
		const items = parseMelody(p.right);
		assert.deepEqual(checkBars(items, barBeats(p.time), { pickup: p.pickup === true }), [], `${p.id} bar lengths`);
		if (p.pickup) assert.ok(bars(items)[0].reduce((a, it) => a + it.beats, 0) < barBeats(p.time), `${p.id} upbeat is shorter than a bar`);
		for (const it of items) if (it.type === "note") for (const n of it.notes) {
			const m = midiOf(n);
			assert.ok(m >= 48 && m <= 84, `${p.id} note ${m} in a comfortable range`);
		}
	}
	const ids = PIECES.map((p) => p.id);
	assert.equal(new Set(ids).size, ids.length);
});

test("rhythm quizzes have consistent answers", () => {
	const values = RHYTHM_LESSONS.find((r) => r.id === "rhythm-values");
	for (const it of values.items) assert.ok(values.answers.includes(it.beats));
	const meter = RHYTHM_LESSONS.find((r) => r.id === "rhythm-meter");
	for (const b of meter.bars) {
		const sum = parseMelody(b.melody).reduce((a, it) => a + (it.beats ?? 0), 0);
		assert.equal(b.time[0] - sum, b.missing, b.melody);
	}
	const tap = RHYTHM_LESSONS.find((r) => r.id === "rhythm-play");
	for (const pat of tap.patterns) assert.deepEqual(checkBars(parseMelody(pat), 4), [], pat);
});

test("landmark notes sit where the text says, in every locale", () => {
	const at = Object.fromEntries(PITCH_LESSONS.find((l) => l.id === "landmarks").pool().map((n) => [`${n.step}${n.octave}`, staffPosition(n)]));
	assert.deepEqual(at.G4, { kind: "line", n: 2 });
	assert.deepEqual(at.F3, { kind: "line", n: 4 });
	assert.deepEqual(at.C5, { kind: "space", n: 3 });
	assert.deepEqual(at.C3, { kind: "space", n: 2 });
	assert.deepEqual(at.C4, { kind: "ledgerBelow", n: 1 });
	const text = (l) => l.lessons.landmarks.learn.join(" ");
	for (const part of ["2. viivan alhaalta", "4. viivan molemmin puolin", "3. välissä alhaalta", "2. välissä alhaalta"]) assert.ok(text(fi).includes(part), part);
	for (const part of ["2nd line from the bottom", "4th line", "3rd space from the bottom", "2nd space from the bottom"]) assert.ok(text(en).includes(part), part);
});

test("intervals are named by counting letters, triads by root and third", () => {
	const intervals = PITCH_LESSONS.find((l) => l.id === "intervals").pool();
	const size = { second: 2, third: 3, fourth: 4, fifth: 5 };
	for (const { answer, notes, key } of intervals) {
		assert.equal(diatonic(notes[1]) - diatonic(notes[0]) + 1, size[answer], key);
		// "Both on lines or both in spaces" is true for thirds and fifths, never for the others.
		const kinds = notes.map((n) => diatonic(n) % 2);
		assert.equal(kinds[0] === kinds[1], answer === "third" || answer === "fifth", key);
		if (answer === "fourth") assert.equal(midiOf(notes[1]) - midiOf(notes[0]), 5, `${key} is a perfect fourth`);
		if (answer === "fifth") assert.equal(midiOf(notes[1]) - midiOf(notes[0]), 7, `${key} is a perfect fifth`);
	}
	assert.deepEqual(new Set(intervals.map((i) => i.answer)), new Set(Object.keys(size)));
	const triads = PITCH_LESSONS.find((l) => l.id === "triads").pool();
	assert.deepEqual(triads.map((x) => `${x.root} ${x.quality}`), ["C major", "D minor", "E minor", "F major", "G major", "A minor"]);
	for (const x of triads) assert.deepEqual(nameChord(x.notes.map(midiOf)), { root: midiOf(x.notes[0]) % 12, quality: x.quality, inversion: 0 });
	for (const group of [intervals, triads]) assert.equal(new Set(group.map((x) => x.key)).size, group.length, "keys are unique");
});
