const {chromium}=require("playwright"),assert=require("node:assert/strict");
const fs=require("node:fs"),{pathToFileURL}=require("node:url");
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try {
 const p=await b.newPage({viewport:{width:1420,height:1024}});
 p.setDefaultTimeout(9000);
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});
 p.on("requestfailed",r=>console.error("Missing",r.url()));
 const open=file=>p.goto(pathToFileURL(process.cwd()+"/"+file).href);
 await open("output/Fiche-Highland.html");
 await p.pdf({path:"output/pdf/Releve-Highland.pdf",preferCSSPageSize:true,printBackground:true});
 const sample=JSON.parse(fs.readFileSync("output/atelier/Highland-Sib-harmonique.json","utf8"));
 await p.evaluate(m=>{
  for(const [k,v] of Object.entries({L:m.L,a:m.a,b:m.b,w:m.w,tenonL:20,tenonD:11,seatL:13,seatD:7,insertion:12.5,back:18,ventD:5,temp:20,pressure:5}))el(k).value=v;
  m.holes.forEach((h,i)=>{el("x"+i).value=round(m.L-h.x);el("d"+i).value=h.d});
  m.rows.forEach((r,i)=>el("freq"+i+"_1").value=round(goal(m,r)));
  el("freq1_2").value=466.16;
 },sample);
 await p.locator("summary").click();await p.fill("#tuner","442");await p.selectOption("#chromatic","67");await p.click("#copy");
 assert(Math.abs(+(await p.inputValue("#freq1_1"))-442*2**(-2/12))<.001);
 await p.fill("#freq1_1","466.16");
 assert.deepEqual(await p.evaluate(()=>{
  const old=el("insertion").value;el("insertion").value="";
  const trial=buildSurvey();el("insertion").value=old;
  return [trial.mount.estimated,trial.mount.datum,trial.lab.points[0].insertion];
 }),[true,12,12]);
 const [download]=await Promise.all([p.waitForEvent("download"),p.click("#export")]);
 const json=await download.path();
 await open("index.html");await p.click("#tab8");
 await p.setInputFiles("#surveyFile",json);await p.waitForSelector("#hz9");
 assert.equal(await p.evaluate(()=>m.lab.points.length),10);
 assert.deepEqual(await p.evaluate(()=>m.holes),sample.holes);
 assert.equal(await p.evaluate(()=>m.pitch),440);assert(await p.evaluate(()=>insertion(m)===12.5&&m.lab.points.every(t=>t.insertion===12.5)));
 assert.equal(await p.evaluate(()=>m.survey.fields.tuner),"442");
 await p.click("#bench .primary");await p.waitForSelector("#applyFit");
 console.log(await p.innerText("#report"));
 await p.click("#tab7");await p.click("#modelHelp");await p.evaluate(()=>document.fonts.ready);
 assert.equal(await p.locator(".eq").count(),10);
 console.log("KaTeX",await p.locator(".katex-display").count());
 await p.locator(".eq").nth(4).screenshot({path:"tmp/tex.png"});
 assert.equal(errors.length,0);
 }finally{await b.close()}
})();

