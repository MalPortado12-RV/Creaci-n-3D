// node --test videos/christmas-blink-tiles/timeline.test.js   (after music.py has written generated/)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeTimeline } from './timeline.js';
const T = makeTimeline(JSON.parse(readFileSync(new URL('./generated/chart.json', import.meta.url))));
const sides = e => e.side === 'B' ? ['L', 'R'] : [e.side];

test('every note finds its eyelid fully shut on the beat and through its hold', () => {
  for (const e of T.notes) for (const k of sides(e)) for (const t of [e.t, e.t + e.hold / 2, e.t + e.hold]) assert.ok(T.lid(k, t) > .99, `${k} at ${t}`);
});
test('the eye reopens clearly between consecutive notes on the same side', () => {
  for (const k of 'LR') { const own = T.notes.filter(e => sides(e).includes(k)); for (let i = 1; i < own.length; i++) { const a = own[i - 1].t + own[i - 1].hold, b = own[i].t; let low = 1; for (let t = a; t < b; t += .004) low = Math.min(low, T.lid(k, t)); assert.ok(low < .05, `${k} stays shut ${a}-${b}: ${low}`); } }
});
test('a single-side note leaves the other eye open unless it has its own note', () => {
  for (const e of T.notes) if (e.side !== 'B') { const o = e.side === 'L' ? 'R' : 'L'; if (!T.notes.some(n => sides(n).includes(o) && n.t - .32 < e.t && n.t + n.hold + .25 > e.t)) assert.equal(T.lid(o, e.t), 0); }
});
