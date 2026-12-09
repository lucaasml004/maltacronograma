import fs from "node:fs";
fs.mkdirSync("public/fonts",{recursive:true});
const url="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,700;1,800&family=DM+Sans:wght@400;500;600;700&display=swap";
const r=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0"}});
if(!r.ok)throw Error("Font stylesheet unavailable.");
let css=await r.text();const sources=[...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map(x=>x[1]))];let i=0;
for(const source of sources){const response=await fetch(source);if(!response.ok)throw Error("Font asset unavailable.");const extension=source.includes(".woff2")?"woff2":source.includes(".woff")?"woff":"ttf";const name="malta-font-"+i+++"."+extension;fs.writeFileSync("public/fonts/"+name,Buffer.from(await response.arrayBuffer()));css=css.replaceAll(source,"/fonts/"+name)}
fs.writeFileSync("public/fonts/fonts.css",css);
console.log("Self-hosted font files: "+sources.length);
