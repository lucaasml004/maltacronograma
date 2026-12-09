export type AgendaEntry={id:string;date:string;kind:string;time:string;name:string;faction1:string;faction2:string;location:string;radio:string;lane?:number;image?:string;version?:string};
export type CatalogItem={id:string;kind:"event"|"large"|"party";name:string;enabled:boolean};
export const largeTimes=["17:00","19:00","21:00","23:30"];
export const dailyTimes=Array.from({length:14},(_,i)=>String(10+i).padStart(2,"0")+":00").filter(t=>!largeTimes.includes(t));
export const partyTimes=Array.from({length:10},(_,i)=>String(14+i).padStart(2,"0")+":30");
const normalize=(name:string)=>name.trim().toLocaleLowerCase("pt-PT");
export function suggestSchedule(entries:AgendaEntry[],catalog:CatalogItem[],date:string,replace=false,random:()=>number=Math.random){
 const result=entries.filter(e=>!(replace&&e.date===date&&e.kind!=="raid"));
 let added=0,unfilled=0;
 for(const [kind,times] of [["event",dailyTimes],["large",largeTimes],["party",partyTimes]] as const){
  const entryKind=kind==="party"?"party":"event";
  const used=new Set(result.filter(e=>e.date===date&&e.kind===entryKind).map(e=>normalize(e.name)));
  const seen=new Set<string>();const pool=catalog.filter(c=>{const n=normalize(c.name);if(!c.enabled||c.kind!==kind||used.has(n)||seen.has(n))return false;seen.add(n);return true});
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  for(const time of times){if(result.some(e=>e.date===date&&e.kind===entryKind&&e.time===time))continue;const candidate=pool.pop();if(!candidate){unfilled++;continue}
   result.push({id:entryKind+"_"+time.replace(":","")+"_0",date,kind:entryKind,time,name:candidate.name,faction1:"",faction2:"",location:"",radio:"",lane:0,image:""});added++;
  }
 }
 return {entries:result,added,unfilled};
}
