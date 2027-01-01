// Language-neutral course content: lesson ids, note pools, examples and rhythm
// drills. The built-in pieces are in pieces.js. Every human-readable word lives in src/content/locales/<lang>.js.
//
// Ids are stable contracts: stored progress and sync data use them. Never rename an id;
// add a new one and keep the old one if a lesson changes meaning. See docs/adding-lessons.md.
import { STEPS, isNoteKey, midiOf, noteKey, parseNoteKey, whiteRange } from "../core/notes.js";
import { PHRASE_LEVELS, phrasePool } from "../core/phrases.js";

export const UNLOCK_PCT = 90;
export const ROUND_SIZE = 20;
export const ROW_LENGTH = 8;

export const KEY_SIGS = {
	G: { fifths: 1, alters: { F: 1 } },
	F: { fifths: -1, alters: { B: -1 } },
	D: { fifths: 2, alters: { F: 1, C: 1 } },
	A: { fifths: 3, alters: { F: 1, C: 1, G: 1 } },
	Bb: { fifths: -2, alters: { B: -1, E: -1 } },
	Eb: { fifths: -3, alters: { B: -1, E: -1, A: -1 } },
};

const onClef = (clef) => (n) => ({ ...n, clef, written: null });
const byMiddleC = (n) => ({ ...n, clef: n.octave >= 4 ? "treble" : "bass", written: null });

const INTERVAL_NAMES = ["second", "third", "fourth", "fifth"];

/**
 * Two notes at once, a second to a fifth apart, between C4 and C5: [{ key, answer, notes }].
 * F to B is left out: it is a fourth by its letters but sounds like no other fourth.
 */
function intervalPool() {
	const whites = whiteRange("C4", "C5").map(onClef("treble"));
	const out = [];
	for (let i = 0; i < whites.length; i++)
		for (let size = 1; size <= 4 && i + size < whites.length; size++) {
			const notes = [whites[i], whites[i + size]];
			if (notes[0].step === "F" && notes[1].step === "B") continue;
			out.push({ key: `${INTERVAL_NAMES[size - 1]}-${notes[0].step}`, answer: INTERVAL_NAMES[size - 1], notes });
		}
	return out;
}

/** The six major and minor triads on white keys, root position: [{ key, answer, root, quality, notes }]. */
function triadPool() {
	const whites = whiteRange("C4", "E5").map(onClef("treble"));
	return ["C", "D", "E", "F", "G", "A"].map((root, i) => {
		const notes = [whites[i], whites[i + 2], whites[i + 4]];
		const quality = midiOf(notes[1]) - midiOf(notes[0]) === 4 ? "major" : "minor";
		return { key: `triad-${root}`, answer: `triad-${root}`, root, quality, notes };
	});
}

/**
 * Pitch lessons in teaching order.
 * staff: "treble" | "bass" | "grand" | null (key-name lesson, no staff)
 * pool(keySig) -> notes drilled; example() -> notes shown with names on the guide page;
 * highlight: pitch classes marked on the keyboard in the guide (key-name lesson).
 * worked: the note read step by step in the "Example" walk-through (guide and practice pages);
 *   it must be in the pool (for keysig: with the example key signature).
 * modes: which exercise modes the lesson offers.
 * harmony: "interval" | "chord": pool items are several notes played together
 *   ({ key, answer, notes }); in name mode the answer is the interval or chord. No worked note.
 */
export const PITCH_LESSONS = [
	{
		id: "keys",
		staff: null,
		modes: ["single", "ear"],
		highlight: [0, 5],
		range: ["C3", "B5"],
		pool: () => STEPS.map((step) => ({ step, alter: 0, octave: null, clef: null, written: null })),
	},
	{
		id: "treble-c4-g4",
		staff: "treble",
		modes: ["single", "row", "ear", "name"],
		range: ["C3", "B5"],
		worked: { step: "E", alter: 0, octave: 4, clef: "treble", written: null },
		pool: () => whiteRange("C4", "G4").map(onClef("treble")),
	},
	{
		id: "treble-c4-c5",
		staff: "treble",
		modes: ["single", "row", "ear", "name"],
		range: ["C3", "B5"],
		worked: { step: "A", alter: 0, octave: 4, clef: "treble", written: null },
		pool: () => whiteRange("C4", "C5").map(onClef("treble")),
	},
	{
		id: "treble-c4-g5",
		staff: "treble",
		modes: ["single", "row", "ear", "name"],
		range: ["C4", "B6"],
		worked: { step: "D", alter: 0, octave: 5, clef: "treble", written: null },
		pool: () => whiteRange("C4", "G5").map(onClef("treble")),
		example: () => whiteRange("E4", "G5").map(onClef("treble")),
	},
	{
		id: "bass-c3-c4",
		staff: "bass",
		modes: ["single", "row", "ear", "name"],
		range: ["C2", "B4"],
		worked: { step: "E", alter: 0, octave: 3, clef: "bass", written: null },
		pool: () => whiteRange("C3", "C4").map(onClef("bass")),
	},
	{
		id: "bass-f2-c4",
		staff: "bass",
		modes: ["single", "row", "ear", "name"],
		range: ["C2", "B4"],
		worked: { step: "F", alter: 0, octave: 2, clef: "bass", written: null },
		pool: () => whiteRange("F2", "C4").map(onClef("bass")),
		example: () => whiteRange("F2", "B3").map(onClef("bass")),
	},
	{
		id: "landmarks",
		staff: "grand",
		modes: ["single", "row", "name"],
		range: ["C3", "B5"],
		worked: { step: "G", alter: 0, octave: 4, clef: "treble", written: null },
		// Five notes to know by sight; every other note is a few steps from one of them.
		pool: () => ["C3", "F3", "C4", "G4", "C5"].map((k) => byMiddleC(parseNoteKey(k))),
	},
	{
		id: "grand",
		staff: "grand",
		modes: ["single", "row", "ear", "name"],
		range: ["C2", "B5"],
		worked: { step: "C", alter: 0, octave: 4, clef: "treble", written: null },
		pool: () => whiteRange("F2", "G5").map(byMiddleC),
		example: () => [...whiteRange("C3", "B3").map(onClef("bass")), ...whiteRange("C4", "C5").map(onClef("treble"))],
	},
	{
		id: "ledger",
		staff: "grand",
		modes: ["single", "row", "name"],
		range: ["C2", "B6"],
		worked: { step: "A", alter: 0, octave: 5, clef: "treble", written: null },
		pool: () => [
			...whiteRange("A5", "E6").map(onClef("treble")),
			...whiteRange("A3", "C4").map(onClef("treble")),
			...whiteRange("C2", "F2").map(onClef("bass")),
			...whiteRange("C4", "E4").map(onClef("bass")),
		],
		example: () => [
			...whiteRange("A3", "C4").map(onClef("treble")),
			...whiteRange("A5", "C6").map(onClef("treble")),
			...whiteRange("C2", "E2").reverse().map(onClef("bass")),
		],
	},
	{
		id: "accidentals",
		staff: "treble",
		modes: ["single", "row", "name"],
		range: ["C3", "B5"],
		worked: { step: "F", alter: 1, octave: 4, clef: "treble", written: 1 },
		pool: () => {
			const out = whiteRange("C4", "C5").map(onClef("treble"));
			for (const n of whiteRange("C4", "B4")) {
				if (n.step !== "E" && n.step !== "B") out.push({ ...n, alter: 1, clef: "treble", written: 1 });
				if (n.step !== "C" && n.step !== "F") out.push({ ...n, alter: -1, clef: "treble", written: -1 });
			}
			return out;
		},
		example: () => [
			{ step: "F", alter: 0, octave: 4, clef: "treble", written: null },
			{ step: "F", alter: 1, octave: 4, clef: "treble", written: 1 },
			{ step: "G", alter: -1, octave: 4, clef: "treble", written: -1 },
			{ step: "E", alter: 0, octave: 4, clef: "treble", written: null },
			{ step: "E", alter: -1, octave: 4, clef: "treble", written: -1 },
			{ step: "B", alter: -1, octave: 4, clef: "treble", written: -1 },
		],
	},
	{
		id: "keysig",
		staff: "treble",
		modes: ["single", "row", "name"],
		range: ["C3", "B5"],
		keySigs: ["G", "F", "D"],
		exampleKeySig: "G",
		worked: { step: "F", alter: 1, octave: 4, clef: "treble", written: null },
		pool: (keySig) => {
			const alters = KEY_SIGS[keySig]?.alters ?? {};
			return whiteRange("C4", "C5").map((n) => ({ ...n, alter: alters[n.step] ?? 0, clef: "treble", written: null }));
		},
		example: () => whiteRange("C4", "C5").map((n) => ({ ...n, alter: n.step === "F" ? 1 : 0, clef: "treble", written: null })),
	},
	{
		id: "intervals",
		staff: "treble",
		harmony: "interval",
		modes: ["single", "name"],
		range: ["C4", "B4"],
		pool: () => intervalPool(),
		example: () => ["second", "third", "fourth", "fifth"].map((answer) => intervalPool().find((t) => t.answer === answer)),
	},
	{
		id: "triads",
		staff: "treble",
		harmony: "chord",
		modes: ["single", "name"],
		range: ["C4", "E5"],
		pool: () => triadPool(),
		example: () => triadPool(),
	},
];

/**
 * Rhythm lessons. Quizzes are untimed (the conforming alternative for timing-based play);
 * "tap" plays patterns against a metronome and is optional.
 */
export const RHYTHM_LESSONS = [
	{
		id: "rhythm-values",
		kind: "quiz",
		modes: ["quiz"],
		// value -> beats in 4/4
		items: [
			{ value: "w", beats: 4 },
			{ value: "hd", beats: 3 },
			{ value: "h", beats: 2 },
			{ value: "q", beats: 1 },
			{ value: "e", beats: 0.5 },
		],
		answers: [4, 3, 2, 1, 0.5],
	},
	{
		id: "rhythm-rests",
		kind: "quiz",
		modes: ["quiz"],
		items: [
			{ rest: true, value: "w", beats: 4 },
			{ rest: true, value: "h", beats: 2 },
			{ rest: true, value: "q", beats: 1 },
			{ rest: true, value: "e", beats: 0.5 },
		],
		answers: [4, 2, 1, 0.5],
	},
	{
		id: "rhythm-meter",
		kind: "meter",
		modes: ["quiz"],
		// Bars with one or more beats missing; the answer is beats missing.
		bars: [
			{ time: [4, 4], melody: "B4h B4q", missing: 1 },
			{ time: [4, 4], melody: "B4q B4q", missing: 2 },
			{ time: [4, 4], melody: "B4q", missing: 3 },
			{ time: [4, 4], melody: "B4hd", missing: 1 },
			{ time: [4, 4], melody: "B4e B4e B4q", missing: 2 },
			{ time: [3, 4], melody: "B4q B4q", missing: 1 },
			{ time: [3, 4], melody: "B4q", missing: 2 },
			{ time: [3, 4], melody: "B4e B4e B4q", missing: 1 },
			{ time: [4, 4], melody: "B4q B4e B4e B4q", missing: 1 },
			{ time: [3, 4], melody: "B4h", missing: 1 },
		],
		answers: [1, 2, 3],
	},
	{
		id: "rhythm-play",
		kind: "tap",
		modes: ["tap"],
		patterns: [
			"B4q B4q B4q B4q",
			"B4h B4h",
			"B4h B4q B4q",
			"B4q B4q B4h",
			"B4w",
			"B4hd B4q",
			"B4e B4e B4q B4q B4q",
			"B4q B4e B4e B4h",
			"B4q rq B4q rq",
			"B4e B4e B4e B4e B4h",
		],
	},
];

/** Beats (quarter notes) in one bar of a time signature, e.g. [3, 4] -> 3, [6, 8] -> 3. */
export function barBeats(time) {
	return (time[0] * 4) / time[1];
}

/** Progress id for free practice (any clef, range and key signature the user chooses). */
export const FREE_ID = "free";

/** Progress ids for phrase training, one per level (mode "row"). */
export const PHRASE_IDS = Object.keys(PHRASE_LEVELS).map((level) => `phrases-${level}`);

/** Progress id for the review of weak notes (src/core/plan.js picks them). */
export const REVIEW_ID = "review";

/** Key-signature alterations for a number of fifths (-1 = F major, 1 = G major, 2 = D major). */
export function altersFor(fifths) {
	const sharps = ["F", "C", "G", "D", "A", "E", "B"];
	const flats = ["B", "E", "A", "D", "G", "C", "F"];
	const out = {};
	if (fifths > 0) for (const s of sharps.slice(0, fifths)) out[s] = 1;
	if (fifths < 0) for (const s of flats.slice(0, -fifths)) out[s] = -1;
	return out;
}

// ---- free practice ---------------------------------------------------------------------
const FREE_LIMITS = { treble: ["A3", "E6"], bass: ["C2", "E4"], grand: ["C2", "E6"] };
const FREE_DEFAULTS = { treble: ["C4", "G5"], bass: ["F2", "C4"], grand: ["F2", "G5"] };
export const FREE_MODES = ["single", "row", "ear", "name"];

/**
 * Normalize a free-practice configuration (from settings or the URL):
 * { clef: "treble"|"bass"|"grand", low, high: white-key note keys ("C4"), fifths: -3..3,
 *   accidentals: boolean, mode }. Anything invalid falls back to a sensible default.
 */
export function freeConfig(raw = {}) {
	const clef = ["treble", "bass", "grand"].includes(raw.clef) ? raw.clef : "treble";
	const [minKey, maxKey] = FREE_LIMITS[clef];
	const min = midiOf(parseNoteKey(minKey));
	const max = midiOf(parseNoteKey(maxKey));
	const white = (k) => typeof k === "string" && /^[A-G]\d$/.test(k) && isNoteKey(k);
	let low = white(raw.low) ? raw.low : FREE_DEFAULTS[clef][0];
	let high = white(raw.high) ? raw.high : FREE_DEFAULTS[clef][1];
	const lm = midiOf(parseNoteKey(low));
	const hm = midiOf(parseNoteKey(high));
	if (lm < min || hm > max || whiteRange(low, high).length < 3) [low, high] = FREE_DEFAULTS[clef];
	const fifths = Number.isInteger(raw.fifths) && raw.fifths >= -3 && raw.fifths <= 3 ? raw.fifths : 0;
	const mode = FREE_MODES.includes(raw.mode) ? raw.mode : "single";
	return { clef, low, high, fifths, accidentals: raw.accidentals === true, mode };
}

/** White keys selectable for a clef in free practice (note keys, low to high). */
export function freeRangeKeys(clef) {
	const [a, b] = FREE_LIMITS[clef] ?? FREE_LIMITS.treble;
	return whiteRange(a, b).map((n) => `${n.step}${n.octave}`);
}

/** The key signature name in KEY_SIGS for a number of fifths (null for C major). */
export function keySigFor(fifths) {
	return Object.keys(KEY_SIGS).find((k) => KEY_SIGS[k].fifths === fifths) ?? null;
}

/** A lesson object for practice.js built from a free-practice configuration. */
export function freeLesson(raw) {
	const cfg = freeConfig(raw);
	const sig = keySigFor(cfg.fifths);
	const alters = sig ? KEY_SIGS[sig].alters : {};
	const lowOct = parseNoteKey(cfg.low).octave;
	const highOct = parseNoteKey(cfg.high).octave;
	return {
		id: FREE_ID,
		free: cfg,
		staff: cfg.clef,
		modes: FREE_MODES,
		range: [`C${lowOct}`, `B${highOct}`],
		keySigs: sig ? [sig] : null,
		pool: () => {
			const place = cfg.clef === "grand" ? byMiddleC : onClef(cfg.clef);
			const out = [];
			for (const n of whiteRange(cfg.low, cfg.high)) {
				const inKey = { ...place(n), alter: alters[n.step] ?? 0 };
				out.push(inKey);
				if (!cfg.accidentals) continue;
				for (const alter of [inKey.alter + 1, inKey.alter - 1]) {
					if (alter > 1 || alter < -1) continue;
					// E sharp, B sharp, F flat and C flat are left out: beginners meet them rarely.
					if ((alter === 1 && (n.step === "E" || n.step === "B")) || (alter === -1 && (n.step === "F" || n.step === "C"))) continue;
					out.push({ ...inKey, alter, written: alter });
				}
			}
			return out;
		},
	};
}

// ---- review ------------------------------------------------------------------------------
/** A lesson object for practice.js from the notes reviewNotes() picked (src/core/plan.js). */
export function reviewLesson(notes) {
	const clefs = new Set(notes.map((n) => n.clef));
	const midis = notes.map(midiOf);
	const octave = (m) => Math.floor(m / 12) - 1;
	return {
		id: REVIEW_ID,
		staff: clefs.size > 1 ? "grand" : [...clefs][0],
		modes: ["single", "row", "name"],
		range: [`C${octave(Math.min(...midis))}`, `B${octave(Math.max(...midis))}`],
		pool: () => notes,
	};
}

// ---- phrase training ---------------------------------------------------------------------
const PHRASE_KEYBOARD = { treble: ["C4", "B5"], bass: ["C2", "B4"], grand: ["C3", "B5"] };

/**
 * A lesson-like object for the drill (src/pages/practice.js) in row mode: each row is a
 * generated phrase (src/core/phrases.js) instead of random notes.
 */
export function phraseLesson(level, clef = null) {
	const lv = PHRASE_LEVELS[level] ? Number(level) : 1;
	const staff = clef && PHRASE_LEVELS[lv].ranges[clef] ? clef : Object.keys(PHRASE_LEVELS[lv].ranges)[0];
	return {
		id: `phrases-${lv}`,
		staff,
		modes: ["row"],
		range: PHRASE_KEYBOARD[staff],
		phrase: { level: lv, clef: staff },
		keySigs: null,
		pool: () => phrasePool(lv, staff).map((n) => ({ ...n, key: noteKey(n.step, n.alter, n.octave) })),
	};
}
