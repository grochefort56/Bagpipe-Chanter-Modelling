"use strict";
let comparison=[];
function lockControls(){
 const saved=m.fixed||{};

 function control(k,label,val,min,max,on){
  return `<div class="lockPair"><label class="inline"><input type="checkbox" id="lock${k}" ${on===true?"checked":""}>${label}</label>${input("fixed"+k,val,min,max)}</div>`;
 }
 $("fixedLength").innerHTML=control("L","Longueur du corps · mm",m.L,20,2400,saved.L);
 $("fixedBore").innerHTML=control("a","Ø entrée · mm",m.a,2,35,saved.a)+control("b","Ø sortie · mm",m.b,2,45,saved.b);
 $("fixedHoles").innerHTML=table(["Trou","Depuis le pied · mm","Ø trou · mm"],m.holes.map((h,i)=>[
  i+1,control("x"+i,"Position",foot(m,h.x),.1,2400,saved.x?.[i]),control("d"+i,"Diamètre",h.d,.3,25,saved.d?.[i])
 ]));
 $("fixedPanel").querySelectorAll('input[type="number"]').forEach(el=>{
  el.oninvalid=()=>{$("fixedPanel").open=true};
 });
 const boxes=[...$("fixedPanel").querySelectorAll('[type="checkbox"]')];
 function update(){
  for(const el of boxes)$("fixed"+el.id.slice(4)).disabled=!el.checked;
  geometryControls();
  const count=boxes.filter(el=>!$("fixed"+el.id.slice(4)).disabled).length;
  $("lockCount").textContent=count?"· "+count:"";
 }
 for(const el of boxes)el.onchange=update;
 $("freeAll").onclick=()=>{boxes.forEach(el=>el.checked=false);update()};
 $("boreMode").onchange=update;
 update();
}
function readLocks(model,fromChart=false){
 const active=k=>!$("fixed"+k).disabled;
 const flags={L:active("L"),a:active("a"),b:active("b"),
  x:model.holes.map((_,i)=>active("x"+i)),d:model.holes.map((_,i)=>active("d"+i))};
 const locks={...flags,origin:model.L,holes:flags.x.some(Boolean)||flags.d.some(Boolean),back:[]};
 const n=model.rows[0].mask.length;
 if(locks.holes&&n!==model.holes.length&&!fromChart){
  warn("Cette gamme change le nombre de trous. Libère les contraintes sur les trous ou garde les doigtés actuels.");return;
 }
 if(!locks.holes){
  flags.x=Array(model.rows[0].mask.length).fill(false);
  flags.d=Array(model.rows[0].mask.length).fill(false);
 }
 for(const k of ["L","a","b"])if(flags[k])model[k]=num("fixed"+k);
 model.holes.forEach((h,i)=>{
  locks.back[i]=flags.x[i]?num("fixedx"+i):foot(m,h.x);
  if(flags.x[i])h.x=round(locks.origin-locks.back[i]);
  if(flags.d[i])h.d=num("fixedd"+i);
 });
 if(model.holes.some((h,i)=>flags.d[i]&&h.d>model.d)){
  warn("Un diamètre figé dépasse le maximum des réglages de fabrication. Augmente ce maximum ou libère le diamètre.");return;
 }
 if(locks.holes&&n!==model.holes.length){
  if(flags.x.slice(n).some(Boolean)||flags.d.slice(n).some(Boolean)){
   warn("Un trou à supprimer est figé. Libère ses cotes avant de le retirer.");return;
  }
  if(n<model.holes.length){
   model.holes.length=flags.d.length=flags.x.length=locks.back.length=n;
  }else{
   const last=model.holes.at(-1),start=last.x+last.d/2;
   const end=locks.origin-Math.max(0,...(model.vents||[]).map(v=>v.back+v.d/2));
   const step=(end-start)/(n-model.holes.length);
   if(step<2){warn("Place insuffisante au pied avec ces contraintes. Modifie le perçage dans Perce & trous.");return}
   for(let j=0;model.holes.length<n;j++){
    const x=round(start+(j+.5)*step);
    model.holes.push({x,d:round(Math.min(model.d,step-1,model.b*.7)),angle:0});
    locks.back.push(round(locks.origin-x));flags.d.push(false);flags.x.push(false);
   }
  }
 }
 if(fromChart&&$("boreMode").value==="manual"){
  flags.a=!!model.fixed?.a;flags.b=!!model.fixed?.b;
 }
 model.fixed=flags;
 return locks;
}
function usableDesign(model,locks){
 return (model.head.kind!=="whistle"||!socketWarning(model))&&model.holes.length===model.rows[0].mask.length&&model.L>=20&&model.L<=2400&&validVents(model)&&
  openings(model).every(h=>h.d<bore(model,h.x))&&
  model.holes.every((h,i)=>h.d>=.3&&h.d<=model.d&&(!i||h.x>model.holes[i-1].x)&&(!locks.x?.[i]||foot(model,h.x)===locks.back[i]));
}
function fingerGaps(model){
 return model.holes.slice(1).map((h,i)=>{
  const prev=model.holes[i],r=(bore(model,h.x)+2*model.w)/2,R=(bore(model,prev.x)+2*model.w)/2;
  return Math.sqrt((h.x-prev.x)**2+(r-R)**2+4*r*R*Math.sin((h.angle-prev.angle)*Math.PI/360)**2);
 });
}
// Magnitude spectrum of a Hann-windowed steady segment, radix-2 FFT.
function soundSpectrum({output,sr}){
 const n=4096,re=new Float64Array(n),im=new Float64Array(n);
 const start=Math.floor(output.length*.65);
 let power=0;
 for(let i=0,j=0;i<n;i++){
  const sample=output[start+i];
  power+=sample*sample;
  re[j]=sample*(.5-.5*Math.cos(2*Math.PI*i/(n-1)));
  let bit=n>>1;
  while(j&bit){j^=bit;bit>>=1}
  j^=bit;
 }
 if(power/n<1e-7)return null;
 for(let size=2;size<=n;size*=2){
  for(let k=0;k<size/2;k++){
   const a=-2*Math.PI*k/size,c=Math.cos(a),s=Math.sin(a);
   for(let i=k;i<n;i+=size){
    const j=i+size/2,x=c*re[j]-s*im[j],y=s*re[j]+c*im[j];
    re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y;
   }
  }
 }
 const amplitudes=new Float64Array(n/2+1);
 let sum=0,weighted=0;
 for(let k=1;k<=n/2;k++){
  const amp=amplitudes[k]=Math.hypot(re[k],im[k]);sum+=amp;weighted+=amp*k*sr/n;
 }
 return {amplitudes,bin:sr/n,centroid:weighted/sum};
}
function brightness(audio){
 return soundSpectrum(audio)?.centroid??NaN;
}

function compareDesigns(){
 if(!comparison.length){
  panel.innerHTML=`<h2>Comparer les géométries</h2><p>Lance un calcul automatique pour comparer les perces compatibles avec la même gamme et les mêmes doigtés.</p>${btn("goDesign","Calculer un chanter")}`;
  $("goDesign").onclick=()=>navigate(11);return;
 }
 const list=comparison,first=list[0].model,reedHead=first.head.kind==="reed";
 const jet=first.jet??{jet:first.head.kind==="whistle"?20:28};
 const name=i=>String.fromCharCode(65+i);
 const noteName=(row,i)=>written(first,i)||note(first.base+row.s);
 const gaps=list.map(v=>fingerGaps(v.model));
 const labels=list.map((v,i)=>name(i)+(i===0?" · proposée":""));
 panel.innerHTML=`<h2>Comparer les géométries</h2>
 <p>Dernier calcul automatique · ${families[first.type][0]} · ${first.temp} °C · ${first.rows.length} doigtés. Les variantes sont des copies du dernier calcul automatique. Les modifications suivantes du projet ne se répercutent pas ici.</p>
 ${list.length===1?"<p>Une seule perce compatible. Pour en obtenir davantage, libère un diamètre ou essaie l’autre forme.</p>":""}
 <div class="compareTable">${table(["Profil","Ø entrée → pied","Corps","RMS ¢","Max |¢|","Écart max.","Hors plage",""],list.map(({model,rms,rows},i)=>[
  labels[i],fmt(model.a)+" → "+fmt(model.b)+" mm",fmt(model.L)+" mm",fmt(rms),fmt(Math.max(...rows.map(r=>Math.abs(r.e)))),
  gaps[i].length?fmt(Math.max(...gaps[i]),1)+" mm":"—",gaps[i].filter(d=>d<model.minGap||d>model.reach).length+" / "+gaps[i].length,btn("adopt"+i,"Adopter "+name(i))
 ]))}</div>
 <p class="hint">La justesse porte sur toute la gamme. RMS est la moyenne quadratique des écarts. La portée est la distance directe entre centres voisins, rotation comprise. Plage de ${fmt(first.minGap,1)} à ${fmt(first.reach,1)} mm. « Adopter » remplace le projet actif par la copie calculée, y compris la tête et les prises de l’époque.</p>
 <details><summary>Écarts par note et positions depuis le pied</summary>
 <div class="compareTable">${table(["Note","Cible Hz",...list.map((v,i)=>name(i)+" · ¢")],list[0].rows.map((r,j)=>[noteName(r,j),fmt(r.t),...list.map(v=>signed(v.rows[j].e))]))}
 ${table(["Trou",...list.map((v,i)=>name(i)+" · position / Ø mm")],first.holes.map((h,j)=>[j+1,...list.map(({model})=>fmt(foot(model,model.holes[j].x))+" / "+fmt(model.holes[j].d))]))}</div></details>
 <h3>Écouter le même doigté</h3>
 <div class="pair"><label>Note et mode<select id="compareNote">${first.rows.map((r,j)=>`<option value="${j}" ${j===1&&first.scale===5?"selected":""}>${noteName(r,j)} · mode ${r.mode} · n° ${j+1}</option>`).join("")}</select></label>
 <label>Volume<input type="range" min="0" max="100" value="20" id="compareVolume"></label></div>
 <div class="actions">${btn("compareStop","Arrêter")}<span id="analysisState" aria-live="polite"></span></div>
 <p>Souffle commun · ${reedHead?fmt(first.head.pressure)+" kPa":fmt(jet.jet)+" m/s"} · niveaux audio normalisés</p>
 <div class="compareTable"><table><thead><tr><th>Profil</th><th>Son · Hz</th><th>Brillance · Hz</th><th>Débit · ml/s</th><th>Résist.¹ kPa·s/L</th><th>Re Z²</th><th>Simulation</th></tr></thead><tbody id="auditions"></tbody></table></div>
 <p class="hint">La brillance est estimée par le centre spectral du son simulé. Une valeur élevée indique davantage de poids dans l’aigu. Vérifie la fréquence entendue, car le registre peut changer. Un tiret indique une valeur indisponible.</p>
 <details><summary>Que mesurent ces indicateurs de souffle et de timbre ?</summary>
 <p>¹ Pour l’anche, on divise la pression imposée par le débit moyen net à travers les lames sur la seconde moitié du son. En kPa par litre/seconde, une valeur plus élevée correspond à moins d’air consommé à pression égale. La sensation réelle dépend aussi de l’attaque et de la stabilité.</p>
 <p>Pour les flûtes, le moteur impose une vitesse de jet. Le débit est estimé par la section du jet multipliée par sa vitesse. Pour le whistle, la loi pression–débit du canal peut être calibrée dans le laboratoire. Pour la traversière, le modèle utilise la pression dynamique idéale ρv²/2. Le rapport pression/débit ne détermine pas à lui seul l’effort du musicien.</p>
 <p>² Partie réelle de l’impédance acoustique passive à la fréquence cible du doigté, en MPa·s/m³. Elle décrit la charge oscillatoire du conduit. Elle ne donne pas la pression nécessaire au démarrage.</p>
 <p>Le centre spectral pondère les fréquences par les amplitudes d’une transformée de Fourier sur 4 096 échantillons avec fenêtre de Hann. L’enregistrement simulé sert à comparer les variantes, avec un rayonnement approximatif.</p></details>`;
 list.forEach((v,i)=>$("adopt"+i).onclick=()=>{m=structuredClone(v.model);sync("auto");navigate(0)});
 $("compareStop").onclick=stopAudio;
 $("compareVolume").oninput=()=>{if(voice)voice.gain.gain.setTargetAtTime(num("compareVolume")*.0025,audioCtx.currentTime,.01)};
 let generation=0;
 async function analyse(){
  stopAudio();
  const token=++generation,j=num("compareNote"),body=$("auditions");
  body.innerHTML="";
  for(const [i,v] of list.entries()){
   if(!body.isConnected||token!==generation)return;
   $("analysisState").textContent="Simulation "+name(i)+" · "+(i+1)+" / "+list.length;
   await new Promise(resolve=>setTimeout(resolve,20));
   if(!body.isConnected||token!==generation)return;
   const model=v.model,h=model.head,row=v.rows[j],tr=body.insertRow();
   try{
    if(reedHead&&h.pressure>=h.closure)throw Error("Anche fermée à cette pression");
    const z=network(model,row.mask,{passive:true})(row.t);
    const resistance=(reedHead?invC(z):z)[0]*1.204*speed(model)/1000;
    const audio=simulate(model,row.mask,row.mode,jet);
    const flow=reedHead?audio.meanFlow:jet.jet*(h.kind==="whistle"?h.channel*h.window:(jet.thickness??1)*h.port);
    const pressure=reedHead?h.pressure:h.kind==="whistle"?windPressure(windLaw(h),jet.jet)/1000:1.204*jet.jet**2/2000;
    const values=[name(i),fmt(audio.pitch),fmt(brightness(audio),0),fmt(flow,1),flow>0?fmt(1000*pressure/flow,3):"—",fmt(resistance,3)];
    for(const val of values)tr.insertCell().textContent=val;
    tr.insertCell().innerHTML=btn("hear"+i,"Écouter "+name(i))+" "+btn("wav"+i,"WAV");
    $("hear"+i).onclick=()=>{playSample(audio,num("compareVolume"));$("analysisState").textContent="Écoute du profil "+name(i)};
    $("wav"+i).onclick=()=>saveFile("Profil-"+name(i)+"-note-"+(j+1)+".wav",waveFile(audio),"audio/wav");
   }catch(error){
    tr.insertCell().textContent=name(i);const cell=tr.insertCell();cell.colSpan=6;cell.textContent=error.message;
   }
  }
  $("analysisState").textContent="Simulations terminées";
 }
 $("compareNote").onchange=analyse;analyse();
}
