"use strict";
const signature=m=>JSON.stringify([m.base,m.rows.map(r=>[r.s,r.mode,r.mask])]);
const fitChoices={
 whistle:[["length","Centre fenêtre → corps · mm",12,150],["lip","Paroi de sortie · mm",1,8],["cut","Fenêtre → biseau · mm",2,12]],
 reed:[["volume","Volume interne · mm³",1,3000],["closure","Fermeture · kPa",.5,80],["fr","Fréquence propre · Hz",200,15000],["Q","Facteur de qualité",.3,30],["gap","Ouverture · mm",.05,4],["length","Tube d’anche · mm",2,120]],
 flute:[["cover","Couverture · %",0,85],["stop","Bouchon · mm",4,60],["length","Tête · mm",8,180],["lip","Cheminée · mm",1,12]]
};
function measurementModel(m,p){
 return {...m,mount:m.mount&&p.insertion!=null?{...m.mount,insertion:p.insertion}:m.mount,temp:p.temp,head:{...m.head,pressure:p.pressure}};
}
function errorsFor(m,points){
 return points.map(p=>{
  const r=m.rows[p.i],model=measurementModel(m,p);
  return cents(modesFor(model,r.mask)(r.mode).f,p.hz);
 });
}
const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
async function calibrate(original,points,keys,tick=()=>{}){
 const m=structuredClone(original),h=m.head;
 const training=points.filter(p=>!p.test);
 if(!keys.length||keys.length>3||training.length<=keys.length)throw Error("Choisis un à trois paramètres et davantage de mesures d’ajustement que de paramètres.");
 const bounds=keys.map(k=>{
  const [,,min,max]=fitChoices[h.kind].find(v=>v[0]===k);
  const lower=k==="closure"?Math.max(min,...points.map(p=>p.pressure+.01)):
    h.kind==="reed"&&k==="length"?Math.max(min,insertion(m),...points.map(p=>p.insertion??0)):
    h.kind==="flute"&&["stop","length"].includes(k)?Math.max(min,h.port/2+.01):min;
  return [lower,max];
 });
 if(h.kind==="reed"&&points.some(p=>p.pressure>=h.closure))throw Error("Une pression atteint la fermeture de l’anche. Vérifie les pressions mesurées.");
 let err=errorsFor(m,training),lambda=.01;
 if(!Number.isFinite(rms(err)))throw Error("Un mode ne peut pas être identifié. Vérifie les registres et les mesures.");
 for(let step=0;step<12;step++){
  await tick(step,rms(err));
  if(rms(err)<.003)break;
  // Jacobian by implicit differentiation of the reactance crossing.
  const J=training.map((p,i)=>{
   const model=measurementModel(m,p),mask=m.rows[p.i].mask;
   const f=p.hz*2**(err[i]/1200),fn=network(model,mask);
   const slope=(fn(f*1.0002)[1]-fn(f*.9998)[1])/.0004;
   return keys.map(k=>{
    const span=Math.max(.001,Math.abs(h[k])*.0005);
    const y=d=>network({...model,head:{...model.head,[k]:h[k]+d}},mask)(f)[1];
    return -1200/Math.LN2*(y(span)-y(-span))/(2*span*slope);
   });
  });
  const G=keys.map((_,j)=>keys.map((_,k)=>J.reduce((s,r)=>s+r[j]*r[k],0)));
  const rhs=keys.map((_,j)=>-J.reduce((s,r,i)=>s+r[j]*err[i],0));
  const A=G.map((row,j)=>[...row.map((v,k)=>[v+(k===j?lambda*(G[j][j]+1e-8):0),0]),[rhs[j],0]]);
  const delta=linearC(A).map(z=>z[0]),old={...h};
  keys.forEach((k,j)=>{
   const [lo,hi]=bounds[j],max=Math.max(.1,Math.abs(h[k])*.4);
   h[k]=Math.max(lo,Math.min(hi,h[k]+Math.max(-max,Math.min(max,delta[j]))));
  });
  const next=errorsFor(m,training);
  if(rms(next)<rms(err)){
   const diff=rms(err)-rms(next);err=next;lambda=Math.max(1e-6,lambda*.33);
   if(diff<.0005)break;
  }else{Object.assign(h,old);lambda*=8}
 }
 for(const k of keys)h[k]=round(h[k]);
 return {head:h,before:errorsFor(original,points),after:errorsFor(m,points)};
}
function surveyText(m){
 const {fields,missing}=m.survey;
 return [fields.name||"Relevé Highland",fields.date,fields.reed,
  "Accordeur réglé sur La4 = "+fields.tuner+" Hz",
  "Low A cible "+lowA(m).toFixed(2)+" Hz",
  missing.length?"Hypothèses initiales pour "+missing.join(", "):"",fields.notes].filter(Boolean).join(" · ");
}
function laboratory(){
 const kind=m.head.kind,choices=fitChoices[kind],id=signature(m);
 const seated=reed()&&!!m.mount;
 const limit=seated?Math.min(m.mount.depth,m.head.length):0;
 const zero=seated&&Number.isFinite(m.mount.datum)&&m.mount.datum<=limit&&m.mount.datum>=0?m.mount.datum:insertion(m);
 const fresh=()=>m.rows.map((r,i)=>({i,hz:null,temp:m.temp,pressure:m.head.pressure,test:false,...(seated?{insertion:insertion(m)}:{})}));
 const compatible=m.lab?.id===id&&m.lab.kind===kind;
 let points=compatible?structuredClone(m.lab.points):fresh();
 if(seated)for(const p of points)p.insertion??=insertion(m);
 panel.innerHTML=`<h2>Mesurer et calibrer</h2><p class="hint">Instrument en cours · ${families[m.type][0]}</p>
 <div class="actions"><a href="fiche.html" target="_blank" rel="noopener">Fiche de relevé Highland ↗</a>${btn("loadSurvey","Importer une fiche JSON")}<input type="file" id="surveyFile" accept=".json" hidden></div>
 ${kind==="whistle"?'<div id="windBench"></div>':""}
 <p id="surveyInfo" class="hint"></p>
 <p><b>1. Relève les dimensions.</b> Pour un Highland, ouvre la fiche, puis importe son JSON. Pour un autre instrument, saisis les cotes dans « Perce & trous » et choisis « Appliquer mes cotes et calculer les notes ».</p>
 ${m.lab&&!compatible?"<p class='bad'>Table ou tête modifiée. Les anciennes mesures sont écartées. La prochaine saisie les remplacera dans ce projet.</p>":""}
 <div class="actions">${btn("template","Exporter les relevés CSV")}${btn("upload","Importer un CSV")}<input type="file" id="csv" hidden accept=".csv,text/csv">${btn("more","Ajouter une série")}</div>
 <h3>2 · Mesurer les notes</h3><p>Saisis les Hz ou clique sur Micro et tiens la note. ${seated?`Zéro ${m.mount.estimated?"estimé ":""}à ${fmt(zero)} mm d’insertion. Saisis soit l’insertion depuis le bord du siège, soit la hausse par rapport au zéro (+ pour remonter, − pour enfoncer). Ajoute une série pour chaque position. Les anciennes prises gardent leur insertion.`:""}</p>
 <p class="hint">Le CSV utilise le point-virgule et les numéros de ligne de la table. Tu peux reprendre les mêmes doigtés à plusieurs températures${reed()?" ou pressions":""}. Les lignes « Test » restent hors de l’ajustement.</p>
 <form id="bench"><div id="observations"></div><h3>3 · Identifier les paramètres</h3>
 <div class="parameters">${choices.map(([k,label],j)=>`<label><input type="checkbox" id="fit_${k}" ${j?"":"checked"}>${label} · ${fmt(m.head[k])}</label>`).join("")}</div>
 <p class="hint">Commence par un paramètre. Plusieurs combinaisons peuvent produire les mêmes fréquences. Les mesures de jeu sont comparées aux modes linéarisés et peuvent inclure des effets de souffle.</p>
 <button class="primary">Estimer les paramètres</button></form>
 <div id="report" aria-live="polite"></div><p class="hint">Les relevés sont inclus dans le projet à enregistrer dans la bibliothèque. L’ajustement conserve la géométrie du corps.</p>`;
 if(kind==="whistle")windBench();
 const report=$("report");
 $("surveyInfo").textContent=m.survey?surveyText(m):"L’import ouvre un nouveau projet. Enregistre ton travail actuel dans la bibliothèque avant de changer de chanter.";
 $("loadSurvey").onclick=()=>$("surveyFile").click();
 $("surveyFile").onchange=async e=>{
  try{
   const file=e.target.files[0];if(file.size>500000)throw Error();
   const data=JSON.parse(await file.text());
   if(!data.survey||!valid(data)||data.type!==3||data.lab?.id!==signature(data))throw Error();
   comparison=[];m=data;sync();render();
  }catch{warn("Fiche invalide. Sélectionne le fichier JSON exporté par la fiche Highland.")}
 };
 function remember(){
  m.lab={id,kind,points:structuredClone(points)};
  report.innerHTML="";
 }
 function draw(){
  $("observations").innerHTML=table(["N°","Doigté","Hz mesurés","Air °C",...(reed()?["Jeu kPa"]:[]),...(seated?["Ins. mm","Hausse mm"]:[]),"Test",""],points.map((p,j)=>{
   const r=m.rows[p.i];
   return [p.i+1,(written(m,p.i)||note(m.base+r.s))+" "+dots(r.mask),input("hz"+j,p.hz??"",30,12000,.001).replace("required",""),input("temp"+j,p.temp,0,40),...(reed()?[input("pr"+j,p.pressure,.1,70)]:[]),...(seated?[input("ins"+j,p.insertion,0,limit),input("rise"+j,round(zero-p.insertion),round(zero-limit),zero)]:[]),`<input type="checkbox" id="test${j}" ${p.test?"checked":""}>`,btn("mic"+j,"Micro")];
  }));
  if(seated)points.forEach((p,j)=>{
   const depth=$("ins"+j),rise=$("rise"+j);
   for(const [src,dest] of [[depth,rise],[rise,depth]])src.oninput=()=>{
    dest.value=Number.isFinite(src.valueAsNumber)?round(zero-src.valueAsNumber):"";
   };
  });
  points.forEach((p,j)=>$("mic"+j).onclick=()=>capture(j));
 }
 async function capture(j){
  const button=$("mic"+j);button.disabled=true;button.textContent="Joue…";
  let stream,ctx;
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:{autoGainControl:false,noiseSuppression:false,echoCancellation:false}});
   ctx=new AudioContext();await ctx.resume();
   const analyser=ctx.createAnalyser();analyser.fftSize=16384;
   ctx.createMediaStreamSource(stream).connect(analyser);
   const data=new Float32Array(analyser.fftSize),pitches=[];
   for(let i=0;i<6;i++){
    await new Promise(r=>setTimeout(r,i?140:550));
    if(!button.isConnected)return;
    analyser.getFloatTimeDomainData(data);
    const f=pitchOf(data,ctx.sampleRate);
    if(Number.isFinite(f))pitches.push(f);
   }
   pitches.sort((a,b)=>a-b);
   const med=pitches[Math.floor(pitches.length/2)];
   if(pitches.filter(x=>Math.abs(cents(x,med))<15).length<4)throw Error();
   $("hz"+j).value=round(med);read();
  }catch{if(button.isConnected)report.textContent="Capture indisponible ou hauteur instable. Autorise le micro, tiens la note ou saisis la fréquence manuellement."}
  finally{stream?.getTracks().forEach(t=>t.stop());ctx?.close();button.disabled=false;button.textContent="Micro"}
 }
 function read(){
  points.forEach((p,j)=>{
   p.hz=$("hz"+j).value?num("hz"+j):null;p.temp=num("temp"+j);
   if(seated)p.insertion=num("ins"+j);if(reed())p.pressure=num("pr"+j);p.test=$("test"+j).checked;
  });remember();
 }
 draw();$("bench").oninput=read;
 $("more").onclick=()=>{if(points.length+m.rows.length<=128){points.push(...fresh());draw();remember()}else report.textContent="Limite de 128 relevés atteinte."};
 $("template").onclick=()=>{
  const lines=points.map(p=>[p.i+1,p.hz??"",p.temp,reed()?p.pressure:"",+p.test,...(seated?[p.insertion]:[])].join(";"));
  saveFile("Releves.csv","\ufeffligne;Hz;temperature_C;pression_kPa;test"+(seated?";insertion_mm":"")+"\r\n"+lines.join("\r\n"),"text/csv");
 };
 $("upload").onclick=()=>$("csv").click();
 $("csv").onchange=async e=>{
  try{
   const file=e.target.files[0];if(file.size>50000)throw Error();
   const lines=(await file.text()).trim().split(/\r?\n/);
   const header=lines.shift(),base="ligne;Hz;temperature_C;pression_kPa;test";
   if(header!==base&&!(seated&&header===base+";insertion_mm"))throw Error();
   const data=lines.map(line=>{
    const [i,hz,temp,pr,test,depth]=line.replaceAll(",",".").split(";");
    return {i:+i-1,hz:hz===""?null:+hz,temp:+temp,pressure:pr?+pr:m.head.pressure,test:test==="1",...(seated?{insertion:depth?+depth:insertion(m)}:{})};
   });
   if(!validPoints(data,m.rows.length)||seated&&data.some(p=>p.insertion>Math.min(m.mount.depth,m.head.length)))throw Error();
   points=data;draw();remember();
  }catch{report.textContent="CSV incompatible. Utilise le modèle exporté et vérifie les valeurs."}
 };
 $("bench").onsubmit=async e=>{
  e.preventDefault();read();
  const data=points.filter(p=>p.hz!==null),keys=choices.filter(([k])=>$("fit_"+k).checked).map(v=>v[0]);
  const form=$("bench"),original=m;
  form.inert=true;const buttons=["upload","more"].map($);buttons.forEach(b=>b.disabled=true);
  try{
   const result=await calibrate(original,data,keys,async(iter,err)=>{
    if(!form.isConnected)throw Error("Interrompu");
    report.textContent="Itération "+(iter+1)+" · erreur RMS "+fmt(err)+" cents";
    await new Promise(r=>setTimeout(r,5));
   });
   if(!form.isConnected)return;
   const {head,before,after}=result;
   const subset=(v,test)=>v.filter((x,i)=>data[i].test===test);
   const summary=test=>`<p>${test?"Test indépendant":"Ajustement"} · RMS <b>${fmt(rms(subset(before,test)))} → ${fmt(rms(subset(after,test)))} cents</b></p>`;
   report.innerHTML=summary(false)+(data.some(p=>p.test)?summary(true):"<p>Aucun relevé indépendant réservé.</p>")+
   table(["Paramètre","Actuel","Estimé"],choices.filter(([k])=>keys.includes(k)).map(([k,label])=>[label,fmt(m.head[k]),fmt(head[k])]))+
   table(["Note","Série","Avant ¢","Après ¢","Δ Hz","Δ %"],data.map((p,i)=>[written(m,p.i)||note(m.base+m.rows[p.i].s),p.test?"Test":"Ajustement",fmt(before[i]),fmt(after[i]),signed(p.hz*(2**(after[i]/1200)-1),3),signed(100*(2**(after[i]/1200)-1),3)]))+
   btn("applyFit","Appliquer la tête estimée");
   $("applyFit").disabled=!(rms(subset(after,false))<rms(subset(before,false)));
   $("applyFit").onclick=()=>{m.head=head;render();warn("Tête calibrée appliquée. Enregistre une copie dans la bibliothèque.")};
  }catch(error){report.textContent=error.message}
  finally{form.inert=false;buttons.forEach(b=>b.disabled=false)}
 };
}
function validPoints(points,count){
 return Array.isArray(points)&&points.length>0&&points.length<=128&&points.every(p=>Number.isInteger(p.i)&&p.i>=0&&p.i<count&&(p.hz===null||inRange(p.hz,30,12000))&&inRange(p.temp,0,40)&&inRange(p.pressure,.1,70)&&(p.insertion==null||inRange(p.insertion,0,80))&&typeof p.test==="boolean");
}
