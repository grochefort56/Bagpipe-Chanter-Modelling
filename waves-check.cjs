const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try {
 const p=await b.newPage({viewport:{width:1440,height:1100}});
 p.setDefaultTimeout(15000);
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});
 await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href);
 const click=id=>p.click("#"+id),tab=i=>click("tab"+i);
 await p.selectOption("#type","3");
 assert.equal(await p.inputValue("#tuning"),"harmonic");
 const state=()=>p.evaluate(()=>[m.L,m.holes[1].x,vents(m)[0].x,...m.rows.map(r=>goal(m,r))]);
 const before=await state();
 assert(Math.abs(before[3]/before[4]-7/8)<1e-8);
 await p.selectOption("#tuning","macneill");await click("compare");
 const after=await state();assert.deepEqual(before.slice(0,3),after.slice(0,3));assert(Math.abs(after[7]/after[4]-27/20)<1e-8);
 await tab(1);
 assert.equal(+(await p.inputValue("#x1")),+((before[0]-before[1]).toFixed(2)));
 assert.equal(await p.inputValue("#vx0"),"18");
 await p.fill("#length",String(+(before[0]+5).toFixed(2)));await p.click("#edit .primary");
 const next=await state();assert.equal(next[1],+(before[1]+5).toFixed(2));
 await p.selectOption("#tuning","harmonic");await click("retune");await tab(9);
 for(let i=0;i<9;i++){
  await p.selectOption("#waveNote",String(i));await p.waitForSelector("#trace");
  assert(!(await p.getAttribute("#trace","points")).includes("NaN"));
 }
 await p.selectOption("#waveNote","4");await p.selectOption("#waveMode","3");
 await p.locator("#panel").screenshot({path:"tmp/standing.png"});
 await click("animate");await p.waitForTimeout(300);assert(+await p.inputValue("#phase")>0);await click("animate");
 await click("waveKey1");await p.selectOption("#waveType","velocity");await p.selectOption("#waveType","flow");
 await tab(5);await p.check("#drones");await click("start");assert.equal(await p.evaluate(()=>voice.drones.length),3);await click("stop");
 await tab(4);assert((await p.innerText("#panel table")).includes("Pied\t0,00"));
 await tab(0);await p.selectOption("#type","1");await tab(1);const x=await p.inputValue("#x3");await p.click("#edit .primary");await tab(1);assert.equal(x,await p.inputValue("#x3"));
 await tab(9);await p.waitForSelector("#trace");
 assert.equal(errors.length,0);console.log("Waves, drones, foot coordinates OK");
 }finally{await b.close()}
})();
