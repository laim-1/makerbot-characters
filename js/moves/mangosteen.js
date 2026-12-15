// Mangosteen click move: grumpy anticipation -> jab with the red tool -> stomp -> annoyed leaf-top shake -> settle.
import { kf, win } from '../../js/anim.js';
const TAU = Math.PI * 2, S = Math.sin;

export const move = {
  dur: 1.5,
  // crouch (anticipation), small hop into the jab, land, stomp squash with rebound, settle
  sy: kf([[0,0],[.12,-.16],[.24,.05],[.36,-.02],[.46,-.22],[.56,.07],[.66,-.04],[.74,0],[1,0]]),
  y:  kf([[0,0],[.12,0],[.26,.06],[.38,.02],[.44,0],[.52,0],[.6,.02],[.7,0],[1,0]]),
  // pull back, thrust forward (jab), recoil, recover
  z:  kf([[0,0],[.14,-.05],[.30,.16],[.36,.13],[.46,-.02],[.58,.02],[.7,0],[1,0]]),
  // lean back to wind up, lean into the jab, forward dip on the stomp
  rx: kf([[0,0],[.14,-.14],[.30,.20],[.38,.14],[.47,.12],[.56,-.05],[.68,0],[1,0]]),
  // twist away while winding up, twist through the jab
  ry: kf([[0,0],[.14,.28],[.30,-.22],[.40,-.10],[.50,0],[1,0]]),
  // grumpy side tilt, then an annoyed side-to-side shake (leaf top lags via shader sway)
  rz: u => kf([[0,0],[.14,.06],[.30,-.05],[.44,.04],[.52,0],[1,0]])(u) + .07*S((u-.70)*TAU*9)*win(u,.70,.95,.08),
  x:  u => .015*S((u-.70)*TAU*9+1.2)*win(u,.70,.95,.08),
  events: [
    [.30, c => c.spark(c.p, .45, { color: '#ff5c7a', n: 10, spread: .25, speed: 1.6, size: .06 })],
    [.46, c => { c.puff(c.p, { n: 12, size: .24 }); c.shake(.045); }],
    [.80, c => c.spark(c.p, .95, { color: '#9be564', n: 8, spread: .3, up: .4 })],
  ],
};
export default move;
