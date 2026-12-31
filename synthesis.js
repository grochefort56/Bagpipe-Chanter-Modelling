"use strict";
// Reduced-order time-domain model. Parallel bandpass modes fitted at the
// passive network's reactance zeros. SI pressure (Pa) and jet velocity (m/s).
function simulate(m,mask,register,params={},duration=2.2,sr=48000){
 return synthesizeModes(passiveBank(m,mask),register,params,duration,sr);
}
// Passive resonances depend on the fingering, not on the drive level.
// Reuse this calculation for independent attacks across the sweep.
function passiveBank(m,mask){
 const h=m.head,c=speed(m)/1000;
 const responseAt=network(m,mask,{passive:true}),modes=[];
 const step=Math.min(90,c*1000/(28*(m.L+h.length+slideLength(h))));
 let prev=responseAt(25)[1];
 for(let f=25+step;f<10000&&modes.length<8;f+=step){
  const y=responseAt(f)[1];
  if(prev<0&&y>=0){
   const mode=locate(responseAt,f-step/2,step*1.36);
   if(mode.Q>1&&mode.height>0)modes.push({...mode,index:modes.length+1});
  }
  prev=y;
 }
 const field=network(m,mask,{passive:true,emission:true});
 const port=windowArea(h);
 for(const v of modes){
  const {sources,inputZ}=field(v.f);
  // Convert the network's flows to m³/s per unit modal pressure (reed)
  // or per unit window velocity (flute). Lengths in metres from here.
  const scale=h.kind==="reed"?scaleC(invC(inputZ),1e-6/(1.204*c)):[port*1e-6,0];
  v.ports=sources.map(p=>({x:(p.x-m.L/2)*.001,y:p.y*.001,z:p.z*.001,q:mulC(p.q,scale)}));
 }
 return {h,c,port,modes,law:h.kind==="whistle"?windLaw(h):null,angle:m.micAngle??90};
}
function synthesizeModes({h,c,port,modes,law,angle:micAngle},register,params={},duration=2.2,sr=48000){
 const reed=h.kind==="reed",rho=1.204;
 const selected=modes.find(v=>v.index===register);
 if(!selected)throw Error("Mode passif introuvable. Essaie un autre registre.");
 const sub=4,fs=sr*sub,dt=1/fs;
 // Coherent monopoles at one metre from the middle of the instrument.
 // Remove only the common 1 m propagation delay. Retain relative phases.
 const angle=(micAngle??90)*Math.PI/180;
 const bank=modes.map(v=>{
  const w=2*Math.PI*v.f/fs;
  const alpha=Math.sin(w)/(2*Math.min(v.Q,250));
  const gain=reed?v.height*rho*c:v.height/(rho*c*port);
  let real=0,imag=0;
  for(const p of v.ports){
   const d=Math.hypot(Math.cos(angle)-p.x,p.y,Math.sin(angle)-p.z);
   const phi=2*Math.PI*v.f*(d-1)/c,co=Math.cos(phi),si=Math.sin(phi);
   real+=(p.q[0]*co+p.q[1]*si)/d;
   imag+=(p.q[1]*co-p.q[0]*si)/d;
  }
  // i omega rho / (4 pi) times complex flow. Approximate the quadrature
  // component by the resonator's two states at its centre frequency.
  const k=.5*rho*v.f,quad=k*real/Math.sin(w);
  return {x:0,y:0,a:2*Math.cos(w)/(1+alpha),b:(alpha-1)/(1+alpha),g:gain*alpha/(1+alpha),
   emit:-k*imag+quad*Math.cos(w),lag:-quad};
 });
 const jet=params.jet??28,width=(h.kind==="whistle"?h.cut:params.distance??9)*.001,thick=(h.kind==="whistle"?h.channel:params.thickness??1)*.001;
 const off=(params.offset??.1)*.001,spread=(params.spread??.4)*thick;
 const convection=params.convection??.4;
 const gainJet=thick*Math.exp(Math.min(4.5,(params.growth??.3)*width/thick));
 const dipole=4/Math.PI*Math.sqrt(2*thick*width);
 const jetFactor=rho*dipole*spread/width,loss=rho/(2*(params.contraction??.65)**2);
 // An established jet, or an upstream pressure rise driving the windway.
 const transient=law&&params.rise>0,rise=(params.rise||26)*.001;
 const supply=transient?law.a*jet+law.b*jet*jet:0;
 const mass=transient?rho*h.windway*.001*fs:0;
 let speedJet=transient?0:jet,travel=0,tail=0,head=0;
 const capacity=Math.ceil(fs*(.25+width/(convection*jet)))+8;
 const distances=new Float64Array(capacity),perturb=new Float64Array(capacity);
 const omega=2*Math.PI*h.fr;
 const direct=bank.reduce((s,v)=>s+v.g,0);
 let aperture=1,velocity=0,response=0,previous=0,filtered=0,dc=0,seed=217;
 let flowSum=0,flowCount=0;
 let lastInput=0,olderInput=0;
 let previousSplit=0,peak=0,contacts=0,maximum=0;
 const output=new Float32Array(Math.round(duration*sr));
 for(let j=0;j<output.length;j++){
  let sample=0;
  for(let z=0;z<sub;z++){
   const time=(j*sub+z)*dt;
   const blow=1-Math.exp(-time/rise);
   seed=(Math.imul(seed,1664525)+1013904223)|0;
   const noise=seed/2147483648;
   // An initial disturbance favours the requested register without fixing pitch.
   const attack=Math.sin(2*Math.PI*selected.f*time)*Math.exp(-time/.045);
   let drive,free=0;
   for(const v of bank)free+=v.a*v.x+v.b*v.y-v.g*olderInput;
   if(reed){
    const dp=h.pressure*1000*blow-response;
    const eq=1-dp/(h.closure*1000);
    velocity+=dt*(omega*omega*(eq-aperture)-omega*velocity/h.Q);
    aperture+=velocity*dt;
    if(aperture<0){aperture=0;velocity=Math.max(0,-.08*velocity);contacts++}
    // Implicit Bernoulli junction: solve |q|²/K² + direct*|q| = |Pfree|.
    const displacement=-h.area*h.gap*.001*velocity+attack*8;
    const K=h.cd*h.width*h.gap*aperture*Math.sqrt(2/rho)*(1+.002*noise);
    const freeDrop=h.pressure*1000*blow-free-direct*displacement;
    const u=direct*K/2;
    drive=displacement+Math.sign(freeDrop)*K*(Math.sqrt(u*u+Math.abs(freeDrop))-u);
    // Orifice flow in ml/s, excluding reed displacement and the attack.
    if(j>=output.length/2){flowSum+=drive-displacement;flowCount++}
   }else{
    if(transient){
     // Backward Euler for rho L du/dt + a u + b u² = pressure(t).
     const rhs=mass*speedJet+supply*blow,B=mass+law.a;
     speedJet=2*rhs/(B+Math.sqrt(B*B+4*law.b*rhs));
    }
    // Locate the parcel which has travelled the window width, interpolating
    // displacement in convected distance even during the pressure transient.
    travel+=convection*speedJet*dt;
    distances[head]=travel;
    perturb[head]=gainJet*response/Math.max(.5,speedJet);
    const target=travel-width;
    let eta=0;
    if(target>=0){
     let next=(tail+1)%capacity;
     while(tail!==head&&distances[next]<=target){tail=next;next=(tail+1)%capacity}
     const frac=(target-distances[tail])/(distances[next]-distances[tail]||1);
     eta=perturb[tail]+frac*(perturb[next]-perturb[tail]);
    }
    head=(head+1)%capacity;
    const split=speedJet*(Math.tanh((eta-off)/spread)-Math.tanh(-off/spread));
    const dip=jetFactor*(split-previousSplit)*fs;previousSplit=split;
    const source=(transient?dip:blow*dip)+blow*(.2*noise+attack*2);
    // Couple the vena-contracta loss implicitly to this sample's velocity.
    const unloaded=free+direct*source;
    const velocityNow=2*unloaded/(1+Math.sqrt(1+4*loss*direct*Math.abs(unloaded)));
    drive=source-loss*velocityNow*Math.abs(velocityNow);
   }
   let total=0,radiated=0;
   for(const v of bank){
    const x=v.a*v.x+v.b*v.y+v.g*(drive-olderInput);
    v.y=v.x;v.x=x;
    total+=x;radiated+=v.emit*x+v.lag*v.y;
   }
   if(!Number.isFinite(total)||Math.abs(total)>(reed?2e5:200))throw Error("Calcul instable. Réduis la pression ou la vitesse de jet.");
   olderInput=lastInput;lastInput=drive;
   response=total;maximum=Math.max(maximum,Math.abs(response));
   // DC rejection and low pass before downsampling.
   dc+=.001*(radiated-dc);filtered+=.28*(radiated-dc-filtered);
   previous+=.28*(filtered-previous);sample+=previous/sub;
  }
  output[j]=sample;peak=Math.max(peak,Math.abs(sample));
 }
 const norm=.8/Math.max(peak,.0002);
 for(let i=0;i<output.length;i++)output[i]*=norm*Math.min(1,i/(.005*sr),(output.length-1-i)/(.03*sr));
 return {output,sr,maximum,meanFlow:flowCount?flowSum/flowCount:null,contacts:contacts/(output.length*sub),modes,pitch:pitchOf(output,sr)};
}
// Normalised difference pitch estimator. Reject transients and unvoiced windows.
function pitchOf(data,sr){
 const start=Math.floor(data.length*.55),n=Math.min(4096,data.length-start-Math.ceil(sr/60));
 if(n<1000)return NaN;
 let power=0;
 for(let i=0;i<n;i++)power+=data[start+i]**2;
 if(power/n<1e-7)return NaN;
 const d=[1];let sum=0;
 for(let lag=1;lag<sr/60;lag++){
  let error=0;
  for(let j=start;j<start+n;j+=2)error+=(data[j]-data[j+lag])**2;
  sum+=error;d.push(error*lag/(sum||1));
  if(lag>sr/4000&&d[lag-1]<.14&&d[lag]>d[lag-1]){
   const [a,b,c]=d.slice(-3);
   return sr/(lag-1+.5*(a-c)/(a-2*b+c));
  }
 }
 return NaN;
}
function waveFile({output,sr}){
 const buf=new ArrayBuffer(44+2*output.length),v=new DataView(buf);
 const textAt=(offset,text)=>[...text].forEach((x,i)=>v.setUint8(offset+i,x.charCodeAt(0)));
 textAt(0,"RIFF");textAt(8,"WAVEfmt ");textAt(36,"data");
 for(const [p,n] of [[4,buf.byteLength-8],[16,16],[24,sr],[28,2*sr],[40,output.length*2]])v.setUint32(p,n,true);
 for(const [p,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(p,n,true);
 output.forEach((v0,i)=>v.setInt16(44+2*i,Math.round(v0*32767),true));
 return buf;
}
