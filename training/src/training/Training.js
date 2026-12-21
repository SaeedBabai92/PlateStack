import { useState,useRef,useMemo,useEffect } from 'react';
import { BackHandler, Keyboard, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useTraining } from './persistence';
import { ExerciseBank,ExerciseGuide } from './ExerciseBank';
import { groups,library,groupName,equipmentName,exerciseName } from './movements';
import privatePlans from './privatePlans';
import { Bank,Today,Program } from './ProgramBank';
import { PlanEditor } from './PlanEditor';
import { PdfImport } from './PdfImport';
import { linkPlan, programMovements } from './pdfPlan';
import { Progress } from './Progress';
import { LiveWorkout, formatSet } from './LiveWorkout';
import { Box,Button,Icon,Field,T,s,useInk } from './ui';
import { catalog,uid,position,fromExercise,begin,entry,replaceItem,total,work,finish,fmt,previous } from './model';
import { saveFile } from '../storage/backup';

const collection=catalog(privatePlans,library);

function Custom({en,language,exercises,save}){
 const [x,set]=useState({name:'',g:'ch',eq:'Laite',type:'kg',one:'',two:'',alias:''});
 const update=patch=>set(f=>({...f,...patch}));
 const choices=(field,pairs)=><View style={s.wrap}>{pairs.map(([value,label])=><Button key={value} title={label} mode={x[field]===value?'solid':'soft'} onPress={()=>update({[field]:value,...(field==='eq'&&value==='Kehonpaino'?{type:'bw'}:{})})}/>)}</View>;
 const collision=exercises.some(e=>e.name.toLowerCase()===x.name.trim().toLowerCase());
 return <Box>
  <T kind="heading">{en?'New exercise':'Oma liike'}</T>
  <Field value={x.name} placeholder={en?'Name or machine':'Nimi, esim. rintaprässi salilla B'} onChangeText={name=>update({name})} maxLength={70}/>
  {collision&&<T kind="note">{en?'This name exists. Add a variation.':'Nimi on jo käytössä. Lisää tarkenne.'}</T>}
  <T kind="bold">{en?'Primary muscle':'Päälihasryhmä'}</T>
  {choices('g',Object.keys(groups).map(g=>[g,groupName(g,language)]))}
  <T kind="bold">{en?'Equipment':'Väline'}</T>
  {choices('eq',['Laite','Käsipainot','Tanko','Talja','Kehonpaino','Muu'].map(v=>[v,equipmentName(v,language)]))}
  <T kind="bold">{en?'Measurement':'Kirjaustapa'}</T>
  {choices('type',[['kg',en?'Kg + reps':'Kg + toistot'],['bw',en?'Reps':'Toistot'],['time',en?'Seconds':'Sekunnit']])}
  <Field value={x.one} placeholder={en?'Personal instructions':'Oma tekniikkaohje'} onChangeText={one=>update({one})} maxLength={420} multiline/>
  <Button title={en?'Save exercise':'Tallenna liike'} disabled={!x.name.trim()||collision} onPress={()=>save({...x,name:x.name.trim(),id:uid(),type:x.g==='cardio'?'time':x.type})}/>
 </Box>
}
function Sheet({children,close,title}){
 const {c}=useInk();
 return <Modal visible transparent animationType="fade" onRequestClose={close}>
  <View style={{flex:1,padding:14,justifyContent:'center',alignItems:'center',backgroundColor:'#100F25AA'}}>
   <View style={{backgroundColor:c.surface,borderRadius:22,padding:17,maxHeight:'90%',width:'100%',maxWidth:550}}>
    <View style={[s.between,{paddingBottom:9}]}><T kind="heading" style={s.grow}>{title}</T><Button label="Sulje / Close" icon="close" mode="soft" style={{width:44}} onPress={close}/></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:14,paddingBottom:6}}>{children}</ScrollView>
   </View>
  </View>
 </Modal>
}

export default function Training({language='fi',onBack,onLanguage}){
 const en=language==='en', {c,accent,sub,line}=useInk();
 const [db,update,fault,retry]=useTraining();
 const [page,setPage]=useState('today'),[draft,setDraft]=useState(null),[pos,setPos]=useState(null);
 const [picker,setPicker]=useState(''),[detail,guide]=useState(null),[dialog,setDialog]=useState(null);
 const [metric,setMetric]=useState(null),[message,notify]=useState('');
 const scroll=useRef(null);
 const plans=useMemo(()=>[...(db?.plans||[]),...collection.plans],[db?.plans]);
 const exercises=useMemo(()=>programMovements(db?.plans||[],[...(db?.custom||[]),...collection.exercises]),[db?.custom,db?.plans]);
 const program=plans.find(p=>p.key===pos?.key);
 const a=db?.active;
 const hide=()=>{guide(null);setDialog(null)};
 const top=()=>{Keyboard.dismiss();scroll.current?.scrollTo({y:0,animated:false})};
 function nav(next){
   if(draft&&!['edit','picker','custom'].includes(next)){setDialog({type:'cancel',next});return}
   if(next==='exit'){onBack();return}
   hide();notify('');setPage(next);if(next!=='custom'&&next!=='picker')setPicker('');
   top();
 }
 function back(){
   if(detail||dialog){hide();return}
   if(page==='custom')return nav(picker?'picker':'bank');
   if(page==='picker')return nav(picker==='edit'?'edit':'today');
   if(page==='program'||page==='import')return nav('plans');
   if(page==='edit')return setDialog({type:'cancel',next:'plans'});
   if(page!=='today')return nav('today');
   onBack()
 }
 useEffect(()=>{
   if(Platform.OS!=='android')return;
   const sub=BackHandler.addEventListener('hardwareBackPress',()=>{back();return true});
   return ()=>sub.remove()
 });
 if(!db)return <View style={{padding:18,gap:12}}>
   <T>{fault?(en?'Could not read workouts.':'Treenitietoja ei voitu lukea.'):(en?'Loading…':'Ladataan…')}</T>
   {!!fault&&<Button title={en?'Retry':'Yritä uudestaan'} onPress={retry}/>}
   <Button mode="soft" title={en?'Close':'Sulje'} onPress={onBack}/>
 </View>;
 function open(p){setPos(position(p,db.next[p.key]));nav('program')}
 function pin(p,adding){
   const others=(db.pinned||[]).filter(key=>key!==p.key);
   update({...db,pinned:adding?[p.key,...others]:others});
   notify(adding?(en?'All weeks are now in My programs.':'Koko ohjelma löytyy nyt omista ohjelmista.'):(en?'Shortcut removed. Your history is safe.':'Pikavalinta poistettu. Treenihistoria säilyy.'));
   top()
 }
 function edit(p,selected){
   if(p&&db.plans.includes(p)&&a?.key===p.key){notify(en?'Finish the current workout first.':'Lopeta tämän ohjelman käynnissä oleva treeni ensin.');top();return}
   const mine=db.plans.includes(p);
   const phase=p?.phases[selected?.phase??0];
   const phases=mine?p.phases:[phase?{...phase}:{name:en?'My program':'Oma ohjelma',days:[{name:en?'Day 1':'Päivä 1',items:[]}]}];
   const name=!p?'':mine?p.name:p.name+' · '+phase.name;
   setDraft({...(mine?p:{}),name,key:mine?p.key:uid(),index:selected?.day??0,
     phase:mine?(selected?.phase??0):0,phases:JSON.parse(JSON.stringify(phases))});
   nav('edit');
 }
 function savePlan(p){
   const {index=0,phase=0,...raw}=p;
   const plan=raw.imported?linkPlan(raw,exercises):raw;
   const selected=position(plan,{phase,day:index});
   update(last=>({...last,plans:[plan,...last.plans.filter(o=>o.key!==plan.key)],selected:plan.key,next:{...last.next,[plan.key]:selected}}));
   setDraft(null);setPicker('');setPos(selected);setPage('program');top();
   notify(en?'Saved to my programs.':'Tallennettu omiin ohjelmiin.')
 }
 function choose(p,selected){
   if(a){setDialog({type:'busy'});return}
   update({...db,selected:p.key,next:{...db.next,[p.key]:selected}});
   nav('today');
 }
 function patch(active){update(last=>({...last,active}))}
 function start(p,selected){
   if(a){setDialog({type:'busy'});return}
   const active=begin(p,selected,db.history);
   update({...db,selected:p.key,next:{...db.next,[p.key]:selected},active});
   nav('today')
 }
 function pick(mode){setPicker(mode);nav('picker')}
 function add(e){
   const movement=fromExercise(e);
   if(picker==='edit'){
     const phase=draft.phases[draft.phase??0],day=phase.days[draft.index];
     const days=phase.days.map(d=>d===day?{...d,items:[...d.items,movement]}:d);
     setDraft({...draft,phases:draft.phases.map(p=>p===phase?{...phase,days}:p)});nav('edit');return
   }
   if(a){
     if(picker==='swap'){
       const f=a.items[a.focus];
       if(f.sets.some(r=>r.done)){hide();notify(en?'Undo completed sets before swapping.':'Peru kuittaukset ennen liikkeen vaihtamista.');return}
       const opts={...movement,tag:f.tag,rest:f.rest,solo:f.solo,single:f.single,
         ...(f.type===movement.type?{n:f.n,lo:f.lo,hi:f.hi,targets:f.targets}:{n:f.n})};
       patch(replaceItem(a,a.focus,entry(opts,a,db.history)));
     }else{
       const idx=a.items.findIndex(x=>x.id===e.id);
       patch(idx>=0?{...a,focus:idx}:{...a,items:[...a.items,entry(movement,a,db.history)],focus:a.items.length})
     }
   }else{
     const name=en?'Free workout':'Vapaa treeni';
     const quick={key:'free',name,phases:[{name:'',days:[{name,items:[movement]}]}]};
     patch(begin(quick,position(quick),db.history))
   }
   nav('today')
 }
 function gotoStats(id){setMetric(id);nav('stats')}
 function finishWorkout(){
   const next=finish(db,plans);if(next===db)return;
   update(next);setDialog({type:'saved',item:next.history[next.history.length-1]});top()
 }
 const tab=page==='program'||page==='edit'||page==='import'?'plans':page==='picker'||page==='custom'?'bank':page;
 const tabs=[['today',en?'Workout':'Treeni'],['plans',en?'Programs':'Ohjelmat'],['bank',en?'Exercises':'Liikkeet'],['stats',en?'Progress':'Kehitys']];
 const missing=a?a.items.reduce((z,x)=>z+x.sets.filter(r=>!r.done&&!r.warm).length,0):0;
 const completed=dialog?.item;
 const simple={db,plans,open,edit,en,openImport:()=>nav('import')};
 const guidePrevious=detail&&previous(db.history,detail.id,null,null,'all');
 const savedTitle=completed&&(en?'Workout saved':'Treeni tallennettu');
 async function exportData(){
   try{
    await saveFile('PlateStack-Training-'+Date.now()+'.json',JSON.stringify({type:'PlateStackTraining',version:1,data:db}));
    notify(en?'Saved a local copy.':'Paikallinen kopio tallennettu.')
   }catch{notify(en?'Export cancelled or failed.':'Vienti peruttiin tai epäonnistui.')}
   top()
 }
 return <View style={s.grow}>
   <View style={s.between}>
    {page==='today'?<View style={s.row}>
      <Icon id="today" size={25} color={accent}/><T kind="heading">PlateStack</T>
     </View>:<Button mode="plain" icon="back" title={en?'Back':'Takaisin'} onPress={back}/>}
    {a&&page!=='today'&&!draft?<Button title={en?'Resume workout':'Jatka treeniä'} mode="plain" icon="today" onPress={()=>nav('today')}/>:
     <View style={s.row}><T kind="small">Offline</T>
      <Button mode="plain" title={en?'FI':'EN'} onPress={()=>onLanguage(en?'fi':'en')}/>
     </View>}
   </View>
   {!!fault&&<View style={[s.between,{padding:9,backgroundColor:c.warning}]}>
    <T style={[s.grow,{color:c.warningText}]}>{en?'Not saved. Please retry.':'Tallennus epäonnistui. Yritä uudelleen.'}</T>
    <Button title={en?'Retry':'Yritä uudelleen'} onPress={retry}/>
   </View>}
   <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:13,paddingBottom:32,paddingTop:4}}>
    {!!message&&<T kind="bold" accessibilityLiveRegion="polite" style={{color:accent}}>{message}</T>}
    {page==='today'&&(a?<LiveWorkout a={a} history={db.history} language={language} patch={patch} top={top} guide={guide} pick={pick}
      onDiscard={()=>setDialog({type:'discard'})} onFinish={()=>setDialog({type:'finish'})}/>:
      <Today {...simple} start={start} guide={guide} language={language} nav={nav}/>)}
    {page==='plans'&&<Bank {...simple}/>}
    {page==='import'&&<PdfImport plans={plans} exercises={exercises} en={en} top={top} save={savePlan}
      edit={plan=>{setDraft({...plan,phase:0,index:0});nav('edit')}}/>}
    {page==='program'&&program&&<Program p={program} pos={pos} select={setPos} db={db} guide={guide} start={start} edit={edit} language={language} choose={choose} pin={pin}/>}
    {page==='edit'&&draft&&<PlanEditor draft={draft} onChange={setDraft} onPick={()=>pick('edit')} onSave={savePlan} onCancel={back} language={language}/>}
    {page==='custom'&&<Custom language={language} en={en} exercises={exercises} save={e=>{
      update(last=>({...last,custom:[e,...last.custom]}));if(picker)add(e);else{nav('bank');notify(en?'Exercise saved.':'Liike tallennettu.')}
    }}/>}
    {(page==='bank'||page==='picker')&&<>
     <T kind="title">{page==='bank'?(en?'Exercise library':'Liikepankki'):picker==='swap'?(en?'Swap exercise':'Vaihda liike'):(en?'Add exercise':'Lisää liike')}</T>
     <ExerciseBank key={page} language={language} exercises={exercises}
      onChoose={page==='picker'?add:undefined} onDetail={guide}
      onCustom={()=>nav('custom')} initialGroup={picker==='swap'?a?.items[a.focus]?.g:undefined}/>
    </>}
    {page==='stats'&&<>
      <T kind="title">{en?'Progress':'Kehitys'}</T>
      <Progress history={db.history} exercises={exercises} language={language} initialId={metric}/>
      <Button title={en?'Export workout data (JSON)':'Vie treenitiedot tiedostoon (JSON)'} onPress={exportData} mode="soft"/>
    </>}
   </ScrollView>
   <View style={[s.row,{gap:0,borderTopWidth:1,borderColor:line,paddingVertical:5}]}>
    {tabs.map(([id,text])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:tab===id}} onPress={()=>{if(id==='stats')setMetric(null);nav(id)}}
     style={{flex:1,minHeight:55,alignItems:'center',justifyContent:'center',gap:4}}>
      <Icon id={id} color={tab===id?accent:sub} size={23}/><T style={{fontWeight:tab===id?'800':'500',fontSize:12,color:tab===id?accent:sub}}>{text}</T>
    </Pressable>)}
   </View>
   {!!detail&&<Sheet title={exerciseName(detail,language)} close={hide}>
    <ExerciseGuide exercise={detail} language={language}/>
    {!!detail.hint&&<T kind="note">{detail.hint}</T>}
    {!!guidePrevious&&<T kind="note">{en?'Last time':'Viimeksi'} · {guidePrevious.rows.map(r=>formatSet(r,detail.type,en)).join('  ·  ')}</T>}
    {(page==='bank'||page==='picker')&&<Button title={page==='picker'?(en?'Select exercise':'Valitse liike'):a?(en?'Add to workout':'Lisää treeniin'):(en?'Start free workout':'Aloita vapaa treeni')} onPress={()=>add(detail)}/>}
    {page!=='picker'&&!!guidePrevious&&<Button title={en?'View progress':'Näytä kehitys'} mode="soft" onPress={()=>gotoStats(detail.id)}/>}
    <Button title={en?'Back':'Takaisin'} mode="plain" onPress={hide}/>
   </Sheet>}
   {dialog?.type==='cancel'&&<Sheet title={en?'Discard changes?':'Hylätäänkö muutokset?'} close={hide}>
    <Button mode="soft" title={en?'Continue editing':'Jatka muokkausta'} onPress={hide}/>
    <Button mode="warn" title={en?'Discard':'Poistu tallentamatta'} onPress={()=>{setDraft(null);setPicker('');setPage(dialog.next);hide();top()}}/>
   </Sheet>}
   {dialog?.type==='busy'&&<Sheet title={en?'Workout in progress':'Treeni on kesken'} close={hide}>
    <T>{en?'Finish or discard the current workout before changing days.':'Lopeta tai hylkää keskeneräinen treeni ennen päivän vaihtamista.'}</T>
    <Button title={en?'Resume':'Jatka treeniä'} onPress={()=>nav('today')}/>
   </Sheet>}
   {dialog?.type==='discard'&&<Sheet title={en?'Discard workout?':'Hylätäänkö treeni?'} close={hide}>
    <T>{en?'Only this unfinished workout will be deleted.':'Vain tämän keskeneräisen treenin kirjaukset poistetaan.'}</T>
    <Button title={en?'Continue':'Jatka treeniä'} onPress={hide}/>
    <Button mode="warn" title={en?'Discard workout':'Hylkää treeni'} onPress={()=>{patch(null);hide();top()}}/>
   </Sheet>}
   {dialog?.type==='finish'&&a&&<Sheet title={en?'Finish workout?':'Lopetetaanko treeni?'} close={hide}>
    <T>{en?'Logged rows':'Kuitatut rivit'} · {total(a)}{missing>0?'   /   '+(en?'Skipped':'Kesken')+' · '+missing:''}</T>
    <T kind="note">{total(a)?(en?'Only checked rows are saved. The original program stays the same.':'Vain kuitatut rivit tallennetaan. Ohjelmapohja säilyy ennallaan.'):(en?'Log at least one exercise first.':'Kuittaa ensin vähintään yksi suoritus.')}</T>
    {total(a)>0&&<Button title={en?'Save workout':'Tallenna treeni'} icon="check" onPress={finishWorkout}/>}
    <Button mode="soft" title={en?'Continue':'Jatka treeniä'} onPress={hide}/>
    <Button mode="warn" title={en?'Discard workout':'Hylkää treeni'} onPress={()=>setDialog({type:'discard'})}/>
   </Sheet>}
   {completed&&<Sheet title={savedTitle} close={hide}>
    <T kind="bold">{completed.name} · {fmt(completed.duration)}</T>
    {completed.items.map((it,i)=><View key={i}><T kind="bold">{exerciseName(it,language)}</T>
      <T kind="note">{work(it).map(r=>formatSet(r,it.type,en)).join('  ·  ')||(en?'Warm-up':'Lämmittely')}</T></View>)}
    <Button title={en?'Progress':'Näytä kehitys'} icon="stats" onPress={()=>gotoStats(completed.items.find(i=>i.g!=='cardio'&&work(i).length)?.id??null)}/>
    <Button title={en?'Done':'Valmis'} mode="plain" onPress={hide}/>
   </Sheet>}
 </View>
}
