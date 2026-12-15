// Tiny particle system: sparkles (additive stars) and smoke/dust (alpha puffs), one draw call each.
import * as THREE from 'three';
const VS=`attribute vec4 aColor; attribute float aSize; uniform float uScale; varying vec4 vColor;
void main(){ vColor=aColor; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=aSize*uScale/max(0.1,-mv.z); }`;
const FS=`uniform float uMode; varying vec4 vColor;
void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p); float a;
 if(uMode<0.5){ a=smoothstep(0.5,0.1,d); }
 else { a=smoothstep(0.5,0.0,d)*0.55+smoothstep(0.07,0.0,abs(p.x))*smoothstep(0.5,0.0,abs(p.y))+smoothstep(0.07,0.0,abs(p.y))*smoothstep(0.5,0.0,abs(p.x)); }
 gl_FragColor=vec4(vColor.rgb,vColor.a*a); if(gl_FragColor.a<0.01) discard;
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
class Sys{
  constructor(scene,cap,mode,additive){
    this.cap=cap; this.p=[];
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(cap*3),3));
    g.setAttribute('aColor',new THREE.BufferAttribute(new Float32Array(cap*4),4));
    g.setAttribute('aSize',new THREE.BufferAttribute(new Float32Array(cap),1));
    this.uniforms={uScale:{value:600},uMode:{value:mode}};
    const m=new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:this.uniforms,transparent:true,depthWrite:false,
      blending:additive?THREE.AdditiveBlending:THREE.NormalBlending});
    this.points=new THREE.Points(g,m); this.points.frustumCulled=false; this.points.renderOrder=5; scene.add(this.points);
  }
  update(dt,grav){
    const g=this.points.geometry, P=g.attributes.position, C=g.attributes.aColor, S=g.attributes.aSize;
    this.p=this.p.filter(q=>(q.age+=dt)<q.life);
    this.p.forEach((q,i)=>{
      q.vy+=q.grav*dt; q.vx*=(1-q.drag*dt); q.vz*=(1-q.drag*dt); q.vy*=(1-q.drag*dt*0.5);
      q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt; const k=q.age/q.life, f=Math.sin(Math.min(1,k*6)*Math.PI/2)*(1-k);
      P.setXYZ(i,q.x,Math.max(0.005,q.y),q.z); C.setXYZW(i,q.r,q.g,q.b,q.a*f); S.setX(i,q.size*(q.grow?(0.6+k*q.grow):(1-k*0.4)));
    });
    g.setDrawRange(0,this.p.length); P.needsUpdate=C.needsUpdate=S.needsUpdate=true;
  }
}
export class FX{
  constructor(scene){this.spark=new Sys(scene,500,1,true);this.smoke=new Sys(scene,300,0,false);}
  setScale(s){this.spark.uniforms.uScale.value=s;this.smoke.uniforms.uScale.value=s;}
  update(dt){this.spark.update(dt);this.smoke.update(dt);}
  /** burst of star sparkles around (x,y,z) */
  sparkle(x,y,z,{n=14,color='#ffe28a',speed=1.1,spread=0.3,size=0.07,life=0.9,up=0.6}={}){
    const c=new THREE.Color(color);
    for(let i=0;i<n&&this.spark.p.length<this.spark.cap;i++){
      const a=Math.random()*Math.PI*2, s=speed*(0.4+Math.random()*0.8);
      this.spark.p.push({x:x+Math.cos(a)*spread*Math.random(),y:y+Math.random()*0.1,z:z+Math.sin(a)*spread*Math.random(),
        vx:Math.cos(a)*s,vz:Math.sin(a)*s*0.6,vy:up*(0.5+Math.random()),grav:-1.2,drag:1.5,age:0,life:life*(0.6+Math.random()*0.7),
        r:c.r,g:c.g,b:c.b,a:1,size:size*(0.6+Math.random()*0.8)});
    }
  }
  /** soft dust/smoke puffs along the ground */
  puff(x,y,z,{n=10,color='#d9dfe3',speed=0.7,size=0.22,life=0.8,rise=0.25}={}){
    const c=new THREE.Color(color);
    for(let i=0;i<n&&this.smoke.p.length<this.smoke.cap;i++){
      const a=Math.random()*Math.PI*2, s=speed*(0.4+Math.random()*0.7);
      this.smoke.p.push({x:x+Math.cos(a)*0.08,y:y+0.03,z:z+Math.sin(a)*0.08,vx:Math.cos(a)*s,vz:Math.sin(a)*s,vy:rise*Math.random(),
        grav:0.05,drag:3.2,age:0,life:life*(0.7+Math.random()*0.6),r:c.r,g:c.g,b:c.b,a:0.7,size:size*(0.7+Math.random()*0.6),grow:1.6});
    }
  }
}
