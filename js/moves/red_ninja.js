// Red Ninja click move: quick crouch (anticipation) -> fast backflip -> kunai slash lunge -> ninja landing with settle.
// Shape per swarm/INTERFACE.md: export const move = {dur, y, sy, rx, ry, rz, flip, x, z, events}
import { kf, win, bump } from '../../js/anim.js';
const TAU = Math.PI * 2, S = Math.sin;

export const move = {
  dur: 1.3,
  // crouch, spring up into the flip, land, small slash dip, landing squash handled by sy
  y:  kf([[0,0],[.14,0],[.30,.34],[.46,.40],[.60,.02],[.66,0],[.78,0],[.86,0],[1,0]]),
  // anticipation squash, stretch on take-off, squash on landing, slight dip into slash, final landing squash + rebound
  sy: kf([[0,0],[.05,.03],[.14,-.24],[.21,.13],[.40,.04],[.58,-.06],[.64,-.20],[.70,.06],[.76,-.05],[.86,-.04],[.90,-.17],[.95,.05],[1,0]]),
  // backflip about body centre; ends on -2*PI
  flip: kf([[0,0],[.15,0],[.19,.35],[.36,-2.2],[.54,-5.3],[.62,-TAU-.18],[.68,-TAU+.05],[.72,-TAU],[1,-TAU]]),
  // slight backward lean in crouch, forward lean into the slash, recover
  rx: kf([[0,0],[.14,-.14],[.22,.05],[.60,0],[.72,-.10],[.80,.22],[.86,.10],[.94,-.03],[1,0]]),
  // wind-up twist before the flip, then a sharp yaw snap on the slash with overshoot
  ry: kf([[0,0],[.08,.10],[.14,-.28],[.22,0],[.62,0],[.72,-.35],[.80,.55],[.88,.20],[.95,-.05],[1,0]]),
  // sideways tilt during slash
  rz: kf([[0,0],[.62,0],[.72,.10],[.80,-.20],[.88,-.06],[.95,.02],[1,0]]),
  // slash lunge to the kunai side (+x), return
  x:  kf([[0,0],[.64,0],[.72,-.04],[.80,.14],[.88,.06],[.95,-.01],[1,0]]),
  z:  kf([[0,0],[.14,-.02],[.30,.06],[.60,0],[.72,-.03],[.80,.12],[.90,.02],[1,0]]),
  events: [
    [.15, c => c.puff(c.p, { n: 6, color: '#9aa3ab', size: .16 })],
    [.63, c => { c.puff(c.p, { n: 16, color: '#c8cdd2', size: .28, speed: 1.1 }); }],
    [.79, c => { c.spark(c.p, .5, { color: '#ffffff', n: 14, speed: 1.7, spread: .3, size: .06 }); c.spark(c.p, .5, { color: '#ff5a5a', n: 8, speed: 1.2 }); }],
    [.90, c => { c.puff(c.p, { n: 10, size: .22 }); c.shake(.04); }],
  ],
};
export default move;
