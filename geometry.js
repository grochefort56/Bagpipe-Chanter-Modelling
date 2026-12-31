"use strict";
// Indexed by longitudinal station and polar angle. A port cuts both skins.
// The two boundary curves are connected by a cylindrical chimney.
function practiceCap(m){
 const t=m.mount,h=m.head;
 const socket=t.diameter+.35,chamber=Math.max(socket+1,h.width+4);
 const length=75+Math.max(45,h.length+15)+t.length;
 const stations=[[0,11,5],[45,11,5],[62,chamber+5,5],[75,chamber+5,chamber],
  [length-t.length-3,chamber+5,chamber],[length-t.length,chamber+5,socket],[length,chamber+5,socket]];
 const faces=[];
 const ring=(x,d)=>Array.from({length:96},(_,i)=>[x,-d/2*Math.sin(i*Math.PI/48),d/2*Math.cos(i*Math.PI/48)]);
 const rings=[...stations.map(t=>ring(t[0],t[1])),...stations.reverse().map(t=>ring(t[0],t[2]))];
 rings.forEach((prev,j)=>{
  const next=rings[(j+1)%rings.length];
  for(let i=0;i<96;i++){
   const k=(i+1)%96,color=j<6?0:j===6||j===13?1:2;
   faces.push([prev[i],prev[k],next[i],color],[prev[k],next[k],next[i],color]);
  }
 });
 return {length,faces,socket,chamber};
}
function mesh(m,head=false){
 if(head&&m.type===8&&m.head.kind==="reed"&&m.mount)return practiceCap(m).faces;
 if(head&&m.head.kind==="whistle")return whistleMesh(m);
 const h=m.head,wall=head?h.lip:m.w;
 const pts=head?[{x:0,d:m.a},{x:h.stop+h.length,d:m.a}]:profile(m);
 const ports=head?[{x:h.stop,d:h.port,angle:0}]:[...m.holes,...(m.vents||[]).map(t=>({...t,x:m.L-t.back}))].sort((a,b)=>a.x-b.x);
 const end=pts.at(-1).x,div=head?96:48,faces=[];
 const R=x=>head?m.a/2:bore(m,x)/2;
 const tri=(a,b,c,color=0)=>faces.push([a,b,c,color]);
 function strip(a,b,color,flip=false){
  for(let i=1;i<a.length;i++){
   const p=a[i-1],q=a[i],r=b[i-1],s=b[i];
   if(flip){tri(p,r,q,color);tri(q,r,s,color)}
   else {tri(p,q,r,color);tri(q,s,r,color)}
  }
 }
 function ring(x,r,angle,cut=0){
  const half=Math.asin(Math.min(.99999,cut/r));
  const arr=Array.from({length:div+1},(_,i)=>{
   const a=angle+half+(Math.PI*2-2*half)*i/div;
   return [x,-r*Math.sin(a),r*Math.cos(a)];
  });
  if(!cut)arr[div]=arr[0];
  return arr;
 }
 const angle=t=>t.angle*Math.PI/180;
 let last=0,rot=angle(ports[0]);
 let outer=ring(0,R(0)+wall,rot),inner=ring(0,R(0),rot);
 if(head){
  const base=ring(-3,R(0)+wall,rot);
  strip(base,outer,0);
  for(let i=1;i<=div;i++){
   tri([-3,0,0],base[i],base[i-1],1);
   tri([0,0,0],inner[i-1],inner[i],2);
  }
 }else if(m.mount){
  const {length:L,diameter:D,mouth,depth}=m.mount;
  const outer0=ring(-L,D/2,rot),inner0=ring(-L,mouth/2,rot);
  const seat=ring(depth-L,R(0),rot),shoulder=ring(0,D/2,rot);
  strip(outer0,inner0,1,true);strip(outer0,shoulder,0);
  if(Math.abs(D/2-R(0)-wall)>1e-8)strip(shoulder,outer,1);
  strip(inner0,seat,2,true);
  if(depth<L)strip(seat,inner,2,true);
 }else strip(outer,inner,1,true);
 let second;
 function advance(x,a,y=0,port=false,pair=false){
  const o=ring(x,R(x)+wall,a,y),b=ring(x,R(x),a,y);
  function join(prev,inside,next,core){
   strip(prev,next,0);strip(inside,core,2,true);
   if(port){
    strip([prev[0],inside[0]],[next[0],core[0]],1,true);
    strip([prev.at(-1),inside.at(-1)],[next.at(-1),core.at(-1)],1);
   }
  }
  if(pair){
   const N=div/2;
   const half=(r,side)=>Array.from({length:N+1},(_,i)=>{
    const gap=Math.asin(Math.min(.99999,y/r));
    const t=a+side*Math.PI+gap+(Math.PI-2*gap)*i/N;
    return [x,-r*Math.sin(t),r*Math.cos(t)];
   });
   for(let j=0;j<2;j++){
    const prev=j&&second?second[0]:outer.slice(j*N,j*N+N+1);
    const core=j&&second?second[1]:inner.slice(j*N,j*N+N+1);
    const ext=y?half(R(x)+wall,j):o.slice(j*N,j*N+N+1);
    const int=y?half(R(x),j):b.slice(j*N,j*N+N+1);
    join(prev,core,ext,int);
    if(!j){o.splice(0,N+1,...ext);b.splice(0,N+1,...int)}
    else second=y?[ext,int]:null;
   }
  }else{
   join(outer,inner,o,b);
  }
  outer=o;inner=b;last=x;rot=a;
 }
 function plain(to,a){
  const x0=last,start=rot,delta=Math.atan2(Math.sin(a-rot),Math.cos(a-rot));
  const steps=Math.max(1,Math.ceil(Math.abs(delta)*div/Math.PI));
  const xs=Array.from({length:steps},(_,i)=>x0+(to-x0)*(i+1)/steps);
  for(const p of pts)if(p.x>x0&&p.x<to)xs.push(p.x);
  for(const x of [...new Set(xs)].sort((a,b)=>a-b))advance(x,start+delta*(x-x0)/(to-x0));
 }
 for(const t of ports){
  const d=t.d/2,a=angle(t),n=head?48:16;
  plain(t.x-d,a);
  const xs=Array.from({length:n},(_,i)=>t.x-d*Math.cos(Math.PI*(i+1)/n));
  for(const p of pts)if(p.x>t.x-d&&p.x<t.x+d)xs.push(p.x);
  for(const x of [...new Set(xs)].sort((a,b)=>a-b))advance(x,a,x>=t.x+d-1e-8?0:Math.sqrt(Math.max(0,d*d-(x-t.x)**2)),true,t.pair);
 }
 plain(end,rot);
 strip(outer,inner,1);
 return faces;
}
function stl(faces){
 const buf=new ArrayBuffer(84+50*faces.length),v=new DataView(buf);
 v.setUint32(80,faces.length,true);
 faces.forEach(([a,b,c],i)=>{
  const u=b.map((x,j)=>x-a[j]),w=c.map((x,j)=>x-a[j]);
  const n=u.map((_,j)=>u[(j+1)%3]*w[(j+2)%3]-w[(j+1)%3]*u[(j+2)%3]);
  const len=Math.hypot(...n);
  [...n.map(x=>x/len),...a,...b,...c].forEach((x,j)=>v.setFloat32(84+50*i+4*j,x,true));
 });
 return buf;
}
function viewer(canvas,m,head){
 const faces=mesh(m,head),ctx=canvas.getContext("2d"),W=canvas.width,H=canvas.height;
 const len=head&&m.head.kind==="reed"?practiceCap(m).length:head?(m.head.kind==="whistle"?m.head.windway+m.head.cut/2+whistleSocket(m).length:m.head.stop)+m.head.length:m.L+(m.mount?.length||0);
 let tilt=.32,roll=.42,zoom=1,drag,pan=0;
 function draw(){
  const s=W*.84*zoom/(len+(head?m.a:0)),ct=Math.cos(tilt),st=Math.sin(tilt),cr=Math.cos(roll),sr=Math.sin(roll);
  const map=([x,y,z])=>{x+=head?0:m.mount?.length||0;return [W/2+pan+s*((x-len/2)*ct+(z*cr+y*sr)*st),H/2+s*(y*cr-z*sr),s*((z*cr+y*sr)*ct-(x-len/2)*st)]};
  const pix=ctx.createImageData(W,H),depth=new Float32Array(W*H).fill(-Infinity);
  for(const [a,b,c,k] of faces){
   const [x,y,z]=map(a),[X,Y,Z]=map(b),[u,v,w]=map(c);
   const A=X-x,B=Y-y,C=u-x,D=v-y,det=A*D-B*C;
   if(Math.abs(det)<.00001)continue;
   const nx=B*(w-z)-(Z-z)*D,ny=C*(Z-z)-A*(w-z);
   const light=.55+.47*Math.abs((.5*det-.76*ny-.3*nx)/Math.hypot(nx,ny,det));
   const rgb=(k===2?[74,46,32]:k===1?[232,183,120]:head?[60,146,133]:[196,123,74]).map(n=>n*light);
   const right=Math.min(W-1,Math.ceil(Math.max(x,X,u))),bottom=Math.min(H-1,Math.ceil(Math.max(y,Y,v)));
   for(let j=Math.max(0,Math.floor(Math.min(y,Y,v)));j<=bottom;j++)for(let i=Math.max(0,Math.floor(Math.min(x,X,u)));i<=right;i++){
    const p=((i-x)*D-(j-y)*C)/det,q=(A*(j-y)-B*(i-x))/det;
    if(p<0||q<0||p+q>1)continue;
    const d=z+p*(Z-z)+q*(w-z),idx=j*W+i;
    if(d>depth[idx]){depth[idx]=d;pix.data.set([...rgb,255],idx*4)}
   }
  }
  ctx.putImageData(pix,0,0);
 }
 canvas.onpointerdown=e=>{drag=e;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(drag){
  if(e.shiftKey)pan+=(e.clientX-drag.clientX)*W/canvas.clientWidth;
  else {tilt+=(e.clientX-drag.clientX)*.009;roll+=(e.clientY-drag.clientY)*.015}
  drag=e;draw();
 }};
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.4,Math.min(6,zoom*Math.exp(-e.deltaY*.001)));draw()};
 canvas.ondblclick=()=>{zoom=1;tilt=.32;roll=.42;pan=0;draw()};
 draw();
}
function macro(m){
 const t=m.mount;
 return `# -*- coding: utf-8 -*-
import FreeCAD as App, Part, math
doc=App.newDocument("AtelierChanter")
V=App.Vector
stations=${JSON.stringify(profile(m).map(t=>[t.x,t.d/2]))}
wall=${m.w}
points=[V(x,r+wall,0) for x,r in stations]+[V(x,r,0) for x,r in reversed(stations)]
${t?`L,D,H,M=${JSON.stringify([t.length,t.diameter,t.depth,t.mouth])}
points=[V(-L,D/2,0),V(0,D/2,0)]+points+[V(H-L,stations[0][1],0),V(-L,M/2,0)]
points=[p for j,p in enumerate(points) if j==0 or (p-points[j-1]).Length>1e-8]`:""}
body=Part.Face(Part.makePolygon(points+[points[0]])).revolve(V(),V(1,0,0),360)
for x,r,angle in ${JSON.stringify(openings(m).map(t=>[t.x,t.d/2,t.angle]))}:
    a=math.radians(angle)
    cutter=Part.makeCylinder(r,100,V(x,0,0),V(0,-math.sin(a),math.cos(a)))
    body=body.cut(cutter)
assert body.isValid() and len(body.Solids)==1
obj=doc.addObject("Part::Feature","Chanter")
obj.Shape=body
doc.recompute()
if App.GuiUp:
    import FreeCADGui as Gui
    Gui.activeDocument().activeView().viewAxonometric()
    Gui.activeDocument().activeView().fitAll()
`;
}

// Block head with a straight rectangular windway, open window, ramped
// labium and an equal-area square chamber transitioning to a round bore.
function beakSize(h){
 const rim=Math.max(1.6,Math.min(3,h.lip+.45));
 return {width:h.window+2*rim,thickness:h.channel+2*rim,rim};
}
function whistleMesh(m){
 const socket=whistleSocket(m);
 const h=m.head,r=m.a/2,b=r*Math.sqrt(Math.PI)/2,w=h.window/2;
 const outside=Math.max(b+h.lip,b+h.channel+h.lip);
 const x0=h.windway,x1=x0+h.cut,end=x0+h.cut/2+h.length;
 const {rim}=beakSize(h),roll=.8;
 // Stations of a quarter-circle lip roll, then a smooth flare up to the window.
 const front=Array.from({length:7},(_,i)=>roll*(1-Math.cos(i*Math.PI/12)));
 for(let j=1;j<=16;j++)front.push(roll+(x0-roll)*j/16);
 const exit=front.length-1;
 const X=[...front,x1,x1+(end-x1)*.38,x1+(end-x1)*.6,end];
 const cuts=extra=>[...new Set([-outside,...Array.from({length:17},(_,j)=>b*(j-8)/8),outside,...extra])].sort((a,b)=>a-b);
 const rimCuts=Array.from({length:6},(_,i)=>outside-(outside-w)*(i+1)/7);
 const Y=cuts([-w,w,...rimCuts,...rimCuts.map(v=>-v)]);
 const Z=cuts([b+h.channel,...Array.from({length:6},(_,i)=>outside-h.lip*(i+1)/7)]);
 const occupied=(i,j,k)=>{
  if(i<0||i>=X.length-1||j<0||k<0||j>=Y.length-1||k>=Z.length-1)return false;
  const y=Math.abs((Y[j]+Y[j+1])/2),z=(Z[k]+Z[k+1])/2;
  if(i<exit)return !(y<w&&z>b&&z<b+h.channel);
  if(i===exit&&y<w&&z>=b)return false;
  return !(y<b&&Math.abs(z)<b);
 };
 function point(i,j,k){
  const y=Y[j],z=Z[k],x=X[i];
  if(i===X.length-1){
   const t=Math.max(Math.abs(y),Math.abs(z)),R=t>b+.000001?socket.outside/2:r;
   return [x,y*R/Math.hypot(y,z),z*R/Math.hypot(y,z)];
  }
  if(i<exit){
   const t=Math.max(0,(x-roll)/(x0-roll)),flare=t*t*(3-2*t);
   const edge=rim-(x<roll?roll-Math.sqrt(Math.max(0,roll**2-(x-roll)**2)):0);
   // Preserve the straight rectangular air channel. Round only the exterior.
   const dy=Math.max(0,(Math.abs(y)-w)/(outside-w));
   const dz=z<b?(b-z)/(b+outside):Math.max(0,(z-b-h.channel)/h.lip);
   const scale=edge*Math.max(dy,dz)/(Math.hypot(dy,dz)||1);
   const lipY=Math.sign(y)*(Math.min(w,Math.abs(y))+dy*scale);
   const lipZ=z<b?b-dz*scale:z>b+h.channel?b+h.channel+dz*scale:z;
   return [x,lipY+(y-lipY)*flare,lipZ+(z-lipZ)*flare];
  }
  if(i===exit+1&&z>=b)return [x,y,b+.32*(z-b)/(outside-b)];
  return [x,y,z];
 }
 const faces=[];
 for(let i=0;i<X.length-1;i++)for(let j=0;j<Y.length-1;j++)for(let k=0;k<Z.length-1;k++){
  if(!occupied(i,j,k))continue;
  for(let axis=0;axis<3;axis++)for(const dir of [-1,1]){
   // Leave the outlet open for the integral sleeve.
   if(axis===0&&dir===1&&i===X.length-2)continue;
   const ijk=[i,j,k];ijk[axis]+=dir;
   if(occupied(...ijk))continue;
   ijk[axis]-=dir<0?dir:0;
   const corners=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{
    const p=ijk.slice();p[(axis+1)%3]+=u;p[(axis+2)%3]+=v;
    return point(...p);
   });
   if(dir<0)corners.reverse();
   const [a,c,d,e]=corners;
   faces.push([a,c,d,0],[a,d,e,0]);
  }
 }
 // Join the two non-uniform rim contours to circular rings without
 // coincident caps. Each ring is ordered counterclockwise in the yz plane.
 const rimPoints=[new Map(),new Map()];
 for(const face of faces)for(const p of face.slice(0,3)){
  if(p[0]===end)rimPoints[Math.hypot(p[1],p[2])>r+.001?1:0].set(p.join(),p);
 }
 const tau=2*Math.PI;
 const angle=p=>(Math.atan2(p[2],p[1])+tau)%tau;
 const [inner,outer]=rimPoints.map(map=>Array.from(map.values()).sort((a,b)=>angle(a)-angle(b)));
 const ring=(x,R)=>Array.from({length:192},(_,j)=>[x,R*Math.cos(j*tau/192),R*Math.sin(j*tau/192)]);
 function connect(A,B,inside=false){
  let i=0,j=0;
  while(i<A.length||j<B.length){
   const a=A[i%A.length],b=B[j%B.length];
   const u=i===A.length?Infinity:i===A.length-1?tau:angle(A[i+1]);
   const v=j===B.length?Infinity:j===B.length-1?tau:angle(B[j+1]);
   const tri=u<=v?[a,A[++i%A.length],b]:[a,B[++j%B.length],b];
   if(inside)tri.reverse();
   faces.push([...tri,inside?2:0]);
  }
 }
 const R=socket.inside/2,T=socket.outside/2,x=end+socket.length;
 const base=ring(end,R),lip=ring(x-.6,R),entry=ring(x,R+.45),tip=ring(x,T-.25);
 const shoulder=ring(end+1,T),edge=ring(x-.3,T);
 connect(inner,base,true);connect(base,lip,true);connect(lip,entry,true);
 connect(outer,shoulder);connect(shoulder,edge);connect(edge,tip);connect(tip,entry);
 return faces;
}
