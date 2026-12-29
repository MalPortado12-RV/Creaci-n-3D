// One authority for time: the chart drives scrolling, eyelids, bursts and captions.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const mix = (a, b, k) => a + (b - a) * k;

export function makeTimeline(chart) {
  const s = chart.sections, HZ = 240, n = Math.ceil((chart.duration + 4) * HZ);
  const speedAt = t => {
    let v = mix(14, 16, smooth(s.l1 - 1, s.l1, t));
    v = mix(v, 21, smooth(s.l2 - .6, s.l2 + .4, t));
    v = mix(v, 30, smooth(s.l3 - .3, s.l3 + .3, t));
    v = mix(v, 36, smooth(s.final - .3, s.final + .5, t));
    return mix(v, 2.2, smooth(s.wish, s.wish + 1.4, t));
  };
  const table = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) table[i] = table[i - 1] + speedAt((i - .5) / HZ) / HZ;
  const scroll = t => { const x = clamp(t * HZ, 0, n - 1), i = Math.floor(x); return mix(table[i], table[i + 1], x - i); };

  // Eyelid envelope per side. Lead and release shrink with the gap to the neighbouring note so
  // repeated winks always reopen, and the lid is fully shut exactly on the beat.
  const lids = { L: [], R: [] };
  for (const e of chart.notes) for (const k of e.side === 'B' ? ['L', 'R'] : [e.side]) lids[k].push(e);
  const envelopes = {};
  for (const k of ['L', 'R']) envelopes[k] = lids[k].map((e, i, a) => {
    const end = e.t + e.hold, before = i ? e.t - (a[i - 1].t + a[i - 1].hold) : 9, after = i < a.length - 1 ? a[i + 1].t - end : 9;
    return { t: e.t, end: end + Math.min(.07, after * .2), lead: Math.min(.3, before * .42), out: Math.min(.17, after * .32) };
  });
  const lid = (k, t) => {
    let c = 0;
    for (const e of envelopes[k]) {
      if (t < e.t - e.lead || t > e.end + e.out) continue;
      c = Math.max(c, t < e.t ? smooth(e.t - e.lead, e.t, t) : t <= e.end ? 1 : 1 - smooth(e.end, e.end + e.out, t));
    }
    return c;
  };
  const last = (list, t, get = x => x) => { let r = -9; for (const x of list) { const v = get(x); if (v <= t) r = v; else break; } return r; };
  const beat = t => Math.exp(-(t - last(chart.kicks, t)) * 9);
  return { ...chart, s, scroll, speedAt, lid, beat, combo: t => chart.notes.filter(e => e.t <= t).length };
}
