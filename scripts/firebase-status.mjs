import {google,project} from "./firebase-admin.mjs";
const root="https://firebaserules.googleapis.com/v1/projects/"+project;
for(const [kind,url] of [["auth","https://identitytoolkit.googleapis.com/admin/v2/projects/"+project+"/config"],["rules",root+"/releases/cloud.firestore"]]){
 try{const d=await google(url);if(kind==="auth")console.log(JSON.stringify({kind,initialized:true,emailPassword:d.signIn?.email?.enabled,passwordRequired:d.signIn?.email?.passwordRequired}));else{const r=await google("https://firebaserules.googleapis.com/v1/"+d.rulesetName);console.log(JSON.stringify({kind,files:r.source?.files?.map(x=>({name:x.name,content:x.content}))}))}}catch(e){console.log(JSON.stringify({kind,status:e.status,error:e.message}))}
}
