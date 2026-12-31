"use strict";
// Bounded search over simple bores. Each trial has its own length and hole optimisation.
function boreSeed(model,shape){
 const [,a,b,,,,base]=families[model.type];
 const ratio=Math.sqrt(440*2**((base-69)/12)/goal(model,model.rows[0]));
 const scale=Math.min(1.3,Math.max(.75,ratio));
 const straight=shape==="straight",reverse=a>b;
 let inlet=a*scale;
 if(straight&&reverse)inlet=Math.sqrt(a*b)*scale;
 const head=model.head;
 const minA=Math.max(2,head.kind==="whistle"?head.window/.88+.02:head.kind==="flute"?head.port+.02:2,
  straight?Math.max(0,...(model.vents||[]).map(t=>t.d+.2)):0);
 const maxA=Math.min(35,model.mount?.mouth??35);
 if(minA>maxA)return null;
 inlet=Math.min(maxA,Math.max(minA,inlet));
 const outlet=straight?inlet:a!==b?b*scale:inlet*(head.kind==="reed"?2:1.3);
 return {inlet,outlet,minA,maxA,straight,reverse};
}
async function designBore(model,shape,progress=()=>true,locks={}){
 const seed=boreSeed(model,shape);
 if(!seed)return null;
 const {inlet,outlet,minA,maxA,straight,reverse}=seed;
 const seen=new Set(),results=[];
 const count=straight?7:9;
 const rank=()=>{
  const min=Math.min(...results.map(r=>r.rms));
  return results.filter(r=>r.rms<=min+.5).sort((a,b)=>a.distance-b.distance||a.rms-b.rms)[0];
 };
 for(let i=0;i<count;i++){
  if(!await progress(i+1,count))return null;
  let a=inlet,b=outlet;
  if(straight)a*= [1,.85,1.15,.72,1.28,.93,1.07][i];
  else if(i){
   if(i===5){const best=rank();if(best){seed.inlet=best.model.a;seed.outlet=best.model.b}}
   const step=i<=4?.18:.07;
   a=seed.inlet*(1+step*[1,-1,0,0][(i-1)%4]);
   b=seed.outlet*(1+step*[0,0,1,-1][(i-1)%4]);
  }
  a=round(Math.min(maxA,Math.max(minA,a)));
  b=straight?a:round(Math.max(2,Math.min(45,b)));
  if(locks.a)a=model.a;
  if(locks.b)b=model.b;
  if(straight){
   if(locks.a&&locks.b&&a!==b)continue;
   if(locks.b)a=b;else b=a;
  }
  if(!straight&&(reverse?a-b:b-a)<.2)continue;
  const key=a+"/"+b;
  if(seen.has(key))continue;
  seen.add(key);
  const trial={...structuredClone(model),a,b,nodes:[]};
  if(!compatible(trial.head,trial)||!validMount(trial.mount,trial))continue;
  solve(trial,locks);
  if(!usableDesign(trial,locks))continue;
  const rows=evaluate(trial);
  const rms=Math.sqrt(rows.reduce((sum,r)=>sum+r.e*r.e,0)/rows.length);
  if(!Number.isFinite(rms))continue;
  results.push({model:trial,rms,rows,distance:Math.hypot(Math.log(a/inlet),Math.log(b/outlet))});
 }
 const winner=rank();
 return winner?{...winner,count:results.length,variants:[winner,...results.filter(r=>r!==winner).sort((a,b)=>a.rms-b.rms)]}:null;
}
function geometryControls(){
 const auto=$("boreMode").value==="auto";
 for(const key of ["a","b"]){
  $(key).disabled=auto;
  $(key).parentElement.hidden=auto;
 }
 $("boreShape").parentElement.hidden=!auto;
 $("fixedBore").hidden=!auto;
 for(const k of ["a","b"])$("fixed"+k).disabled=!auto||!$("lock"+k).checked;
 const straight=$("boreShape").value==="straight";
 $("boreHelp").textContent=auto?
  (straight?"Même diamètre intérieur sur toute la longueur. ":families[m.type][1]>families[m.type][2]?"La perce se resserre vers le pied. ":"La perce s’élargit vers le pied. ")+
  "Le calcul compare plusieurs diamètres avec la tête et les évents actuels."+
  (m.nodes.length?" Ce choix remplace les stations intermédiaires de la perce. Enregistre une copie pour les conserver.":""):
  "Les diamètres saisis et les éventuelles stations intermédiaires sont conservés. Modifie ces stations dans « Perce & trous ».";
}
async function runBoreSearch(model,locks){
 const dialog=$("searchDialog");
 dialog.oncancel=()=>{dialog.returnValue='cancel'};
 dialog.showModal();
 try{
  return await designBore(model,$("boreShape").value,async(i,n)=>{
   $("searchStatus").textContent="Profil "+i+" sur "+n+" · Ajustement de la longueur et des trous";
   $("searchProgress").max=n;$("searchProgress").value=i;
   await new Promise(resolve=>setTimeout(resolve,30));
   return dialog.open;
  },locks);
 }finally{
  if(dialog.open)dialog.close();
 }
}
