// Input is plain text from the device's PDF reader. Never execute embedded PDF content.
import { catalog, uid } from './model.js';
import { exerciseName, library } from './movements.js';
import { numberedDay } from './numberedPdf.js';

const letters = /[a-zåäö]/i;
const tagPrefix = /^([a-zA-Z]\d{1,2}|\d{1,2}[a-zA-Z]|[A-Z])(?:\s*[.):\-]\s*|\s+|$)/;
const tagOnly = /^(?:[A-Z]\d{0,2}|\d{1,2}[A-Z])[.):]?$/;
const week = /^(?:(?:viikko|viikot|vko|weeks?|jakso|block|phase)\s*(\d{1,3}(?:-\d{1,3})?)(?:\s*[:-]\s*(.+))?|(\d{1,3}(?:-\d{1,3})?)\s*(?:vk|vko|weeks?))$/i;
const heading = /^(?:(?:treeni|treenipäivä|päivä|harjoitus|day|workout|session)(?:\s*[:#]?\s*(?:\d{1,2}|[a-z]))?(?:\s|[.:\-–]|$)|(?:maanantai|tiistai|keskiviikko|torstai|perjantai|lauantai|sunnuntai|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\b|:)|[A-Z]\s*[-:]\s*[A-Za-zÄÖÅäöå])/i;
const bodyDay = /^(?:rinta|selkä|yläselkä|jalat|olkapäät|takareidet|etureidet|ylävartalo|alavartalo|kädet|koko keho|push|pull|legs|upper|lower|full body|chest|back|shoulders|arms|core)(?:\s+(?:[ab]|\d+)|\s*[,\/+&·-].*|\s+(?:and|ja)\s+.*)?$/i;
const norm = s => s.trim().toLowerCase().replace(/[\s-]+/g,' ');
const values = raw => raw.split('-').map(Number);
const clean = line => line.normalize('NFKC').replace(/[\u00ad\u200b]/g,'').replace(/[−–—‑]/g,'-')
  .replace(/[|•▪·\t]/g,' ').replace(/\s+/g,' ').trim().replace(/^\s*[-*]\s+/,'')
  .replace(/^(\d+)[.)]\s+(?!vko)/i,'').replace(/(\d)\s*-\s*(?=\d)/g,'$1-')
  .replace(/^([A-Z])\s+(\d{1,2})\s+(?=[A-Za-zÄÖÅäöå]{2})/,'$1$2 ');
const tableTitle = line => /\b(?:sarjat|sets|liike|exercise)\b/i.test(line) &&
  /\b(?:toistot|reps|sets|sarjat|tempo|palautus|rest)\b/i.test(line);
const tableStop = /^(?:tehokeinot|vaihtoehtoliikkeet|tarvittava liikepankki|liikepankki|viikko tehokeino|ohjeita|[a-z]\d{0,2}\s*:\s*[A-ZÄÅÖ][a-zäåö]{3,}\s+(?:ensin|liike|liikke|noin|sitten|tässä))/i;
const setPattern = /^(.*?)\s*(\d{1,2}(?:-\d{1,2})?)\s*(?:sarjaa?\s*)?[x×✕*]\s*(\d{1,4}(?:-\d{1,4})?|max|amrap)(?![\dXx])/i;
const columnPattern = /^(?:(.+?)\s+)?(\d{1,2}(?:-\d{1,2})?)\s+(\d{1,3}(?:-\d{1,3}|(?:\+\d{1,3})+|x\d{1,3})?|max|amrap)(?!\d)/i;
const loadUnit = /^(?:\s*)(min(?:ute[st]?|uuttia)?|sek(?:untia)?|sec(?:onds?)?|s)\b/i;
const tempoCode = /^(?:([0-9X]{4}|-)\s+)(?=\d{1,3}[+*]?(?:\s|$)|-(?:\s|$))/i;

function muscle(name) {
  const hints = [
    ['ca',/pohj|calf|calves|päkiä/], ['ab',/vats|crunch|lankku|plank|core|kylki/],
    ['tr',/ojentaj|dip[sp]|tricep|pushdown|ranskalai/], ['ha',/takareis|takareid|koukistus|leg curl|romanian|suorinjaloin/],
    ['bi',/hauis|hauik|curl|hammer|bicep|scott/], ['sh',/olkap|pysty|vipunosto(t)? sivu|shoulder|lateral|deltoid|face ?pull|etunosto/],
    ['ch',/rinta|rinnal|penkki|fly|bench|chest|punnerrus|push.up/],
    ['gl',/pakara|thrust|glute|lantionnosto/], ['qu',/jalkap|kyyk|etu(reisi|reid)|leg press|leg extension|squat|lunge|askel/],
    ['cardio',/juoks|kävely|hölkkä|aerob|pyörä|running|treadmill|cycling|cardio|lämmittely|verryttely|warm up|cool down/],
    ['ba',/soutu|selkä|veto|leuan|ylätalja|pulldown|pull.up|row|deadlift/]
  ];
  return hints.find(([,re])=>re.test(norm(name)))?.[0] || '';
}

function names(exercises) {
  const names = new Map();
  for (const e of exercises) {
    for (const key of [e.name, exerciseName(e,'en')]) {
      if (key && !names.has(norm(key))) names.set(norm(key),e);
    }
  }
  return names;
}

function readRow(line, table) {
  if (line.length>280) return null;
  const cardio=line.match(/^(\d{1,3})\s*min(?:utes?|uuttia)?\s+((?:alku|loppu)?cardio|(?:alku)?lämmittely|loppuverryttely|warm[ -]?up|cool[ -]?down)\b\s*(.*)$/i);
  if(cardio && Number(cardio[1])>0 && Number(cardio[1])<=166) {
    const seconds=Number(cardio[1])*60;
    return {name:cardio[2],tag:'',n:1,lo:seconds,hi:seconds,timed:true,rest:0,hint:cardio[3].slice(0,160)};
  }
  const prefix = line.match(tagPrefix);
  const tag = prefix?.[1].toUpperCase() || '';
  const row = line.slice(prefix?.[0].length || 0).trim();
  const source = row.replace(/(\d+)\s*[x×]\s*(?=sek\b|s\b|sec\b)/i,'$1 x max ');
  const columns = source.replace(/(\d)\s*[x×]\s*(\d)/gi,'$1x$2');
  const simple = source.match(setPattern);
  // A tempo such as 31X1 is not 31 sets. Prefer the sets / reps columns in a table.
  const col = columns.match(columnPattern);
  const useColumns = col && (!simple || (table && !/^\s*[x×]/i.test(columns.slice(col[0].length)) &&
    (/\s[0-9X]{4}(?:\s|$)/i.test(columns) || /^\d+x\d+$/i.test(col[3]))));
  const match = useColumns ? col : simple;
  if (!match || (!table && !tag && !simple && !/\s\d+\s\d+(?:-\d+)?$/.test(row))) return null;
  let name = (match[1] || '').replace(/\s*[:,-]$/,'').replace(/([a-zäöå])-\s+([a-zäöå])/g,'$1$2').trim();
  if ((name && !letters.test(name)) || name.length>110 || (!name && !tag)) return null;
  if (/^(?:tempo|palautus|rest|toistot|sarjat|viikko|vko\b|kg\b|reps|sets|sivu|page\b)/i.test(name)) return null;
  const [n,maxSets=n] = values(match[2]);
  if (n<1 || maxSets<n || maxSets>99) return null;
  const tail = (useColumns?columns:source).slice(match[0].length).trim();
  const unit = tail.match(loadUnit);
  let extra = tail.slice(unit?.[0].length || 0).trim().replace(/^(?:reps?|toistoa)\b/i,'').trim();
  const tempo = extra.match(tempoCode);
  if (tempo) extra = extra.slice(tempo[0].length);
  const pause = extra.match(/^(?:[,;/(-]\s*)?(?:(?:pal(?:\.|autus)?|tauko|lepo|rest)\s*:?\s*)?(\d{1,4}\+?(?:-\d{1,4})?|[-])\s*(min|s(?:ec|ek)?)?(?![\dA-Za-z])/i);
  const rest = !pause || pause[1]==='-' ? 0 : parseInt(pause[1],10) * (pause[2]?.toLowerCase()==='min'?60:1);
  const reps = match[3].toLowerCase();
  const timed = !!unit, scale = /^min/i.test(unit?.[1]||'')?60:1;
  const compound = /[+x]/i.test(reps);
  const [lo,hi=lo] = /^(max|amrap)$/i.test(reps) ? [0] : values(reps.split(/[+x]/)[0]).map(x=>x*scale);
  if (hi>9999 || hi<lo || rest>9999 || (lo===0 && /^\d/.test(reps))) return null;
  const hints = [];
  if (n!==maxSets) hints.push(match[2]+' × '+reps);
  if (compound) hints.push(reps);
  if (tempo && tempo[1]!=='-') hints.push('Tempo '+tempo[1].toUpperCase());
  if (pause && /[-+]/.test(pause[1]) && rest) hints.push(pause[1]+' '+(pause[2]||'s'));
  return {name,tag,n,lo,hi,rest,timed,hint:hints.join(' · '),review:compound||maxSets!==n||!pause};
}

function isFragment(line) {
  return line.length<=70 && letters.test(line) && !/[\d:*]|https?|^[(-]|^(?:liike|pal\.|tempo|toistot|sarjat|tehok|vko|noin|kg\b)/i.test(line) &&
    !heading.test(line) && !tableStop.test(line) && !bodyDay.test(line) && !tagOnly.test(line);
}
const joinName = (a,b) => a.endsWith('-')?a.slice(0,-1)+b:[a,b].filter(Boolean).join(' ');

// Some PDF exports put the movement name above and below the numeric row.
function tableRows(lines) {
  return lines.map((line,i)=>{
    if(line.length>280) return line;
    // Some programs print the name in the middle of several week-specific
    // prescriptions and put the rest duration only on the name's line.
    const split=line.match(/^([A-Z]\d?)\s+(.+?)\s+(?:([\dX]{4}|-)\s+)?(\d{1,3})\+?\s+[-*]$/i);
    if(split && !/\s\d/.test(split[2])) {
      // One name can sit between two prescriptions, e.g. three cluster
      // sets followed by one straight set. Preserve each individual target.
      const block=/^(\d{1,2})\s+(\d+(?:\+\d+)*)\s+([0-9X]{4})$/i;
      const parts=[lines[i-1],lines[i+1]].map(s=>s?.match(block));
      if(parts.every(Boolean)){
        const n=parts.reduce((sum,r)=>sum+Number(r[1]),0);
        if(n>0 && n<=99 && parts.every(r=>Number(r[1])>0)){
          const targets=parts.flatMap(r=>Array(Number(r[1])).fill(r[2]));
          const hint=parts.map(r=>r[1]+' × '+r[2]+' ('+r[3]+')').join(' · ');
          return {tag:split[1],name:split[2],rest:Number(split[4]),n,lo:0,hi:0,targets,hint,review:true};
        }
      }
      const byWeek={};
      for (const step of [-1,1]) {
        for(let j=i+step;lines[j] && Math.abs(i-j)<=16;j+=step){
          const w=lines[j].match(/^(\d+)\.?\s*vko\s*:\s*(\d+)\s*[x×]\s*(\d+)(?:\s+(\w{4}))?$/i);
          if(!w)break;
          const item=readRow(split[1]+' '+split[2]+' '+w[2]+' '+w[3]+' '+(w[4]||split[3]||'-')+' '+split[4]+' -',true);
          if(item) byWeek[Number(w[1])]=item;
        }
      }
      if(Object.keys(byWeek).length) return {...Object.values(byWeek)[0],byWeek};
    }
    const row=readRow(line,true);
    if (!row || !row.tag) return line;
    const before=lines[i-1]||'',after=(lines[i+1]||'').replace(/(?:\s+[-*])+$/,'');
    if (isFragment(before) && (!row.name || /^[a-zäöå(]/.test(row.name))) row.name=joinName(before,row.name);
    if (isFragment(after) && (!row.name || /^[a-zäöå(]/.test(after))) row.name=joinName(row.name,after);
    return row;
  });
}

function asItem(row, lookup, summary) {
  const {name,tag,n,lo,hi,rest,timed,hint,review} = row;
  if (!name || name.length>110 || !letters.test(name)) return null;
  const known=lookup.get(norm(name));
  const inferred=known?.g || muscle(name);
  if (review || !known) summary.checks++;
  const g=inferred || 'other';
  const type=timed?'time':known?.type || (/leuanveto|punnerrus maassa|push.up|pull.up|dippi|crunch/i.test(name)?'bw':'kg');
  return {name,tag,n,lo,hi,rest,g,type,hint,...(row.targets?{targets:row.targets}:{}),...(row.byWeek?{byWeek:row.byWeek}:{})};
}

function expandWeeks(phases,en,summary) {
  let rowCount=0, dayCount=0;
  const result=[];
  for (const phase of phases){
    const range=phase.name.match(week);
    const [start,end]=values(range?.[1]||range?.[3]||'');
    const repeat=start>0 && end>start && end-start<24;
    const copies=repeat?end-start+1:1;
    dayCount+=phase.days.length*copies;
    rowCount+=phase.days.reduce((n,d)=>n+d.items.length,0)*copies;
    if (dayCount>360 || rowCount>2500) throw new Error('PDF_TOO_LARGE');
    for(let i=0;i<copies;i++) {
      const number=start+i;
      const days=phase.days.map(day=>({...day,items:day.items.map(({byWeek,...item})=>{
        if(!byWeek)return item;
        const specific=byWeek[number];
        if(specific)return {...item,n:specific.n,lo:specific.lo,hi:specific.hi,hint:specific.hint};
        return {...item,hint:Object.entries(byWeek).map(([k,v])=>k+'. '+(en?'wk':'vko')+' '+v.n+' × '+v.lo).join(' · ')};
      })}));
      result.push({name:repeat?(en?'Week ':'Viikko ')+number:phase.name,days});
    }
  }
  summary.days=dayCount;
  summary.rows=rowCount;
  return result;
}

export function programMovements(plans, base) {
  const known=new Map(base.map(e=>[e.id,e]));
  for (const p of plans) if (p.imported) {
    for (const phase of p.phases) for (const day of phase.days) {
      for (const {id,name,g,eq,type} of day.items) if (!known.has(id)) known.set(id,{id,name,g,eq,type});
    }
  }
  return [...known.values()];
}

// Preserve exercise identities across imports. Changes to a name or unit must not
// combine weight history with a different movement or with timed sets.
export function linkPlan(plan, exercises=library) {
  const lookup=names(exercises);
  const linked=catalog([plan],exercises).plans[0];
  return {...linked,phases:linked.phases.map(p=>({...p,days:p.days.map(d=>({...d,items:d.items.map(it=>{
    const ref=lookup.get(norm(it.name));
    if(ref?.type===it.type && ref.g===it.g) return {...it,id:ref.id,eq:ref.eq};
    return it;
  })}))}))};
}

export function importProgram({text,name=''}, plans=[], exercises=library, en=false) {
  if(typeof text!=='string'||!text.trim()) throw new Error('PDF_NO_TEXT');
  if(text.length>600000 || text.split('\f').length>80) throw new Error('PDF_TOO_LARGE');
  const lookup=names(exercises), phases=[], summary={rows:0,days:0,checks:0,missed:[],duplicateTags:[]};
  const base=name.replace(/^.*[\\/]/,'').replace(/\.pdf$/i,'').replace(/[_]+/g,' ').trim().slice(0,72) || (en?'New program':'Uusi ohjelma');
  const taken=new Set(plans.map(p=>norm(p.name)));
  let title=base;
  for(let n=2;taken.has(norm(title));n++) title=base+' ('+n+')';
  let phaseTitle=en?'My program':'Oma ohjelma', phase=null;
  for (const page of text.split('\f')) {
    const numbered=numberedDay(page);
    if (numbered?.rows.length) {
      if(!phase){phase={name:phaseTitle,days:[]};phases.push(phase)}
      const items=numbered.rows.map(row=>asItem(row,lookup,summary)).filter(Boolean);
      if(items.length) {
        if(items.length>120) throw new Error('PDF_TOO_LARGE');
        phase.days.push({name:numbered.name,items});
        summary.rows+=items.length;summary.days++;
        if(summary.rows>2500 || summary.days>360) throw new Error('PDF_TOO_LARGE');
        summary.missed.push(...numbered.missed.slice(0,30-summary.missed.length));
      }
      continue;
    }
    const lines=page.split(/\r\n?|\n/).map(clean).filter(Boolean);
    const table=lines.some(tableTitle);
    const candidates=table?tableRows(lines):lines;
    let day=null, dayTitle='', skip=false;
    for(let i=0;i<lines.length;i++){
      const line=lines[i];
      if (line.length>280 || /https?:|@/.test(line)) continue;
      if(table && /^\d+\s+[\d+]+\s+[\dX]{4}$/i.test(line) &&
          (candidates[i-1]?.targets || candidates[i+1]?.targets)) continue;
      const block=line.match(week);
      if (block) {
        if(phaseTitle!==line) phase=null;
        phaseTitle=line;day=null;dayTitle='';skip=false;continue;
      }
      if (tableTitle(lines[i+1]||'') && !/^(?:Toistot|Reps|Sarjat|Exercise|Liike|Tempo|Pal\.|Set)/i.test(line)
          && line.length<80 && letters.test(line) && !/\d/.test(line)) {
        dayTitle=line;day=null;skip=false;continue;
      }
      if (heading.test(line) && line.length<80 && !/\d\s*[x×]\s*\d/i.test(line)) {
        dayTitle=line;day=null;skip=false;continue;
      }
      if (day && tableStop.test(line)) skip=true;
      if (skip || tableTitle(line) || /\b(?:Pudotus|PVS|RP)\b/i.test(line) && /^(?:[A-Z]\d?\s+)?\d+[-\d]*\s/.test(line) ||
        /^(\d+\.?\s*vko|sarjat\b|toistot\b|tempo\b|rest\b|palautus\b|liike\b|tehok\.|[*(]|[-\s]+$)/i.test(line)) continue;
      if ((bodyDay.test(line) || (table && i===0 && line===line.toUpperCase())) &&
          line.length<=75 && letters.test(line) && !/\d\s*[x×]\s*\d/i.test(line)) {
        dayTitle=line;day=null;continue;
      }
      let row=typeof candidates[i]==='string'?readRow(line,table):candidates[i];
      if (!row && tagOnly.test(line) && i+1<lines.length) {
        row=readRow(line+' '+lines[i+1],table);
        if (row) i++;
      }
      const item=row && asItem(row,lookup,summary);
      if(!item) {
        if((/^(?:[A-Z]\d+|\d+[A-Z])\s/.test(line)||/\d\s*[x×]\s*\d/i.test(line)|| (table&&/^[A-Z]\s+.+\d/.test(line)))&&summary.missed.length<30) summary.missed.push(line.slice(0,120));
        continue;
      }
      if(!phase){phase={name:phaseTitle,days:[]};phases.push(phase)}
      if(!day) {
        day={name:dayTitle||((en?'Day ':'Päivä ')+(phase.days.length+1)),items:[]};
        phase.days.push(day);summary.days++;
      }
      if(++summary.rows>2500 || summary.days>360 || day.items.length>=120) throw new Error('PDF_TOO_LARGE');
      day.items.push(item);
    }
  }
  if(!summary.rows) throw new Error('PDF_NO_ROWS');
  for(const phase of phases) for(const day of phase.days) {
    day.items.forEach((item,i)=>{
      if(item.tag && item.tag===day.items[i-1]?.tag && summary.duplicateTags.length<5)
        summary.duplicateTags.push(day.name+' · '+item.tag+' · '+item.name);
    });
  }
  const plan=linkPlan({key:uid(),name:title,phases:expandWeeks(phases,en,summary),imported:true},exercises);
  return {plan,summary};
}
