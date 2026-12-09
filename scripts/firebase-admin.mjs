import fs from "node:fs";
import crypto from "node:crypto";
const local=fs.readFileSync(new URL("../.dev.vars",import.meta.url),"utf8");
const env=Object.fromEntries(local.split(/\r?\n/).filter(Boolean).map(line=>{const i=line.indexOf("=");const value=line.slice(i+1);return [line.slice(0,i),value.startsWith('"')?JSON.parse(value):value]}));
export const account=env.FIREBASE_SERVICE_ACCOUNT_BASE64?JSON.parse(Buffer.from(env.FIREBASE_SERVICE_ACCOUNT_BASE64,"base64").toString("utf8")):JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
export const project=account.project_id;
export const ownerEmail=env.FIREBASE_OWNER_EMAIL||"";
const b64=x=>Buffer.from(typeof x==="string"?x:JSON.stringify(x)).toString("base64url");
const now=Math.floor(Date.now()/1000),input=b64({alg:"RS256",typ:"JWT"})+"."+b64({iss:account.client_email,scope:"https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/firebase",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600});
const assertion=input+"."+crypto.sign("RSA-SHA256",Buffer.from(input),account.private_key).toString("base64url");
const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})});
const token=await r.json();if(!r.ok)throw Error("Firebase credential verification failed.");
export async function google(url,method="GET",body){const r=await fetch(url,{method,headers:{Authorization:"Bearer "+token.access_token,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();if(!r.ok){const e=new Error(d.error?.message||"Google request failed");e.status=r.status;throw e}return d}
