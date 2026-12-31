const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try {
 const p=await b.newPage({viewport:{width:1380,height:950}});
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});
 const click=id=>p.click("#"+id),tab=i=>click("tab"+i);
 await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href);
 await p.selectOption("#type","7");await tab(8);
 for(const [j,u] of [10,20,30,40].entries()){
  await p.fill("#flowP"+j,String(5*u+.7*u*u));
  await p.fill("#flowQ"+j,(.06*12*1.3*u).toFixed(2));
 }
 await p.click("#flowForm button:not([type])");
 console.log(await p.innerText("#flowReport"));
 assert(await p.evaluate(()=>Math.abs(windLaw(m.head).a-5)<1e-6&&Math.abs(windLaw(m.head).b-.7)<1e-6&&valid(m)));
 await click("hearFlow");await p.fill("#mouthPa","1320");await p.press("#mouthPa","Tab");
 assert.equal(await p.inputValue("#jet"),"40");
 await p.fill("#rise","26");await p.press("#rise","Tab");await click("play7");await click("start");
 console.log(await p.innerText("#actual"),await p.innerText("#flowEstimate"));
 assert(!(await p.innerText("#flowEstimate")).includes("hors plage"));
 const freq=await p.innerText("#freq"),sp=await p.innerText("#timbre");
 await p.fill("#micAngle","0");await p.press("#micAngle","Tab");
 assert.equal(freq,await p.innerText("#freq"));assert.notEqual(sp,await p.innerText("#timbre"));
 await click("stop");
 await p.fill("#scanCount","3");await click("scanStart");
 await p.waitForFunction(()=>document.querySelector("#scanProgress").innerText.includes("Terminé"));
 assert(await p.evaluate(()=>m.jet.rise===26&&valid(m)));
 await tab(6);await click("remember");await p.reload();await tab(6);await click("load0");
 assert(await p.evaluate(()=>windLaw(m.head).calibrated&&m.micAngle===0&&m.jet.rise===26));
 await tab(7);await click("jetHelp");assert(await p.locator("#physicsBody .katex-display").count()>=5);
 await tab(1);const holes=await p.evaluate(()=>JSON.stringify(m.holes));
 await p.click("#edit .primary");assert.equal(holes,await p.evaluate(()=>JSON.stringify(m.holes)));
 assert.equal(errors.length,0);console.log("Pression, calibration, rayonnement OK");
 }finally{await b.close()}
})();
