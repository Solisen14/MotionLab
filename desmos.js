/* Motion Lab's optional, licensed Desmos Graphing Calculator integration.
   No requests to Desmos until the user opens the embedded calculator. */
(function(root){
  'use strict';
  const TABLE_ID='motionlab_measurements';
  const X='x_1',Y='y_1';
  function decimal(n){
    if(!Number.isFinite(n))throw new TypeError('Measurement must be finite');
    const s=String(n);
    if(!/[eE]/.test(s))return s;
    // Desmos interprets e as a mathematical constant, not a decimal exponent.
    const [mantissa,exp]=s.toLowerCase().split('e');
    const sign=mantissa.startsWith('-')?'-':'';
    const [whole,fraction='']=mantissa.replace(/^-/,'').split('.');
    const digits=whole+fraction,pos=whole.length+Number(exp);
    return sign+(pos<=0?'0.'+'0'.repeat(-pos)+digits:pos>=digits.length?digits+'0'.repeat(pos-digits.length):digits.slice(0,pos)+'.'+digits.slice(pos));
  }
  function dataset(data,xKey,yKey,xLabel,yLabel){
    const pairs=data.map(p=>[p[xKey],p[yKey]]).filter(p=>p.every(Number.isFinite));
    return {pairs,xLabel,yLabel};
  }
  function table(data){
    return {id:TABLE_ID,type:'table',columns:[
      {latex:X,values:data.pairs.map(p=>decimal(p[0]))},
      {latex:Y,values:data.pairs.map(p=>decimal(p[1])),color:'#d77b38',points:true,lines:false}
    ]};
  }
  function fitBounds(data){
    if(!data.pairs.length)return null;
    const range=i=>{
      let lo=Infinity,hi=-Infinity;
      for(const p of data.pairs){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i]);}
      const pad=hi===lo?Math.max(.1,Math.abs(lo)*.2):.12*(hi-lo);
      return [lo-pad,hi+pad];
    };
    const [left,right]=range(0),[bottom,top]=range(1);
    return {left,right,bottom,top};
  }
  // Testable adapter: only the Motion Lab measurement table is managed.
  // Student-created regressions/functions/derivatives are never rewritten.
  function makeBridge(calculator){
    let signature=null,last=null,hadData=false;
    return {
      update(data,force=false){
        const next=JSON.stringify(data),axesChanged=!last||last.xLabel!==data.xLabel||last.yLabel!==data.yLabel;
        if(next===signature&&!force)return false;
        calculator.setExpression(table(data));
        if(axesChanged)calculator.updateSettings({xAxisLabel:data.xLabel,yAxisLabel:data.yLabel});
        if(data.pairs.length&&(!hadData||axesChanged)){const b=fitBounds(data);if(b)calculator.setMathBounds(b);}
        last=data;signature=next;hadData=!!data.pairs.length;
        return true;
      },
      fit(){const b=last&&fitBounds(last);if(b)calculator.setMathBounds(b);}
    };
  }
  const helpers={decimal,dataset,table,fitBounds,makeBridge};
  if(typeof module!=='undefined'&&module.exports)module.exports=helpers;
  const doc=root.document;
  if(!doc)return;
  const el=id=>doc.getElementById(id),config=root.MotionDesmosConfig||{};
  const enabled=config.enabled===true&&typeof config.apiKey==='string'&&config.apiKey.trim().length>0;
  const embedded=el('desmosPanel'), builtIn=el('quickGraph'), controls=el('graphViewControls'),
        quick=el('quickGraphButton'), open=el('desmosButton'), status=el('desmosStatus'),
        target=el('desmosCalculator'), fit=el('desmosFitData'),refresh=el('desmosRefresh');
  let latest=dataset([],'t','y','Time (s)','y position (m)'),bridge=null,calc=null,loading=null,active=false;
  const say=message=>{status.textContent=message};
  function view(show){
    active=show;
    embedded.hidden=!show;builtIn.hidden=show;el('fitControl').hidden=show;
    quick.setAttribute('aria-pressed',String(!show));open.setAttribute('aria-pressed',String(show));
    doc.querySelector('.layout').classList.toggle('desmos-active',show);
    if(show&&calc&&typeof calc.resize==='function')calc.resize();
  }
  function updateStatus(){
    if(!bridge)return;
    const count=latest.pairs.length;
    say(count ? count+' point'+(count===1?'':'s')+' • '+latest.xLabel+' → '+latest.yLabel+'. The first two table columns follow Motion Lab.' : 'Track points in the video to populate the Desmos table.');
    fit.disabled=!count;refresh.disabled=false;
  }
  function loadLibrary(){
    if(root.Desmos&&typeof root.Desmos.GraphingCalculator==='function')return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const script=doc.createElement('script');
      script.src='https://www.desmos.com/api/v1.11/calculator.js?apiKey='+encodeURIComponent(config.apiKey.trim());
      script.async=true;
      let done=false;
      const finish=(error)=>{
        if(done)return;done=true;clearTimeout(timer);
        if(error){script.remove();reject(error);}else resolve();
      };
      const timer=setTimeout(()=>finish(new Error('Desmos loading timed out')),15000);
      script.onload=()=>finish(root.Desmos&&typeof root.Desmos.GraphingCalculator==='function'?null:new Error('Calculator unavailable'));
      script.onerror=()=>finish(new Error('Desmos could not load'));
      doc.head.append(script);
    });
  }
  async function showDesmos(){
    if(!enabled)return;
    view(true);
    if(bridge){updateStatus();return;}
    if(loading)return;
    say('Loading Desmos…');
    loading=(async()=>{
      try{
        await loadLibrary();
        calc=root.Desmos.GraphingCalculator(target,{expressions:true,settingsMenu:true,keypad:true,zoomButtons:true});
        bridge=makeBridge(calc);
        bridge.update(latest,true);updateStatus();
        if(active&&typeof calc.resize==='function')calc.resize();
      }catch{
        if(calc&&typeof calc.destroy==='function')try{calc.destroy();}catch{}
        calc=null;bridge=null;
        say('Desmos could not be loaded. Use the built-in graph or copy the data into Desmos separately. Select Desmos to retry.');
      }finally{loading=null;}
    })();
    return loading;
  }
  function sync(data,xKey,yKey,xLabel,yLabel){
    latest=dataset(data,xKey,yKey,xLabel,yLabel);
    if(bridge){
      try{bridge.update(latest);updateStatus();}
      catch{say('Desmos table could not be updated. Your recorded data is safe; use Refresh data to retry or copy it separately.');}
    }
  }
  controls.hidden=!enabled;
  open.onclick=showDesmos;quick.onclick=()=>view(false);
  fit.onclick=()=>{if(bridge)bridge.fit();};
  refresh.onclick=()=>{if(bridge)try{bridge.update(latest,true);updateStatus();}catch{say('Unable to refresh the table. Copy the data or try again.');}};
  view(false);
  root.MotionDesmos={sync,available:()=>enabled};
})(typeof window!=='undefined'?window:globalThis);
