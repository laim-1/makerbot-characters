// ginger_root click move: big sip from the bottle -> tipsy wobble -> happy bounce.
// Channels are functions u=>number, u in 0..1. Every channel is 0 at u=0 and u=1.
import { kf, win, bump } from '../../js/anim.js';

// ---- timing (u) ----
// 0.00-0.11  anticipation: small dip/squash, lean toward the bottle (viewer's left), turn slightly toward it
// 0.11-0.22  bottle comes up: swing back into a head-back lean (slight overshoot)
// 0.22-0.38  drinking: hold the lean, three gulp pulses (body bobs up a touch with each swallow)
// 0.38-0.46  bottle lowered, head comes forward with a small overshoot
// 0.44-0.70  tipsy wobble: side-to-side tilt + sway, ~2.5 cycles, amplitude decaying
// 0.68-0.77  squash anticipation for the hop
// 0.77-0.90  happy hop, stretched in the air
// 0.90-0.95  landing squash
// 0.95-1.00  small settle overshoot back to rest

const gulp = u => bump(u, .225, .275) + bump(u, .28, .33) + bump(u, .335, .385);

// tipsy wobble: decaying oscillation inside a smooth window
const wob = u => {
  if (u <= .44 || u >= .71) return 0;
  const s = (u - .44) / (.71 - .44);
  return Math.sin(2 * Math.PI * 2.5 * s) * Math.exp(-2.2 * s) * win(u, .44, .71, .05);
};

const rxBase = kf([
  [0, 0], [.06, -.05], [.11, -.07], [.17, .10], [.225, .27], [.30, .25], [.38, .26],
  [.43, -.04], [.47, .0], [.70, 0], [.75, -.05], [.83, .04], [.905, -.03], [1, 0],
]);

const syBase = kf([
  [0, 0], [.06, -.045], [.11, -.06], [.17, .0], [.225, .03], [.38, .02], [.44, -.02], [.48, 0],
  [.68, 0], [.745, -.13], [.80, .06], [.84, .07], [.885, .02], [.915, -.15], [.955, .035], [.985, -.006], [1, 0],
]);

export const move = {
  dur: 1.5,
  y: u => .012 * gulp(u)
        + kf([[0, 0], [.70, 0], [.755, 0], [.835, .17], [.90, 0], [1, 0]])(u),
  sy: u => syBase(u) + .028 * gulp(u),
  rx: u => rxBase(u) + .035 * gulp(u),
  ry: kf([[0, 0], [.06, -.10], [.11, -.14], [.22, .06], [.38, .04], [.45, 0], [1, 0]]),
  rz: u => kf([[0, 0], [.06, .07], [.11, .10], [.18, .02], [.24, -.03], [.38, -.02], [.44, 0], [1, 0]])(u)
         + .17 * wob(u),
  x: u => kf([[0, 0], [.07, -.015], [.11, -.02], [.20, 0], [1, 0]])(u) + .035 * wob(u),
  z: kf([[0, 0], [.11, -.01], [.225, -.025], [.38, -.02], [.45, 0], [1, 0]]),
  flip: u => 0,
  events: [
    // first swallow: a tiny warm glint by the bottle
    [.25, c => c.spark(c.p, .55, { color: '#ffe08a', n: 4, spread: .18, size: .05, speed: .6, up: .5, life: .6 })],
    // take-off of the happy hop
    [.79, c => c.spark(c.p, .55, { color: '#ffd23f', n: 14, spread: .38, up: .9, size: .07 })],
    // top of the hop
    [.835, c => c.spark(c.p, .95, { color: '#fff1b8', n: 10, spread: .45, up: .6, size: .06, life: 1.0 })],
    // landing
    [.905, c => { c.puff(c.p, { n: 7, color: '#e9d3a6', size: .2, speed: .7 }); c.spark(c.p, .08, { color: '#f4a93a', n: 6, spread: .3, speed: .9 }); c.shake(.035); }],
  ],
};
export default move;
