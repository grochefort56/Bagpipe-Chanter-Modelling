"use strict";
// Frequency-domain network, exp(+i omega t). Flow variable rho*c*U in Pa mm².
// All radii in mm. One pressure unknown per junction and one flow per vent.
const addC=([a,b],[c,d])=>[a+c,b+d],subC=([a,b],[c,d])=>[a-c,b-d];
const mulC=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],scaleC=([a,b],k)=>[a*k,b*k];
function invC([a,b]){const n=a*a+b*b;return [a/n,-b/n]}
const divC=(a,b)=>mulC(a,invC(b)),I_C=[0,1],ONE_C=[1,0],ZERO_C=[0,0];
const absC=z=>Math.hypot(...z);
function linearC(mat){
 const n=mat.length;
 for(let j=0;j<n;j++){
  let pivot=j;
  for(let i=j+1;i<n;i++)if(absC(mat[i][j])>absC(mat[pivot][j]))pivot=i;
  [mat[j],mat[pivot]]=[mat[pivot],mat[j]];
  const row=mat[j],rec=invC(row[j]);
  for(let k=j+1;k<=n;k++)row[k]=mulC(row[k],rec);
  for(let i=j+1;i<n;i++){
   const r=mat[i],g=r[j];
   if(!g[0]&&!g[1])continue;
   for(let k=j+1;k<=n;k++)r[k]=subC(r[k],mulC(g,row[k]));
  }
 }
 const answer=[];
 for(let i=n-1;i>=0;i--){
  let v=mat[i][n];
  for(let j=i+1;j<n;j++)v=subC(v,mulC(mat[i][j],answer[j]));
  answer[i]=v;
 }
 return answer;
}
function duct(f,c,L,r,R,loss,meanRadius){
 // First-order Kirchhoff boundary layers at the logarithmic mean radius.
 const k=2*Math.PI*f/c,rad=meanRadius??(Math.abs(R-r)<1e-8?r:(R-r)/Math.log(R/r));
 const delta=Math.sqrt(15.1/(Math.PI*f))/(2*rad)*loss;
 const a=delta*(1+.4/Math.sqrt(.71)),b=delta*(1-.4/Math.sqrt(.71));
 const K=[k*(1+a),-k*a],Z=[1+b,-b];
 const x=K[0]*L,y=K[1]*L;
 const S=[Math.sin(x)*Math.cosh(y),Math.cos(x)*Math.sinh(y)];
 const C=[Math.cos(x)*Math.cosh(y),-Math.sin(x)*Math.sinh(y)];
 const slope=scaleC(divC(S,K),(R-r)/L);
 const A=scaleC(subC(scaleC(C,R),slope),1/r),D=scaleC(addC(scaleC(C,r),slope),1/R);
 const B=scaleC(mulC(I_C,mulC(S,Z)),1/(Math.PI*r*R));
 return [A,B,divC(subC(mulC(A,D),ONE_C),B),D];
}
function radiation(k,r,flange){
 return [(flange?.5:.25)*k*k/Math.PI,(flange?.82:.61)*k/(Math.PI*r)];
}
function network(m,mask,settings={}){
 const h=m.head,c=speed(m),reed=h.kind==="reed",loss=settings.loss??1;
 const neck=tenon(m),seat=seatAir(m);
 const pull=slideLength(h);
 const chain=[{x:-h.length-neck-seat.free-pull,r:(reed?h.tip:m.a)/2},
  ...(pull?[{x:-neck-pull,r:whistleSocket(m).inside/2,socket:true,inlet:m.a/2}]:[]),
  ...(seat.free?[{x:-neck-seat.free,r:seat.r,inlet:m.a/2}]:[]),
  ...(neck?[{x:-neck,r:m.a/2}]:[]),...profile(m).map(t=>({x:t.x,r:t.d/2}))];
 [...m.holes,...vents(m)].forEach((t,i)=>{
  let p=chain.find(g=>Math.abs(g.x-t.x)<1e-8);
  if(!p){p={x:t.x,r:bore(m,t.x)/2};chain.push(p)}
  (p.branches??=[]).push({hole:t,open:t.vent!==undefined||mask[i]});
 });
 chain.sort((a,b)=>a.x-b.x);
 // Redundant collinear stations must not change the boundary-layer averaging.
 for(let i=chain.length-2;i>1;i--){
  const [a,b,d]=chain.slice(i-1,i+2);
  if(b.x>0&&!b.branches&&Math.abs((b.r-a.r)*(d.x-a.x)-(d.r-a.r)*(b.x-a.x))<1e-8)chain.splice(i,1);
 }
 const ports=[],closed=[];
 chain.forEach((p,i)=>{
  for(const {hole,open} of p.branches||[]){
   const r=hole.d/2,a=hole.angle*Math.PI/180;
   const g={i,r,L:m.w+(open?.6*Math.max(0,1-r/p.r)*r:0),x:p.x,y:(p.r+m.w)*Math.sin(a),z:(p.r+m.w)*Math.cos(a)};
   (open?ports:closed).push(g);
  }
 });
 ports.push({i:chain.length-1,r:m.b/2,x:m.L,y:0,z:0,L:0});
 const n=chain.length,N=n+ports.length;
 return f=>{
  const k=2*Math.PI*f/c;
  const M=Array.from({length:N},()=>Array(N+1).fill(ZERO_C));
  const inc=(i,j,z)=>M[i][j]=addC(M[i][j],z);
  for(let i=1;i<n;i++){
   const p=chain[i-1],q=chain[i],[A,B,,D]=duct(f,c,q.x-p.x,p.r,p.socket?p.r:(q.inlet??q.r),loss);
   const v=invC(B),neg=scaleC(v,-1);
   inc(i-1,i-1,mulC(D,v));inc(i,i,mulC(A,v));inc(i-1,i,neg);inc(i,i-1,neg);
  }
  for(const g of closed){
   const [A,,C]=duct(f,c,g.L,g.r,g.r,loss);
   inc(g.i,g.i,divC(C,A));
  }
  // p_node = A Zrad u + B u ; u_node = C Zrad u + D u.
  ports.forEach((g,j)=>{
   const [A,B,C,D]=g.L?duct(f,c,g.L,g.r,g.r,loss):[ONE_C,ZERO_C,ZERO_C,ONE_C];
   inc(n+j,g.i,[-1,0]);inc(n+j,n+j,B);inc(g.i,n+j,D);
   ports.forEach((t,l)=>{
    if(j!==l&&settings.mutual===false)return;
    const d=Math.hypot(t.x-g.x,t.y-g.y,t.z-g.z);
    const z=j===l?radiation(k,g.r,!!g.L):scaleC([Math.sin(k*d),Math.cos(k*d)],k/(4*Math.PI*d));
    inc(n+j,n+l,mulC(A,z));inc(g.i,n+l,mulC(C,z));
   });
  });
  let chimney,windowFlow;
  if(reed){
   inc(0,0,[0,k*h.volume]);
   if(!settings.passive&&h.pressure<h.closure){
    const u=f/h.fr,H=invC([1-u*u,u/h.Q]);
    const moving=2*Math.PI*f*h.area*h.gap*.001/(1000*h.closure);
    const valve=airflow(h).flow/(1000*(h.closure-h.pressure));
    // Only the reactive shift of the linearised source enters the tuning estimate.
    inc(0,0,[0,1.204*c/1000*(moving*H[0]-valve*H[1])]);
   }
  }else{
   const [A,,C]=duct(f,c,endStop(h),m.a/2,m.a/2,loss);
   inc(0,0,divC(C,A));
   const b=endRadius(h);
   const [a,v,w,d]=duct(f,c,endLength(h),b,b,loss),z=radiation(k,b,true);
   if(settings.emission)windowFlow=scaleC(invC(addC(mulC(w,z),d)),-1);
   chimney=divC(addC(mulC(a,z),v),addC(mulC(w,z),d));
  }
  M[0][N]=ONE_C;
  const solution=linearC(M),z=solution[0];
  if(settings.emission){
   // Unit normalised inflow. Window flow is outward, opposite to inflow.
   const sources=ports.map(({x,y,z},j)=>({x,y,z,q:solution[n+j]}));
   if(!reed)sources.push({x:chain[0].x,y:0,z:m.a/2+h.lip,q:windowFlow});
   return {sources,inputZ:z};
  }
  if(settings.field)return {chain,pressures:solution.slice(0,n),c,loss};
  // Inverse response: admittance for a reed, series impedance for a flute.
  return reed?invC(z):addC(z,chimney);
 };
}
// Reconstruct each segment from its solved boundary pressures. Keep the
// original segment's K and impedance when evaluating a partial length.
function standingField(m,mask,f){
 const {chain,pressures,c,loss}=network(m,mask,{field:true})(f);
 const samples=[];
 for(let i=1;i<chain.length;i++){
  const a=chain[i-1],b=chain[i];
  if(b.x<=0)continue;
  const L=b.x-a.x,R=b.r,r=a.r;
  const mean=Math.abs(R-r)<1e-8?r:(R-r)/Math.log(R/r);
  const [A,B]=duct(f,c,L,r,R,loss),end=pressures[i];
  const q=divC(subC(pressures[i-1],mulC(A,end)),B);
  const count=Math.max(2,Math.ceil(480*L/m.L));
  for(let j=0;j<=count;j++){
   const d=L*(1-j/count),radius=R+(r-R)*d/L;
   const [u,v,w,z]=d?duct(f,c,d,radius,R,loss,mean):[ONE_C,ZERO_C,ZERO_C,ONE_C];
   const p=addC(mulC(u,end),mulC(v,q));
   const flow=addC(mulC(w,end),mulC(z,q));
   samples.push({x:b.x-d,r:radius,p,flow,velocity:scaleC(flow,1/(Math.PI*radius**2))});
  }
 }
 return samples;
}
function locate(fn,seed,spacing){
 if(!(seed>0))return {f:NaN};
 const width=Math.min(.17*seed,.37*spacing);
 // Search for an increasing reactance crossing near a lossless mode.
 let lo=seed-width,hi=seed+width,a=fn(lo)[1],b=fn(hi)[1];
 if(!(a<0&&b>0)){
  let best=Infinity,prev=lo,last=a;
  for(let j=1;j<=16;j++){
   const x=seed+width*(j/8-1),y=fn(x)[1];
   if(last<=0&&y>=0&&Math.abs((prev+x)/2-seed)<best){
    best=Math.abs((prev+x)/2-seed);lo=prev;hi=x;a=last;b=y;
   }
   prev=x;last=y;
  }
  if(!Number.isFinite(best))return {f:NaN};
 }
 for(let j=0;j<14;j++){
  const mid=lo+(hi-lo)*Math.max(.15,Math.min(.85,-a/(b-a))),v=fn(mid)[1];
  if(v<0){lo=mid;a=v}else{hi=mid;b=v}
  if(hi-lo<.0002)break;
 }
 const f=(lo+hi)/2,R=fn(f)[0],df=.0002*f;
 const slope=(fn(f+df)[1]-fn(f-df)[1])/(2*df);
 if(!(R>0&&slope>0))return {f:NaN};
 return {f,Q:f*slope/(2*R),height:1/R};
}
function modesFor(m,mask,settings={}){
 const find=compile(m,settings.passive),fn=network(m,mask,settings);
 const spacing=speed(m)/(2*(m.L+m.head.length+slideLength(m.head)));
 const modes=[];
 return j=>{
  while(modes.length<j){
   const last=modes.at(-1)?.f;
   let mode=locate(fn,find(mask,modes.length+1),spacing);
   // A narrow lossless pole may disappear under loading. Never count the
   // same crossing twice just because two lossless seeds bracket it.
   if(last&&!(mode.f>last*1.0001)){
    const step=spacing/18;
    mode={f:NaN};
    let prev=fn(last+step/2)[1];
    for(let f=last+1.5*step;f<Math.min(12000,last+2.7*spacing);f+=step){
     const y=fn(f)[1];
     if(prev<0&&y>=0){
      mode=locate(fn,f-step/2,step*1.36);
      if(mode.f>last)break;
     }
     prev=y;
    }
   }
   modes.push(mode);
  }
  return modes[j-1];
 };
}
function detailed(m,rows=m.rows,settings={}){
 return rows.map(row=>{
  const mode=modesFor(m,row.mask,settings)(row.mode),t=goal(m,row);
  return {...row,...mode,t,e:cents(mode.f,t)};
 });
}
const evaluate=m=>detailed(m);
function correctDesign(m,ergo,locks={}){
 const rows=m.rows;
 for(let iter=0;iter<2;iter++){
  const approx=quickRows(m),exact=evaluate(m);
  m.rows=rows.map((r,i)=>{
   const diff=approx[i].e-exact[i].e;
   return {...r,offset:r.offset+(Number.isFinite(diff)?diff:0)};
  });
  if(!locks.L&&!locks.holes&&!iter&&Number.isFinite(exact[0].e)&&Math.abs(exact[0].e)<120){
   const ratio=2**(exact[0].e/1200);
   if(m.holes.every((t,i)=>!i||(t.x-m.holes[i-1].x)*ratio>(t.d+m.holes[i-1].d)/2+1)){
    m.L=round(m.L*ratio);
    for(const t of m.holes)t.x=round(t.x*ratio);
   }
  }
  refine(m,ergo,locks);m.rows=rows;
 }
 return m;
}
