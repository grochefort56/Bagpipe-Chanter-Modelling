const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try {
 const p=await b.newPage({viewport:{width:1366,height:960}});
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});
 await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href);
 await p.click("#newStart");
 const submit=()=>p.click("#settings .primary");
 const tab=()=>p.click("#tab11");
 assert(!await p.isVisible("#a"));
 await submit();await p.click("#searchDialog button");await p.waitForSelector("#searchDialog",{state:"hidden"});
 assert.equal(await p.evaluate(()=>m.a),4);
 for(const [type,shape] of [[3,"cone"],[3,"straight"],[0,"cone"],[6,"straight"],[1,"cone"],[8,"straight"]]){
  await tab();await p.selectOption("#type",String(type));
  await p.selectOption("#boreShape",shape);
  await submit();await p.waitForSelector("#searchDialog",{state:"hidden"});
  console.log(type,shape,await p.innerText("#notice"),await p.locator("#panel .helpResult").first().innerText({timeout:2000}));
  assert(await p.evaluate(shape=>valid(m)&&!m.nodes.length&&(m.a===m.b)===(shape==="straight"),shape));
 }
 await tab();await p.selectOption("#boreMode","manual");await p.fill("#a","5.4");await submit();
 assert.equal(await p.evaluate(()=>m.a),5.4);
 assert.equal(errors.length,0);
 }finally{await b.close()}
})();
