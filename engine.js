"use strict";
// All geometry in mm. Positive x from head to foot. Masks: true = open.
scales.push(["Écossaise · Sol–La",0,2,4,6,7,9,11,12,14]);
const round=x=>Math.round(x*100)/100;
function source(type){
 const [,a,,,,h]=families[type],small=type===2;
 if(type===6||type===7){
  const low=type===7;
  return {...source(0),kind:"whistle",socketLength:low?26:18,fitGap:.3,socketWall:2,pull:0,length:h,window:low?12:8,cut:low?6:4,
   channel:low?1.3:.9,windway:low?29:22,lip:low?2:1.5,stop:low?3:2,cover:0};
 }
 if(type===8)return {...source(4),length:15,tip:3.5,pressure:2.4,closure:6,width:7,gap:.45,volume:65,area:14};
 return {kind:type?"reed":"flute",length:type===3?17:type?h:42,tip:type?round(a*.68):3,
 width:small?6:10,gap:small?.45:.7,area:small?9:type===3?8:22,closure:12,
 pressure:5,fr:small?3800:2500,Q:3,cd:.65,volume:small?35:type===3?80:100,
 port:round(Math.min(11,a*.62)),stop:17,lip:3,cover:25};
}
function chart(m,style){
 const steps=scales[m.scale].slice(1);
 const scot=["00000000","00000001","00000011","00000110","00001110","00010001","00110001","01110001","11100001"];
 const n=style==="scot"?8:style==="open"?6:steps.length-1;
 m.style=style;
 m.rows=steps.map((s,i)=>{
  const j=style==="open"&&s===12?0:Math.min(i,n);
  const mask=style==="scot"?Array.from(scot[j],v=>v==="1"):Array.from({length:n},(_,k)=>k>=n-j);
  return {s,mask,mode:style==="open"&&s===12?2:1,offset:0};
 });
 return n;
}
function instrument(type){
 const m=preset(type);
 m.head=source(type);m.nodes=[];m.reach=35;m.minGap=12;
 // Illustrative profiles fitted to the octave of the default head, not measured bores.
 if(type===1||type===2)m.nodes.push({u:.4,d:type===1?14.8:9.68});
 const scot=[3,4,5,8].includes(type);
 if(type===3)m.tuning="harmonic";
 if(scot)m.scale=5;
 if(type===3||type===8){
  m.mount={length:20,diameter:type===3?11:12,depth:13,mouth:7};
  m.vents=[{back:18,d:type===3?5:3,angle:90,pair:true}];
 }
 chart(m,scot?"scot":"open");
 return solve(m);
}
const tenon=m=>m.mount?m.mount.length-m.mount.depth:0;
// Insertion measured from the mouth of the seat to the outlet of the staple.
// Old projects assumed full seating. The staple outlet retains its own bore
// at the step into the unfilled frustum, with continuous pressure and flow.
const provisionalDepth=max=>round(max-Math.min(max/2,1));
const insertion=m=>m.mount?(m.mount.insertion??m.mount.depth):0;
function seatAir(m){
 const t=m.mount,free=t&&m.head.kind==="reed"?t.depth-insertion(m):0;
 return {free,r:(m.a+(free?(t.mouth-m.a)*free/t.depth:0))/2};
}
const vents=m=>(m.vents||[]).flatMap((t,j)=>[t.angle,...(t.pair?[t.angle-180]:[])].map(angle=>({x:round(m.L-t.back),d:t.d,angle,vent:j})));
const openings=m=>[...m.holes,...vents(m)].sort((a,b)=>a.x-b.x);
// The head length stops at the internal shoulder. Pulling out exposes a
// short wider cylinder between the shoulder and the end face of the body.
const slideLength=h=>h.kind==="whistle"?(h.pull??0):0;
function whistleSocket(m){
 const h=m.head,length=h.socketLength??(m.type===7?26:18),gap=h.fitGap??.3,wall=h.socketWall??2;
 const pull=slideLength(h),overlap=round(length-pull);
 const diameters=[m.a,bore(m,Math.min(length,m.L)),...profile(m).filter(t=>t.x<length).map(t=>t.d)];
 const tube=Math.max(...diameters)+2*m.w,inside=tube+gap;
 const room=Math.min(m.L,...openings(m).map(t=>t.x-t.d/2));
 return {length,gap,wall,pull,overlap,tube,inside,outside:inside+2*wall,room,taper:Math.max(...diameters)-Math.min(...diameters)};
}
// Steady pressure drop in Pa for the mean exit speed in m/s.
function windLaw(h){
 const key=[h.windway,h.channel,h.window].join("/");
 const data=h.flowFit;
 if(data?.key===key)return {a:data.a,b:data.b,calibrated:true};
 // Parallel-plate viscous term and ideal dynamic head, before calibration.
 return {a:12*1.81e-5*h.windway*.001/(h.channel*.001)**2,b:1.204/2,calibrated:false};
}
const windowArea=h=>h.kind==="whistle"?h.window*h.cut:Math.PI*(h.port/2)**2*(1-h.cover/100);
const endRadius=h=>Math.sqrt(windowArea(h)/Math.PI);
const endStop=h=>h.kind==="whistle"?h.cut/2:h.stop;
const endLength=h=>h.lip+(h.kind==="whistle"?.6*endRadius(h):.3*h.port);
function clearance(m){
 const holes=[...m.holes,...(m.vents||[]).map(t=>({x:m.L-t.back,d:t.d}))].sort((a,b)=>a.x-b.x);
 return holes.every((t,i)=>t.x>t.d/2&&t.x+t.d/2<m.L&&(!i||t.x-holes[i-1].x>(t.d+holes[i-1].d)/2+.01));
}
function profile(m){
 return [{x:0,d:m.a},...m.nodes.map(t=>({x:t.u*m.L,d:t.d})),{x:m.L,d:m.b}];
}
function bore(m,x){
 const pts=profile(m);
 for(let i=1;i<pts.length;i++){
  const p=pts[i-1],q=pts[i];
  if(x<=q.x)return p.d+(q.d-p.d)*(x-p.x)/(q.x-p.x);
 }
 return m.b;
}
// Degrees measured from the written low G. Ratios relative to low A.
const ratios={
 harmonic:[[7,8],[1,1],[9,8],[5,4],[4,3],[3,2],[5,3],[7,4],[2,1]],
 macneill:[[8,9],[1,1],[9,8],[5,4],[27,20],[3,2],[5,3],[9,5],[2,1]]
};
const lowA=m=>m.lowA??m.pitch*2**((m.base+2-69)/12);
function ratioFor(m,row){
 const degree=scales[5].indexOf(row.s,1)-1;
 return m.scale===5?ratios[m.tuning]?.[degree]:null;
}
function goal(m,row){
 const r=ratioFor(m,row);
 const nominal=m.scale===5?lowA(m)*(r?r[0]/r[1]:2**((row.s-2)/12)):m.pitch*2**((m.base+row.s-69)/12);
 return nominal*2**(row.offset/1200);
}
function airflow(h){
 const ratio=h.pressure/h.closure;
 const gap=h.gap*Math.max(0,1-ratio);
 return {gap,flow:h.cd*h.width*gap*Math.sqrt(2*h.pressure*1000/1.204)}; // ml/s
}
function compile(m,passive=false){
 const h=m.head,c=speed(m);
 const seg=[...m.nodes.map(t=>({x:t.u*m.L,d:t.d})),...[...m.holes,...vents(m)].map((t,i)=>({x:t.x,d:bore(m,t.x),i,t})),{x:0,d:m.a}].sort((a,b)=>b.x-a.x);
 let x=m.L,r=m.b/2;
 for(const g of seg){
  g.R=r;g.l=x-g.x;g.r=g.d/2;g.s=g.l?(r-g.r)/g.l:0;
  if(g.t){
   const b=g.t.d/2;
   g.area=b*b;g.len=m.w+b*(.82+.6*Math.max(0,1-b/g.r));
  }
  x=g.x;r=g.r;
 }
 const reed=h.kind==="reed", flow=airflow(h).flow;
 const air=1.204*c/1000, area=windowArea(h)/Math.PI;
 const end=endLength(h)+.82*Math.sqrt(area);
 const extra=reed?h.tip/2:r;
 if(tenon(m))seg.push({R:r,r,l:tenon(m),s:0});
 const seat=seatAir(m);
 if(seat.free>0)seg.push({R:r,r:seat.r,l:seat.free,s:(r-seat.r)/seat.free});
 if(slideLength(h)){
  const radius=whistleSocket(m).inside/2;
  seg.push({R:radius,r:radius,l:h.pull,s:0});
 }
 seg.push({R:r,r:extra,l:h.length,s:(r-extra)/h.length});
 const limit=Math.min(12000,c/(4.05*Math.max(...seg.map(g=>g.len||0),reed?1:Math.max(h.stop,end))));
 // exp(i wt), q = rho*c*Im(U)/pi, pressure real at the source plane.
 function residual(f,mask){
  const k=2*Math.PI*f/c;
  let p=Math.sin(.61*m.b/2*k),q=-(m.b*m.b/4)*Math.cos(.61*m.b/2*k);
  for(const g of seg){
   const C=Math.cos(k*g.l),S=Math.sin(k*g.l),v=q/g.R+g.s*p/k,u=g.R*p;
   p=(C*u-S*v)/g.r;
   q=g.r*(S*u+C*v-g.s*p/k);
   if(g.t)q+=p*g.area*(g.t.vent!==undefined||mask[g.i]?-1/Math.tan(k*g.len):Math.tan(k*m.w));
  }
  if(!reed)return q+p*(r*r*Math.tan(k*endStop(h))-area/Math.tan(k*end));
  // Linearised Bernoulli valve and moving blades. Pressure in Pa, flow in ml/s.
  const a=1-(f/h.fr)**2,b=f/(h.fr*h.Q),den=a*a+b*b;
  const motion=2*Math.PI*f*h.area*h.gap*.001/(1000*h.closure);
  const valve=h.pressure<h.closure?flow/(1000*(h.closure-h.pressure)):0;
  const reactive=!passive&&h.pressure<h.closure?air*(motion*a+valve*b)/(Math.PI*den):0;
  return q+p*(k*h.volume/Math.PI+reactive);
 }
 return (mask,mode=1)=>{
  const step=c/(48*(m.L+h.length+slideLength(h)+(reed?0:h.stop)));
  let prev=residual(1,mask);
  for(let f=1+step;f<limit;f+=step){
   const y=residual(f,mask);
   if(y*prev<=0&&--mode===0){
    let lo=f-step,hi=f;
    for(let i=0;i<21;i++){
     const mid=(lo+hi)/2;
     if(residual(mid,mask)*prev>0)lo=mid;else hi=mid;
    }
    return (lo+hi)/2;
   }
   prev=y;
  }
  return NaN;
 };
}
function quickRows(m){
 const find=compile(m);
 return m.rows.map(row=>{
  const t=goal(m,row),f=find(row.mask,row.mode);
  return {...row,t,f,e:cents(f,t)};
 });
}
function solve(m,locks={}){
 // Start from existing holes for a constrained local adjustment.
 if(locks.holes){
  const shift=m.L-locks.origin;
  for(let i=0;i<m.holes.length;i++){
   const h=m.holes[i];
   h.x=round(h.x+shift);
   if(!locks.d[i])h.d=round(Math.min(h.d,m.d,bore(m,h.x)*.94));
  }
  if(!clearance(m))return m;
  refine(m,false,locks);
  return correctDesign(m,false,locks);
 }
 const n=m.rows[0].mask.length,g=m.d+1.5,edge=m.d/2+3;
 const foot=Math.max(0,...(m.vents||[]).map(t=>t.back+t.d/2));
 const angles=m.holes.map(t=>t.angle);
 let lo=2*edge+(n-1)*g+1+foot,hi=2400;
 if(locks.L&&m.L<=foot+n*1.5){m.holes=[];return m}
 for(let j=0;j<(locks.L?1:20);j++){
  if(!locks.L)m.L=round((lo+hi)/2);
  m.holes=Array.from({length:n},(_,i)=>{
   const x=edge+i*g+(m.L-foot-2*edge-(n-1)*g)*(.32+.6*i/n);
   const half=m.rows[n-i]?.s-m.rows[n-i-1]?.s===1;
   return {x:round(x),d:round(Math.min(m.d*(half?.64:1),bore(m,x)*.9)),angle:m.style==="scot"&&i===0?180:(angles.length===n?angles[i]:0)};
  });
  const row=m.rows[0];
  if(compile(m)(row.mask,row.mode)>goal(m,row))lo=m.L;else hi=m.L;
 }
 // Seed each first vent from its own target. Never reorder physical holes.
 for(let pass=0;pass<4;pass++)for(let i=n-1;i>=0;i--){
  const row=m.rows.find(t=>t.mask.indexOf(true)===i);
  if(!row)continue;
  const t=m.holes[i];
  let a=i?m.holes[i-1].x+g:edge,b=i===n-1?m.L-edge-foot:m.holes[i+1].x-g;
  if(b<=a)continue;
  for(let j=0;j<13;j++){
   t.x=round((a+b)/2);
   if(compile(m)(row.mask,row.mode)>goal(m,row))a=t.x;else b=t.x;
  }
 }
 for(const t of m.holes)t.d=round(Math.min(t.d,.94*bore(m,t.x)));
 refine(m,false,locks);
 return correctDesign(m,false,locks);
}
function refine(m,ergo,locks={}){
 const score=()=>{
  if(m.L<20||m.L>2400||!clearance(m))return Infinity;
  let cost=0;
  for(const {e} of quickRows(m))cost+=Number.isFinite(e)?Math.min(1e6,e*e):2e6;
  for(let i=0;i<m.holes.length;i++){
   const h=m.holes[i],p=m.holes[i-1];
   if(h.d>=bore(m,h.x))return Infinity;
   if(h.x<h.d/2+1||h.x>m.L-h.d/2-1||p&&h.x-p.x<(h.d+p.d)/2+1)return Infinity;
   if(ergo&&p){
    const arc=Math.sin((h.angle-p.angle)*Math.PI/360)*(bore(m,h.x)+2*m.w);
    const dist=Math.hypot(h.x-p.x,arc);
    cost+=18*(Math.max(0,dist-m.reach)**2+Math.max(0,m.minGap-dist)**2);
   }
  }
  return cost;
 };
 let best=score();
 const vars=locks.L?[]:[[m,"L"]];
 m.holes.forEach((t,i)=>{
  if(!locks.x?.[i])vars.push([t,"x"]);
  if(!locks.d?.[i])vars.push([t,"d"]);
 });
 function move(obj,key,v){
  obj[key]=v;
  if(key==="L"&&locks.holes)m.holes.forEach((h,i)=>{
   if(locks.x[i])h.x=round(v-locks.back[i]);
  });
 }
 for(const step of [8,4,2,1,.5,.2,.08])for(const [obj,key] of vars){
  const old=obj[key];let chosen=old;
  for(const sign of [-1,1]){
   move(obj,key,round(old+sign*step*(key==="d"?.22:1)));
   if(key==="d"&&(obj.d<1||obj.d>Math.min(m.d,bore(m,obj.x)*.97)))continue;
   const val=score();
   if(val<best){best=val;chosen=obj[key]}
  }
  move(obj,key,chosen);
 }
 return m;
}
