// Lotus Lady click move: fan flourish + sword twirl spin (~1.5 s)
// Beats: anticipation crouch + lean back (0-.16) -> rise and fan flourish tilt (.16-.36)
//        -> graceful full twirl with a light hop (.34-.80), overshoot past the turn
//        -> settle with a small bounce and sway back to idle (.80-1)
import { kf, win, bump } from '../../js/anim.js';
const TAU = Math.PI * 2, S = Math.sin;

export const move = {
  dur: 1.5,
  sy: kf([[0,0],[.07,-.04],[.15,-.15],[.26,.08],[.36,.03],[.52,.04],[.74,-.02],[.82,-.10],[.90,.05],[.96,-.01],[1,0]]),
  y:  kf([[0,0],[.15,0],[.30,.07],[.40,.05],[.55,.17],[.70,.05],[.80,0],[.88,.03],[.95,0],[1,0]]),
  rx: kf([[0,0],[.08,-.04],[.16,-.13],[.30,.06],[.40,0],[.80,0],[.88,.04],[.96,-.01],[1,0]]),
  ry: kf([[0,0],[.10,.05],[.17,-.38],[.30,-.30],[.40,0],[.56,TAU*.45],[.72,TAU*.95],[.80,TAU+.16],[.88,TAU-.05],[.95,TAU+.01],[1,TAU]]),
  rz: u => -.11*bump(u,.20,.40) + .10*S(u*TAU*1.5)*win(u,.36,.80,.12) + .05*S((u-.80)*TAU*2)*win(u,.80,.99,.05),
  x:  kf([[0,0],[.16,-.02],[.32,.02],[.45,0],[1,0]]),
  events: [
    [.26, c => c.spark(c.p, .45, { color: '#b6f27a', n: 12, spread: .35 })],          // fan opens
    [.55, c => c.spark(c.p, .65, { color: '#ff9fd0', n: 20, spread: .5, up: .6 })],    // mid-twirl petals
    [.80, c => { c.spark(c.p, .10, { color: '#ffd6ea', n: 12, spread: .4 }); c.puff(c.p, { n: 5, size: .18 }); }], // landing
  ],
};
export default move;
