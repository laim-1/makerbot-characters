// Click moves. Each move: {dur, pose(u)->{y,sy,rx,ry,rz,flip,x,z}, events:[[u,fn(ctx)]]}, u in 0..1.
// sy: scaleY delta (negative = squash, xz scale is the inverse so volume is kept). flip: rotation about body centre (x axis).
// Every channel returns to 0 (or a multiple of 2*PI for ry/flip) at u=1, and the player cross-fades the ends, so the hand-back to idle never pops.
import {kf,win,bump} from './anim.js';
const TAU=Math.PI*2, S=Math.sin;
const P=(o)=>o;

export const MOVES={
  lotus_lady:{dur:1.8,
    y:kf([[0,0],[.14,0],[.4,.2],[.6,.2],[.76,0],[1,0]]),
    sy:kf([[0,0],[.14,-.14],[.3,.07],[.6,.02],[.76,.04],[.83,-.13],[.94,.02],[1,0]]),
    ry:kf([[0,0],[.14,-.3],[.3,0],[.45,2.1],[.76,TAU+.12],[.88,TAU-.04],[1,TAU]]),
    rz:u=>.13*S(u*TAU*1.5)*win(u,.3,.8),
    events:[[.3,c=>c.spark(c.p,.5,{color:'#ff9fd0',n:18,spread:.35})],[.8,c=>{c.spark(c.p,.1,{color:'#ffd6ea',n:14});c.puff(c.p,{n:5})}]]},
  watermelon_brute:{dur:2.0,
    sy:kf([[0,0],[.22,-.2],[.4,.05],[.55,.04],[.62,-.27],[.72,.05],[.86,-.02],[1,0]]),
    ry:kf([[0,0],[.22,-.75],[.4,-.75],[.5,.1],[.58,1.0],[.68,.85],[.82,.05],[1,0]]),
    rx:kf([[0,0],[.22,-.1],[.42,.02],[.58,.24],[.72,.04],[1,0]]),
    rz:kf([[0,0],[.22,.16],[.42,.0],[.58,-.12],[.8,0],[1,0]]),
    y:kf([[0,0],[.3,0],[.45,.12],[.58,.0],[1,0]]),
    events:[[.6,c=>{c.shake(.07);c.puff(c.p,{n:16,size:.3,speed:1.1});c.spark(c.p,.05,{color:'#ffc857',n:10,speed:1.4,up:.9})}]]},
  sunflower_suit:{dur:1.9,
    y:kf([[0,0],[.08,0],[.22,.16],[.35,0],[.42,0],[.54,.15],[.67,0],[1,0]]),
    sy:kf([[0,0],[.08,-.12],[.22,.06],[.35,-.1],[.42,-.1],[.54,.06],[.67,-.1],[.75,.02],[1,0]]),
    rz:u=>.28*S(u*TAU*3.2)*win(u,.66,.95,.1)+.1*S(u*TAU*2)*win(u,.05,.7,.1),
    ry:u=>.25*S(u*TAU*2.2)*win(u,.1,.9,.15),
    events:[[.22,c=>c.spark(c.p,.6,{color:'#ffe066',n:10})],[.54,c=>c.spark(c.p,.6,{color:'#ffe066',n:10})],[.75,c=>c.spark(c.p,.8,{color:'#fff3b0',n:14,spread:.4})]]},
  sunflower_goggles:{dur:2.3,
    y:kf([[0,0],[.1,0],[.28,.05],[.55,.05],[.62,0],[.7,0],[.82,.14],[.92,0],[1,0]]),
    sy:kf([[0,0],[.28,.07],[.55,.07],[.62,-.1],[.7,-.1],[.82,.06],[.93,-.08],[1,0]]),
    rx:kf([[0,0],[.28,-.3],[.55,-.28],[.64,.02],[1,0]]),
    rz:u=>.12*S(u*TAU*2)*win(u,.15,.6,.1),
    ry:kf([[0,0],[.68,0],[.84,TAU*.55],[.95,TAU+.08],[1,TAU]]),
    events:[[.3,c=>c.spark(c.p,.9,{color:'#ffd23f',n:22,spread:.5,up:.9,size:.09,life:1.3})],[.5,c=>c.spark(c.p,.9,{color:'#fff0a0',n:14,spread:.5})],[.84,c=>c.spark(c.p,.5,{color:'#ffb703',n:20,spread:.4})]]},
  ginger_root:{dur:1.7,
    rz:u=>.25*S(u*TAU*4.5)*win(u,.05,.92,.1),
    x:u=>.07*S(u*TAU*4.5+1.4)*win(u,.05,.92,.1),
    sy:u=>.09*S(u*TAU*9)*win(u,.05,.92,.1)+(u<.08?-.1*bump(u,0,.08):0),
    y:u=>.035*Math.abs(S(u*TAU*4.5))*win(u,.05,.92,.1),
    ry:u=>.5*S(u*TAU*2.25)*win(u,.05,.92,.1),
    events:[[.15,c=>c.spark(c.p,.5,{color:'#ffd166',n:8})],[.45,c=>c.spark(c.p,.5,{color:'#ffe9a8',n:8})],[.75,c=>c.spark(c.p,.5,{color:'#ffd166',n:8})]]},
  red_ninja:{dur:1.5,
    sy:kf([[0,0],[.17,-.25],[.3,.12],[.62,0],[.76,-.05],[.82,-.2],[.93,.03],[1,0]]),
    y:kf([[0,0],[.17,0],[.5,.4],[.8,0],[1,0]]),
    flip:kf([[0,0],[.2,0],[.72,-TAU],[.8,-TAU-.12],[.9,-TAU+.02],[1,-TAU]]),
    z:kf([[0,0],[.2,-.02],[.5,.1],[.8,0],[1,0]]),
    events:[[.18,c=>c.puff(c.p,{n:6,color:'#9aa',size:.18})],[.8,c=>{c.puff(c.p,{n:20,color:'#c8cdd2',size:.3,speed:1.1});c.spark(c.p,.1,{color:'#ff6b6b',n:8,speed:1.2})}]]},
  cactus_sunglasses:{dur:2.0,
    rx:kf([[0,0],[.15,-.2],[.4,-.2],[.62,0],[1,0]]),
    rz:u=>.12*S(u*TAU*5)*win(u,.2,.55,.07),
    sy:u=>.05*S(u*TAU*10)*win(u,.2,.55,.07)+kf([[0,0],[.6,0],[.68,-.15],[.78,.1],[.88,-.08],[.95,.01],[1,0]])(u),
    y:u=>.025*Math.abs(S(u*TAU*5))*win(u,.2,.55,.07)+kf([[0,0],[.68,0],[.78,.15],[.88,0],[1,0]])(u),
    ry:kf([[0,0],[.68,0],[.8,.5],[.9,-.1],[1,0]]),
    events:[[.25,c=>c.spark(c.p,.6,{color:'#b58cff',n:12,spread:.4})],[.78,c=>{c.spark(c.p,.6,{color:'#6ee7ff',n:18,spread:.4,up:.9});c.puff(c.p,{n:6})}]]},
  mangosteen:{dur:1.6,
    sy:kf([[0,0],[.15,-.2],[.3,.06],[.65,0],[.72,-.2],[.82,.05],[.9,-.1],[.96,.01],[1,0]]),
    y:kf([[0,0],[.15,0],[.42,.28],[.7,0],[.8,0],[.86,.07],[.93,0],[1,0]]),
    flip:kf([[0,0],[.18,0],[.68,TAU],[.74,TAU+.1],[.82,TAU],[1,TAU]]),
    events:[[.7,c=>{c.puff(c.p,{n:14,size:.26});c.spark(c.p,.1,{color:'#ff8fb3',n:10})}]]},
  bokchoy_spearman:{dur:1.7,
    z:kf([[0,0],[.28,-.09],[.4,.0],[.5,.3],[.6,.28],[.85,0],[1,0]]),
    rx:kf([[0,0],[.28,-.13],[.5,.24],[.62,.14],[.8,-.02],[1,0]]),
    ry:kf([[0,0],[.28,.38],[.5,-.3],[.7,.04],[1,0]]),
    sy:kf([[0,0],[.28,-.12],[.5,.12],[.62,.0],[.74,-.05],[1,0]]),
    events:[[.48,c=>{c.spark(c.p,.5,{color:'#ffffff',n:14,speed:1.6,up:.2,spread:.3,size:.06});c.puff(c.p,{n:6,size:.18})}],[.58,c=>c.spark(c.p,.5,{color:'#b6f27a',n:10})]]},
};
export const DEFAULT_MOVE={dur:1.5,y:kf([[0,0],[.2,0],[.45,.2],[.7,0],[1,0]]),sy:kf([[0,0],[.2,-.15],[.45,.08],[.75,-.1],[1,0]]),ry:kf([[0,0],[.2,0],[.7,TAU],[1,TAU]]),events:[]};
export const CHANNELS=['y','sy','rx','ry','rz','flip','x','z'];
/** evaluate a move into a pose object (blended in/out at the ends) */
export function evalMove(m,u,out){
  const e=Math.min(1,u/.04,(1-u)/.07), w=e<=0?0:e*e*(3-2*e);
  for(const k of CHANNELS){
    if(!m[k]){out[k]=0;continue;}
    const base=u>.5?m[k](1):0; // blend toward the end value (a multiple of 2*PI for spins) so full turns never unwind
    out[k]=(m[k](u)-base)*w+base;
  }
  return out;
}

// ---- plugin moves: site/js/moves/<id>.js (from swarm/<id>/move.js) overrides the built-in move for that id ----
export function registerMove(id,m){ if(m&&typeof m==='object'&&m.dur>0){ MOVES[id]=m; return true; } return false; }
export async function loadPluginMoves(ids){
  await Promise.all(ids.map(async id=>{
    try{
      const res=await fetch('./js/moves/'+id+'.js',{method:'HEAD'});
      if(!res.ok) return;
      const mod=await import('./moves/'+id+'.js');
      const m=mod.move||mod.default;
      if(!registerMove(id,m)) console.warn('plugin move ignored (bad shape):',id);
    }catch(e){ console.warn('plugin move failed',id,e.message); }
  }));
}
