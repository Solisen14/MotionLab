import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../desmos.js',import.meta.url),'utf8');
const module={exports:{}};
vm.runInNewContext(source,{module,console});
const {decimal,dataset,table,fitBounds,makeBridge}=module.exports;
const normalized=x=>JSON.parse(JSON.stringify(x));
const events=[];
const expressions=new Map([['student_model',{id:'student_model',latex:'y_1~a x_1^2+b x_1+c'}]]);
const calc={
 setExpression(v){expressions.set(v.id,v);events.push(['expression',v])},
 updateSettings(v){events.push(['settings',v])},
 setMathBounds(v){events.push(['bounds',v])}
};
const bridge=makeBridge(calc);
const rows=[{t:0,x:.35,y:.21,d:0},{t:1/30,x:.4733333333333333,y:.4222222222,d:.3}, {t:1/15,x:.59666666666667,y:.623,d:.56}];
const timeHeight=dataset(rows,'t','y','Time (s)','y position (m)');
assert.equal(decimal(1e-8),'0.00000001');
assert.equal(decimal(-2.123e-7),'-0.0000002123');
assert.equal(decimal(1e21),'1000000000000000000000');
assert.throws(()=>decimal(Infinity));
assert.equal(bridge.update(timeHeight),true);
assert.deepEqual(normalized(table(timeHeight).columns[0].values),rows.map(p=>String(p.t)));
assert.deepEqual(normalized(table(timeHeight).columns[1].values),rows.map(p=>String(p.y)));
assert.equal(table(timeHeight).columns[0].latex,'x_1');
assert.equal(table(timeHeight).columns[1].latex,'y_1');
assert.ok(events.some(e=>e[0]==='settings'&&e[1].xAxisLabel==='Time (s)'));
const initialCalls=events.length;
assert.equal(bridge.update(timeHeight),false);
assert.equal(events.length,initialCalls);
const newRows=rows.concat({t:.1,x:.72,y:.81,d:.83});
bridge.update(dataset(newRows,'t','y','Time (s)','y position (m)'));
assert.equal(events.length,initialCalls+1);
assert.equal(expressions.get('motionlab_measurements').columns[0].values.length,4);
assert.ok(expressions.has('student_model'));
bridge.update(dataset(newRows,'x','d','x position (m)','Total distance (m)'));
assert.deepEqual(normalized(expressions.get('motionlab_measurements').columns[0].values),newRows.map(p=>String(p.x)));
assert.equal(events.at(-2)[1].xAxisLabel,'x position (m)');
assert.equal(events.at(-1)[0],'bounds');
bridge.fit();assert.equal(events.at(-1)[0],'bounds');
bridge.update(dataset([],'t','y','Time (s)','y position (m)'));
assert.equal(expressions.get('motionlab_measurements').columns[0].values.length,0);
assert.ok(expressions.has('student_model'));
assert.equal(fitBounds(dataset([],'t','y','Time (s)','y position (m)')),null);
const b=fitBounds(dataset([{t:0,y:-5}],'t','y','Time (s)','y position (m)'));
assert.ok(b.left<0&&b.right>0&&b.bottom< -5&&b.top> -5);

// UI contract tests: disabled configuration must not request any remote script,
// enabled integration loads only on student selection, updates the latest data,
// and does not create a new graph when switching views.
function setup(enabled,lib){
 const nodes=new Map(),scripts=[];
 const get=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,textContent:'',attrs:{},classList:{toggle(){}},setAttribute(k,v){this.attrs[k]=v;}});return nodes.get(id);};
 const document={getElementById:get,querySelector:()=>get('layout'),createElement:()=>({remove(){}}),head:{append(script){scripts.push(script);script.onerror();}}};
 const window={document,MotionDesmosConfig:{enabled,apiKey:enabled?'approved-test-key':''},Desmos:lib};
 vm.runInNewContext(source,{window,setTimeout,clearTimeout,console});
 return {window,get,scripts};
}
const off=setup(false);
assert.equal(off.window.MotionDesmos.available(),false);
assert.equal(off.get('graphViewControls').hidden,true);
off.window.MotionDesmos.sync(rows,'t','y','Time (s)','y position (m)');
await off.get('desmosButton').onclick();assert.equal(off.scripts.length,0);
let creates=0,destroys=0;
const on=setup(true,{GraphingCalculator(){creates++;return {...calc,resize(){},destroy(){destroys++;}}}});
assert.equal(on.get('graphViewControls').hidden,false);
on.window.MotionDesmos.sync(rows,'t','y','Time (s)','y position (m)');
assert.equal(creates,0);
await on.get('desmosButton').onclick();
assert.equal(creates,1);assert.equal(destroys,0);
assert.equal(on.get('desmosPanel').hidden,false);
assert.equal(on.get('quickGraph').hidden,true);
assert.match(on.get('desmosStatus').textContent,/3 points/);
on.window.MotionDesmos.sync(newRows,'t','y','Time (s)','y position (m)');
assert.match(on.get('desmosStatus').textContent,/4 points/);
on.get('quickGraphButton').onclick();
assert.equal(on.get('desmosPanel').hidden,true);
await on.get('desmosButton').onclick();assert.equal(creates,1);
const bad=setup(true);
await bad.get('desmosButton').onclick();
assert.equal(bad.scripts.length,1);
assert.match(bad.get('desmosStatus').textContent,/could not be loaded/);
assert.match(bad.scripts[0].src,/https:\/\/www\.desmos\.com\/api\/v1\.11\/calculator\.js\?apiKey=/);
bad.get('quickGraphButton').onclick();assert.equal(bad.get('quickGraph').hidden,false);

console.log('PASS: Desmos adapter table, precise numbers, axis updates, data changes, undo/clear behavior, viewport bounds, retained student expressions, lazy loading, disabled configuration, and failure fallback (mock API, not live Desmos).');
