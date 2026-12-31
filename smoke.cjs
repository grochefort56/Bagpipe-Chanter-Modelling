const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const sample=require("path").resolve("output/laboratoire/Flute.wav");
 const b=await chromium.launch({channel:"chrome",headless:true,args:["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--use-file-for-fake-audio-capture="+sample]});
 try {
 const p=await b.newPage({viewport:{width:1366,height:900}});
 p.setDefaultTimeout(12000);
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});
 await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href);
 const click=id=>p.click("#"+id),tab=i=>click("tab"+i);
 const dl=async id=>{const [d]=await Promise.all([p.waitForEvent("download"),click(id)]);assert.equal(await d.failure(),null);return d};
 for(let i=0;i<6;i++){
 await p.selectOption("#type",String(i));console.log(await p.innerText("h1"),await p.innerText("#notice"));
 assert(await p.evaluate(()=>valid(m)));
 }
 await tab(6);await click("remember");await p.reload();await tab(6);assert(await p.isVisible("#load0"));
 await click("head0");assert.equal(await p.inputValue("#kind"),"reed");
 await p.fill("#h_pressure","6");await p.click("#headForm button");
 await tab(6);await click("use0");await p.click(".key");await click("addRow");await p.click("#chart .primary");
 await tab(5);await click("start");await click("key0");console.log(await p.innerText("#freq"));await click("stop");
 await tab(7);await tab(0);await p.selectOption("#type","1");await p.selectOption("#type","0");
 await tab(1);await click("addNode");await p.fill("#stations input:first-child >> nth=0","150");await p.click("#edit .primary");
 assert.equal(await p.evaluate(()=>m.nodes.length),1);
 await tab(1);await p.click("#erg button");await tab(4);await click("mouth");await dl("stl");await dl("cad");
 const pdf=await p.pdf({format:"A4"});console.log("print",pdf.length);
 await tab(6);const file=await dl("json");await p.setInputFiles("#import",await file.path());await p.waitForSelector("#tab0.on");await dl("save");
 await p.click("#effects summary");await p.waitForSelector("#effects tbody");
 await tab(8);await click("mic0");await p.waitForSelector("#mic0:enabled");
 console.log("Micro simulé",await p.inputValue("#hz0"),await p.innerText("#report"));
 await tab(6);await p.setInputFiles("#import","output/laboratoire/Bombarde-test.json");
 await p.waitForSelector("#tab0.on");await tab(8);
 await p.setInputFiles("#csv","output/laboratoire/Mesures-synthetiques.csv");
 await p.check("#fit_closure");await p.click("#bench .primary");
 await p.waitForSelector("#applyFit:enabled");console.log((await p.innerText("#report")).slice(0,200));
 await click("applyFit");assert.equal(await p.evaluate(()=>m.head.closure),14);
 await tab(5);await dl("wav");await tab(6);await click("remember");
 await tab(0);
 for(const i of [6,7,8,3]){
  await p.selectOption("#type",String(i));assert(await p.evaluate(()=>valid(m)));
  await tab(2);await tab(4);
  if(i===6||i===7){await click("mouth");await dl("stl")}
  await tab(7);await tab(8);await tab(0);
 }
 assert.equal(await p.inputValue("#base"),"68");
 const prev=await p.evaluate(()=>[m.L,m.holes[1].x,vents(m)[0].x,evaluate(m)[0].f]);
 await tab(1);await p.check("#fixedShoulder");await p.fill("#length",String(+(prev[0]+5).toFixed(2)));await p.click("#edit .primary");
 const next=await p.evaluate(()=>[m.L,m.holes[1].x,vents(m)[0].x,evaluate(m)[0].f]);
 assert.equal(next[0],prev[0]+5);assert.equal(prev[1],next[1]);assert.equal(prev[2],next[2]);assert.notEqual(prev[3],next[3]);
 await tab(1);await click("drop0");await click("vdrop0");await p.click("#edit .primary");
 assert(await p.evaluate(()=>m.holes.length===7&&!m.vents.length&&m.rows.every(r=>r.mask.length===7)));
 await tab(1);await click("thumb");await click("pairVent");await p.click("#edit .primary");
 assert(await p.evaluate(()=>m.holes[0].angle===180&&vents(m).length===2&&valid(m)));
 assert.equal(errors.length,0);console.log("OK");
 }finally{await b.close()}
})();
