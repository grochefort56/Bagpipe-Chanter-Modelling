"use strict";
const el=id=>document.getElementById(id);
const model=preset(3);
model.scale=5;
chart(model,"scot");
const names=["Low G","Low A","B","C♯","D","E","F♯","High G","High A"];
const box=(id,min,max,value="",required=false,step=".01")=>`<input aria-label="${id}" id="${id}" type="number" step="${step}" min="${min}" max="${max}" value="${value}" ${required?"required":""}>`;
const group=(key,values)=>el(key).insertAdjacentHTML("beforeend",values.map(([label,...args])=>`<label>${label}${box(...args)}</label>`).join(""));
group("body",[["Longueur du corps *","L",20,2400,"",true],["Ø intérieur entrée","a",2,35],["Ø intérieur pied","b",2,45],["Paroi moyenne","w",1,12]]);
el("holes").innerHTML=["Pouce","Index haut","Majeur haut","Annulaire haut","Index bas","Majeur bas","Annulaire bas","Auriculaire"].map((n,i)=>`<tr><td>H${i+1} · ${n}</td><td>${box("x"+i,.1,2400,"",true)}</td><td>${box("d"+i,.3,25,"",true)}</td><td>${box("angle"+i,-180,180,i?0:180,true)}</td></tr>`).join("");
el("mount").innerHTML='<label>Évents<select id="vent"><option value="pair">Paire opposée</option><option value="single">Un seul</option><option value="none">Aucun</option></select></label>';
group("mount",[["Centre depuis le pied","back",.1,2400],["Ø évent","ventD",.3,25],["Angle du premier (°)","ventA",-180,180,90],["Longueur tenon","tenonL",3,80],["Ø tenon","tenonD",2,70],["Profondeur siège","seatL",1,80],["Ø bouche du siège","seatD",2,55]]);
el("stations").innerHTML=["Depuis le pied","Ø intérieur"].map((label,j)=>`<tr><td>${label}</td>${[0,1,2,3].map(i=>`<td>${box((j?"dia":"pos")+i,j?1:.1,j?90:2400)}</td>`).join("")}</tr>`).join("");
group("conditions",[["Air dans le tube (°C)","temp",0,40],["Pression de jeu (kPa)","pressure",.1,70],["La4 accordeur (Hz)","tuner",350,550,440,true],["Low A cible (Hz)","lowA",50,2500]]);
group("reedDims",[["Longueur du tube","length",2,120],["Ø amont du tube","tip",.5,30],["Largeur des lames","width",1,35],["Ouverture au repos","gap",.05,4]]);
el("notesTable").innerHTML=model.rows.map((r,i)=>`<tr><td>${names[i]}</td><td>${r.mask.map((v,j)=>`<button type="button" class="hole" id="mask${i}_${j}" aria-label="${names[i]} H${j+1} ouvert" aria-pressed="${v}"></button>`).join("")}</td>${[1,2,3].map(j=>`<td>${box("freq"+i+"_"+j,30,12000,"",false,".001")}</td>`).join("")}<td><input id="test${i}" type="checkbox" ${[3,7].includes(i)?"checked":""}></td></tr>`).join("");
document.querySelectorAll(".hole").forEach(b=>b.onclick=()=>b.setAttribute("aria-pressed",b.getAttribute("aria-pressed")!=="true"));
el("target").innerHTML=names.map((n,i)=>`<option value="${i}">${n}</option>`).join("");el("target").value=1;
el("chromatic").innerHTML=Array.from({length:61},(_,i)=>{
 const midi=i+36;
 return `<option value="${midi}">${["Do","Do♯","Ré","Mi♭","Mi","Fa","Fa♯","Sol","La♭","La","Si♭","Si"][midi%12]}${Math.floor(midi/12)-1}</option>`;
}).join("");el("chromatic").value=70;
const val=(id,fallback=null)=>el(id).value===""?fallback:+el(id).value;
function convert(){
 const hz=val("tuner")*2**((val("chromatic")-69+val("cents")/100)/12);
 el("converted").textContent=hz.toFixed(3).replace(".",",")+" Hz";return hz;
}
for(const id of ["chromatic","tuner","cents"])el(id).oninput=convert;
convert();
el("copy").onclick=()=>{if(el("tuner").reportValidity()&&el("cents").reportValidity())el("freq"+val("target")+"_"+val("take")).value=convert().toFixed(3)};
const controls=[...el("survey").querySelectorAll("input,textarea,select,.hole")];
function snapshot(){
 return Object.fromEntries(controls.map(e=>[e.id,e.type==="checkbox"?e.checked:e.classList.contains("hole")?e.getAttribute("aria-pressed"):e.value]));
}
function restore(values){
 for(const e of controls){
  const v=values[e.id];if(v===undefined)continue;
  if(e.type==="checkbox")e.checked=v===true;
  else if(e.classList.contains("hole"))e.setAttribute("aria-pressed",String(v==="true"));
  else if(typeof v==="string")e.value=v;
 }
 convert();
}
const fail=msg=>{throw Error(msg)};
function buildSurvey(){
 const m=structuredClone(model);
 m.head=source(3);m.tuning="harmonic";m.nodes=[];m.vents=[];m.mount=null;m.minGap=12;m.reach=35;
 m.L=val("L");m.temp=val("temp",20);
 const missing=[];
 function read(key,target,description){
  if(val(key)===null)missing.push(description);else target[key]=val(key);
 }
 for(const [k,n] of [["a","Ø entrée"],["b","Ø pied"],["w","paroi"]])read(k,m,n);
 for(const [k,n] of [["pressure","pression"],["length","tube d’anche"],["tip","Ø amont"],["width","largeur des lames"],["gap","ouverture"]])read(k,m.head,n);
 if(val("temp")===null)missing.push("température");
 if(val("lowA")!==null)m.lowA=val("lowA");
 const holes=Array.from({length:8},(_,i)=>({i,x:round(m.L-val("x"+i)),d:val("d"+i),angle:val("angle"+i)})).sort((a,b)=>a.x-b.x);
 m.holes=holes.map(({x,d,angle})=>({x,d,angle}));
 m.d=Math.min(16,Math.max(2,...m.holes.map(t=>t.d)));
 if(el("vent").value!=="none"){
  if(!val("back")||!val("ventD")||val("ventA")===null)fail("Complète les évents ou sélectionne « Aucun » si le chanter n’en possède pas.");
  m.vents=[{back:val("back"),d:val("ventD"),angle:val("ventA"),pair:el("vent").value==="pair"}];
 }
 if(!clearance(m))fail("Vérifie que les trous et évents ne dépassent pas le corps et ne se chevauchent pas axialement. Le modèle actuel exige des stations séparées.");
 for(let i=0;i<4;i++){
  const p=val("pos"+i),d=val("dia"+i);
  if(p===null&&d===null)continue;
  if(!p||!d||p>=m.L||m.nodes.some(t=>t.u===1-p/m.L))fail("Chaque station doit comporter une cote unique entre les extrémités et son diamètre.");
  m.nodes.push({u:1-p/m.L,d});
 }
 m.nodes.sort((a,b)=>a.u-b.u);
 const dims=["tenonL","tenonD","seatL","seatD"].map(k=>val(k));
 if(dims.some(Boolean)){
  const [length,diameter,depth,mouth]=dims;
  if(!dims.every(Boolean)||depth>length||mouth<m.a||diameter<mouth+1)fail("Vérifie les quatre cotes de montage. Le siège doit tenir dans le tenon avec au moins 0,5 mm de paroi.");
  const measured=val("insertion");
  const max=Math.min(depth,m.head.length);
  if(measured>max)fail("L’insertion ne peut dépasser ni la profondeur du siège ni la longueur du tube d’anche.");
  const d=measured??provisionalDepth(max);
  if(measured===null)missing.push("insertion estimée à "+d+" mm, modifiable dans Régler l’anche");
  m.mount={length,diameter,depth,mouth,insertion:d,estimated:measured===null,datum:d};
 }else if(val("insertion")!==null)fail("Complète les quatre cotes de montage pour utiliser l’insertion.");
 else missing.push("tenon omis");
 const points=[];
 m.rows.forEach((r,i)=>{
  r.mask=holes.map(t=>el("mask"+i+"_"+t.i).getAttribute("aria-pressed")==="true");
  for(let j=1;j<=3;j++){
   const hz=val("freq"+i+"_"+j);
   if(hz!==null||j===1&&val("freq"+i+"_2")===null&&val("freq"+i+"_3")===null)
    points.push({i,hz,pressure:m.head.pressure,temp:m.temp,test:el("test"+i).checked,take:j,...(m.mount?{insertion:insertion(m)}:{})});
  }
 });
 m.lab={id:JSON.stringify([m.base,m.rows.map(r=>[r.s,r.mode,r.mask])]),kind:"reed",points};
 m.survey={version:1,fields:snapshot(),missing};
 return m;
}
function message(text){el("feedback").textContent=text;el("feedback").scrollIntoView({block:"center"})}
el("survey").onsubmit=e=>{
 e.preventDefault();
 try{
  const m=buildSurvey();
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([JSON.stringify(m,null,2)],{type:"application/json"}));
  link.download="Releve-Highland.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);
  message("Projet exporté avec "+m.lab.points.filter(p=>p.hz!==null).length+" mesures. Ouvre Mesures et calibration → Importer une fiche JSON. "+(m.survey.missing.length?"Hypothèses de départ pour "+m.survey.missing.join(", ")+".":""));
 }catch(error){message(error.message)}
};
el("resume").onclick=()=>el("load").click();
el("load").onchange=async e=>{
 try{
  const file=e.target.files[0];if(file.size>500000)fail();
  const data=JSON.parse(await file.text());
  if(data.survey?.version!==1||!data.survey.fields)fail();
  restore(data.survey.fields);message("Relevé initial restauré. Les ajustements faits ensuite dans le laboratoire restent dans le projet.");
 }catch{message("Fichier incompatible. Choisis une fiche JSON exportée ici.")}
};
