import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
class E {
 constructor(name){this.name=name;this.value='';this.checked=false;this.disabled=false;this.children=[];this.dataset={};this.style={};this.attrs={};this.textContent='';this.classList={toggle(){},add(){},remove(){}};}
 setAttribute(k,v){this.attrs[k]=String(v)}
 append(...a){this.children.push(...a)}
 replaceChildren(...a){this.children=a}
 addEventListener(){} removeEventListener(){}
 insertRow(){const e=new E('tr');this.append(e);return e}
 insertCell(){const e=new E('td');this.append(e);return e}
 load(){} pause(){this.paused=true}
 getBoundingClientRect(){return {width:720,height:400,left:0,top:0}}
}
const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new E(id));return elements.get(id)};
const modes=['origin','axis','scale','track'].map(v=>{const e=new E('button');e.dataset.mode=v;return e});
Object.assign(get('video'),{currentTime:0,duration:41/30,paused:true});
for(const [id,v] of Object.entries({gx:'t',gy:'y',fit:'0',length:'1',unit:'m',fps:'30',stride:'1'}))get(id).value=v;
const context=vm.createContext({console,setTimeout,clearTimeout,document:{getElementById:get,querySelectorAll:()=>modes,createElementNS:(_,tag)=>new E(tag),createElement:tag=>new E(tag),body:new E('body')},confirm:()=>true,Math,Number,URL,Blob,navigator:{}});
vm.runInContext(fs.readFileSync(new URL('../frame-timing.js',import.meta.url),'utf8'),context);
vm.runInContext(source,context);
const run=s=>vm.runInContext(s,context);
assert.equal(run('origin.x'),75);
assert.equal(run('scale'),100);
run('ready=true; points=[]; history=[]; setMode("track")');
for(let i=0;i<=40;i+=5){
  const t=i/30;
  run(`video.currentTime=${t}; applyPoint({x:${75+(.35+3.7*t)*100},y:${350-(.21+6.53*t-4.9*t*t)*100}})`);
}
assert.equal(run('points.length'),9);
const coeff=run('regression(measurements().map(p=>[p.t,p.y]),2).c');
assert.ok(Math.abs(coeff[0]-.21)<1e-9);
assert.ok(Math.abs(coeff[1]-6.53)<1e-9);
assert.ok(Math.abs(coeff[2]+4.9)<1e-9);
assert.ok(Math.abs(run('regression(measurements().map(p=>[p.t,p.x]),1).c[1]')-3.7)<1e-9);
assert.equal(run('regression([[1,2],[1,3],[1,4]],2)'),null);
assert.equal(run('regression([[0,2],[1,2]],1).r2'),null);
run('video.currentTime=0; applyPoint({x:110,y:329})');assert.equal(run('points.length'),9);
run('$("undo").onclick()');assert.equal(run('points.length'),9);
const distance=run('measurements().at(-1).d');assert.ok(distance>4.9);
run('setMode("origin");applyPoint({x:100,y:300})');assert.equal(run('origin.x'),100);
run('setMode("scale");applyPoint({x:0,y:0});applyPoint({x:0,y:50})');assert.equal(run('scale'),50);
run('setMode("axis");applyPoint({x:100,y:200})');assert.ok(Math.abs(run('angle')+Math.PI/2)<1e-9);
assert.ok(Math.abs(run('natural({x:100,y:250}).x')-50)<1e-9);
assert.ok(Math.abs(run('natural({x:50,y:300}).y')-50)<1e-9);
run('timeZero=.5');assert.equal(run('measurements()[0].t'),-.5);
run('resetSession(false)');assert.equal(run('points.length'),0);assert.equal(run('scale'),0);
run('W=720;H=400;ready=true;origin={x:0,y:400}; video.currentTime=0;applyPoint({x:40,y:390})');
assert.equal(run('measurements()[0].x'),40);assert.equal(run('measurements()[0].y'),10);
assert.equal(run('distUnit()'),'px');
console.log('PASS: script initialization, 9 sample points, exact synthetic quadratic and linear regression, singular fit handling, constant response, duplicate replacement, undo, measured distance, origin, two-point scaling, rotated axes, relative time, reset, pixel mode.');
