"use strict";
/* Contextual guide: state and events only; all measurement logic lives in app.js. */
(function(){
  const names=['Choose a video','Position the origin','Orient the axes','Calibrate the scale','Choose the starting time','Track the motion','Investigate a model','Export your investigation'];
  const modes=[null,'origin','axis','scale',null,'track',null,null];
  const storageKey='motionlab-guide-enabled-v1';
  let enabled=true,index=0,complete=false,feedback='',scaleFirst=false;
  try{enabled=localStorage.getItem(storageKey)!=='off'}catch{}
  const el=id=>document.getElementById(id);
  const snapshot=()=>guideSnapshot();
  const active=()=>enabled&&!complete;
  const guideTargets=()=>{
    switch(index){
      case 0:return ['open','sample'];
      case 1:return ['stage','[data-mode="origin"]'];
      case 2:return ['stage','[data-mode="axis"]'];
      case 3:return ['stage','[data-mode="scale"]','length','unit'];
      case 4:return ['zero','scrub'];
      case 5:return ['stage','[data-mode="track"]','stride','auto'];
      case 6:return ['graphPanel','gx','gy','fit'];
      case 7:return ['export','dataPanel'];
      default:return [];
    }
  };
  function removeHighlights(){
    document.querySelectorAll('.guide-target').forEach(n=>n.classList.remove('guide-target'));
  }
  function highlight(){
    removeHighlights();
    if(!active())return;
    for(const id of guideTargets()){
      const target=id.startsWith('[')?document.querySelector(id):el(id);
      if(target)target.classList.add('guide-target');
    }
  }
  function instructions(s){
    const sample=s.isSample;
    switch(index){
      case 0:return {
        text:s.ready?'Your video is ready. Continue with this recording, or choose another.':'Select “Try sample” for a prepared projectile video, or “Open your video” to choose a recording.',
        hint:'Your own video will stay on your device. You do not need to upload it to Motion Lab.'};
      case 1:return {
        text:sample?'The origin is where x = 0 and y = 0. Click the marked point on the floor, just to the right of the ruler.':'Choose a convenient fixed reference point in the video and click to place the origin (0, 0).',
        hint:'The Set origin tool is highlighted. You can place the origin anywhere appropriate to your investigation.'};
      case 2:return {
        text:sample?'Click the marked point to the right of the origin along the floor. This sets the positive x direction; positive y points upwards.':'Click a point in the direction you want positive x to point. The positive y axis is perpendicular to it.',
        hint:'For a level recording, the x-axis can follow a horizontal reference line.'};
      case 3:return {
        text:sample?(scaleFirst?'Click the bottom of the marked ruler to finish the calibration.':'The short ruler on the left represents 1 m. Keep Known length at 1 m, then click the top and bottom ends of the ruler.'):(scaleFirst?'Click the second endpoint of your known reference length.':'Enter the known length and unit, then click both ends of that length in the video.'),
        hint:'Use a reference object in the same plane as the motion. For the simulated sample, you can also use Sample calibration.'};
      case 4:return {
        text:sample?'Use the first-frame button to return to the beginning, then select Set time zero.':'Use the timeline or frame controls to reach the beginning of the motion you want to investigate, then select Set time zero.',
        hint:'Subsequent measurements use elapsed time relative to this frame.'};
      case 5:return {
        text:sample?'Click the centre of the orange ball. The video advances five frames after each click. Track the ball across the whole arc.':'Click the same feature of your object in each frame. Adjust the frame step and use Advance after tracking, or move between frames manually.',
        hint:sample?'Aim for nine observations, including the rising and falling parts of the motion. The points will appear in the graph as you work.':'Try to capture enough distinct times to reveal the motion. For example, start with at least five observations.'};
      case 6:return {
        text:'Compare the shape of the data before you choose a model. Use the horizontal and vertical selectors to explore different relationships, then try a linear or quadratic regression if appropriate.',
        hint:window.MotionDesmos?.available()?'What do the parameters mean physically? Does the model match the data? Switch to Desmos to fit other models or explore derivatives.':'What do the parameters mean physically? Does the model match the data? Copy graph data and paste into a blank expression in Desmos to explore additional regressions and derivatives.'};
      case 7:return {
        text:'Select Export CSV if you want to save your measurements. You can also copy the chosen graph columns to a Desmos table.',
        hint:'No investigation is automatically saved when you leave this page. The original video is not included in the CSV.'};
      default:return {text:'',hint:''};
    }
  }
  function buttonLabel(s){
    if(complete)return 'Close tutorial';
    if(index===0)return 'Continue';
    if(index===5)return s.count>=3?'Continue to model':'Skip step';
    if(index===6)return 'Continue';
    if(index===7)return 'Finish';
    return 'Skip step';
  }
  function render(){
    el('tutorialToggle').setAttribute('aria-pressed',String(enabled));
    el('tutorialToggle').textContent='Tutorial: '+(enabled?'On':'Off');
    el('guidePanel').classList.toggle('hidden',!enabled);
    if(!enabled){removeHighlights();drawOverlay();return}
    const s=snapshot();
    el('guideStep').textContent=complete?'Complete':'Step '+(index+1)+' of '+names.length;
    el('guideHeading').textContent=complete?'Investigation ready':names[index];
    el('guideProgress').setAttribute('aria-valuenow',String(complete?names.length:index+1));
    el('guideProgress').replaceChildren();
    names.forEach((_,i)=>{const bar=document.createElement('i');if(complete||i<index)bar.className='done';else if(i===index)bar.className='active';el('guideProgress').append(bar)});
    const copy=complete?{text:'You can keep exploring, revise your measurements, or start a new video. There is no single required model.',hint:'Restart the tutorial whenever you want to repeat the guided workflow.'}:instructions(s);
    el('guideInstruction').textContent=copy.text;
    el('guideHint').textContent=copy.hint;
    el('guideBack').disabled=index===0&&!complete;
    el('guideNext').disabled=!complete&&index===0&&!s.ready;
    el('guideNext').textContent=buttonLabel(s);
    el('guideFeedback').textContent=feedback||(!complete&&index===5?s.count+' point'+(s.count===1?'':'s')+' collected':'');
    highlight();drawOverlay();
  }
  function enter(i,message=''){
    complete=false;index=Math.max(0,Math.min(names.length-1,i));feedback=message;scaleFirst=false;
    if(active()&&modes[index])guideMode(modes[index]);
    if(active()&&index===5&&snapshot().isSample)guideSampleStride();
    render();
  }
  function finish(message=''){
    complete=true;feedback=message;render();
  }
  function setEnabled(value){
    enabled=value;try{localStorage.setItem(storageKey,value?'on':'off')}catch{}
    if(active()&&modes[index])guideMode(modes[index]);
    if(active()&&index===5&&snapshot().isSample)guideSampleStride();
    render();
  }
  function markers(){
    if(!active())return [];
    const s=snapshot();
    if(!s.ready||!s.isSample)return [];
    if(index===1&&s.mode==='origin')return [{x:75,y:350}];
    if(index===2&&s.mode==='axis')return [{x:175,y:350}];
    if(index===3&&s.mode==='scale')return s.firstScale?[{x:32,y:128}]:[{x:32,y:28},{x:32,y:128}];
    return [];
  }
  function handle(type,detail={}){
    if(type==='loading'){complete=false;index=0;feedback='Loading video…';scaleFirst=false;render();return}
    if(type==='error'){complete=false;index=0;feedback='Choose a different video.';render();return}
    if(type==='loaded'){
      if(detail.sample&&enabled)guideSampleStride();
      enter(1,'Video loaded.');return;
    }
    if(!active())return;
    if(type==='preset'&&index>=1&&index<=3){enter(4,'Sample calibration applied.');return}
    if(type==='origin'&&index===1){enter(2,'Origin set.');return}
    if(type==='axis'&&index===2){enter(3,'Axes oriented.');return}
    if(type==='scaleFirst'&&index===3){scaleFirst=true;feedback='First reference point selected.';render();return}
    if(type==='scale'&&index===3){enter(4,'Scale calibrated.');return}
    if(type==='zero'&&index===4){enter(5,'Time zero set.');return}
    if((type==='track'||type==='dataChanged')&&index===5){feedback=detail.count+' point'+(detail.count===1?'':'s')+' collected'+(detail.count>=5?' · continue when you are ready.':'');render();return}
    if(type==='model'&&index===6){feedback=detail.degree>0&&detail.count>detail.degree?'Model selected. Interpret the fit before continuing.':'';render();return}
    if(type==='export'&&index===7){finish('CSV export requested.');return}
  }
  el('tutorialToggle').onclick=()=>setEnabled(!enabled);
  el('guideRestart').onclick=()=>enter(0);
  el('guideBack').onclick=()=>enter(complete?7:index-1);
  el('guideNext').onclick=()=>{
    if(complete){setEnabled(false);return}
    if(index===0&&!snapshot().ready)return;
    if(index===7){finish();return}
    enter(index+1);
  };
  window.MotionGuide={handle,markers,getState:()=>({enabled,index,complete})};
  initializeWorkspace();
  render();
  const route=new URLSearchParams(location.search).get('source');
  if(route==='sample')sample();
  else if(route==='local'){setStatus('Choose a video file from your computer to start your investigation.');el('open').focus()}
})();
