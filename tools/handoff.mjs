#!/usr/bin/env node
// Successor bench handoff: reopen an original shift, name one bus and lamp,
// and judge two original 9×3 witness PNGs strictly from the archived history.
import {readFile} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {load} from '../src/session.mjs';
import {decodePng} from '../src/png.mjs';
import {signOff} from '../src/audit.mjs';

async function readImage(path) {
  if(!path)return null;
  try{return {...decodePng(await readFile(path)),name:basename(path)};}
  catch(error){return {broken:error.message,name:basename(path)};}
}

async function main() {
  const [shiftPath,key,lamp,firstBeat,firstPng,secondBeat,secondPng]=process.argv.slice(2);
  if(!shiftPath||!key||!lamp||!firstBeat){
    console.error('usage: handoff.mjs <shift.json> <bus> <lamp> <beat1> [png1] <beat2> [png2]');
    process.exit(2);
  }
  const {current}=load(await readFile(shiftPath,'utf8'));
  const loadSlot=async(beat,png)=>{
    if(!beat)return null;
    if(!png)return {beat:Number(beat),image:null};
    const image=await readImage(png);
    return {beat:Number(beat),image};
  };
  const first=await loadSlot(firstBeat,firstPng);
  const second=await loadSlot(secondBeat,secondPng);
  const result=signOff({state:current,key,lamp,
    first:first??{beat:null,image:null},
    second:second??{beat:null,image:null}});
  console.log(`contact ${result.contact} · decision: ${result.decision.toUpperCase()}`);
  console.log(`shift history requires dark→lit ${result.shiftRequires.darkToLit}, lit→dark ${result.shiftRequires.litToDark} (fully checked in shift: ${result.shiftRequires.full})`);
  console.log(`proven by the two originals: dark→lit ${result.proven.darkToLit}, lit→dark ${result.proven.litToDark}`);
  for(const photo of result.photos)console.log(`- ${photo.slot} photo · beat ${photo.beat ?? '-'} · ${photo.result}${photo.key?` · bus ${photo.key}`:''} · ${photo.reason}`);
  console.log(`reason: ${result.reason}`);
}
main();
