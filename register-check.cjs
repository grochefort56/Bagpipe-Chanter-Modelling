const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try {
 const p=await b.newPage({viewport:{width:1380,height:950}});
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});
 const click=id=>p.click("#"+id),tab=i=>click("tab"+i);
 await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href);
 await p.selectOption("#type","7");await tab(5);await click("play1");await click("start");
 const pitch=async()=>p.evaluate(()=>pitchOf(voice.source.buffer.getChannelData(0),voice.source.buffer.sampleRate));
 assert(Math.abs(await pitch()-329.63)<.1);
 await p.selectOption("#register","2");
 console.log(await p.innerText("#freq"),await p.innerText("#actual"));
 assert(Math.abs(await pitch()-329.63)<.1);assert(await p.isVisible("#actual.registerAlert"));
 await p.check("#followMode");
 console.log(await p.innerText("#jetEffective"),await p.innerText("#actual"));
 assert(Math.abs(await pitch()-661.26)<1);assert(!await p.isVisible("#actual.registerAlert"));
 await p.selectOption("#register","1");assert(Math.abs(await pitch()-329.63)<.1);
 await click("hearMode");assert(await p.evaluate(()=>Math.abs(voice.source.frequency.value-329.61)<.01));
 await tab(11);await p.click("#fixedPanel summary");
 for(const k of ["L","a","x0","d2"])await p.check("#lock"+k);
 const dims=()=>p.evaluate(()=>[m.L,m.a,foot(m,m.holes[0].x),m.holes[2].d]);
 const old=await dims();
 await tab(3);await click("copyRow1");await p.selectOption("#note2","14");await p.fill("#mode2","2");await p.fill("#targetHz2","661.26");
 await click("optimizeChart");await p.waitForSelector("#tab0.on");
 assert.deepEqual(await dims(),old);
 assert(await p.evaluate(()=>valid(m)&&m.fixed.a&&m.fixed.L&&m.fixed.x[0]&&m.fixed.d[2]&&m.rows.length===9&&m.rows[2].mode===2&&Math.abs(goal(m,m.rows[2])-661.26)<.01));
 console.log("Locked dimensions",old);
 await tab(3);await p.fill("#offset3","10");await click("optimizeChart");await p.waitForSelector("#tab0.on");
 assert.deepEqual(await dims(),old);assert.equal(await p.evaluate(()=>m.rows[3].offset),10);
 await tab(11);await p.selectOption("#boreMode","manual");await tab(3);await p.fill("#offset3","12");await click("optimizeChart");await p.waitForSelector("#tab0.on");
 assert.deepEqual(await dims(),old);assert.equal(await p.evaluate(()=>m.rows[3].offset),12);
 assert.equal(errors.length,0);console.log("Registre et optimisation OK");
 }finally{await b.close()}
})();
