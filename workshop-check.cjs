"use strict";
const fs=require("fs"),assert=require("node:assert/strict");
const api=new Function(["physics","engine","acoustics","synthesis","geometry"].map(f=>fs.readFileSync(f+".js","utf8")).join("\n")+"\nreturn {instrument,simulate,macro,evaluate,stl,mesh,vents}")();
for(const i of [3,6,7,8]){
 const m=api.instrument(i),rows=api.evaluate(m);
 console.log(i,m.L,rows.map(r=>Math.round(r.e)));
 assert(rows.every(r=>Math.abs(r.e)<10));
 if(i===3||i===8){
  assert(m.holes[0].angle===180&&api.vents(m).length===2);
  assert(Math.abs(rows[0].f-api.evaluate({...m,vents:[]})[0].f)>.1);
  assert(Math.abs(rows[0].f-api.evaluate({...m,mount:null})[0].f)>.1);
 }
 const head=i===6||i===7,faces=api.mesh(m,head);
 const edges=new Set();
 for(const [a,b,c] of faces){
  for(const [x,y] of [[a,b],[b,c],[c,a]]){
   const key=x+"|"+y,rev=y+"|"+x;
   assert(!edges.has(key));if(edges.has(rev))edges.delete(rev);else edges.add(key);
  }
 }
 console.log("Faces",faces.length,"unpaired",edges.size);
 assert(!edges.size);
 if(process.argv.includes("--examples")){
  const folder="output/atelier/";
  fs.mkdirSync(folder,{recursive:true});
  const base=folder+({3:"Highland-Sib",6:"Tin-whistle",7:"Low-whistle",8:"Practice"})[i];
  fs.writeFileSync(base+".json",JSON.stringify(m,null,2));
  fs.writeFileSync(base+".FCMacro",api.macro(m));
  if(head)fs.writeFileSync(base+".stl",Buffer.from(api.stl(faces)));
  if(i===8)fs.writeFileSync(base+"-porte-anche.stl",Buffer.from(api.stl(api.mesh(m,true))));
 }
}
