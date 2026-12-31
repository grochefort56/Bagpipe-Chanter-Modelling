"use strict";
function lengthNote(model){
 return `<p class="hint">Corps à tourner · ${fmt(model.L)} mm hors tenon. La longueur acoustique varie avec le doigté, l’excitation et le rayonnement. Pour la coupe du bois, utilise les cotes mécaniques. Voir Physique → Repères et hauteur.</p>`;
}
function wavePrimer(){
 $("physicsBody").innerHTML=`<h2>De la vibration à la note</h2>
 <p>Les lamelles ou le jet entretiennent une oscillation de l’air. Une compression locale fait accélérer les particules voisines. Elles oscillent sur une petite distance tandis que la perturbation se propage à environ ${fmt(speed(m)/1000,1)} m/s à ${m.temp} °C. La vitesse moyenne du souffle est une autre grandeur.</p>
 <h3>Écouter avec les yeux</h3>
 <p>Compare les modes de trois conduits idéaux de même longueur. La courbe représente la pression acoustique signée à un instant de vibration maximale. Un demi-cycle plus tard, son signe s’inverse. Les points sur l’axe marquent les nœuds de pression.</p>
 <div class="row"><label>Conduit<select id="pipeShape"><option>Cylindre ouvert aux deux bouts</option><option>Cylindre fermé à l’entrée</option><option>Cône complet ouvert au pied</option></select></label>
 ${field("Longueur idéale · mm","pipeLength",350,20,3000,1)}${field("Mode n","pipeMode",1,1,6,1)}</div>
 <div id="idealWave" aria-live="polite"></div>
 <h3>Pression, vitesse et débit</h3>
 <p>Pour de petites perturbations autour de l’équilibre, p est la surpression en Pa, u la vitesse axiale en m/s, S la section, U le débit volumique et ρ₀ la masse volumique au repos. Dans un tube rigide sans pertes, la quantité de mouvement et la conservation de la masse donnent, sous l’hypothèse adiabatique</p>
 ${displayMath(String.raw`\rho_0\partial_t u=-\partial_x p,\qquad U=Su
\partial_t p=-\frac{\rho_0 c^2}{S}\partial_x U,\qquad c^2=\left(\frac{\partial P}{\partial\rho}\right)_s`)}
 <p>On élimine U et on obtient l’équation de Webster. Elle suppose une pression pratiquement uniforme sur une section. Cette approximation se dégrade aux hautes fréquences et près des changements brusques de diamètre.</p>
 ${displayMath(String.raw`\frac{1}{c^2}\partial_t^2 p=\frac1S\partial_x(S\partial_x p)
p(x,t)=\Re\{P(x)e^{i\omega t}\},\quad k=\frac{\omega}{c}=\frac{2\pi}{\lambda},\quad \lambda=\frac{c}{f}`)}
 <h3>Comment une onde devient stationnaire</h3>
 <p>Dans un cylindre, les ondes aller et retour se superposent. Une ouverture idéale impose p = 0 et réfléchit la pression avec inversion de signe. Une paroi rigide impose U = 0 et réfléchit la pression en phase. Les trajets qui se renforcent après un aller-retour sélectionnent les résonances.</p>
 ${displayMath(String.raw`P=Ae^{-ikx}+Be^{ikx},\qquad \widehat U=\frac{S}{\rho_0 c}(Ae^{-ikx}-Be^{ikx})
Z_\mathrm{entrée}=\frac{P(0)}{\widehat U(0)},\qquad Z_c=\frac{\rho_0 c}{S}`)}
 <p>Dans le cylindre idéal, un nœud de pression coïncide avec un ventre de vitesse. Deux ouvertures admettent un nombre entier de demi-ondes. Une fermeture et une ouverture admettent un nombre impair de quarts d’onde. Le mode 2 peut donc être à 3 fois la fréquence du mode 1.</p>
 <h3>Pourquoi le cône change la série</h3>
 <p>En prenant x depuis le sommet idéal, S est proportionnelle à x². La grandeur xP suit alors l’équation du cylindre. La pression doit rester finie au sommet, ce qui élimine le terme en cosinus divisé par x.</p>
 ${displayMath(String.raw`(xP)''+k^2(xP)=0,\qquad P=P_0\frac{\sin(kx)}{kx},\qquad P(L)=0\Rightarrow kL=n\pi`)}
 <p>Le cône complet retrouve la série entière. Un chanter possède un sommet tronqué, une anche mobile, des trous et un pavillon rayonnant. Son spectre de résonances peut donc s’écarter de cette série. Un harmonique du son périodique, lui, est par définition un multiple entier du fondamental.</p>
 <p>Dans « Ondes stationnaires », choisis maintenant un doigté réel et repère les changements au droit des trous. « Modèle physique et équations » détaille les pertes et les conditions de raccordement.</p>
 <p><a href="https://www.phys.unsw.edu.au/jw/reprints/Wolfe_AT2018.pdf">Joe Wolfe · Woodwind Acoustics, UNSW</a></p>`;
 function draw(){
  const out=$("idealWave");
  if(!["pipeLength","pipeMode"].every(id=>$(id).validity.valid)){out.textContent="Vérifie la longueur et le numéro entier du mode.";return}
  const j=$("pipeShape").selectedIndex,n=num("pipeMode"),L=num("pipeLength"),q=j===1?n-.5:n,f=q*speed(m)/(2*L);
  const pts=Array.from({length:501},(_,i)=>{
   const a=Math.PI*q*i/500,p=j===0?Math.sin(a):j===1?Math.cos(a):a?Math.sin(a)/a:1;
   return (30+1.4*i)+","+(91-73*p);
  });
  const dots=Array.from({length:n+(j===0)},(_,i)=>`<circle cx="${30+700*(i+[0,.5,1][j])/q}" cy="91" r="4" fill="#b75821"/>`);
  out.innerHTML=`<svg width="100%" viewBox="0 0 760 194" role="img" aria-label="Pression normalisée le long du conduit"><path d="M30 91H730" stroke="#859b92" stroke-dasharray="5 4"/><polyline fill="none" stroke="#117365" stroke-width="3" points="${pts.join(" ")}"/>${dots.join("")}<text x="30" y="188">${["Ouverture","Fermeture","Sommet"][j]}</text><text x="730" y="188" text-anchor="end">Pied ouvert</text></svg>
  <div class="helpResult">Mode ${n} · ${fmt(f)} Hz · λ = ${fmt(speed(m)/f,1)} mm</div>
  ${displayMath(j===1?String.raw`f_n=(2n-1)\frac{c}{4L}`:String.raw`f_n=n\frac{c}{2L}`)}`;
 }
 for(const id of ["pipeShape","pipeMode","pipeLength"])$(id).oninput=draw;
 draw();
}

function heightGuide(){
 const t=m.mount,wood=m.L+(t?.length||0),d=insertion(m),mounted=reed()&&t;
 const f=modesFor(m,m.holes.map(()=>false))(1).f;
 const denom=reed()&&m.a===m.b&&!m.nodes?.length?4:2;
 $("physicsBody").innerHTML=`<h2>Où est le haut du tube ?</h2>
 <p>Pour le tournage, place le zéro au pied, sur la face de sortie. Remonte le long de l’axe. Le calcul de propagation suit l’autre sens, de la tête vers le pied. Un trou à 40 mm du pied d’un corps de 315 mm est donc à 275 mm de son entrée.</p>
 ${mounted?seatDrawing(m):""}
 <h3>Trois longueurs pour le projet actif</h3>
 ${lengthNote(m)}
 ${table(["Grandeur","Valeur","Usage"],[
 ["Bois du corps avec tenon",fmt(wood)+" mm","Du pied au bord supérieur du bois"],
 ["Trajet géométrique",fmt(m.L+tenon(m)+seatAir(m).free+m.head.length+slideLength(m.head))+" mm",reed()?"Du pied à l’amont du tube métallique":"Du pied à la jonction de l’embouchure"],
 ["Longueur acoustique équivalente",Number.isFinite(f)?fmt(speed(m)/(denom*f))+" mm":"—","Mode 1 · trous de jeu fermés · "+fmt(f)+" Hz"]
 ])}
 <p>Pour comparer, on cherche ici le tube idéal qui donnerait la même première résonance avec les évents du projet laissés ouverts. La convention choisie est ${denom===4?"le quart d’onde d’un cylindre à anche":"la demi-onde d’un cône complet ou d’un cylindre ouvert aux deux bouts"}. Cette conversion est un repère. Le moteur calcule la fréquence directement à partir de la perce.</p>
 ${displayMath(String.raw`L_\mathrm{équiv}=\frac{c}{${denom}f_1}`)}
 <p>Le décalage entre bois et longueur acoustique est parfois faible, parfois important. L’air extérieur entraîné à la sortie ajoute de l’inertie. Un trou ouvert déplace en général le nœud de pression vers la tête, sans imposer un zéro parfait à son centre. Un trou fermé garde un petit volume d’air compressible. On ne peut donc pas ajouter une correction fixe à tous les plans.</p>
 <h3>Anche double · du bois aux lamelles</h3>
 <p>Le corps de longueur L꜀ s’arrête à l’épaulement. Le tenon de longueur Lₜ entre dans la souche. Le siège est creusé dans ce tenon sur une profondeur e. Le tube métallique de longueur Lₐ pénètre de d. L’origine acoustique du modèle d’anche se situe à l’entrée du tube métallique, sous les lamelles. La cavité et les lamelles y imposent une charge dynamique. Leur pointe ne sert pas de repère de longueur.</p>
 ${displayMath(String.raw`L_\mathrm{bois}=L_c+L_t,\quad z_\mathrm{fond}=L_\mathrm{bois}-e,\quad z_\mathrm{sortie}=L_\mathrm{bois}-d
L_\mathrm{géom}=L_c+(L_t-e)+(e-d)+L_a=L_\mathrm{bois}+L_a-d`)}
 <p>Exemple avec un corps de 315 mm, un tenon de 20 mm, un siège de 13 mm et un tube de 17 mm. Le bois mesure 335 mm. À fond, le trajet vaut 339 mm. À 12 mm d’insertion, il vaut 340 mm. Compter à nouveau les 13 mm du siège allongerait artificiellement le modèle.</p>
 <h3>Comment régler sans voir le fond du siège ?</h3>
 <p>Trace un repère au ras du siège sur la ligature. Si l’anche reste identique, la variation de hauteur de sa pointe par rapport au même bord donne aussi le déplacement. Une hausse de 0,30 mm donne h = +0,30 mm. Si tu peux mesurer le tube métallique hors du siège H jusqu’à son extrémité amont, d = Lₐ − H. Exclure les lames de cette dernière mesure.</p>
 <p>« Position inconnue » propose comme zéro l’insertion maximale compatible avec le siège et le tube, diminuée de 1 mm ou de la moitié du maximum si celui-ci est inférieur à 2 mm. C’est une hypothèse modifiable. Le bouton « Prendre comme référence » remet le déplacement à zéro sur la position choisie. « Appliquer au projet » conserve le réglage et le zéro. Enregistre ensuite le projet.</p>
 ${displayMath(String.raw`d=d_0-h,\quad \Delta L_\mathrm{géom}=h
f\propto L_\mathrm{eff}^{-1}\Rightarrow \frac{\Delta f}{f}\simeq-\frac{\Delta L_\mathrm{eff}}{L_\mathrm{eff}},\quad \Delta_\mathrm{cents}\simeq-\frac{1200}{\ln 2}\frac{\Delta L_\mathrm{eff}}{L_\mathrm{eff}}`)}
 <p>Remonter l’anche tend à rendre le son plus grave. L’enfoncer tend à le rendre plus aigu. Si 350 mm de longueur effective deviennent 351 mm à partir de 466 Hz, l’approximation donne −1,33 Hz, soit −4,95 cents. Un millimètre mécanique ne produit pas forcément un millimètre acoustique. La section de raccordement et la phase de réflexion changent aussi.</p>
 ${mounted?heightExample(d):""}
 <h3>Traversière irlandaise et whistles</h3>
 <p>Sur la traversière, relève le centre du trou de souffle et la distance du centre au bouchon. Le volume fermé derrière le trou charge la jonction. Sur un tin ou low whistle, le modèle place la jonction au centre de la fenêtre. Si la fenêtre fait 6 mm dans l’axe, le centre se trouve 3 mm plus haut que le biseau. Le canal guide le jet. Sa longueur entière ne s’ajoute pas au résonateur. Mesure la tête depuis son raccord au corps en évitant de compter deux fois l’emboîtement.</p>`;
 if(mounted)$("tryHeight").onclick=()=>navigate(10);
}
function heightExample(d){
 const trial=structuredClone(m),h=d>=.5?.5:-.5;
 trial.mount.insertion=round(d-h);
 const initial=evaluate(m),after=evaluate(trial);
 return `<h3>Essai sur ton projet · ${h>0?"remonter":"enfoncer"} de 0,50 mm</h3>
 <p>Simulation à réglages constants. Compare le grave et l’aigu pour voir si l’octave s’élargit ou se resserre. Cet essai laisse le projet intact.</p>
 ${table(["Doigté","Avant · Hz","Après · Hz","Δ Hz","Δ cents","Δ %"],after.map((r,i)=>[written(m,i)||note(m.base+r.s),fmt(initial[i].f,3),fmt(r.f,3),...errors(r.f,initial[i].f)]))}
 ${btn("tryHeight","Essayer une autre hauteur")}`;
}

function workbenchGuide(){
 $("physicsBody").innerHTML=`<h2>Du relevé au prototype</h2>
 <details open><summary>1 · Relever un instrument existant</summary>
 <p>Dans « Instrument réel », imprime la fiche Highland ou remplis-la directement. Après un relevé papier, reporte les chiffres sur la fiche numérique et exporte le fichier JSON. Importe-le dans « Mesures et calibration ». Le tableur est facultatif. Le CSV du laboratoire sert aux séries de mesures. Le JSON de la fiche transporte aussi la géométrie et les doigtés.</p>
 <p>Note l’identité de l’anche, le ruban éventuel, la position marquée, la température de l’air et la pression. Stabilise l’instrument, isole le chanter des bourdons pour le micro, tiens chaque note sans ornement et répète-la trois fois. Vérifie les sauts d’octave si l’accordeur accroche un harmonique. Conserve les prises dispersées pour juger la répétabilité.</p>
 <p>Mesure la longueur depuis le pied jusqu’à l’épaulement et les centres des trous depuis le même zéro. Relève les diamètres intérieurs à plusieurs stations, surtout aux ruptures de pente. Un diamètre extérieur ne suffit pas à déduire la perce. Les cheminées obliques, ovales ou sous-coupées restent approximées par le modèle radial.</p></details>
 <details><summary>2 · Identifier la gamme, le registre et les bourdons</summary>
 <p>Dans la notation internationale de cet atelier, le chiffre de Ré4 indique l’octave. Le degré 1 est la tonique. Le mode acoustique 1 est la première résonance d’un doigté. Ces trois numéros répondent à des questions différentes.</p>
 <p>Pour un Highland de concert en Si♭, choisis La♭4 (Sol♯4) comme note grave, la gamme écossaise et Low A à 466,16 Hz. Pour un pipe band, mesure ton Low A. Le petit doigt du bas est levé, le pouce et les six autres doigts ferment leurs trous. Les évents restent libres. L’affichage La♯ ou Si♭ est équivalent sur l’accordeur tempéré.</p>
 <p>Les deux ténors visent chacun la moitié du Low A et la basse le quart. Pour un Low A à 480 Hz, cela donne 240 et 120 Hz. Si le ténor est à 241 Hz, son deuxième harmonique à 482 Hz bat deux fois par seconde avec le Low A. Écoute les partiels communs après avoir rétabli les bourdons.</p>
 ${table(["Nom écrit","Harmonique","MacNeill","Égal · cents depuis Low A"],pipeNames.map((name,i)=>[name,ratios.harmonic[i].join("/"),ratios.macneill[i].join("/"),[-200,0,200,400,500,700,900,1000,1200][i]]))}
 <p>Les fractions multiplient le Low A. Le High G à 7/4 vaut 968,83 cents, environ 31 cents sous la septième mineure tempérée. Une aiguille décentrée peut donc être conforme à la cible musicale. Compare aussi les deux Sol séparément.</p>
 <p><a href="https://publish.uwo.ca/~emacphe3/pipes/acoustics/hearscales.html">Comparaison des accords écossais</a> · <a href="https://bagpipe.news/2022/12/27/playing-the-highland-pipes-with-other-instruments-part-two/">Highland et diapason de concert</a></p></details>
 <details><summary>3 · Faire le lien entre fréquence mesurée et cible</summary>
 <p>À La4 = 440 Hz, un La4 à 435 Hz est à −5 Hz, −1,14 % ou −19,79 cents. Doubler les deux fréquences double l’écart en hertz et conserve les cents. Cent cents font un demi-ton tempéré, 1 200 une octave. Le calculateur de l’onglet « Explications du son et de l’accordeur » permet d’essayer tes propres valeurs.</p>
 <p>Pour Ré mineur naturel, les cibles tempérées sont à 0, 200, 300, 500, 700, 800, 1 000 et 1 200 cents de Ré. Pour une tierce pure, Fa vaut 6/5 de Ré, soit 315,64 cents. Saisis seulement la correction de +15,64 cents sur Fa dans « Doigtés » si Ré est inchangé.</p>
 ${toleranceHelp()}</details>
 <details><summary>4 · Calibrer sans déplacer les trous</summary>
 <p>Applique les cotes dans « Perce & trous » sans réaccordage. Enregistre une copie du projet. Compare les fréquences calculées aux prises à température et pression identiques. La comparaison à la gamme répond à une autre question, celle de la justesse musicale.</p>
 <p>Teste une série au zéro, puis une seconde après avoir remonté l’anche de 0,30 mm à pression comparable. Applique la position avant d’ajouter la nouvelle série. Compare les variations par doigté. Si la profondeur initiale est inconnue, garde la même hypothèse pour toutes les séries et note-la. Une ancienne prise garde son insertion même si le projet change ensuite.</p>
 <p>Réserve des notes en validation, dont une aiguë. Ajuste peu de paramètres à la fois. Une cavité plus grande et un trajet plus long peuvent expliquer le même décalage. Un bon ajustement sur une note ne détermine donc pas l’insertion réelle. Si l’erreur baisse sur les prises ajustées et augmente en validation, contrôle la géométrie et les conditions avant de retenir le résultat.</p></details>
 <details><summary>5 · Concevoir la perce, les doigtés et l’ergonomie</summary>
 <p>En mode automatique, une perce droite a un diamètre constant. Une perce conique suit une pente unique, décroissante pour la flûte irlandaise et croissante pour les autres profils. Le choix remplace les stations intermédiaires. Pour garder ces stations, choisis la saisie manuelle. Les projets rouverts depuis la bibliothèque démarrent en mode manuel.</p>
 <p>Pour amorcer la recherche, l’atelier multiplie les diamètres de référence par la racine carrée du rapport entre la fréquence grave nominale du profil et celle demandée, avec un facteur limité entre 0,75 et 1,30. Cette règle empirique donne un point de départ. Le siège, l’embouchure et les évents limitent les diamètres possibles.</p>
 ${displayMath(String.raw`E=\sqrt{\frac{1}{N}\sum_{i=1}^{N}\left(1200\log_2\frac{f_i}{f_{i,\mathrm{cible}}}\right)^2}`)}
 <p>Le calcul compare jusqu’à sept cylindres ou neuf cônes. Chaque essai réajuste le corps et les trous. Parmi les essais situés à 0,5 cent ou moins du minimum de E, il retient les diamètres les plus proches du point de départ en distance logarithmique. Cette recherche locale laisse le timbre et la jouabilité à vérifier sur l’instrument.</p>
 <p>« Calculer un chanter » cherche une géométrie pour une gamme. Il peut déplacer des trous et changer la longueur. Dans « Perce & trous », vérifie les cotes après un changement de longueur, selon que tu souhaites conserver les distances au pied ou à la tête. Une station intermédiaire partage la perce en deux tronçons de pente indépendante. Deux diamètres identiques donnent un cylindre.</p>
 <p>Sur le Highland, distingue sept trous de façade, le pouce à 180° et les deux évents latéraux à ±90°. Les évents participent au rayonnement même au Low G. Après tout ajout ou retrait, contrôle chaque ligne de « Doigtés », du haut vers le pied. Les doigtés fourchus sollicitent aussi les branches en aval du premier trou ouvert. Vérifie la tradition de jeu et le registre de ton instrument avant de réutiliser un modèle de la bibliothèque.</p>
 <p>Un practice, un smallpipe et un Highland peuvent partager des doigtés et avoir des perces et des anches très différentes. Affecte la tête adaptée, puis teste l’écartement sur un gabarit à taille réelle. Une contrainte de portée peut dégrader la justesse optimale. Contrôle aussi la rotation des mains et la place du pouce.</p></details>
 <details><summary>6 · Comparer le son, les ondes et les plans</summary>
 <p>Le calcul fréquentiel localise les résonances. La simulation sonore ajoute une excitation et une évolution temporelle. La pression, la fermeture des lamelles ou le jet peuvent favoriser un autre registre. Les couleurs des ondes stationnaires décrivent le champ intérieur. Un maximum de pression interne ne donne pas directement le niveau sonore au micro.</p>
 <p>Dans « 3D & plans », vérifie l’épaisseur, les diamètres et les raccords. Le PDF sert aux cotes de tournage. La macro FreeCAD génère le corps et le STL concerne l’embouchure compatible. Contrôle la cote d’emboîtement sur une éprouvette et garde une marge de reprise sur les trous. Mesure à nouveau après chaque modification, car plusieurs doigtés peuvent être affectés.</p>
 ${lengthNote(m)}</details>`;
}
