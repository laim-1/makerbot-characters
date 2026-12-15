// Bok Choy Spearman click move: guard -> anticipation (pull back, crouch, coil) -> spear twirl (full spin) -> lunge thrust -> settle -> guard
import { kf, bump } from '../../js/anim.js';
const TAU = Math.PI * 2;

export const move = {
  dur: 1.55,
  // small hop during the twirl, tiny landing dip
  y:  kf([[0,0],[.2,0],[.32,.07],[.44,.02],[.5,0],[.8,0],[.9,-.008],[1,0]]),
  // crouch anticipation, stretch on the spin, compress on the thrust, rebound, settle
  sy: kf([[0,0],[.18,-.13],[.3,.07],[.44,-.02],[.56,-.08],[.66,.06],[.8,-.04],[.92,.01],[1,0]]),
  // lean back to wind up, lean hard forward into the thrust, slight overshoot back, guard
  rx: kf([[0,0],[.18,-.15],[.3,-.04],[.46,0],[.58,.26],[.7,.18],[.84,-.05],[.94,.01],[1,0]]),
  // coil the opposite way, full twirl ending exactly one turn later, small counter-twist on the lunge
  ry: u => kf([[0,0],[.17,-.45],[.3,1.6],[.44,TAU],[.56,TAU-.28],[.72,TAU+.08],[.88,TAU-.02],[1,TAU]])(u),
  // side tilt while coiling / lunging
  rz: kf([[0,0],[.17,.1],[.32,-.06],[.46,0],[.58,-.1],[.74,.04],[.9,-.01],[1,0]]),
  // step back in anticipation, drive forward on the thrust (overshoot), ease back to guard
  z:  kf([[0,0],[.18,-.08],[.32,-.04],[.46,-.02],[.58,.3],[.68,.27],[.84,.04],[.94,-.01],[1,0]]),
  x:  kf([[0,0],[.18,-.02],[.46,0],[.58,.03],[.8,0],[1,0]]),
  events: [
    [.30, c => c.spark(c.p, .85, { color: '#b6f27a', n: 10, spread: .3, size: .05 })],   // leaves flutter at top of twirl
    [.57, c => { c.spark(c.p, .45, { color: '#ffffff', n: 16, speed: 1.8, up: .1, spread: .25, size: .06 }); c.puff(c.p, { n: 6, size: .18 }); c.shake(.04); }], // thrust impact
    [.80, c => c.puff(c.p, { n: 3, size: .12 })],                                          // back to guard
  ],
};
export default move;
