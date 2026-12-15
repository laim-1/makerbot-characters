// sunflower_goggles — "Sunflower Mage" click move: staff raise + spell cast with petal-head spin and glow pulse.
// Single rigid mesh (no bones), so the staff raise and petal spin are carried by whole-body motion:
// anticipation crouch -> rise/stretch leaning back (staff lifts) -> cast: full 360° spin with stretch + golden glow bursts
// -> landing squash with overshoot -> settle. ~1.5 s.
import { kf, win, bump } from '../../js/anim.js';
const TAU = Math.PI * 2, S = Math.sin;

export const move = {
  dur: 1.5,
  // anticipation dip (0-.14), rise (.14-.36), held high during cast, small cast hop (.42-.62), land (.72), settle
  y:  kf([[0,0],[.08,0],[.16,.0],[.34,.09],[.44,.11],[.56,.13],[.66,.05],[.74,0],[.84,0],[1,0]]),
  // crouch squash, stretch on the rise, extra stretch at cast peak, landing squash, rebound overshoot, settle
  sy: kf([[0,0],[.12,-.16],[.24,.04],[.36,.10],[.46,.08],[.56,.12],[.66,-.02],[.75,-.15],[.84,.06],[.92,-.02],[1,0]]),
  // lean back while winding up / raising staff, snap slightly forward on the cast, recover
  rx: kf([[0,0],[.13,-.06],[.26,-.20],[.40,-.22],[.50,.06],[.60,.10],[.72,-.03],[.84,.01],[1,0]]),
  // side tilt: wind-up tilt opposite, then a wobble through the spin
  rz: u => kf([[0,0],[.13,.10],[.28,.06],[.40,0],[1,0]])(u) + .07*S((u-.42)*TAU*2)*win(u,.42,.80,.08),
  // full petal-head spin during the cast, slight overshoot past 2*PI then settle exactly on 2*PI
  ry: kf([[0,0],[.30,0],[.38,-.35],[.46,.4],[.66,TAU-.25],[.74,TAU+.18],[.82,TAU-.06],[.90,TAU+.015],[1,TAU]]),
  // small backward drift on anticipation, forward on cast
  z:  kf([[0,0],[.14,-.03],[.30,-.01],[.50,.04],[.70,.01],[1,0]]),
  events: [
    [.14, c => c.puff(c.p, { n: 4, size: .16 })],                                   // crouch dust
    [.46, c => c.spark(c.p, .92, { color: '#ffd23f', n: 26, spread: .45, up: .8, size: .10, life: 1.1 })], // staff glow pulse
    [.56, c => c.spark(c.p, .95, { color: '#fff3b0', n: 18, spread: .55, up: .5, size: .08, life: 1.2 })], // second pulse
    [.64, c => { c.spark(c.p, .75, { color: '#ffb703', n: 22, spread: .6, up: .3, size: .07, life: 1.0 }); c.shake(.035); }], // release
    [.75, c => c.puff(c.p, { n: 8, size: .22 })],                                  // landing dust
  ],
};
export default move;
