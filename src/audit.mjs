import {mount} from './stock.mjs';
import {apply,wedge} from './pulse.mjs';
import {photo,verifyPhoto,width,height} from './plate.mjs';
import {contactVerdicts} from './planner.mjs';

// Replay the shift up to (but excluding) the given history index, then rebuild
// the witness state exactly as it stood immediately before that action.
export function stateAt(state,historyIndex) {
  if(historyIndex<0||historyIndex>state.history.length)throw new RangeError('Beat number is outside this shift.');
  const rebuilt=state.history.slice(0,historyIndex).reduce((board,event)=>
    event.kind==='pulse'?apply(board,event.key):wedge(board),mount(state.source));
  return rebuilt;
}

// Pulse beats are 1-based over real hand presses and ignore wedge entries.
export function pulseIndex(state,beat) {
  let seen=0;
  for(let index=0;index<state.history.length;index++){
    if(state.history[index].kind!=='pulse')continue;
    seen++;
    if(seen===beat)return index;
  }
  throw new RangeError(`This shift only recorded ${seen} real pulse beat(s).`);
}

export function beatEvent(state,beat) {
  const index=pulseIndex(state,beat);
  return {index,event:state.history[index],before:stateAt(state,index)};
}

const directionOf=(event,lamp)=>{
  const earlier=event.earlier.includes(lamp),later=event.later.includes(lamp);
  if(earlier===later)return 'none';
  return earlier?'litToDark':'darkToLit';
};
const directionText={darkToLit:'dark → lit',litToDark:'lit → dark',none:'no flip'};

// Judge one original PNG against one named beat. Missing files stay pending so
// the shift can be completed later without rewriting the archived record.
export function judgePhoto({state,beat,image}) {
  if(image==null)return {ok:'pending',reason:'Original PNG missing; held for later evidence.'};
  let index,event,before;
  try{({index,event,before}=beatEvent(state,beat));}
  catch(error){return {ok:'rejected',reason:error.message};}
  if(image.broken)return {ok:'rejected',reason:`Witness PNG is unreadable: ${image.broken}`,beat,key:event.key};
  if(image.width!==width||image.height!==height)
    return {ok:'rejected',reason:`Use the original ${width}×${height} relay witness PNG.`,beat,key:event.key};
  const verdict=verifyPhoto(before,image.rgba);
  if(verdict.includes('differs'))
    return {ok:'rejected',reason:'Original pixels disagree with the real state before this beat.',beat,key:event.key};
  if(verdict.includes('Awaiting'))
    return {ok:'pending',reason:'Transparent relay pixel still awaits native evidence.',beat,key:event.key};
  return {ok:'verified',reason:verdict,beat,key:event.key};
}

// Two original photos from the same shift can fully prove one contact while
// only showing one direction of another. Each (bus, lamp) pair is judged alone.
export function signOff({state,key,lamp,first,second}) {
  const pulses=state.history.map((event,index)=>({event,index})).filter(item=>item.event.kind==='pulse');
  const matches=pulses.filter(item=>item.event.key===key&&item.event.contacted.includes(lamp));
  const want={darkToLit:matches.some(item=>directionOf(item.event,lamp)==='darkToLit'),
    litToDark:matches.some(item=>directionOf(item.event,lamp)==='litToDark')};
  const photos=[{slot:'first',beat:first?.beat,image:first?.image??null},
    {slot:'second',beat:second?.beat,image:second?.image??null}].map(slot=>({...slot,judgement:judgePhoto({state,beat:slot.beat,image:slot.image})}));
  const contact=contactVerdicts(state).find(item=>item.key===key&&item.lamp===lamp);
  const reachable=Boolean(contact);
  const seen={darkToLit:false,litToDark:false};
  const foreign=[];
  for(const slot of photos){
    if(slot.judgement.ok!=='verified')continue;
    const event=state.history[pulseIndex(state,slot.beat)];
    // The original may be authentic yet show another bus's beat: it cannot
    // prove anything about this named (bus, lamp) contact.
    if(event.key!==key){foreign.push(slot.slot);continue;}
    const direction=directionOf(event,lamp);
    if(direction!=='none')seen[direction]=true;
  }
  const sameDirection=photos.every(slot=>slot.judgement.ok==='verified')
    &&(seen.darkToLit?1:0)+(seen.litToDark?1:0)===1;
  let decision,reason;
  if(!reachable){decision='rejected';reason='That named bus never reaches this lamp on the source sheet.';}
  else if(photos.some(slot=>slot.judgement.ok==='rejected')){decision='rejected';
    reason=photos.filter(slot=>slot.judgement.ok==='rejected').map(slot=>`${slot.slot}: ${slot.judgement.reason}`).join(' ');}
  else if(photos.some(slot=>slot.judgement.ok==='pending')){decision='pending';
    reason='Evidence incomplete; keep the original shift archived and supply the missing original PNG.';}
  else if(foreign.length){decision='rejected';
    reason=`The ${foreign.join(' and ')} original is authentic but records another bus's beat; it cannot prove ${key}→${lamp}. The same two photos may still support a different contact, judged separately.`;}
  else if(sameDirection){decision='rejected';
    reason=`Both originals only carry the same direction (${directionText[seen.darkToLit?'darkToLit':'litToDark']}); the reverse flip is unproven.`;}
  else if(seen.darkToLit&&seen.litToDark){decision='full';
    reason='Two original witness PNGs cover both flip directions of this exact contact.';}
  else {decision='rejected';reason='The submitted originals do not show this contact flipping through the named bus.';}
  return {contact:`${key}→${lamp}`,decision,reason,
    shiftRequires:{full:contact?.full??false,darkToLit:want.darkToLit,litToDark:want.litToDark},
    proven:{darkToLit:seen.darkToLit,litToDark:seen.litToDark},
    photos:photos.map(slot=>({slot:slot.slot,beat:slot.beat,key:slot.judgement.key??null,result:slot.judgement.ok,reason:slot.judgement.reason}))};
}

export {photo,width,height};
