// Local container metadata only. No network requests or decoding of video pixels.
const MotionFrames=(()=>{
 "use strict";
 const LIMIT=1500000, MAX_METADATA=64*1024*1024;
 const fail=()=>{throw new Error("Unsupported or invalid frame timing metadata")};
 const typ=(v,o)=>String.fromCharCode(...new Uint8Array(v.buffer,v.byteOffset+o,4));
 const u64=(v,o)=>{const x=v.getBigUint64(o);if(x>BigInt(Number.MAX_SAFE_INTEGER))fail();return Number(x)};
 const i64=(v,o)=>{const x=v.getBigInt64(o);if(x>BigInt(Number.MAX_SAFE_INTEGER)||x<BigInt(Number.MIN_SAFE_INTEGER))fail();return Number(x)};
 function box(v,p,end){
  if(p+8>end)fail();
  let size=v.getUint32(p),h=8;const type=typ(v,p+4);
  if(size===1){if(p+16>end)fail();size=u64(v,p+8);h=16}
  if(size===0)size=end-p;
  if(size<h||p+size>end)fail();
  return {type,start:p,p:p+h,end:p+size};
 }
 function children(v,p,end){
  const out=[];while(p+8<=end){const b=box(v,p,end);out.push(b);p=b.end}
  return out;
 }
 const find=(v,b,type)=>children(v,b.p,b.end).find(x=>x.type===type);
 const required=(b)=>{if(!b)fail();return b};
 function timescale(v,b){const p=b.p;const t=v.getUint32(p+(v.getUint8(p)===1?20:12));if(!t)fail();return t}
 function runs(v,b,signed=false){
  const n=v.getUint32(b.p+4);if(n>LIMIT||b.p+8+8*n>b.end)fail();
  const arr=[];let count=0;
  for(let i=0;i<n;i++){const p=b.p+8+i*8,c=v.getUint32(p),val=signed?v.getInt32(p+4):v.getUint32(p+4);count+=c;if(!c||count>LIMIT)fail();arr.push([c,val])}
  return {arr,count}
 }
 async function iso(file){
  let p=0,moov=null;
  while(p+8<=file.size){
   const v=new DataView(await file.slice(p,p+16).arrayBuffer());
   let size=v.getUint32(0),h=8;const type=typ(v,4);
   if(size===1){if(v.byteLength<16)fail();size=u64(v,8);h=16}
   if(size===0)size=file.size-p;
   if(size<h||p+size>file.size)fail();
   if(type==="moov"){if(size>MAX_METADATA)fail();moov=new DataView(await file.slice(p+h,p+size).arrayBuffer());break}
   p+=size;
  }
  if(!moov)fail();
  const v=moov,root={p:0,end:v.byteLength},movieScale=timescale(v,required(find(v,root,"mvhd")));
  // Fragmented files do not have a complete sample timing table.
  if(find(v,root,"mvex"))fail();
  const videoTracks=children(v,0,v.byteLength).filter(b=>b.type==="trak").map(trak=>{
   const mdia=find(v,trak,"mdia");const hdlr=mdia&&find(v,mdia,"hdlr");return {trak,mdia,video:hdlr&&typ(v,hdlr.p+8)==="vide"}
  }).filter(t=>t.video);
  if(videoTracks.length!==1)fail();
  const {trak,mdia}=videoTracks[0],scale=timescale(v,required(find(v,mdia,"mdhd")));
  const stbl=required(find(v,required(find(v,mdia,"minf")),"stbl"));
  const stts=runs(v,required(find(v,stbl,"stts")));
  if(!stts.count)fail();
  const ctts=find(v,stbl,"ctts"),offsets=ctts?runs(v,ctts,v.getUint8(ctts.p)===1):null;
  if(offsets&&offsets.count!==stts.count)fail();
  const pts=[];let dts=0,j=0,left=offsets?offsets.arr[0][0]:0;
  for(const [count,delta] of stts.arr){
   if(delta===0&&stts.count>1)fail();
   for(let i=0;i<count;i++){
    pts.push(dts+(offsets?offsets.arr[j][1]:0));dts+=delta;
    if(offsets&&--left===0&&j+1<offsets.arr.length){j++;left=offsets.arr[j][0]}
   }
  }
  pts.sort((a,b)=>a-b);
  const edts=find(v,trak,"edts"),elst=edts&&find(v,edts,"elst");
  let times=[];
  if(elst){
   const version=v.getUint8(elst.p),n=v.getUint32(elst.p+4),width=version===1?20:12;
   if(!n||n>32||elst.p+8+n*width>elst.end)fail();
   let cursor=0;
   for(let i=0;i<n;i++){
    const p=elst.p+8+i*width,duration=(version===1?u64(v,p):v.getUint32(p))/movieScale,media=version===1?i64(v,p+8):v.getInt32(p+4);
    const rate=v.getInt32(p+(version===1?16:8));if(rate!==65536||duration<=0)fail();
    if(media!==-1){
     if(media<0)fail();
     for(const stamp of pts){const t=(stamp-media)/scale;if(t>=-1e-8&&t<duration-1e-8)times.push(cursor+Math.max(0,t))}
    }
    cursor+=duration;
    if(times.length>LIMIT)fail();
   }
  }else times=pts.filter(t=>t>=0).map(t=>t/scale);
  return makeIndex(times,"MP4/MOV");
 }
 // EBML subset for ordinary, non-laced WebM video blocks. Unknown-length
 // segments are accepted; unknown-length clusters and laced video fall back.
 function vint(v,p,end,id=false){
  if(p>=end)fail();const first=v.getUint8(p);if(!first)fail();
  let len=1,mask=128;while(!(first&mask)){mask>>=1;len++}
  if(len>(id?4:8)||p+len>end)fail();
  let val=id?BigInt(first):BigInt(first&(mask-1));
  for(let i=1;i<len;i++)val=(val<<8n)+BigInt(v.getUint8(p+i));
  const unknown=!id&&val===(1n<<BigInt(7*len))-1n;
  if(!unknown&&val>BigInt(Number.MAX_SAFE_INTEGER))fail();
  return {len,value:unknown?-1:Number(val)};
 }
 function ebml(v,p,end){
  const a=vint(v,p,end,true),s=vint(v,p+a.len,end),start=p+a.len+s.len,e=s.value===-1?end:start+s.value;
  if(e>end||e<start)fail();
  return {id:a.value,p:start,end:e,unknown:s.value===-1};
 }
 function elements(v,p,end){
  const list=[];while(p<end){const e=ebml(v,p,end);list.push(e);p=e.end;if(list.length>LIMIT)fail()}return list;
 }
 function uint(v,e){let x=0;if(e.end-e.p>6)fail();for(let p=e.p;p<e.end;p++)x=x*256+v.getUint8(p);return x}
 async function webm(file){
  if(file.size>MAX_METADATA)fail();
  const v=new DataView(await file.arrayBuffer());
  const segment=required(elements(v,0,v.byteLength).find(e=>e.id===0x18538067));
  const parts=elements(v,segment.p,segment.end), info=parts.find(e=>e.id===0x1549a966);
  const scaleElem=info&&elements(v,info.p,info.end).find(e=>e.id===0x2ad7b1),scale=scaleElem?uint(v,scaleElem):1000000;
  if(!scale)fail();
  const tracks=required(parts.find(e=>e.id===0x1654ae6b)),ids=[];
  for(const e of elements(v,tracks.p,tracks.end).filter(e=>e.id===0xae)){
   const fields=elements(v,e.p,e.end),type=fields.find(e=>e.id===0x83),number=fields.find(e=>e.id===0xd7);
   if(type&&number&&uint(v,type)===1)ids.push(uint(v,number));
  }
  if(ids.length!==1)fail();
  const times=[];
  for(const cluster of parts.filter(e=>e.id===0x1f43b675)){
   if(cluster.unknown)fail();
   const fields=elements(v,cluster.p,cluster.end),base=uint(v,required(fields.find(e=>e.id===0xe7)));
   for(const field of fields){
    const b=field.id===0xa3?field:field.id===0xa0?elements(v,field.p,field.end).find(e=>e.id===0xa1):null;
    if(!b)continue;const track=vint(v,b.p,b.end),p=b.p+track.len;
    if(track.value!==ids[0])continue;
    if(p+3>b.end||(v.getUint8(p+2)&6)!==0)fail();
    times.push((base+v.getInt16(p))*scale/1e9);
    if(times.length>LIMIT)fail();
   }
  }
  return makeIndex(times,"WebM");
 }
 function makeIndex(times,format){
  if(!times.length||times.length>LIMIT)fail();
  times.sort((a,b)=>a-b);
  if(times.some((x,i)=>!Number.isFinite(x)||x<0||(i&&x-times[i-1]<1e-7)))fail();
  const span=times.at(-1)-times[0],fps=times.length>1?(times.length-1)/span:null;
  const mean=1/fps,tolerance=Math.max(.0011,mean*.035);
  const variable=!!fps&&times.some((t,i)=>i&&Math.abs(t-times[i-1]-mean)>tolerance);
  return {times,format,fps,variable};
 }
 async function read(file){
  try{
   const head=new DataView(await file.slice(0,12).arrayBuffer());
   if(head.byteLength<8)return null;
   return head.getUint32(0)===0x1a45dfa3?await webm(file):await iso(file);
  }catch{return null}
 }
 function frameAt(times,t){
  let lo=0,hi=times.length;while(lo<hi){const m=(lo+hi)>>1;if(times[m]<=t+1e-8)lo=m+1;else hi=m}
  return Math.max(0,Math.min(times.length-1,lo-1))
 }
 function nearest(times,t){
  const i=frameAt(times,t),j=Math.min(i+1,times.length-1);
  return Math.abs(times[j]-t)<Math.abs(times[i]-t)?j:i
 }
 function target(times,i,duration){
  i=Math.max(0,Math.min(times.length-1,i));
  const start=times[i],next=i+1<times.length?times[i+1]:duration;
  return Math.min(Math.max(0,duration-.000001),start+Math.max(0,next-start)*.5)
 }
 return {read,makeIndex,frameAt,nearest,target};
})();
