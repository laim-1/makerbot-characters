// Cool Cactus click move (~1.5 s): anticipation dip -> laid-back groove with shoulder shimmy -> sunglasses glint -> hop into a cool pose -> settle back to idle.
// Channels: y, sy, rx, ry, rz, x (see swarm/INTERFACE.md). All 0 at u=0 and u=1.
import { kf, win, bump } from '../../js/anim.js';
const TAU = Math.PI * 2, S = Math.sin;

// groove envelope: starts after anticipation, fades before the cool-pose hop
const groove = u => win(u, .14, .66, .1);
// shimmy: alternating shoulder bounce, eased in/out by the groove window
const shimmy = u => S(u * TAU * 4.0);

export const move = {
  dur: 1.5,
  // anticipation: small crouch; groove bob on the beat; hop at the cool pose; tiny landing squash rebound
  y: u => kf([[0,0],[.12,-.015],[.2,0],[1,0]])(u)
        + .022 * Math.abs(S(u * TAU * 4.0)) * groove(u)
        + kf([[0,0],[.66,0],[.76,.11],[.86,0],[1,0]])(u),
  sy: u => kf([[0,0],[.12,-.09],[.2,.05],[.26,0],[1,0]])(u)          // anticipation squash, release stretch
        + .035 * S(u * TAU * 8.0) * groove(u)                        // bouncy groove pulse
        + kf([[0,0],[.64,0],[.7,-.1],[.76,.07],[.86,-.07],[.93,.02],[1,0]])(u), // crouch, stretch, land, settle
  // side-to-side hip sway during the groove, then lean into the cool pose and ease back
  rz: u => .11 * shimmy(u) * groove(u)
        + kf([[0,0],[.66,0],[.78,-.12],[.88,-.1],[1,0]])(u),
  x:  u => .035 * S(u * TAU * 4.0 + 1.2) * groove(u),
  // turn slightly away in anticipation, sway with the groove, snap to a three-quarter cool pose with overshoot
  ry: u => kf([[0,0],[.12,-.18],[.22,0],[1,0]])(u)
        + .22 * S(u * TAU * 2.0) * groove(u)
        + kf([[0,0],[.66,0],[.78,.55],[.86,.42],[1,0]])(u),
  // lean back a touch while grooving (laid-back), chin up for the cool pose
  rx: u => .06 * groove(u) * (0.6 + 0.4 * S(u * TAU * 4.0))
        + kf([[0,0],[.66,0],[.78,.14],[.88,.1],[1,0]])(u),
  events: [
    [.22, c => c.spark(c.p, .55, { color: '#b58cff', n: 8, spread: .35 })],
    [.44, c => c.spark(c.p, .55, { color: '#c9a6ff', n: 8, spread: .35 })],
    [.72, c => c.spark(c.p, .8, { color: '#ffffff', n: 16, spread: .18, size: .07, speed: 1.3, life: .6 })], // sunglasses glint
    [.74, c => c.spark(c.p, .8, { color: '#6ee7ff', n: 10, spread: .25, size: .05 })],
    [.86, c => c.puff(c.p, { n: 6, size: .18 })],
  ],
};
export default move;
