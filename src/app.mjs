import {lamps,mount} from './stock.mjs';
import {apply,wedge} from './pulse.mjs';
import {desk} from './station.mjs';
import {height,photo,verifyPhoto,width} from './plate.mjs';
import {csv,load,replay,save} from './session.mjs';
import {planOrder} from './planner.mjs';
import {signOffCanvas} from './handoff-ui.mjs';

const get=id=>document.getElementById(id);
let current=mount('intact');
let archive=[];
function node(tag,text) {const field=document.createElement(tag);field.textContent=text;return field;}
function notice(id,text,bad=false){get(id).textContent=text;get(id).dataset.error=String(bad);}
function render(){
  const report=desk(current);
  get('source').value=current.source;get('source-label').textContent=report.source;
  get('seal').textContent=report.seal;get('wedge').disabled=current.wedge;
  get('reach').textContent=`${report.count} reachable patterns`;
  get('corners').textContent=`Four-corner parity · ${report.corner?'odd':'even'}`;
  get('path').textContent=report.paths.length?report.paths[0].length?`Fewest pulses to dark · ${report.paths.toSorted((a,b)=>a.length-b.length)[0].join(' → ')}`:'All lamps are dark.':'No switch sequence can darken this pattern.';
  get('last').textContent=report.last?`${report.last.key} touched ${report.last.contacted.join(', ')}.`:'No pulse has run.';
  lamps.forEach(code=>{
    const lamp=document.querySelector(`[data-lamp="${code}"]`);
    const on=report.lights.includes(code);lamp.dataset.lit=on;lamp.dataset.hit=report.last?.contacted.includes(code)??false;
    lamp.replaceChildren(node('strong',code),node('span',on?'Lit':'Dark'));
  });
  const changes=current.history.map(event=>node('li',event.kind==='wedge'?'Opened the seal and isolated the R3 → I branch.':`${event.key} touched ${event.contacted.join('')}. Live lamps · ${event.later.join('')||'none'}.`));
  get('log').replaceChildren(...(changes.length?changes:[node('li','No actions recorded.')]));
  const selection=get('view').value;
  get('view').replaceChildren(new Option('Current witness','current'),...archive.map((item,index)=>new Option(`${index+1} · ${item.source} · ${item.history.length} actions`,String(index))));
  if([...get('view').options].some(option=>option.value===selection))get('view').value=selection;
}
function act(change,text){try{current=change();render();notice('feedback',text);}catch(error){notice('feedback',error.message,true);}}
function image(){const canvas=node('canvas','');canvas.width=width;canvas.height=height;return canvas;}
function send(state,suffix,blob){const link=node('a','');link.href=URL.createObjectURL(blob);link.download=`row-${state.source}-${state.history.length}-${suffix}`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),3000);}
const selected=()=>get('view').value==='current'?current:replay(archive[Number(get('view').value)]);
function text(state,suffix,content,type){send(state,suffix,new Blob([content],{type}));}
function bind(id,action){get(id).addEventListener('change',async event=>{const file=event.target.files[0];event.target.value='';if(!file)return;try{await action(file);}catch(error){notice('audit',error.message,true);}});}
document.querySelectorAll('[data-key]').forEach(button=>button.addEventListener('click',()=>act(()=>apply(current,button.dataset.key),`${button.dataset.key} pulsed on the current relay board.`)));
get('mount').addEventListener('click',()=>act(()=>{const source=mount(get('source').value);get('view').value='current';return source;},'New shift mounted with I lit.'));
get('wedge').addEventListener('click',()=>act(()=>wedge(current),'Service wedge fitted under the broken seal. Lamp states are retained.'));
get('archive').addEventListener('click',()=>{archive.push(structuredClone(current));render();notice('audit',`Witness ${archive.length} archived.`);});
get('png').addEventListener('click',()=>{const state=selected(),canvas=image();canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(photo(state)),width,height),0,0);canvas.toBlob(blob=>send(state,'witness.png',blob),'image/png');});
get('csv').addEventListener('click',()=>{const state=selected();text(state,'pulses.csv',csv(state),'text/csv');});
get('witness').addEventListener('click',()=>{const state=selected();text(state,'witness.json',JSON.stringify(state,null,2)+'\n','application/json');});
get('save').addEventListener('click',()=>text(current,'shift.json',save(current,archive),'application/json'));
bind('open',async file=>{const session=load(await file.text());current=session.current;archive=session.archive;get('view').value='current';render();notice('audit','Original Row Contact shift reopened.');});
bind('verify',async file=>{
  const bitmap=await createImageBitmap(file);
  try{
    if(bitmap.width!==width||bitmap.height!==height)throw new RangeError('Use the original 9×3 relay witness PNG.');
    const context=image().getContext('2d');context.drawImage(bitmap,0,0);
    const result=verifyPhoto(selected(),context.getImageData(0,0,width,height).data);notice('audit',result,result.includes('differs'));
  }finally{bitmap.close();}
});
function listItem(text){const item=document.createElement('li');item.textContent=text;return item;}
get('plan').addEventListener('click',()=>{
  const cap=Number(get('cap').value);
  const order=planOrder({source:current.source,cap,target:['A','B','F']});
  const chosen=order.chosen;
  get('plan-result').textContent=`Adopt ${chosen.sequence.join(' → ')} · ${chosen.presses} real beat(s) · ${chosen.full} fully verified contact(s) · ${chosen.touched} contacts touched · ends on ${chosen.final.join('')}`;
  get('plan-frontier').replaceChildren(...order.frontier.map(item=>listItem(
    `${item.presses} beat(s) · ${item.full} full · ${item.touched} touched · ${item.sequence.join(' → ')}`)));
  notice('feedback',`Draft prepared for the ${cap}-beat cap; press the bus keys on the panel to execute it for real.`);
});
const readPng=input=>new Promise(resolve=>{
  const file=input.files[0];
  if(!file)return resolve(null);
  createImageBitmap(file).then(bitmap=>{
    try{
      const context=image().getContext('2d');context.drawImage(bitmap,0,0);
      const imageData=context.getImageData(0,0,bitmap.width,bitmap.height);
      resolve({width:bitmap.width,height:bitmap.height,rgba:imageData.data});
    }finally{bitmap.close();}
  }).catch(error=>resolve({broken:error.message,width:0,height:0}));
});
get('sign-off').addEventListener('click',async()=>{
  const key=get('sign-key').value,lamp=get('sign-lamp').value;
  const slot=async(beatId,pngId)=>{
    const beat=Number(get(beatId).value);
    if(!beat)return {beat:null,image:null};
    return {beat,image:await readPng(get(pngId))};
  };
  try{
    const result=signOffCanvas({state:current,key,lamp,
      first:await slot('sign-beat-1','sign-png-1'),
      second:await slot('sign-beat-2','sign-png-2')});
    get('sign-result').textContent=`${result.contact} · ${result.decision.toUpperCase()} · ${result.reason}`;
    get('sign-result').dataset.error=String(result.decision==='rejected');
    get('sign-detail').replaceChildren(...result.photos.map(photo=>listItem(
      `${photo.slot} · beat ${photo.beat ?? '-'}${photo.key?` · ${photo.key}`:''} · ${photo.result} · ${photo.reason}`)));
  }catch(error){notice('sign-result',error.message,true);}
});
render();
