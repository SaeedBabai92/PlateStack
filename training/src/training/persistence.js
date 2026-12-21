import { useState, useEffect, useRef } from 'react';
import { read, write } from './store';
import { fresh } from './model';

// Keep writes ordered even if the user goes back to the diary during a save.
let tail=Promise.resolve();
export function useTraining() {
  const [data,setData]=useState(null);
  const [fault,setFault]=useState('');
  const [retry,refresh]=useState(0);
  const pending=useRef(null);
  const alive=useRef(true);
  useEffect(()=>{
    let valid=true;
    alive.current=true;
    tail.catch(()=>{}).then(read).then(value=>{
      const state=value==null?fresh():JSON.parse(value);
      if(state.version!==1||!Array.isArray(state.history)||!Array.isArray(state.plans)||!Array.isArray(state.custom)||!state.next)throw Error('Invalid workout data');
      if(valid){pending.current=state;setData(state);setFault('')}
    }).catch(()=>{if(valid)setFault('load')});
    return ()=>{valid=false;alive.current=false}
  },[retry]);
  function update(change){
    const state=typeof change==='function'?change(pending.current):change;
    pending.current=state;
    setData(state);
    tail=tail.catch(()=>{}).then(()=>write(JSON.stringify(state)));
    const notify=msg=>{if(alive.current&&pending.current===state)setFault(msg)};
    tail.then(()=>notify(''),()=>notify('save'));
  }
  return [data,update,fault,()=>fault==='load'?refresh(x=>x+1):update(pending.current)];
}
