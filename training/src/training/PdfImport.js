import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { pickPdf } from './pickPdf';
import { importProgram } from './pdfPlan';
import { prescription } from './model';
import { supersetCount } from './supersets';
import { Box, Button, Field, T, s, useInk } from './ui';

const errors = {
  PDF_ENCRYPTED: ['Valitse suojaamaton PDF-tiedosto.', 'Choose an unlocked PDF.'],
  PDF_TOO_LARGE: ['Jaa tiedosto pienempiin osiin. Yksi PDF saa olla enintään 32 Mt ja 80 sivua.', 'Split the program into smaller files. One PDF can have up to 80 pages and 32 MiB.'],
  PDF_NO_TEXT: ['Tekstiä ei löytynyt. Kokeile selkeämpää PDF:ää tai liitä teksti alle.', 'No text found. Try a clearer PDF or paste the routine below.'],
  PDF_NO_ROWS: ['Liikkeitä ja sarjoja ei tunnistettu. Voit liittää tai kirjoittaa treenin alle.', 'No exercises with sets were found. Paste or type your workout below.'],
  PDF_UNAVAILABLE: ['Tiedostovalitsin vaatii Treeni-APK:n tai selaimen.', 'The file picker requires the Training APK or a web browser.'],
  PDF_BUSY: ['Edellinen tiedosto on vielä käsittelyssä.', 'The previous file is still being processed.'],
  PDF_READ_ERROR: ['Luku epäonnistui. Varmista, että tiedosto aukeaa ja on ladattu laitteelle.', 'Could not read the file. Check that it opens and is available on this device.'],
};

export function PdfImport({plans, exercises, en, top, edit, save}) {
  const {accent,c,tint}=useInk();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [preview,setPreview]=useState(null);
  const [text,setText]=useState('');
  const [paste,setPaste]=useState(false);
  const [expanded,setExpanded]=useState(0);
  const reading=useRef(false);
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false}},[]);
  async function load(manual=false){
    if(reading.current) return;
    reading.current=true;
    setError('');setBusy(true);
    try {
      const file=manual?{text}:await pickPdf();
      if(!file || !alive.current) return;
      const parsed=importProgram(file,plans,exercises,en);
      setPreview({...parsed,ocr:file.ocr,partial:file.partial});
      setExpanded(0);setPaste(false);top();
    } catch(e) {
      if(!alive.current) return;
      setError(errors[e.code]?e.code:errors[e.message]?e.message:'PDF_READ_ERROR');
      setPaste(true);top();
    } finally {
      reading.current=false;
      if(alive.current) setBusy(false);
    }
  }
  if(busy) return <Box><ActivityIndicator color={accent}/><T accessibilityLiveRegion="polite">
    {en?'Reading the program on this device…':'Luetaan ohjelmaa tällä laitteella…'}</T>
    <T kind="note">{en?'Scanned pages can take longer.':'Kuvina tallennettujen sivujen luku voi kestää hetken.'}</T>
  </Box>;
  if(!preview) return <View style={s.stack}>
    <T kind="title">{en?'Import a program':'Tuo ohjelma'}</T>
    <Box>
      <T kind="bold">{en?'From a PDF file':'PDF-tiedostosta'}</T>
      <T kind="note">{en?'Choose a file and review the training days, exercises and supersets before saving. Each import creates a separate program.':'Valitse tiedosto ja tarkista treenipäivät, liikkeet ja supersarjat ennen tallentamista. Jokainen tuonti luo oman ohjelman.'}</T>
      <Button title={en?'Choose PDF':'Valitse PDF'} icon="import" onPress={()=>load()}/>
      <T kind="small">{Platform.OS==='android'
        ?(en?'Choose Dropbox in the file picker if available. Otherwise, download the PDF to your phone first.':'Valitse tiedosto puhelimesta tai tiedostovalitsimen Dropboxista. Jos Dropbox ei näy, lataa PDF ensin puhelimeen.')
        :(en?'Choose a local file or a file in a synced Dropbox folder. For scans, use the Android app.':'Valitse tiedosto laitteelta tai synkronoidusta Dropbox-kansiosta. Kokeile skannatuille sivuille Android-sovellusta.')}</T>
      <T kind="small">{en?'Only the workout plan is saved. The original PDF stays where you selected it.':'Vain ohjelma tallennetaan. Alkuperäinen PDF jää omaan kansioonsa.'}</T>
    </Box>
    {!!error&&<T accessibilityRole="alert" style={{color:c.danger}}>{errors[error][en?1:0]}</T>}
    <Button mode="soft" title={paste?(en?'Hide text field':'Piilota tekstikenttä'):(en?'Paste workout text':'Liitä ohjelma tekstinä')} onPress={()=>setPaste(!paste)}/>
    {paste&&<Box>
      <T kind="note">{en?'One exercise per line. Use A1 and A2 for a superset.':'Kirjoita yksi liike riville. Merkitse supersarja esimerkiksi A1 ja A2.'}</T>
      <Field multiline value={text} onChangeText={setText} style={{minHeight:135,textAlignVertical:'top'}} maxLength={600000}
        accessibilityLabel={en?'Workout text':'Ohjelman teksti'}
        placeholder={en?'Day 1\nA1 Bench press 4 × 5\nA2 Barbell row 4 × 8 90 s':'Päivä 1\nA1 Penkkipunnerrus 4 × 5\nA2 Kulmasoutu 4 × 8 90 s'}/>
      <Button disabled={!text.trim()} title={en?'Create preview':'Luo esikatselu'} onPress={()=>load(true)}/>
    </Box>}
  </View>;
  const {plan,summary,ocr,partial}=preview;
  const days=plan.phases.flatMap(p=>p.days.map(day=>({day,phase:p.name})));
  const pairs=days.reduce((n,x)=>n+supersetCount(x.day.items),0);
  const rename=name=>setPreview({...preview,plan:{...plan,name}});
  const duplicate=plans.some(p=>p.name.toLowerCase()===plan.name.trim().toLowerCase());
  return <View style={s.stack}>
    <T kind="title">{en?'Review program':'Tarkista ohjelma'}</T>
    <Box>
      <T kind="bold">{en?'Program name':'Ohjelman nimi'}</T>
      <Field value={plan.name} onChangeText={rename} maxLength={90} accessibilityLabel={en?'Program name':'Ohjelman nimi'}/>
      {duplicate&&<T kind="note">{en?'Another program has this name. Both will be kept.':'Samanniminen ohjelma on jo olemassa. Molemmat säilyvät.'}</T>}
      <View style={s.wrap}>{[[days.length,en?'Days':'Päivät'],[summary.rows,en?'Exercises':'Liikkeet'],[pairs,en?'Supersets':'Supersarjat']].map(([n,label])=>
        <View key={label} style={{flex:1,borderRadius:12,backgroundColor:tint,padding:10,minWidth:85}}>
          <T kind="heading" style={{color:accent}}>{n}</T><T kind="small">{label}</T>
        </View>)}</View>
      <T kind="note">{en?'Compare against the original. Set ranges start at the lower end. Check units, rest times and missing movements.':'Vertaa alkuperäiseen ohjelmaan. Sarjamäärissä käytetään vaihteluvälin alarajaa. Tarkista kirjaustavat, tauot ja mahdolliset puuttuvat liikkeet.'}</T>
      {ocr&&<T kind="bold">{en?'Text recognition was used. Check digits carefully.':'Käytettiin kuvantunnistusta. Tarkista etenkin numerot.'}</T>}
      {partial&&<T kind="bold">{en?'Some pages could not be read.':'Kaikkia sivuja ei voitu lukea.'}</T>}
      {summary.duplicateTags.length>0&&<View style={{gap:4}}>
        <T kind="bold">{en?'Two consecutive exercises have the same label. If they form a superset, pair them in the editor.':'Peräkkäisillä liikkeillä on sama tunnus. Jos ne kuuluvat supersarjaan, yhdistä ne muokkausnäkymässä.'}</T>
        {summary.duplicateTags.map((row,i)=><T kind="small" key={i}>{row}</T>)}
      </View>}
      {summary.missed.length>0&&<View style={{gap:4}}>
        <T kind="bold">{en?'Check unrecognized rows':'Tarkista tunnistamatta jääneet rivit'}</T>
        {summary.missed.slice(0,5).map((row,i)=><T kind="small" key={i}>{row}</T>)}
        {summary.missed.length>5&&<T kind="small">{en?'Additional rows were skipped.':'Myös muita rivejä jäi pois.'}</T>}
      </View>}
      <Button title={en?'Edit before saving':'Muokkaa ennen tallennusta'} mode="soft" icon="edit" onPress={()=>edit(plan)}/>
      <Button title={en?'Save as new program':'Tallenna uutena ohjelmana'} icon="check" disabled={!plan.name.trim()} onPress={()=>save({...plan,name:plan.name.trim()})}/>
    </Box>
    {days.map(({day,phase},i)=><Box key={i}>
      {plan.phases.length>1&&<T kind="kicker">{phase}</T>}
      <Button title={day.name+' · '+day.items.length} mode="soft" icon={expanded===i?'close':'right'} onPress={()=>setExpanded(expanded===i?-1:i)}/>
      {expanded===i&&day.items.map((it,j)=><View key={j}>
        <T kind="bold">{[it.tag,it.name].filter(Boolean).join('  ')}</T>
        <T kind="note">{[prescription(it),it.rest+' s',it.hint].filter(Boolean).join('  ·  ')}</T>
      </View>)}
    </Box>)}
    <Button title={en?'Start over':'Aloita tuonti alusta'} mode="plain" onPress={()=>{setPreview(null);setPaste(!!text);top()}}/>
  </View>;
}
