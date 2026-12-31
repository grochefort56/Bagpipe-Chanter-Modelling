"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict");
const api=new Function(["physics","engine","acoustics","synthesis","lab"].map(f=>fs.readFileSync(__dirname+"/"+f+".js","utf8")).join("\n")+
 "\nreturn {instrument,detailed,simulate,waveFile,calibrate,measurementModel,rms,signature,pitchOf}")();
(async()=>{
 for(const type of [0,1]){
  const m=api.instrument(type),truth=structuredClone(m);
  const keys=type?["volume","closure"]:["cover"];
  if(type)Object.assign(truth.head,{volume:130,closure:14});else truth.head.cover=37;
  const points=m.rows.map((r,j)=>{
   const p={i:j,temp:21,pressure:type?+(4+j/3).toFixed(2):5,test:j===3};
   p.hz=+api.detailed(api.measurementModel(truth,p),[r])[0].f.toFixed(3);
   return p;
  });
  const result=await api.calibrate(m,points,keys);
  for(const key of keys)assert(Math.abs(result.head[key]-truth.head[key])<.1);
  assert(api.rms(result.after)<.02);
  console.log(type,keys.map(k=>[k,result.head[k]]),"RMS",api.rms(result.before),api.rms(result.after));
  const normal=api.detailed(m),lossless=api.detailed(m,m.rows,{loss:0}),solo=api.detailed(m,m.rows,{mutual:false});
  assert(normal[0].Q<lossless[0].Q);
  assert(Math.abs(normal.at(-2).f-solo.at(-2).f)>.001);
  assert(Math.abs(normal[0].f-solo[0].f)<.001);
  const audio=api.simulate(m,m.rows[0].mask,1);
  assert(audio.output.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
  assert(Math.abs(audio.pitch/normal[0].f-1)<.05);
  console.log("Hz",normal[0].f,audio.pitch);
  if(!type){
   const octave=api.simulate(m,m.rows[0].mask,2,{jet:50},.8);
   assert(Math.abs(octave.pitch/normal[0].f-2)<.1);
  }
  if(process.argv.includes("--examples")){
   fs.mkdirSync("output/laboratoire",{recursive:true});
   const dir="output/laboratoire/";
   fs.writeFileSync(dir+(type?"Bombarde":"Flute")+".wav",Buffer.from(api.waveFile(audio)));
   if(type){
    fs.writeFileSync(dir+"Bombarde-test.json",JSON.stringify({...m,lab:{id:api.signature(m),kind:"reed",points}},null,2));
    fs.writeFileSync(dir+"Mesures-synthetiques.csv","ligne;Hz;temperature_C;pression_kPa;test\r\n"+points.map(p=>[p.i+1,p.hz,p.temp,p.pressure,Number(p.test)].join(";")).join("\r\n"));
   }
  }
 }
})();
