import assert from 'node:assert/strict';
import test from 'node:test';
import {contacts,keys,lamps,mount} from '../src/stock.mjs';
import {apply,wedge} from '../src/pulse.mjs';
import {cornerParity,reachable} from '../src/reach.mjs';
import {desk} from '../src/station.mjs';
import {photo,verifyPhoto,width} from '../src/plate.mjs';
import {csv,load,replay,save} from '../src/session.mjs';

const tern=()=>mount('intact');
const sable=()=>mount('lifted');
const run=(state,seq=keys)=>seq.reduce(apply,state);

test('stock | original states carry only I and a sealed board',()=>{assert.deepEqual(tern(),{source:'intact',lights:['I'],wedge:false,history:[]});assert.equal(lamps.length,9);});
test('stock | six real row and column buses are tagged in physical order',()=>assert.deepEqual(keys,['R1','R2','R3','C1','C2','C3']));
test('stock | only R3 I disconnects while C3 still reaches the same lamp',()=>{assert.deepEqual(contacts(tern(),'R3'),['G','H','I']);assert.deepEqual(contacts(sable(),'R3'),['G','H']);assert.deepEqual(contacts(sable(),'C3'),['C','F','I']);});
test('stock | an invalid mount or bus is rejected cleanly',()=>{assert.throws(()=>mount('open'),/registered/);assert.throws(()=>contacts(tern(),'D2'),/registered/);});
test('stock | disconnected hardware has no effect on the other five buses',()=>{for(const key of keys.filter(k=>k!=='R3'))assert.deepEqual(contacts(tern(),key),contacts(sable(),key));});

test('pulse | two original observations are equal before the optional real probe',()=>{const presses=['R1','C2'];const a=run(tern(),presses),b=run(sable(),presses);assert.deepEqual(a.history,b.history);assert.deepEqual(a.history.map(s=>s.later.join('')),['ABCI','ACEHI']);});
test('pulse | fitting the one real wedge does not silently change lit I',()=>{const worked=wedge(tern());assert.deepEqual(worked.lights,['I']);assert.deepEqual(contacts(worked,'R3'),['G','H']);assert.equal(worked.wedge,true);assert.throws(()=>wedge(worked),/already/);});
test('pulse | using one bus twice truly reverts and keeps both pulses',()=>{const reverted=run(tern(),['C3','C3']);assert.deepEqual(reverted.lights,['I']);assert.equal(reverted.history.length,2);assert.deepEqual(reverted.history[0].later,['C','F']);});
test('pulse | applying an active row flips both lit and dark contacts',()=>assert.deepEqual(apply(apply(tern(),'R1'),'C2').lights,['A','C','E','H','I']));
test('pulse | the wedge cannot alter the actual contacts taken by an earlier row',()=>{const after=wedge(apply(tern(),'R3'));assert.deepEqual(after.history[0].contacted,['G','H','I']);assert.deepEqual(contacts(after,'R3'),['G','H']);});

test('reach | complete and interrupted boards have 32 and 64 reachable patterns',()=>{assert.deepEqual(reachable(tern()),{count:32,paths:[]});assert.deepEqual(reachable(sable()),{count:64,paths:[keys]});});
test('reach | an all-key plan alone does not make the intact board dark',()=>{assert.deepEqual(run(tern()).lights,['I']);assert.deepEqual(run(wedge(tern())).lights,[]);});
test('reach | original corners stay odd on every ordinary bus from the starting pattern',()=>{for(const key of keys)assert.equal(cornerParity(apply(tern(),key).lights),1);});
test('reach | a real lift allows the odd corner parity to change with R3',()=>assert.equal(cornerParity(apply(sable(),'R3').lights),0));
test('reach | the reached dark board includes the empty continuation',()=>assert.deepEqual(reachable(run(sable())).paths,[[]]));

test('station | readout for a live pulse is bound to the actual original contacts',()=>{const display=desk(wedge(apply(tern(),'R3')));assert.deepEqual(display.last.contacted,['G','H','I']);assert.deepEqual(display.lines[2].contacts,['G','H']);});
test('station | open seal is named even for a previously lifted original',()=>assert.match(desk(wedge(sable())).seal,/Opened/));
test('station | original board names remain distinct after fitting the same wedge',()=>assert.notEqual(desk(wedge(tern())).source,desk(wedge(sable())).source));
test('station | before any real pulse no theoretical contact is called the latest evidence',()=>assert.equal(desk(tern()).last,undefined));
test('station | record of all-dark only appears after the six effective impulses',()=>{assert.equal(desk(run(wedge(tern()),keys.slice(0,-1))).lights.length,3);assert.equal(desk(run(wedge(tern()))).lights.length,0);});

test('plate | a rotated same-lit-count image disagrees with actual original positions',()=>{const a=apply(tern(),'R3'),b=apply(tern(),'C3');assert.equal(a.lights.length,b.lights.length);assert.match(verifyPhoto(a,photo(b)),/differs/);});
test('plate | a transparent true contact leaves pending native evidence',()=>{const state=apply(sable(),'R3');const image=photo(state);image[4*(width+6)+3]=0;assert.match(verifyPhoto(state,image),/Awaiting/);});
test('plate | the kept seal carries a different native pixel from the opened seal',()=>assert.notDeepEqual(photo(tern()).slice(-4),photo(wedge(tern())).slice(-4))); 
test('plate | an authentic native photo verifies and preserves its real width',()=>{const state=run(wedge(tern()));assert.equal(photo(state).length,108);assert.match(verifyPhoto(state,photo(state)),/verified/);});
test('plate | unsupported dimensions cannot be passed by a direct caller',()=>assert.throws(()=>verifyPhoto(tern(),[]),/9×3/));

test('session | original half-shift preserves real old contacts after switching boards',()=>{const mid=run(wedge(tern()),keys.slice(0,3));const replaced=load(save(sable(),[mid]));assert.deepEqual(replay(replaced.archive[0]),mid);assert.deepEqual(run(replaced.archive[0],keys.slice(3)).lights,[]);});
test('session | contact forging with unchanged terminal lamps fails the evidence replay',()=>{const forged=apply(tern(),'R1');forged.history[0].contacted=['A'];assert.throws(()=>replay(forged),/disagree/);});
test('session | serialized typed actions recover original bits and seal',()=>{const state=run(wedge(tern()));assert.deepEqual(load(save(state,[])).current,state);});
test('session | actual CSV leaves every repeated pulse and original lamp transition',()=>{const rows=csv(run(tern(),['C3','C3'])).trim().split('\n');assert.equal(rows.length,19);assert.equal(rows[9],'1,pulse,C3,I,true,1,0');assert.equal(rows[18],'2,pulse,C3,I,true,0,1');});
test('session | unsupported archives or hollow handoff files are refused',()=>{assert.throws(()=>load('{}'),/Open/);assert.throws(()=>replay({source:'intact',history:[{kind:'inspect'}]}),/Unknown/);});
