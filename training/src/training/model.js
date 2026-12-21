import { roundState, supersetAt } from './supersets.js';

// Templates are immutable. Each session has its own rows and timing.
export const fresh = () => ({version:1, custom:[], plans:[], history:[], pinned:[], next:{}, selected:null, active:null});
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,10);
export const work = it => it.sets.filter(s=>s.done && !s.warm);
export const total = a => a.items.reduce((z,x)=>z+work(x).length,0);
export const fmt = s => [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');
export const decimal = x => String(x??'').replace('.',',');
export const date = t => {const d=new Date(t);return [d.getDate(),d.getMonth()+1,d.getFullYear()].join('.')};
const keyOf = s => s.trim().toLowerCase().replace(/[\s-]+/g,' ');
const synonyms = new Map([
 ['ojentajapunnerrus taljassa köydellä',206],['reiden koukistus maaten',117],['reiden koukistus istuen',119],
 ['ylätalja istuen v kahvalla',96],['olankohautus käsipainoilla',5],['ojentajapunnerrus taljassa suoralla tangolla',205],
 ['pohjenousu jalkaprässissä',273],['perinteinen maastaveto tangolla',99],['hauiskääntö taljassa köydellä',216],
 ['hauiskääntö käsipainoilla vuorokäsin',223],
 ['penkkipunnerrus käsipainoilla',55],['penkkipunnerrus laitteessa',66],['vipunostot sivulle',18],
 ['pohkeet istuen',279],['takareidet maaten laitteessa',117],['etureidet laitteessa',142],
 ['hauiskääntö käsipainoilla tasatahtiin',224],['jalkaprässi neutraalisti',127],
 ['penkkipunnerrus tangolla',42],['vipunostot sivulle käsipainoilla',18],['vipunosto sivulle käsipainoilla',18],
 ['vinopenkkipunnerrus käsipainoilla',61],['ylätaljaveto v kahvalla',96]
]);
function equipment(it) {
 const s=it.name.toLowerCase();
 if(it.type!=='kg')return it.g==='cardio'?'Muu':'Kehonpaino';
 if(s.includes('talja'))return 'Talja';
 if(s.includes('käsipaino'))return 'Käsipainot';
 if(/smith|laitte|prässi|hack|pec deck|kone/.test(s))return 'Laite';
 if(/tango|tanko|maastaveto/.test(s))return 'Tanko';
 return 'Muu'
}
export function catalog(raw,base){
 const byName=new Map(base.map(e=>[keyOf(e.name),e]));
 const extra=new Map();
 function item(it){
   const key=keyOf(it.name),found=byName.get(key)||base.find(e=>e.id===synonyms.get(key));
   const link=found?.type===it.type&&found?.g===it.g?found:null;
   const id=link?.id??`pdf/${it.g}/${it.type}/${key}`;
   const eq=link?.eq||equipment(it);
   if(!link&&!extra.has(id))extra.set(id,{id,name:it.name,g:it.g,type:it.type,eq,alias:it.alias||''});
   return {...it,id,eq};
 }
 const plans=raw.map(p=>({...p,phases:p.phases.map(phase=>({...phase,days:phase.days.map(d=>({...d,items:d.items.map(item)}))}))}));
 return {plans,exercises:[...base,...extra.values()]};
}
export function position(plan,choice){
 const phase=plan.phases[choice?.phase]?choice.phase:0;
 const day=plan.phases[phase].days[choice?.day]?choice.day:0;
 return {key:plan.key,phase,day}
}
export function advance(plan,selected){
 let {phase,day}=position(plan,selected);
 if(++day>=plan.phases[phase].days.length){day=0;phase++}
 if(phase>=plan.phases.length)return plan.phases.length===1?position(plan):null;
 return {key:plan.key,phase,day}
}
export function fromExercise(e){
 const timed=e.type==='time';
 return {id:e.id,name:e.name,g:e.g,eq:e.eq,type:e.type,n:timed?2:3,lo:timed?30:8,hi:timed?30:12,rest:90};
}
export function target(it,i=0){
 if(it.targets?.[i])return String(it.targets[i]);
 if(!it.lo)return 'MAX';
 return it.lo===it.hi?String(it.lo):`${it.lo}–${it.hi}`;
}
export function prescription(it){
 const times=it.type==='time',list=it.targets?.map(String);
 if(list&&new Set(list).size>1)return list.join(' / ')+(times?' s':'');
 if(times&&it.lo>=60&&it.lo%60===0&&it.hi%60===0)
   return `${it.n} × ${it.lo/60}${it.lo===it.hi?'':'–'+it.hi/60} min`;
 return `${it.n} × ${target(it)}${times&&!/\bs$/i.test(target(it))?' s':''}`
}
function suggested(it,index){
 const t=target(it,index);
 if(/max|amrap/i.test(t))return '';
 if(/^\d+(?:\s*[–-]\s*\d+)?(?:\s*s)?$/.test(t))return parseInt(t,10)||'';
 return it.lo||'';
}
export function previous(history,id,planKey,day,scope='prefer'){
 let fallback;
 for(let i=history.length-1;i>=0;i--){
   const h=history[i],entry=h.items.find(it=>it.id===id&&work(it).length);
   if(!entry)continue;
   const same=h.key===planKey&&h.day===day;
   const view={rows:work(entry),note:entry.note,date:h.date,name:h.name,phaseName:h.phaseName,same};
   if(scope==='all'||same)return view;
   fallback??=view;
 }
 return scope==='same'?undefined:fallback;
}
export function entry(it,a,history){
 const ref=previous(history,it.id,a.key,a.day);
 return {...it,note:'',scope:'prefer',sets:Array.from({length:it.n},(_,i)=>{
   const prior=ref?.rows[i];
   return {w:it.type==='kg'?decimal(prior?.w??ref?.rows[ref.rows.length-1]?.w??''):'0',
     r:String(prior?.r??suggested(it,i)),done:false,warm:false};
 })};
}
export function begin(plan,pos,history,now=Date.now()){
 const phase=plan.phases[pos.phase],day=phase.days[pos.day];
 const a={...pos,planName:plan.name,phaseName:phase.name,name:day.name,start:now,focus:0,end:0};
 return {...a,items:day.items.map(it=>entry(it,a,history))}
}
// Return to the unfinished partner of a superset before leaving the group.
export function nextIndex(a){
 const available=it=>it.sets.some(s=>!s.warm&&!s.done);
 const group=a.items[a.focus].solo?[]:supersetAt(a.items,a.focus);
 for(let n=1;n<group.length;n++){
   const j=group[(group.indexOf(a.focus)+n)%group.length];
   if(available(a.items[j]))return j
 }
 for(let n=1;n<a.items.length;n++){
   const j=(a.focus+n)%a.items.length;
   if(available(a.items[j]))return j
 }
 return -1;
}
export function readNumbers(set,type){
 const r=String(set.r).trim(),w=String(set.w).trim();
 if(!/^\d{1,5}$/.test(r)||Number(r)<1)return null;
 if(type==='kg'&&!/^\d{1,4}([.,]\d{1,3})?$/.test(w))return null;
 return {r:Number(r),w:type==='kg'?Number(w.replace(',','.')):0}
}
export function replaceItem(a,idx,it){
 return {...a,items:a.items.map((row,i)=>i===idx?it:row)}
}
export function check(a,idx,now=Date.now()){
 const it=a.items[a.focus],s=it.sets[idx];
 if(!s.done&&!readNumbers(s,it.type))return null;
 const timerKey=`${a.focus}.${idx}`;
 const sets=it.sets.map((row,j)=>{
   if(j===idx)return {...row,done:!s.done};
   if(!s.warm&&!s.done&&j>idx&&!row.warm&&!row.done&&row.w==='')return {...row,w:s.w};
   return row;
 });
 const next=replaceItem(a,a.focus,{...it,sets});
 if(s.done)return a.timerKey===timerKey?{...next,end:0}:next;
 const group=roundState(a.items,a.focus);
 const rest=group?.pending===idx?group.rest:it.rest;
 return {...next,timerKey,end:rest>0?now+rest*1000:0}
}
// One tap logs exactly one work set. Keep the final exercise visible
// after the last round so the athlete can still undo a mistaken tap.
export function checkRound(a,now=Date.now()){
 const group=roundState(a.items,a.focus);
 if(!group||group.complete||group.turn!==a.focus)return null;
 const next=check(a,group.pending,now);
 if(!next)return null;
 const after=roundState(next.items,a.focus);
 if(after.complete)return next;
 const partner=nextIndex(next);
 const focus=group.members.includes(partner)?partner:a.focus;
 return {...next,focus:roundState(next.items,focus).turn}
}
export function finish(db,plans,now=Date.now()){
 const a=db.active;if(!a||!total(a))return db;
 const items=a.items.map(it=>({
   id:it.id,name:it.name,g:it.g,type:it.type,eq:it.eq,note:it.note,tag:it.tag,
   sets:it.sets.filter(s=>s.done).map(s=>({...s,...readNumbers(s,it.type)}))
 })).filter(it=>it.sets.length);
 const h={key:a.key,planName:a.planName,day:a.day,name:a.name,phase:a.phase,phaseName:a.phaseName,
   date:now,duration:Math.max(0,Math.floor((now-a.start)/1000)),items};
 const plan=plans.find(p=>p.key===a.key);
 const next={...db.next};
 if(plan)next[a.key]=advance(plan,a);
 return {...db,active:null,history:[...db.history,h],next,selected:plan?a.key:db.selected};
}
