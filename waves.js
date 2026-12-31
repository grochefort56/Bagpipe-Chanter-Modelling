"use strict";
let waveFrame=0;
const tuneNames={harmonic:"Harmonique",macneill:"MacNeill",equal:"Tempérament égal"};
function dronePanel(rows){
 const a=lowA(m);
 panel.insertAdjacentHTML("afterbegin",`<form id="droneForm">
 <div class="row"><h2>Accord aux bourdons</h2><span class="tag">Low A · ${fmt(a)} Hz</span></div>
 <div class="pair"><label>Accord écossais<select id="tuning">${Object.entries(tuneNames).map(([k,name])=>`<option value="${k}">${name}</option>`).join("")}</select></label>
 ${field("Low A de référence · Hz","referenceA",round(a),50,2500)}</div>
 <div class="droneStats"><span>Deux ténors <b>${fmt(a/2)} Hz</b></span><span>Basse <b>${fmt(a/4)} Hz</b></span></div>
 <div class="actions"><button id="compare">Comparer à cotes fixes</button><button id="retune">Réaccorder le corps</button></div>
 <p class="hint">Les bourdons sont accordés à l’octave et à la double octave sous le Low A. Le réglage manuel du Low A est réinitialisé si tu changes la note grave ou le diapason. Les corrections individuelles des doigtés s’ajoutent aux rapports.</p>
 <details><summary>Rapports et battements avec le bourdon basse</summary>
 ${table(["Note","Rapport","Écart tempéré","Partiels","Battement"],rows.map((r,i)=>{
  const ratio=ratioFor(m,r),name=written(m,i)||note(m.base+r.s);
  const equal=a*2**((r.s-2)/12);
  if(!ratio)return [name,"Tempéré",fmt(cents(r.t,equal),1)+" ¢","—","—"];
  const [p,q]=ratio;
  const gcd=(x,y)=>y?gcd(y,x%y):x,g=gcd(4*p,q),b=4*p/g,n=q/g;
  return [name,p+"/"+q,fmt(cents(r.t,equal),1)+" ¢",n+" × C ≈ "+b+" × B",fmt(Math.abs(n*r.f-b*a/4))+" Hz"];
 }))}
 <p class="hint">C désigne le chanter et B le bourdon basse. Le battement compare leurs premiers partiels théoriquement communs avec la fréquence calculée du doigté. Leur audibilité dépend de leur niveau. <a href="https://publish.uwo.ca/~emacphe3/pipes/acoustics/hearscales.html">Comparaison des accords par Ewan Macpherson</a>.</p></details></form>`);
 $("tuning").value=m.tuning||"equal";
 $("droneForm").onsubmit=e=>{
  e.preventDefault();
  m.tuning=$("tuning").value;
  if(num("referenceA")!==round(a))m.lowA=num("referenceA");
  if(e.submitter?.id==="retune")solve(m);
  render();
 };
}
function waveView(rows){
 panel.innerHTML=`<h2>Ondes stationnaires</h2>
 <div class="pair"><label>Doigté<select id="waveNote"></select></label>
 <label>Résonance<select id="waveMode">${[1,2,3,4].map(i=>`<option value="${i}">Mode ${i}</option>`).join("")}</select></label></div>
 <div id="waveKeys" class="actions"></div>
 <div class="row"><b id="waveHz"></b><select aria-label="Grandeur acoustique" id="waveType">
 <option value="p">Pression</option><option value="velocity">Vitesse axiale</option><option value="flow">Débit volumique</option></select></div>
 <div id="fieldPlot"></div>
 <div id="waveTools">
 <div class="row"><button id="animate">Animer</button><label class="phase">Phase <input id="phase" type="range" min="0" max="360" value="0"></label><output id="phaseOut"></output></div>
 <label>Distance depuis le pied · mm<input type="range" id="probe" min="0" max="${m.L}" step=".01" value="${round(m.L/2)}"></label>
 <div class="droneStats" id="probeRead"></div></div>
 <p class="hint">Les pointillés délimitent l’enveloppe ±|F|. Le trait plein représente la partie réelle à la phase choisie. Bleu et orange indiquent des signes opposés. La coupe montre le corps entre l’épaulement et le pied. Les évents verts sont toujours ouverts.</p>
 <details><summary>Interpréter le champ acoustique</summary>
 <p>Pour chaque tronçon, le moteur résout les pressions aux deux extrémités puis retrouve le débit en aval par q₂ = (p₁ − A p₂)/B. La matrice de transfert partielle reconstruit p et q en chaque point avec les mêmes pertes que le tronçon entier. La vitesse axiale est proportionnelle à q/S. La pression reste continue aux trous, alors que le débit axial change en fonction du débit latéral.</p>
 <p>La courbe est normalisée par le maximum du module de la grandeur choisie. Les phases partagent la même référence de débit à la source. La couleur décrit le champ à l’intérieur de la perce, sans déformation de la paroi. Avec les pertes et le rayonnement, un minimum peut rester non nul. L’animation est ralentie à une période toutes les quatre secondes.</p></details>`;
 options("waveNote",rows.map((r,i)=>[written(m,i),note(m.base+r.s),"n° "+(i+1)].filter(Boolean).join(" · ")));
 let mask=[],running=false,phase=0,prev=0;
 const W=900,left=52,right=848,X=x=>left+(right-left)*x/m.L;
 function select(){
  const row=rows[num("waveNote")];mask=row.mask.slice();$("waveMode").value=row.mode;plot();
 }
 function plot(){
  cancelAnimationFrame(waveFrame);running=false;$("animate").textContent="Animer";
  $("waveKeys").innerHTML=mask.map((v,i)=>`<button id="waveKey${i}" aria-pressed="${v}">${dot(v,i+1)} ${i+1}</button>`).join("")+btn("resetMask","Rétablir le doigté");
  mask.forEach((v,i)=>$("waveKey"+i).onclick=()=>{mask[i]=!v;plot()});
  $("resetMask").onclick=select;
  const mode=modesFor(m,mask)(num("waveMode")),f=mode.f;
  $("waveTools").hidden=!Number.isFinite(f);
  $("fieldPlot").innerHTML="";
  if(!Number.isFinite(f)){$("waveHz").textContent="Mode introuvable pour ce doigté";return}
  const edited=mask.some((v,i)=>v!==rows[num("waveNote")].mask[i]);
  $("waveHz").textContent=(edited?"Libre · ":"")+fmt(f)+" Hz · "+actualNote(m,f)+" · Q ≈ "+fmt(mode.Q,1);
  const samples=standingField(m,mask,f),key=$("waveType").value;
  const peak=Math.max(...samples.map(t=>absC(t[key]))),rad=Math.max(...samples.map(t=>t.r));
  const points=samples.map(t=>({x:X(t.x),y:46*t.r/rad,z:scaleC(t[key],1/peak),distance:m.L-t.x}));
  const env=sign=>points.map(t=>t.x.toFixed(2)+","+(233+sign*84*absC(t.z)).toFixed(2)).join(" ");
  const outline=[...points.map(t=>[t.x,76-t.y]),...points.slice().reverse().map(t=>[t.x,76+t.y])].join(" ");
  const ticks=Array.from({length:6},(_,i)=>X(m.L*i/5));
  $("fieldPlot").innerHTML=`<svg viewBox="0 0 900 372" width="100%" role="img" aria-label="Champ acoustique normalisé dans la perce, pied à droite">
  <defs><clipPath id="boreClip"><polygon points="${outline}"/></clipPath></defs>
  <g font-size="15" fill="#42675c" text-anchor="middle">
  <text x="52" y="19">Tête</text><text x="848" y="19">Pied</text>
  <g clip-path="url(#boreClip)">${Array.from({length:240},(_,i)=>`<rect class="band" x="${left+i*(right-left)/240}" y="25" width="4" height="102"/>`).join("")}</g>
  <polygon points="${outline}" fill="none" stroke="#674832" stroke-width="2.4"/>
  ${ticks.map((x,i)=>`<path d="M${x} 143V327" stroke="#d7e3de"/><text x="${x}" y="351">${fmt(m.L*(5-i)/5,1)}</text>`).join("")}
  ${m.holes.map((t,i)=>`<path d="M${X(t.x)} 36V318" stroke="#a4bcb2" stroke-dasharray="2 5"/><circle cx="${X(t.x)}" cy="33" r="6" stroke="#175949" stroke-width="2" fill="${mask[i]?"white":"#175949"}"/><text y="19" x="${X(t.x)}">${i+1}</text>`).join("")}
  ${vents(m).map(t=>`<circle cx="${X(t.x)}" cy="${76-Math.sin(t.angle*Math.PI/180)*42}" r="5" fill="#179466" stroke="white"/>`).join("")}
  <text x="23" y="154">+1</text><text x="23" y="238">0</text><text x="23" y="322">−1</text>
  <path d="M52 233H848" stroke="#8fa9a2"/>
  <g stroke="#6b9485" fill="none" stroke-dasharray="6 4"><polyline points="${env(1)}"/><polyline points="${env(-1)}"/></g>
  <polyline id="trace" fill="none" stroke="#116556" stroke-width="3"/>
  <line id="probeLine" y1="46" y2="327" stroke="#b65c24" stroke-width="1.8"/>
  </g></svg>`;
  const nearest=distance=>{
   let lo=0,hi=points.length-1;
   while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].distance>distance)lo=mid;else hi=mid}
   return Math.abs(points[lo].distance-distance)<Math.abs(points[hi].distance-distance)?points[lo]:points[hi];
  };
  const bands=[...$("fieldPlot").querySelectorAll(".band")].map((el,i)=>[el,nearest(m.L*(1-(i+.5)/240))]);
  function paint(){
   const a=phase*Math.PI/180,c=Math.cos(a),s=Math.sin(a),value=t=>t.z[0]*c-t.z[1]*s;
   $("trace").setAttribute("points",points.map(t=>t.x.toFixed(2)+","+(233-84*value(t)).toFixed(2)).join(" "));
   for(const [el,t] of bands){
    const v=value(t);el.setAttribute("fill",v<0?"#cc682d":"#17699c");el.setAttribute("opacity",.08+.91*Math.abs(v));
   }
   $("phaseOut").textContent=Math.round(phase)+"°";$("phase").value=phase;
   const t=nearest(num("probe"));
   for(const prop of ["x1","x2"])$("probeLine").setAttribute(prop,t.x);
   $("probeRead").textContent="Échantillon à "+fmt(t.distance)+" mm du pied   ·   Amplitude "+fmt(absC(t.z)*100,1)+" %   ·   Instantané "+fmt(value(t)*100,1)+" %   ·   Phase locale "+fmt(Math.atan2(t.z[1],t.z[0])*180/Math.PI,1)+"°";
  }
  function tick(time){
   if(!running)return;
   if(time-prev>32){phase=(phase+(time-prev)*.09)%360;prev=time;paint()}
   waveFrame=requestAnimationFrame(tick);
  }
  $("animate").onclick=()=>{
   running=!running;$("animate").textContent=running?"Pause":"Animer";
   cancelAnimationFrame(waveFrame);prev=performance.now();if(running)waveFrame=requestAnimationFrame(tick);
  };
  $("phase").oninput=()=>{if(running)$("animate").click();phase=num("phase");paint()};
  $("probe").oninput=paint;
  $("fieldPlot").onclick=e=>{
   const rect=$("fieldPlot").querySelector("svg").getBoundingClientRect();
   $("probe").value=m.L*(right-W*(e.clientX-rect.left)/rect.width)/(right-left);paint();
  };
  paint();
 }
 $("waveNote").onchange=select;$("waveMode").onchange=plot;$("waveType").onchange=plot;select();
}
