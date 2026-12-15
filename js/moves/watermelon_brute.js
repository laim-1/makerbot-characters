// Watermelon Brute click move: heavy mace slam.
// wind-up (crouch + lean back + twist toward the mace on screen-left) -> hold -> fast strike -> ground-shake squash
// -> rebound stretch -> belly bounce (damped jiggle) -> settle. dur 1.5 s.
// helpers inlined (same math as swarm/anim.js) so the module loads without resolving three.js
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const win=(u,a,b,r=0.08)=>smooth(a,a+r,u)*(1-smooth(b-r,b,u));
function kf(keys){
  const n=keys.length, m=keys.map((k,i)=> (i===0||i===n-1)?0:(keys[i+1][1]-keys[i-1][1])/(keys[i+1][0]-keys[i-1][0]));
  return u=>{
    if(u<=keys[0][0]) return keys[0][1]; if(u>=keys[n-1][0]) return keys[n-1][1];
    let i=0; while(u>keys[i+1][0]) i++;
    const [t0,v0]=keys[i],[t1,v1]=keys[i+1],h=t1-t0,s=(u-t0)/h,s2=s*s,s3=s2*s;
    return (2*s3-3*s2+1)*v0+(s3-2*s2+s)*h*m[i]+(-2*s3+3*s2)*v1+(s3-s2)*h*m[i+1];
  };
}
const S = Math.sin;

export const move = {
  dur: 1.5,
  // anticipation crouch, slight rise in the wind-up, drop into the slam, small hop on the rebound
  y: kf([[0,0],[.2,0],[.34,.035],[.46,.03],[.56,0],[.64,.025],[.72,0],[1,0]]),
  // crouch, stretch up, hold, deep impact squash, rebound, two decaying belly bounces
  sy: kf([[0,0],[.2,-.09],[.34,.06],[.46,.05],[.56,-.3],[.64,.09],[.72,-.06],[.8,.035],[.88,-.015],[.95,.004],[1,0]]),
  // +rx = lean back: lean back in the wind-up, snap forward on the strike, recover with a small overshoot
  rx: kf([[0,0],[.18,-.03],[.34,.26],[.46,.24],[.56,-.3],[.64,-.1],[.74,.06],[.84,-.02],[1,0]]),
  // twist toward the mace side while winding up, swing through on the strike, settle
  ry: kf([[0,0],[.34,-.5],[.46,-.52],[.56,.22],[.66,.1],[.8,-.03],[1,0]]),
  // side tilt: lean away from the mace in the wind-up, tip into it at impact, wobble back
  rz: kf([[0,0],[.34,.14],[.46,.13],[.56,-.12],[.66,-.04],[.76,.03],[.88,-.01],[1,0]]),
  // weight shifts back then forward into the slam
  z: kf([[0,0],[.34,-.04],[.46,-.045],[.57,.06],[.7,.02],[.85,0],[1,0]]),
  x: kf([[0,0],[.34,.02],[.46,.02],[.57,-.03],[.72,0],[1,0]]),
  // high-frequency belly/ground jiggle right after impact, fades out
  // (added through sy/rz via windows so the body keeps vibrating after the hit)
  events: [
    [.55, c => { c.shake(.075); c.puff(c.p, { n: 18, size: .32, speed: 1.2 }); c.spark(c.p, .05, { color: '#ffc857', n: 12, speed: 1.5, up: .8 }); }],
    [.3, c => c.spark(c.p, .8, { color: '#9be564', n: 5, spread: .3, size: .05 })],
  ],
};

// layer the post-impact jiggle onto sy and rz without breaking endpoints
const baseSy = move.sy, baseRz = move.rz;
move.sy = u => baseSy(u) + .035 * S((u - .56) * Math.PI * 2 * 5) * win(u, .56, .95, .12);
move.rz = u => baseRz(u) + .025 * S((u - .56) * Math.PI * 2 * 4) * win(u, .56, .95, .12);
export default move;
