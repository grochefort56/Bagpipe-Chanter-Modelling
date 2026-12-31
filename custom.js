"use strict";
// The form owns the draft. Only an explicit apply may replace the active model.
function liveFrequencies(form,build){
 const box=document.createElement("div");
 box.className="liveBox";
 box.innerHTML=`<div class="row"><strong>Aperçu des résonances</strong><span id="liveState" role="status"></span></div><div id="liveNotes"></div>`;
 form.before(box);
 const status=$("liveState"),out=$("liveNotes");
 let timer;
 function compute(){
  if(!box.isConnected)return;
  try{
   if(form.querySelector(":invalid"))throw Error("Complète les cotes.");
   const draft=build();
   const rows=evaluate(draft);
   status.textContent=draft.head.kind==="reed"&&draft.head.pressure>=draft.head.closure?"Anche fermée · modes passifs":"Sans réaccordage";
   if(draft.head.kind==="reed"&&draft.mount)status.textContent+=" · Cône libre "+fmt(seatAir(draft).free)+" mm";
   const seated=draft.head.kind==="whistle"&&draft.head.pull>0?evaluate({...draft,head:{...draft.head,pull:0}}):null;
   if(seated)status.textContent="Variation depuis la butée";
   out.innerHTML=rows.map((r,i)=>`<div><b>${written(draft,i)||note(draft.base+r.s)}</b> · ${dots(r.mask)}<br>${fmt(r.f)} Hz · ${actualNote(draft,r.f)}${seated?"<br>"+signed(r.f-seated[i].f)+" Hz · "+signed(cents(r.f,seated[i].f))+" ¢":""}</div>`).join("");
   if(form.id==="edit")$("plot").innerHTML=drawing("preview",draft);
  }catch(e){status.textContent=e.message;out.textContent=""}
 }
 function schedule(){
  clearTimeout(timer);
  status.textContent="Calcul en cours…";out.textContent="";
  timer=setTimeout(compute,180);
 }
 form.addEventListener("input",schedule);
 form.addEventListener("click",e=>{if(e.target.closest('button[type="button"]'))schedule()});
 compute();return schedule;
}
// Predict a small, single-hole change with the fast model, then evaluate
// promising candidates with the full radiation and loss model.
function trimHole(model,index){
 const base=evaluate(model),quick=quickRows(model);
 if(!base.every(r=>Number.isFinite(r.f)))throw Error("Mode manquant. Vérifie les doigtés.");
 const error=base[index].e;
 const cost=delta=>4*(error+delta[index])**2+delta.reduce((a,d,i)=>i===index?a:a+d*d,0);
 const tests=[];
 for(const [i,h] of model.holes.entries())for(const key of ["x","d"]){
  if(model.fixed?.[key]?.[i])continue;
  const trial=structuredClone(model),hole=trial.holes[i],step=key==="d"?.04:.15;
  hole[key]+=step;
  const slope=quickRows(trial).map((r,j)=>cents(r.f,quick[j].f)/step);
  const limit=key==="d"?.6:3;
  const optimum=-4*error*slope[index]/(.001+3*slope[index]**2+slope.reduce((s,d)=>s+d*d,0));
  const move=Math.min(limit,Math.max(-limit,optimum));
  if(!Number.isFinite(move)||Math.abs(move)<.005)continue;
  const value=round(h[key]+move);
  hole[key]=value;
  if(hole.d<.3||hole.d>Math.max(h.d,model.d)||hole.d>=bore(trial,hole.x)||!clearance(trial)||
    !validHoles(trial.holes,trial.L))continue;
  tests.push({trial,i,key,score:cost(slope.map(v=>v*move))});
 }
 let best=4*error**2,choice=null;
 for(const test of tests.sort((a,b)=>a.score-b.score).slice(0,5)){
  const after=evaluate(test.trial);
  const score=cost(after.map((r,j)=>cents(r.f,base[j].f)));
  if(score<best){best=score;choice={...test,base,after}}
 }
 return choice;
}
function previewTrim(draft,index){
 const box=$("trimResult");
 box.textContent="Recherche sur les trous libres…";
 box.scrollIntoView({block:"nearest"});
 try{
  const result=trimHole(draft,index);
  if(!result){box.textContent="Aucune amélioration locale trouvée. Vérifie les cotes figées ou essaie un autre doigté.";return}
  const {trial,i,key,base,after}=result;
  const value=model=>key==="x"?foot(model,model.holes[i].x):model.holes[i].d;
  box.innerHTML=`<h3>Proposition · trou ${i+1}</h3>
  <p>${key==="x"?"Position depuis le pied":"Diamètre"} de ${fmt(value(draft))} à <b>${fmt(value(trial))} mm</b>. Corps et autres trous inchangés.</p>
  ${table(["Cible","Avant · Hz","Après · Hz","Avant · ¢","Après · ¢","Variation · ¢"],after.map((r,j)=>[ (j===index?"► ":"")+note(draft.base+r.s),fmt(base[j].f),fmt(r.f),signed(base[j].e),signed(r.e),signed(cents(r.f,base[j].f))]))}
  <div class="actions">${btn("acceptTrim","Appliquer les doigtés et cette cote")}${btn("cancelTrim","Écarter la proposition")}</div>`;
  $("acceptTrim").onclick=()=>{m=trial;sync();navigate(0)};
  $("cancelTrim").onclick=()=>{box.innerHTML=""};
  box.scrollIntoView({block:"nearest"});
 }catch(e){box.textContent=e.message}
}

function socketControls(head){
 const s=whistleSocket({...m,head});
 return `<h3>Manchon coulissant · impression 3D</h3>
 <div class="pair">${field("Longueur du manchon · mm","h_socketLength",s.length,8,60)}
 ${field("Jeu au diamètre · mm","h_fitGap",s.gap,0,2)}
 ${field("Paroi du manchon · mm","h_socketWall",s.wall,1,6)}
 ${field("Retrait depuis la butée · mm","h_pull",s.pull,0,round(s.length-5))}</div>
 <label>En butée ← Accord → Tirer pour descendre<input id="slideTune" type="range" min="0" max="${round(s.length-5)}" step=".01" value="${s.pull}"></label>
 <div id="jointView"></div>
 <p class="hint">Le jeu est ajouté au diamètre extérieur maximal du corps sur la longueur du manchon. Un jeu de 0,30 mm donne 0,15 mm par côté sur un cylindre. Fais un essai d’emboîtement avec ton imprimante. La course proposée conserve au moins 5 mm de recouvrement, à vérifier mécaniquement.</p>
 <p class="hint">À zéro, le tube touche la butée. Tirer ajoute une cavité cylindrique au diamètre intérieur du manchon. Le modèle suppose un joint étanche et néglige le jeu annulaire le long du tube. Le retrait modifie l’assemblage et le son. Les dimensions du STL restent identiques.</p>`;
}
function socketWarning(model){
 const s=whistleSocket(model);
 if(model.mount)return "Ce manchon nécessite un tube sans tenon. Désactive le tenon dans Perce & trous.";
 if(s.overlap>=s.room)return "Le manchon recouvre une ouverture ou dépasse le corps. Réduis le recouvrement.";
 return "";
}
function socketDrawing(model){
 const s=whistleSocket(model),scale=370/s.length,x=160+s.pull*scale;
 const R=70*s.inside/s.outside,r=70*model.a/s.outside,t=70*(model.a+2*model.w)/s.outside;
 return `<svg viewBox="0 0 760 226" role="img" aria-label="Coupe du raccord. Manchon à gauche, corps à droite.">
 <rect x="160" y="${106-R}" width="${x-160}" height="${2*R}" fill="#b8e4de"/>
 ${[1,-1].map(sign=>`<g transform="translate(0 106) scale(1 ${sign})">
 <path d="M25 ${r} H160 V${R} H530 V70 H25Z" fill="#287668"/>
 <path d="M${x} ${r} H735 V${t} H${x}Z" fill="#b57843" stroke="#764926" stroke-width="1"/></g>`).join("")}
 <path d="M20 106H740" stroke="#66837c" stroke-dasharray="6 5"/>
 <path d="M160 26V9 M${x} 26V9 M160 17H${x}" stroke="#176453"/>
 <text x="${x+12}" y="22">Retrait ${fmt(s.pull)} mm</text>
 <text x="25" y="207">Embouchure</text><text x="256" y="207">Recouvrement ${fmt(s.overlap)} mm</text><text x="620" y="207">Tube</text></svg>
 <p>Coupe schématique · Tube Ø ext. maximal ${fmt(s.tube)} mm · Manchon Ø int. ${fmt(s.inside)} mm et Ø ext. ${fmt(s.outside)} mm.</p>
 ${s.taper>.01?"<p>Le diamètre du corps varie de "+fmt(s.taper)+" mm sous le manchon. Prévois une portée cylindrique ou une garniture pour assurer l’étanchéité.</p>":""}
 ${s.room<=s.length?"<p>La première ouverture limite le recouvrement à moins de "+fmt(s.room)+" mm. Ne pousse pas le tube jusqu’en butée.</p>":""}`;
}
function wireSocket(){
 const length=$("h_socketLength"),pull=$("h_pull"),slider=$("slideTune");
 function update(event){
  if(length.validity.valid)slider.max=pull.max=round(+length.value-5);
  if(event?.target===slider)pull.value=slider.value;
  else slider.value=pull.value;
  const h={kind:"whistle"};
  for(const key of ["socketLength","socketWall","fitGap","pull"]){
   const el=$("h_"+key);
   if(!el.validity.valid){$("jointView").textContent="Vérifie le jeu, la paroi et la course du manchon.";return}
   h[key]=+el.value;
  }
  $("jointView").innerHTML=socketDrawing({...m,head:h});
 }
 for(const id of ["h_socketLength","h_socketWall","h_fitGap","h_pull","slideTune"])$(id).oninput=update;
 update();
}
