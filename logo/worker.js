/* מיתוג אישי — Worker (מודול). ביטול = סגירת ה-Worker ופתיחת חדש; כל תשובה נושאת id, והדף זורק תשובה שאינה של הבקשה האחרונה */
import './svgin.js'; import './raster.js?v=3';
const S = LGS_make(), R = LGR_make(); let E = null;
async function eng(){ if(E) return E; try{ const [C] = await Promise.all([import('./vendor/clipper2.min.mjs'), import('./engine.js?v=3')]); E = globalThis.LGE_make(C); }catch(e){ throw Object.assign(new Error('engine'), {code:'engine'}); } return E; }
const OPS = {
  svg: a => S.parse(a.text), raster: a => R.run(a.img, a.o),
  art: async a => { const e = await eng(), t = e.artFromShapes(a.shapes, {box:a.box || null}); return {w:t.w, h:t.h, regions:t.regions.map(({id, src, paths, a:ar})=>({id, src, paths, a:ar})), dropped:t.dropped}; },
  /* a: {art, map:{region:ral|'base'}, pos:{x,y,w}, template, profile, order|null, edits} */
  plan: async a => { const e = await eng(), g = e.place({w:a.art.w, h:a.art.h, regions:a.art.regions.map(r=>({id:r.id, ral:a.map[r.id] || 'base', paths:r.paths}))}, a.pos), o = {template:a.template, profile:a.profile, regions:g, order:a.order, edits:a.edits, ms:a.ms || 6000, markPref:a.markPref}; if(a.template.mode==='stencil'){ const q = e.planS(o); q.bodies = q.plates.map(p=>e.bodies(e.unpack(p)).map(e.pack)); q.baseBodies = e.bodies(e.unpack(q.base)).map(e.pack); return q; }
    const r = e.plan(o);
    r.bodies = r.plates.map(p=>e.bodies(e.unpack(p)).map(e.pack)); const tp = e.template(a.template), M = r.plates.map(e.unpack), V = Object.fromEntries(r.order.map(c=>[c, e.unpack(r.seen[c])]));
    r.fix = []; if(!a.profile.allowDetached) r.ks.forEach((k, i)=>{ if(k.parts > 1) r.fix.push(...e.bridges(tp, {V, rals:r.order}, M, r.order, a.profile, i + 1).map(b=>Object.assign(b, {layer:i + 1}))); }); return r; }
};
onmessage = async ev => { const {id, op, a} = ev.data; try{ if(!Object.prototype.hasOwnProperty.call(OPS, op)) throw Object.assign(new Error('op'), {code:'op'}); postMessage({id, r:await OPS[op](a)}); }catch(e){ postMessage({id, e:{code:e && e.code || 'internal', msg:String(e && e.message || e).slice(0, 200)}}); } };
