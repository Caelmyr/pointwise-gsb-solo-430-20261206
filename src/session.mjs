import {lamps,mount} from './stock.mjs';
import {apply,wedge} from './pulse.mjs';

function equal(a,b) {
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&equal(a[key],b[key]));
}

export function replay(witness) {
  if(!Array.isArray(witness?.history)||witness.history.length>250)throw new RangeError('Open a supported Row Contact history.');
  const rebuilt=witness.history.reduce((state,event)=>{
    if(event?.kind==='pulse')return apply(state,event.key);
    if(event?.kind==='wedge')return wedge(state);
    throw new RangeError('Unknown relay action.');
  },mount(witness.source));
  if(!equal(rebuilt,witness))throw new RangeError('Original contacts or lamp history disagree.');
  return rebuilt;
}

export function save(state,archive) {return JSON.stringify({schema:'row-contact@1',current:state,archive},null,2)+'\n';}

export function load(text) {
  const stored=JSON.parse(text);
  if(stored?.schema!=='row-contact@1'||!Array.isArray(stored.archive)||stored.archive.length>100)throw new RangeError('Open a Row Contact shift.');
  const current=replay(stored.current);
  stored.archive.forEach(replay);
  return {current,archive:stored.archive};
}

export function csv(state) {
  const rows=['step,action,key,lamp,contact,before,after'];
  state.history.forEach((event,index)=>{
    for(const lamp of lamps)rows.push([index+1,event.kind,event.key??'',lamp,
      event.contacted?.includes(lamp)??false,Number(event.earlier.includes(lamp)),Number(event.later.includes(lamp))].join(','));
  });
  return rows.join('\n')+'\n';
}
