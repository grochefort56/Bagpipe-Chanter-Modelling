"use strict";
const $=id=>document.getElementById(id);
const fmt=(x,n=2)=>Number.isFinite(x)?x.toFixed(n).replace(".",","):"—";
const note=i=>["Do","Do♯","Ré","Mi♭","Mi","Fa","Fa♯","Sol","La♭","La","Si♭","Si"][i%12]+(Math.floor(i/12)-1);
let m,tab=12,dirty=false;
function options(id,values,start=0){
 $(id).innerHTML=values.map((v,i)=>`<option value="${i+start}">${v}</option>`).join("");
}
options("type",families.map(f=>f[0]));
options("scale",scales.map(s=>s[0]));
options("base",Array.from({length:37},(_,i)=>note(i+48)),48);
const fields=[
 ["pitch","La4 · Hz",390,490],["temp","Air · °C",0,40],
 ["a","Ø entrée",2,35],["b","Ø sortie",2,45],["w","Paroi",1,12],["d","Ø trous max.",2,16]
];
for(const [id,label,min,max] of fields)$(["pitch","temp"].includes(id)?"climate":["w","d"].includes(id)?"constraints":"dims").insertAdjacentHTML("beforeend",`<label>${label}<input required type="number" step=".01" id="${id}" min="${min}" max="${max}"></label>`);
function drawing(prefix="main",model=m){
 return profileDrawing(prefix,model);
}
function profileDrawing(prefix,m){
 const T=m.mount?.length||0,scale=780/(m.L+T);
 const X=x=>50+(x+T)*scale, k=Math.min(3.2,76/Math.max(m.mount?.diameter||0,Math.max(m.a,m.b,...m.nodes.map(t=>t.d))+2*m.w),scale*2.7);
 const A=m.a*k/2,B=m.b*k/2,W=m.w*k;
 const shape=(y,w)=>{
  const pts=profile(m).map(t=>[t.x,t.d*k/2+w]);
  if(m.mount){
   const z=m.mount;
   if(w)pts.unshift([-T,z.diameter*k/2],[0,z.diameter*k/2]);
   else pts.unshift([-T,z.mouth*k/2],[z.depth-T,m.a*k/2]);
  }
  return [...pts.map(([x,r])=>[X(x),y-r]),...pts.reverse().map(([x,r])=>[X(x),y+r])].join(" ");
 };
 const holes=m.holes;
 return `<div class="row"><strong>Profil longitudinal</strong><span class="tag">${fmt(m.L)} mm · ${holes.length} trous · ${vents(m).length} évents</span></div>
 <svg viewBox="0 0 880 294" role="img" aria-label="Vue de face et coupe du tube, entrée à gauche">
 <defs><linearGradient id="${prefix}wood" x2="0" y2="1"><stop stop-color="#663827"/><stop offset=".23" stop-color="#ad6844"/><stop offset=".39" stop-color="#d29561"/><stop offset=".7" stop-color="#995937"/><stop offset="1" stop-color="#49261d"/></linearGradient>
 <pattern id="${prefix}cut" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#edcfaa"/><path d="M0 7L7 0" stroke="#b37c4a" stroke-width=".8"/></pattern></defs>
 <g fill="#345950" font-size="15" text-anchor="middle">
 <text x="50" y="31">Entrée</text><text x="830" y="31">Pied</text>
 <polygon points="${shape(88,W)}" fill="url(#${prefix}wood)" stroke="#623a23"/>
 <polygon points="${shape(205,W)}" fill="url(#${prefix}cut)" stroke="#845433"/>
 <polygon points="${shape(205,0)}" fill="#fffcf6" stroke="#845433"/>
 ${holes.map(({x,d,angle},i)=>{
 const R=bore(m,x)*k/2,D=d*scale;
 return `<path d="M${X(x)} 39V${84-R-W}" stroke="#88a59a"/><text x="${X(x)}" y="31">${Math.abs(angle)===180?"P":i+1}</text>
 <ellipse cx="${X(x)}" cy="88" rx="${D/2}" ry="${d*k/2}" fill="#2d1b14" stroke="#e0ab76"/>
 <rect x="${X(x)-D/2}" y="${204-R-W}" width="${D}" height="${W+2}" fill="#fffcf6"/>`}).join("")}
 ${vents(m).map(({x,d,angle})=>`<circle cx="${X(x)}" cy="${88-Math.sin(angle*Math.PI/180)*k*(bore(m,x)/2+m.w)*.75}" r="${Math.max(2,d*k/3)}" fill="#157867" stroke="#fff"/>`).join("")}
 ${m.mount?`<path d="M${X(0)} 50V256" stroke="#176851" stroke-dasharray="4 3"/>`:""}
 <path d="M28 205H852" stroke="#74938a" stroke-dasharray="8 5"/>
 <text x="${X(0)}" y="151">Ø ${fmt(m.a,1)}</text><text x="830" y="151">Ø ${fmt(m.b,1)}</text>
 <path d="M${X(0)} 256H830" stroke="#54796d"/>
 ${Array.from({length:41},(_,i)=>`<path d="M${X(m.L*i/40)} 256v${i%10?5:12}" stroke="#54796d"/>${i%10?"":`<text x="${X(m.L*i/40)}" y="286">${fmt(m.L*(40-i)/40)}</text>`}`).join("")}</g></svg>
 <p class="hint">Origine au pied (sortie) · P = dos · Vert = évent · Cotes en mm · Angles projetés sur une face · Échelle transversale amplifiée · Schéma non imprimable à l’échelle 1:1</p>`;
}
const table=(heads,rows)=>`<table><thead><tr>${heads.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const panel=$("panel"),num=id=>+$(id).value;
const tabs=["Accord et écarts","Perce & trous · mode personnalisé","Anche / embouchure","Doigtés","3D & plans","Simulation sonore","Bibliothèque","Physique","Mesures et calibration","Ondes stationnaires","Régler l’anche","Calculer un chanter","Accueil","Comparer les géométries"];
const input=(id,v,min=.1,max=2400,step=.01)=>`<input aria-label="${id}" id="${id}" type="number" value="${v}" required step="${step}" min="${min}" max="${max}">`;
const field=(label,...args)=>`<label>${label}${input(...args)}</label>`;
const btn=(id,label)=>`<button type="button" id="${id}">${label}</button>`;
const dot=(open,label)=>`<i title="${label}" class="dot ${open?"":"closed"}"></i>`;
const dots=mask=>mask.map((v,i)=>dot(v,i+1)).join("");
const valueKeys=["type","base","scale",...fields.map(f=>f[0])];
const sync=(mode="manual")=>{for(const key of valueKeys)$(key).value=m[key];dirty=false;
 $("boreMode").value=mode;
 $("boreShape").value=m.a===m.b?"straight":"cone";lockControls();geometryControls()};
const reed=()=>m.head.kind==="reed";
const styles={scot:"Écossais semi-fermé · 8 trous",open:"Ouvert · 6 trous + octave",linear:"Progressif · un trou par intervalle",custom:"Personnalisé"};
function saveFile(name,data,type="text/plain"){
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function warn(msg){$("notice").textContent=msg;$("notice").scrollIntoView({block:"nearest"})}
function applyStyle(style){
 if(style==="open"&&m.scale!==0){m.scale=0}
 if(style==="scot")m.scale=5;
 const n=chart(m,style);
 if(m.holes.length!==n){delete m.fixed;solve(m)}
 else m.holes.forEach((t,i)=>t.angle=i===0&&style==="scot"?180:0);
 sync();render();
}
$("settings").oninput=()=>{dirty=true;$("notice").textContent="Réglages en attente. Le plan affiché correspond au dernier calcul."};
$("type").onchange=()=>{comparison=[];m=instrument(num("type"));sync("auto");navigate(tab===11?11:0)};
$("boreMode").onchange=$("boreShape").onchange=geometryControls;
$("settings").onsubmit=async e=>{
 e.preventDefault();
 const draft=structuredClone(m),prev=m.scale;
 for(const key of valueKeys)if(!$(key).disabled)draft[key]=num(key);
 if(prev!==draft.scale||draft.base!==m.base||draft.pitch!==m.pitch)delete draft.lowA;
 if(prev!==draft.scale)chart(draft,draft.scale===5?"scot":draft.scale===0&&[0,1,2,6,7].includes(m.type)?"open":"linear");
 return optimizeDraft(draft);
};
async function optimizeDraft(draft,fromChart=false,searchBores=true){
 const locks=readLocks(draft,fromChart);
 if(!locks)return;
 if(searchBores&&$("boreMode").value==="auto"){
  if($("searchDialog").open)return;
  $("searchDialog").returnValue="";
  let result;
  try{result=await runBoreSearch(draft,locks)}
  catch(error){console.error(error);return warn("Échec du calcul. Les cotes du projet sont conservées.")}
  if(!result)return warn($("searchDialog").returnValue==="cancel"?"Calcul annulé. Les cotes du projet sont conservées.":"Aucune perce compatible trouvée. Vérifie les cotes figées, la tête, le siège, les évents et la gamme ou essaie l’autre forme de tube.");
  comparison=result.variants;
  m=structuredClone(result.model);sync("auto");navigate(0);
  panel.insertAdjacentHTML("afterbegin",`<div class="helpResult">Perce ${m.a===m.b?"droite":"conique"} · Ø entrée ${fmt(m.a)} mm · Ø pied ${fmt(m.b)} mm · Corps ${fmt(m.L)} mm<br>${result.count} profil${result.count>1?"s":""} compatible${result.count>1?"s":""} · Écart quadratique moyen ${fmt(result.rms)} cents<br><small style="color:inherit">Vérifie la portée des doigts dans « Perce & trous » avant le tournage.</small></div>`);
  return;
 }
 if(!validMount(draft.mount,draft)||draft.head.kind==="whistle"&&!compatible(draft.head,draft)){return warn("Vérifie le diamètre de la tête ou du logement avant de recalculer.")}
 if(draft.head.kind==="flute"&&draft.head.port>=draft.a)draft.head.port=round(.65*draft.a);
 solve(draft,locks);
 if(!usableDesign(draft,locks))return warn("Cotes incompatibles. Vérifie la longueur, les trous et les évents. Le projet reste intact.");
 m=draft;comparison=[];sync($("boreMode").value);navigate(0);
}
$("tabs").innerHTML=groups.map(([label,ids])=>'<h3>'+label+'</h3>'+ids.map(i=>btn("tab"+i,tabs[i])).join("")).join("");
tabs.forEach((v,i)=>{if(i!==12)$("tab"+i).onclick=()=>navigate(i)});
$("home").onclick=()=>navigate(12);
function render(){
 cancelAnimationFrame(waveFrame);
 stopAudio();
 const rows=[0,5,9,10].includes(tab)?evaluate(m):[];
 tabs.forEach((v,i)=>$("tab"+i)?.classList.toggle("on",i===tab));
 $("projectBar").hidden=tab===12;
 $("design").hidden=tab!==11;
 panel.hidden=tab===11;
 $("home").classList.toggle("on",tab===12);
 $("title").textContent=families[m.type][0];
 $("subtitle").textContent=note(m.base)+" · "+(m.style==="custom"?"Personnalisé":scales[m.scale][0])+" · "+m.temp+" °C · La4 "+m.pitch+" Hz";
 const warnings=[];
 if(dirty)warnings.push("Réglages en attente. Le plan correspond au dernier calcul.");
 if(tab===0&&tuningWarning(rows))warnings.push(tuningWarning(rows));
 if(m.holes.some(t=>t.d>=bore(m,t.x)))warnings.push("Un trou atteint ou dépasse la perce. Réduire son diamètre avant fabrication.");
 if(m.head.kind==="whistle"&&socketWarning(m))warnings.push(socketWarning(m));
 if(reed()&&m.head.pressure>=m.head.closure)warnings.push("Anche fermée sous cette pression. Seuls les modes passifs sont affichés.");
 if(m.holes.some((t,i)=>i&&(t.x-m.holes[i-1].x>m.reach||t.x-m.holes[i-1].x<m.minGap)))warnings.push("Espacements à vérifier dans Perce & trous.");
 $("notice").textContent=[0,1,2,4,5,9,10,11].includes(tab)?warnings.join(" "):"";
 $("plot").hidden=![0,1,5].includes(tab);
 $("plot").innerHTML=drawing();
 panel.innerHTML="";
 [accord,geometry,heads,fingers,plans,sound,library,physicsPage,laboratory,waveView,reedAdjustment,()=>{},welcome,compareDesigns][tab](rows);
}
function accord(rows){
 panel.innerHTML=`<div class="row"><h2>Justesse théorique</h2><span class="tag">${reed()?"Anche double":m.head.kind==="whistle"?"Whistle à canal":"Embouchure traversière"}</span></div>`+
 table(["Cible","Doigté","Mode","Cible Hz","Calcul Hz","Note obtenue","Δ Hz","Δ cents","Δ %"],rows.map((r,i)=>[`<b>${note(m.base+r.s)}</b> ${written(m,i)}`,dots(r.mask),r.mode,fmt(r.t),fmt(r.f),actualNote(m,r.f),signed(r.f-r.t,3),`<span class="${Math.abs(r.e)<=5?"good":"bad"}">${signed(r.e,2)}</span>`,signed(100*(r.f/r.t-1),3)]))+
 `<p class="hint">● fermé &nbsp; ○ ouvert · Entrée à gauche · ${styles[m.style]}. Modes estimés, à vérifier sur prototype.</p>
 <div class="actions">${btn("customBody","Modifier mes cotes")}${btn("customNotes","Corriger une note ou un doigté")}</div>
 ${comparison.length?btn("compareNow","Comparer et écouter les variantes du dernier calcul automatique"):""}${lengthNote(m)}${toleranceHelp()}${tuningGuide()}<details id="modes"><summary>Modes et amortissement</summary><div></div></details>
 <details id="effects"><summary>Effets des pertes et du rayonnement</summary><div></div></details>`;
 $("customBody").onclick=()=>navigate(1);$("customNotes").onclick=()=>navigate(3);
 if($("compareNow"))$("compareNow").onclick=()=>navigate(13);
 if(m.scale===5)dronePanel(rows);
 if(reed()&&m.mount){
 panel.insertAdjacentHTML("afterbegin",`<div class="row adjustLink"><strong>Insertion ${m.mount.estimated?"estimée ":""}de ${fmt(insertion(m))} mm sur ${fmt(m.mount.depth)} mm</strong>${btn("toAdjust","Visualiser et régler")}</div>`);
 $("toAdjust").onclick=()=>navigate(10);
 }
 $("modes").ontoggle=()=>{
  if(!$("modes").open)return;
  $("modes").lastChild.innerHTML=table(["Note","I · Hz","II · Hz","III · Hz","Q retenu"],rows.map(r=>{
   const mode=modesFor(m,r.mask);
   return [note(m.base+r.s),...[1,2,3].map(j=>fmt(mode(j).f)),fmt(r.Q,1)];
  }))+"<p class='hint'>Le facteur de qualité Q estime la finesse du mode choisi. Une valeur élevée indique un amortissement faible.</p>";
 };
 $("effects").ontoggle=()=>{
  if(!$("effects").open)return;
  const noLoss=detailed(m,m.rows,{loss:0}),solo=detailed(m,m.rows,{mutual:false});
  $("effects").lastChild.innerHTML=table(["Note","Complet · Hz","Pertes · ¢","Interactions · ¢"],rows.map((r,i)=>[note(m.base+r.s),fmt(r.f),fmt(cents(r.f,noLoss[i].f)),fmt(cents(r.f,solo[i].f))]))+"<p class='hint'>Chaque colonne compare le calcul complet au même modèle privé de cet effet. Les deux écarts ne sont pas additifs.</p>";
 };
}
function geometry(){
 panel.innerHTML=`<h2>Mode personnalisé · corps et pavillon</h2><p>Modifie la perce et les trous. Les fréquences se mettent à jour pendant la saisie. Applique tes cotes avant de changer d’onglet, puis configure « Anche / embouchure » et « Doigtés ». Le calcul de conception peut déplacer le perçage.</p><form id="edit">
 <div class="pair">${field("Longueur du corps · mm","length",m.L,20)}${field("Paroi · mm","wall",m.w,1,12)}
 ${field("Ø entrée · mm","inlet",m.a,2,35)}${field("Ø sortie · mm","outlet",m.b,2,45)}
 ${field("Air dans la perce · °C","customTemp",m.temp,0,40)}${field("La4 de référence · Hz","customPitch",m.pitch,390,490)}</div>
 <p class="hint">La température agit sur la vitesse du son. Le diapason agit sur la lecture des notes et les cibles. Un Low A explicitement fixé reste indépendant du diapason.</p>
 <p>Le pied est à 0 mm. Modifier la longueur conserve les distances saisies depuis le pied.</p><label class="inline"><input id="fixedShoulder" type="checkbox"> Pour une recoupe du pied, garder les positions fixes par rapport à l’épaulement</label><p>Chaque station définit un diamètre intérieur. Deux diamètres identiques forment un cylindre. Ajoute des stations pour façonner un pavillon. La paroi reste constante.</p>
 <table><thead><tr><th>Depuis le pied · mm</th><th>Ø intérieur · mm</th><th></th></tr></thead><tbody id="stations"></tbody></table>
 ${btn("addNode","+ Station")}<h3>Trous radiaux · mm</h3>
 <div id="bodyHoles"></div>
 <p class="hint">0° en façade, 180° au dos. Les angles modifient la distance entre les ouvertures pour le calcul du rayonnement mutuel.</p>
 <p class="hint">Les cotes saisies sont conservées. L’application recalcule les fréquences et leurs écarts à la gamme sans déplacer ni redimensionner les trous. Pour optimiser la géométrie, utilise « Calculer un chanter ».</p>
 <button class="primary">Appliquer mes cotes et calculer les notes</button></form>
 <h3>Ergonomie</h3><form id="erg"><div class="pair">${field("Écart minimal · mm","minGap",m.minGap,1,80)}${field("Écart maximal · mm","reach",m.reach,2,120)}</div>
 <p>Optimisation locale de la longueur et des trous. Elle pénalise les écarts entre centres voisins hors de la plage, en tenant compte de la rotation. Les limites restent indicatives.</p>
 <button>Optimiser accord et confort</button></form>`;
 const applyCuts=shopControls();
 function station(x,d){
  const tr=document.createElement("tr");tr.innerHTML=`<td><input type="number" required min=".1" step=".01" value="${x}"></td><td><input type="number" required min="1" max="90" step=".01" value="${d}"></td><td><button type="button">Retirer</button></td>`;
  tr.querySelector("button").onclick=()=>tr.remove();$("stations").append(tr);
 }
 m.nodes.slice().reverse().forEach(t=>station(round((1-t.u)*m.L),t.d));
 let lastLength=m.L;
 $("length").oninput=()=>{
  const length=num("length");
  if(!length)return;
  if($("fixedShoulder").checked){
   for(const el of panel.querySelectorAll('#stations td:first-child input,#editHoles input[id^="x"],#editVents input[id^="vx"]')){
    if(el.value!=="")el.value=round(+el.value+length-lastLength);
   }
  }
  lastLength=length;
 };
 $("addNode").onclick=()=>{if($("stations").children.length<32)station("",m.b)};
 function readBody(preview){
  const L=num("length"),nodes=[...$("stations").rows].map(tr=>({u:1-(+tr.cells[0].firstChild.value/L),d:+tr.cells[1].firstChild.value})).sort((a,b)=>a.u-b.u);
  if(nodes.some((t,i)=>t.u>=1||t.u<=0||i&&t.u===nodes[i-1].u))throw Error("Les stations doivent être distinctes et à l’intérieur du corps.");
  const a=num("inlet"),b=num("outlet"),w=num("wall");
  return applyCuts(L,nodes,a,b,w,preview);
 }
 liveFrequencies($("edit"),()=>readBody(true));
 $("edit").onsubmit=e=>{
  e.preventDefault();try{readBody(false)}catch(err){warn(err.message)}
 };
 $("erg").onsubmit=e=>{
  e.preventDefault();if(num("minGap")>=num("reach"))return warn("L’écart maximal doit dépasser le minimum.");
  m.reach=num("reach");m.minGap=num("minGap");
  const locks={...m.fixed,holes:m.fixed?.x.some(Boolean),back:m.holes.map(h=>foot(m,h.x)),x:m.fixed?.x||[]};
  correctDesign(m,true,locks);sync();render();
 };
}
function validHoles(holes,L){
 return holes.every(({x,d},i)=>x>d/2&&x+d/2<L&&(!i||x-holes[i-1].x>(d+holes[i-1].d)/2));
}
const specs={
 whistle:[["length","Centre fenêtre → butée · mm",12,150],["window","Largeur fenêtre · mm",2,30],["cut","Fenêtre → biseau · mm",2,12],["channel","Hauteur canal · mm",.3,3],["windway","Longueur canal · mm",8,65],["lip","Paroi de sortie · mm",1,8]],
 reed:[["length","Longueur du tube d’anche · mm",2,120],["tip","Ø amont du tube · mm",.5,30],["width","Largeur utile · mm",1,35],["gap","Ouverture au repos · mm",.05,4],["area","Surface mobile effective · mm²",1,500],["volume","Cavité interne · mm³",1,3000],["closure","Pression de fermeture · kPa",.5,80],["pressure","Pression de jeu · kPa",.1,70],["fr","Fréquence propre · Hz",200,15000],["Q","Facteur de qualité",.3,30],["cd","Coefficient de débit",.1,1]],
 flute:[["length","Centre du trou → corps · mm",8,180],["port","Ø trou de souffle · mm",1,30],["stop","Centre → bouchon · mm",4,60],["lip","Épaisseur de cheminée · mm",1,12],["cover","Trou couvert par la lèvre · %",0,85]]
};
function heads(){
 const h=m.head;
 panel.innerHTML=`<h2>Source acoustique</h2><label>Montage indépendant du corps<select id="kind"><option value="reed">Anche double</option><option value="flute">Embouchure traversière</option><option value="whistle">Whistle à canal</option></select></label>
 <form id="headForm"></form><div id="state"></div>${btn("storeHead","Mes anches et embouchures")}`;
 $("kind").value=h.kind;
 $("headForm").insertAdjacentHTML("beforebegin",'<label>Charger un réglage de départ<select id="reference"></select></label>');
 options("reference",["Tête montée",...families.map(f=>f[0])]);
 function edit(){
  const kind=$("kind").value,ref=num("reference")-1;
  const seed=ref>=0?source(ref):kind===h.kind?h:source(kind==="reed"?1:0);
  if(kind==="flute"&&seed!==h)seed.port=round(Math.min(11,.65*m.a));
  $("headForm").innerHTML=`<div class="pair">${specs[kind].map(([key,title,min,max])=>field(title,"h_"+key,seed[key],min,max)).join("")}</div>${kind==="whistle"?socketControls(seed):""}<button class="primary">Monter cette tête et simuler</button>`;
  if(kind==="whistle")wireSocket();
 }
 $("kind").onchange=()=>{$("reference").value=$("kind").value==="flute"?1:$("kind").value==="whistle"?7:2;edit();refresh()};
 $("reference").onchange=()=>{
  const id=num("reference");$("kind").value=id?source(id-1).kind:h.kind;edit();refresh();
 };edit();
 function readHead(){
  const kind=$("kind").value,next={...h,kind};
  for(const [key] of specs[kind])next[key]=num("h_"+key);
  if(kind==="whistle"){
   for(const k of ["socketLength","fitGap","socketWall","pull"])next[k]=num("h_"+k);
   const problem=socketWarning({...m,head:next});
   if(problem)throw Error(problem);
  }
  if(next.kind==="reed"&&m.mount&&next.length<insertion(m))throw Error("Le tube est plus court que l’insertion. Réduis d’abord celle-ci dans Perce & trous.");
  if(!compatible(next,m))throw Error("Le trou de souffle doit être plus petit que la perce et rester entre le bouchon et la sortie. Pour un whistle, vérifie la largeur de fenêtre (< 88 % du diamètre).");
  return next;
 }
 const refresh=liveFrequencies($("headForm"),()=>({...m,head:readHead()}));
 $("headForm").onsubmit=e=>{
  e.preventDefault();try{m.head=readHead();delete m.jet;render()}catch(err){warn(err.message)}
 };
 $("storeHead").onclick=()=>$("tab6").click();
 if(reed()){
  const {gap,flow}=airflow(h);
  $("state").innerHTML=`<h3>Point de fonctionnement</h3><p>Ouverture sous pression <b>${fmt(gap,3)} mm</b> · Débit statique <b>${fmt(flow,1)} ml/s</b> · Débit maximal théorique à ${fmt(h.closure/3)} kPa.</p>
  <svg viewBox="0 0 500 145" width="100%"><path d="M24 10V115H476" stroke="#79988a" fill="none"/><polyline fill="none" stroke="#197660" stroke-width="3" points="${Array.from({length:101},(_,i)=>[24+i*4.52,115-250*(1-i/100)*Math.sqrt(i/100)]).join(" ")}"/><circle cx="${24+452*Math.min(1,h.pressure/h.closure)}" cy="${115-250*Math.max(0,1-h.pressure/h.closure)*Math.sqrt(h.pressure/h.closure)}" r="6" fill="#b85b29"/><text x="24" y="136" fill="#345950" font-size="12">0</text><text x="205" y="136" font-size="12">Pression →</text><text x="430" y="136" font-size="12">${h.closure} kPa</text></svg><p class="hint">Débit normalisé en fonction de la pression. Le point indique le réglage appliqué. Le tube conique rejoint le diamètre d’entrée du corps.</p>`;
 }else if(h.kind==="whistle")$("state").innerHTML=`<h3>Tête à canal</h3><p>Section du canal ${fmt(h.window*h.channel)} mm² · Surface de fenêtre ${fmt(windowArea(h))} mm² · Rayon circulaire équivalent ${fmt(endRadius(h))} mm. Le canal débouche sur la fenêtre et le biseau. Manchon intégré au STL dans « 3D & plans → Embouchure ».</p>`;
 else $("state").innerHTML=`<p>Tête cylindrique de Ø intérieur ${fmt(m.a)} mm. Bouchon intégré de 3 mm. La vue 3D et le STL se trouvent dans « 3D & plans ».</p>`;
}
function compatible(h,obj){
 return h.kind==="whistle"?h.window<obj.a*.88&&inRange(h.socketLength??18,8,60)&&inRange(h.socketWall??2,1,6)&&inRange(h.fitGap??.3,0,2)&&inRange(h.pull??0,0,(h.socketLength??(obj.type===7?26:18))-5):h.kind==="reed"||h.port<Math.min(obj.a,2*h.stop,2*h.length);
}
function fingers(){
 panel.innerHTML=`<h2>Table de doigtés</h2><p>Le trou 1 est côté tête. Le pouce écossais est au dos. Clique sur les cercles pour ouvrir ou fermer les trous. Chaque ligne possède sa propre cible et son mode.</p>
 <div class="actions">${btn("open","6 trous · majeur")}${btn("scot","Écossais · 8 trous")}${btn("linear","Progressif")}</div>
 <p class="hint">Les préréglages remplacent la table. Un changement du nombre de trous relance le calcul. La base ouverte à six trous est une simplification pour les instruments bretons.</p>
 <p>Modifie la cible en Hz ou en cents. La correction est conservée en cents par rapport à la gamme choisie, y compris si tu transposes. « Appliquer » garde les cotes si le nombre de trous reste identique.</p>
 <p>Pour ajuster le bois, clique sur « Corriger » dans la ligne voulue. L’aperçu teste une seule cote libre à la fois, jusqu’à 3 mm de déplacement ou 0,60 mm de variation du diamètre, en limitant les effets sur les autres notes.</p>
 <p class="hint">Les boutons ▶ jouent un son pur pendant 1,2 s. La cible suit tes réglages et le résultat correspond à la résonance calculée. Pour entendre le timbre modélisé, ouvre « Simulation sonore » après application.</p>
 <div class="actions">${btn("silence","Arrêter le son")}<span role="status" id="toneStatus"></span></div>
 <form id="chart"><div id="rows"></div><div class="actions">${btn("addRow","+ Note avec les trous actuels")}${btn("addHole","+ Trou au pied")}${btn("removeHole","Retirer le dernier trou")}</div><p id="applyHint"></p><div class="actions chartActions"><button class="primary" id="applyChart">Appliquer les doigtés et les cibles</button><button type="button" id="optimizeChart">Appliquer et recalculer le chanter</button></div>
 <p class="hint" id="constraintsInfo"></p></form><div id="trimResult"></div>
 <p>« Dupliquer » copie la note et ses trous. Choisis ensuite la note cible et clique sur les cercles. Un même doigté au même registre produit une seule résonance dans le modèle.</p><p>● fermé &nbsp; ○ ouvert · Le décalage en cents permet d’ajuster le tempérament de chaque note.</p>`;
 for(const key of ["open","scot","linear"])$(key).onclick=()=>applyStyle(key);
 const lockNames=["L","a","b",...m.holes.flatMap((_,i)=>["x"+i,"d"+i])];
 const lockLabels={L:"longueur",a:"entrée",b:"sortie"};
 const fixed=lockNames.filter(k=>!$("fixed"+k).disabled).map(k=>(lockLabels[k]||(k[0]==="x"?"position":"Ø")+" du trou "+(+k.slice(1)+1))+" "+fmt(num("fixed"+k))+" mm");
 $("constraintsInfo").textContent="Recalcul avec les cibles de cette table et les réglages de conception. "+($("boreMode").value==="manual"?"Perce manuelle conservée. ":"Recherche de perces "+($("boreShape").value==="straight"?"droites. ":"coniques. "))+(fixed.length?"Cotes figées · "+fixed.join(" · "):"Aucune cote supplémentaire figée.");
 $("silence").onclick=()=>{stopAudio();$("toneStatus").textContent=""};
 let rows=structuredClone(m.rows);
 function show(){
  $("trimResult").innerHTML="";
  stopAudio();$("toneStatus").textContent="";
  const change=rows[0].mask.length!==m.holes.length;
  $("applyChart").textContent=change?"Appliquer et réajuster la géométrie":"Appliquer les doigtés et les cibles";
  $("applyHint").textContent=change?"Le nombre de trous passe de "+m.holes.length+" à "+rows[0].mask.length+". Le premier bouton réajuste la géométrie avec les diamètres actuels ou imposés. Le second utilise aussi la recherche de perces si elle est activée.":"Le premier bouton conserve la géométrie des "+m.holes.length+" trous. Le second optimise les cotes libres.";
  $("rows").innerHTML=table(["Note","Cible Hz","Cents","Mode","Trous","Résultat théorique",""],rows.map((r,i)=>[
  `<select id="note${i}">${Array.from({length:37},(_,j)=>`<option value="${j-12}" ${j-12===r.s?"selected":""}>${note(m.base+j-12)}</option>`).join("")}</select>`,
  input("targetHz"+i,+goal(m,r).toFixed(3),1,30000,.001)+"<br>"+btn("toneGoal"+i,"▶ Cible"),input("offset"+i,r.offset,-1200,1200),input("mode"+i,r.mode,1,4,1),
  r.mask.map((v,j)=>`<button type="button" class="key" aria-label="Ligne ${i+1} trou ${j+1}" aria-pressed="${v}" data-i="${i}" data-j="${j}">${dot(v,j+1)}</button>`).join(""),`<span id="predicted${i}"></span><br>`+btn("toneResult"+i,"▶ Résultat"),btn("trim"+i,"Corriger")+btn("copyRow"+i,"Dupliquer")+btn("del"+i,"×")]));
  rows.forEach((r,i)=>{
   const hz=$("targetHz"+i),offset=$("offset"+i),target=$("note"+i),mode=$("mode"+i);
   function refresh(source){
    $("trimResult").innerHTML="";
    r.s=+target.value;r.mode=+mode.value;
    if(source===hz&&hz.valueAsNumber>0)offset.value=round(cents(+hz.value,goal(m,{...r,offset:0})));
    r.offset=+offset.value;
    if(source&&source!==hz&&source!==mode)hz.value=+goal(m,r).toFixed(3);
    predict(i);
   }
   for(const el of [target,offset,hz,mode])el.oninput=()=>refresh(el);
   $("trim"+i).onclick=()=>{
    if(!$("chart").reportValidity())return;
    if(r.mask.length!==m.holes.length)return warn("Applique d’abord le changement du nombre de trous.");
    read();previewTrim({...m,rows,style:"custom"},i);
   };
   refresh();
  });
  rows.forEach((r,i)=>$("copyRow"+i).onclick=()=>{
   if(rows.length>=32)return warn("La table contient déjà 32 notes.");
   read();rows.splice(i+1,0,structuredClone(r));show();$("note"+(i+1)).focus();
  });
  rows.forEach((r,i)=>$("del"+i).onclick=()=>{if(rows.length>1){read();rows.splice(i,1);show()}});
  panel.querySelectorAll(".key").forEach(el=>el.onclick=()=>{
   const {i,j}=el.dataset,v=rows[i].mask[j]=!rows[i].mask[j];
   el.innerHTML=dot(v,+j+1);el.setAttribute("aria-pressed",v);$("trimResult").innerHTML="";predict(+i);
  });
 }
 function predict(i){
  const r=rows[i],out=$("predicted"+i);
  const goalButton=$("toneGoal"+i),resultButton=$("toneResult"+i);
  const target=$("targetHz"+i).valueAsNumber;
  goalButton.disabled=!$("targetHz"+i).validity.valid||target>20000;
  goalButton.onclick=()=>auditionFrequency(target,"Cible · ligne "+(i+1));
  resultButton.disabled=true;
  if(r.mask.length!==m.holes.length){out.textContent="Perçage à appliquer";return}
  if(out.closest("tr").querySelector(":invalid")){out.textContent="Vérifie la saisie";return}
  const f=modesFor(m,r.mask)(r.mode).f;
  resultButton.disabled=!(f>0&&f<=20000);
  resultButton.onclick=()=>auditionFrequency(f,"Résultat · ligne "+(i+1));
  out.innerHTML=fmt(f,3)+" Hz · "+actualNote(m,f)+"<br>"+signed(cents(f,goal(m,r)))+" ¢ / cible";
 }
 function read(){rows.forEach((r,i)=>Object.assign(r,{s:num("note"+i),offset:num("offset"+i),mode:num("mode"+i)}))}
 $("addRow").onclick=()=>{if(rows.length<32){read();rows.push({...structuredClone(rows.at(-1)),s:Math.min(24,rows.at(-1).s+1)});show();$("note"+(rows.length-1)).focus()}else warn("La table contient déjà 32 notes.")};
 $("addHole").onclick=()=>{if(rows[0].mask.length<14){read();rows.forEach(r=>r.mask.push(false));show()}};
 $("removeHole").onclick=()=>{if(rows[0].mask.length>1){read();rows.forEach(r=>r.mask.pop());show()}};
 function applyChart(optimize){
  if(!$("chart").reportValidity())return;
  read();stopAudio();
  const draft=structuredClone({...m,rows,style:"custom"});
  if(!optimize&&m.holes.length===rows[0].mask.length){
   m=draft;render();return;
  }
  for(const el of $("settings").querySelectorAll("#fixedPanel input,#dims input,#constraints input")){
   if(!el.disabled&&!el.validity.valid)return warn("Vérifie les cotes saisies dans « Calculer un chanter » avant de relancer le calcul.");
  }
  for(const key of ["a","b","w","d"])if(!$(key).disabled)draft[key]=num(key);
  return optimizeDraft(draft,true,optimize);
 }
 $("chart").onsubmit=e=>{e.preventDefault();applyChart(false)};
 $("optimizeChart").onclick=()=>applyChart(true);
 show();
}
function dimensions(){
 return table(["Station","Du pied · mm","Ø perce","Ø extérieur","Ø trou","Angle °"],
 [...profile(m).map((t,i)=>({x:t.x,name:!i?"Épaulement":i===m.nodes.length+1?"Pied":"Station "+i})),...m.holes.map((t,i)=>({...t,name:(Math.abs(t.angle)===180?"Dos ":"Trou ")+(i+1)})),...vents(m).map(t=>({...t,name:"Évent "+(t.vent+1)}))].sort((a,b)=>b.x-a.x).map(t=>[t.name,fmt(foot(m,t.x)),fmt(bore(m,t.x)),fmt(bore(m,t.x)+m.w*2),t.d?fmt(t.d):"—",t.d?t.angle:"—"]));
}
function plans(){
 const cap=m.type===8&&reed()&&m.mount?practiceCap(m):null;
 panel.innerHTML=`<h2>Aperçu en volume</h2><div class="actions">${btn("body","Corps")}${cap?btn("mouth","Porte-anche du practice"):reed()?"":btn("mouth","Embouchure")}</div>
 <canvas id="model" width="1200" height="420"></canvas><p class="hint">Glisser pour tourner · Molette pour zoomer · Maj + glisser pour déplacer · Double-clic pour réinitialiser.</p>
 <p id="partInfo"></p><div class="actions">${btn("stl","STL embouchure")}${btn("cad","Macro FreeCAD · corps")}${btn("print","Plan PDF / imprimer")}</div>
 <div id="jointCut"></div><h3>Plan de tournage du corps</h3>${drawing("cad")}${mountSummary(m)}${dimensions()}
 <p>Dans FreeCAD, ouvre puis exécute la macro pour générer le solide, à enregistrer en FCStd ou à exporter en STEP. L’impression utilise le dialogue du navigateur avec la destination « Enregistrer au format PDF ».</p>`;
 function view(head){
  $("stl").hidden=!head;
  $("partInfo").textContent=head&&m.head.kind==="whistle"?`Bec aminci à bord arrondi · largeur ${fmt(beakSize(m.head).width)} mm et épaisseur ${fmt(beakSize(m.head).thickness)} mm juste derrière le bord. Canal rectangulaire et biseau de 0,32 mm. Transition vers une sortie circulaire. Manchon intégré · Ø intérieur ${fmt(whistleSocket(m).inside)} mm · longueur ${fmt(whistleSocket(m).length)} mm.`:head?"Tête traversière en mm, avec bouchon et trou circulaire. Raccord bout à bout, sans emboîtement ni jeu de montage. Prévoir un manchon externe et vérifier le prototype.":"Corps seul, en proportions réelles. Les trous sont percés radialement.";
  $("stl").disabled=false;
  $("jointCut").innerHTML="";
  if(head&&m.head.kind==="whistle"){
   const issue=socketWarning(m);
   $("jointCut").innerHTML=socketDrawing(m)+btn("editSocket","Régler le manchon et l’accord");
   $("editSocket").onclick=()=>navigate(2);
   if(issue){$("stl").disabled=true;$("partInfo").textContent=issue}
  }
  if(cap&&head){
   $("stl").textContent="STL porte-anche";
   $("partInfo").textContent=`Longueur ${fmt(cap.length)} mm · Conduit Ø 5 mm · Chambre Ø ${fmt(cap.chamber)} mm · Alésage du tenon Ø ${fmt(cap.socket)} mm. Jeu diamétral de 0,35 mm à adapter à la ligature. La simulation suppose une pression constante en amont de l’anche.`;
  }
  viewer($("model"),m,head);
 }
 $("body").onclick=()=>view(false);
 if(!reed()||cap)$("mouth").onclick=()=>view(true);
 $("stl").onclick=()=>saveFile("Embouchure.stl",stl(mesh(m,true)),"model/stl");
 $("cad").onclick=()=>saveFile("Chanter.FCMacro",macro(m));
 $("print").onclick=()=>window.print();view(false);
}
window.addEventListener("beforeprint",()=>{
 $("sheet")?.remove();const s=document.createElement("section");s.id="sheet";
 const pts=profile(m).reverse().map(t=>({...t,x:foot(m,t.x)}));
 const slopes=pts.slice(1).map((p,i)=>[fmt(pts[i].x)+" – "+fmt(p.x),fmt(p.x-pts[i].x),fmt(Math.atan2(p.d-pts[i].d,2*(p.x-pts[i].x))*180/Math.PI,3)+"°"]);
 s.innerHTML=drawing("print")+mountSummary(m)+dimensions()+"<h3>Réglage du tour</h3>"+table(["Du pied · mm","Longueur · mm","Demi-angle signé"],slopes)+`<p>Corps seul · Paroi ${fmt(m.w)} mm · Trous radiaux, 0° en façade. Cotes et demi-angles du pied vers la tête. Plan expérimental.</p>`;
 panel.after(s);
});
window.addEventListener("afterprint",()=>$("sheet")?.remove());
$("save").onclick=()=>{
 const tmp=document.createElement("div");tmp.innerHTML=dimensions();
 const lines=[...(m.scale===5?[["Accord",tuneNames[m.tuning||"equal"]],["Low A Hz","Ténor Hz","Basse Hz"],[1,2,4].map(d=>fmt(lowA(m)/d))]:[]),...(m.mount?[["Tenon L","Tenon Ø","Cône L","Cône Ø","Insertion mm"],[m.mount.length,m.mount.diameter,m.mount.depth,m.mount.mouth,insertion(m)].map(v=>fmt(v))]:[]),[families[m.type][0],note(m.base),m.temp+" °C",m.pitch+" Hz"],...[...tmp.querySelectorAll("tr")].map(tr=>[...tr.cells].map(c=>c.textContent)),[],["Note","Ouvert=1","Mode","Cible Hz","Calcul Hz","Delta Hz","Cents","Delta %"],...evaluate(m).map(r=>[note(m.base+r.s),r.mask.map(Number).join(" "),r.mode,fmt(r.t),fmt(r.f),fmt(r.f-r.t,3),fmt(r.e),fmt(100*(r.f/r.t-1),3)])];
 saveFile("Chanter.csv","\ufeff"+lines.map(row=>row.join(";")).join("\r\n"),"text/csv");
};
const storageKey="atelier-chanter-v2";
const inRange=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
function valid(obj){
 if(obj.tuning!==undefined&&!["equal","harmonic","macneill"].includes(obj.tuning)||obj.lowA!==undefined&&!inRange(obj.lowA,50,2500))return false;
 const integer=(n,a,b)=>Number.isInteger(n)&&inRange(n,a,b);
 if(obj?.fixed&&(!["L","a","b"].every(k=>typeof obj.fixed[k]==="boolean")||
  !["x","d"].every(k=>Array.isArray(obj.fixed[k])&&obj.fixed[k].length===obj.holes?.length&&obj.fixed[k].every(v=>typeof v==="boolean"))))return false;
 if(!obj||!integer(obj.type,0,families.length-1)||!integer(obj.scale,0,scales.length-1)||!integer(obj.base,48,84)||!Object.hasOwn(styles,obj.style)||typeof obj.style!=="string")return false;
 if(obj.survey&&(obj.survey.version!==1||!obj.survey.fields||!Array.isArray(obj.survey.missing)||!obj.survey.missing.every(s=>typeof s==="string")||!Object.values(obj.survey.fields).every(v=>typeof v==="string"||typeof v==="boolean")))return false;
 if(fields.some(([key,,a,b])=>!inRange(obj[key],a,b))||!inRange(obj.L,10,2500)||!inRange(obj.minGap,1,80)||!inRange(obj.reach,2,120))return false;
 if(obj.micAngle!==undefined&&!inRange(obj.micAngle,0,180))return false;
 if(!validWindFit(obj.head?.flowFit))return false;
 if(obj.jet&&(jetOptions.some(([k,,,min,max])=>obj.jet[k]!==undefined&&!inRange(obj.jet[k],min,max))||obj.jet.rise!==undefined&&!inRange(obj.jet.rise,0,120)))return false;
 if(obj.jet&&(!inRange(obj.jet.jet,5,85)||!inRange(obj.jet.distance,2,22)||!inRange(obj.jet.thickness,.3,4)||!inRange(obj.jet.offset,-3,3)))return false;
 if(obj.lab&&(!validPoints(obj.lab.points,32)||obj.lab.id===signature(obj)&&!validPoints(obj.lab.points,obj.rows.length)))return false;
 const h=obj.head;
 if(!h||!["reed","flute","whistle"].includes(h.kind)||!compatible(h,obj)||specs[h.kind].some(([key,,a,b])=>!inRange(h[key],a,b)))return false;
 if(!Array.isArray(obj.nodes)||obj.nodes.length>32||!obj.nodes.every((p,i)=>inRange(p.u,1e-6,.999999)&&inRange(p.d,1,90)&&(!i||p.u>obj.nodes[i-1].u)))return false;
 if(!Array.isArray(obj.holes)||!integer(obj.holes.length,1,14)||!obj.holes.every(t=>inRange(t.d,.3,25)&&inRange(t.x,0,obj.L)&&inRange(t.angle,-180,180))||!validHoles(obj.holes,obj.L))return false;
 if(!validVents(obj)||!validMount(obj.mount,obj))return false;
 return Array.isArray(obj.rows)&&integer(obj.rows.length,1,32)&&obj.rows.every(r=>integer(r.s,-12,24)&&integer(r.mode,1,4)&&inRange(r.offset,-1200,1200)&&Array.isArray(r.mask)&&r.mask.length===obj.holes.length&&r.mask.every(v=>typeof v==="boolean"));
}
function library(){
 let list=[];
 try{list=JSON.parse(localStorage.getItem(storageKey)||"[]").filter(e=>valid(e.data))}catch{}
 panel.innerHTML=`<h2>Mes modèles</h2><p>Enregistre une copie complète. Tu pourras reprendre séparément la tête ou les doigtés sur un autre corps. Les notes sont transposées depuis la note grave.</p>
 <label>Nom du modèle<input id="name" maxlength="80"></label><div class="actions">${btn("remember","Enregistrer une copie")}${btn("json","Exporter le projet JSON")}</div>
 <label>Ouvrir un projet JSON<input type="file" id="import" accept=".json"></label>
 <p class="hint">Les copies locales dépendent de ce navigateur et du chemin du fichier. Conserve une sauvegarde JSON pour changer de poste ou de navigateur. Applique tes réglages avant la sauvegarde.</p><div id="list"></div>`;
 $("name").value=m.survey?.fields.name||families[m.type][0]+" · "+note(m.base);
 const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify(list));library()}catch{warn("Stockage local indisponible. Exporte le projet JSON.")}};
 $("remember").onclick=()=>{
  if(!valid(m))return warn("Vérifie les paramètres du projet.");
  list.unshift({name:$("name").value.trim()||"Modèle",data:structuredClone(m)});persist();
 };
 $("json").onclick=()=>saveFile("Chanter.json",JSON.stringify(m,null,2),"application/json");
 $("import").onchange=async e=>{
  try{
   const file=e.target.files[0];if(file.size>500000)throw Error();
   const data=JSON.parse(await file.text());if(!valid(data))throw Error();
   comparison=[];m=data;sync();$("tab0").click();
  }catch{warn("Projet invalide ou incompatible. Le fichier doit provenir de cette version.")}
 };
 list.forEach(({name,data},i)=>{
  const div=document.createElement("div");div.className="saved";
  div.innerHTML=`<b></b><p>${data.holes.length} trous · ${data.head.kind==="reed"?"Anche double":"Embouchure"} · ${data.rows.length} notes</p>
  <div class="actions">${btn("load"+i,"Ouvrir")}${btn("head"+i,"Monter la tête")}${btn("use"+i,"Reprendre les doigtés")}${btn("remove"+i,"Retirer")}</div>`;
  div.firstChild.textContent=name;$("list").append(div);
  $("load"+i).onclick=()=>{comparison=[];m=structuredClone(data);sync();$("tab0").click()};
  $("head"+i).onclick=()=>{
   if(!compatible(data.head,m))return warn("Trou de souffle incompatible avec cette entrée de perce.");
   if(data.head.kind==="reed"&&m.mount&&data.head.length<insertion(m))return warn("Réduis d’abord l’insertion dans Perce & trous.");
   m.head=structuredClone(data.head);$("tab2").click();
  };
  $("use"+i).onclick=()=>{
   m.rows=structuredClone(data.rows);m.style="custom";
   if(m.holes.length!==data.holes.length){delete m.fixed;solve(m)}
   m.holes.forEach((t,j)=>t.angle=data.holes[j].angle);
   sync();$("tab3").click();
  };
  $("remove"+i).onclick=()=>{if(confirm("Retirer cette copie de la bibliothèque ?")){list.splice(i,1);persist()}};
 });
}
function method(){
 $("physicsBody").innerHTML=`<h2>Ce que prédit le modèle</h2>
 <p>Les résonances sont les zéros de la composante réactive du bilan de débit, recherchés par balayage et dichotomie. À ${m.temp} °C, la vitesse utilisée est de ${fmt(speed(m)/1000)} m/s. La perce est une succession de cônes et de cylindres. La propagation de r × pression est analytique sur chaque segment avec un nombre d’onde complexe. Les trous sont des branches latérales ouvertes ou fermées et la correction de sortie vaut 0,61 rayon.</p>
 <h3>Anche double</h3><p>Les deux lamelles sont regroupées en un oscillateur équivalent. Sous une différence de pression positive, l’ouverture et le débit à l’équilibre dépendent de la pression de fermeture. La masse volumique de l’air est fixée à 1,204 kg/m³.</p>
 ${displayMath(String.raw`h_\mathrm{eq}=h_0\max\!\left(0,1-\frac{\Delta p}{P_\mathrm{fer}}\right),\qquad U_\mathrm{eq}=C_D W h_\mathrm{eq}\sqrt{\frac{2\Delta p}{\rho}}`)}
 <p>Le calcul linéarise le débit autour de la pression choisie. Il tient compte du déplacement de volume des lames, de leur déphasage, de la cavité et du tube conique d’anche. Seule la partie réactive sert à localiser les modes. Il ne prédit ni le seuil de démarrage, ni l’amplitude, ni les battements des lames ou la récupération de pression dans le tube.</p>
 <h3>Flûte</h3><p>La tête inclut le volume derrière le trou jusqu’au bouchon, la longueur jusqu’au corps et une cheminée ouverte avec correction de longueur. La lèvre réduit sa section efficace. La synthèse temporelle fait voyager les perturbations du jet vers le biseau à une fraction réglable de la vitesse de soufflage (40 % par défaut). Elle modélise le partage non linéaire du jet, la pression dipolaire et les pertes au biseau. Le modèle de jet est adapté de celui des flûtes à conduit et reste approximatif pour une flûte traversière.</p>
 <h3>Accord et calibration</h3><p>La gamme écossaise peut utiliser des rapports rationnels au Low A. Pour les autres gammes, les cibles suivent le tempérament égal. Les corrections individuelles en cents restent additives. Le solveur minimise localement la somme des écarts au carré. Les profils proposés sont hypothétiques. La table écossaise s’entend depuis le Sol grave, avec le pouce en premier. La base six trous réutilise le doigté fermé au deuxième mode pour l’octave.</p>
 <p>En mode chromatique tempéré, l’accordeur compare le son au La4 de référence. Si la note affichée se trouve à n demi-tons de ce La et que l’aiguille indique un écart signé de δ cents, la fréquence mesurée est donnée par</p>
 ${displayMath(String.raw`f_{\mathrm{mes}}=f_{\mathrm{La4}}\,2^{\frac{n}{12}+\frac{\delta}{1200}}\quad\text{avec}\quad 100\,\mathrm{cents}=1\,\text{demi-ton}`)}
 <p>Un son à 440 Hz apparaît à environ −7,85 cents pour un La4 réglé à 442 Hz. Le son reste le même quand on change la référence. Vérifie le mode de transposition avant d’utiliser la note affichée.</p>
 <p>La propagation intègre les couches limites visqueuses et thermiques au premier ordre, au rayon moyen logarithmique de chaque tronçon. Une matrice de rayonnement relie les trous ouverts et la sortie par des monopôles en espace libre. Les ondes transversales, la diffraction sur le corps et les doigts restent négligées. Les très fortes ruptures de pente et les modes élevés demandent une vérification expérimentale. Le balayage peut manquer des modes voisins. Un tiret indique un mode introuvable. Mesure la perce, le débit et les hauteurs d’un prototype avant toute fabrication définitive.</p>
 <h3>Simulation temporelle</h3><p>Le moteur extrait jusqu’à huit modes passifs sous 10 kHz avec leur amortissement. À 192 kHz, il intègre le mouvement des lamelles avec butée, le débit de Bernoulli implicite et le volume déplacé ou le jet retardé de la flûte. La sortie à 48 kHz combine les modes en sommant les contributions complexes des ouvertures au microphone virtuel. Voir « Jet et rayonnement ». La boucle d’écoute reprend une partie stabilisée de la simulation. Les fréquences de calibration restent celles du modèle linéarisé.</p>
 ${equations()}<h3>Références</h3><p><a href="https://www.lmm.jussieu.fr/~lagree/TEXTES/FLUTE/Forum_Acusticum_Auvray11.pdf">Auvray et al. · Jet et biseau</a></p><p><a href="https://arxiv.org/abs/physics/0607011">Almeida et al. · Anches doubles</a> · <a href="https://caml.music.mcgill.ca/lib/exe/fetch.php?media=publications%3Alefebvre_tmmi_2014.pdf">Lefebvre et al. · Matrices de transfert</a> · <a href="https://www.peeb-bagpipes.com/wp-content/uploads/2021/08/peeb_EN_Fingering_Chart_Half_Closed_Highland_Pipes_Display_Mode-1.pdf">PEEB · Écossais</a> · <a href="https://www.tradschool.com/en/about-irish-music/irish-whistle-fingering-chart/">Tradschool · Six trous</a> · <a href="https://biniou-bombarde.stalikez.info/BME_FR.pdf">Bombarde, mode d’emploi</a></p>`;
}
m=instrument(3);sync("auto");render();
