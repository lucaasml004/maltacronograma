import {ApiError,adminAuth,authRequest,commit,createAuth,docRoot,listDocs,localSetup,profileFor,readDoc,response,sameOrigin,session,setting,setupAvailable,writeDoc} from "../../../../lib/server/firebase";
export const dynamic="force-dynamic";
const big=["17:00","19:00","21:00","23:30"];
const eventTimes=[...Array.from({length:14},(_,i)=>String(10+i).padStart(2,"0")+":00"),"23:30"];
const partyTimes=Array.from({length:10},(_,i)=>String(14+i).padStart(2,"0")+":30");
const raidTimes=Array.from({length:13},(_,i)=>{const n=1050+i*30;return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")});
function dateValue(value:unknown){if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||Number.isNaN(Date.parse(value+"T12:00:00Z"))||new Date(value+"T12:00:00Z").toISOString().slice(0,10)!==value)throw new ApiError(400,"Data inválida.");return value}
function emailValue(value:unknown){if(typeof value!=="string"||value.length>254||!/^\S+@\S+\.\S+$/.test(value))throw new ApiError(400,"Introduz um e-mail válido.");return value.trim().toLowerCase()}
function passwordValue(value:unknown){if(typeof value!=="string"||value.length<10||value.length>128)throw new ApiError(400,"A palavra-passe deve ter entre 10 e 128 caracteres.");return value}
function text(value:unknown,max=70){if(typeof value!=="string"||!value.trim()||value.length>max)throw new ApiError(400,"Preenche todos os campos com valores válidos.");return value.trim()}
const key=(e:any)=>e.kind+"_"+e.time.replace(":","")+"_"+(e.lane||0);
function validateEntry(e:any,date:string){
 if(!e||!["event","party","raid"].includes(e.kind)||e.date!==date)throw new ApiError(400,"Evento inválido.");
 if(!(e.kind==="event"?eventTimes:e.kind==="party"?partyTimes:raidTimes).includes(e.time))throw new ApiError(400,"Horário inválido.");
 const lane=e.lane||0;if(![0,1].includes(lane)||(e.kind!=="raid"&&lane!==0))throw new ApiError(400,"Vaga inválida.");
 const result:any={id:key(e),date,kind:e.kind,time:e.time,lane,name:"",faction1:"",faction2:"",location:"",radio:"",image:""};
 if(e.kind==="raid"){result.faction1=text(e.faction1);result.faction2=text(e.faction2);result.location=text(e.location);result.radio=text(e.radio,12)}
 else{result.name=text(e.name);if(e.image){if(e.kind!=="event"||!big.includes(e.time)||typeof e.image!=="string"||e.image.length>650000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(e.image))throw new ApiError(400,"A imagem é inválida ou demasiado grande. Usa uma imagem até 450 KB.");result.image=e.image}}
 return result;
}
async function catalogRecord(kind:string,name:string){const normalized=name.trim().toLocaleLowerCase("pt-PT");const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(kind+":"+normalized));const id=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");return {id,kind,name,enabled:true}}
const attempts=new Map<string,{count:number;until:number}>();
function rateLimit(req:Request,email:string){const id=(req.headers.get("cf-connecting-ip")||"local")+":"+email;const old=attempts.get(id);if(old&&old.until>Date.now()&&old.count>=12)throw new ApiError(429,"Demasiadas tentativas. Aguarda alguns minutos.");if(attempts.size>1000)for(const[k,v]of attempts)if(v.until<Date.now())attempts.delete(k);attempts.set(id,{count:old&&old.until>Date.now()?old.count+1:1,until:old&&old.until>Date.now()?old.until:Date.now()+900000})}
async function handle(req:Request){
 try{
 const action=new URL(req.url).pathname.split("/api/malta/")[1];const method=req.method;
 if(method!=="GET")sameOrigin(req);
 if(method==="GET"&&action==="agenda"){const date=dateValue(new URL(req.url).searchParams.get("date"));const docs=await listDocs("days/"+date+"/entries");return response(req,{entries:docs.map((d:any)=>({...d.value,version:d.version}))})}
 if(method==="GET"&&action==="me"){try{const s=await session(req);return response(req,{user:s.user,setup:false},200,s.tokens)}catch(e){if(e instanceof ApiError&&e.status===401)return response(req,{user:null,setup:await setupAvailable(req),setupEmail:localSetup(req)?setting("FIREBASE_OWNER_EMAIL"):""});throw e}}
 const length=Number(req.headers.get("content-length")||0);if(length>5000000)throw new ApiError(413,"As imagens excedem o limite deste pedido.");
 if(method==="POST"&&action==="logout")return response(req,{ok:true},200,null);
 const body=method==="GET"?{}:await req.json() as any;
 if(method==="POST"&&action==="setup"){
  if(!await setupAvailable(req)||!localSetup(req))throw new ApiError(403,"A configuração inicial não está disponível.");
  const email=emailValue(body.email),password=passwordValue(body.password);
  if(email!==setting("FIREBASE_OWNER_EMAIL").trim().toLowerCase())throw new ApiError(403,"Usa o e-mail definido para o administrador principal.");
  let created:any;try{created=await createAuth(email,password)}catch(e){if(!(e instanceof ApiError&&e.status===409))throw e;created=await authRequest("signInWithPassword",{email,password,returnSecureToken:true})}
  const uid=created.localId;const profile={uid,email,events:true,raids:true,disabled:false};
  await commit([writeDoc("system/owner",{uid},null),writeDoc("users/"+uid,profile)]);
  const login=await authRequest("signInWithPassword",{email,password,returnSecureToken:true});return response(req,{user:{...profile,owner:true}},200,{idToken:login.idToken,refreshToken:login.refreshToken});
 }
 if(method==="POST"&&action==="login"){const email=emailValue(body.email);rateLimit(req,email);const login=await authRequest("signInWithPassword",{email,password:body.password,returnSecureToken:true});const user=await profileFor(login.localId);return response(req,{user},200,{idToken:login.idToken,refreshToken:login.refreshToken})}
 const s=await session(req);
 if(action==="catalog"){
  if(!(s.user.owner||s.user.events))throw new ApiError(403,"Sem permissao para gerir nomes de eventos.");
  if(method==="GET"){const items=await listDocs("catalog");return response(req,{items:items.map((d:any)=>d.value)},200,s.tokens)}
  if(method==="POST"){if(!["event","large","party"].includes(body.kind))throw new ApiError(400,"Categoria invalida.");const item=await catalogRecord(body.kind,text(body.name));await commit([writeDoc("catalog/"+item.id,item)]);return response(req,{item},201,s.tokens)}
  if(method==="PATCH"){if(typeof body.id!=="string"||!(/^[a-f0-9]{64}$/).test(body.id)||typeof body.enabled!=="boolean")throw new ApiError(400,"Nome invalido.");const prior=await readDoc("catalog/"+body.id);if(!prior)throw new ApiError(404,"Nome nao encontrado.");const item={...prior.value,enabled:body.enabled};await commit([writeDoc("catalog/"+body.id,item,prior.version)]);return response(req,{item},200,s.tokens)}
 }
 if(action==="users"){
  if(!s.user.owner)throw new ApiError(403,"Só o administrador principal pode gerir acessos.");
  if(method==="GET"){const users=await listDocs("users");return response(req,{users:users.map((d:any)=>({...d.value,owner:d.value.uid===s.user.uid}))},200,s.tokens)}
  if(method==="POST"){
   const email=emailValue(body.email),password=passwordValue(body.password);
   if(typeof body.events!=="boolean"||typeof body.raids!=="boolean"||(!body.events&&!body.raids))throw new ApiError(400,"Seleciona pelo menos uma permissão.");
   const created=await createAuth(email,password);const user={uid:created.localId,email,events:body.events,raids:body.raids,disabled:false};
   await commit([writeDoc("users/"+user.uid,user,null)]);return response(req,{user},201,s.tokens);
  }
  if(method==="PATCH"){
   if(typeof body.uid!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(body.uid)||body.uid===s.user.uid)throw new ApiError(400,"A conta principal não pode ser alterada aqui.");
   const prior=await readDoc("users/"+body.uid);if(!prior)throw new ApiError(404,"Conta não encontrada.");
   if(typeof body.events!=="boolean"||typeof body.raids!=="boolean"||typeof body.disabled!=="boolean")throw new ApiError(400,"Permissões inválidas.");
   const user={...prior.value,events:body.events,raids:body.raids,disabled:body.disabled};
   await commit([writeDoc("users/"+body.uid,user,prior.version)]);await adminAuth("update",{localId:body.uid,disableUser:body.disabled});return response(req,{user},200,s.tokens);
  }
 }
 if(action==="agenda"&&method==="POST"){
  const date=dateValue(body.date);if(!Array.isArray(body.changes)||body.changes.length>60)throw new ApiError(400,"Pedido de alterações inválido.");
  const seen=new Set<string>();const catalogWrites=new Map<string,any>();const writes=[];
  // Só cria nomes novos: reescrever um existente reativava nomes desativados no catálogo.
  const known=new Set((await listDocs("catalog")).map((d:any)=>d.value.id));
  for(const change of body.changes){
   const e=change.entry;const validated=change.remove?validateEntry({...e,name:"remover",faction1:"remover",faction2:"remover",location:"remover",radio:"0",image:""},date):validateEntry(e,date);
   if(!(s.user.owner||(validated.kind==="raid"?s.user.raids:s.user.events)))throw new ApiError(403,"A tua conta não tem permissão para alterar esta secção.");
   const id=key(validated);if(seen.has(id))throw new ApiError(400,"Há horários repetidos.");seen.add(id);
   if(change.version!==null&&typeof change.version!=="string")throw new ApiError(400,"Versão do registo em falta.");
   const path="days/"+date+"/entries/"+id;
   if(change.remove){if(!change.version)throw new ApiError(400,"Não é possível remover um registo sem versão.");writes.push({delete:docRoot()+"/"+path,currentDocument:{updateTime:change.version}})}
   else {writes.push(writeDoc(path,{...validated,updatedBy:s.user.uid,updatedAt:new Date().toISOString()},change.version));if(validated.kind!=="raid"){const item=await catalogRecord(validated.kind==="party"?"party":big.includes(validated.time)?"large":"event",validated.name);if(!known.has(item.id))catalogWrites.set(item.id,writeDoc("catalog/"+item.id,item))}}
  }
  await commit([...writes,...catalogWrites.values()]);const docs=await listDocs("days/"+date+"/entries");return response(req,{entries:docs.map((d:any)=>({...d.value,version:d.version}))},200,s.tokens);
 }
 throw new ApiError(404,"Operação não encontrada.");
 }catch(e){if(e instanceof ApiError)return response(req,{error:e.message},e.status);return response(req,{error:"Não foi possível concluir o pedido. Tenta novamente."},500)}
}
export const GET=handle;
export const POST=handle;
export const PATCH=handle;
