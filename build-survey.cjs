// Portable version for field measurements without network access.
const fs=require("node:fs");
const read=file=>fs.readFileSync(file,"utf8");
const out=read("fiche.html").replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>"<script>\n"+read(file)+"\n</script>")
 .replace('<a href="index.html">Ouvrir Atelier Chanter</a>',"<strong>Relevé Highland · hors ligne</strong>");
fs.mkdirSync("output/pdf",{recursive:true});
fs.writeFileSync("output/Fiche-Highland.html",out);
