import {google,project} from "./firebase-admin.mjs";
import crypto from "node:crypto";
import assert from "node:assert/strict";
const root="https://firestore.googleapis.com/v1/projects/"+project+"/databases/(default)/documents";
// Data aleatória por execução: a API guarda cada dia em cache 20 s e este teste escreve direto no Firestore.
const id="qa_"+crypto.randomUUID().replaceAll("-",""),paths=[];const randomDate=()=>"2098-"+String(1+crypto.randomInt(12)).padStart(2,"0")+"-"+String(1+crypto.randomInt(28)).padStart(2,"0");
const write=(path,data,version)=>({update:{name:"projects/"+project+"/databases/(default)/documents/"+path,fields:{json:{stringValue:JSON.stringify(data)}}},currentDocument:version?{updateTime:version}:{exists:false}});
const commit=writes=>google(root+":commit","POST",{writes});
try{
 const path="_diagnostics/"+id;paths.push(path);
 await commit([write(path,{test:true,stage:"created"})]);const created=await google(root+"/"+path);assert.equal(JSON.parse(created.fields.json.stringValue).stage,"created");
 await commit([write(path,{test:true,stage:"updated"},created.updateTime)]);const updated=await google(root+"/"+path);assert.equal(JSON.parse(updated.fields.json.stringValue).stage,"updated");
 let conflict=false;try{await commit([write(path,{test:true,stage:"stale"},created.updateTime)])}catch(e){conflict=[409,412].includes(e.status)||(e.status===400&&/precondition|constraint|update.time|stored version/i.test(e.message))}assert.equal(conflict,true);
 console.log("PASS: create, read, update and concurrent-write protection in Firestore.");
 for(const kind of ["event","party"]){const date=randomDate();const name="QA "+id+" "+kind,p="days/"+date+"/entries/"+id+"_"+kind;paths.push(p);await commit([write(p,{id:id+"_"+kind,date,kind,time:kind==="event"?"10:00":"14:30",name,lane:0,faction1:"",faction2:"",location:"",radio:"",image:""})]);const r=await fetch("http://127.0.0.1:3000/api/malta/agenda?date="+date);assert.equal(r.status,200);assert.ok((await r.json()).entries.some(e=>e.name===name))}
 console.log("PASS: events and parties persisted in Firestore and visible through the public site API.");
 const anon=await fetch(root+"/users");assert.equal(anon.status,403);console.log("PASS: direct public database access is blocked.");
}finally{for(const path of paths){await google(root+"/"+path,"DELETE")}for(const path of paths){let absent=false;try{await google(root+"/"+path)}catch(e){absent=e.status===404}assert.equal(absent,true)}console.log("PASS: all temporary diagnostic data removed.");}
