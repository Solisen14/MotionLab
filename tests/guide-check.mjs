import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const guide=fs.readFileSync(new URL('../guide.js',import.meta.url),'utf8');
function setup(search='',saved=null){
  class E {
    constructor(name){this.name=name;this.value='';this.checked=false;this.disabled=false;this.children=[];this.dataset={};this.style={};this.attrs={};this.textContent='';this.events={};const classes=new Set();this.classList={toggle:(v,on)=>{if(on===undefined)on=!classes.has(v);on?classes.add(v):classes.delete(v);return on},add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v)};}
    setAttribute(k,v){this.attrs[k]=String(v)}
    append(...a){this.children.push(...a)}
    replaceChildren(...a){this.children=a}
    addEventListener(k,f){(this.events[k]??=[]).push(f)}
    removeEventListener(k,f){this.events[k]=(this.events[k]||[]).filter(x=>x!==f)}
    fire(k){for(const f of this.events[k]||[])f({target:this})}
    insertRow(){const e=new E('tr');this.append(e);return e}
    insertCell(){const e=new E('td');this.append(e);return e}
    load(){} pause(){this.paused=true}
    focus(){this.focused=true}
    getBoundingClientRect(){return {width:720,height:400,left:0,top:0}}
  }
  const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new E(id));return elements.get(id)};
  const modes=['origin','axis','scale','track'].map(v=>{const e=get('mode:'+v);e.dataset.mode=v;return e});
  Object.assign(get('video'),{videoWidth:720,videoHeight:400,currentTime:0,duration:41/30,paused:true});
  for(const [id,v] of Object.entries({gx:'t',gy:'y',fit:'0',length:'1',unit:'m',fps:'30',stride:'1'}))get(id).value=v;
  const document={getElementById:get,querySelectorAll:q=>q==='[data-mode]'?modes:q==='.guide-target'?[...elements.values()].filter(e=>e.classList.contains('guide-target')):[],querySelector:q=>modes.find(e=>q.includes('"'+e.dataset.mode+'"')),createElementNS:(_,tag)=>new E(tag),createElement:tag=>new E(tag),body:new E('body')};
  const context=vm.createContext({console,setTimeout,clearTimeout,document,confirm:()=>true,Math,Number,URL,Blob,URLSearchParams,location:{search},localStorage:{getItem:()=>saved,setItem:(_,v)=>{saved=v}},navigator:{},window:{}});
  const run=s=>vm.runInContext(s,context);
  run(fs.readFileSync(new URL('../frame-timing.js',import.meta.url),'utf8'));run(app);run(guide);
  return {run,get,state:()=>run('window.MotionGuide.getState()'),loaded:()=>get('video').fire('loadedmetadata'),saved:()=>saved};
}
const g=setup('?source=sample');
assert.equal(g.state().index,0);
assert.equal(g.get('video').src,'sample.webm');
assert.equal(g.get('guideNext').disabled,true);
g.loaded();assert.equal(g.state().index,1);assert.equal(g.run('mode'),'origin');
assert.equal(g.get('stride').value,'5');assert.equal(g.run('window.MotionGuide.markers()[0].x'),75);
g.run('applyPoint({x:75,y:350})');assert.equal(g.state().index,2);assert.equal(g.run('mode'),'axis');
g.run('applyPoint({x:175,y:350})');assert.equal(g.state().index,3);assert.equal(g.run('mode'),'scale');
g.run('applyPoint({x:32,y:28})');assert.equal(g.state().index,3);assert.equal(g.run('window.MotionGuide.markers().length'),1);
g.run('applyPoint({x:32,y:128})');assert.equal(g.state().index,4);assert.equal(g.run('scale'),100);
g.get('zero').onclick();assert.equal(g.state().index,5);
g.get('auto').checked=false;
for(let i=0;i<=40;i+=5){const t=i/30;g.run(`video.currentTime=${t};applyPoint({x:${75+(.35+3.7*t)*100},y:${350-(.21+6.53*t-4.9*t*t)*100}})`)}
assert.equal(g.run('points.length'),9);assert.match(g.get('guideFeedback').textContent,/9 points/);
g.get('undo').onclick();assert.match(g.get('guideFeedback').textContent,/8 points/);
g.get('guideNext').onclick();assert.equal(g.state().index,6);
g.get('fit').value='2';g.get('fit').onchange();assert.match(g.get('guideFeedback').textContent,/Model selected/);
g.get('guideNext').onclick();assert.equal(g.state().index,7);
g.run('window.MotionGuide.handle("export")');assert.equal(g.state().complete,true);
g.get('tutorialToggle').onclick();assert.equal(g.state().enabled,false);assert.equal(g.get('guidePanel').classList.contains('hidden'),true);assert.equal(g.saved(),'off');assert.equal(g.run('points.length'),8);
g.get('tutorialToggle').onclick();assert.equal(g.state().enabled,true);g.get('guideRestart').onclick();assert.equal(g.state().index,0);assert.equal(g.run('points.length'),8);
g.get('guideNext').onclick();assert.equal(g.state().index,1);g.get('preset').onclick();assert.equal(g.state().index,4);
// Local entry starts empty and does not silently open the sample or picker.
const local=setup('?source=local');
assert.equal(local.run('ready'),false);assert.equal(local.get('open').focused,true);assert.equal(local.get('guideNext').disabled,true);
local.run('loadSource("blob:recording","recording.mp4",false)');local.loaded();
assert.equal(local.state().index,1);assert.equal(local.run('isSample'),false);assert.equal(local.run('scale'),0);
assert.equal(local.run('window.MotionGuide.markers().length'),0);
local.get('tutorialToggle').onclick();assert.equal(local.get('guidePanel').classList.contains('hidden'),true);
const off=setup('?source=sample','off');off.loaded();assert.equal(off.state().enabled,false);assert.equal(off.run('mode'),'track');assert.equal(off.get('stride').value,'1');
off.get('tutorialToggle').onclick();assert.equal(off.run('mode'),'origin');
console.log('PASS: sample routing and guided calibration, tracking count/undo, model and completion, toggle/restart without data loss, preset shortcut, local entry and remembered tutorial preference.');
