import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
const M=vm.runInNewContext(fs.readFileSync(new URL('../frame-timing.js',import.meta.url),'utf8')+'\nMotionFrames');
assert.equal(M.frameAt([0,.033333333333,.06666666666],.03333333),1);
assert.equal(M.nearest([0,.03333333,.06666666],.034),1);
for (const rate of [24,30,60,120,240]) {
 const times=Array.from({length:120},(_,i)=>i/rate);
 for(let i=0;i<times.length;i++){
  const t=M.target(times,i,times.length/rate);
  assert.equal(M.frameAt(times,t),i);
  assert.ok(t>times[i]&&t<(i+1)/rate);
 }
}
assert.equal(await M.read(new Blob(['not a video'])),null);
assert.throws(()=>M.makeIndex([0,0,.03],'bad'));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'motion-timing-'));
const ff=(args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'pipe'});
try {
 const cases=[];
 for(const rate of [24,60,120,240]){
  const f=path.join(dir,'cfr-'+rate+'.mp4');
  ff(['-f','lavfi','-i','testsrc2=size=320x180:rate='+rate+':duration=0.8','-c:v','libx264','-pix_fmt','yuv420p','-bf','2','-movflags','+faststart',f]);
  cases.push({f,variable:false});
 }
 for(const ext of ['mp4','webm']){
  const codec=ext==='mp4'?['-c:v','libx264','-bf','2','-pix_fmt','yuv420p']:['-c:v','libvpx-vp9','-deadline','realtime'];
  const f=path.join(dir,'vfr.'+ext);
  ff(['-f','lavfi','-i','testsrc2=size=320x180:rate=30:duration=1','-vf',"select='not(eq(mod(n,5),1)+eq(mod(n,7),2))'",'-fps_mode','vfr',...codec,f]);
  cases.push({f,variable:true});
 }
 const w=path.join(dir,'cfr-60.webm');
 ff(['-f','lavfi','-i','testsrc2=size=320x180:rate=60:duration=0.8','-c:v','libvpx-vp9','-deadline','realtime',w]);cases.push({f:w,variable:false});
 const mov=path.join(dir,'rotated-60.mov');
 ff(['-display_rotation:v:0','90','-i',path.join(dir,'cfr-60.mp4'),'-c','copy',mov]);
 const rotation=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream_side_data=rotation','-of','json',mov],{encoding:'utf8'}));
 assert.ok(rotation.streams[0].side_data_list.some(x=>Math.abs(x.rotation)===90));
 cases.push({f:mov,variable:false});
 const portrait=path.join(dir,'portrait-30.mp4');
 ff(['-f','lavfi','-i','testsrc2=size=180x320:rate=30:duration=0.8','-c:v','libx264','-pix_fmt','yuv420p',portrait]);cases.push({f:portrait,variable:false});
 const slow=path.join(dir,'slow-motion-30.mp4');
 ff(['-i',path.join(dir,'cfr-120.mp4'),'-vf','setpts=4*PTS','-r','30','-c:v','libx264','-pix_fmt','yuv420p',slow]);cases.push({f:slow,variable:false});
 // Test trimmed MP4 presentation timeline with an edit list.
 const trim=path.join(dir,'trimmed.mp4');
 ff(['-ss','0.15','-i',path.join(dir,'cfr-60.mp4'),'-t','0.4','-c','copy',trim]);cases.push({f:trim,variable:false});
 cases.push({f:new URL('../sample.webm',import.meta.url),variable:false});
 for(const f of process.argv.slice(2))cases.push({f,variable:null});
 for(const {f,variable} of cases){
  const i=await M.read(new Blob([fs.readFileSync(f)]));
  assert.ok(i,'Could not index '+f);
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','frame=best_effort_timestamp_time:format=duration','-of','json',f instanceof URL?f.pathname:f],{encoding:'utf8'}));
  const times=probe.frames.map(x=>Number(x.best_effort_timestamp_time));const duration=Number(probe.format.duration);
  assert.equal(i.times.length,times.length,'Frame count: '+f);
  let error=0;for(let n=0;n<times.length;n++){
   error=Math.max(error,Math.abs(i.times[n]-times[n]));
   assert.equal(M.frameAt(i.times,M.target(i.times,n,duration)),n,'Seek target: '+f+' frame '+n);
  }
  assert.ok(error<=.0000011,'Timestamp discrepancy: '+f+' '+error);
  if(variable!==null)assert.equal(i.variable,variable,'Rate classification: '+f);
  console.log('PASS',path.basename(f instanceof URL?f.pathname:f),times.length,'frames;',i.variable?'variable':'constant','rate; max time error',error.toFixed(9),'s');
 }
} finally {fs.rmSync(dir,{recursive:true,force:true})}
