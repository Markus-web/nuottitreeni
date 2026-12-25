// Time and key signatures in Standard MIDI Files (src/core/smf.js).
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSmf } from "../../src/core/smf.js";

function smf(track) {
	const head = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0, 0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, track.length];
	return new Uint8Array([...head, ...track]);
}

test("time and key signatures are read, bad ones ignored", () => {
	const p = parseSmf(smf([0, 0xff, 0x58, 4, 6, 3, 24, 8, 0, 0xff, 0x59, 2, 0xfd, 0, 0, 0xff, 0x58, 4, 0, 2, 24, 8, 0, 0xff, 0x59, 2, 9, 0, 0, 0xff, 0x2f, 0]));
	assert.deepEqual(p.times, [{ tick: 0, beats: 6, unit: 8 }]);
	assert.deepEqual(p.keys, [{ tick: 0, fifths: -3 }]);
});
