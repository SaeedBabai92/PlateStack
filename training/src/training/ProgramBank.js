import { useState } from 'react';
import { ImageBackground, Pressable, Text, View } from 'react-native';
import Svg,{ Path } from 'react-native-svg';
import { Button, Box, T, Icon, s, useInk } from './ui';
import { ExerciseThumb } from './ExerciseBank';
import { exerciseName } from './movements';
import { fmt, position, previous, prescription, decimal } from './model';
import { supersetAt, supersetCount } from './supersets';
import cover from './cover.json';

const folderColors=['#BDB0F8','#98D1C2','#E7AF86','#A1C9F0','#EBAAC5'];
function Folder({index}){
 const tint=folderColors[index%folderColors.length];
 return <Svg width={46} height={43} viewBox="0 0 46 43" accessible={false}>
  <Path d="M2 9Q2 4 7 4H17L22 9H39Q44 9 44 14V34Q44 39 39 39H7Q2 39 2 34Z" fill={tint}/>
  <Path d="M2 9Q2 4 7 4H17L22 9H39Q44 9 44 14V34Q44 39 39 39H7Q2 39 2 34Z" fill="#141144" opacity=".18"/>
  <Path d="M7 12H39V28H7Z" fill="white"/>
  <Path d="M1 18Q1 14 5 14H41Q45 14 45 18L43 34Q43 39 38 39H8Q3 39 3 34Z" fill={tint}/>
  <Path d="M16 26H30M18 23V29M21 21V31M25 21V31M28 23V29" stroke="#1D1D40" strokeWidth="1.8" strokeLinecap="round"/>
 </Svg>
}
function Cover({children}){
 return <ImageBackground imageStyle={{borderRadius:22}} source={cover} resizeMode="cover" style={{borderRadius:22,overflow:'hidden',backgroundColor:'#221D40'}}>
  <View style={{padding:19,gap:10,backgroundColor:'rgba(16,12,39,.48)'}}>{children}</View>
 </ImageBackground>
}
function FolderRow({p,db,index,open,en}){
 const {sub,line}=useInk(),pos=position(p,db.next[p.key]),phase=p.phases[pos.phase],done=db.next[p.key]===null;
 const dayCount=phase.days.length,days=en?dayCount+' days':dayCount===1?'1 päivä':dayCount+' päivää';
 const caption=done?(en?'Completed · review or restart':'Valmis · selaa tai aloita uudelleen'):db.next[p.key]?phase.name+'  ·  '+(en?'Day ':'Päivä ')+(pos.day+1):p.phases.length>1?p.phases.length+(p.imported?(en?' blocks':' jaksoa'):(en?' weeks':' viikkoa')):days;
 return <Pressable onPress={()=>open(p)} accessibilityRole="button" style={({pressed})=>[s.row,{paddingVertical:14,borderTopWidth:index===0?0:1,borderColor:line,opacity:pressed?.65:1,gap:13}]}>
  <Folder index={index}/><View style={[s.grow,{gap:3}]}><T kind="bold">{p.name}</T><T kind="small">{caption}</T></View><Icon id="right" color={sub}/>
 </Pressable>
}
export function Bank({plans,db,open,edit,en,compact=false,openImport}){
 const templates=plans.filter(p=>!db.plans.includes(p));
 const mine=[...db.plans,...templates.filter(p=>db.pinned?.includes(p.key))];
 return <View style={s.stack}>
  {!compact&&<View style={s.between}><T kind="title" style={s.grow}>{en?'Programs':'Ohjelmat'}</T><Button title={en?'Create':'Luo oma'} onPress={()=>edit()} icon="plus"/></View>}
  <Button title={en?'Import a PDF program':'Tuo ohjelma PDF:stä'} icon="import" mode="soft" onPress={openImport}/>
  {mine.length>0&&<><T kind="heading">{en?'My programs':'Omat ohjelmat'}</T>
  <Box style={{gap:0,paddingVertical:1}}>{mine.map((p,i)=><FolderRow key={p.key} p={p} db={db} open={open} en={en} index={i}/>)}</Box></>}
  {templates.length>0&&<>
   <View style={s.between}><T kind="heading">{en?'Program library':'Ohjelmapankki'}</T><T kind="small">{templates.length} {en?'programs':'ohjelmaa'}</T></View>
   <Box style={{gap:0,paddingVertical:1}}>{templates.map((p,i)=><FolderRow key={p.key} p={p} db={db} open={open} en={en} index={i}/>)}</Box>
   {!compact&&<T kind="note">{en?'Open a folder to start a day or copy a week into your own programs. Your progress is saved separately in each folder.':'Avaa kansio ja aloita haluamasi päivä tai kopioi viikko omiin ohjelmiin. Jokainen kansio muistaa, mihin jäit.'}</T>}
  </>}
  {compact&&<Button title={en?'Build my own program':'Luo oma ohjelma'} mode="soft" icon="plus" onPress={()=>edit()}/>}
 </View>
}
export function ListItems({day,plan,pos,db,guide,language}){
 const {line,sub,accent,tint}=useInk(),en=language==='en';
 const groups=supersetCount(day.items);
 return <Box style={{gap:0,paddingVertical:5}}>
  {groups>0&&<T kind="note" style={{paddingVertical:9,color:accent}}>{en?'Supersets':'Supersarjat'} · {groups}</T>}
  {day.items.map((it,i)=>{
    const pair=supersetAt(day.items,i);
    const l=previous(db.history,it.id,plan.key,pos.day),first=l?.rows[0];
    const last=first&&(it.type==='time'?fmt(first.r):it.type==='kg'?decimal(first.w)+' kg × '+first.r:first.r+(en?' reps':' toistoa'));
    return <Pressable key={i} accessibilityRole="button" onPress={()=>guide(it)} style={({pressed})=>[s.row,{gap:12,borderTopWidth:i?1:0,borderColor:line,paddingVertical:12,opacity:pressed?.6:1},pair.length>1&&{backgroundColor:tint,paddingHorizontal:8,borderRadius:12,marginTop:i===pair[0]?9:2}]}>
     <ExerciseThumb exercise={it} size={49}/><View style={[s.grow,{gap:3}]}>
      {pair[0]===i&&<T kind="kicker" style={{color:accent}}>{en?'Superset':'Supersarja'} · {pair.map(j=>day.items[j].tag).join(' → ')}</T>}
      <T kind="bold">{exerciseName(it,language)}</T>
      <T kind="small">{[it.tag,prescription(it),it.rest?fmt(it.rest):null].filter(Boolean).join('  ·  ')}</T>
      {!!last&&<T kind="small">{en?'Last time':'Viimeksi'} · {last}</T>}
     </View><Icon id="right" color={sub} size={17}/>
    </Pressable>
  })}
 </Box>
}
export function Today({db,plans,open,edit,start,guide,language,nav,openImport}){
 const en=language==='en',p=plans.find(x=>x.key===db.selected);
 const next=p&&db.next[p.key],pos=p&&position(p,next),phase=p?.phases[pos.phase],d=phase?.days[pos.day];
 return <View style={s.stack}>
  <Cover>
   <Text style={{color:'#D2C7FF',fontWeight:'800',fontSize:12,letterSpacing:1.6}}>{p?p.name.toUpperCase():'PLATESTACK  /  '+(en?'TRAINING':'TREENIT')}</Text>
   <Text style={{color:'white',fontSize:27,letterSpacing:-.75,fontWeight:'800',maxWidth:'86%'}}>{d&&next!==null?d.name:p?(en?'Program complete':'Ohjelma valmis'):(en?'Choose a workout':'Valitse treeni')}</Text>
   <Text style={{color:'#F0EDFF',fontSize:14,fontWeight:'500'}}>{d&&next!==null?phase.name+'  ·  '+(en?'Day ':'Päivä ')+(pos.day+1)+' / '+phase.days.length:en?'Pick a program or create your own':'Valitse ohjelma tai rakenna oma'}</Text>
   <Button style={{alignSelf:'flex-start',marginTop:5,minWidth:152}} title={d&&next!==null?(en?'Start workout':'Aloita treeni'):(en?'Program library':'Ohjelmapankki')} mode="hero" icon={d&&next!==null?'today':'plans'} onPress={()=>d&&next!==null?start(p,pos):nav('plans')}/>
  </Cover>
  {d&&next!==null?<><View style={s.between}><T kind="heading" style={s.grow}>{en?'Exercises':'Liikkeet'} · {d.items.length}</T>
    <Button title={en?'Change day':'Vaihda päivää'} mode="plain" icon="swap" onPress={()=>open(p)}/></View>
    {!!d.note&&<T kind="note">{d.note}</T>}
    <ListItems day={d} plan={p} pos={pos} db={db} guide={guide} language={language}/>
    <Button title={en?'Change program':'Vaihda ohjelmaa'} mode="soft" onPress={()=>nav('plans')}/>
    </>:<Bank plans={plans} db={db} open={open} edit={edit} en={en} openImport={openImport} compact/>}
 </View>
}
export function Program({p,pos,select,db,guide,start,edit,language,choose,pin}){
 const {accent,tint,soft,ink}=useInk(),en=language==='en',phase=p.phases[pos.phase],day=phase.days[pos.day],mine=db.plans.includes(p);
 const [more,setMore]=useState(false);
 const saved=db.next[p.key];
 const pinned=db.pinned?.includes(p.key);
 return <View style={s.stack}>
   <View style={s.row}><Folder index={Math.max(0,['shred','veteran','warrior','adv14','adv48'].indexOf(p.key))}/><T kind="title" style={s.grow}>{p.name}</T></View>
   {!mine&&<Button mode="soft" icon={pinned?'check':'plus'} title={pinned?(en?'In my programs · Unpin':'Omissa ohjelmissa · Poista pikavalinta'):(en?'Add entire program to my programs':'Lisää koko ohjelma omiin')} onPress={()=>pin(p,!pinned)}/>}
   {!!saved&&<Button mode="soft" title={(en?'Continue · ':'Jatka · ')+p.phases[saved.phase]?.name+' · '+(en?'Day ':'Päivä ')+(saved.day+1)} onPress={()=>select(position(p,saved))}/>}
   {p.phases.length>1&&<Box>
    <T kind="bold">{p.imported?(en?'Choose block':'Valitse jakso'):(en?'Choose week':'Valitse viikko')}</T>
    <View style={[s.wrap,{gap:6}]}>{p.phases.map((x,i)=><Pressable accessibilityRole="button" accessibilityState={{selected:i===pos.phase}} accessibilityLabel={x.name} key={i} onPress={()=>select({...pos,phase:i,day:0})}
     style={{borderRadius:12,backgroundColor:i===pos.phase?'#6549CF':soft,width:'14.5%',minHeight:44,justifyContent:'center',alignItems:'center'}}>
     <T kind="bold" style={{color:i===pos.phase?'white':ink}}>{i+1}</T></Pressable>)}</View>
   </Box>}
   <Box style={{gap:7}}>
    <T kind="heading">{phase.name}</T>
    {!!phase.note&&<T kind="note" numberOfLines={more?undefined:3}>{phase.note}</T>}
    {!!p.note&&<Button mode="plain" style={{alignSelf:'flex-start',minHeight:36}} onPress={()=>setMore(!more)} title={more?(en?'Hide notes':'Piilota ohjeet'):(en?'Program notes':'Ohjelman ohjeet')}/>}
    {more&&!!p.note&&<T kind="note">{p.note}</T>}
    {phase.days.map((d,i)=><Pressable key={i} accessibilityRole="button" accessibilityState={{selected:i===pos.day}} onPress={()=>select({...pos,day:i})}
     style={[s.row,{backgroundColor:pos.day===i?tint:soft,borderRadius:13,minHeight:52,padding:11}]}>
     <T kind="bold" style={{color:accent}}>{i+1}.</T><T kind="bold" style={[s.grow,{fontSize:15,color:i===pos.day?accent:ink}]}>{d.name}</T>
     {i===pos.day?<Icon id="check" color={accent} size={19}/>:<T kind="small">{d.items.length}</T>}
    </Pressable>)}
   </Box>
   <T kind="heading">{day.name}</T>
   {!!day.note&&<T kind="note">{day.note}</T>}
   <Button title={en?'Start workout':'Aloita treeni'} icon="today" onPress={()=>start(p,pos)}/>
   <Button title={en?'Set as next workout':'Valitse seuraavaksi treeniksi'} mode="soft" onPress={()=>choose(p,pos)}/>
   <Button mode="plain" icon="edit" title={mine?(en?'Edit program':'Muokkaa ohjelmaa'):p.phases.length===1?(en?'Copy to my programs':'Kopioi omiin ohjelmiin'):(en?'Copy this week to my programs':'Kopioi tämä viikko omiin ohjelmiin')} onPress={()=>edit(p,pos)}/>
   <ListItems day={day} plan={p} pos={pos} db={db} guide={guide} language={language}/>
   <Button title={en?'Start workout':'Aloita treeni'} icon="today" onPress={()=>start(p,pos)}/>
 </View>
}
