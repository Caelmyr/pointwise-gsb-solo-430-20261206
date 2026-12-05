import {boards,contacts,keys} from './stock.mjs';
import {cornerParity,reachable} from './reach.mjs';

export function desk(state) {
  const {count,paths}=reachable(state);
  const last=state.history.findLast(event=>event.kind==='pulse');
  return {source:boards[state.source],seal:state.wedge?'Opened · wedge fitted':'Original seal intact',
    lines:keys.map(key=>({key,contacts:contacts(state,key)})), lights:state.lights, count, paths,
    corner:cornerParity(state.lights), last};
}
