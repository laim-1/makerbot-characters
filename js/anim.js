// Animation primitives: springs, keyframe curves, easing, deformation shader injection.
import * as THREE from 'three';

export class Spring {
  constructor(x=0,{k=90,zeta=0.45}={}){this.x=x;this.v=0;this.t=x;this.k=k;this.zeta=zeta;}
  step(dt){ // semi-implicit Euler, substepped for stability
    const n=Math.max(1,Math.ceil(dt/(1/120))), h=dt/n, c=2*this.zeta*Math.sqrt(this.k);
    for(let i=0;i<n;i++){ this.v+=(-this.k*(this.x-this.t)-c*this.v)*h; this.x+=this.v*h; }
    return this.x;
  }
  kick(v){this.v+=v;}
}
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
/** smooth bump: 0 outside [a,b], 1 in the middle (sin^2) */
export const bump=(u,a,b)=>u<=a||u>=b?0:Math.pow(Math.sin(Math.PI*(u-a)/(b-a)),2);
/** window: ramps in over [a,a+r], out over [b-r,b] */
export const win=(u,a,b,r=0.08)=>smooth(a,a+r,u)*(1-smooth(b-r,b,u));
/** smooth keyframe curve (cubic Hermite, Catmull-Rom tangents -> natural overshoot). keys=[[u,value],...] */
export function kf(keys){
  const n=keys.length, m=keys.map((k,i)=>{
    if(i===0||i===n-1) return 0;
    return (keys[i+1][1]-keys[i-1][1])/(keys[i+1][0]-keys[i-1][0]);
  });
  return u=>{
    if(u<=keys[0][0]) return keys[0][1]; if(u>=keys[n-1][0]) return keys[n-1][1];
    let i=0; while(u>keys[i+1][0]) i++;
    const [t0,v0]=keys[i],[t1,v1]=keys[i+1],h=t1-t0,s=(u-t0)/h,s2=s*s,s3=s2*s;
    return (2*s3-3*s2+1)*v0+(s3-2*s2+s)*h*m[i]+(-2*s3+3*s2)*v1+(s3-s2)*h*m[i+1];
  };
}

/** Patch a MeshStandardMaterial with height-weighted sway + per-appendage wobble + spin twist (all in the vertex shader).
 *  Model space is normalized (feet y=0, height 1). Returns the uniforms object so the caller can drive it. */
export function addDeform(mat, appendages=[]){
  const uniforms={uTime:{value:0},uPhase:{value:0},uLag:{value:new THREE.Vector2()},uTwist:{value:0},
    uApp:{value:[0,1,2].map(()=>new THREE.Vector4(0,1,0,1))},uAppX:{value:[0,1,2].map(()=>new THREE.Vector4(-9,9,0,0))}};
  appendages.slice(0,3).forEach((a,i)=>{
    uniforms.uApp.value[i].set(a.y[0],a.y[1],a.amp,a.freq||3);
    uniforms.uAppX.value[i].set(a.x?a.x[0]:-9,a.x?a.x[1]:9,0,0);
  });
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,uniforms);
    sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
uniform float uTime,uPhase,uTwist; uniform vec2 uLag; uniform vec4 uApp[3]; uniform vec4 uAppX[3];`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
{
  float h=clamp(position.y,0.0,1.0), h2=h*h;
  float tw=uTwist*h2, cs=cos(tw), sn=sin(tw);
  transformed.xz=mat2(cs,sn,-sn,cs)*transformed.xz;
  transformed.x+=h2*(uLag.x+0.011*sin(uTime*1.3-h*3.0+uPhase));
  transformed.z+=h2*(uLag.y+0.008*sin(uTime*1.1-h*2.5+uPhase*1.7));
  for(int i=0;i<3;i++){
    vec4 a=uApp[i]; if(a.z<=0.0) continue; vec4 b=uAppX[i];
    float wy=smoothstep(a.x,a.y,position.y);
    float wx=smoothstep(b.x,b.x+0.08,position.x)*(1.0-smoothstep(b.y-0.08,b.y,position.x));
    float w=wy*wx;
    float ph=uTime*a.w+uPhase*(1.0+float(i))+position.x*6.0+position.y*4.0;
    transformed+=vec3(sin(ph),0.35*sin(ph*1.7+1.0),0.8*cos(ph*0.9))*a.z*w;
    transformed.xz+=uLag*w*2.2;
  }
}`);
  };
  mat.customProgramCacheKey=()=>'deform-v1';
  return uniforms;
}
