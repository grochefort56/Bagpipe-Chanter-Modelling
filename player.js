"use strict";
let audioCtx,voice;
function stopAudio(){
 if(!voice)return;
 const t=audioCtx.currentTime;voice.gain.gain.setTargetAtTime(0,t,.012);
 voice.source.stop(t+.075);voice.drones.forEach(o=>o.stop(t+.075));voice=null;
}
function sound(rows){
 let mask=rows[0].mask.slice(),mode=rows[0].mode,cache=null;
 const whistle=m.head.kind==="whistle";
 const jet=m.jet||{jet:whistle?20:28,distance:9,thickness:1,offset:.1};
 panel.innerHTML=`<h2>Jouer le chanter</h2><p>Choisis un doigté puis ouvre ou ferme chaque trou sur le dessin ou avec les touches ci-dessous.</p>
 <div class="actions">${rows.map((r,i)=>btn("play"+i,note(m.base+r.s))).join("")}</div>
 <div id="keys"></div><div class="pair"><label>Mode demandé<select id="register"><option>1</option><option>2</option><option>3</option><option>4</option></select></label>
 <label>Volume<input type="range" min="0" max="100" value="20" id="vol"></label></div>
 <form id="drive"><div class="pair">${reed()?field("Pression d’écoute · kPa","breath",m.head.pressure,.1,70):[
 field("Jet · m/s","jet",jet.jet,5,85),field("Lèvres → biseau · mm","distance",jet.distance,2,22),
 field("Épaisseur du jet · mm","thickness",jet.thickness,.3,4),field("Décalage du biseau · mm","offset",jet.offset,-3,3)].join("")}</div></form>
 <h2 id="freq"></h2><div class="actions">${btn("start","Écouter")}${btn("stop","Arrêter")}${btn("wav","Exporter WAV")}</div>
 <p id="actual" aria-live="polite"></p><canvas id="wave" width="1000" height="140" hidden></canvas>
 <p class="hint">Le mode demandé oriente l’attaque. La rétroaction peut stabiliser une autre note ou rester instable. ${reed()?"La pression d’écoute est temporaire. Modifie la tête pour la conserver.":"La vitesse du jet agit sur le registre. Essaie 45 à 50 m/s pour l’octave."} Le WAV contient une attaque et 2,2 secondes de simulation. Le niveau est normalisé.</p>`;
 if(m.scale===5){
  $("drive").insertAdjacentHTML("afterend",`<label class="inline"><input id="drones" type="checkbox"> Écouter avec les bourdons · ténors ${fmt(lowA(m)/2)} Hz et basse ${fmt(lowA(m)/4)} Hz</label><p class="hint">Bourdons de référence synthétiques. Le WAV et la mesure de hauteur concernent le chanter seul.</p>`);
  $("drones").onchange=()=>{if(voice)play()};
 }
 if(whistle){
  $("distance").value=m.head.cut;$("thickness").value=m.head.channel;
  for(const key of ["distance","thickness"]){$(key).disabled=true;$(key).parentElement.hidden=true}
  $("drive").insertAdjacentHTML("beforeend",`<p>Canal de ${fmt(m.head.channel)} mm · Biseau à ${fmt(m.head.cut)} mm. Réglages dans « Anche / embouchure ».</p>`);
 }
 const model=()=>reed()?{...m,head:{...m.head,pressure:num("breath")}}:m;
 function compute(){
  if(cache)return cache;
  if(!$("drive").reportValidity())return;
  try{
   cache=simulate(model(),mask,mode,m.jet||jet);
   const {pitch,output,sr}=cache;
   $("actual").textContent=Number.isFinite(pitch)?"Hauteur détectée dans le son · "+fmt(pitch)+" Hz":"Hauteur instable ou trop faible pour la mesure.";
   const canvas=$("wave"),ctx=canvas.getContext("2d");canvas.hidden=false;
   ctx.clearRect(0,0,1000,140);ctx.strokeStyle="#166d59";ctx.beginPath();
   for(let i=0;i<1000;i++){
    const v=output[Math.floor(sr*1.35+i*sr*.025/1000)];
    ctx.lineTo(i,70-v*80);
   }
   ctx.stroke();return cache;
  }catch(e){$("actual").textContent=e.message;stopAudio()}
 }
 function play(){
  const result=compute();if(!result)return;
  audioCtx??=new AudioContext();audioCtx.resume();stopAudio();
  const {sr,output,pitch}=result,source=audioCtx.createBufferSource(),gain=audioCtx.createGain();
  const buf=audioCtx.createBuffer(1,output.length,sr);buf.copyToChannel(output,0);source.buffer=buf;
  if(Number.isFinite(pitch)){
   source.loop=true;source.loopStart=.82;source.loopEnd=.82+Math.floor(pitch*1.24)/pitch;
   // Blend the final 25 ms into the period preceding the loop start.
   const s=buf.getChannelData(0),a=Math.round(sr*source.loopStart),b=Math.round(sr*source.loopEnd);
   for(let j=1;j<=1200;j++)s[b-j]=s[b-j]*j/1200+s[a-j]*(1-j/1200);
  }
  gain.gain.value=num("vol")*.0025;source.connect(gain).connect(audioCtx.destination);
  const drones=[];
  if($("drones")?.checked){
   const partials=Float32Array.from({length:25},(_,j)=>j?1/j:0);
   const wave=audioCtx.createPeriodicWave(new Float32Array(25),partials);
   for(const divider of [4,2,2]){
    const o=audioCtx.createOscillator(),level=audioCtx.createGain();
    o.setPeriodicWave(wave);o.frequency.value=lowA(m)/divider;
    level.gain.value=divider===4?.18:.08;o.connect(level).connect(gain);o.start();drones.push(o);
   }
  }
  source.onended=()=>{if(voice?.source===source){drones.forEach(o=>o.stop());voice=null}};
  voice={source,gain,drones};source.start();
 }
 function update(){
  cache=null;$("actual").textContent="";$("wave").hidden=true;
  $("register").value=mode;
  $("keys").innerHTML=mask.map((v,i)=>`<button aria-pressed="${v}" id="key${i}">${dot(v,i+1)} ${i+1}</button>`).join("");
  const ellipses=$("plot").querySelectorAll("ellipse");
  mask.forEach((v,i)=>{
   const el=ellipses[i];el.style.fill=v?"#fff":"#123d36";el.style.cursor="pointer";
   el.onclick=$("key"+i).onclick=()=>{mask[i]=!v;update()};
  });
  const f=modesFor(model(),mask)(mode).f,blocked=reed()&&!airflow(model().head).flow;
  $("freq").textContent=blocked?"Anche fermée":"Résonance · "+fmt(f)+" Hz";
  $("start").disabled=$("wav").disabled=blocked;
  if(blocked)return stopAudio();
  if(voice)play();
 }
 $("drive").onchange=()=>{
  if(!$("drive").reportValidity()){cache=null;stopAudio();return}
  if(!reed())m.jet=Object.fromEntries(["jet","distance","thickness","offset"].map(k=>[k,num(k)]));update();
 };
 $("drive").onsubmit=e=>e.preventDefault();
 $("start").onclick=play;$("stop").onclick=stopAudio;
 $("wav").onclick=()=>{const result=compute();if(result)saveFile("Chanter.wav",waveFile(result),"audio/wav")};
 $("vol").oninput=()=>{if(voice)voice.gain.gain.setTargetAtTime(num("vol")*.0025,audioCtx.currentTime,.01)};
 $("register").onchange=()=>{mode=num("register");update()};
 rows.forEach((r,i)=>$("play"+i).onclick=()=>{mask=r.mask.slice();mode=r.mode;update()});
 update();
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopAudio()});
