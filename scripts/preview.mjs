import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));
const buildDir=path.join(root,"dist/server"),source=path.join(buildDir,"wrangler.json");
if(!fs.existsSync(source))throw Error("Build the site before previewing.");
const state=path.join(root,".sites-runtime/preview");
fs.mkdirSync(state,{recursive:true});
const release=fs.mkdtempSync(path.join(state,"release-"));
fs.cpSync(buildDir,path.join(release,"server"),{recursive:true});
fs.cpSync(path.join(root,"dist/client"),path.join(release,"client"),{recursive:true});
const config=JSON.parse(fs.readFileSync(source,"utf8"));
config.main=path.resolve(release,"server",path.relative(buildDir,path.resolve(buildDir,config.main)));
config.vars={...config.vars,FIREBASE_LOCAL_SETUP:"true"};
if(config.assets?.directory)config.assets.directory=path.resolve(release,"server",path.relative(buildDir,path.resolve(buildDir,config.assets.directory)));
const target=path.join(state,"wrangler.json");fs.writeFileSync(target,JSON.stringify(config,null,2));
const secrets=path.join(root,".dev.vars");
if(fs.existsSync(secrets))fs.copyFileSync(secrets,path.join(state,".dev.vars"));
const upstreamPort=3100;
const child=spawn(process.execPath,[path.join(root,"node_modules/wrangler/bin/wrangler.js"),"dev","--config",target,"--local","--persist-to",path.join(root,".wrangler/state"),"--ip","127.0.0.1","--inspector-port","0","--port",String(upstreamPort),"--show-interactive-dev-session=false"],{cwd:root,stdio:["ignore","pipe","pipe"]});
let ready=false,closing=false;
const servers=[];
const handler=(req,res)=>{
 if(!ready){res.writeHead(503,{"Content-Type":"text/plain; charset=utf-8","Retry-After":"2"});res.end("A Malta esta a iniciar. Atualiza dentro de instantes.");return}
 const host=req.headers.host||"localhost:3000";
 const headers={...req.headers,host:"127.0.0.1:"+upstreamPort};
 // Rewrite only an origin that genuinely matches this local gateway.
 // Foreign origins are preserved so the application still rejects them.
 if(headers.origin==="http://"+host)headers.origin="http://127.0.0.1:"+upstreamPort;
 const proxy=http.request({hostname:"127.0.0.1",port:upstreamPort,path:req.url,method:req.method,headers},upstream=>{
  const responseHeaders={...upstream.headers};
  if(responseHeaders.location?.startsWith("http://127.0.0.1:"+upstreamPort))responseHeaders.location=responseHeaders.location.replace("http://127.0.0.1:"+upstreamPort,"http://"+host);
  if(req.url==="/"||req.url?.startsWith("/?"))responseHeaders["cache-control"]="no-store";
  res.writeHead(upstream.statusCode||502,responseHeaders);upstream.pipe(res);
 });
 proxy.on("error",()=>{if(!res.headersSent)res.writeHead(502,{"Content-Type":"text/plain; charset=utf-8"});res.end("O servidor esta a reiniciar. Atualiza dentro de instantes.")});
 req.on("aborted",()=>proxy.destroy());req.pipe(proxy);
};
function listen(){
 for(const address of ["127.0.0.1","::1"]){const server=http.createServer(handler);server.on("error",e=>{if(address==="::1"&&e.code==="EAFNOSUPPORT")return;console.error("Local gateway error: "+e.code);shutdown(1)});server.listen(3000,address);servers.push(server)}
 console.log("Malta ready: http://localhost:3000");
}
function output(chunk){const value=chunk.toString();if(value.includes("Ready on")&&!ready){ready=true;listen()}for(const line of value.split("\n"))if(!/FIREBASE|SERVICE_ACCOUNT|API_KEY|PRIVATE KEY/.test(line))process.stdout.write(line+"\n")}
child.stdout.on("data",output);child.stderr.on("data",output);
function shutdown(code=0){if(closing)return;closing=true;servers.forEach(s=>s.close());child.kill();setTimeout(()=>process.exit(code),150).unref()}
child.on("exit",code=>{if(!closing)shutdown(code??1)});
for(const signal of ["SIGINT","SIGTERM"])process.on(signal,()=>shutdown());
