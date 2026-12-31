"use strict";
const pipeNames=["Low G","Low A","B","C♯","D","E","F♯","High G","High A"];
const written=(m,i)=>m.scale===5?pipeNames[scales[5].indexOf(m.rows[i].s,1)-1]||"":"";
const foot=(m,x)=>round(m.L-x);
const actualNote=(m,f)=>{
 if(!(f>0))return "—";
 const n=69+12*Math.log2(f/m.pitch),nearest=Math.round(n);
 const e=Math.round((n-nearest)*100);
 return note(nearest)+" "+(e>0?"+":"")+e+" ¢";
};
function validMount(t,m){
 return !t||((t.insertion==null||inRange(t.insertion,0,Math.min(t.depth,m.head.kind==='reed'?m.head.length:t.depth)))&&inRange(t.length,3,80)&&inRange(t.depth,1,t.length)&&inRange(t.mouth,m.a,55)&&
  inRange(t.diameter,t.mouth+1,70));
}
function validVents(m){
 return (!m.vents||Array.isArray(m.vents)&&m.vents.length<=8&&m.vents.every(t=>
  inRange(t.back,.1,m.L)&&inRange(t.d,.3,25)&&inRange(t.angle,-180,180)&&typeof t.pair==="boolean"))&&clearance(m);
}
function mountSummary(m){
 const t=m.mount;
 return lengthNote(m)+(!t?"":`<p>Épaulement à ${fmt(m.L)} mm du pied · Fond du cône à ${fmt(m.L+t.length-t.depth)} mm · Tenon Ø ${fmt(t.diameter)} × ${fmt(t.length)} mm · Logement Ø ${fmt(t.mouth)} → ${fmt(m.a)} sur ${fmt(t.depth)} mm · Demi-angle ${fmt(Math.atan((t.mouth-m.a)/(2*t.depth))*180/Math.PI,3)}° · Insertion ${t.estimated?"estimée ":""}${fmt(insertion(m))} mm · Longueur totale du bois ${fmt(m.L+t.length)} mm.</p>`);
}
function shopControls(){
 const t=m.mount||{length:20,diameter:Math.max(m.a+6,12),depth:13,mouth:m.a+3};
 const form=$("edit");
 const list=m.holes.map((h,i)=>({...h,index:i}));
 const root=$("bodyHoles");
 root.innerHTML=`<div id="editHoles"></div><div class="actions">${btn("newHole","+ Trou de jeu")}${btn("thumb","+ Pouce au dos")}</div>
 <p class="hint">Les positions sont mesurées depuis le pied (0 mm à la sortie). Les trous de jeu sont triés à l’application. Les doigtés suivent le trou déplacé. Tout nouveau trou est fermé par défaut.</p>
 <h3>Évents permanents</h3><div id="editVents"></div>
 <div class="actions">${btn("singleVent","+ Évent")}${btn("pairVent","+ Paire opposée")}</div>
 <p class="hint">Une paire à 90° ouvre les deux côtés du tube, à +90° et −90°. Les évents restent ouverts quel que soit le doigté. Le calcul automatique les conserve à distance fixe du pied.</p>
 <h3>Montage dans la souche</h3><label class="inline"><input type="checkbox" id="tenon" ${m.mount?"checked":""}> Ajouter un tenon et un logement conique</label>
 <div id="seat" class="pair">${field("Longueur du tenon · mm","tenonL",t.length,3,80)}${field("Ø extérieur · mm","tenonD",t.diameter,2,70)}${field("Profondeur du cône · mm","seatL",t.depth,1,80)}${field("Ø à la bouche du cône · mm","seatD",t.mouth,2,55)}${field("Insertion du modèle · mm","insertMM",t.insertion??Math.min(t.depth,m.head.length),0,80)}</div>
 <p class="hint">Si tu modifies l’insertion ici, cette cote devient ton nouveau zéro. Pour un déplacement relatif, utilise « Régler l’anche ». Le cône se termine au Ø d’entrée. Mesure l’insertion entre le bord du tenon et l’extrémité du tube métallique côté chanter. Le modèle propage l’onde dans la partie libre du cône. À fond, le tube métallique rejoint directement la perce. La ligature est supposée étanche. Vérifie le jeu dans la souche et l’épaisseur de ligature séparément.</p>`;
 function toggle(){ $("seat").hidden=!$("tenon").checked;$("seat").querySelectorAll("input").forEach(i=>i.disabled=$("seat").hidden) }
 $("tenon").onchange=toggle;toggle();
 const vs=(m.vents||[]).map(v=>({...v,x:round(m.L-v.back)}));
 function read(){
  for(const [arr,p] of [[list,""],[vs,"v"]])arr.forEach((v,j)=>{
   Object.assign(v,{x:round(num("length")-num(p+"x"+j)),d:num(p+"d"+j),angle:num(p+"a"+j)});
  });
 }
 function draw(){
  for(const [arr,p,key] of [[list,"","editHoles"],[vs,"v","editVents"]]){
   $(key).innerHTML=table(["Type","Pied → centre · mm","Ø · mm","Angle °",""],arr.map((h,j)=>[
    p?(h.pair?"Paire":"Évent"):Math.abs(h.angle)===180?"Dos "+(j+1):"Jeu "+(j+1),
    input(p+"x"+j,round(num("length")-h.x)),input(p+"d"+j,h.d,.3,25),input(p+"a"+j,h.angle,-180,180),btn(p+"drop"+j,"Retirer")]));
   arr.forEach((_,j)=>$(p+"drop"+j).onclick=()=>{read();if(!p&&arr.length===1)return warn("Conserve au moins un trou de jeu.");arr.splice(j,1);draw()});
  }
 }
 function insert(vent,angle,pair=false){
  read();const arr=vent?vs:list;
  if(arr.length>=(vent?8:14))return warn("Nombre maximal de lignes atteint.");
  const L=num("length"),all=[{x:0,d:0},...[...list,...vs].sort((a,b)=>a.x-b.x),{x:L,d:0}];
  const gaps=all.slice(1).map((t,j)=>[all[j].x+all[j].d/2,t.x-t.d/2]).filter(([a,b])=>b-a>2);
  if(!gaps.length)return warn("Aucun espace libre. Modifie les positions des trous.");
  const [a,b]=vent?gaps.at(-1):angle===180?gaps[0]:gaps.sort((p,q)=>(q[1]-q[0])-(p[1]-p[0]))[0];
  const x=round(vent?Math.max((a+b)/2,b-18):b*.65+a*.35);
  arr.push({x,d:round(Math.min(m.d,vent?5:6,(b-x)*1.3,bore(m,x)*.8)),angle,pair});
  draw();
 }
 $("newHole").onclick=()=>insert(false,0);$("thumb").onclick=()=>insert(false,180);
 $("singleVent").onclick=()=>insert(true,90);$("pairVent").onclick=()=>insert(true,90,true);
 draw();
 return (L,nodes,a,b,w,preview=false)=>{
  function reject(message){if(preview)throw Error(message);return warn(message)}
  read();const sorted=list.slice().sort((p,q)=>p.x-q.x);
  const holes=sorted.map(({x,d,angle})=>({x,d,angle}));
  const vents=vs.map(({x,d,pair,angle})=>({back:round(L-x),d,pair,angle}));
  const mount=$("tenon").checked?{length:num("tenonL"),diameter:num("tenonD"),depth:num("seatL"),mouth:num("seatD"),insertion:num("insertMM")}:null;
  const next={...m,L,nodes,a,b,w,holes,vents,mount,temp:num("customTemp"),pitch:num("customPitch")};
  if(!validVents(next))return reject("Vérifie les bords et les chevauchements. Pour deux évents à la même cote, utilise une paire.");
  if(mount&&m.mount&&mount.insertion===insertion(m)&&mount.depth===m.mount.depth){
   mount.datum=m.mount.datum;mount.estimated=m.mount.estimated;
  }
  if(mount&&mount.insertion>Math.min(mount.depth,m.head.length))return reject("L’insertion doit tenir dans le siège et ne pas dépasser la longueur du tube d’anche.");
  if(!validMount(mount,next))return reject("Le cône doit rester dans le tenon. Vérifie la profondeur et les diamètres, avec au moins 0,5 mm de paroi.");
  if(!compatible(m.head,next))return reject("Vérifie la compatibilité du diamètre d’entrée avec la tête.");
  if(sorted.length!==m.holes.length||sorted.some((h,i)=>h.index!==i)){
   delete next.fixed;
   next.style="custom";next.rows=m.rows.map(r=>({...r,mask:sorted.map(t=>r.mask[t.index]??false)}));
  }
  if(preview)return next;
  if(m.mount&&m.lab?.kind==="reed")for(const p of m.lab.points)p.insertion??=insertion(m);
  m=next;sync();$("tab0").click();$("title").scrollIntoView({block:"start"});
 };
}
function tuningGuide(){
 return `<details><summary>Octaves, modes et accord écossais en Si♭</summary>
 <p>La numérotation internationale change à chaque Do. Do4 est le do central. Avec La4 = 440 Hz, La3 vaut 220 Hz et La5 vaut 880 Hz. Chaque octave double la fréquence. Un mode 1, 2, 3 ou 4 désigne en revanche une résonance du même doigté. Le deuxième mode d’un cylindre fermé à une extrémité est proche du triple du fondamental.</p>
 <p>Pour un Highland de concert en Si♭, choisis La♭4 (Sol♯4) comme note grave, la gamme écossaise et La4 = 440 Hz. Le Low A sonne Si♭4 (466,16 Hz). La référence est le Low A. Le modèle harmonique place le Low G à 7/8 de sa fréquence, soit 407,89 Hz pour un Highland de concert. Les décalages de l’onglet Doigtés permettent d’adapter les intervalles au bourdon.</p>
 <p><a href="https://bagpipe.news/2022/12/27/playing-the-highland-pipes-with-other-instruments-part-two/">Bagpipe News · Accord de concert</a></p></details>`;
}
function displayMath(tex){
 const html=tex.split("\n").map(line=>katex.renderToString(line,{displayMode:true,throwOnError:true,trust:false})).join("");
 return '<div class="eq">'+html+'<details><summary>Source TeX</summary><pre>'+tex.replaceAll("&","&amp;").replaceAll("<","&lt;")+'</pre></details></div>';
}
function equations(){
 const h=m.head,r=m.rows[0],mode=modesFor(m,r.mask)(r.mode);
 const f=mode.f,k=2*Math.PI*f/speed(m);
 return `<h2>Équations du moteur</h2>
 <p>Convention temporelle exp(iωt), x orienté vers le pied. Dans les matrices, le débit est normalisé sous la forme q = ρcU, avec U le débit volumique. Le code utilise des longueurs en mm et c en mm/s pour la propagation. Les équations suivantes s’entendent en unités cohérentes.</p>
 <h3>1 · Équation de Webster et pertes</h3>
 ${displayMath(String.raw`S=\pi r^2,\qquad (S p')'+K^2 S p=0
\psi=r p\quad\Longrightarrow\quad \psi''+\left(K^2-\frac{r''}{r}\right)\psi=0`)}
 <p>Sur chaque tronçon linéaire r″ = 0. Le moteur propage donc ψ analytiquement. Aux changements de pente, on raccorde pression et débit. Les corrections de couche limite de Kirchhoff au premier ordre utilisent ν = 15,1 mm²/s, γ = 1,4 et Pr = 0,71.</p>
 ${displayMath(String.raw`\delta_v=\sqrt{\frac{2\nu}{\omega}},\qquad \varepsilon=\frac{\delta_v}{2r_m},\qquad r_m=\frac{R-r}{\ln(R/r)}
K=\frac{\omega}{c}\left[1+(1-i)\varepsilon\left(1+\frac{\gamma-1}{\sqrt{\mathrm{Pr}}}\right)\right]
\zeta=1+(1-i)\varepsilon\left(1-\frac{\gamma-1}{\sqrt{\mathrm{Pr}}}\right)`)}
 <p>r et R sont les rayons amont et aval. Pour un cylindre, rₘ = r. La correction est asymptotique et suppose δᵥ ≪ rₘ. ζ est l’impédance caractéristique relative.</p>
 <h3>2 · Matrice d’un tronc de cône</h3>
 ${displayMath(String.raw`\begin{pmatrix}p_1\\q_1\end{pmatrix}=\begin{pmatrix}A&B\\C&D\end{pmatrix}\begin{pmatrix}p_2\\q_2\end{pmatrix}
s=\sin(K\ell),\qquad u=\cos(K\ell),\qquad \alpha=\frac{R-r}{\ell}
A=\frac{Ru-\alpha s/K}{r},\qquad D=\frac{ru+\alpha s/K}{R}
B=\frac{i\zeta s}{\pi rR},\qquad C=\frac{AD-1}{B}`)}
 <p>La réciprocité impose AD−BC = 1. L’assemblage nodal utilise les débits entrants aux deux bouts avec la matrice [[D,−1],[−1,A]]/B. Une cheminée fermée apporte C/A à l’admittance du nœud.</p>
 <h3>3 · Évents et rayonnement mutuel</h3>
 ${displayMath(String.raw`p_i=\sum_j Z_{ij}q_j,\qquad k=\frac{\omega}{c}
Z_{ij}=\frac{ik e^{-ikd_{ij}}}{4\pi d_{ij}}\quad(i\ne j)
Z_{ii}\simeq\frac{k^2}{2\pi}+\frac{0{,}82\,ik}{\pi b_i}\quad\text{(trou ouvert)}`)}
 <p>Pour la sortie du tube, les coefficients sont 1/(4π) et 0,61/π. La distance dᵢⱼ est la distance euclidienne entre les centres externes. À la même abscisse, deux évents opposés partagent la pression intérieure mais ont deux débits rayonnés distincts. Le modèle ponctuel ignore la diffraction autour du bois. La correction interne de cheminée vaut 0,6b max(0,1−b/r). Ces développements supposent kb petit.</p>
 <h3>4 · Condition à la tête</h3>
 ${displayMath(String.raw`H(f)=\left[1-\left(\frac{f}{f_r}\right)^2+i\frac{f}{Q_r f_r}\right]^{-1}
\ddot h+\frac{\omega_r}{Q_r}\dot h+\omega_r^2h=\omega_r^2 h_0\left(1-\frac{\Delta p}{P_{\mathrm{fer}}}\right)
U=C_D W h\,\operatorname{sgn}(\Delta p)\sqrt{\frac{2|\Delta p|}{\rho}}-S_e\dot h`)}
 <p>h est l’écartement des lamelles, W leur largeur utile, Sₑ la surface mobile et Δp la pression de jeu moins la pression acoustique. La simulation impose h ≥ 0 avec restitution 0,08 au contact. La cavité ajoute ikV à l’admittance normalisée. Le tenon ajoute un cylindre de longueur Lₜ−e et le siège une portion conique de longueur e−d. Ici d est l’insertion de l’anche et e la profondeur du siège. Le rayon du siège à la sortie du tube dépend de sa position.</p>
 ${displayMath(String.raw`r_{\mathrm{siège}}(d)=r_{\mathrm{entrée}}+(r_{\mathrm{bouche}}-r_{\mathrm{entrée}})\left(1-\frac{d}{e}\right),\quad 0\le d\le e`)}
 <p>Le débit et la pression sont continus à la jonction du tube et du siège. Le diamètre de sortie du tube est assimilé au diamètre d’entrée de la perce. Les anciens projets sans insertion conservent le montage à fond. Une nouvelle fiche avec siège renseigné et insertion vide utilise une hypothèse ajustable.</p>
 ${displayMath(String.raw`\tau=\frac{W_j}{0{,}4\,U_j},\qquad \eta(t)=\frac{h_j}{U_j}\exp\left(\frac{0{,}3\,W_j}{h_j}\right)v(t-\tau)
b=0{,}4\,h_j,\qquad \delta=\frac{4}{\pi}\sqrt{2h_j W_j}
\Delta p_j=\frac{\rho\delta b U_j}{W_j}\frac{\mathrm d}{\mathrm dt}\tanh\left(\frac{\eta-y_0}{b}\right)-\frac{\rho v|v|}{2(0{,}65)^2}`)}
 <p>Le jet de vitesse Uⱼ parcourt la distance Wⱼ jusqu’au biseau. hⱼ est sa hauteur, v la vitesse acoustique et y₀ le décalage. Pour le whistle, la fenêtre rectangulaire est ramenée à un disque d’aire équivalente et le bouchon se situe à une demi-longueur de fenêtre du centre. Ces équations décrivent le jet établi avec les coefficients par défaut. La longueur du canal intervient aussi dans la pression estimée et dans la montée du souffle. Voir « Jet et rayonnement » pour le modèle transitoire.</p>
 <h3>5 · Recherche modale et exemple courant</h3>
 ${displayMath(String.raw`\operatorname{Im} F(f_n)=0,\qquad Q_n\simeq\frac{f_n}{2\operatorname{Re} F(f_n)}\left.\frac{\mathrm d\operatorname{Im} F}{\mathrm df}\right|_{f_n}
\Delta_{\mathrm{cents}}=1200\log_2\left(\frac{f_n}{f_{\mathrm{cible}}}\right),\qquad \frac{\partial f_n}{\partial\theta}=-\frac{\partial_\theta\operatorname{Im} F}{\partial_f\operatorname{Im} F}\bigg|_{f_n}`)}
 <p>F est l’admittance chargée pour une anche, ou l’impédance série corps–cheminée pour une flûte. La recherche part des modes sans pertes et retient les passages croissants. Un mode très amorti peut disparaître. Pour le premier doigté actuel, f = ${fmt(f)} Hz, k = ${fmt(k*1000,3)} rad/m, δᵥ = ${fmt(Math.sqrt(15.1/(Math.PI*f)),4)} mm et Q ≈ ${fmt(mode.Q,1)}. La température vaut ${fmt(m.temp,1)} °C.</p>
 <p>La calibration minimise la somme des carrés des écarts en cents par moindres carrés amortis. La sensibilité implicite ci-dessus intervient dans le calcul du jacobien. Des paramètres corrélés peuvent fournir des ajustements voisins.</p>`;
}
