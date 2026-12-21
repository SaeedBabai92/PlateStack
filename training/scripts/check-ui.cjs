// Local smoke test for the native training screens. Uses the real program model,
// persistence queue and React components. Storage is in-memory only.
// Run with node scripts/check-ui.cjs. Use --example to skip personal programs.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const babel = require('@babel/core');
const React = require('react');
const base = path.resolve(__dirname, '../src/training');
const useExample = process.argv.includes('--example') ||
  !fs.existsSync(path.join(base, 'privatePlans.native.js'));

// Keep the smoke test runnable in a checkout without the owner's program data.
function examplePrograms() {
  const items = ['4A', '4B', 'A1', 'A2'].map((tag, i) => ({
    name: 'Testiliike ' + (i + 1), g: 'ch', type: 'kg', n: 2, lo: 8, hi: 8,
    targets: ['8', '6'], rest: 30, tag,
  }));
  return [{
    key: 'example', name: 'Esimerkki',
    phases: [1, 2].map(week => ({
      name: 'Viikko ' + week,
      days: [1, 2, 3].map(day => ({ name: 'Päivä ' + day, items })),
    })),
  }];
}
const files = new Map();
let language='fi';
let pickedFile = null;
const onLanguage=value=>{language=value;};
let stored = null, slots = new Map(), frame, cursor, effects, live, controls, screen;
function slot(init) {
  const i = cursor++;
  if (!(i in frame)) frame[i] = init();
  return frame[i];
}
const hooks = {
  ...React,
  createContext: value => ({value}),
  useContext: context => context.value,
  memo: fn => fn,
  useState(initial) {
    const obj = slot(() => ({ value: typeof initial === 'function' ? initial() : initial }));
    return [obj.value, v => { obj.value = typeof v === 'function' ? v(obj.value) : v; }];
  },
  useMemo: fn => fn(),
  useRef: current => slot(() => ({ current })),
  useEffect(fn, deps) {
    const state = slot(() => ({}));
    if (deps && state.deps && deps.every((x,i) => x === state.deps[i])) return;
    state.deps = deps;
    effects.push(() => { state.cleanup?.(); state.cleanup = fn(); });
  },
};
const noop = () => {};
const stubs = {
  react: hooks,
  'react-native': new Proxy({
    Keyboard: {dismiss: noop}, Platform: {OS: 'android'}, BackHandler: {addEventListener: () => ({remove:noop})},
    StyleSheet: {create: x => x, hairlineWidth:1}
  }, {get:(x,k) => x[k] || k}),
  'react-native-svg': {__esModule:true,default:'Svg',Path:'Path',Polyline:'Polyline',Circle:'Circle',SvgXml:'SvgXml'},
  '../storage/backup': {saveFile:noop},
  './pickPdf': {pickPdf: async () => pickedFile},
  './store': {read: async () => stored, write: async value => {stored=value;}},
};
function load(key) {
  if (key in stubs) return stubs[key];
  if (!key.startsWith('.')) return require(key);
  if (key.endsWith('.json')) return require(path.resolve(base,key));
  if (key === './privatePlans') {
    if (useExample) return {__esModule:true,default:examplePrograms()};
    key = './privatePlans.native';
  }
  if (files.has(key)) return files.get(key);
  const file = path.resolve(base, key.endsWith('.js') ? key : key + '.js');
  const exports = {};
  files.set(key, exports);
  const {code} = babel.transformSync(fs.readFileSync(file, 'utf8'), {
    filename:file, configFile:false, babelrc:false,
    plugins:[[require('@babel/plugin-transform-react-jsx'),{runtime:'automatic'}],
      require('@babel/plugin-transform-modules-commonjs')]
  });
  const localRequire = name => {
    if (!name.startsWith('.')) return load(name);
    const relative = path.posix.join(path.posix.dirname(key),name);
    return load(relative.startsWith('.') ? relative : './'+relative);
  };
  new Function('require','exports','setInterval','clearInterval',code)(localRequire,exports,noop,noop);
  return exports;
}
const Training = load('./Training').default;
const plans = load('./privatePlans').default;
const db = () => JSON.parse(stored);
function visit(x, where) {
  if (x==null || typeof x==='boolean') return '';
  if (Array.isArray(x)) return x.map((child,i)=>visit(child,where+'/'+i)).filter(Boolean).join(' ');
  if (typeof x!=='object') return String(x);
  const {type,props}=x;
  assert.ok(type, 'Unknown component at '+where);
  if (typeof type==='function') {
    const id = where+'@'+type.name+':'+x.key;
    frame = slots.get(id) || [];
    live.set(id,frame);
    cursor=0;
    return visit(type(props),id);
  }
  const label=type==='Text' && Array.isArray(props.children)
    ?props.children.map((v,i)=>visit(v,where+'#'+i)).join('')
    :visit(props.children,where+'#');
  if(props.onPress || props.onChangeText) controls.push({...props,text:props.accessibilityLabel||label||props.placeholder});
  return label;
}
async function render() {
  effects=[];live=new Map();controls=[];
  screen=visit(content?content():React.createElement(Training,{language,onLanguage,onBack:noop}),'app');
  for(const [id,rows] of slots) if(!live.has(id)) rows.forEach(v=>v.cleanup?.());
  slots=live;
  effects.forEach(effect=>effect());
  await new Promise(resolve=>setImmediate(resolve));
}
const matching = label => controls.filter(c=>typeof label==='function'?label(c.text):label===c.text);
function find(label) {
  const found=matching(label)[0];
  assert.ok(found,'Missing '+label+' in '+controls.map(c=>c.text).join(' | '));
  return found;
}
async function press(label) {
  const c=find(label); assert.ok(!c.disabled);
  c.onPress(); await render();
}
async function fill(label,value) {
  const c=find(label); assert.notEqual(c.editable,false);
  c.onChangeText(value);await render();
}
async function remount() {
  slots=new Map();
  await render();await render();
}
let content;
async function checkPairEditor(){
  const { PlanEditor }=load('./PlanEditor');
  const { LiveWorkout: Live }=load('./LiveWorkout');
  language='fi';
  let draft=JSON.parse(JSON.stringify(examplePrograms()[0]));
  draft.imported=true;draft.phase=1;draft.index=0;
  let saved=null;
  content=()=>React.createElement(PlanEditor,{draft, onChange:next=>draft=next, onSave:next=>saved=next, language});
  await remount();
  await press('Pura supersarja · 4A');
  assert.equal(draft.phases[1].days[0].items[0].tag,undefined);
  await press('Yhdistä supersarjaksi · Testiliike 1 + Testiliike 2');
  assert.equal(draft.phases[1].days[0].items[0].tag,'B1');
  await fill('Liikkeen nimi','');
  await press('Viikko 1');
  await press('Tallenna ohjelma');
  assert.equal(saved,null);
  assert.equal(draft.phase,1);
  assert.ok(screen.includes('Anna liikkeelle nimi'));
  await fill('Liikkeen nimi','Muokattu');
  await press('Toistot');
  await press('Päälihasryhmä · Rinta ▾');
  await press('Selkä');
  await fill('Päivän nimi','Selkä ja rinta');
  await press('Tallenna ohjelma');
  assert.equal(saved.phase,1);
  assert.equal(saved.phases.length,2);
  assert.equal(saved.phases[0].days[0].items[0].name,'Testiliike 1');
  assert.equal(saved.phases[1].days[0].name,'Selkä ja rinta');
  const first=saved.phases[1].days[0].items[0];
  assert.deepEqual([first.name,first.g,first.type,first.tag,first.rest],['Muokattu','ba','bw','B1',0]);
  console.log('PASS editor edits Week 2 without changing Week 1, creates and splits pairs, validates and corrects imported exercises');
  const {begin,position}=load('./model');
  let active=begin(saved,position(saved,{phase:1,day:0}),[]);
  content=()=>React.createElement(Live,{a:active,history:[],language,patch:next=>active=next,top:noop});
  await remount();
  await press('Tee erikseen');
  assert.equal(active.items[0].solo,true);
  assert.equal(matching('Kuittaa ja vaihda').length,0);
  await press('Jatka supersarjana');
  await press('Kuittaa ja vaihda');
  assert.equal(active.focus,1);
  assert.equal(active.end,0);
  await fill('kg 1','20');
  await press('Kuittaa ja vaihda');
  assert.equal(active.focus,0);
  assert.ok(active.end>Date.now());
  assert.ok(screen.includes('Kierros 2/2'));
  assert.ok(screen.includes('Lepo · B2'));
  await press('Ohita lepo');
  assert.equal(active.end,0);
  language='en';await render();await press('Log and switch');
  assert.equal(active.focus,1);
  await press('Log remaining set');
  assert.ok(screen.includes('Complete'));
  console.log('PASS alternate, complete rounds, skip rest, FI and EN');
  language='fi';
  content=null;
}
async function checkImport() {
  const before = db();
  await press('Ohjelmat'); await press('Tuo ohjelma PDF:stä');
  const choose = async file => {
    pickedFile=file;
    await press('Valitse PDF'); await render();
  };
  await choose(null);
  assert.deepEqual(db(),before);
  await choose({name:'Testi.pdf',text:'not a workout'});
  assert.ok(screen.includes('Liikkeitä ja sarjoja ei tunnistettu'));
  assert.deepEqual(db(),before);
  const source={name:'Testi.pdf',text:'Päivä 1\nA1 Penkkipunnerrus 4 x 5\nA2 Kulmasoutu 4 x 8 90 s'};
  await choose(source);
  assert.ok(screen.includes('Tarkista ohjelma'));
  assert.deepEqual(db(),before);
  await press('Tallenna uutena ohjelmana');
  const first=db().plans[0];
  assert.deepEqual(first.phases[0].days[0].items.map(i=>i.tag),['A1','A2']);
  await press('Aloita treeni'); await fill('kg 1','20'); await press('Kuittaa ja vaihda');
  const active=db().active;
  assert.equal(active.focus,1);
  await press('Ohjelmat'); await press('Tuo ohjelma PDF:stä');
  await choose(source);
  assert.equal(find('Ohjelman nimi').value,'Testi (2)');
  await press('Tallenna uutena ohjelmana');
  await remount();
  assert.equal(db().plans.length,before.plans.length+2);
  assert.notEqual(db().plans[0].key,first.key);
  assert.deepEqual(db().plans.slice(1),[first,...before.plans]);
  assert.deepEqual(db().active,active);
  assert.deepEqual(db().history,before.history);
  await press('Ohjelmat'); await press('Tuo ohjelma PDF:stä');
  await press('Liitä ohjelma tekstinä');
  await fill('Ohjelman teksti','Viikko 1\nKyykky 3x10\nViikko 2\nKyykky 3x8');
  await press('Luo esikatselu'); await press('Muokkaa ennen tallennusta');
  await press('Viikko 2'); await fill('Liikkeen nimi','Askelkyykky');
  await press('Tallenna ohjelma');
  const phases=db().plans[0].phases;
  assert.deepEqual(phases.map(p=>p.days[0].items[0].name),['Kyykky','Askelkyykky']);
  assert.notEqual(phases[0].days[0].items[0].id,phases[1].days[0].items[0].id);
  assert.deepEqual(db().history,before.history);
  console.log('PASS cancel, invalid PDF, preview, same PDF twice, active session, history, text fallback and weekly edits');
}
async function main(){
  console.log(useExample ? 'Using synthetic program.' : 'Using local programs: '+plans.length);
  const plan=plans.find(p=>p.phases.length>1);
  assert.ok(plan, 'Expected a multi-week program');
  const folder=label=>label?.startsWith(plan.name+' ');
  await remount();
  assert.ok(screen.includes('PlateStack') && screen.includes('Offline'));
  assert.equal(matching('Etusivu').length,0);
  await press('EN');
  assert.equal(language,'en');
  find('Program library');
  await press('FI');
  assert.equal(language,'fi');
  console.log('PASS standalone heading and language switch in both directions');
  await press('Ohjelmapankki');
  for(const p of plans) {
    const row = label=>label?.startsWith(p.name+' ');
    assert.equal(matching(row).length,1);
    await press(row);
    assert.ok(screen.includes(p.name));
    find('Aloita treeni');
    await press('Takaisin');
  }
  await press(folder);
  await press('Lisää koko ohjelma omiin');
  assert.deepEqual(db().pinned,[plan.key]);
  assert.equal(db().plans.length,0);
  await press('Takaisin');
  assert.ok(screen.includes('Omat ohjelmat'));
  assert.equal(matching(folder).length,2);
  await remount();
  assert.equal(matching(folder).length,2);
  await press(folder);
  for(const phase of plan.phases) find(phase.name);
  console.log('PASS bank opens all folders, all weeks pinnable together, pin survives remount');
  const phase=plan.phases[1];
  await press(phase.name);
  await press(text=>text?.startsWith('2. '+phase.days[1].name));
  await press('Aloita treeni');
  assert.deepEqual([db().active.phase,db().active.day],[1,1]);
  assert.equal(db().active.name,phase.days[1].name);
  await press('Lopeta');
  assert.equal(matching('Tallenna treeni').length,0);
  await press('Jatka treeniä');
  const focus=db().active.items.findIndex(x=>x.type==='kg'&&x.sets.length>1);
  assert.ok(focus>=0);
  const movement=db().active.items[focus];
  await press('Kaikki liikkeet');
  await press(text=>text?.startsWith((focus+1)+'. '+movement.name));
  await press('Kuittaa sarja 1');
  assert.ok(screen.includes('Tarkista rivi'));
  await fill('kg 1','12,5');await fill('Toistot 1','7');
  await press('Kuittaa sarja 1');
  assert.equal(find('kg 2').value,'12,5');
  assert.equal(find('kg 1').editable,false);
  await press('Ohjelmat');await press(folder);await press('Aloita treeni');
  assert.ok(screen.includes('Treeni on kesken'));
  await press('Jatka treeniä');
  await remount();
  assert.equal(find('kg 1').value,'12,5');
  assert.equal(find('Toistot 1').value,'7');
  await press('Peru kuittaus 1');await press('Kuittaa sarja 1');
  await fill('kg 2','0');await fill('Toistot 2','10');await press('Kuittaa sarja 2');
  await press('Lopeta');await press('Tallenna treeni');
  assert.ok(screen.includes('Treeni tallennettu'));
  assert.equal(db().history.length,1);
  assert.equal(db().history[0].items.length,1);
  assert.deepEqual(db().history[0].items[0].sets.map(s=>[s.w,s.r]),[[12.5,7],[0,10]]);
  assert.equal(db().active,null);
  assert.deepEqual(db().next[plan.key],{key:plan.key,phase:1,day:2});
  console.log('PASS week/day selection, start, empty validation, decimal and zero-kg entry, undo, resume, busy guard, save, advancement');
  await press('Näytä kehitys');
  assert.ok(screen.includes('12,5'));
  await press('Ohjelmat');await press(folder);await press('Omissa ohjelmissa · Poista pikavalinta');
  assert.deepEqual(db().pinned,[]);
  assert.equal(db().history.length,1);
  await press(text=>text?.startsWith('2. '+phase.days[1].name));
  await press('Valitse seuraavaksi treeniksi');
  await press('Aloita treeni');
  await press('Kaikki liikkeet');
  await press(text=>text?.startsWith((focus+1)+'. '+movement.name));
  assert.deepEqual(['kg 1','Toistot 1','kg 2','Toistot 2'].map(k=>find(k).value),['12,5','7','0','10']);
  await press('Hylkää keskeneräinen treeni');await press('Hylkää treeni');
  assert.equal(db().history.length,1);
  assert.equal(db().active,null);
  console.log('PASS progress screen, unpin retains history, same day prefilled, discard preserves saved history');
  for (const [prefix, partner] of [['4A','4B'],['A1','A2']]) {
    const first = day => day.items.findIndex(it=>it.tag?.startsWith(prefix));
    const pair = day => first(day)>=0 && day.items[first(day)+1]?.tag?.startsWith(partner);
    const paired = plans.find(p=>p.phases[0].days.some(pair));
    const d = paired.phases[0].days.findIndex(pair);
    const day = paired.phases[0].days[d];
    const idx=first(day);
    await press('Ohjelmat');await press(label=>label?.startsWith(paired.name+' '));
    await press(label=>label?.startsWith((d+1)+'. '+day.name));
    await press('Aloita treeni');await press('Kaikki liikkeet');
    await press(label=>label?.startsWith((idx+1)+'. '+day.items[idx].name));
    const firstItem=db().active.items[idx],secondItem=db().active.items[idx+1];
    for (let i=0;i<firstItem.n;i++) {
      find('Kuittaa sarja '+(i+1));
      if(firstItem.targets) assert.ok(screen.includes('◎ '+firstItem.targets[i]));
    }
    if(firstItem.type==='kg') await fill('kg 1','15');
    await press('Kuittaa sarja 1');await press('Seuraava · '+secondItem.name);
    assert.equal(db().active.focus,idx+1);
    if(secondItem.type==='kg') await fill('kg 1','15');
    await press('Kuittaa sarja 1');await press('Seuraava · '+firstItem.name);
    assert.equal(db().active.focus,idx);
    await press('Hylkää keskeneräinen treeni');await press('Hylkää treeni');
    console.log('PASS '+prefix+'/'+partner+' superset switch, return and row numbers');
  }
  await press('Ohjelmat');await press('Luo oma');
  await fill('Ohjelman nimi','Oma testi');
  await fill('Päivän nimi','Testipäivä');
  await press('+ Lisää liike');
  await fill('Hae liikettä','Penkkipunnerrus');
  await press('Valitse Penkkipunnerrus');
  await press('Tallenna ohjelma');
  assert.equal(db().plans.length,1);
  assert.equal(db().plans[0].name,'Oma testi');
  await press('Aloita treeni');
  assert.equal(db().active.name,'Testipäivä');
  assert.equal(db().active.items[0].name,'Penkkipunnerrus');
  await press('Hylkää keskeneräinen treeni');await press('Hylkää treeni');
  console.log('PASS create and start a custom program using the exercise library');
  await checkImport();
  await checkPairEditor();
}
main().catch(e=>{console.error(e);process.exitCode=1;});
