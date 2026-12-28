
"use strict";
const $=id=>document.getElementById(id),video=$('video'),stage=$('stage'),overlay=$('overlay'),chart=$('chart');
const NS='http://www.w3.org/2000/svg', sampleURL='sample.webm';
let W=720,H=400,isSample=true,ready=false,mode='track',origin={x:75,y:350},unit='m',scale=100,angle=0,timeZero=0,scalePoints=[],lastScalePx=100,points=[],history=[],objectURL=null,frameTime=null,seeking=false,seekSerial=0,cross=null,loadingSerial=0,displayedFile='';
let currentFrameTime=null,frameIndex=null,indexPending=false,frameSequence=0,timingMismatch=false,expectedFrameTime=null;
const sampleTimes=Array.from({length:41},(_,i)=>i/30);
const indexedTimes=()=>isSample?sampleTimes:frameIndex?.times||null;
const hasFrameCallback='requestVideoFrameCallback' in video;
const fmt=(v,n=3)=>Number.isFinite(v)?Number(v.toFixed(n)).toFixed(n):'—';
const fps=()=>isSample?30:Math.min(240,Math.max(1,Number($('fps').value)||30));
const step=()=>Number($('stride').value)/fps();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const safeTime=()=>{
 const t=video.currentTime||0;
 const displayed=currentFrameTime!==null&&Math.abs(currentFrameTime-t)<=Math.max(.12,2/fps())?currentFrameTime:null;
 const times=indexedTimes();
 if(!times)return displayed??t;
 if(isSample)return sampleTimes[displayed!==null?MotionFrames.nearest(sampleTimes,displayed):MotionFrames.frameAt(sampleTimes,t)];
 // Browser callback identifies the frame actually presented, not the seek cursor.
 if(displayed!==null){
  const i=MotionFrames.nearest(times,displayed);
  if(Math.abs(times[i]-displayed)<=.0011)return times[i];
  return displayed;
 }
 return times[MotionFrames.frameAt(times,t)];
};
const frameNumber=()=>{const times=indexedTimes();return times?MotionFrames.nearest(times,safeTime()):Math.round(safeTime()*fps())};
function timingNote(){
 if(indexPending)return 'Reading frame timestamps from this file…';
 if(isSample)return 'Sample: 41 indexed frames · 30 fps.';
 if(frameIndex){
  const rate=frameIndex.fps?Number(frameIndex.fps.toFixed(2))+' fps'+(frameIndex.variable?' average (variable rate)':''):'single frame';
  return frameIndex.times.length+' indexed frames · '+rate+'. '+(timingMismatch?'Browser frame confirmation failed; check the displayed frame before tracking.':hasFrameCallback?'Frame timestamps read from file.':'Browser cannot confirm displayed frame; timing is inferred from the file.');
 }
 return 'Frame timestamps unavailable. Set playback FPS if known; frame stepping is approximate.';
}
function refreshTiming(){
 $('frameNote').textContent=ready||indexPending?timingNote():'Choose a sample or open a recording.';
 $('fps').disabled=isSample||!!frameIndex||indexPending;
 if(frameIndex?.fps)$('fps').value=Number(frameIndex.fps.toFixed(3));
}
const svgEl=(tag,attrs={},text='')=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text)el.textContent=text;return el};
function guideEvent(type,detail={}){if(typeof window!=='undefined'&&window.MotionGuide)window.MotionGuide.handle(type,detail)}
function setStatus(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error)}
function promptMode(){switch(mode){case 'origin':setStatus('Click the video to place the origin (0, 0).');break;case 'axis':setStatus('Click in the direction of positive x, relative to the origin.');break;case 'scale':setStatus(scalePoints.length===0?'Click one end of an object of known length.':'Click its other end to calibrate the scale.');break;default:setStatus(scale?'Click the centre of your object to track it.':'Set a known scale first for physical measurements, or track in pixels.');}}
function setMode(m){mode=m;scalePoints=[];document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===m)));promptMode();drawOverlay()}
function natural(p){return {x:(p.x-origin.x)*Math.cos(angle)+(p.y-origin.y)*Math.sin(angle),y:(p.x-origin.x)*Math.sin(angle)-(p.y-origin.y)*Math.cos(angle)}}
function measurements(){let d=0,prev=null;return [...points].sort((a,b)=>a.t-b.t).map(p=>{const q=natural(p);const x=q.x/(scale||1),y=q.y/(scale||1);if(prev)d+=Math.hypot(x-prev.x,y-prev.y);prev={x,y};return {...p,t:p.t-timeZero,x,y,d}})}
const distUnit=()=>scale?unit:'px';
function showStats(){unit=$('unit').value;$('originRead').textContent=fmt(origin.x,0)+', '+fmt(origin.y,0)+' px';$('scaleRead').textContent=scale?fmt(scale,2)+' px/'+unit:'Uncalibrated (px)';$('angleRead').textContent=fmt(-angle*180/Math.PI,1)+'°';$('xh').textContent='x ('+distUnit()+')';$('yh').textContent='y ('+distUnit()+')';$('dh').textContent='Dist. ('+distUnit()+')'}
function drawOverlay(){
 overlay.replaceChildren();overlay.setAttribute('viewBox',`0 0 ${W} ${H}`);
 if(!ready)return;
 const sw=Math.max(1.4,W/520),u={x:Math.cos(angle),y:Math.sin(angle)},v={x:Math.sin(angle),y:-Math.cos(angle)},L=Math.hypot(W,H);
 function line(x1,y1,x2,y2,c='#fff',dash='',width=sw){overlay.append(svgEl('line',{x1,y1,x2,y2,stroke:c,'stroke-width':width,'stroke-dasharray':dash,'stroke-linecap':'round'}))}
 function dot(x,y,r,c,stroke='#fff'){overlay.append(svgEl('circle',{cx:x,cy:y,r,fill:c,stroke,'stroke-width':sw*.8}))}
 function label(x,y,t,c='#fff'){overlay.append(svgEl('text',{x,y,fill:c,'font-size':W/50,'font-weight':'bold','paint-order':'stroke','stroke':'#20353d','stroke-width':W/350},t))}
 for(const [vec,l] of [[u,'x'],[v,'y']]){
 line(origin.x-L*vec.x,origin.y-L*vec.y,origin.x+L*vec.x,origin.y+L*vec.y,'#263b43','',sw*2.5);
 line(origin.x-L*vec.x,origin.y-L*vec.y,origin.x+L*vec.x,origin.y+L*vec.y,'#f9fff9','',sw);
 const span=Math.min(W,H)*.14,ax=origin.x+span*vec.x,ay=origin.y+span*vec.y;label(clamp(ax+6,10,W-24),clamp(ay-7,18,H-7),l);
 }
 dot(origin.x,origin.y,sw*2.3,'#176e65');
 if(scale){const len=scale;let ax=origin.x+u.x*len,ay=origin.y+u.y*len;if(ax>=0&&ax<=W&&ay>=0&&ay<=H){line(ax-v.x*7,ay-v.y*7,ax+v.x*7,ay+v.y*7,'#fff','',sw*2);label(clamp(ax+5,10,W-55),clamp(ay-8,18,H-6),'1 '+unit)}}
 const t=safeTime();
 for(const p of points){if(p.t<=t+.0005){const selected=Math.abs(t-p.t)<.0005;dot(p.x,p.y,selected?W/96:W/150,selected?'#ef9c40':'#f0be5a','#253b42')}}
 for(const p of scalePoints)dot(p.x,p.y,W/125,'#2f8bd3');
 if(cross){let r=W/65;line(cross.x-r,cross.y,cross.x+r,cross.y,'#00e8ce','',sw*1.2);line(cross.x,cross.y-r,cross.x,cross.y+r,'#00e8ce','',sw*1.2)}
 if(typeof window!=='undefined'&&window.MotionGuide){for(const p of window.MotionGuide.markers()){overlay.append(svgEl('circle',{cx:p.x,cy:p.y,r:W/64,fill:'none',stroke:'#de8b34','stroke-width':sw*2,'stroke-dasharray':sw*2+' '+sw*2}));}}
}
function renderTime(){
 if(!ready)return;
 const t=safeTime(),times=indexedTimes(),n=frameNumber(),busy=seeking||indexPending;
 if(seeking){$('time').textContent='Seeking…';$('prev').disabled=true;$('next').disabled=true;return}
 $('time').textContent=fmt(t-timeZero,4)+' s · '+(times?'Frame '+n+' / '+(times.length-1):'Approx. frame '+n);
 $('scrub').value=video.currentTime;
 $('prev').disabled=busy||(times?n<=0:video.currentTime<.001);
 $('next').disabled=busy||(times?n>=times.length-1:video.currentTime>=video.duration-.0001);
 drawOverlay();
}
function updateTransport(){const disabled=!ready||seeking||indexPending;stage.classList.toggle('loaded',ready);for(const b of document.querySelectorAll('[data-mode]'))b.disabled=disabled;$('preset').disabled=disabled;for(const id of ['first','prev','next','play','scrub','zero'])$(id).disabled=disabled;$('play').textContent=video.paused?'Play':'Pause';$('play').setAttribute('aria-label',video.paused?'Play video':'Pause video');renderTime()}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function seekTo(t,requestedFrame=null) {
 if(!ready||indexPending)return;
 video.pause();const token=++seekSerial;seeking=true;updateTransport();
 const times=indexedTimes();
 const i=times?(requestedFrame===null?MotionFrames.frameAt(times,t):clamp(requestedFrame,0,times.length-1)):null;
 // Seek INSIDE a frame's presentation interval rather than at its boundary.
 const target=times?MotionFrames.target(times,i,video.duration):clamp(t,0,Math.max(0,video.duration-.0001));
 const expected=times?times[i]:null;expectedFrameTime=expected;
 const alreadyPresented=times&&currentFrameTime!==null&&Math.abs(currentFrameTime-expected)<=.0011;
 const moved=!alreadyPresented&&Math.abs(video.currentTime-target)>.000001;
 if(moved){
  const before=frameSequence;currentFrameTime=null;
  await new Promise(resolve=>{
   let timeout;const done=()=>{video.removeEventListener('seeked',done);clearTimeout(timeout);resolve()};
   video.addEventListener('seeked',done,{once:true});timeout=setTimeout(done,1800);video.currentTime=target;
  });
  // seeked can precede composition; leave tracking disabled until presentation
  // or a bounded timeout, so clicks cannot record while the old frame is shown.
  if(hasFrameCallback){
   const confirmed=()=>frameSequence>before&&(!times||currentFrameTime!==null&&Math.abs(currentFrameTime-expected)<=.0011);
   for(let n=0;n<125&&token===seekSerial&&!confirmed();n++)await sleep(20);
  }
 }
 if(token!==seekSerial)return;
 const actual=currentFrameTime;
 const wrong=times&&hasFrameCallback&&(actual===null||Math.abs(actual-expected)>.0011);
 timingMismatch=!!wrong;
 refreshTiming();
 seeking=false;updateTransport();
 if(wrong)setStatus('The browser did not confirm the requested frame. Try stepping again before recording.',true);
}
function stepBy(dir){
 if(!ready||seeking||indexPending)return;
 const times=indexedTimes(),stride=Number($('stride').value)||1;
 if(times){const i=clamp(frameNumber()+dir*stride,0,times.length-1);return seekTo(times[i],i)}
 // A fractional-frame margin avoids a boundary rounding error on CFR files
 // without metadata. On variable-rate files, these steps are estimates.
 const t=safeTime(),dest=t+dir*stride/fps()+.25/fps();
 return seekTo(dest);
}
function setSampleCalibration(){origin={x:75,y:350};scale=100;lastScalePx=100;angle=0;unit='m';$('unit').value='m';$('length').value=1;renderAll();setMode('track');setStatus('Sample calibration applied (1 m = 100 pixels). Click the centre of the ball.');guideEvent('preset')}
function resetSession(sample){points=[];history=[];timeZero=0;angle=0;scale=sample?100:0;lastScalePx=sample?100:0;origin={x:sample?75:0,y:sample?350:0};scalePoints=[];cross=null;mode='track';$('fps').value=30;$('fps').disabled=sample;$('unit').value='m';$('length').value=1;$('gx').value='t';$('gy').value='y';$('fit').value='0';$('stride').value='1';$('auto').checked=true;setMode('track')}
function loadSource(url,name,sample,file=null){video.pause();guideEvent('loading',{sample});$('videoEmpty').classList.remove('hidden');$('videoEmpty').textContent='Loading video…';++seekSerial;const loadToken=++loadingSerial;seeking=false;ready=false;currentFrameTime=null;frameIndex=null;timingMismatch=false;expectedFrameTime=null;indexPending=!!file;isSample=sample;resetSession(sample);displayedFile=name;$('source').textContent='Loading '+name+'…';refreshTiming();$('preset').classList.toggle('hidden',!sample);updateTransport();renderAll();setStatus('Loading video…');video.src=url;video.load();
 if(file)MotionFrames.read(file).then(index=>{
  if(loadToken!==loadingSerial)return;
  frameIndex=index;indexPending=false;
  // Reject an index whose last timestamp disagrees with the browser duration.
  validateIndex();refreshTiming();updateTransport();
 });
}
function askReplace(){return !points.length||confirm('Open a different video? Current tracking data will be cleared. Export your data first if needed.')}
function localFile(f){if(!f||!askReplace())return;if(objectURL)URL.revokeObjectURL(objectURL);objectURL=URL.createObjectURL(f);loadSource(objectURL,f.name,false,f)}
function sample(){if(!askReplace())return;if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}loadSource(sampleURL,'Simulated projectile',true)}
function validateIndex(){
 if(frameIndex&&Number.isFinite(video.duration)&&ready){
  const {times,fps}=frameIndex;
  if(times.at(-1)>video.duration+.002||video.duration-times.at(-1)>Math.max(.2,4/(fps||1)))frameIndex=null;
 }
}
video.addEventListener('loadedmetadata',()=>{W=video.videoWidth||720;H=video.videoHeight||400;stage.style.aspectRatio=W+'/'+H;if(!isSample)origin={x:0,y:H};ready=true;validateIndex();refreshTiming();$('source').textContent=displayedFile;$('scrub').max=video.duration;updateTransport();renderAll();setMode('track');if(isSample)setStatus('Simulated projectile · calibrated. Click the centre of the ball to start tracking.');else setStatus('Video ready. Set origin and known scale, then track a point.');$('videoEmpty').classList.add('hidden');guideEvent('loaded',{sample:isSample});});
video.addEventListener('error',()=>{++loadingSerial;indexPending=false;frameIndex=null;ready=false;refreshTiming();updateTransport();drawOverlay();setStatus('This video could not be decoded by this browser. Try an MP4 (H.264) or WebM video.',true);$('source').textContent='Video unavailable';$('videoEmpty').textContent='Video unavailable. Choose a different recording.';$('videoEmpty').classList.remove('hidden');guideEvent('error');});
for(const name of ['timeupdate','play','pause','ended'])video.addEventListener(name,()=>{if(name==='timeupdate')renderTime();else{if(name==='play'){timingMismatch=false;expectedFrameTime=null;refreshTiming()}updateTransport()}});
if(hasFrameCallback){const onFrame=(_,meta)=>{frameSequence++;currentFrameTime=meta.mediaTime;if(timingMismatch&&expectedFrameTime!==null&&Math.abs(currentFrameTime-expectedFrameTime)<=.0011){timingMismatch=false;refreshTiming();promptMode()}renderTime();video.requestVideoFrameCallback(onFrame)};video.requestVideoFrameCallback(onFrame)}
$('open').onclick=()=>$('file').click();$('file').onchange=e=>{localFile(e.target.files[0]);e.target.value=''};$('sample').onclick=sample;
$('videoPanel').addEventListener('dragover',e=>{e.preventDefault();$('videoPanel').classList.add('drop')});$('videoPanel').addEventListener('dragleave',()=>$('videoPanel').classList.remove('drop'));$('videoPanel').addEventListener('drop',e=>{e.preventDefault();$('videoPanel').classList.remove('drop');localFile(e.dataTransfer.files[0])});
$('first').onclick=()=>seekTo(0,0);$('prev').onclick=()=>stepBy(-1);$('next').onclick=()=>stepBy(1);$('play').onclick=()=>video.paused?video.play().catch(()=>setStatus('Unable to play video.',true)):video.pause();$('scrub').oninput=e=>seekTo(+e.target.value);$('zero').onclick=()=>{if(!ready||seeking||indexPending||timingMismatch)return;timeZero=safeTime();renderAll();setStatus('Current video frame is now time zero.');guideEvent('zero')};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
$('preset').onclick=setSampleCalibration;
function applyPoint(p){
 if(!ready||seeking||indexPending){setStatus('Wait for the video to finish loading or seeking.',true);return}
 if(timingMismatch&&mode==='track'){setStatus('Frame timing was not confirmed. Step to another frame before tracking.',true);return}
 video.pause();cross=null;
 if(mode==='origin'){origin=p;renderAll();setMode('track');setStatus('Origin set. Continue tracking or calibrate the scale.');guideEvent('origin');return}
 if(mode==='axis'){const dx=p.x-origin.x,dy=p.y-origin.y;if(Math.hypot(dx,dy)<2){setStatus('Choose a point farther from the origin.',true);return}angle=Math.atan2(dy,dx);renderAll();setMode('track');setStatus('Axes rotated. All recorded points use the new coordinate system.');guideEvent('axis');return}
 if(mode==='scale'){if(!scalePoints.length){scalePoints=[p];promptMode();drawOverlay();guideEvent('scaleFirst');return}const d=Math.hypot(p.x-scalePoints[0].x,p.y-scalePoints[0].y),known=Number($('length').value);if(d<2||!Number.isFinite(known)||known<=0){setStatus('Choose two distinct points and a positive known length.',true);return}lastScalePx=d;scale=d/known;renderAll();setMode('track');setStatus('Scale calibrated. Click your object to collect data.');guideEvent('scale');return}
 const t=safeTime();history.push(points.map(q=>({...q})));const index=points.findIndex(q=>Math.abs(q.t-t)<.0005);if(index>=0)points[index]={...p,t};else points.push({...p,t});renderAll();setStatus(index>=0?'Updated the tracked point at this frame.':'Point recorded. '+points.length+' measurements collected.');guideEvent('track',{count:points.length});if($('auto').checked)stepBy(1);
}
stage.addEventListener('click',e=>{const r=stage.getBoundingClientRect();applyPoint({x:clamp((e.clientX-r.left)/r.width*W,0,W),y:clamp((e.clientY-r.top)/r.height*H,0,H)})});
stage.addEventListener('keydown',e=>{if(!ready)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key)){e.preventDefault();cross=cross||{x:W/2,y:H/2};let n=e.shiftKey?10:1;if(e.key==='ArrowLeft')cross.x-=n;else if(e.key==='ArrowRight')cross.x+=n;else if(e.key==='ArrowUp')cross.y-=n;else if(e.key==='ArrowDown')cross.y+=n;else {applyPoint({...cross});return}cross.x=clamp(cross.x,0,W);cross.y=clamp(cross.y,0,H);drawOverlay()}});
$('undo').onclick=()=>{if(history.length){points=history.pop();renderAll();setStatus('Last tracking change undone.')}};
$('clear').onclick=()=>{if(points.length&&confirm('Clear all recorded points?')){history.push(points.map(p=>({...p})));points=[];renderAll();setStatus('All points cleared.')}};$('length').onchange=()=>{const n=Number($('length').value);if(n>0&&lastScalePx){scale=lastScalePx/n;renderAll()}else if(!(n>0))setStatus('Known length must be positive.',true)};$('unit').onchange=renderAll;$('fps').onchange=renderTime;
function renderTable(data){const body=$('rows');body.replaceChildren();if(!data.length){const r=body.insertRow();const td=r.insertCell();td.colSpan=5;td.className='empty';td.textContent='Track a point in the video to begin.'}for(const p of data){const row=body.insertRow();for(const [i,value] of [p.t,p.x,p.y,p.d].entries())row.insertCell().textContent=fmt(value,i===0?4:3);const td=row.insertCell();const b=document.createElement('button');b.textContent='×';b.setAttribute('aria-label','Remove point at '+fmt(p.t,4)+' seconds');b.onclick=()=>{history.push(points.map(q=>({...q})));points=points.filter(q=>Math.abs(q.t-timeZero-p.t)>.0005);renderAll()};td.append(b)}$('count').textContent=data.length+' point'+(data.length!==1?'s':'');$('undo').disabled=!history.length;$('clear').disabled=!data.length;$('export').disabled=!data.length;$('copy').disabled=!data.length}
function regression(data,degree){
 if(degree<1||data.length<degree+1)return null;
 const mean=data.reduce((s,p)=>s+p[0],0)/data.length,s=Math.max(...data.map(p=>Math.abs(p[0]-mean)));if(s<1e-12)return null;
 const zs=data.map(p=>[(p[0]-mean)/s,p[1]]),N=degree+1,a=Array.from({length:N},(_,i)=>Array.from({length:N+1},(_,j)=>zs.reduce((v,[z,y])=>v+(j===N?y*z**i:z**(i+j)),0)));
 for(let i=0;i<N;i++){let p=i;for(let j=i+1;j<N;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;if(Math.abs(a[p][i])<1e-10)return null;[a[p],a[i]]=[a[i],a[p]];const div=a[i][i];for(let j=i;j<=N;j++)a[i][j]/=div;for(let k=0;k<N;k++){if(k===i)continue;let f=a[k][i];for(let j=i;j<=N;j++)a[k][j]-=f*a[i][j]}}
 const q=a.map(r=>r[N]),predict=x=>q.reduce((v,c,i)=>v+c*((x-mean)/s)**i,0),c=degree===2?[q[0]-q[1]*mean/s+q[2]*mean*mean/(s*s),q[1]/s-2*q[2]*mean/(s*s),q[2]/(s*s)]:[q[0]-q[1]*mean/s,q[1]/s];const ym=data.reduce((v,p)=>v+p[1],0)/data.length,ss=data.reduce((v,p)=>v+(p[1]-ym)**2,0),err=data.reduce((v,p)=>v+(p[1]-predict(p[0]))**2,0);return {predict,c,r2:ss>1e-15?1-err/ss:null};
}
const axisName=k=>({t:'Time (s)',x:'x position ('+distUnit()+')',y:'y position ('+distUnit()+')',d:'Total distance ('+distUnit()+')'})[k];
function bounds(values){if(!values.length)return [0,1];let min=Math.min(...values),max=Math.max(...values);if(Math.abs(max-min)<1e-9){let d=Math.max(.1,Math.abs(min)*.2);return [min-d,max+d]}const pad=(max-min)*.10;return [min-pad,max+pad]}
function drawChart(data){
 chart.replaceChildren();const xkey=$('gx').value,ykey=$('gy').value,degree=Number($('fit').value),pairs=data.map(p=>[p[xkey],p[ykey]]),fit=degree?regression(pairs,degree):null;
 if(typeof window!=='undefined'&&window.MotionDesmos)window.MotionDesmos.sync(data,xkey,ykey,axisName(xkey),axisName(ykey));
 const [xmin,xmax]=bounds(pairs.map(p=>p[0]));const xobs=pairs.length?[Math.min(...pairs.map(p=>p[0])),Math.max(...pairs.map(p=>p[0]))]:[0,1];let ys=pairs.map(p=>p[1]);let pathPairs=[];if(fit){pathPairs=Array.from({length:101},(_,i)=>{const x=xobs[0]+(xobs[1]-xobs[0])*i/100;return [x,fit.predict(x)]});ys=ys.concat(pathPairs.map(p=>p[1]))}const [ymin,ymax]=bounds(ys);const left=65,right=480,top=18,bottom=252,X=x=>left+(x-xmin)/(xmax-xmin)*(right-left),Y=y=>bottom-(y-ymin)/(ymax-ymin)*(bottom-top);
 const line=(x1,y1,x2,y2,c='#d8e1e3',width=1)=>chart.append(svgEl('line',{x1,y1,x2,y2,stroke:c,'stroke-width':width}));const txt=(x,y,t,anchor='middle',attrs={})=>chart.append(svgEl('text',{x,y,'text-anchor':anchor,'font-size':11,fill:'#536975',...attrs},t));function tick(v){return Number(v.toPrecision(3)).toString()}
 for(let i=0;i<=5;i++){const xv=xmin+(xmax-xmin)*i/5,yv=ymin+(ymax-ymin)*i/5;line(X(xv),top,X(xv),bottom);line(left,Y(yv),right,Y(yv));txt(X(xv),bottom+16,tick(xv));txt(left-8,Y(yv)+3,tick(yv),'end')}
 line(left,top,left,bottom,'#7f989d',1.4);line(left,bottom,right,bottom,'#7f989d',1.4);if(xmin<0&&xmax>0)line(X(0),top,X(0),bottom,'#9cb1b3');if(ymin<0&&ymax>0)line(left,Y(0),right,Y(0),'#9cb1b3');txt((left+right)/2,288,axisName(xkey));txt(15,(top+bottom)/2,axisName(ykey),'middle',{transform:`rotate(-90 15 ${(top+bottom)/2})`});
 if(fit)chart.append(svgEl('path',{d:pathPairs.map((p,i)=>(i?'L':'M')+X(p[0])+' '+Y(p[1])).join(' '),fill:'none',stroke:'#176e65','stroke-width':2.8}));
 for(const p of pairs){const c=svgEl('circle',{cx:X(p[0]),cy:Y(p[1]),r:4.4,fill:'#d77b38',stroke:'#fff','stroke-width':1.4});c.append(svgEl('title',{},fmt(p[0])+', '+fmt(p[1])));chart.append(c)}
 if(!pairs.length)txt((left+right)/2,(top+bottom)/2,'Your data will appear here.','middle',{'font-size':13});
 const model=$('model');model.replaceChildren();const add=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;model.append(e)};
 if(!degree)add('small','Choose a model only after considering the shape of your data.');else if(!fit)add('small','Collect at least '+(degree+1)+' points with distinct horizontal values.');else{const [c,b,a]=fit.c, f=n=>Number(n.toPrecision(5)).toString(),term=(n,s)=> (n<0?' − ':' + ')+f(Math.abs(n))+s,eq=degree===2?f(a)+'u²'+term(b,'u')+term(c,''):f(b)+'u'+term(c,'');add('small','Least-squares '+(degree===1?'linear':'quadratic')+' regression · u = '+axisName(xkey));add('div','v = '+eq,'equation');add('small','v = '+axisName(ykey)+' · R² = '+(fit.r2===null?'undefined (constant response)':fmt(fit.r2,4)));add('small','Fit shown over the measured domain only.')}
}
function renderAll(){showStats();drawOverlay();renderTime();const data=measurements();renderTable(data);drawChart(data);guideEvent('dataChanged',{count:data.length})}
for(const id of ['gx','gy','fit'])$(id).onchange=()=>{drawChart(measurements());guideEvent('model',{degree:+$('fit').value,count:points.length})};
function download(name,contents,type){const url=URL.createObjectURL(new Blob([contents],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('export').onclick=()=>{const u=distUnit(),data=measurements();const csv=['time_s,x_'+u+',y_'+u+',total_distance_'+u,...data.map(p=>[p.t,p.x,p.y,p.d].map(x=>Number(x.toFixed(8))).join(','))].join('\n');download('Motion_Lab_Data.csv',csv,'text/csv');guideEvent('export')};
$('copy').onclick=async()=>{const x=$('gx').value,y=$('gy').value,data=measurements().map(p=>[p[x],p[y]].map(v=>Number(v.toFixed(8))).join('\t')).join('\n');try{await navigator.clipboard.writeText(data);setStatus('Copied selected graph columns. Paste into a blank expression line in Desmos to create a table.')}catch{const ta=document.createElement('textarea');ta.value=data;document.body.append(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch{}ta.remove();setStatus(ok?'Copied selected graph columns. Paste into a blank expression line in Desmos to create a table.':'Clipboard access blocked. Export the CSV instead.',!ok)}};
function initializeWorkspace(){
  isSample=false;ready=false;frameIndex=null;indexPending=false;timingMismatch=false;resetSession(false);
  $('source').textContent='No video selected';$('frameNote').textContent='Choose a sample or open a recording.';
  $('preset').classList.add('hidden');updateTransport();renderAll();setStatus('Choose a video to begin.');
}
// API for the contextual tutorial. It controls the same tools as the user.
function guideMode(next){if(ready)setMode(next)}
function guideSampleStride(){if(isSample&&ready){$('stride').value='5';$('auto').checked=true}}
function guideSnapshot(){return {ready,isSample,count:points.length,mode,firstScale:scalePoints.length,fit:+$('fit').value||0}}
