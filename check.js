"use strict";
const assert=require("node:assert/strict");
const {preset,design,resonance,target,cents,speed}=require("./physics.js");
for(const type of [0,4]){
 const m={...preset(type),a:12,b:12,L:500,h:16};
 for(let j=1;j<=3;j++){
  const expected=speed(m)/(500+16+.61*6)*(type===0?j/2:(2*j-1)/4);
  assert.ok(Math.abs(resonance(m,0,j)-expected)<1e-4);
 }
}
// Closed small end, open large end: tan(kL) = -k*r0/slope,
// including the cylindrical end correction via the boundary pressure.
const cone={...preset(1),a:4,b:20,L:300,h:0};
const k=2*Math.PI*resonance(cone,0)/speed(cone);
const s=8/300, z=k*300, e=k*6.1;
assert.ok(Math.abs((s/2*Math.cos(z)-k*Math.sin(z))*Math.sin(e)+
 (k*Math.cos(e)-s/10*Math.sin(e))*(Math.cos(z)+s/(2*k)*Math.sin(z)))<1e-8);
for(let type=0;type<6;type++)for(let scale=0;scale<5;scale++){
 const m=design({...preset(type),scale});
 for(let i=0;i<=m.holes.length;i++){
  const f=resonance(m,i);
  assert.ok(Number.isFinite(f));
  assert.equal(f,resonance(m,m.holes.map((_,j)=>j<i)));
  if(scale===0)assert.ok(Math.abs(cents(f,target(m,i)))<5);
  if(i)assert.ok(m.holes[i-1].x>(m.holes[i]?.x||0));
 }
}
console.log("Cylindres, cône, six familles et cinq gammes vérifiés.");


// Exercise the actual application engine, not just the reference tube.
const api=new Function(["physics.js","engine.js","acoustics.js","geometry.js"].map(f=>require("fs").readFileSync(__dirname+"/"+f,"utf8")).join("\n")+"\nreturn {instrument,compile,evaluate,airflow,mesh,stl,macro,bore,refine}")();
for(let i=0;i<6;i++){
 const m=api.instrument(i),rows=api.evaluate(m);
 assert(rows.every(r=>Math.abs(r.e)<5));
 assert(m.holes.every((t,j)=>t.d<api.bore(m,t.x)&&(!j||t.x>m.holes[j-1].x)));
 const split=structuredClone(m);
 split.nodes.push({u:.22,d:api.bore(m,.22*m.L)});
 split.nodes.sort((a,b)=>a.u-b.u);
 api.evaluate(split).forEach((r,j)=>assert(Math.abs(r.f-rows[j].f)<1e-4));
 const prev=rows[0].f;
 if(i){
  assert(api.airflow(m.head).flow>0);
  assert.equal(api.airflow({...m.head,pressure:m.head.closure}).flow,0);
  m.head.pressure+=2;
 }else m.head.cover+=12;
 assert(Math.abs(api.evaluate(m)[0].f-prev)>.001);
 if(process.argv.includes("--cad")){
  const result=require("child_process").spawnSync("C:/Program Files/FreeCAD 1.0/bin/python.exe",["-c",api.macro(m)+"\nprint('CAD_OK',body.Volume)"],{encoding:"utf8"});
  assert(result.stdout?.includes("CAD_OK"),result.stderr||"FreeCAD unavailable");
 }
}
const tube=api.instrument(0);
const bytes=new DataView(api.stl(api.mesh(tube,true))),edges=new Map();
let volume=0;
for(let i=0;i<bytes.getUint32(80,true);i++){
 const triple=j=>Array.from({length:3},(_,k)=>bytes.getFloat32(84+50*i+j*12+4*k,true));
 const [n,a,b,c]=[0,1,2,3].map(triple);
 assert(Math.abs(Math.hypot(...n)-1)<1e-5);
 for(const [x,y] of [[a,b],[b,c],[c,a]]){
  const key=x+"|"+y,rev=y+"|"+x;
  assert(!edges.has(key));
  if(!edges.delete(rev))edges.set(key,1);
 }
 volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
}
assert.equal(edges.size,0);
assert(volume>0);
console.log("Moteur chargé, continuité de la perce, pression, six profils et STL vérifiés.");


