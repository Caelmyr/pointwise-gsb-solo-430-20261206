#!/usr/bin/env node
// Draft and actually execute one Row Contact work order against the intact,
// sealed Tern sheet. Every beat flips real lamps; nothing is unsealed.
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lamps} from '../src/stock.mjs';
import {planOrder,contactGrid,simulate} from '../src/planner.mjs';
import {csv,save} from '../src/session.mjs';
import {photo} from '../src/plate.mjs';
import {encodePng} from '../src/png.mjs';

const cap=Number(process.argv[2]??4);
if(![2,4].includes(cap))throw new RangeError('Supported caps for this ticket are 2 or 4.');
const outDir=join('orders',`cap-${cap}`);
await mkdir(outDir,{recursive:true});

const order=planOrder({source:'intact',cap,target:['A','B','F'],prefer:'contacts'});
const plan=order.chosen;
const finalState=simulate(plan.sequence);
if(finalState.wedge)throw new Error('A sealed ticket must never fit the wedge.');
if(finalState.lights.join('')!=='ABF')throw new Error('Plan did not finish on A, B, F.');

// One original 9×3 PNG per real beat, holding the true state before that
// press, plus the terminal witness. N matches the history length on the bench.
const witnessDir=join(outDir,'witnesses');await mkdir(witnessDir,{recursive:true});
const snapshots=[];
for(let n=0;n<=finalState.history.length;n++){
  const state={...finalState,history:finalState.history.slice(0,n),
    lights:n===0?['I']:finalState.history[n-1].later};
  const file=`row-intact-${n}-witness.png`;
  await writeFile(join(witnessDir,file),encodePng(Buffer.from(photo(state)),9,3));
  snapshots.push({beat:n,file,live:[...state.lights]});
}

await writeFile(join(outDir,'shift.json'),save(finalState,[]));
await writeFile(join(outDir,'pulses.csv'),csv(finalState));

const grid=contactGrid(finalState);
const rows=[];
rows.push(`# Row Contact work order · cap ${cap} beats · intact Tern`);
rows.push('');
rows.push(`- Source sheet: Tern · intact contact (original seal retained, no wedge)`);
rows.push(`- Start lamps: I only · required end lamps: A, B, F`);
rows.push(`- Adopted sequence (real presses, all counted): ${plan.sequence.map((key,i)=>`${i+1}. ${key}`).join('  ')}`);
rows.push(`- Actual beats: ${plan.presses} · fully verified contacts: ${plan.full} · distinct contacts exercised in one direction: ${plan.touched} · lamps touched: ${plan.lampsTouched}`);
rows.push('');
rows.push('## Pareto check under the same source sheet and press cap');
const summary=new Map();
for(const item of order.plans){const id=`${item.presses} beat(s) / ${item.full} fully verified`;
  if(!summary.has(id)||item.touched>summary.get(id).touched)summary.set(id,item);}
[...summary.values()].sort((a,b)=>a.presses-b.presses||b.full-a.full).forEach(item=>rows.push(
  `- ${item.presses} beat(s) can reach A B F with ${item.full} fully verified contact(s); best in that class touches ${item.touched} contacts (e.g. ${item.sequence.join(' → ')})`));
rows.push('');
rows.push('Frontier plans kept after the dominance test:');
order.frontier.forEach(item=>rows.push(`- ${item.presses} beat(s) · ${item.full} full · ${item.touched} touched · ${item.sequence.join(' → ')}`));
const shortest=order.frontier.filter(item=>item.presses<plan.presses).sort((a,b)=>a.presses-b.presses)[0];
const richest=[...order.frontier].filter(item=>item.presses===plan.presses).sort((a,b)=>b.full-a.full)[0];
if(shortest)rows.push(``,
  `Trade-off note: the shorter admissible choice is ${shortest.sequence.join(' → ')} (${shortest.presses} beat(s), ${shortest.full} fully verified). `+
  `The adopted plan spends ${plan.presses-shortest.presses} extra beat(s) to gain ${plan.full-shortest.full} fully verified contact(s); `+
  `taking the short plan would save those ${plan.presses-shortest.presses} beat(s) and leave all ${plan.full} verified contacts unproven in both directions.`);
if(richest&&richest!==plan&&(richest.touched!==plan.touched||richest.full!==plan.full))rows.push(``,
  `Same-beat alternative ${richest.sequence.join(' → ')} reaches ${richest.full} fully verified contacts but only exercises ${richest.touched} distinct contacts against ${plan.touched} for the adopted plan, so it is not better and the deterministic lexicographic tie-break stands.`);
rows.push('');
rows.push('## Beat-by-beat real lamp record');
finalState.history.forEach((event,index)=>rows.push(
  `${index+1}. ${event.key} flips ${event.contacted.join('')} · before ${event.earlier.join('')||'none'} · after ${event.later.join('')||'none'} · witness row-intact-${index}-witness.png`));
rows.push(`Terminal state ${finalState.lights.join('')} · witness row-intact-${finalState.history.length}-witness.png`);
rows.push('');
rows.push('## Contact grid (FULL = lit→dark and dark→lit both observed on this exact bus→lamp pair)');
rows.push(['bus',...lamps].join(','));
for(const line of grid)rows.push([line.key,...line.lamps.map(cell=>!cell.reachable?'n/a':cell.full?'FULL':cell.darkToLit&&cell.litToDark?'BOTH':cell.darkToLit?'up':cell.litToDark?'down':'untouched')].join(','));
rows.push('');
const gaps=grid.flatMap(line=>line.lamps.filter(cell=>cell.reachable&&!cell.full).map(cell=>`${line.key}→${cell.lamp}`));
rows.push(`## Gaps (${gaps.length} contacts not fully verified this shift)`);
rows.push(gaps.join('; '));
await writeFile(join(outDir,'report.md'),rows.join('\n')+'\n');

console.log(`cap ${cap}: adopted ${plan.sequence.join(' → ')} (${plan.presses} beats, ${plan.full} full, ${plan.touched} touched, final ${finalState.lights.join('')})`);
console.log(`wrote ${outDir}/{shift.json,pulses.csv,report.md,witnesses/*.png}`);
