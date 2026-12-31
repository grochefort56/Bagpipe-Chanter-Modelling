"use strict";
// Units: mm, Hz. Holes ordered from the foot towards the head.
const families = [
 // name, inlet, outlet, wall, hole, equivalent head length, lowest MIDI, scale
 ["Flûte irlandaise",19,15,4,9,38,62,0],
 ["Bombarde",5,26,5,8,24,70,0],
 ["Biniou kozh",3,13,3,5,12,82,0],
 ["Great Highland Bagpipe",4,20,4,7,24,68,0],
 ["Scottish smallpipe",5,5,4,5,13,55,0],
 ["Reelpipe",4,18,4,7,22,67,0],
 ["Tin whistle",12,12,1.5,6,25,74,0],
 ["Low whistle",22,22,2,10,42,62,0],
 ["Practice chanter",5.5,5.5,4,4.5,15,56,0]
];
const scales=[["Majeure",0,2,4,5,7,9,11,12],["Mixolydienne",0,2,4,5,7,9,10,12],["Dorienne",0,2,3,5,7,9,10,12],["Mineure naturelle",0,2,3,5,7,8,10,12],["Pentatonique majeure",0,2,4,7,9,12]];
const speed=m=>331300*Math.sqrt(1+m.temp/273.15);
const radius=(m,x)=>(m.a+(m.b-m.a)*x/m.L)/2;
const target=(m,n)=>m.pitch*2**((m.base+scales[m.scale][n+1]-69)/12);
const cents=(f,t)=>1200*Math.log2(f/t);
function preset(type){
 const [,a,b,w,d,h,base,scale]=families[type];
 return {type,a,b,w,d,h,base,scale,temp:20,pitch:440,L:300,holes:[]}
}
// Pressure p and imaginary volume flow q = rho*c*Im(U)/pi.
// Propagate r*p and (r*p)'/k exactly across each linear taper.
function residual(m,f,open){
 const k=2*Math.PI*f/speed(m), slope=(m.b-m.a)/(2*m.L);
 let x=m.L,r=m.b/2,p=Math.sin(.61*r*k),q=-r*r*Math.cos(.61*r*k);
 for(let i=0;i<=m.holes.length;i++){
  const hole=m.holes[i], y=hole?hole.x:0, l=radius(m,y);
  const c=Math.cos(k*(x-y)),s=Math.sin(k*(x-y)),v=q/r+slope*p/k;
  const u=r*p;
  p=(c*u-s*v)/l;
  q=l*(s*u+c*v-slope*p/k);
  r=l;x=y;
  if(hole){
   const t=hole.d/2;
   const opened=Array.isArray(open)?open[i]:i<open;
   q+=p*t*t*(opened?-1/Math.tan(k*(m.w+(.82+.6*(1-t/r))*t)):Math.tan(k*m.w));
  }
 }
 // Equivalent cylindrical head, open for flute, rigid for reed.
 const z=k*m.h;
 return m.type===0?p*Math.cos(z)-q/(r*r)*Math.sin(z):q*Math.cos(z)+p*r*r*Math.sin(z);
}
function resonance(m,n,mode=1){
 const step=speed(m)/(48*(m.L+m.h));
 let lo=1, prev=residual(m,lo,n);
 const limit=Math.min(12000,speed(m)/(4*Math.max(m.w,...m.holes.map(t=>t.d*.72+m.w))));
 for(let hi=lo+step;hi<limit;hi+=step){
  const next=residual(m,hi,n);
  if(prev*next<=0 && --mode===0){
   let a=lo,b=hi;
   for(let j=0;j<28;j++){
    const mid=(a+b)/2;
    if(prev*residual(m,mid,n)>0)a=mid;else b=mid;
   }
   return (a+b)/2;
  }
  prev=next;lo=hi;
 }
 return NaN;
}
function design(m){
 const N=scales[m.scale].length-2;
 const gap=m.d+2,edge=m.d/2+3,min=2*edge+(N-1)*gap+1;
 function seed(L){
  m.L=L;
  m.holes=Array.from({length:N},(_,i)=>({x:L*(1-.59*(i+1)/N),d:+(m.d*(scales[m.scale][i+2]-scales[m.scale][i+1]===1?.59:1)).toFixed(2)}));
 }
 let low=min, high=2400;
 for(let j=0;j<24;j++){
  const L=(low+high)/2;seed(L);
  if(resonance(m,0)>target(m,0))low=L;else high=L;
 }
 seed(high);
 // Coordinate sweeps include closed cavities and the downstream open lattice.
 for(let pass=0;pass<8;pass++){
  let a=min,b=2400;
  const fractions=m.holes.map(t=>t.x/m.L);
  for(let j=0;j<22;j++){
   m.L=(a+b)/2;m.holes.forEach((t,i)=>t.x=fractions[i]*m.L);
   if(resonance(m,0)>target(m,0))a=m.L;else b=m.L;
  }
  for(let i=0;i<N;i++){
   const hole=m.holes[i];
   a=edge+gap*(N-i-1);
   b=i?m.holes[i-1].x-gap:m.L-edge;
   for(let j=0;j<19;j++){
    hole.x=(a+b)/2;
    if(resonance(m,i+1)>target(m,i+1))a=hole.x;else b=hole.x;
   }
   hole.x=Math.max(a,Math.min(b,hole.x));
  }
 }
 m.L=+m.L.toFixed(2);m.holes.forEach(t=>t.x=+t.x.toFixed(2));
 return m;
}

if(typeof module!=="undefined") module.exports={preset,design,resonance,target,cents,speed};
