export const lamps=Object.freeze('ABCDEFGHI'.split(''));
export const keys=Object.freeze(['R1','R2','R3','C1','C2','C3']);
export const boards=Object.freeze({intact:'Tern · intact contact',lifted:'Sable · lifted contact'});
const groups=Object.freeze({R1:'ABC',R2:'DEF',R3:'GHI',C1:'ADG',C2:'BEH',C3:'CFI'});

export function mount(source) {
  if(!Object.hasOwn(boards,source))throw new RangeError('Mount a registered relay sheet.');
  return {source,lights:['I'],wedge:false,history:[]};
}

export function contacts(board,key) {
  if(!Object.hasOwn(groups,key))throw new RangeError('Use a registered row or column key.');
  return [...(key==='R3'&&(board.wedge||board.source==='lifted')?'GH':groups[key])];
}
