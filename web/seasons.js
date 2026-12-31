// The time of year the trees are in. It's the date's along the timeline, but a long history goes by faster
// than a year a second, and trees that kept up would flicker: so the year turns no faster than TURN, always
// forwards while the history does, and years that can't be shown are left out (one spring is like another).
// Once the timeline stands still the trees come round to the date's own season, whichever way is nearer.
export const TURN = 0.3; // of a year, in a second
const JUMP = 0.15;       // further along the timeline than this in one step: that's somewhere else, not later on

// a date (seconds) in years, so that .0 is new year and .5 the start of July
export function yearAt(secs) {
  const d = new Date(secs * 1000), y = d.getUTCFullYear(), from = Date.UTC(y, 0);
  return y + (d - from) / (Date.UTC(y + 1, 0) - from);
}

// at(v): the date at v along the timeline, in years. The clock: (v, how many seconds have gone by) -> the
// year the trees are in
export function seasonClock(at) {
  let shown = null, last = 0;
  return (v, dt) => {
    const want = at(v), by = v - last;
    last = v;
    if (shown === null || Math.abs(by) > JUMP || !(dt > 0)) return shown = want;
    const off = want - shown, turns = by > 0 ? Math.floor(off + 1e-6) : by < 0 ? Math.ceil(off - 1e-6) : Math.round(off), left = off - turns;
    return shown = want - left + Math.sign(left) * Math.min(Math.abs(left), dt * TURN);
  };
}
