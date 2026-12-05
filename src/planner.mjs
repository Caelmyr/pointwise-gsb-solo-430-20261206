import {contacts,keys,lamps, mount} from './stock.mjs';
import {apply} from './pulse.mjs';

// A named contact is one (bus, lamp) pair the bus physically reaches.
export function contactList(source='intact') {
  const board=mount(source);
  return keys.flatMap(key=>contacts(board,key).map(lamp=>({key,lamp})));
}

// Replay a real pulse sequence on a freshly mounted sheet and keep every beat.
export function simulate(sequence,source='intact') {
  const board=mount(source);
  return sequence.reduce((state,key)=>apply(state,key),board);
}

// A contact is only fully checked when this shift physically flipped that exact
// lamp in BOTH directions through that exact named bus. Two buses sharing one
// lamp are always judged as separate contacts.
export function contactVerdicts(state) {
  const flips=new Map();
  for(const event of state.history) {
    if(event.kind!=='pulse')continue;
    for(const lamp of event.contacted) {
      const id=`${event.key}→${lamp}`;
      const before=event.earlier.includes(lamp);
      const after=event.later.includes(lamp);
      if(before===after)continue;
      const entry=flips.get(id)??{key:event.key,lamp,darkToLit:false,litToDark:false};
      if(!before&&after)entry.darkToLit=true;
      if(before&&!after)entry.litToDark=true;
      flips.set(id,entry);
    }
  }
  return contactList(state.source).map(({key,lamp})=>{
    const entry=flips.get(`${key}→${lamp}`);
    return {key,lamp,
      darkToLit:entry?.darkToLit??false,
      litToDark:entry?.litToDark??false,
      full:Boolean(entry?.darkToLit&&entry?.litToDark)};
  });
}

export const fullyChecked=state=>contactVerdicts(state).filter(item=>item.full);
export const fullCount=state=>fullyChecked(state).length;

// Enumerate every real pulse sequence up to the cap, keeping only the ones
// that genuinely end on the requested live lamp set. No wedge is ever used.
export function enumeratePlans({source='intact',cap=4,target=['A','B','F']}={}) {
  const wanted=new Set(target);
  const plans=[];
  const walk=(sequence,state)=>{
    if(state.lights.length===wanted.size&&state.lights.every(lamp=>wanted.has(lamp))) {
      const verdicts=contactVerdicts(state);
      const exercised=verdicts.filter(item=>item.darkToLit||item.litToDark);
      plans.push({sequence:[...sequence],presses:sequence.length,
        full:verdicts.filter(item=>item.full).length,
        touched:exercised.length,
        lampsTouched:new Set(exercised.map(item=>item.lamp)).size,
        verdicts,
        history:state.history,
        final:[...state.lights]});
    }
    if(sequence.length===cap)return;
    for(const key of keys)walk([...sequence,key],apply(state,key));
  };
  walk([],mount(source));
  return plans;
}

// A plan is dominated when another legal plan on the same source and cap uses
// no more presses while checking more contacts, or checks the same count with
// fewer presses.
export function paretoFrontier(plans) {
  return plans.filter(candidate=>!plans.some(other=>other!==candidate
    &&other.presses<=candidate.presses
    &&other.full>=candidate.full
    &&(other.presses<candidate.presses||other.full>candidate.full)));
}

export function planOrder({source='intact',cap=4,target=['A','B','F'],prefer='contacts'}={}) {
  const plans=enumeratePlans({source,cap,target});
  const frontier=paretoFrontier(plans);
  const lex=a=>a.sequence.join(',');
  const chosen=[...frontier].sort((a,b)=>
    prefer==='contacts'
      ?(b.full-a.full||a.presses-b.presses||b.touched-a.touched||b.lampsTouched-a.lampsTouched||lex(a).localeCompare(lex(b)))
      :(a.presses-b.presses||b.full-a.full||b.touched-a.touched||b.lampsTouched-a.lampsTouched||lex(a).localeCompare(lex(b))))[0];
  return {source,cap,target:[...target],plans,frontier,chosen};
}

// Full per-lamp, per-bus matrix for a plan, including untouched contacts.
export function contactGrid(state) {
  const verdicts=contactVerdicts(state);
  return keys.map(key=>({key,
    lamps:lamps.map(lamp=>{
      const item=verdicts.find(verdict=>verdict.key===key&&verdict.lamp===lamp);
      if(!item)return {lamp,reachable:false,darkToLit:false,litToDark:false,full:false};
      return {lamp,reachable:true,darkToLit:item.darkToLit,litToDark:item.litToDark,full:item.full};
    })}));
}
