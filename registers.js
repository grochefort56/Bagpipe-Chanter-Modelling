"use strict";
// This pure function is also run inside a local Web Worker.
function driveSample(bank,mode,jet,value){
 const reed=bank.h.kind==="reed";
 if(reed&&value>=bank.h.closure)return {value,status:"Anche fermée"};
 try{
  const source=reed?{...bank,h:{...bank.h,pressure:value}}:bank;
  const {pitch,output,sr}=synthesizeModes(source,mode,{...jet,jet:value});
  const late=pitchOf(output.subarray(Math.round(sr*1.25)),sr);
  if(!Number.isFinite(pitch)||!Number.isFinite(late))return {value,status:"Hauteur indéterminée"};
  if(Math.abs(1200*Math.log2(late/pitch))>35)return {value,pitch,status:"Instable"};
  return {value,pitch,status:"Stable"};
 }catch(error){return {value,status:error.message}}
}
function sweepWorker(){
 const src=[pitchOf,synthesizeModes,driveSample].map(fn=>fn.toString()).join("\n")+
  "\nonmessage=({data:{bank,mode,jet,values}})=>{for(const v of values)postMessage(driveSample(bank,mode,jet,v))}";
 const url=URL.createObjectURL(new Blob([src],{type:"text/javascript"}));
 try{return new Worker(url)}finally{URL.revokeObjectURL(url)}
}
const isStable=p=>p?.status==="Stable";
const registerJump=(a,b)=>isStable(a)&&isStable(b)&&Math.abs(cents(a.pitch,b.pitch))>350;
function registerGraph(series,drive,unit){
 const {points,lo,hi,reference}=series;
 const max=Math.max(100,reference||0,...points.map(p=>p.pitch||0));
 const step=[25,50,100,200,250,500,1000,2000].find(v=>v>=max/5)||5000;
 const top=Math.ceil(max*1.04/step)*step;
 const X=v=>70+740*(v-lo)/(hi-lo),Y=f=>283-238*f/top;
 const lines=[],marks=[];
 for(let y=0;y<=top;y+=step)lines.push(`<path d="M70 ${Y(y)}H810" stroke="#d7e3de"/><text x="60" y="${Y(y)+5}" text-anchor="end">${y}</text>`);
 for(let i=0;i<=5;i++){
  const x=lo+(hi-lo)*i/5;
  lines.push(`<text x="${X(x)}" y="311" text-anchor="middle">${fmt(x,unit==="kPa"?2:1)}</text>`);
 }
 if(Number.isFinite(reference))lines.push(`<path d="M70 ${Y(reference)}H810" stroke="#4164ae" stroke-width="2" stroke-dasharray="7 5"/>`);
 if(drive>=lo&&drive<=hi)lines.push(`<path d="M${X(drive)} 42V284" stroke="#9e6124" stroke-width="2" stroke-dasharray="3 4"/>`);
 points.forEach((p,i)=>{
  const prev=points[i-1],x=X(p.value),y=p.pitch?Y(p.pitch):283;
  if(registerJump(prev,p))lines.push(`<rect x="${X(prev.value)}" y="42" width="${x-X(prev.value)}" height="241" fill="#e1a355" opacity=".19"/>`);
  else if(isStable(p)&&isStable(prev))lines.push(`<path d="M${X(prev.value)} ${Y(prev.pitch)}L${x} ${y}" stroke="#136956" stroke-width="2.5"/>`);
  const title=fmt(p.value)+" "+unit+" · "+(p.pitch?fmt(p.pitch)+" Hz · ":"")+p.status;
  marks.push(`<g class="drivePoint" tabindex="0" role="button" aria-label="${title}" data-index="${i}" transform="translate(${x} ${y})">
  <title>${title}</title><circle r="9" fill="transparent"/>${isStable(p)?'<circle r="5" fill="#116957" stroke="white"/>':'<path d="M-5 -5L5 5M-5 5L5 -5" stroke="#b65b22" stroke-width="3"/>'}</g>`);
 });
 return `<svg viewBox="0 0 850 346" width="100%" aria-label="Hauteur du son simulé selon le souffle">
 <text x="12" y="23">Fréquence détectée (Hz)</text>
 <text x="810" y="23" text-anchor="end" fill="#4164ae">Résonance de référence · ${fmt(reference)} Hz</text>
 ${lines.join("")}${marks.join("")}
 <text x="440" y="340" text-anchor="middle">${unit==="kPa"?"Pression de jeu (kPa)":"Vitesse effective du jet (m/s)"}</text></svg>`;
}
function spectrumPanel(audio){
 const spectrum=soundSpectrum(audio);
 if(!spectrum)return "Signal trop faible pour analyser le timbre.";
 const {amplitudes:a,bin}=spectrum;
 const peak=Math.max(...a),peaks=[];
 for(let k=1;k<a.length-1;k++)if(a[k]>a[k-1]&&a[k]>=a[k+1]&&a[k]>peak*.001){
  const shift=.5*(a[k-1]-a[k+1])/(a[k-1]-2*a[k]+a[k+1]);
  peaks.push({hz:(k+shift)*bin,db:20*Math.log10(a[k]/peak)});
 }
 const top=peaks.sort((x,y)=>y.db-x.db).slice(0,6);
 return `<h3>Timbre du son simulé · composantes les plus fortes</h3>
 ${top.map(p=>`<div class="partial"><span>${fmt(p.hz,0)} Hz</span><i style="width:${100*(1+p.db/60)}%"></i><span>${fmt(p.db,1)} dB</span></div>`).join("")}
 <p class="hint">Niveaux relatifs au pic le plus fort, sur un extrait après l’attaque. Une sinusoïde pure ne contient qu’une fréquence. À hauteur égale, les composantes aiguës peuvent donner un son plus perçant. Les bourdons sont exclus.</p>`;
}

function registerExplorer(rows,state,applyDrive,choose){
 const root=$("registerExplorer"),isReed=reed(),unit=isReed?"kPa":"m/s";
 const lower=isReed?.1:5,upper=isReed?70:85;
 root.innerHTML=`<h2>Changements de registre</h2>
 <p>Choisis un doigté puis lance le balayage. Clique sur un point pour écouter le son à cette valeur de souffle. L’écoute reprend la vitesse du graphique et désactive l’adaptation automatique du jet.</p>
 <form id="scanForm">
 <label>Doigté et mode d’attaque<select id="scanRow">${rows.map((r,i)=>`<option value="${i}">${i+1} · ${written(m,i)||note(m.base+r.s)} · mode ${r.mode} · ${fmt(r.f)} Hz</option>`).join("")}<option value="-1" disabled>Combinaison manuelle ci-dessus</option></select></label>
 <div class="scanFields">${field("Minimum · "+unit,"scanLo",isReed?.1:10,lower,upper)}
 ${field("Maximum · "+unit,"scanHi",isReed?Math.min(70,m.head.closure):60,lower,upper)}
 ${field("Nombre de points","scanCount",26,3,101,1)}</div>
 <div class="actions"><button id="scanStart">Tracer la courbe</button>${btn("scanCancel","Interrompre")}${btn("scanBest","Écouter le point le plus proche de la résonance")}${btn("scanCSV","Exporter CSV")}</div></form>
 <div id="scanProgress" role="status"></div><div id="scanPlot"></div><p id="scanReadout" class="helpResult"></p>
 <p class="hint">Vert · fréquence stable. Croix · hauteur instable ou indéterminée, anche fermée ou calcul impossible. Bleu · résonance demandée avant balayage. Trait vertical · souffle actuel. Bande orange · saut supérieur à 350 cents entre deux points stables voisins.</p>
 <div id="scanJumps"></div>
 <details><summary>Comment lire le graphique ?</summary><p>Chaque point utilise une attaque indépendante de 2,2 secondes avec le même doigté et le même mode de départ. Le moteur compare deux estimations de hauteur dans la seconde moitié du signal. Une différence supérieure à 35 cents est marquée instable. Les seuils de 35 et 350 cents sont des choix d’affichage.</p>
 <p>Un saut peut indiquer un autre registre ou une erreur de détection. Resserre la plage autour de la transition pour la préciser. Ce test ne mesure pas l’hystérésis d’un souffle continu. Les courbes calculées restent disponibles pour chaque doigté tant que cet onglet est ouvert.</p></details>`;
 const plot=$("scanPlot"),saved=new Map(),progress=$("scanProgress"),readout=$("scanReadout");
 let worker=null,active=null,key="",run=0;
 function stop(){
  run++;worker?.terminate();worker=null;active=null;
  if(root.isConnected){$("scanCancel").disabled=true;$("scanStart").disabled=false}
 }
 function pick(p){
  if(!p||!root.isConnected)return;
  readout.textContent=fmt(p.value)+" "+unit+" · "+(p.pitch?fmt(p.pitch)+" Hz · "+actualNote(m,p.pitch)+" · ":"")+p.status;
  if(p.pitch)applyDrive(p.value);else stopAudio();
 }
 function draw(){
  const s=saved.get(key),list=s?.points||[],current=state();
  const best=list.filter(isStable).sort((a,b)=>Math.abs(cents(a.pitch,s.reference))-Math.abs(cents(b.pitch,s.reference)))[0];
  $("scanBest").disabled=!best||!Number.isFinite(s.reference);
  $("scanBest").onclick=()=>pick(best);
  $("scanCSV").disabled=!list.length;
  plot.innerHTML=s?registerGraph(s,current.drive,unit):"";
  progress.textContent=!s?"Aucune courbe calculée pour ce doigté et ce mode.":(active?"Calcul en cours · ":list.length===s.count?"Terminé · ":"Interrompu · ")+list.length+" / "+s.count+" points";
  const jumps=[];
  for(const [i,p] of list.entries())if(registerJump(list[i-1],p)){
   const a=list[i-1];
   jumps.push([fmt(a.value)+" → "+fmt(p.value)+" "+unit,fmt(a.pitch)+" → "+fmt(p.pitch)+" Hz",signed(cents(p.pitch,a.pitch),0)]);
  }
  $("scanJumps").innerHTML=jumps.length?table(["Plage du saut","Son généré","Δ cents"],jumps):"";
  plot.querySelectorAll(".drivePoint").forEach(g=>{
   const p=list[+g.dataset.index];
   g.onclick=()=>pick(p);
   g.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick(p)}};
  });
  $("scanCSV").onclick=()=>{
   const head=["Trous (1 = ouvert)","Mode",unit,"Hz détectés","État","Résonance Hz"];
   const data=list.map(p=>[current.mask.map(Number).join(""),current.mode,p.value,p.pitch??"",p.status,s.reference]);
   saveFile("Registres.csv","\ufeff"+[head,...data].map(r=>r.join(";")).join("\n"),"text/csv");
  };
 }
 function syncScan(){
  const {mask,mode,jet}=state();
  const index=rows.findIndex(r=>r.mode===mode&&r.mask.every((v,i)=>v===mask[i]));
  $("scanRow").value=index;
  const whistle=m.head.kind==="whistle";
  const next=JSON.stringify([mask,mode,whistle?m.head.cut:jet?.distance,whistle?m.head.channel:jet?.thickness,jet?.offset,jet?.rise??0,jet?.convection??.4,jet?.growth??.3,jet?.spread??.4,jet?.contraction??.65,m.micAngle??90]);
  if(next!==key){
   stop();key=next;
   readout.textContent="";const s=saved.get(key);
   if(s){$("scanLo").value=s.lo;$("scanHi").value=s.hi;$("scanCount").value=s.count}
  }
  draw();
 }
 $("scanRow").onchange=()=>choose(num("scanRow"));
 $("scanCancel").onclick=()=>{stop();draw()};
 $("scanForm").onsubmit=e=>{
  e.preventDefault();
  if(!$("drive").reportValidity())return;
  const lo=num("scanLo"),hi=num("scanHi"),count=num("scanCount");
  if(round(hi-lo)<(count-1)/100){progress.textContent="Augmente la plage pour espacer les points d’au moins 0,01 "+unit+".";return}
  stop();readout.textContent="";
  const {model,mask,mode,jet,resonance}=state();
  const series={lo,hi,count,points:[],reference:resonance};
  saved.set(key,series);active=series;
  $("scanStart").disabled=true;$("scanCancel").disabled=false;draw();
  const ticket=run;
  const values=Array.from({length:count},(_,i)=>round(lo+(hi-lo)*i/(count-1)));
  function receive(point){
   if(ticket!==run)return;
   if(!root.isConnected){stop();return}
   series.points.push(point);
   if(series.points.length===count)stop();
   draw();
  }
  let bank;
  try{bank=passiveBank(model,mask)}
  catch(err){stop();progress.textContent=err.message;return}
  function fallback(){
   worker?.terminate();worker=null;
   const tick=()=>{
    if(ticket!==run||!root.isConnected)return;
    receive(driveSample(bank,mode,jet,values[series.points.length]));
    if(ticket===run)setTimeout(tick,20);
   };
   setTimeout(tick,20);
  }
  try{
   worker=sweepWorker();worker.onmessage=e=>receive(e.data);
   worker.onerror=e=>{e.preventDefault();if(ticket===run)fallback()};
   worker.postMessage({bank,mode,jet,values});
  }catch{fallback()}
 };
 return syncScan;
}
