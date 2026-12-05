import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {mount} from '../src/stock.mjs';
import {apply,wedge} from '../src/pulse.mjs';
import {photo} from '../src/plate.mjs';
import {load} from '../src/session.mjs';
import {contactVerdicts,enumeratePlans,paretoFrontier,planOrder,simulate,contactList,fullCount} from '../src/planner.mjs';
import {judgePhoto,signOff,stateAt,beatEvent} from '../src/audit.mjs';
import {encodePng,decodePng} from '../src/png.mjs';

const pngOf=state=>({width:9,height:3,rgba:Buffer.from(photo(state))});
const beforeBeat=(state,beat)=>stateAt(state,beatEvent(state,beat).index);

test('planner | only even press counts can reach A B F from the sealed I-only board',()=>{
  const plans=enumeratePlans({cap:4});
  assert.deepEqual([...new Set(plans.map(p=>p.presses))].sort(),[2,4]);
  assert.ok(plans.every(p=>p.final.join('')==='ABF'));
});
test('planner | the cap-4 frontier is exactly two beats/zero checks versus four beats/three checks',()=>{
  const {frontier,chosen}=planOrder({cap:4});
  const profile=frontier.map(p=>`${p.presses}:${p.full}`).sort();
  assert.ok(profile.every(value=>value==='2:0'||value==='4:3'));
  assert.ok(profile.includes('2:0')&&profile.includes('4:3'));
  assert.equal(chosen.presses,4);
  assert.equal(chosen.full,3);
  assert.equal(chosen.sequence.join(','),'C1,C1,C3,R1');
  assert.equal(chosen.touched,9);
});
test('planner | no dominated plan survives: same presses never beat more checks, same checks never beat fewer presses',()=>{
  const plans=enumeratePlans({cap:4});
  for(const kept of paretoFrontier(plans)){
    assert.equal(plans.some(other=>other!==kept&&other.presses<=kept.presses&&other.full>=kept.full
      &&(other.presses<kept.presses||other.full>kept.full)),false);
  }
});
test('planner | cap 2 still opens a legal ticket on the same source sheet, with zero fully verified contacts',()=>{
  const order=planOrder({cap:2});
  assert.equal(order.plans.length,2);
  assert.ok(order.plans.every(p=>p.presses===2&&p.full===0));
  assert.equal(simulate(order.chosen.sequence).lights.join(''),'ABF');
});
test('planner | a contact needs both real flip directions on the same named bus and lamp',()=>{
  const state=simulate(['C1','C1','C3','R1']);
  const full=contactVerdicts(state).filter(item=>item.full).map(item=>`${item.key}→${item.lamp}`);
  assert.deepEqual(full.sort(),['C1→A','C1→D','C1→G']);
  // Lamp A is touched by both C1 and R1; each contact is still judged alone.
  const r1a=contactVerdicts(state).find(item=>item.key==='R1'&&item.lamp==='A');
  assert.equal(r1a.full,false);
  assert.equal(r1a.darkToLit,true);
});
test('planner | returning to the start-looking lamp pattern keeps the real beats and inspections',()=>{
  const mid=simulate(['C1','C1']);
  assert.deepEqual(mid.lights,['I']);
  assert.equal(mid.history.length,2);
  assert.equal(fullCount(mid),3);
});
test('planner | every intact board offers eighteen separate named contacts',()=>{
  assert.equal(contactList('intact').length,18);
});

test('png | native 9×3 RGBA witness survives encode and decode byte for byte',()=>{
  const state=simulate(['C1','C1','C3']);
  const rgba=Buffer.from(photo(state));
  const decoded=decodePng(encodePng(rgba,9,3));
  assert.equal(decoded.width,9);assert.equal(decoded.height,3);
  assert.equal(Buffer.compare(decoded.rgba,rgba),0);
});
test('png | a non-PNG buffer and a truncated header are refused',()=>{
  assert.throws(()=>decodePng(Buffer.from('not a png')),/native PNG/);
  assert.throws(()=>decodePng(encodePng(Buffer.from(photo(mount('intact'))),9,3).subarray(0,20)),/IHDR|checksum|PNG/);
});

test('audit | two originals showing both directions sign the contact off as full',()=>{
  const state=simulate(['C1','C1','C3','R1']);
  const result=signOff({state,key:'C1',lamp:'A',
    first:{beat:1,image:pngOf(beforeBeat(state,1))},
    second:{beat:2,image:pngOf(beforeBeat(state,2))}});
  assert.equal(result.decision,'full');
  assert.deepEqual(result.proven,{darkToLit:true,litToDark:true});
});
test('audit | two same-direction originals are rejected even when the pixels are authentic',()=>{
  const state=simulate(['C1','C1','C3','R1']);
  const result=signOff({state,key:'C3',lamp:'C',
    first:{beat:3,image:pngOf(beforeBeat(state,3))},
    second:{beat:3,image:pngOf(beforeBeat(state,3))}});
  assert.equal(result.decision,'rejected');
  assert.match(result.reason,/same direction/);
});
test('audit | an authentic photo of another bus beat cannot prove the named contact',()=>{
  const state=simulate(['C1','C1','C3','R1']);
  const result=signOff({state,key:'C3',lamp:'C',
    first:{beat:3,image:pngOf(beforeBeat(state,3))},
    second:{beat:4,image:pngOf(beforeBeat(state,4))}});
  assert.equal(result.decision,'rejected');
  assert.match(result.reason,/another bus/);
  // Judged separately for its real contact, the same pair supports R1→C only
  // in one direction, so it still cannot be full.
  const other=signOff({state,key:'R1',lamp:'C',
    first:{beat:3,image:pngOf(beforeBeat(state,3))},
    second:{beat:4,image:pngOf(beforeBeat(state,4))}});
  assert.notEqual(other.decision,'full');
});
test('audit | a witness from the wrong beat fails the original pixel comparison',()=>{
  const state=simulate(['C1','C1','C3','R1']);
  const result=judgePhoto({state,beat:1,image:pngOf(beforeBeat(state,3))});
  assert.equal(result.ok,'rejected');
  assert.match(result.reason,/disagree/);
});
test('audit | a missing original stays pending and the archived shift remains reviewable',()=>{
  const state=simulate(['C1','C1']);
  const result=signOff({state,key:'C1',lamp:'G',
    first:{beat:1,image:pngOf(beforeBeat(state,1))},
    second:{beat:2,image:null}});
  assert.equal(result.decision,'pending');
});
test('audit | beat numbers outside the real pulse history are rejected with the record intact',()=>{
  const state=simulate(['C1','C1']);
  const result=signOff({state,key:'C1',lamp:'A',
    first:{beat:1,image:pngOf(beforeBeat(state,1))},
    second:{beat:9,image:pngOf(beforeBeat(state,1))}});
  assert.equal(result.decision,'rejected');
  assert.match(result.photos[1].reason,/only recorded 2/);
});
test('audit | wedge actions never count as a pulse beat in the handoff numbering',()=>{
  const state=apply(wedge(mount('intact')),'R3');
  const event=beatEvent(state,1);
  assert.equal(event.event.key,'R3');
  assert.equal(stateAt(state,event.index).wedge,true);
});
test('audit | the exported shift reopens through the normal bench loader and still signs off',async()=>{
  const saved=await readFile('orders/cap-4/shift.json','utf8');
  const {current}=load(saved);
  const result=signOff({state:current,key:'C1',lamp:'D',
    first:{beat:1,image:pngOf(stateAt(current,beatEvent(current,1).index))},
    second:{beat:2,image:pngOf(stateAt(current,beatEvent(current,2).index))}});
  assert.equal(result.decision,'full');
});
