import {google,project,ownerEmail} from "./firebase-admin.mjs";
try{await google("https://identitytoolkit.googleapis.com/admin/v2/projects/"+project+"/config")}catch(e){if(e.status===404){console.log(JSON.stringify({created:false,reason:"AUTH_NOT_INITIALIZED",message:"Enable Email/Password in Firebase Authentication first."}));process.exit(2)}throw e}
function readHidden(){return new Promise(resolve=>{let input="";if(process.stdin.isTTY)process.stdin.setRawMode(true);process.stdin.setEncoding("utf8");process.stdin.resume();const receive=chunk=>{input+=chunk;let value;try{value=JSON.parse(input.trim())}catch{return}if(process.stdin.isTTY)process.stdin.setRawMode(false);process.stdin.off("data",receive);process.stdin.pause();resolve(value)};process.stdin.on("data",receive);console.log("Ready for owner credentials on stdin (input is hidden).")})}
const values=await readHidden();
try{
 const email=values.email.toLowerCase(),password=values.password;
 if(email!==ownerEmail||typeof password!=="string"||password.length<10)throw Error("Invalid owner input.");
 const prefix="projects/"+project+"/databases/(default)/documents";
 let owner=null;try{const d=await google("https://firestore.googleapis.com/v1/"+prefix+"/system/owner");owner=JSON.parse(d.fields.json.stringValue)}catch(e){if(e.status!==404)throw e}
 let user;
 try{user=await google("https://identitytoolkit.googleapis.com/v1/projects/"+project+"/accounts","POST",{email,password})}
 catch(e){if(!e.message.includes("EMAIL_EXISTS"))throw e;const lookup=await google("https://identitytoolkit.googleapis.com/v1/projects/"+project+"/accounts:lookup","POST",{email:[email]});user=lookup.users?.[0];if(!user)throw Error("Existing account lookup failed.");if(owner&&owner.uid!==user.localId)throw Error("Another principal administrator is already configured.");await google("https://identitytoolkit.googleapis.com/v1/projects/"+project+"/accounts:update","POST",{localId:user.localId,password,disableUser:false})}
 if(owner&&owner.uid!==user.localId)throw Error("Another principal administrator is already configured.");
 const profile={uid:user.localId,email,events:true,raids:true,disabled:false};
 const write=(path,data,create=false)=>({update:{name:prefix+"/"+path,fields:{json:{stringValue:JSON.stringify(data)}}},...(create?{currentDocument:{exists:false}}:{})});
 await google("https://firestore.googleapis.com/v1/"+prefix+":commit","POST",{writes:[...(owner?[]:[write("system/owner",{uid:user.localId},true)]),write("users/"+user.localId,profile)]});
 values.password="";console.log(JSON.stringify({created:true,email,role:"principal"}));
}catch(e){values.password="";console.log(JSON.stringify({created:false,error:e.message.includes("CONFIGURATION_NOT_FOUND")?"Firebase Authentication is not initialized. Enable Email/Password in the Firebase Console.":e.message}));process.exitCode=1}
