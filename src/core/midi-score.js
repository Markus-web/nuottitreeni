// Turns a parsed MIDI file (parseSmf in smf.js) into practice steps and staff items for
// renderStaff: bars from the time signatures, note values, hands and key signature. Pure.
import { altersFor } from "../content/catalog.js";
import { spellMidi } from "./notes.js";
import { BEATS } from "./notation.js";

const WINDOW = 12; // at most this many steps are shown, so a dense bar stays readable

/** Value name (w hd h qd q e) whose length in BEATS is nearest to beats; ties go to the longer one. */
export function nearestValue(beats) {
	let best = "w";
	let bestDiff = Infinity;
	for (const [value, len] of Object.entries(BEATS)) {
		const diff = Math.abs(len - beats);
		if (diff < bestDiff || (diff === bestDiff && len > BEATS[best])) {
			best = value;
			bestDiff = diff;
		}
	}
	return best;
}

/**
 * Bar and beat at a tick. Bars count from 1; beat is quarters from the start of the bar.
 * Before the first time signature 4/4 applies; a bar holds beats * 4 / unit quarters and a
 * new signature starts a new bar at its tick.
 */
export function barAt(tick, ppq, times) {
	const q = tick / ppq;
	let beats = 4;
	let unit = 4;
	let regionStart = 0; // quarters where the current signature region starts
	let barsBefore = 0; // bars before the region; one cut short by the new signature counts too
	let i = 0;
	while (i < times.length && times[i].tick <= tick) {
		const sig = times[i++];
		barsBefore += Math.ceil((sig.tick / ppq - regionStart) / ((beats * 4) / unit) - 1e-6);
		regionStart = sig.tick / ppq;
		beats = sig.beats;
		unit = sig.unit;
	}
	const barLen = (beats * 4) / unit;
	const inRegion = q - regionStart;
	const barsInRegion = Math.floor(inRegion / barLen);
	return { bar: barsBefore + barsInRegion + 1, beat: inRegion - barsInRegion * barLen };
}

/**
 * Practice steps for an imported MIDI file: { steps, tempo, fifths, time }.
 * Drums (channel 9) are left out; starts and durations are rounded to the nearest sixteenth,
 * durations at least 0.25. Notes with the same rounded start form one step, ordered by midi,
 * each midi once (the longest duration kept). Hands: with two or more note tracks the track
 * with the highest average pitch is "right" and the rest "left"; with one track midi >= 60
 * is "right". tempo is the first tempo event in BPM (120 without), fifths the first key
 * signature (0 without), time the first time signature ([4, 4] without).
 */
export function midiSteps(parsed) {
	const { ppq, tracks, tempos, times, keys } = parsed;
	const noteTracks = [];
	for (const t of tracks) {
		const notes = t.notes.filter((x) => x.ch !== 9);
		if (notes.length) noteTracks.push({ notes });
	}
	let handOf = null;
	if (noteTracks.length >= 2) {
		const avg = noteTracks.map((t) => t.notes.reduce((a, x) => a + x.midi, 0) / t.notes.length);
		const right = noteTracks[avg.indexOf(Math.max(...avg))];
		handOf = (t) => (t === right ? "right" : "left");
	}
	const first = tempos.find((x) => x.us > 0);
	const all = [];
	for (const t of noteTracks)
		for (const x of t.notes)
			all.push({
				start: Math.round((x.tick / ppq) * 4) / 4,
				dur: Math.max(0.25, Math.round((x.dur / ppq) * 4) / 4),
				midi: x.midi,
				hand: handOf ? handOf(t) : x.midi >= 60 ? "right" : "left",
			});
	all.sort((a, b) => a.start - b.start || a.midi - b.midi);
	const steps = [];
	for (const x of all) {
		const last = steps[steps.length - 1];
		if (last && last.beat === x.start) {
			const same = last.notes.find((n) => n.midi === x.midi);
			if (same) same.dur = Math.max(same.dur, x.dur);
			else last.notes.push({ midi: x.midi, hand: x.hand, dur: x.dur });
		} else steps.push({ notes: [{ midi: x.midi, hand: x.hand, dur: x.dur }], beat: x.start });
	}
	steps.forEach((s, i) => {
		s.iter = i;
		s.bar = barAt(Math.round(s.beat * ppq), ppq, times).bar;
	});
	return {
		steps,
		tempo: first ? Math.round(60000000 / first.us) : 120,
		fifths: keys.length ? keys[0].fifths : 0,
		time: times.length ? [times[0].beats, times[0].unit] : [4, 4],
	};
}

/**
 * Staff items for renderStaff around step `current`: the steps of its bar and of the next bar
 * that has steps, at most WINDOW of them (a longer bar is cut to a window of WINDOW steps that
 * contains current). state is "done" before current, "current" at it and "" after; with
 * current < 0 every state is "". Returns { items, barNumber }, the bar of the first shown step.
 */
export function midiView(score, current) {
	const { steps, fifths } = score;
	if (!steps.length) return { items: [], barNumber: 1 };
	const cur = Math.min(Math.max(0, current), steps.length - 1);
	const curStep = steps[cur];
	let shown = steps.filter((s) => s.bar === curStep.bar);
	const next = steps.find((s) => s.bar > curStep.bar);
	if (next) shown = shown.concat(steps.filter((s) => s.bar === next.bar));
	if (shown.length > WINDOW) shown = steps.filter((s) => s.bar === curStep.bar);
	if (shown.length > WINDOW) {
		const block = Math.floor(shown.indexOf(curStep) / WINDOW);
		shown = shown.slice(block * WINDOW, (block + 1) * WINDOW);
	}
	const alters = altersFor(fifths);
	const items = [];
	let prevBar = null;
	for (const s of shown) {
		if (prevBar !== null && s.bar !== prevBar) items.push({ type: "bar" });
		prevBar = s.bar;
		items.push({
			type: "note",
			value: nearestValue(Math.max(...s.notes.map((x) => x.dur))),
			state: current < 0 ? "" : s.iter < cur ? "done" : s.iter === cur ? "current" : "",
			midi: current >= 0 && s.iter === cur ? s.notes[0].midi : undefined,
			notes: s.notes.map((x) => {
				const sp = spellMidi(x.midi, fifths < 0 ? "flat" : "sharp");
				return {
					step: sp.step,
					alter: sp.alter,
					octave: sp.octave,
					clef: x.midi >= 60 ? "treble" : "bass",
					written: sp.alter === (alters[sp.step] ?? 0) ? null : sp.alter,
					value: nearestValue(x.dur),
				};
			}),
		});
	}
	if (prevBar !== null) items.push(shown[shown.length - 1] === steps[steps.length - 1] ? { type: "final" } : { type: "bar" });
	return { items, barNumber: shown[0].bar };
}
