import { memo, useEffect, useState } from 'react';
import { Keyboard, View, Pressable } from 'react-native';
import { Button, Box, Field, T, Icon, s, useInk } from './ui';
import { ExerciseThumb } from './ExerciseBank';
import { exerciseName } from './movements';
import { work, fmt, decimal, date, total, check, checkRound, previous, prescription, replaceItem, target, nextIndex } from './model';
import { canPair, pairNext, roundState, supersetAt, supersetLabel } from './supersets';

function Clock({at}){
 const [now,set]=useState(Date.now);
 useEffect(()=>{const id=setInterval(()=>set(Date.now()),500);return ()=>clearInterval(id)},[]);
 return <T kind="bold" style={{fontVariant:['tabular-nums']}}>{fmt(Math.max(0,Math.floor((now-at)/1000)))}</T>
}
// The timer belongs to the last logged set, even after focus has switched.
function RestClock({a,patch,en}){
 const {tint}=useInk();
 const [now,set]=useState(Date.now);
 useEffect(()=>{
   if(a.end<=Date.now())return;
   const id=setInterval(()=>{
     const current=Date.now();
     set(current);
     if(current>=a.end)clearInterval(id)
   },500);
   return ()=>clearInterval(id)
 },[a.end]);
 if(a.end<=now)return null;
 const source=a.items[Number(a.timerKey?.split('.')[0])];
 const tag=source?supersetLabel(source):'';
 return <View style={[s.between,{paddingHorizontal:10,backgroundColor:tint,borderRadius:12,flexWrap:'wrap'}]}>
   <T kind="bold" style={{fontVariant:['tabular-nums']}}>
    {[en?'Rest':'Lepo',tag,fmt(Math.ceil((a.end-now)/1000))].filter(Boolean).join(' · ')}
   </T>
   <View style={[s.row,{gap:3}]}>
    <Button mode="plain" title="+15 s" onPress={()=>patch({...a,end:Math.max(Date.now(),a.end)+15000})}/>
    <Button mode="plain" icon="close" label={en?'Skip rest':'Ohita lepo'} onPress={()=>patch({...a,end:0})}/>
   </View>
 </View>
}
const digits={flex:1,minWidth:0,paddingHorizontal:2,textAlign:'center',fontSize:18,fontWeight:'700'};
export function formatSet(row,type,en){
 if(!row)return '–';
 if(type==='time')return fmt(row.r);
 if(type==='kg')return (en?row.w:decimal(row.w))+' × '+row.r;
 return String(row.r);
}
const Moves=memo(function Moves({items,focus,go,add,language}){
 const {accent,tint,line}=useInk(),en=language==='en';
 return <Box><T kind="heading">{en?'Exercises':'Treenin liikkeet'}</T>
  {items.map((it,i)=>{
    const done=work(it).length,goal=it.sets.filter(r=>!r.warm).length;
    const paired=!it.solo && supersetAt(items,i).length>0;
    return <Pressable key={i} accessibilityRole="button" onPress={()=>go(i)} style={[s.row,{minHeight:50,paddingHorizontal:7,paddingVertical:6,backgroundColor:focus===i?tint:'transparent',borderBottomWidth:1,borderColor:line}]}>
      <T kind="bold" style={{color:accent}}>{i+1}.</T><View style={s.grow}><T kind="bold">{exerciseName(it,language)}</T><T kind="small">{[paired&&(en?'Superset':'Supersarja'),it.tag,prescription(it)].filter(Boolean).join(' · ')}</T></View>
      <T kind="small">{done}/{goal}</T>{goal===done&&done>0&&<Icon id="check" color={accent}/>}
    </Pressable>
  })}
  <Button title={en?'Add an exercise':'Lisää liike'} mode="soft" icon="plus" onPress={add}/>
 </Box>
});

function Partners({a, members, round, go, toggle, language}){
 const {accent,tint,soft,line}=useInk(),en=language==='en';
 const title=en?'Superset':'Supersarja';
 const separate=en?'Do separately':'Tee erikseen';
 const resume=en?'Resume superset':'Jatka supersarjana';
 const label=members.map(i=>supersetLabel(a.items[i])).join(' ↔ ');
 const progress=!round?(en?'Separate sets':'Erilliset sarjat'):round.complete?(en?'Complete':'Valmis'):
   (en?'Round ':'Kierros ')+round.round+'/'+round.rounds;
 return <View style={{gap:6}}>
   <View style={[s.between,{flexWrap:'wrap'}]}>
    <T kind="bold" style={{color:accent}}>{title} · {label}</T>
    <T kind="small">{progress}</T>
   </View>
   {round&&members.map(i=>{
    const row=a.items[i],active=i===a.focus;
    return <Pressable key={i} accessibilityRole="button" accessibilityState={{selected:active}} onPress={()=>go(i)}
      style={[s.row,{backgroundColor:active?tint:soft,borderRadius:12,padding:10,minHeight:46,borderColor:active?accent:line,borderWidth:1}]}>
       <T kind="bold" style={{color:accent}}>{supersetLabel(row)}</T>
       <T style={[s.grow,{fontSize:14,fontWeight:active?'700':'500'}]}>{exerciseName(row,language)}</T>
       <T kind="small">{work(row).length}/{row.sets.filter(s=>!s.warm).length}</T>
    </Pressable>
   })}
   <Button mode="plain" title={round?separate:resume} onPress={toggle} style={{alignSelf:'flex-start'}}/>
 </View>
}

export function LiveWorkout({a,history,language,patch,guide,pick,onFinish,onDiscard,top}){
 const en=language==='en',{accent,tint,soft,sub,ink,c}=useInk();
 const [list,setList]=useState(false),[error,setError]=useState(''),[timer,setTimer]=useState(false);
 const it=a.items[a.focus],kg=it.type==='kg',timed=it.type==='time';
 const members=supersetAt(a.items,a.focus),round=roundState(a.items,a.focus);
 const rest=round?.rest??it.rest;
 const linkAt=canPair(a.items,a.focus)?a.focus:canPair(a.items,a.focus-1)?a.focus-1:-1;
 const partnerOpen=members.some(i=>i!==a.focus&&a.items[i].sets.some(row=>!row.warm&&!row.done));
 const prior=previous(history,it.id,a.key,a.day,it.scope);
 const next=nextIndex(a),hasDone=it.sets.some(row=>row.done);
 const expected=a.items.reduce((z,item)=>z+item.sets.filter(x=>!x.warm).length,0);
 function change(diff){patch(replaceItem(a,a.focus,{...it,...diff}));setError('')}
 function edit(i,k,v){
   change({sets:it.sets.map((row,j)=>i===j&&!row.done?{...row,[k]:v}:row)});
 }
 function go(i){Keyboard.dismiss();setList(false);setTimer(false);setError('');patch({...a,focus:i});top()}
 function confirm(i,alternate=false){
   Keyboard.dismiss();const updated=alternate?checkRound(a):check(a,i);
   if(!updated){setError(en?'Check the highlighted row. Enter a load (zero is allowed) and a positive number of reps or seconds.':'Tarkista rivi '+(i+1)+'. Anna paino (myös 0 kg käy) ja toistot tai sekunnit positiivisena kokonaislukuna.');return}
   patch(updated);setError('');
   if(updated.focus!==a.focus){setTimer(false);top()}
 }
 function regroup(items,focus=a.focus){
   Keyboard.dismiss();setError('');setTimer(false);patch({...a,items,focus});top()
 }
 function toggleGroup(){
   regroup(a.items.map((row,i)=>members.includes(i)?{...row,solo:!it.solo}:row))
 }
 function changeRest(sec){
   const index=round?.restIndex??a.focus;
   const running=a.timerKey?.startsWith(index+'.')&&a.end>Date.now();
   const updated=replaceItem(a,index,{...a.items[index],rest:sec});
   patch({...updated,end:running?(sec?Date.now()+sec*1000:0):a.end});
   setTimer(false)
 }
 function add(warm){
   const last=it.sets[it.sets.length-1];
   const row={warm,done:false,w:kg?(warm?'':last?.w??''):'0',r:warm?'':last?.r??''};
   change({sets:warm?[row,...it.sets]:[...it.sets,row]})
 }
 const toggleList=()=>{setList(!list);top()};
 let j=0;
 return <View style={s.stack}>
   <View style={s.between}>
    <View style={s.grow}><T kind="kicker">{a.planName}</T><T kind="heading">{a.name}</T></View>
    <Button title={en?'Finish':'Lopeta'} mode="soft" onPress={onFinish}/>
   </View>
   <View style={s.between}><View style={s.row}><Icon id="clock" color={accent} size={18}/><Clock at={a.start}/></View>
    <T kind="note">{total(a)} / {expected} {en?'logged':'kirjattu'}</T></View>
   <View style={{backgroundColor:tint,borderRadius:6,height:6}}><View style={{width:100*total(a)/Math.max(1,expected)+'%',backgroundColor:accent,height:6,borderRadius:6}}/></View>
   {a.end>0&&<RestClock key={a.timerKey} a={a} patch={patch} en={en}/>}
   <View style={s.between}><T kind="bold">{en?'Exercise':'Liike'} {a.focus+1}/{a.items.length}</T>
    <Button title={list?(en?'Back to sets':'Takaisin sarjoihin'):(en?'All exercises':'Kaikki liikkeet')} onPress={toggleList} mode="plain" icon="plans"/></View>
   {list?<Moves items={a.items} focus={a.focus} language={language} go={go} add={()=>{setList(false);pick('add')}}/>:
   <>
    <Box style={{padding:12,gap:11}}>
     {members.length>0&&<Partners a={a} members={members} round={round} go={go} toggle={toggleGroup} language={language}/>}
     <Pressable style={s.row} onPress={()=>guide(it)} accessibilityRole="button">
      <ExerciseThumb exercise={it} size={55}/><View style={s.grow}><T kind="heading">{exerciseName(it,language)}</T>
       <T kind="small" style={{color:accent}}>{en?'See instructions':'Katso ohje'}</T></View><Icon id="right" color={sub}/>
     </Pressable>
     <View style={{padding:11,gap:4,backgroundColor:tint,borderRadius:12}}>
      <T kind="bold">{[it.tag,(en?'Target ':'Tavoite ')+prescription(it)].filter(Boolean).join(' · ')}</T>
      {!!it.hint&&<T style={{fontSize:14,lineHeight:20}}>{it.hint}</T>}
      {it.eq==='Käsipainot'&&kg&&<T kind="small">{en?'Weight per dumbbell':'Paino yhtä käsipainoa kohti'}</T>}
     </View>
     {!!prior&&<View style={{gap:3}}>
      <T kind="small">{en?'Last time':'Viimeksi'} · {date(prior.date)} · {prior.name}</T>
      {!!prior.note&&<T kind="small">{prior.note}</T>}
     </View>}
     <View style={[s.row,{gap:5}]}>
      <T kind="small" style={{width:30}}>#</T><T kind="small" style={{flex:1.28,textAlign:'center'}}>{en?'Last':'Viimeksi'}</T>
      {kg&&<T kind="small" style={{flex:1,textAlign:'center'}}>kg</T>}
      <T kind="small" style={{flex:1,textAlign:'center'}}>{timed?(en?'Seconds':'Sekuntia'):(en?'Reps':'Toistot')}</T>
      <T kind="small" style={{width:46,textAlign:'center'}}>{en?'Done':'Tehty'}</T>
     </View>
     {it.sets.map((row,i)=>{
      if(!row.warm)j++;
      const p=row.warm?null:prior?.rows[j-1],num=row.warm?(en?'W':'L'):String(j);
      const input=(key,label)=><Field accessibilityLabel={label+' '+num} style={[digits,row.done&&{backgroundColor:soft,color:sub}]}
       placeholder="–" selectTextOnFocus value={String(row[key])} onChangeText={v=>edit(i,key,v)} editable={!row.done} keyboardType={key==='w'?'decimal-pad':'number-pad'} maxLength={8}/>;
      return <View style={[s.row,{gap:5},round?.pending===i&&round.turn===a.focus&&{backgroundColor:tint,borderRadius:10}]} key={i}>
       <T kind="bold" style={{width:30,textAlign:'center',color:row.warm?sub:ink}}>{num}</T>
       <View style={{flex:1.28,alignItems:'center'}}><T kind="small" style={{textAlign:'center',fontWeight:'600'}}>{formatSet(p,it.type,en)}</T>
        {!row.warm&&it.targets?.[j-1]&&<T kind="small" style={{color:accent}}>{'◎ '+target(it,j-1)}</T>}</View>
       {kg&&input('w','kg')}{input('r',timed?'s':en?'Reps':'Toistot')}
       <Button icon="check" style={{width:46,paddingHorizontal:0,minHeight:48}} mode={row.done?'good':'soft'} label={(row.done?(en?'Undo ':'Peru kuittaus '):(en?'Log set ':'Kuittaa sarja '))+num} onPress={()=>confirm(i)}/>
      </View>
     })}
     {!!error&&<T accessibilityRole="alert" style={{color:c.danger,fontSize:14}}>{error}</T>}
     {round&&!round.complete&&(round.turn===a.focus
       ? <Button title={partnerOpen?(en?'Log and switch':'Kuittaa ja vaihda'):(en?'Log remaining set':'Kuittaa jäljellä oleva sarja')}
           icon={partnerOpen?'swap':'check'} onPress={()=>confirm(round.pending,true)}/>
       : <Button title={(en?'Continue round · ':'Jatka kierrosta · ')+supersetLabel(a.items[round.turn])}
           mode="soft" onPress={()=>go(round.turn)}/>)}
     <View style={s.wrap}>
      <Button mode="plain" title={en?'Set':'Sarja'} icon="plus" onPress={()=>add(false)}/>
      {!timed&&<Button mode="plain" title={en?'Warm-up':'Lämmittely'} icon="plus" onPress={()=>add(true)}/>}
      {it.sets.length>1&&it.sets.some(r=>!r.done)&&<Button mode="plain" title={en?'− Row':'− Rivi'} onPress={()=>{
        const last=it.sets.map(r=>!r.done).lastIndexOf(true);
        if(last>=0)change({sets:it.sets.filter((_,idx)=>idx!==last)})
      }}/>}
     </View>
     <View style={[s.between,{paddingHorizontal:7,backgroundColor:soft,borderRadius:12,flexWrap:'wrap'}]}>
      <Button title={(en?'Rest ':'Lepo ')+fmt(rest)} mode="plain" onPress={()=>setTimer(!timer)}/>
      <T kind="small">{rest?(round&&round.restIndex===members[members.length-1]?(en?'Round rest':'Kierrostauko'):(en?'After each set':'Kuittauksesta')):(en?'Off':'Pois')}</T>
     </View>
     {timer&&<View style={s.wrap}>{[0,15,30,45,60,90,120,150,180,240,300].map(sec=><Button key={sec} mode={rest===sec?'solid':'soft'} title={sec?fmt(sec):(en?'Off':'Pois')} onPress={()=>changeRest(sec)}/>)}</View>}
     <Field value={it.note} placeholder={en?'Note, e.g. seat setting':'Muistiinpano, esim. penkin asetus'} onChangeText={note=>change({note})} maxLength={350}/>
     {next>=0?<Button title={(en?'Next · ':'Seuraava · ')+exerciseName(a.items[next],language)} onPress={()=>go(next)}/>:<Button title={en?'Finish workout':'Lopeta treeni'} onPress={onFinish}/>}
     <View style={s.between}>
       <Button mode="plain" disabled={hasDone} onPress={()=>pick('swap')} title={en?'Swap':'Vaihda liike'} icon="swap"/>
       <Button mode="plain" title={en?'Add exercise':'Lisää liike'} onPress={()=>pick('add')} icon="plus"/>
     </View>
     {linkAt>=0&&<Button mode="soft"
       title={(en?'Create superset · ':'Yhdistä supersarjaksi · ')+exerciseName(a.items[linkAt===a.focus?linkAt+1:linkAt],language)}
       onPress={()=>regroup(pairNext(a.items,linkAt),linkAt)}/>}
    </Box>
    <T kind="small">{en?'Only checked sets are saved. Tap the check again to undo. Swaps and superset changes apply only to this workout.':'Vain kuitatut sarjat tallentuvat. Peru kuittaus napauttamalla uudelleen. Liikkeiden vaihdot ja supersarjojen muutokset koskevat vain tätä treeniä.'}</T>
    {previous(history,it.id,a.key,a.day,'all')&&<Box>
      <T kind="bold">{en?'Compare against':'Vertailukohta'}</T>
      <View style={s.wrap}>{[['prefer',en?'Same day first':'Sama päivä ensin'],['all',en?'Most recent':'Viimeisin kerta']].map(([value,label])=><Button key={value} title={label} mode={it.scope===value?'solid':'soft'} onPress={()=>change({scope:value})}/>)}</View>
      <Button title={en?'Copy into unchecked sets':'Kopioi kuittaamattomiin sarjoihin'} mode="plain" onPress={()=>{
       let n=0;change({sets:it.sets.map(r=>{
        if(r.warm)return r;
        const earlier=prior?.rows[n++];return earlier&&!r.done?{...r,w:decimal(earlier.w),r:String(earlier.r)}:r
       })})
      }}/>
    </Box>}
    <Button title={en?'Discard workout':'Hylkää keskeneräinen treeni'} onPress={onDiscard} mode="warn"/>
   </>}
 </View>
}
