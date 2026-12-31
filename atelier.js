"use strict";
const groups=[["Instrument réel",[8,10]],["Conception",[11,13,1,2,3,4]],["Analyse et écoute",[0,9,5]],["Ressources",[6,7]]];
const signed=(v,n=2)=>Number.isFinite(v)?(v>=.5*10**(-n)?"+":"")+fmt(Math.abs(v)<.5*10**(-n)?0:v,n):"—";
const errors=(f,t)=>[signed(f-t,3),signed(cents(f,t),2),signed(100*(f/t-1),3)];
function navigate(n){tab=n;render();window.scrollTo(0,0)}
function welcome(){
 panel.innerHTML=`<span class="tag">Atelier Chanter</span><h1>Que veux-tu faire ?</h1>
 <div class="routes">
 <div><span class="tag">01 · Instrument réel</span><h2>Relever mon chanter</h2><p>Mesure le corps depuis le pied et relève chaque fréquence. La fiche conserve aussi tes doigtés et l’enfoncement de l’anche.</p>
 <a href="fiche.html" target="_blank" rel="noopener">Remplir la fiche Highland ↗</a><a href="output/pdf/Releve-Highland.pdf" target="_blank">Imprimer la fiche A4 ↗</a>
 ${btn("labStart","Importer ou mesurer au micro")}</div>
 <div><span class="tag">02 · Conception</span><h2>Créer un instrument</h2><p>Pars d’un profil, choisis une gamme et calcule une géométrie. Affine ensuite la perce, les trous et la tête avant de préparer tes plans.</p>
 <a href="#" id="manual">Mode personnalisé · saisir mes cotes et prédire les notes →</a>
 ${btn("newStart","Ouvrir la conception")}</div></div>
 <h3>Projet actif · ${families[m.type][0]}</h3>
 <div class="actions">${btn("resume","Voir l’accord")}${btn("adjust","Régler l’anche")}${btn("library","Ouvrir ou enregistrer un projet")}${btn("learn","Comprendre l’accordeur")}</div>
 <p class="hint">Les outils partagent le même projet. Charger un autre profil remplace les réglages en cours. Enregistre une copie dans la bibliothèque pour les retrouver.</p>`;
 for(const [id,n] of Object.entries({labStart:8,newStart:11,manual:1,resume:0,adjust:10,library:6,learn:7})){
  $(id).onclick=e=>{e.preventDefault();navigate(n);if(id==="learn")$("soundHelp").click()};
 }
}
function tuningWarning(rows){
 const failing=rows.filter(r=>Math.abs(r.e)>5&&Number.isFinite(r.e));
 const n=rows.filter(r=>!Number.isFinite(r.e)).length;
 const worst=failing.sort((a,b)=>Math.abs(b.e)-Math.abs(a.e))[0];
 const msg=worst?`${failing.length} sur ${rows.length} hors tolérance (±5 cents). Plus grand écart sur ${written(m,rows.indexOf(worst))||note(m.base+worst.s)} : ${signed(worst.e)} cents (${signed(worst.f-worst.t,3)} Hz).`:"";
 return [msg,n?`${n} mode(s) introuvable(s). Vérifie les doigtés et le registre.`:""].filter(Boolean).join(" ");
}
function toleranceHelp(){
 return `<details class="tolerance"><summary>Comment lire les écarts et le seuil de 5 cents ?</summary>
 <p>Les écarts sont calculés par rapport à la cible de chaque doigté. Un signe + indique une note trop aiguë, un signe − une note trop grave. La colonne « Note obtenue » donne la note tempérée la plus proche et son propre écart, qui peut donc être différent.</p>
 <p>±5 cents est un seuil indicatif choisi dans l’application, soit environ ±0,29 % ou ±1,35 Hz à 466 Hz. Un tiret indique un mode introuvable. Le solveur minimise une erreur globale avec des contraintes de perçage. Il peut atteindre un compromis local sans placer chaque note dans cette plage.</p>
 <p>Si les écarts vont dans le même sens, vérifie le Low A, la température et l’insertion. Si une note isolée s’écarte, contrôle son doigté, sa cible et les trous voisins. Pour un chanter réel, compare d’abord le calcul aux mesures dans le laboratoire avant de modifier le bois.</p></details>`;
}
function seatDrawing(model){
 const t=model.mount,h=model.head,d=insertion(model),air=seatAir(model);
 const start=Math.max(h.length+14-d,8),scale=690/(start+t.length+7);
 const X=x=>50+(start+x)*scale,Y=124,k=57/Math.max(t.diameter/2,h.width/2,model.a/2+model.w);
 const R=t.diameter*k/2,M=t.mouth*k/2,B=model.a*k/2,D=(model.a/2+model.w)*k;
 const left=X(d-h.length),right=X(d),wood=X(0),seat=X(t.depth),end=X(t.length);
 const tip=h.tip*k/2,blade=h.width*k/2;
 const pl=(pts,fill,stroke)=>`<polygon points="${pts.map(p=>p.join(",")).join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
 const arrows=(a,b,y,caption)=>`<path d="M${a} ${y-5}v10m0 -5H${b}m0 -5v10" stroke="#226b61"/><text x="${(a+b)/2}" y="${y-10}" text-anchor="middle">${caption}</text>`;
 return `<svg viewBox="0 0 800 248" width="100%" role="img" aria-label="Coupe du tenon et de l’anche à ${fmt(d)} mm d’insertion">
 <rect width="800" height="248" rx="12" fill="#faf8ef"/>
 <g font-size="15" font-family="Segoe UI, sans-serif" fill="#234c44">
 <text x="22" y="24">Côté poche</text><text x="775" y="24" text-anchor="end">Vers le pied →</text>
 <path d="M24 124H780" stroke="#86a99c" stroke-dasharray="4 5"/>
 <polygon points="${right},${Y-air.r*k} ${seat},${Y-B} ${seat},${Y+B} ${right},${Y+air.r*k}" fill="#b5e3d8"/>
 ${[-1,1].map(s=>pl([[wood,Y+s*R],[end,Y+s*R],[end,Y+s*D],[770,Y+s*D],[770,Y+s*B],[seat,Y+s*B],[wood,Y+s*M]],"#bc8353","#8b562b")+
 pl([[left-14*scale,Y+s*2],[left-7*scale,Y+s*blade],[left,Y+s*(tip+4)],[left,Y+s*tip],[left-7*scale,Y+s*blade*.75]],"#dca943","#876824")+
 pl([[left,Y+s*tip],[left,Y+s*(tip+4)],[right,Y+s*(B+Math.min(4,Math.max(0,air.r*k-B)))],[right,Y+s*B]],"#36756a","#235248")+
 pl([[wood,Y+s*M],[right,Y+s*air.r*k],[right,Y+s*B],[wood,Y+s*(B+(tip-B)*d/h.length)]],"#628e82","none")).join("")}
 <path d="M${wood} 48V219M${right} 48V195M${seat} 68V219" stroke="#62736c" stroke-dasharray="3 4"/>
 ${arrows(wood,right,48,"Insertion "+fmt(d)+" mm")}
 ${arrows(wood,seat,219,"Siège "+fmt(t.depth)+" mm")}
 <text x="22" y="236">Anche</text><text x="779" y="236" text-anchor="end">Cône libre · ${fmt(air.free)} mm</text>
 </g></svg>`;
}
function reedAdjustment(rows){
 if(!reed()||!m.mount){
  panel.innerHTML=`<h2>Régler l’anche</h2><p>Ce réglage utilise une anche double et un logement conique. Sélectionne « Great Highland Bagpipe » comme profil ou configure ces deux éléments sur ton instrument.</p>
  <div class="actions">${btn("toHead","Choisir une anche")}${btn("toMount","Configurer le tenon et le siège")}</div>`;
  $("toHead").onclick=()=>navigate(2);$("toMount").onclick=()=>navigate(1);return;
 }
 const max=Math.min(m.mount.depth,m.head.length),start=insertion(m);
 const initialRef=Number.isFinite(m.mount.datum)&&m.mount.datum>=0&&m.mount.datum<=max?m.mount.datum:start;
 let trial=structuredClone(m),current=rows,reference=initialRef,timer;
 trial.mount.insertion=reference;
 let ref=reference===start?rows:evaluate(trial);
 panel.innerHTML=`<h2>Hauteur de l’anche</h2>
 <p>Un trait sur la ligature suffit pour suivre le déplacement. Si tu ignores l’insertion, choisis « Position inconnue » pour placer le zéro un peu au-dessus du fond. Tu peux aussi définir ta position habituelle avec « Prendre comme référence ».</p>
 <div class="row">${field("Déplacement depuis le zéro · mm","lift",0,-max,max)}${btn("unknownDepth","Position inconnue")}</div>
 <p id="heightInfo" class="hint"></p>
 <div id="seatView"></div>
 <div class="slide">${btn("out","Remonter de 0,10 mm")}<input type="range" id="depthSlider" aria-label="Insertion" min="0" max="${max}" step=".01" value="${Math.min(start,max)}">${btn("in","Enfoncer de 0,10 mm")}
 ${field("Insertion · mm","depthEdit",Math.min(start,max),0,max)}</div>
 <div class="actions">${btn("baseline","Prendre comme référence")}${btn("resetDepth","Revenir au réglage initial")}${btn("applyDepth","Appliquer au projet")}</div>
 <p id="adjustSummary" aria-live="polite"></p>
 <div class="row"><strong>Influence sur les doigtés</strong><select id="comparison"><option value="ref">Variation depuis la référence</option><option value="target">Écart à la cible musicale</option></select></div>
 <div id="adjustRows"></div>
 <p class="hint">Chaque barre part de zéro. À gauche, la fréquence baisse. À droite, elle monte. La même échelle en cents est utilisée pour toutes les notes. Les variations sont calculées à pression, température et géométrie fixes. L’aperçu ne modifie pas les données des prises réelles.</p>
 <details><summary>Hypothèses physiques et limites</summary><p>La partie vide du siège est modélisée comme un tronc de cône. Le moteur conserve la pression et le débit à la sortie du tube d’anche, de diamètre intérieur supposé égal au diamètre d’entrée de la perce. L’étanchéité est supposée parfaite. La ligature, les fuites et la déformation des lamelles lors du montage ne sont pas modélisées. À 0 mm, la position représente une limite théorique sans maintien.</p></details>`;
 function show(){
  const target=$("comparison").value==="target";
  const values=current.map((r,i)=>{
   const base=target?r.t:ref[i].f;
   return {base,delta:cents(r.f,base),r};
  });
  const span=Math.max(5,...values.map(v=>Number.isFinite(v.delta)?Math.abs(v.delta):0));
  $("adjustSummary").textContent="Réglage initial "+fmt(start)+" mm · Référence "+fmt(reference)+" mm · Aperçu "+fmt(insertion(trial))+" mm. "+tuningWarning(current);
  $("adjustRows").innerHTML=table(["Doigté",target?"Cible Hz":"Réf. Hz","Aperçu Hz","Δ Hz","Δ cents","Δ %","±"+fmt(span,1)+" ¢"],values.map(({base,r,delta},i)=>{
   const width=Number.isFinite(delta)?Math.abs(delta)*50/span:0;
   return [written(m,i)||note(m.base+r.s),fmt(base,3),fmt(r.f,3),...errors(r.f,base),
   `<div class="delta"><i style="left:${delta<0?50-width:50}%;width:${width}%;background:${delta<0?"#bc6430":"#167564"}"></i></div>`];
  }));
 }
 function calculate(){
  clearTimeout(timer);
  if(!panel.contains($("seatView")))return;
  current=evaluate(trial);show();
 }
 function move(v,instant=false){
  if(!Number.isFinite(v))return;
  const d=round(Math.min(max,Math.max(0,v)));
  trial.mount.insertion=d;$("depthEdit").value=d;$("depthSlider").value=d;
  const lift=$("lift");
  lift.min=round(reference-max);lift.max=reference;lift.value=round(reference-d);
  $("heightInfo").textContent="Positif pour remonter, négatif pour enfoncer. Plage de "+signed(reference-max)+" à "+signed(reference)+" mm. Insertion "+(trial.mount.estimated?"estimée":"du modèle")+" au zéro "+fmt(reference)+" mm · Tube métallique hors du siège "+fmt(m.head.length-d)+" mm · Trajet géométrique "+fmt(m.L+m.mount.length+m.head.length-d)+" mm. Voir Physique → Repères et hauteur.";
  $("seatView").innerHTML=seatDrawing(trial);
  clearTimeout(timer);if(instant)calculate();else timer=setTimeout(calculate,100);
 }
 function setZero(d){
  reference=d;move(d,true);ref=current;show();
 }
 $("unknownDepth").onclick=()=>{
  trial.mount.estimated=true;
  setZero(provisionalDepth(max));
 };
 $("lift").onchange=()=>{
  if($("lift").reportValidity())move(reference-$("lift").valueAsNumber,true);
 };
 $("depthSlider").oninput=()=>move(num("depthSlider"));
 $("depthEdit").onchange=()=>move($("depthEdit").valueAsNumber,true);
 $("out").onclick=()=>move(insertion(trial)-.1,true);$("in").onclick=()=>move(insertion(trial)+.1,true);
 $("resetDepth").onclick=()=>{trial.mount.estimated=m.mount.estimated;setZero(initialRef);move(start,true)};
 $("comparison").onchange=calculate;
 $("baseline").onclick=()=>setZero(insertion(trial));
 $("applyDepth").onclick=()=>{
  if(!$("lift").reportValidity()||!$("depthEdit").reportValidity())return;
  clearTimeout(timer);
  if(m.lab?.kind==="reed")for(const p of m.lab.points)p.insertion??=start;
  Object.assign(m.mount,{insertion:insertion(trial),datum:reference,estimated:!!trial.mount.estimated});navigate(0);
 };
 move(Math.min(start,max),true);
}
function soundExplanations(){
 return `<h2>Explications du son et de l’accordeur</h2>
 <h3>Que mesure l’accordeur ?</h3>
 <p>La fréquence en hertz compte les cycles par seconde. Le réglage CALIB indique le La4 de référence. Changer ce réglage déplace les repères de l’aiguille sans modifier la vibration du chanter. En notation internationale, La3 vaut 220 Hz, La4 vaut 440 Hz et La5 vaut 880 Hz avec ce diapason. La numérotation change au Do.</p>
 <p>Sur les KORG CA-2 et CA-50, lis le nom de note et l’aiguille. La valeur de calibration n’est pas la fréquence captée. Désactive toute transposition et utilise le tempérament égal pour cette conversion. Identifie aussi l’octave, parfois absente de l’écran.</p>
 ${displayMath(String.raw`f=f_{\mathrm{La4}}\,2^{n/12+\delta/1200}`)}
 <p>n est le nombre signé de demi-tons depuis le La4, δ la lecture de l’aiguille en cents. Un Si♭4 à +20 cents avec un La4 à 440 Hz donne environ 471,58 Hz. Tu peux faire la conversion dans la fiche numérique ou mesurer directement au micro dans « Mesures et calibration ».</p>
 <h3>Pourquoi les cents ?</h3>
 ${displayMath(String.raw`\Delta f=f-f_0,\qquad e_{\%}=100\frac{f-f_0}{f_0},\qquad e_{\mathrm{cents}}=1200\log_2\frac{f}{f_0}`)}
 <p>Un cent vaut un centième de demi-ton tempéré. Un écart de +5 Hz représente +84,47 cents à 100 Hz et seulement +8,63 cents à 1 000 Hz. Les hertz permettent d’estimer les battements entre deux partiels. Les cents permettent de comparer la justesse à différentes hauteurs. Le pourcentage indique la variation relative.</p>
 <p>Essaie deux fréquences pour comparer ces trois lectures.</p>
 <div class="pair">${field("Cible · Hz","hearBase",466.16,1,20000,.001)}${field("Fréquence mesurée · Hz","hearActual",468,1,20000,.001)}</div>
 <p id="heard" class="helpResult"></p>
 ${toleranceHelp()}
 <h3>Que veut dire « jouer en Si♭ » ?</h3>
 <p>Sur le Highland, fermer tous les trous de jeu sauf celui du petit doigt inférieur donne le Low A. Les deux évents du pied restent ouverts. Sur un chanter de concert en Si♭, ce La écrit sonne Si♭4, soit environ 466,16 Hz. Les bourdons ténors sonnent Si♭3 et la basse Si♭2. Un chanter de pipe band peut être accordé plus haut. Mesure son Low A pour choisir ta référence.</p>
 ${table(["Doigté","Écrit","Son de concert"],pipeNames.map((name,i)=>[name,["Sol","La","Si","Do♯","Ré","Mi","Fa♯","Sol","La"][i],["La♭4","Si♭4","Do5","Ré5","Mi♭5","Fa5","Sol5","La♭5","Si♭5"][i]]))}
 <p>En prenant Low A comme tonique, on joue un La mixolydien écrit, qui sonne Si♭ mixolydien. Sa septième est La♭, là où le Si♭ majeur utiliserait La naturel. Il partage ses notes avec Mi♭ majeur. Le Low G ajoute une note sous la tonique. La tonique effective dépend de la mélodie. L’accord harmonique peut décaler ces notes par rapport au piano, notamment les deux Sol écrits.</p>
 <p>Pour un Ré mineur naturel, choisis Ré4 et « Mineure naturelle » en conception. Les degrés sont Ré, Mi, Fa, Sol, La, Si♭, Do, Ré. Une correction de +15,64 cents sur Fa donne à la tierce le rapport pur 6/5 au Ré si le Ré reste sans correction. Les décalages de « Doigtés » déplacent la cible, puis le solveur peut réajuster le corps.</p>
 <h3>Où mesurer la longueur ?</h3>
 <p>Le pied est à zéro. Mesure le corps jusqu’à l’épaulement. Le tenon et le tube métallique s’ajoutent séparément. Marque sur la ligature le niveau du bord du siège, retire l’anche puis mesure du trait à l’extrémité du tube dirigée vers le pied. Cette longueur est l’insertion réelle d. Elle peut être plus petite que la profondeur e du siège.</p>
 ${displayMath(String.raw`L_{\mathrm{géom}}=L_{\mathrm{corps}}+L_{\mathrm{tenon}}-d+L_{\mathrm{tube}},\qquad L_{\mathrm{libre}}=e-d`)}
 <p>Par exemple, pour 315 mm de corps, 20 mm de tenon, 17 mm de tube et une insertion de 12 mm dans un siège de 13 mm, le trajet géométrique vaut 340 mm. Il reste 1 mm de cône libre. La longueur acoustique effective dépend également de la fréquence, des trous ouverts et de la réponse de l’anche.</p>
 <p>Pour la flûte traversière, le modèle place la jonction au centre du trou de souffle. Pour le whistle, il prend le centre de la fenêtre, à une demi-longueur de fenêtre en amont du biseau.</p>
 <p><a href="https://bagpipe.news/2023/01/03/playing-the-highland-pipes-with-other-instruments-part-three/">Bagpipe News · Modes du Highland</a> · <a href="https://cdn.korg.com/us/support/download/files/aa9629571715aadd5c83612cc8f88e2b.pdf">KORG CA-2</a> · <a href="https://cdn.korg.com/jp/support/download/files/35bd4e444fbe89d3fb76e5e43ff3461d.pdf">KORG CA-50</a></p>`;
}
function physicsPage(){
 panel.innerHTML=`<div class="actions physicsMenu">${btn("introHelp","Ondes et résonances")}${btn("heightHelp","Repères et hauteur")}${btn("guideHelp","Guide d’atelier")}${btn("soundHelp","Explications du son et de l’accordeur")}${btn("modelHelp","Modèle physique et équations")}${btn("jetHelp","Jet et rayonnement")}</div><div id="physicsBody"></div>`;
 $("soundHelp").onclick=()=>{
  $("soundHelp").className="selected";$("modelHelp").className="";
  $("physicsBody").innerHTML=soundExplanations();
  function update(){
   const [hz,ct,pc]=errors(num("hearActual"),num("hearBase"));
   $("heard").textContent=num("hearActual")>0&&num("hearBase")>0?hz+" Hz   ·   "+ct+" cents   ·   "+pc+" %":"Saisis deux fréquences positives.";
  }
  $("hearBase").oninput=$("hearActual").oninput=update;update();
 };
 $("modelHelp").onclick=()=>{
  $("modelHelp").className="selected";$("soundHelp").className="";
  method();
 };
 $("jetHelp").onclick=()=>{$("physicsBody").innerHTML=jetPhysics()};
 $("introHelp").onclick=wavePrimer;
 $("heightHelp").onclick=heightGuide;
 $("guideHelp").onclick=workbenchGuide;
 for(const b of panel.querySelectorAll(".physicsMenu button"))b.addEventListener("click",()=>{
  for(const item of panel.querySelectorAll(".physicsMenu button"))item.classList.toggle("selected",item===b);
 });
 $("introHelp").click();
}
