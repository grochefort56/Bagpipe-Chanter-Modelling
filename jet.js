"use strict";
const windKey=h=>[h.windway,h.channel,h.window].join("/");
const windPressure=(law,u)=>law.a*u+law.b*u*u;
const windSpeed=(law,p)=>p>0?2*p/(law.a+Math.sqrt(law.a**2+4*law.b*p)):0;
const windArea=h=>h.window*h.channel;
function validWindFit(f){
 return f===undefined||!!f&&typeof f.key==="string"&&inRange(f.a,0,10000)&&inRange(f.b,.602,10000)&&
  Array.isArray(f.samples)&&f.samples.length>=3&&f.samples.length<=24&&f.samples.every(t=>inRange(t.p,.01,20000)&&inRange(t.q,.01,500));
}
function fitWind(h,samples){
 if(samples.length<3)throw Error("Saisis au moins trois couples de pression et de débit.");
 const series=samples.map(({p,q})=>({p,u:q/(.06*windArea(h))}));
 const sum=fn=>series.reduce((s,t)=>s+fn(t),0);
 const xx=sum(t=>t.u**2),xy=sum(t=>t.u**3),yy=sum(t=>t.u**4);
 const xp=sum(t=>t.u*t.p),yp=sum(t=>t.u**2*t.p),det=xx*yy-xy**2;
 if(!(det>.0001*xx*yy))throw Error("Les débits sont trop proches. Répartis les mesures du grave à l’aigu.");
 const trials=[{a:(xp*yy-yp*xy)/det,b:(yp*xx-xp*xy)/det},
  {a:0,b:Math.max(.602,yp/yy)},{a:Math.max(0,(xp-.602*xy)/xx),b:.602}];
 const cost=law=>sum(t=>(t.p-windPressure(law,t.u))**2);
 const best=trials.filter(l=>l.a>=0&&l.b>=.602).sort((a,b)=>cost(a)-cost(b))[0];
 const fit={...best,key:windKey(h),samples};
 if(!validWindFit(fit))throw Error("Ajustement hors plage. Vérifie les unités et les dimensions du canal.");
 return {fit,rms:Math.sqrt(cost(fit)/samples.length)};
}
function windBench(){
 const h=m.head,area=windArea(h);
 const saved=h.flowFit?.key===windKey(h)?h.flowFit:null;
 $("windBench").innerHTML=`<h3>Low et tin whistle · étalonner le jet</h3>
 <p>Sortie du canal · ${fmt(h.window)} × ${fmt(h.channel)} mm · section ${fmt(area)} mm². Vérifie ces dimensions sur ton instrument dans « Anche / embouchure » avant l’essai. La largeur de fenêtre sert ici de largeur de canal.</p>
 <details open><summary>Comment relever la pression et le débit ?</summary>
 <p>1. Fais le zéro du manomètre différentiel avec les deux prises à l’air libre. Laisse la prise de référence à l’air ambiant. Relie la prise positive à un tube fin et souple au coin des lèvres, à côté du bec, avec l’extrémité dans la bouche, hors du jet. Ne perce pas le whistle. Utilise un piège à condensation. Relève les paliers stables en Pa, puis la pression juste avant chaque saut en montant et en descendant. 1 mbar = 100 Pa.</p>
 <p>2. Pour relier la pression au débit, alimente le bec par un petit plénum étanche avec un débitmètre d’air en amont et une prise de pression statique dans le plénum. Laisse la fenêtre libre. Utilise des litres par minute aux conditions du canal. Mesure au moins trois paliers différents, répète-les et garde une mesure à part pour contrôler la courbe. Sans débitmètre, utilise la conversion indicative dans « Simulation sonore ».</p>
 <p>3. Note aussi le doigté, la température et la fréquence au micro. La vitesse moyenne vaut débit divisé par section. La vitesse au centre peut être supérieure. Une sonde à fil chaud en laboratoire donne une mesure locale, mais peut perturber le jet.</p></details>
 <form id="flowForm"><div id="flowRows"></div>
 <div class="actions">${btn("moreFlow","+ Palier")}<button>Estimer et appliquer au projet</button>${btn("resetFlow","Revenir à la loi théorique")}</div></form>
 <p id="flowReport" class="helpResult" role="status"></p>
 <p>Cette loi est liée aux cotes du canal et enregistrée avec le projet dans la bibliothèque. Vérifie le résultat sur un palier indépendant.</p>
 ${btn("hearFlow","Essayer une pression dans la simulation")}`;
 let count=Math.max(5,saved?.samples.length||0);
 const read=()=>Array.from({length:count},(_,i)=>({p:num("flowP"+i),q:num("flowQ"+i)}));
 function draw(data){
  $("flowRows").innerHTML=table(["Palier","Pression · Pa","Débit · L/min","Moyenne · m/s","Écart modèle · Pa"],
   Array.from({length:count},(_,i)=>[i+1,input("flowP"+i,data[i]?.p||"",.01,20000).replace("required",""),
   input("flowQ"+i,data[i]?.q||"",.01,500).replace("required",""),`<span id="flowU${i}"></span>`,`<span id="flowE${i}"></span>`]));
  $("moreFlow").disabled=count>=24;update();
 }
 function update(){
  const law=windLaw(h);
  read().forEach(({p,q},i)=>{
   const u=q/(.06*area);
   $("flowU"+i).textContent=q?fmt(u):"—";
   $("flowE"+i).textContent=q&&p?signed(windPressure(law,u)-p):"—";
  });
  $("flowReport").textContent=(law.calibrated?"Loi calibrée":"Estimation théorique")+" · Δp = "+fmt(law.a,3)+" U + "+fmt(law.b,4)+" U² (Pa, m/s).";
 }
 draw(saved?.samples||[]);
 $("flowForm").oninput=update;
 $("moreFlow").onclick=()=>{const data=read();count++;draw(data)};
 $("resetFlow").onclick=()=>{delete h.flowFit;update()};
 $("hearFlow").onclick=()=>navigate(5);
 $("flowForm").onsubmit=e=>{
  e.preventDefault();
  try{
   const samples=read().filter(t=>t.p||t.q);
   if(samples.some(t=>!t.p||!t.q))throw Error("Il manque une pression ou un débit dans une ligne.");
   const {fit,rms}=fitWind(h,samples);h.flowFit=fit;update();
   $("flowReport").textContent+=" Erreur quadratique moyenne "+fmt(rms)+" Pa."+(fit.a===0||fit.b===.602?" Une borne physique a été atteinte. Vérifie la section et les mesures.":"");
  }catch(err){$("flowReport").textContent=err.message}
 };
}
function jetPhysics(){
 return `<h3>Jet, attaque et rayonnement à distance</h3>
 <p>Pour un canal de longueur L et une section de sortie S, U désigne la vitesse moyenne effective. L’écart de pression entre le réservoir amont et l’air libre accélère la colonne d’air et compense ses pertes.</p>
 ${displayMath(String.raw`U=\frac{Q}{S},\qquad \rho L\frac{dU}{dt}+aU+bU|U|=\Delta p_\infty(1-e^{-t/T})
a_0=\frac{12\mu L}{h^2},\qquad b_0=\frac{\rho}{2}`)}
 <p>Le terme linéaire initial suppose des plaques parallèles en régime laminaire établi. Le terme quadratique initial correspond à la pression dynamique idéale. La viscosité vaut 1,81 × 10⁻⁵ Pa·s et ρ vaut 1,204 kg/m³. Le laboratoire ajuste a ≥ 0 et b ≥ ρ/2 par moindres carrés sur les pressions. Le modèle unidimensionnel assimile la vitesse caractéristique du jet à la vitesse moyenne. Une pression seule ne permet pas de retrouver son profil spatial.</p>
 <p>Au biseau, on recherche l’instant de départ de la perturbation en intégrant la distance parcourue. W est la longueur de fenêtre, h la hauteur du canal, v la vitesse acoustique à la fenêtre et κ la fraction de vitesse de convection.</p>
 ${displayMath(String.raw`\int_{t-\tau}^t \kappa U(s)\,ds=W,\quad \eta(t)=h\,e^{g W/h}\frac{v(t-\tau)}{U(t-\tau)}
B=\beta h,\quad \delta_d=\frac4\pi\sqrt{2hW}
\Delta p_j=\frac{\rho\delta_d B}{W}\frac{d}{dt}\left[U\left(\tanh\frac{\eta-y_0}{B}-\tanh\frac{-y_0}{B}\right)\right]
\Delta p_\ell=-\frac{\rho v|v|}{2C^2}`)}
 <p>Le partage du jet suit un profil de Bickley. La composante sans déplacement est retranchée pendant la montée. Les pertes de séparation sont résolues implicitement. Pour limiter les singularités numériques, le dénominateur est borné à 0,5 m/s et l’exposant à 4,5. Les coefficients sont empiriques. Les jets très turbulents, les régimes éoliens élevés et les coups de langue restent difficiles à prédire.</p>
 <p>Le réseau livre les débits complexes sortants aux trous ouverts et au pied. Sur une flûte, on ajoute le débit opposé à la fenêtre, corrigé par sa cheminée. Le microphone virtuel est à un mètre du milieu du corps.</p>
 ${displayMath(String.raw`\hat p(\mathbf r,\omega)\simeq\frac{i\rho\omega}{4\pi}\sum_j\hat Q_j(\omega)\frac{e^{-ikd_j}}{d_j},\qquad d_j=\|\mathbf r-\mathbf r_j\|`)}
 <p>Les phases relatives sont conservées. Le transfert est évalué au centre de chaque mode puis appliqué en quadrature à sa sortie temporelle. Il s’agit d’une approximation par sources compactes en champ libre. La diffraction, la salle, le bruit direct du souffle et le couplage extérieur de la fenêtre avec les autres ouvertures sont omis. Les enregistrements sont normalisés et ne donnent pas un niveau absolu en dB SPL.</p>
 <p><a href="https://euphonics.org/11-8-1-the-jet-drive-model-for-a-recorder-or-flute/">Modèle du jet</a> · <a href="https://www.dalembert.upmc.fr/lelam/Publications/Articles/FamilleAAABlancFabre2010.pdf">Mesures de pression et débit</a> · <a href="https://caml.music.mcgill.ca/lib/exe/fetch.php?media=publications%3Alefebvre_tmmi_2014.pdf">Rayonnement des trous</a></p>`;
}

const jetOptions=[
 ["convection","Convection κ",.4,.2,.7],["growth","Croissance g",.3,.05,.6],
 ["spread","Largeur relative β",.4,.2,1],["contraction","Contraction C",.65,.4,1]
];
function driveOptions(jet,whistle){
 const h=m.head;
 $("drive").insertAdjacentHTML("beforeend",`<div class="pair">${field("Microphone · angle en °","micAngle",m.micAngle??90,0,180,1)}</div>
 <p class="hint">À 1 m du centre du corps · 0° côté pied, 90° face aux trous, 180° côté tête. Le niveau audio est normalisé.</p>`);
 if(reed())return;
 $("drive").insertAdjacentHTML("beforeend",`<details><summary>Paramètres du jet et du biseau</summary>
 <div class="pair">${jetOptions.map(([k,label,v,min,max])=>field(label,k,jet[k]??v,min,max)).join("")}</div>
 <p>Les valeurs proposées sont empiriques. Voir Physique → Jet et rayonnement.</p></details>`);
 if(!whistle)return;
 const law=windLaw(h),pressure=round(windPressure(law,jet.jet));
 $("drive").insertAdjacentHTML("beforeend",`<div class="pair">
 ${field("Pression en bouche · Pa","mouthPa",pressure,.01,Math.max(20000,pressure))}
 ${field("Montée de pression · ms","rise",jet.rise??0,0,120,1)}</div>
 <p id="flowEstimate"></p>
 <p class="hint">Saisis une pression puis valide pour régler la vitesse du jet. Cela désactive l’adaptation au registre. Montée à 0 ms pour un jet établi. Essaie 26 ms pour une attaque progressive avec inertie du canal. La constante de temps correspond à 63 % du palier de pression.</p>
 ${btn("toWind","Étalonner le jet dans le laboratoire")}`);
 $("toWind").onclick=()=>{navigate(8);$("windBench").scrollIntoView()};
 $("mouthPa").oninput=()=>$("mouthPa").setCustomValidity("");
}
function jetReadout(u){
 const h=m.head,law=windLaw(h),p=windPressure(law,u);
 $("mouthPa").setCustomValidity("");
 $("mouthPa").value=round(p);
 const velocities=law.calibrated?h.flowFit.samples.map(t=>t.q/(.06*windArea(h))):[];
 const outside=law.calibrated&&(u<round(Math.min(...velocities))||u>round(Math.max(...velocities)));
 $("flowEstimate").textContent=(law.calibrated?"Loi calibrée":"Estimation du canal sans calibration")+
  " · "+fmt(p/100,2)+" mbar · "+fmt(.06*windArea(h)*u)+" L/min · retard établi "+fmt(h.cut/(num("convection")*u),3)+" ms"+(outside?" · hors plage mesurée":"");
}
function readDrive(event,whistle){
 if(whistle&&event?.target===$("mouthPa")){
  const value=round(windSpeed(windLaw(m.head),num("mouthPa")));
  if(value<5||value>85){
   $("mouthPa").setCustomValidity("Pression hors de la plage simulable de 5 à 85 m/s.");
  }else{
   $("followMode").checked=false;
   $("jet").value=value;
  }
 }else if(whistle)$("mouthPa").setCustomValidity("");
 if(!$("drive").reportValidity())return false;
 m.micAngle=num("micAngle");
 if(!reed()){
  const keys=["jet","distance","thickness","offset",...jetOptions.map(v=>v[0])];
  if(whistle)keys.push("rise");
  m.jet=Object.fromEntries(keys.map(k=>[k,num(k)]));
 }
 return true;
}
