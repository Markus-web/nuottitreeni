// Bars, note values and tempo of an imported MIDI file (src/core/midi-score.js).
import assert from "node:assert/strict";
import { test } from "node:test";
import { barAt, midiSteps, midiView, nearestValue } from "../../src/core/midi-score.js";

const PPQ = 480;
const n = (beat, dur, midi, ch = 0) => ({ tick: beat * PPQ, dur: dur * PPQ, midi, vel: 80, ch });
const file = (notes, extra = {}) => ({ format: 1, ppq: PPQ, tempos: [], times: [], keys: [], tracks: [{ name: "", notes }], ...extra });

test("nearest note value", () => {
	for (const [beats, value] of [[4, "w"], [7, "w"], [3, "hd"], [2, "h"], [1.9, "h"], [1.5, "qd"], [1, "q"], [0.9, "q"], [0.5, "e"], [0.1, "e"]]) assert.equal(nearestValue(beats), value, String(beats));
});

test("bars follow the time signature and its changes", () => {
	const times = [{ tick: 0, beats: 3, unit: 4 }, { tick: 6 * PPQ, beats: 4, unit: 4 }];
	assert.deepEqual([0, 2.5, 3, 5.9, 6, 9.9, 10].map((b) => barAt(b * PPQ, PPQ, times).bar), [1, 1, 2, 2, 3, 3, 4]);
	assert.equal(barAt(7 * PPQ, PPQ, times).beat, 1, "beats from the start of the bar");
	assert.equal(barAt(4 * PPQ, PPQ, []).bar, 2, "4/4 without a time signature");
	assert.equal(barAt(3 * PPQ, PPQ, [{ tick: 0, beats: 6, unit: 8 }]).bar, 2, "a 6/8 bar holds three quarters");
});

test("steps: beats in quarters, durations, chords and hands", () => {
	const { steps, tempo, fifths, time } = midiSteps(file([n(0, 1, 60), n(0, 1, 64), n(1, 2, 62), n(4, 4, 48)], { tempos: [{ tick: 0, us: 750000 }], times: [{ tick: 0, beats: 4, unit: 4 }], keys: [{ tick: 0, fifths: 1 }] }));
	assert.equal(tempo, 80);
	assert.equal(fifths, 1);
	assert.deepEqual(time, [4, 4]);
	assert.deepEqual(steps, [
		{ notes: [{ midi: 60, hand: "right", dur: 1 }, { midi: 64, hand: "right", dur: 1 }], bar: 1, beat: 0, iter: 0 },
		{ notes: [{ midi: 62, hand: "right", dur: 2 }], bar: 1, beat: 1, iter: 1 },
		{ notes: [{ midi: 48, hand: "left", dur: 4 }], bar: 2, beat: 4, iter: 2 },
	]);
});

test("steps: played timing is pulled to the nearest sixteenth, drums are left out", () => {
	const { steps } = midiSteps(file([n(0.02, 0.95, 60), n(0.98, 1, 62), n(1.03, 1, 65), n(1, 1, 36, 9)]));
	assert.deepEqual(steps.map((s) => [s.beat, s.notes.map((x) => x.midi)]), [[0, [60]], [1, [62, 65]]]);
	assert.equal(steps[0].notes[0].dur, 1);
	// Defaults without any meta events.
	const r = midiSteps(file([n(0, 1, 60)]));
	assert.deepEqual([r.tempo, r.fifths, r.time], [120, 0, [4, 4]]);
});

test("steps: with two note tracks the higher one is the right hand, also below middle C", () => {
	const { steps } = midiSteps(file([], { tracks: [{ name: "", notes: [] }, { name: "L", notes: [n(0, 1, 40)] }, { name: "R", notes: [n(0, 1, 55)] }] }));
	assert.deepEqual(steps[0].notes.map((x) => [x.midi, x.hand]), [[40, "left"], [55, "right"]]);
});

test("steps: a file with only drums, or no notes, has no steps", () => {
	assert.deepEqual(midiSteps(file([n(0, 1, 36, 9)])).steps, []);
});

test("view: the current bar and the next, with bar lines, values and signs", () => {
	const score = midiSteps(file([n(0, 1, 60), n(1, 1, 66), n(2, 2, 65), n(4, 4, 50), n(8, 4, 60)], { keys: [{ tick: 0, fifths: 1 }] }));
	const v = midiView(score, 1);
	assert.equal(v.barNumber, 1);
	assert.deepEqual(v.items.map((i) => i.type), ["note", "note", "note", "bar", "note", "bar"]);
	assert.deepEqual(v.items.filter((i) => i.type === "note").map((i) => [i.state, i.value]), [["done", "q"], ["current", "q"], ["", "h"], ["", "w"]]);
	assert.equal(v.items[1].midi, 66, "the current note carries its key");
	assert.equal(v.items[1].notes[0].written, null, "F sharp is in the key signature");
	assert.equal(v.items[2].notes[0].written, 0, "F natural gets a natural sign");
	assert.equal(v.items[4].notes[0].clef, "bass");
	assert.equal(midiView(score, 4).barNumber, 3);
	assert.equal(midiView(score, 4).items.at(-1).type, "final");
	assert.equal(midiView(score, -1).barNumber, 1, "before the start: the first bar");
});

test("view: flat keys spell black keys with flats; a long bar is cut to stay readable", () => {
	const flat = midiSteps(file([n(0, 1, 70), n(1, 1, 61)], { keys: [{ tick: 0, fifths: -1 }] }));
	const v = midiView(flat, 0);
	assert.deepEqual(v.items.filter((i) => i.type === "note").map((i) => [i.notes[0].step, i.notes[0].alter, i.notes[0].written]), [["B", -1, null], ["D", -1, -1]]);
	const busy = midiSteps(file(Array.from({ length: 32 }, (_, i) => n(i * 0.25, 0.25, 60 + (i % 5)))));
	const shown = midiView(busy, 13).items.filter((i) => i.type === "note");
	assert.ok(shown.length <= 12, `${shown.length} notes`);
	assert.equal(shown.filter((i) => i.state === "current").length, 1);
});

test("edge cases: a signature in the middle of a bar starts the next bar, a zero tempo is skipped", () => {
	const times = [{ tick: 0, beats: 4, unit: 4 }, { tick: 200, beats: 3, unit: 4 }];
	assert.equal(barAt(199, 100, times).bar, 1);
	assert.deepEqual(barAt(200, 100, times), { bar: 2, beat: 0 });
	const parsed = { ppq: 100, times: [], keys: [], tracks: [{ notes: [{ tick: 0, dur: 100, midi: 60, ch: 0 }] }] };
	assert.equal(midiSteps({ ...parsed, tempos: [{ tick: 0, us: 0 }] }).tempo, 120);
	assert.equal(midiSteps({ ...parsed, tempos: [{ tick: 0, us: 0 }, { tick: 5, us: 1000000 }] }).tempo, 60);
});
