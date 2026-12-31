const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try {
 const p=await b.newPage({viewport:{width:1380,height:950}});
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});
 const click=id=>p.click("#"+id),tab=i=>click("tab"+i);
 await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href);
 await p.selectOption("#type","7");await tab(5);await p.selectOption("#scanRow","7");
 const sweep=async(lo,hi,n)=>{
  for(const [id,val] of Object.entries({scanLo:lo,scanHi:hi,scanCount:n}))await p.fill("#"+id,String(val));
  await click("scanStart");
  await p.waitForFunction(()=>document.getElementById("scanProgress").innerText.includes("Terminé"),null,{timeout:100000});
  assert.equal(await p.locator(".drivePoint").count(),n);
  console.log(await p.innerText("#scanJumps"));
 };
 await sweep(10,60,26);
 await p.locator("#scanPlot").screenshot({path:"tmp/register-graph.png"});
 await p.click('.drivePoint[data-index="5"]');
 console.log(await p.innerText("#actual"));assert((await p.innerText("#actual")).includes("1507"));
 await click("scanBest");
 console.log(await p.innerText("#scanReadout"),await p.innerText("#timbre"));
 const pitch=await p.evaluate(()=>pitchOf(voice.source.buffer.getChannelData(0),48000));
 assert(Math.abs(pitch-589.27)<1);
 await click("pureDetected");assert(Math.abs(await p.evaluate(()=>voice.source.frequency.value)-pitch)<.01);
 const [d]=await Promise.all([p.waitForEvent("download"),click("scanCSV")]);
 await d.saveAs("output/laboratoire/Low-whistle-Re5.csv");
 await click("stop");await p.selectOption("#scanRow","1");assert.equal(await p.locator(".drivePoint").count(),0);
 await p.selectOption("#scanRow","7");assert.equal(await p.locator(".drivePoint").count(),26);
 await p.selectOption("#type","3");await tab(5);
 await sweep(3,12,4);
 assert((await p.locator(".drivePoint").last().getAttribute("aria-label")).includes("fermée"));
 await click("scanStart");await click("scanCancel");assert((await p.innerText("#scanProgress")).includes("Interrompu"));
 assert.equal(errors.length,0);console.log("Courbes OK");
 }finally{await b.close()}
})();
