import {contacts,keys,lamps} from './stock.mjs';

const positions=new Map(lamps.map((lamp,index)=>[lamp,1<<index]));
const bits=names=>names.reduce((result,name)=>result|positions.get(name),0);
const cornerMask=bits(['A','C','G','I']);

export function cornerParity(lights) {
  const mask=bits(lights)&cornerMask;
  return [0,2,6,8].reduce((value,index)=>value^((mask>>index)&1),0);
}

export function reachable(state) {
  const initial=bits(state.lights);
  const masks=keys.map(key=>bits(contacts(state,key)));
  const patterns=new Set();
  const paths=[];
  for(let choice=0;choice<1<<keys.length;choice++) {
    let final=initial;
    const sequence=[];
    for(const [index,change] of masks.entries())if(choice&(1<<index)) {
      final^=change;sequence.push(keys[index]);
    }
    patterns.add(final);
    if(final===0)paths.push(sequence);
  }
  return {count:patterns.size,paths};
}
