// Headless smoke test for app.mjs with a minimal DOM stub. Not a product file;
// exercises the planner and handoff wiring without a real browser.
const elements=new Map();
function makeElement(id){
  return {id,value:'',textContent:'',dataset:{},files:[],disabled:false,options:[],
    children:[],listeners:{},
    addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);},
    async dispatch(type,payload){for(const fn of (this.listeners[type]??[]))await fn(payload);},
    replaceChildren(...kids){this.children=kids;},
    querySelector(){return makeElement('q');},
    appendChild(child){this.children.push(child);return child;},
    remove(){},click(){this.dispatch('click');},
    getContext(){return {putImageData(){},drawImage(){},getImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})};}};
}
const ids=['source','source-label','seal','wedge','reach','corners','path','last','log','view','feedback','audit',
  'mount','archive','png','csv','witness','save','open','verify','cap','plan','plan-result','plan-frontier',
  'sign-key','sign-lamp','sign-beat-1','sign-png-1','sign-beat-2','sign-png-2','sign-off','sign-result','sign-detail'];
ids.forEach(id=>elements.set(id,makeElement(id)));
elements.get('source').value='intact';
elements.get('cap').value='4';
globalThis.document={
  getElementById:id=>elements.get(id),
  querySelector:()=>makeElement('lamp'),
  querySelectorAll:()=>{
    const busButtons={};
    for(const key of ['R1','R2','R3','C1','C2','C3'])busButtons[key]={dataset:{key},listeners:{},
      addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);},click(){this.listeners.click[0]();}};
    globalThis.busButtons=busButtons;
    return Object.values(busButtons);
  },
  createElement:tag=>({tag,textContent:'',href:'',download:'',width:0,height:0,
    getContext(){return {putImageData(){},drawImage(){},getImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})};},
    replaceChildren(){},appendChild(){},remove(){},click(){},toBlob(cb){cb(new Blob([new Uint8Array(4)]));}}),
  body:{append(){}}};
globalThis.URL={createObjectURL:()=>'blob:x',revokeObjectURL(){}};
globalThis.Blob=class{constructor(parts){this.parts=parts;}};
globalThis.ImageData=class{constructor(data,w,h){this.data=data;this.width=w;this.height=h;}};
globalThis.structuredClone=value=>JSON.parse(JSON.stringify(value));
globalThis.setTimeout=fn=>fn();
globalThis.Option=class{constructor(text,value){this.text=text;this.value=value;}};
globalThis.createImageBitmap=async()=>({width:9,height:3,close(){}});

(async()=>{
  await import('../src/app.mjs');
  const planEl=elements.get('plan');
  planEl.dispatch('click');
  console.log('planner panel:',elements.get('plan-result').textContent);
  if(!elements.get('plan-result').textContent.includes('C1 → C1 → C3 → R1'))throw new Error('planner wiring failed');

  elements.get('cap').value='2';planEl.dispatch('click');
  console.log('cap2 panel:',elements.get('plan-result').textContent);
  if(!elements.get('plan-result').textContent.includes('2 real beat(s)'))throw new Error('cap switch failed');

  // Execute the adopted plan on the real bench, one bus key at a time.
  for(const key of ['C1','C1','C3','R1'])busButtons[key].click();
  if(!elements.get('feedback').textContent.includes('pulsed'))throw new Error('real press path failed');

  elements.get('sign-key').value='C1';elements.get('sign-lamp').value='A';
  elements.get('sign-beat-1').value='1';elements.get('sign-beat-2').value='2';
  await elements.get('sign-off').dispatch('click');
  console.log('handoff panel (originals missing):',elements.get('sign-result').textContent);
  if(!elements.get('sign-result').textContent.includes('PENDING'))throw new Error('missing-photo path failed');
  console.log('app smoke test OK');
})();
