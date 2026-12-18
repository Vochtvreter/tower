/**
 * Browser-free comparison of native held-monster rendering before and after the
 * cropped bitmap cache. Counts submitted image pixels, not browser FPS.
 *
 * node scripts/bench-held-regions.cjs [baseline git revision]
 *
 * The recording canvas follows transforms and flattens every bitmap back to
 * source rectangles / cached glow images. Equal traces check colour, ordering,
 * opacity, compositing and geometry while the top-level draw area measures the
 * transparent pixels no longer submitted on each warm frame.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { stripTypeScriptTypes } = require('node:module');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const baseline = process.argv[2] || '8074fd0eee9581d0fa94dd1bc2123e3df749ab11';
const baselineDirectory = path.join(__dirname, 'baselines', 'partial-v1');

const multiply = (a, b) => [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3], a[1]*b[2]+a[3]*b[3], a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];
const identity = () => [1,0,0,1,0,0];
const tidy = a => a.map(x => (Math.round(x * 1e7) / 1e7) || 0);
class Context {
  constructor(canvas) { this.canvas=canvas; this.ops=[]; this.stack=[]; this.reset(); }
  reset() { this.m=identity(); this.globalAlpha=1; this.globalCompositeOperation='source-over'; this.fillStyle='#000000'; this.shadowColor='transparent'; this.shadowBlur=0; this.shadowOffsetX=0; this.shadowOffsetY=0; }
  state() { return {m:this.m.slice(),globalAlpha:this.globalAlpha,globalCompositeOperation:this.globalCompositeOperation,fillStyle:this.fillStyle,shadowColor:this.shadowColor,shadowBlur:this.shadowBlur,shadowOffsetX:this.shadowOffsetX,shadowOffsetY:this.shadowOffsetY}; }
  save() { this.stack.push(this.state()); }
  restore() { Object.assign(this,this.stack.pop()); }
  setTransform(a,b,c,d,e,f) { this.m=[a,b,c,d,e,f]; }
  getTransform() { const [a,b,c,d,e,f]=this.m; return {a,b,c,d,e,f}; }
  transform(a,b,c,d,e,f) { this.m=multiply(this.m,[a,b,c,d,e,f]); }
  translate(x,y) { this.transform(1,0,0,1,x,y); }
  scale(x,y) { this.transform(x,0,0,y,0,0); }
  rotate(r) { this.transform(Math.cos(r),Math.sin(r),-Math.sin(r),Math.cos(r),0,0); }
  fillRect(x,y,w,h) { this.ops.push({kind:'rect',args:[x,y,w,h],...this.state()}); }
  drawImage(src,...args) { assert(args.length===2||args.length===4); this.ops.push({kind:'image',src,args,...this.state()}); }
}
class Canvas {
  constructor() { this._w=300; this._h=150; this.ctx=new Context(this); }
  get width() { return this._w; } set width(v) { this._w=v; this.ctx.ops=[]; this.ctx.reset(); }
  get height() { return this._h; } set height(v) { this._h=v; this.ctx.ops=[]; this.ctx.reset(); }
  getContext() { return this.ctx; }
}
global.document={createElement(type) { assert.equal(type,'canvas'); return new Canvas(); }};

function loader(before) {
  const cache = new Map();
  const changed = new Set(['src/render/figure.ts','src/render/bitmaps.ts']);
  function resolve(from,spec) {
    const base=path.resolve(path.dirname(from),spec);
    for (const file of [base,base+'.ts',base+'/index.ts']) if(fs.existsSync(file)&&fs.statSync(file).isFile()) return file;
    throw new Error('Unresolved '+spec);
  }
  function load(file) {
    if(cache.has(file)) return cache.get(file).exports;
    const mod={exports:{}}; cache.set(file,mod);
    const rel=path.relative(root,file);
    const source=before&&changed.has(rel)
      ? process.argv[2] ? execFileSync('git',['show',baseline+':'+rel],{cwd:root,encoding:'utf8'}) : fs.readFileSync(path.join(baselineDirectory,path.basename(file)),'utf8')
      : fs.readFileSync(file,'utf8');
    let js=stripTypeScriptTypes(source,{mode:'strip'});
    js=js.replace(/import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"];?/g,(_,bindings,spec)=>'const {'+bindings.split(',').map(s=>s.trim()).filter(Boolean).map(s=>s.replace(/\s+as\s+/,':')).join(',')+'}=require('+JSON.stringify(spec)+');');
    const names=[];
    js=js.replace(/export\s+(const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g,(_,kind,name)=>{names.push(name);return kind+' '+name;});
    js=js.replace(/export\s*\{([^}]+)\};?/g,(_,list)=>{for(const n of list.split(','))if(n.trim())names.push(n.trim());return '';});
    if(/^\s*(import|export)\s/m.test(js))throw new Error('Unhandled ESM in '+file);
    js+='\nObject.assign(module.exports,{'+names.join(',')+'});';
    new Function('module','exports','require',js)(mod,mod.exports,spec=>load(resolve(file,spec)));
    return mod.exports;
  }
  return rel=>load(path.join(root,rel));
}
const old=loader(true), current=loader(false);
const before={...old('src/render/figure.ts'),...old('src/render/foes.ts'),...old('src/render/bitmaps.ts')};
const after={...current('src/render/figure.ts'),...current('src/render/foes.ts'),...current('src/render/bitmaps.ts')};

const signatures=new WeakMap();
function signature(canvas) {
  if(signatures.has(canvas))return signatures.get(canvas);
  const ops=canvas.ctx.ops.map(({src,...o})=>({...o,...(src?{src:signature(src)}:{})}));
  const hash=createHash('sha256').update(JSON.stringify([canvas.width,canvas.height,ops])).digest('hex');
  signatures.set(canvas,hash); return hash;
}
function flatten(canvas,m=identity(),alpha=1,composite='source-over',out=[]) {
  for(const op of canvas.ctx.ops) {
    const transform=multiply(m,op.m);
    const opacity=alpha*op.globalAlpha;
    if(op.kind==='rect') {
      out.push(['rect',op.fillStyle,tidy(multiply(transform,[op.args[2],0,0,op.args[3],op.args[0],op.args[1]])),Math.round(opacity*1e7)/1e7,op.globalCompositeOperation==='source-over'?composite:op.globalCompositeOperation]);
    } else {
      const [x,y,w=op.src.width,h=op.src.height]=op.args;
      const t=multiply(transform,[w/op.src.width,0,0,h/op.src.height,x,y]);
      if(op.src.ctx.ops.some(x=>x.shadowBlur))out.push(['glow',signature(op.src),tidy(t),Math.round(opacity*1e7)/1e7,composite]);
      else flatten(op.src,t,opacity,op.globalCompositeOperation==='source-over'?composite:op.globalCompositeOperation,out);
    }
  }
  return out;
}
function draw(renderer,type,px,variant) {
  renderer.clearBitmapCache();
  const look=renderer.newLook(renderer.FOE_RIGS[type],128,0,type);
  look.behind=true;
  if(variant==='elite')look.elite=true;
  if(variant==='moon')look.moon=true;
  if(variant==='chilled'){look.chilled=true;look.elite=true;}
  const canvas=new Canvas(); canvas.width=1024;canvas.height=1024;
  const g=canvas.ctx; g.setTransform(px,0,0,px,0,0);
  renderer.drawFoe(g,look,10000,px,false);
  g.ops=[]; // The measured frame reuses the already built cache.
  renderer.drawFoe(g,look,10016,px,false);
  const area=g.ops.filter(x=>x.kind==='image').reduce((n,op)=>{
    const [, ,w=op.src.width,h=op.src.height]=op.args;
    return n+Math.abs(w*h*(op.m[0]*op.m[3]-op.m[1]*op.m[2]));
  },0);
  return {area,trace:flatten(canvas),draws:g.ops.filter(x=>x.kind==='image').length,images:g.ops.filter(x=>x.kind==='image').map(x=>[x.src.width,x.src.height]),ops:g.ops.filter(x=>x.kind==='image')};
}
const summaries=[];
let cases=0,oldPixels=0,newPixels=0;
for(const type of Object.keys(after.FOE_RIGS)) {
  for(const px of [1,1.375,2])for(const variant of ['plain','elite','moon','chilled']) {
    const a=draw(before,type,px,variant),b=draw(after,type,px,variant);
    assert.equal(b.trace.length,a.trace.length,`${type}: draw trace length changed`);
    for (let i=0;i<a.trace.length;i++) if(JSON.stringify(a.trace[i])!==JSON.stringify(b.trace[i])) throw new Error(`${type}, ${px}, ${variant}, operation ${i}: ${JSON.stringify(a.trace[i])} -> ${JSON.stringify(b.trace[i])}`);
    assert.equal(b.draws,a.draws,`${type}: draw count changed`);
    assert(b.area<=a.area+1e-7,`${type}: crop grew`);
    // Every old submitted sprite/glow rectangle, clipped by its former canvas,
    // must fit in the new crop. This guards against equal traces hiding a clip.
    for (let i=0;i<a.ops.length;i++) {
      const prior=a.ops[i], cropped=b.ops[i];
      const left=(cropped.args[0]-prior.args[0])*px;
      const top=(cropped.args[1]-prior.args[1])*px;
      const right=left+cropped.src.width, bottom=top+cropped.src.height;
      for(const op of prior.src.ctx.ops) {
        const [x,y,w=op.src.width,h=op.src.height]=op.args;
        const points=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([u,v])=>[op.m[0]*u+op.m[2]*v+op.m[4],op.m[1]*u+op.m[3]*v+op.m[5]]);
        const x0=Math.max(0,Math.min(...points.map(p=>p[0]))),x1=Math.min(prior.src.width,Math.max(...points.map(p=>p[0])));
        const y0=Math.max(0,Math.min(...points.map(p=>p[1]))),y1=Math.min(prior.src.height,Math.max(...points.map(p=>p[1])));
        if(x1>x0&&y1>y0)assert(left<=x0+1e-7&&top<=y0+1e-7&&right>=x1-1e-7&&bottom>=y1-1e-7,`${type}, ${px}, ${variant}: crop clipped an old sprite/glow rectangle`);
      }
    }
    cases++;oldPixels+=a.area;newPixels+=b.area;
    if(px===1&&variant==='plain')summaries.push({type,before_pixels:Math.round(a.area),after_pixels:Math.round(b.area),saved_percent:+(100*(1-b.area/a.area)).toFixed(1),before_size:a.images,after_size:b.images});
  }
}
console.log(JSON.stringify({baseline,cases,equal_source_drawing_traces:true,all_crops_contain_original_drawn_bounds:true,submitted_pixels:{before:Math.round(oldPixels),after:Math.round(newPixels),reduction_percent:+(100*(1-newPixels/oldPixels)).toFixed(1)},examples:summaries},null,2));
