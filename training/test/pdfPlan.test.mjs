import assert from 'node:assert/strict';
import test from 'node:test';
import { importProgram, linkPlan, programMovements } from '../src/training/pdfPlan.js';
import { supersetAt, supersetCount } from '../src/training/supersets.js';
import { begin, position, prescription } from '../src/training/model.js';

const source = {name:'Strength_test.pdf', text:[
  'RINTA, YLÄSELKÄ','Liike Sarjat Toistot Tempo Palautus',
  'A1 Penkkipunnerrus käsipainoilla 4 5 31X1 - -',
  'A2 Kulmasoutu tangolla 4 8 20X1 90 -',
  'B1 Vipunosto 3-4 12 2111 - -','B2 Ylätalja 3 10 3011 60 *',
  'C1 Punnerrus 3 12 20X1 - -','C2 Leuanveto 3 8 20X1 60 -',
  'D1 Esimerkkiliike 2 10 2011 - -','D2 Lankku 2 30 s - 45 -',
  'Tehokeinot (halutessa)', 'A1 Pudotus 4 8'
].join('\n')};

test('a Finnish table retains adjacent pairs, tempo, rest and the minimum of a set range',()=>{
  const {plan,summary}=importProgram(source);
  const a=begin(plan,position(plan),[]);
  assert.equal(plan.name,'Strength test');
  assert.equal(a.name,'RINTA, YLÄSELKÄ');
  assert.equal(summary.rows,8);
  assert.equal(supersetCount(a.items),4);
  assert.deepEqual(supersetAt(a.items,1),[0,1]);
  assert.deepEqual(a.items.map(i=>i.rest),[0,90,0,60,0,60,0,45]);
  assert.deepEqual(a.items.slice(0,2).map(i=>[i.n,i.lo,i.hi]),[[4,5,5],[4,8,8]]);
  assert.equal(a.items[0].hint,'Tempo 31X1');
  assert.equal(a.items[2].n,3);
  assert.match(a.items[2].hint,/3-4/);
  assert.equal(a.items[7].type,'time');
});

test('each import is a separate editable plan with stable movement identities',()=>{
  const plans=[];
  for(let i=0;i<20;i++)plans.push(importProgram(source,plans).plan);
  assert.equal(new Set(plans.map(p=>p.key)).size,20);
  assert.equal(plans[19].name,'Strength test (20)');
  const items=plans[0].phases[0].days[0].items;
  const bank=programMovements(plans,[]);
  assert.equal(bank.length,8);
  assert.equal(bank.filter(e=>e.name==='Esimerkkiliike').length,1);
  const copy=structuredClone(plans[0]);
  copy.phases[0].days[0].items[0].type='time';
  const edited=linkPlan(copy,bank);
  assert.notEqual(edited.phases[0].days[0].items[0].id,items[0].id);
  assert.equal(items[0].type,'kg');
  assert.ok(!JSON.stringify(plans).includes('Tehokeinot'));
});

test('English text, multiple days, 1A/1B, seconds, time ranges, and rest units',()=>{
  const {plan}=importProgram({text:'Day 1: Push\n1A Bench press 3 x 8–12\n1B Barbell row 3 × 10 rest 2 min\nDay 2\nPlank 3 x 30-45 s 60 s'},[],[],true);
  const [a,b]=plan.phases[0].days;
  assert.equal(plan.name,'New program');
  assert.equal(supersetCount(a.items),1);
  assert.equal(prescription(a.items[0]),'3 × 8–12');
  assert.equal(a.items[1].rest,120);
  assert.equal(b.items[0].type,'time');
  assert.equal(prescription(b.items[0]),'3 × 30–45 s');
});

test('week-specific prescriptions are isolated from the next movement',()=>{
  const text='VIIKOT 1–4\fRINTA\nLiike Sarjat Toistot Tempo\n1. vko: 4 x 10 20X1\n2. vko: 4 x 8 20X1\nA Penkkipunnerrus 120 -\n3. vko: 4 x 10 20X1\n4. vko: 4 x 6 30X1\nB Vipunosto 3-4 10 30X0 60 *';
  const {plan,summary}=importProgram({text});
  assert.equal(summary.rows,8);
  assert.deepEqual(plan.phases.map(p=>p.days[0].items[0].lo),[10,8,10,6]);
  assert.deepEqual(plan.phases.map(p=>p.days[0].items[1].rest),[60,60,60,60]);
  assert.ok(!JSON.stringify(plan).includes('byWeek'));
});

test('a split set sequence preserves each target, and an unclear line is reported',()=>{
  const {plan,summary}=importProgram({text:'Päivä 1\nLiike Sarjat Toistot Tempo\n3 3+3+3 30X0\nC Hack-kyykky 60+ -\n1 9 2210\nD1 Epäselvä rivi'});
  assert.deepEqual(plan.phases[0].days[0].items[0].targets,['3+3+3','3+3+3','3+3+3','9']);
  assert.deepEqual(summary.missed,['D1 Epäselvä rivi']);
});

test('timed warm-ups, spaced OCR tags and duplicate labels can coexist',()=>{
  const {plan,summary}=importProgram({text:'Päivä 1\n10min alkucardio crossari\nA 1 Penkkipunnerrus 4x5\nA 2 Kulmasoutu 4x8\nB1 Vipunosto 3x10\nB1 Hauiskääntö 3x10'});
  const {items}=plan.phases[0].days[0];
  assert.equal(prescription(items[0]),'1 × 10 min');
  assert.equal(items[0].g,'cardio');
  assert.equal(supersetCount(items),1);
  assert.deepEqual(summary.duplicateTags,['Päivä 1 · B1 · Hauiskääntö']);
});

test('unreadable, empty and oversized documents do not create an empty program',()=>{
  assert.throws(()=>importProgram({text:'   '}),/PDF_NO_TEXT/);
  assert.throws(()=>importProgram({text:'A1 No sets\nB1 No reps\nPage 2'}),/PDF_NO_ROWS/);
  for(const text of ['A'.repeat(600001),'Day 1\f'.repeat(80),'Kyykky 3x10\n'.repeat(121),
    'Viikot 1-24\n'+'Kyykky 3x10\n'.repeat(110)]){
    assert.throws(()=>importProgram({text}),/PDF_TOO_LARGE/);
  }
});
