import {execFileSync} from "node:child_process";
const paths=execFileSync("git",["diff","--cached","--name-only","--diff-filter=d","-z"],{encoding:"utf8"}).split("\0").filter(Boolean);
const suspicious=[];
for(const path of paths){
 if(/(^|\/)(\.dev\.vars|\.env)(\.|$)/.test(path)&&!path.endsWith(".example")){suspicious.push(path);continue}
 const b=execFileSync("git",["show",":"+path],{maxBuffer:20*1024*1024});if(b.includes(0))continue;const s=b.toString("utf8");
 if(/-----BEGIN (RSA )?PRIVATE KEY-----/.test(s)||/"private_key"\s*:\s*"[^"]{20}/.test(s)||/art_v2_[a-zA-Z0-9_]{20,}/.test(s)||/gh[pousr]_[A-Za-z0-9]{30,}/.test(s)||/AIza[0-9A-Za-z_-]{35}/.test(s))suspicious.push(path);
}
if(suspicious.length){console.error("Refusing staged files with potential credentials: "+suspicious.join(", "));process.exit(1)}
console.log("Staged credential check passed: "+paths.length+" files; private environment files excluded.");
