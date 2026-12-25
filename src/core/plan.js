// Today's practice plan and the weak-note review (pure functions over the aggregated
// progress from src/core/progress.js). Callers pass `now`; nothing here reads the clock
// or the DOM.
//
// reviewNotes: the pool notes of the staff lessons, weakest first (miss rate, then slow
// answers). Correct answers stored under the "review" lesson make a note less weak.
// todayPlan: at most one item per area, in the order review, lesson, phrases, piece.

import { localDay } from "./progress.js";
import { noteKey } from "./notes.js";

/**
 * The notes to review next: every pool note of the staff lessons that has been practised,
 * weakest first. Key-signature lessons and key-name lessons (no staff) are left out, and
 * the same note on two staffs counts twice. Returns the pool note objects themselves, at
 * most `limit` of them.
 */
export function reviewNotes(agg, lessons, { limit = Infinity } = {}) {
	const entries = [];
	const byKey = new Map();
	for (const lesson of lessons) {
		if (!lesson.staff || lesson.keySigs) continue;
		const modes = Object.values(agg.lessons?.[lesson.id] ?? {});
		for (const note of lesson.pool()) {
			const key = noteKey(note.step, note.alter, note.octave);
			let a = 0;
			let w = 0;
			let medianMs = 0;
			for (const mode of modes) {
				const n = mode.notes?.[key];
				if (!n) continue;
				a += n.a ?? 0;
				w += n.w ?? 0;
				medianMs = Math.max(medianMs, n.medianMs ?? 0);
			}
			if (a === 0) continue;
			const merge = `${key}|${note.clef ?? ""}`;
			const existing = byKey.get(merge);
			if (existing) {
				existing.a += a;
				existing.w += w;
				existing.medianMs = Math.max(existing.medianMs, medianMs);
				continue;
			}
			const entry = { note, key, a, w, medianMs };
			byKey.set(merge, entry);
			entries.push(entry);
		}
	}
	// Correct answers in the review lesson are added to every entry with the same key.
	for (const mode of Object.values(agg.lessons?.review ?? {})) {
		for (const [key, n] of Object.entries(mode.notes ?? {}))
			for (const entry of entries)
				if (entry.key === key) {
					entry.a += n.a ?? 0;
					entry.w += n.w ?? 0;
				}
	}
	// Weakness: miss rate (smoothed), plus a little for slow notes.
	const score = (e) => (e.w + 0.5) / (e.a + 2) + Math.min(1, Math.max(0, (e.medianMs - 1500) / 6000)) * 0.3;
	entries.sort((x, y) => score(y) - score(x));
	return entries.slice(0, limit).map((e) => e.note);
}

/**
 * Today's practice items: review, lesson, phrases and piece, in that order, each at most
 * one. `agg` is the aggregated progress, `now` the current time in ms and `passPct` the
 * best score that counts as passed. An item practised today stays in the plan with
 * `done: true`.
 */
export function todayPlan(agg, { lessons, pieces, now, passPct }) {
	const today = localDay(now);
	const isToday = (ms) => typeof ms === "number" && localDay(ms) === today;
	const passed = (id) => (agg.lessons?.[id]?.single?.best ?? 0) >= passPct;
	const out = [];

	// Review: the weak notes from the staff lessons.
	if (reviewNotes(agg, lessons).length > 0) {
		const done = Object.values(agg.lessons?.review ?? {}).some((mode) => isToday(mode.lastAt));
		out.push({ kind: "review", done });
	}

	// Lesson: what was practised today stays; otherwise the first lesson not passed yet.
	const practisedToday = lessons.filter((l) => isToday(agg.lessons?.[l.id]?.single?.lastAt));
	if (practisedToday.length > 0) out.push({ kind: "lesson", id: practisedToday.at(-1).id, done: true });
	else {
		const next = lessons.find((l) => !passed(l.id));
		if (next) out.push({ kind: "lesson", id: next.id, done: false });
	}

	// Phrases: once the first staff lesson is passed, the next phrase level (or today's).
	const firstStaff = lessons.find((l) => l.staff);
	if (firstStaff && passed(firstStaff.id)) {
		const doneLevels = [1, 2, 3, 4].filter((lv) => isToday(agg.lessons?.[`phrases-${lv}`]?.row?.lastAt));
		if (doneLevels.length > 0) out.push({ kind: "phrases", level: Math.max(...doneLevels), done: true });
		else {
			const next = [1, 2, 3, 4].find((lv) => {
				const row = agg.lessons?.[`phrases-${lv}`]?.row;
				return !row || row.best < passPct;
			});
			out.push({ kind: "phrases", level: next ?? 4, done: false });
		}
	}

	// Piece: a piece whose lesson is passed, on the lowest level first; today's piece
	// stays, else the first not clean, else the one played longest ago.
	const eligible = pieces.filter((p) => passed(p.lesson)).sort((a, b) => a.level - b.level);
	if (eligible.length > 0) {
		const played = eligible.find((p) => isToday(agg.pieces?.[p.id]?.lastAt));
		if (played) out.push({ kind: "piece", id: played.id, done: true });
		else {
			const dirty = eligible.find((p) => {
				const s = agg.pieces?.[p.id];
				return !s || !(s.runs > 0 && s.best === 0);
			});
			if (dirty) out.push({ kind: "piece", id: dirty.id, done: false });
			else {
				const oldest = eligible.reduce((x, y) => ((agg.pieces?.[y.id]?.lastAt ?? 0) < (agg.pieces?.[x.id]?.lastAt ?? 0) ? y : x));
				out.push({ kind: "piece", id: oldest.id, done: false });
			}
		}
	}

	return out;
}
