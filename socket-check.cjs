const fs=require("node:fs"),assert=require("node:assert/strict"),{chromium}=require("playwright");
const api=new Function(["physics","engine","acoustics","geometry"].map(n=>fs.readFileSync(n+".js","utf8")).join("\n")+";return {instrument,evaluate,whistleSocket,mesh,stl,quickRows}")();
for(const type of [6,7]){
 const m=api.instrument(type),s=api.whistleSocket(m),freq=api.evaluate(m)[0].f;
 const file=()=>Buffer.from(api.stl(api.mesh(m,true)));
 const data=file();
 const edges=new Set();let inside=0;
 const x=m.head.length+m.head.windway+m.head.cut/2;
 for(let j=84;j<data.length;j+=50){
  const vertices=[];
  for(const off of [12,24,36]){
   const [u,y,z]=[0,4,8].map(t=>data.readFloatLE(j+off+t));
   assert(Number.isFinite(u+y+z));
   vertices.push([u,y,z].join(","));
   if(Math.abs(u-x-s.length+.6)<.0001){assert(Math.abs(2*Math.hypot(y,z)-s.inside)<.0001);inside++}
  }
  assert.equal(new Set(vertices).size,3);
  for(let k=0;k<3;k++){
   const a=vertices[k],b=vertices[(k+1)%3];assert(!edges.has(a+"|"+b));
   if(!edges.delete(b+"|"+a))edges.add(a+"|"+b);
  }
 }
 assert(inside>100);assert.equal(edges.size,0);
 const start=api.quickRows(m)[0].f;
 m.head.pull=3;assert(data.equals(file()));const tuned=api.evaluate(m)[0].f;
 assert(tuned<freq&&api.quickRows(m)[0].f<start);
 console.log(type,s.inside,freq,tuned);
 fs.writeFileSync("output/atelier/"+(type===6?"Tin":"Low")+"-whistle-manchon.stl",data);
}
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try {
 const p=await b.newPage({viewport:{width:1380,height:950}});
 const errors=[];p.on("pageerror",e=>{errors.push(e);console.error(e)});
 const click=id=>p.click("#"+id),tab=i=>click("tab"+i);
 await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href);
 await p.selectOption("#type","6");await tab(2);
 await p.fill("#h_fitGap","0.45");await p.fill("#slideTune","3");
 await p.waitForFunction(()=>document.querySelector("#liveNotes").innerText.includes("¢"));
 assert.equal(await p.inputValue("#h_pull"),"3");
 await p.click("#headForm .primary");
 assert(await p.evaluate(()=>valid(m)&&m.head.pull===3&&m.head.fitGap===.45));
 await tab(4);await click("mouth");assert(await p.isEnabled("#stl"));
 await p.locator("#model").screenshot({path:"tmp/socket3d.png"});
 await p.locator("#jointCut").screenshot({path:"tmp/socketCut.png"});
 await tab(3);
 const shape=()=>p.evaluate(()=>JSON.stringify([m.L,m.holes,m.a,m.b]));
 const old=await shape();
 await p.fill("#targetHz0","590");await click("toneGoal0");
 assert.equal(await p.evaluate(()=>voice.source.frequency.value),590);
 await click("toneResult0");assert(await p.evaluate(()=>Math.abs(voice.source.frequency.value-evaluate(m)[0].f)<.001));
 await click("silence");await click("addRow");await click("applyChart");
 assert.equal(await shape(),old);
 await click("addHole");assert(await p.isDisabled("#toneResult0"));
 assert((await p.innerText("#applyChart")).includes("géométrie"));await click("applyChart");
 assert.equal(await p.evaluate(()=>m.holes.length),7);
 assert.equal(errors.length,0);console.log("Manchon et écoute OK");
 }finally{await b.close()}
})();
