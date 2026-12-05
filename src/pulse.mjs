import {contacts,lamps} from './stock.mjs';

export function apply(board,key) {
  const contacted=contacts(board,key);
  const lights=lamps.filter(lamp=>board.lights.includes(lamp)!==contacted.includes(lamp));
  const record={kind:'pulse',key,contacted,later:[...lights],earlier:[...board.lights]};
  return {...board,lights,history:[...board.history,record]};
}

export function wedge(board) {
  if(board.wedge)throw new RangeError('The service wedge is already fitted.');
  return {...board,wedge:true,history:[...board.history,{kind:'wedge',earlier:[...board.lights],later:[...board.lights]}]};
}
