const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try {
 const p=await b.newPage({viewport:{width:1380,height:950}});
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});
 const click=id=>p.click("#"+id),tab=i=>click("tab"+i);
 await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href);
 await click("manual");
 const changed=async(id,value)=>{
  const prior=await p.innerText("#liveNotes");
  assert(prior.includes("Hz"));
  await p.fill("#"+id,value);
  await p.waitForFunction(old=>$("liveNotes").innerText.includes("Hz")&&$("liveNotes").innerText!==old,prior,{timeout:6000});
 };
 const first=await p.evaluate(()=>JSON.stringify(m));
 await changed("customTemp","23");await changed("customTemp","20");
 await changed("insertMM","12");
 await changed("seatD","8");
 await changed("d3","4.1");
 assert.equal(first,await p.evaluate(()=>JSON.stringify(m)));
 await p.click("#edit .primary");
 assert.equal(await p.evaluate(()=>m.holes[3].d),4.1);
 await tab(2);await changed("h_pressure","4.1");
 await tab(3);
 const old=await p.innerText("#predicted1");
 await p.click('[data-i="1"][data-j="1"]');
 assert.notEqual(await p.innerText("#predicted1"),old);
 await p.click('[data-i="1"][data-j="1"]');
 await p.fill("#targetHz1","470");
 const before=await p.evaluate(()=>JSON.stringify(m.holes));
 await click("trim1");
 console.log(await p.innerText("#trimResult"));
 assert.equal(before,await p.evaluate(()=>JSON.stringify(m.holes)));
 await click("acceptTrim");
 assert(await p.evaluate(()=>Math.abs(goal(m,m.rows[1])-470)<.002&&valid(m)));
 assert.notEqual(before,await p.evaluate(()=>JSON.stringify(m.holes)));
 for(const i of [6,7]){
  await p.selectOption("#type",String(i));await tab(4);await click("mouth");
  await p.locator("#model").screenshot({path:"tmp/beak"+i+".png"});
  const [dl]=await Promise.all([p.waitForEvent("download"),click("stl")]);
  await dl.saveAs("output/atelier/"+(i===6?"Tin":"Low")+"-whistle-bec-arrondi.stl");
 }
 assert.equal(errors.length,0);console.log("Mode personnalisé OK");
 }finally{await b.close()}
})();
