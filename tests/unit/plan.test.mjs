// Today's practice and the weak-note review (src/core/plan.js).
import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewNotes, todayPlan } from "../../src/core/plan.js";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 25, 12);
const note = (step, octave, clef, written = null, alter = 0) => ({ step, alter, octave, clef, written });
const LESSONS = [
	{ id: "keys", staff: null, pool: () => [note("C", null, null)] },
	{ id: "a", staff: "treble", pool: () => [note("C", 4, "treble"), note("D", 4, "treble"), note("E", 4, "treble")] },
	{ id: "b", staff: "bass", pool: () => [note("C", 4, "bass"), note("B", 3, "bass")] },
	{ id: "sig", staff: "treble", keySigs: ["G"], pool: () => [note("F", 4, "treble", null, 1)] },
];
const PIECES = [
	{ id: "p2", level: 2, lesson: "b" },
	{ id: "p1", level: 1, lesson: "a" },
	{ id: "p0", level: 1, lesson: "a" },
];
const stats = (best, notes = {}, lastAt = NOW - DAY) => ({ single: { rounds: 1, best, last: best, lastAt, notes } });
const agg = (lessons = {}, pieces = {}) => ({ lessons, rhythm: {}, pieces, practice: {} });
const plan = (a) => todayPlan(a, { lessons: LESSONS, pieces: PIECES, now: NOW, passPct: 90 });
const kinds = (a) => plan(a).map((i) => i.kind);

test("review notes: weakest first, only notes already practised, right clef", () => {
	const a = agg({ a: stats(80, { C4: { a: 10, w: 0, medianMs: 1000 }, D4: { a: 10, w: 6, medianMs: 1000 }, E4: { a: 10, w: 0, medianMs: 6000 } }) });
	const out = reviewNotes(a, LESSONS, { limit: 12 });
	assert.deepEqual(out.map((n) => n.step), ["D", "E", "C"], "misses first, then slow notes, then the rest");
	assert.ok(out.every((n) => n.clef === "treble"));
	assert.equal(reviewNotes(a, LESSONS, { limit: 2 }).length, 2);
	assert.deepEqual(reviewNotes(agg(), LESSONS, { limit: 12 }), []);
});

test("review notes: the same key on two staffs is two notes; key-signature and key-name lessons are left out", () => {
	const s = { a: 4, w: 1, medianMs: 1000 };
	const a = agg({ a: stats(90, { C4: s }), b: stats(90, { C4: s }), sig: stats(90, { "F#4": s }), keys: stats(90, { C: s }) });
	const out = reviewNotes(a, LESSONS, { limit: 12 });
	assert.deepEqual(out.map((n) => `${n.step}${n.octave}${n.clef}`).sort(), ["C4bass", "C4treble"]);
});

test("review notes: right answers in the review make a note less weak", () => {
	const lessons = { a: stats(80, { C4: { a: 4, w: 2, medianMs: 1000 }, D4: { a: 4, w: 1, medianMs: 1000 } }) };
	assert.equal(reviewNotes(agg(lessons), LESSONS, { limit: 1 })[0].step, "C");
	lessons.review = stats(100, { C4: { a: 30, w: 0, medianMs: 1000 } });
	assert.equal(reviewNotes(agg(lessons), LESSONS, { limit: 1 })[0].step, "D");
});

test("plan: a new player gets the first lesson only", () => {
	assert.deepEqual(plan(agg()), [{ kind: "lesson", id: "keys", done: false }]);
});

test("plan: review, next lesson, phrases and a piece as the lessons are passed", () => {
	const n = { C4: { a: 5, w: 1, medianMs: 1000 }, D4: { a: 5, w: 0, medianMs: 1000 } };
	// First staff lesson tried but not passed: review its notes and go on with it.
	assert.deepEqual(kinds(agg({ keys: stats(95), a: stats(70, n) })), ["review", "lesson"]);
	const passed = plan(agg({ keys: stats(95), a: stats(90, n) }));
	assert.deepEqual(passed.map((i) => i.kind), ["review", "lesson", "phrases", "piece"]);
	assert.equal(passed[1].id, "b");
	assert.equal(passed[2].level, 1);
	assert.equal(passed[3].id, "p1", "the first piece in catalog order on the lowest level whose lesson is passed");
});

test("plan: a clean piece gives way to the next one, and all lessons passed leaves no lesson", () => {
	const n = { C4: { a: 5, w: 1, medianMs: 1000 } };
	const a = agg(Object.fromEntries(LESSONS.map((l) => [l.id, stats(95, n)])), { p1: { runs: 2, best: 0, lastAt: NOW - DAY } });
	const out = plan(a);
	assert.deepEqual(out.map((i) => i.kind), ["review", "phrases", "piece"]);
	assert.equal(out[2].id, "p0");
	const all = agg(a.lessons, Object.fromEntries(["p0", "p1", "p2"].map((id, i) => [id, { runs: 2, best: 0, lastAt: NOW - (5 - i) * DAY }])));
	assert.equal(plan(all).at(-1).id, "p0", "all clean: the one played longest ago");
});

test("plan: phrase level follows the passed levels and stops at 4", () => {
	const base = { keys: stats(95), a: stats(95) };
	const level = (extra) => plan(agg({ ...base, ...extra })).find((i) => i.kind === "phrases").level;
	const row = (best) => ({ row: { rounds: 1, best, last: best, lastAt: NOW - DAY, notes: {} } });
	assert.equal(level({ "phrases-1": row(95) }), 2);
	assert.equal(level({ "phrases-1": row(95), "phrases-2": row(95), "phrases-3": row(95), "phrases-4": row(95) }), 4);
});

test("plan: what was practised today is done, and stays in the plan", () => {
	const n = { C4: { a: 5, w: 1, medianMs: 1000 } };
	const row = { row: { rounds: 1, best: 95, last: 95, lastAt: NOW - 1000, notes: {} } };
	const a = agg({ keys: stats(95), a: stats(95, n), b: stats(60, n, NOW - 1000), review: stats(80, {}, NOW - 1000), "phrases-1": row }, { p1: { runs: 1, best: 0, lastAt: NOW - 1000 } });
	assert.deepEqual(plan(a), [
		{ kind: "review", done: true },
		{ kind: "lesson", id: "b", done: true },
		{ kind: "phrases", level: 1, done: true },
		{ kind: "piece", id: "p1", done: true },
	]);
	// A lesson passed today is still today's lesson.
	a.lessons.b = stats(95, n, NOW - 1000);
	assert.deepEqual(plan(a)[1], { kind: "lesson", id: "b", done: true });
});
