"use strict";
// Reduced-order time-domain model. Parallel bandpass modes fitted at the
// passive network's reactance zeros. SI pressure (Pa) and jet velocity (m/s).
function simulate(m,mask,register,params={},duration=2.2,sr=48000){
 const h=m.head,reed=h.kind==="reed",rho=1.204,c=speed(m)/1000;
 const responseAt=network(m,mask,{passive:true}),modes=[];
 const step=Math.min(90,c*1000/(28*(m.L+h.length)));
 let prev=responseAt(25)[1];
 for(let f=25+step;f<10000&&modes.length<8;f+=step){
  const y=responseAt(f)[1];
  if(prev<0&&y>=0){
   const mode=locate(responseAt,f-step/2,step*1.36);
   if(mode.Q>1&&mode.height>0)modes.push({...mode,index:modes.length+1});
  }
  prev=y;
 }
 const selected=modes.find(v=>v.index===register);
 if(!selected)throw Error("Mode passif introuvable. Essaie un autre registre.");
 const sub=4,fs=sr*sub,dt=1/fs;
 const port=windowArea(h);
 const bank=modes.map(v=>{
  const w=2*Math.PI*v.f/fs;
  const alpha=Math.sin(w)/(2*Math.min(v.Q,250));
  const gain=reed?v.height*rho*c:v.height/(rho*c*port);
  return {x:0,y:0,a:2*Math.cos(w)/(1+alpha),b:(alpha-1)/(1+alpha),g:gain*alpha/(1+alpha),
   emit:Math.min(3,v.f/selected.f)};
 });
 const jet=params.jet??28,width=(h.kind==="whistle"?h.cut:params.distance??9)*.001,thick=(h.kind==="whistle"?h.channel:params.thickness??1)*.001;
 const off=(params.offset??.1)*.001,spread=.4*thick;
 const delay=width/(.4*jet)*fs,ring=new Float64Array(Math.ceil(delay)+3);
 const amp=thick*Math.exp(Math.min(4.5,.3*width/thick))/jet;
 const dipole=4/Math.PI*Math.sqrt(2*thick*width);
 const jetFactor=rho*dipole*spread*jet/width;
 const omega=2*Math.PI*h.fr;
 const direct=bank.reduce((s,v)=>s+v.g,0);
 let aperture=1,velocity=0,response=0,previous=0,filtered=0,dc=0,seed=217;
 let lastInput=0,olderInput=0;
 let position=0,edge=Math.tanh(-off/spread),peak=0,contacts=0,maximum=0;
 const output=new Float32Array(Math.round(duration*sr));
 for(let j=0;j<output.length;j++){
  let sample=0;
  for(let z=0;z<sub;z++){
   const time=(j*sub+z)*dt;
   const blow=1-Math.exp(-time/.026);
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
   }else{
    ring[position]=response;
    const idx=(position-Math.floor(delay)+ring.length)%ring.length,frac=delay%1;
    const v=ring[idx]*(1-frac)+ring[(idx+ring.length-1)%ring.length]*frac;
    position=(position+1)%ring.length;
    const split=Math.tanh((amp*v-off)/spread);
    const dip=jetFactor*(split-edge)*fs;edge=split;
    // Jet-drive pressure plus vena-contracta loss at the labium.
    drive=blow*(dip+.2*noise+attack*2)-rho*response*Math.abs(response)/(2*.65**2);
   }
   let total=0,radiated=0;
   for(const v of bank){
    const x=v.a*v.x+v.b*v.y+v.g*(drive-olderInput);
    v.y=v.x;v.x=x;
    total+=x;radiated+=v.emit*x;
   }
   if(!Number.isFinite(total)||Math.abs(total)>(reed?2e5:200))throw Error("Calcul instable. Réduis la pression ou la vitesse de jet.");
   olderInput=lastInput;lastInput=drive;
   response=total;maximum=Math.max(maximum,Math.abs(response));
   // Radiation proxy and low pass before downsampling.
   dc+=.001*(radiated-dc);filtered+=.28*(radiated-dc-filtered);
   previous+=.28*(filtered-previous);sample+=previous/sub;
  }
  output[j]=sample;peak=Math.max(peak,Math.abs(sample));
 }
 const norm=.8/Math.max(peak,reed?100:.1);
 for(let i=0;i<output.length;i++)output[i]*=norm*Math.min(1,i/(.005*sr),(output.length-1-i)/(.03*sr));
 return {output,sr,maximum,contacts:contacts/(output.length*sub),modes,pitch:pitchOf(output,sr)};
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
