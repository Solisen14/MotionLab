import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
class E {
 constructor(){this.value='';this.checked=false;this.disabled=false;this.children=[];this.dataset={};this.style={};this.attrs={};this.textContent='';this.events={};this.classList={toggle(){},add(){},remove(){}};}
 setAttribute(k,v){this.attrs[k]=String(v)} append(...a){this.children.push(...a)}
 replaceChildren(...a){this.children=a}
 addEventListener(k,f){(this.events[k]??=[]).push(f)}
 removeEventListener(k,f){this.events[k]=(this.events[k]||[]).filter(x=>x!==f)}
 fire(k){for(const f of [...(this.events[k]||[])])f({target:this})}
 insertRow(){const e=new E();this.append(e);return e}
 insertCell(){const e=new E();this.append(e);return e}
 load(){} pause(){this.paused=true}
 getBoundingClientRect(){return {width:720,height:400,left:0,top:0}}
}
class Video extends E{
 constructor(times,duration){super();this.times=times;this.duration=duration;this.t=0;this.paused=true;this.callback=null;this.fail=false;this.seekTargets=[]}
 get currentTime(){return this.t}
 set currentTime(t){
  this.t=t;this.seekTargets.push(t);
  // The modeled browser resolves seeked first, then reports the exact presented
  // timestamp later. A seek at a boundary minus epsilon selects prior frame.
  setTimeout(()=>this.fire('seeked'),1);
  if(!this.fail)setTimeout(()=>{const selected=this.times.findLast(x=>x<=t)||0;const f=this.callback;this.callback=null;f?.(0,{mediaTime:selected})},5);
 }
 requestVideoFrameCallback(f){this.callback=f}
}
const times=Array.from({length:40},(_,i)=>i/120);
const duration=40/120,video=new Video(times,duration);
const els=new Map([['video',video]]),get=id=>{if(!els.has(id))els.set(id,new E());return els.get(id)};
const modes=['origin','axis','scale','track'].map(x=>{const e=new E();e.dataset.mode=x;return e});
for(const [id,v] of Object.entries({gx:'t',gy:'y',fit:'0',length:'1',unit:'m',fps:'120',stride:'1'}))get(id).value=v;
const ctx=vm.createContext({console,setTimeout,clearTimeout,document:{getElementById:get,querySelectorAll:()=>modes,createElementNS:()=>new E(),createElement:()=>new E(),body:new E()},confirm:()=>true,Math,Number,URL,Blob,navigator:{}});
const run=s=>vm.runInContext(s,ctx);
run(fs.readFileSync(new URL('../frame-timing.js',import.meta.url),'utf8'));
run(fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'));
ctx.times=times;
run('isSample=false;ready=true;frameIndex=MotionFrames.makeIndex(times,"test");refreshTiming();updateTransport();setMode("track")');
assert.equal(get('fps').disabled,true);
assert.equal(get('prev').disabled,true);
for(let i=1;i<times.length;i++){
 const moving=run('stepBy(1)'); assert.equal(get('next').disabled,true);
 await moving;assert.equal(run('frameNumber()'),i);assert.equal(run('safeTime()'),times[i]);
 assert.equal(run('timingMismatch'),false);
}
assert.equal(get('next').disabled,true);
for(let i=times.length-2;i>=0;i--){await run('stepBy(-1)');assert.equal(run('frameNumber()'),i)}
assert.equal(get('prev').disabled,true);
get('stride').value='5';await run('stepBy(1)');assert.equal(run('frameNumber()'),5);
get('stride').value='10';await run('stepBy(1)');assert.equal(run('frameNumber()'),15);
await run('seekTo(0,0)');assert.equal(run('safeTime()'),0);
run('timeZero=safeTime();scale=50;origin={x:100,y:300};applyPoint({x:100,y:250})');
await run('seekTo(times[1],1)');
run('applyPoint({x:105,y:245})');
const result=run('measurements()');
assert.equal(result[0].y,1);assert.equal(result[1].t,1/120);assert.equal(result[1].x,.1);assert.equal(result[1].y,1.1);
run('applyPoint({x:106,y:244})');assert.equal(run('points.length'),2);
video.fail=true;await run('seekTo(times[2],2)');assert.equal(run('timingMismatch'),true);
run('applyPoint({x:110,y:240})');assert.equal(run('points.length'),2);
video.callback(0,{mediaTime:times[2]});assert.equal(run('timingMismatch'),false);assert.match(get('status').textContent,/Click the centre/);
video.fail=false;await run('seekTo(times[3],3)');assert.equal(run('timingMismatch'),false);
run('applyPoint({x:115,y:235})');assert.equal(run('points.length'),3);
// VFR tests target actual presentation timestamps, not nominal FPS.
const vfr=[0,.033333,.10,.133333,.20,.233333,.30];video.times=vfr;video.duration=.333333;ctx.vfr=vfr;
run('frameIndex=MotionFrames.makeIndex(vfr,"test");currentFrameTime=null;refreshTiming()');
await run('seekTo(0,0)');get('stride').value='1';
for(let i=1;i<vfr.length;i++){await run('stepBy(1)');assert.equal(run('safeTime()'),vfr[i]);assert.equal(run('frameNumber()'),i)}
console.log('PASS: 120 fps full forward/backward traversal, VFR traversal, stride, seek confirmation, time zero, calibrated coordinates, duplicate replacement, endpoints and rejected unconfirmed measurement.');
