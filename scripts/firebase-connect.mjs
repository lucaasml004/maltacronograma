import fs from "node:fs";
import crypto from "node:crypto";
const account=JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS||(()=>{throw Error("Set GOOGLE_APPLICATION_CREDENTIALS to the private service account file.")})(),"utf8"));
const b64=x=>Buffer.from(typeof x==="string"?x:JSON.stringify(x)).toString("base64url");
const now=Math.floor(Date.now()/1000),input=b64({alg:"RS256",typ:"JWT"})+"."+b64({iss:account.client_email,scope:"https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/firebase",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600});
const assertion=input+"."+crypto.sign("RSA-SHA256",Buffer.from(input),account.private_key).toString("base64url");
const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})});
const token=await response.json();if(!response.ok)throw Error("Credential verification failed");
export {account};
export async function google(url,method="GET",body){const r=await fetch(url,{method,headers:{Authorization:"Bearer "+token.access_token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});const data=await r.json();if(!r.ok)throw Error("Google "+r.status+": "+(data.error?.message||"Request failed"));return data}
const base="https://firebase.googleapis.com/v1beta1/projects/"+account.project_id;
let apps=await google(base+"/webApps");
if(!apps.apps?.length){const operation=await google(base+"/webApps","POST",{displayName:"Malta Agenda Web"});let done=operation;for(let i=0;i<20&&!done.done;i++){await new Promise(r=>setTimeout(r,1000));done=await google("https://firebase.googleapis.com/v1beta1/"+operation.name)}if(done.error)throw Error(done.error.message);apps=await google(base+"/webApps")}
const cfg=await google(base+"/webApps/"+apps.apps[0].appId+"/config");
if(!cfg.apiKey)throw Error("Web API key missing");
const prior=fs.existsSync(".dev.vars")?fs.readFileSync(".dev.vars","utf8"):"";
const owner=prior.split(/\r?\n/).find(x=>x.startsWith("FIREBASE_OWNER_EMAIL="));
fs.writeFileSync(".dev.vars",["FIREBASE_SERVICE_ACCOUNT_BASE64="+JSON.stringify(Buffer.from(JSON.stringify(account)).toString("base64")),"FIREBASE_API_KEY="+JSON.stringify(cfg.apiKey),"FIREBASE_PROJECT_ID="+JSON.stringify(account.project_id),owner||'FIREBASE_OWNER_EMAIL=""'].join("\n")+"\n");
console.log(JSON.stringify({configured:true,project:account.project_id,app:apps.apps[0].displayName}));
