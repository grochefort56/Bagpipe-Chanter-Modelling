"use strict";
let audioCtx,voice;
function stopAudio(){
 if(!voice)return;
 const t=audioCtx.currentTime;voice.gain.gain.cancelScheduledValues(t);voice.gain.gain.setTargetAtTime(0,t,.012);
 voice.source.stop(t+.075);voice.drones.forEach(o=>o.stop(t+.075));voice=null;
}
function playSample(result,volume,dronesEnabled=false){
  audioCtx??=new AudioContext();audioCtx.resume();stopAudio();
  const {sr,output,pitch}=result,source=audioCtx.createBufferSource(),gain=audioCtx.createGain();
  const buf=audioCtx.createBuffer(1,output.length,sr);buf.copyToChannel(output,0);source.buffer=buf;
  if(Number.isFinite(pitch)){
   source.loop=true;source.loopStart=.82;source.loopEnd=.82+Math.floor(pitch*1.24)/pitch;
   // Blend the final 25 ms into the period preceding the loop start.
   const s=buf.getChannelData(0),a=Math.round(sr*source.loopStart),b=Math.round(sr*source.loopEnd);
   for(let j=1;j<=1200;j++)s[b-j]=s[b-j]*j/1200+s[a-j]*(1-j/1200);
  }
  gain.gain.value=volume*.0025;source.connect(gain).connect(audioCtx.destination);
  const drones=[];
  if(dronesEnabled){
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

function sound(rows){
 let mask=rows[0].mask.slice(),mode=rows[0].mode,cache=null,resonance=NaN,effectiveJet;
 const whistle=m.head.kind==="whistle";
 const jet=m.jet||{jet:whistle?20:28,distance:9,thickness:1,offset:.1};
 panel.innerHTML=`<h2>Jouer le chanter</h2><p>Choisis un doigté puis ouvre ou ferme chaque trou sur le dessin ou avec les touches ci-dessous.</p>
 <div class="actions">${rows.map((r,i)=>btn("play"+i,note(m.base+r.s))).join("")}</div>
 <div id="keys"></div><div class="pair"><label>Mode demandé<select id="register"><option>1</option><option>2</option><option>3</option><option>4</option></select></label>
 <label>Volume<input type="range" min="0" max="100" value="20" id="vol"></label></div>
 <form id="drive"><div class="pair">${reed()?field("Pression d’écoute · kPa","breath",m.head.pressure,.1,70):[
 field("Jet · m/s","jet",jet.jet,5,85),field("Lèvres → biseau · mm","distance",jet.distance,2,22),
 field("Épaisseur du jet · mm","thickness",jet.thickness,.3,4),field("Décalage du biseau · mm","offset",jet.offset,-3,3)].join("")}</div></form>
 <h2 id="freq"></h2><div class="actions">${btn("start","Écouter la simulation")}${btn("hearMode","Écouter la résonance pure")}${btn("stop","Arrêter")}${btn("wav","Exporter WAV")}</div>
 <div class="actions"><button id="pureDetected" hidden>Son pur à la fréquence détectée</button><button id="toCurve">Voir les changements de registre ↓</button></div><div id="toneStatus" role="status"></div><p id="actual" aria-live="polite"></p><canvas id="wave" width="1000" height="140" hidden></canvas>
 <p class="hint">Le mode demandé oriente l’attaque. La rétroaction peut stabiliser une autre note ou rester instable. ${reed()?"La pression d’écoute est temporaire jusqu’à son application au projet.":"Le jet peut entretenir le grave malgré une attaque dans l’aigu. Essaie l’adaptation du jet pour changer de registre."} Le WAV contient une attaque et 2,2 secondes de simulation. Le niveau est normalisé.</p><div id="timbre"></div><div id="registerExplorer"></div>`;
 if(reed()){
  $("drive").insertAdjacentHTML("beforeend",`<label>Souffle simulé<input type="range" min=".1" max="${Math.min(70,m.head.closure)}" step=".01" id="pressureSlide" value="${m.head.pressure}"></label>
  <p id="pressureInfo"></p><div class="actions">${btn("restorePressure","Revenir à la pression du projet")}${btn("keepPressure","Appliquer cette pression au projet")}</div>
  <p class="hint">Déplace le curseur puis relâche-le, ou saisis les kPa et valide avec Entrée. La pression commande l’anche. Le volume règle les haut-parleurs. 1 kPa = 10 mbar.</p>`);
  const info=v=>$("pressureInfo").textContent=fmt(v)+" kPa · "+fmt(v*10,1)+" mbar · "+fmt(100*v/m.head.closure,1)+" % de la pression de fermeture ("+fmt(m.head.closure)+" kPa).";
  info(m.head.pressure);
  $("pressureSlide").oninput=()=>{ $("breath").value=$("pressureSlide").value;info(num("breath")) };
  $("breath").oninput=()=>{ $("pressureSlide").value=$("breath").value;info(num("breath")) };
  $("restorePressure").onclick=()=>{$("breath").value=$("pressureSlide").value=m.head.pressure;info(m.head.pressure);update()};
  $("keepPressure").onclick=()=>{
   if(!$("drive").reportValidity())return;
   m.head.pressure=num("breath");info(m.head.pressure);update();
   $("pressureInfo").textContent+=" Pression appliquée au projet.";
  };
 }
 if(m.scale===5){
  $("drive").insertAdjacentHTML("afterend",`<label class="inline"><input id="drones" type="checkbox"> Écouter avec les bourdons · ténors ${fmt(lowA(m)/2)} Hz et basse ${fmt(lowA(m)/4)} Hz</label><p class="hint">Bourdons de référence synthétiques. Le WAV et la mesure de hauteur concernent le chanter seul.</p>`);
  $("drones").onchange=()=>{if(voice)play()};
 }
 if(!reed()){
  $("drive").insertAdjacentHTML("beforeend",`<label class="inline"><input type="checkbox" id="followMode"> Adapter le jet au mode demandé</label>
   <p id="jetEffective"></p><p class="hint">Avec cette aide, le champ Jet règle le premier mode. Pour les autres, la vitesse est multipliée par le rapport des résonances, dans la limite de 85 m/s. La hauteur reste déterminée par la simulation. Ce réglage est temporaire.</p>`);
 }
 if(whistle){
  $("distance").value=m.head.cut;$("thickness").value=m.head.channel;
  for(const key of ["distance","thickness"]){$(key).disabled=true;$(key).parentElement.hidden=true}
  $("drive").insertAdjacentHTML("beforeend",`<p>Canal de ${fmt(m.head.channel)} mm · Biseau à ${fmt(m.head.cut)} mm. Réglages dans « Anche / embouchure ».</p>`);
 }
 driveOptions(jet,whistle);
 const model=()=>reed()?{...m,head:{...m.head,pressure:num("breath")}}:m;
 const scan=registerExplorer(rows,()=>({
  model:model(),mask:mask.slice(),mode,jet:effectiveJet,resonance,
  drive:reed()?num("breath"):effectiveJet?.jet
 }),value=>{
  stopAudio();
  if(reed()){
   $("breath").value=value;$("breath").oninput();
  }else{
   $("followMode").checked=false;$("jet").value=value;
  }
  $("drive").onchange();
  if(!$("start").disabled)play();
 },i=>{if(rows[i])$("play"+i).click()});
 $("toCurve").onclick=()=>$("registerExplorer").scrollIntoView({block:"start"});
 function compute(){
  if(cache)return cache;
  if(!$("drive").reportValidity())return;
  try{
   cache=simulate(model(),mask,mode,effectiveJet||m.jet||jet);
   const {pitch,output,sr}=cache;
   const delta=cents(pitch,resonance);
   const mismatch=Number.isFinite(delta)&&Math.abs(delta)>150;
   $("actual").classList.toggle("registerAlert",mismatch);
   const octave=Math.abs(Math.abs(delta)-1200)<100;
   $("actual").textContent=Number.isFinite(pitch)?
    "Son simulé · "+fmt(pitch)+" Hz · "+actualNote(m,pitch)+(Number.isFinite(delta)?" · "+signed(delta,1)+" cents par rapport à la résonance.":"")+
    (mismatch?(octave?" Le son se stabilise environ une octave "+(delta<0?"plus bas.":"plus haut."):" Le son s’écarte fortement du mode demandé.")+
     (!reed()&&!$("followMode").checked?" Essaie « Adapter le jet au mode demandé ».":""):"")
    :"Hauteur instable ou trop faible pour la mesure.";
   $("timbre").innerHTML=spectrumPanel(cache);
   $("pureDetected").hidden=!Number.isFinite(pitch);
   $("pureDetected").onclick=()=>auditionFrequency(pitch,"Son pur · hauteur détectée",num("vol")*.0025);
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
  $("toneStatus").textContent="";
  const result=compute();if(!result)return;
  playSample(result,num("vol"),$("drones")?.checked);
 }
 function update(){
  if(voice?.reference)stopAudio();
  $("toneStatus").textContent="";$("actual").classList.remove("registerAlert");
  $("pureDetected").hidden=true;$("timbre").innerHTML="";
  cache=null;$("actual").textContent="";$("wave").hidden=true;
  $("register").value=mode;
  $("keys").innerHTML=mask.map((v,i)=>`<button aria-pressed="${v}" id="key${i}">${dot(v,i+1)} ${i+1}</button>`).join("");
  const ellipses=$("plot").querySelectorAll("ellipse");
  mask.forEach((v,i)=>{
   const el=ellipses[i];el.style.fill=v?"#fff":"#123d36";el.style.cursor="pointer";
   el.onclick=$("key"+i).onclick=()=>{mask[i]=!v;update()};
  });
  const find=modesFor(model(),mask);
  const f=resonance=find(mode).f,blocked=reed()&&!airflow(model().head).flow;
  $("hearMode").disabled=!(f>0&&f<=20000);
  if(!reed()){
   const base=num("jet"),first=mode===1?f:find(1).f;
   const factor=$("followMode").checked&&first>0&&f>0?f/first:1;
   effectiveJet={...(m.jet||jet),jet:round(Math.max(5,Math.min(85,base*factor)))};
   if(whistle)jetReadout(effectiveJet.jet);
   $("jetEffective").textContent="Vitesse simulée · "+fmt(effectiveJet.jet)+" m/s"+(base*factor>85?" (limite atteinte)":"");
  }
  $("freq").textContent=blocked?"Anche fermée":"Résonance demandée · "+fmt(f)+" Hz";
  $("start").disabled=$("wav").disabled=blocked;
  scan();
  if(blocked)return stopAudio();
  if(voice)play();
 }
 $("drive").onchange=event=>{
  if(!readDrive(event,whistle)){cache=null;stopAudio();return}
  update();
 };
 $("drive").onsubmit=e=>{e.preventDefault();$("drive").onchange({target:document.activeElement})};
 $("start").onclick=play;$("stop").onclick=()=>{stopAudio();$("toneStatus").textContent=""};
 $("hearMode").onclick=()=>{
  $("actual").textContent="";$("actual").classList.remove("registerAlert");$("wave").hidden=true;cache=null;$("timbre").innerHTML="";$("pureDetected").hidden=true;
  auditionFrequency(resonance,"Son pur · résonance demandée",num("vol")*.0025);
 };
 $("wav").onclick=()=>{const result=compute();if(result)saveFile("Chanter.wav",waveFile(result),"audio/wav")};
 $("vol").oninput=()=>{if(voice)voice.gain.gain.setTargetAtTime(num("vol")*.0025,audioCtx.currentTime,.01)};
 $("register").onchange=()=>{mode=num("register");update()};
 rows.forEach((r,i)=>$("play"+i).onclick=()=>{mask=r.mask.slice();mode=r.mode;update()});
 update();
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopAudio()});

// Short isolated sine tones for pitch comparison in the fingering editor.
function auditionFrequency(hz,label,level=.055){
 stopAudio();
 const status=$("toneStatus");
 if(!Number.isFinite(hz)||hz<=0)return;
 try{
  audioCtx??=new AudioContext();
  audioCtx.resume().catch(()=>{status.textContent="Lecture audio indisponible."});
  const t=audioCtx.currentTime,source=audioCtx.createOscillator(),gain=audioCtx.createGain();
  source.frequency.value=hz;
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(level,t+.025);
  gain.gain.setValueAtTime(level,t+1.1);
  gain.gain.linearRampToValueAtTime(0,t+1.18);
  source.connect(gain).connect(audioCtx.destination);
  source.onended=()=>{source.disconnect();gain.disconnect();if(voice?.source===source)voice=null};
  voice={source,gain,drones:[],reference:true};
  source.start(t);source.stop(t+1.2);
  status.textContent=label+" · "+fmt(hz,3)+" Hz";
 }catch{status.textContent="Lecture audio indisponible."}
}
