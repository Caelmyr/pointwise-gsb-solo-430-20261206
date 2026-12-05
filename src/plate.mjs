import {lamps} from './stock.mjs';

export const width=9;
export const height=3;
const marker=Object.freeze([108,119,164,255]);
const contact=Object.freeze([52,116,105,255]);
const open=Object.freeze([70,82,91,255]);
const dark=Object.freeze([31,36,53,255]);
const lit=Object.freeze([245,182,85,255]);
const seal=Object.freeze([85,151,157,255]);
const broken=Object.freeze([177,81,70,255]);

export function photo(state) {
  const last=state.history.findLast(event=>event.kind==='pulse');
  return [...lamps.map(lamp=>state.lights.includes(lamp)?lit:dark),
          ...lamps.map(lamp=>last?.contacted.includes(lamp)?contact:open),
          ...lamps.map((_,i)=>i===width-1?(state.wedge?broken:seal):marker)].flat();
}

export function verifyPhoto(state,image) {
  const original=photo(state);
  if(image.length!==original.length)throw new RangeError('Use the original 9×3 relay witness PNG.');
  let pending=false;
  for(let offset=0;offset<original.length;offset+=4) {
    if(image[offset+3]===0){pending=true;continue;}
    if(original.slice(offset,offset+4).some((value,index)=>value!==image[offset+index]))return 'Original lamp, contact or seal differs from the witness.';
  }
  return pending?'Awaiting native relay pixels.':'Actual lamps, contacts and seal verified.';
}
