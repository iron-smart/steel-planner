/* ===== מיתוג אישי — המנוע הגאומטרי (22/12/2026, רומן: "הגב תמיד שחור … מוסיפים פלטה פיזית חתוכה לכל צבע נוסף") =====
   קוד טהור: בלי DOM, בלי three.js, בלי רשת. רץ ב-Worker, בדף וב-node (logo/test). C = clipper2-ts.
   יחידות: מספרים שלמים, 1 מ״מ = 1000 (מיקרון). 1075 מ״מ ⇒ 1.075e6, מכפלות ~1e12 — רחוק מ-2^53.
   צירים: חזית התבנית. x ימינה, y למעלה, ראשית בפינה השמאלית־תחתונה של הפלטה. היפוך y נעשה פעם אחת, בקליטת הקובץ (artFromShapes).
   paths = מערך טבעות של {x,y}; חוץ חיובי, חור שלילי (הפלט של clipper).
   הנוסחה (GEOMETRY.md):  covered = ∅;  מהחזית לאחור: covered ∪= V[i];  M[i] = covered  */
function LGE_make(C){
  const VER = '1.2.0', U = 1000, NZ = C.FillRule.NonZero, EO = C.FillRule.EvenOdd;
  const EPS_AREA = 0.5*U*U;      /* 0.5 ממ״ר — מתחת לזה: רעש עיגול, לא פרט */
  const mm = v => Math.round(v*U), a2 = v => v/(U*U);
  const union = (a, b, r) => b ? C.union(a, b, r || NZ) : C.union(a, r || NZ);
  const diff = (a, b) => !a.length ? [] : !b.length ? a : C.difference(a, b, NZ);
  const inter = (a, b) => !a.length || !b.length ? [] : C.intersect(a, b, NZ);
  const xor = (a, b) => !a.length ? b : !b.length ? a : C.xor(a, b, NZ);
  const off = (a, d, join) => !a.length || !d ? a : C.inflatePaths(a, d, join || C.JoinType.Miter, C.EndType.Polygon, 2, 5);
  const area = p => p.length ? Math.abs(C.areaPaths(p)) : 0;
  const bounds = p => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for(const r of p) for(const q of r){ if(q.x < x0) x0 = q.x; if(q.x > x1) x1 = q.x; if(q.y < y0) y0 = q.y; if(q.y > y1) y1 = q.y; } return p.length ? {x0, y0, x1, y1} : null; };
  const center = p => { const b = bounds(p); return b ? [(b.x0 + b.x1)/2/U, (b.y0 + b.y1)/2/U] : null; };
  const pack = p => p.map(r=>{ const a = []; for(const q of r) a.push(q.x, q.y); return a; });
  const unpack = p => p.map(a=>{ const r = []; for(let i=0;i+1<a.length;i+=2) r.push({x:a[i], y:a[i+1]}); return r; });
  const circle = (x, y, d, n) => { const r = [], N = n || 48; for(let i=0;i<N;i++){ const t = 2*Math.PI*i/N; r.push({x:mm(x + d/2*Math.cos(t)), y:mm(y + d/2*Math.sin(t))}); } return r; };

  /* גופים: חוץ + החורים שלו. אי שבתוך חור הוא גוף נפרד */
  function bodies(p){
    if(!p.length) return [];
    const t = new C.PolyTree64(); C.booleanOpWithPolyTree(C.ClipType.Union, p, null, t, NZ); const out = [];
    const walk = n => { for(let i=0;i<n.count;i++){ const o = n.child(i), b = [o.poly]; for(let j=0;j<o.count;j++){ b.push(o.child(j).poly); walk(o.child(j)); } out.push(b); } };
    walk(t); return out.sort((a, b)=>area(b) - area(a));
  }

  /* ---------- מרחקים ---------- */
  function segPt(p, a, b){ const dx = b.x - a.x, dy = b.y - a.y, l = dx*dx + dy*dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x)*dx + (p.y - a.y)*dy)/l)) : 0; return {x:a.x + t*dx, y:a.y + t*dy}; }
  /* שתי הנקודות הקרובות בין שני גופים. עד cap קודקודים לכל צד (דגימה אחידה) — מספיק להצעת גשר ולסימון מקום */
  function nearest(A, B, cap){
    const pts = P => { const L = []; for(const r of P) for(let i=0;i<r.length;i++) L.push([r[i], r[(i + 1)%r.length]]); const k = Math.max(1, Math.ceil(L.length/(cap || 500))); return k === 1 ? L : L.filter((_, i)=>i % k === 0).map((s, i, a)=>[s[0], a[(i + 1)%a.length][0]]); };
    const a = pts(A), b = pts(B); let best = null;
    const tryP = (p, s, sw) => { const q = segPt(p, s[0], s[1]), d = (p.x - q.x)**2 + (p.y - q.y)**2; if(!best || d < best.d) best = sw ? {d, p:q, q:p} : {d, p, q}; };
    for(const s of a) for(const t of b){ tryP(s[0], t, false); tryP(t[0], s, true); }
    return best ? {d:Math.sqrt(best.d), p:best.p, q:best.q} : null;
  }

  /* ---------- צרות: פתיחה מורפולוגית ----------
     סינון לבדיקה אנושית, לא אישור. רוחב השווה לסף — עובר (סטייה של 4 מיקרון לטובת העיגול).
     נתפס: גוף שנעלם, גוף שמתפצל, או שארית גדולה מ-3r² (פינה של 90° משאירה 0.215r², קצה של 30° — 2.4r²) */
  function narrow(p, w){
    if(!(w > 0) || !p.length) return [];
    const r = w*U/2 - 2, out = [];
    for(const b of bodies(p)){
      const e = off(b, -r, C.JoinType.Round), eb = bodies(e);
      if(!eb.length){ out.push({kind:'thin-part', at:center(b), area:a2(area(b))}); continue; }
      if(eb.length > 1){ /* הצוואר — בין שני חלקי הליבה הקרובים ביותר */
        const main = [eb[0]]; let rest = eb.slice(1);
        while(rest.length && out.length < 60){ let m = null; rest.forEach((q, i)=>main.forEach(z=>{ const n = nearest(z, q, 160); if(n && (!m || n.d < m.n.d)) m = {n, i}; }));
          if(!m) break; out.push({kind:'neck', at:[(m.n.p.x + m.n.q.x)/2/U, (m.n.p.y + m.n.q.y)/2/U]}); main.push(rest[m.i]); rest.splice(m.i, 1); }
        continue; }
      const O = off(e, r + 4, C.JoinType.Round); for(const s of bodies(diff(b, O))) if(area(s) > 3*r*r) out.push({kind:'thin', at:center(s), area:a2(area(s)), poly:s, ends:bodies(inter(off(s, 40), O)).length});
    }
    return out;
  }

  /* כמה באמת רחב מקום שסומן כצר (רומן, 23/12/2026: "אתה יכול להוסיף פירוט מה הרוחב שלו?"), במ״מ. מכווצים בהדרגה את הקטע הצר עם שני קצותיו:
     הרוחב הוא הנקודה שבה הוא נקרע. קטע עם קצה אחד בלבד — הרוחב הגדול ביותר שלו */
  function widthAt(p, q, w){ const r = w*U/2 - 2, X = Math.round(q.at[0]*U), Y = Math.round(q.at[1]*U), far = z => { const b = bounds(z); return Math.hypot(Math.max(b.x0 - X, 0, X - b.x1), Math.max(b.y0 - Y, 0, Y - b.y1)); }, by = L => L.sort((a, b)=>far(a) - far(b))[0];
    const win = r*24 + mm(4), b = by(bodies(inter(p, [[{x:X - win, y:Y - win}, {x:X + win, y:Y - win}, {x:X + win, y:Y + win}, {x:X - win, y:Y + win}]]))); if(!b) return null;
    const O = off(off(b, -r, C.JoinType.Round), r + 4, C.JoinType.Round), z = O.length ? by(bodies(diff(b, O)).filter(s=>area(s) > 3*r*r/4)) : b; if(!z) return null;
    const ends = O.length ? bodies(inter(off(z, 40), O)).length : 0, loc = ends > 1 ? by(bodies(inter(b, off(z, 3*r, C.JoinType.Round)))) : z, n0 = bodies(loc).length, big = L => L.filter(s=>area(s) > 4e4).length;
    const cut = t => { const e = off(loc, -t/2, C.JoinType.Round); return ends > 1 ? big(bodies(e)) > n0 || !e.length : !e.length; };
    let lo = 0, hi = w*U + 8; if(!cut(hi)) return null; for(let i=0;i<14;i++){ const t = (lo + hi)/2; if(cut(t)) hi = t; else lo = t; } return Math.max(.01, Math.min(w - .01, Math.round(hi/10)/100)); }

  /* ---------- תבנית ---------- */
  function template(T){
    const outline = union([T.outline.map(([x, y])=>({x:mm(x), y:mm(y)}))]), holes = T.holes.map(h=>circle(h[0], h[1], h[2]));
    const D = diff(outline, holes), keep = (T.keepouts || []).map(r=>r.map(([x, y])=>({x:mm(x), y:mm(y)})));
    /* A — השטח שבו מותר לשים לוגו: בתוך המתאר, פחות שוליים, פחות אזורי איסור. החורים אינם גורעים ממנו — חור בתוך לוגו נבדק בנפרד */
    const A = diff(off(outline, -mm(T.margin || 0)), keep);
    return {T, outline, holes, D, A};
  }

  /* ---------- יעד ----------
     regions: [{id, paths(art ints), ral|'base'}] ⇒ V לפי RAL, זרים זה לזה, בתוך D. מחזיר גם מה נחתך בגבול */
  function target(tp, regions, edits){
    const by = new Map(), order = [], outside = [], bk = [];   /* 'back' (רומן, 23/12/2026: "צריך לחתוך עד שכבת הבסיס הראשונה"): חלק שחתוך דרך כל הפלטות, ורואים בו את הגב */
    for(const g of regions){ if(g.ral === 'back'){ bk.push(...g.paths); const o = diff(g.paths, tp.A); if(area(o) > EPS_AREA) outside.push({id:g.id, ral:g.ral, area:a2(area(o)), at:center(o)}); continue; } if(!g.ral || g.ral === 'base' || g.ral === tp.T.baseRal) continue; if(!by.has(g.ral)){ by.set(g.ral, []); order.push(g.ral); } by.get(g.ral).push(...g.paths);
      const o = diff(g.paths, tp.A); if(area(o) > EPS_AREA) outside.push({id:g.id, ral:g.ral, area:a2(area(o)), at:center(o)}); }
    const V = {}; let all = [];
    for(const c of order){ const v = diff(inter(union(by.get(c)), tp.D), all); V[c] = v; all = union(all, v); }
    /* סדקי עיגול (עד ~10 מיקרון) בין אזורים צמודים היו הופכים לקו שחור בכל הפלטות — שייכים לשכן */
    let sl = diff(inter(off(off(all, 6), -6), tp.D), all);
    for(const c of order){ if(!sl.length) break; const t = inter(sl, off(V[c], 12)); if(t.length){ V[c] = union(V[c], t); sl = diff(sl, t); } }
    /* שינויים גלויים שאושרו (גשר): השטח עובר לצבע הגשר */
    let H = diff(inter(union(bk), tp.D), all);
    for(const e of edits || []){ if(e.t === 'bridge' && H.length) H = diff(H, inter(unpack(e.poly), tp.D)); if(e.t !== 'bridge' || (e.ral !== 'base' && !V[e.ral])) continue; const z = inter(unpack(e.poly), tp.D); for(const c of order) if(c !== e.ral) V[c] = diff(V[c], z); if(e.ral !== 'base') V[e.ral] = union(V[e.ral], z); }
    for(const c of [...order]) if(area(V[c]) <= EPS_AREA){ delete V[c]; order.splice(order.indexOf(c), 1); }
    return {V, rals:order, outside, H};
  }

  /* ---------- הפתרון המצטבר ---------- order: RAL מאחור קדימה, בלי הבסיס */
  function solve(tp, V, order){
    const M = new Array(order.length); let cov = [];
    for(let i=order.length-1;i>=0;i--){ cov = union(cov, V[order[i]]); M[i] = cov; }
    return M;
  }
  /* הבדיקה העצמאית: מה העין רואה מלוחות נתונים, בלי לדעת איך נבנו. V[0] (השחור) = מה שנשאר מ-D */
  function composite(tp, plates, order){
    const seen = {}; let front = [];
    for(let i=order.length-1;i>=0;i--){ const v = diff(inter(plates[i], tp.D), front); seen[order[i]] = seen[order[i]] ? union(seen[order[i]], v) : v; front = union(front, plates[i]); }
    seen.base = diff(tp.D, front); return seen;
  }
  function verify(tp, V, plates, order){
    const seen = composite(tp, plates, order), res = {}, bad = []; let tot = 0, dev = 0, all = [];
    for(const c of Object.keys(V)) all = union(all, V[c]);
    const want = Object.assign({base:diff(tp.D, all)}, V);
    for(const c of new Set([...Object.keys(want), ...Object.keys(seen)])){
      const x = xor(want[c] || [], seen[c] || []), A = area(x); res[c] = a2(A); tot += A;
      if(A > EPS_AREA) for(const b of bodies(x)){ if(area(b) < EPS_AREA) continue; const q = bounds(b), d = Math.min(q.x1 - q.x0, q.y1 - q.y0)/U; dev = Math.max(dev, d); bad.push({ral:c, at:center(b), area:a2(area(b)), poly:pack(b)}); }
      if(want[c] && want[c].length && (!seen[c] || area(seen[c]) < EPS_AREA) && area(want[c]) > EPS_AREA) bad.push({ral:c, lost:true, at:center(want[c]), area:a2(area(want[c]))});
    }
    /* חומר מחוץ למתאר, או חור הרכבה מכוסה */
    plates.forEach((m, i)=>{ const o = diff(m, tp.D); if(area(o) > EPS_AREA) bad.push({ral:order[i], outside:true, at:center(o), area:a2(area(o))}); });
    return {ok:!bad.length, areaMm2:+a2(tot).toFixed(3), devMm:+dev.toFixed(3), perColor:res, bad};
  }

  /* ---------- מדד לשכבה: תלוי בקבוצת הצבעים בלבד, לא בסדר ---------- */
  function measure(m, prof){
    const bs = bodies(off(m, -5)); let parts = bs.length;   /* מגע בנקודה אינו גשר: כיווץ של 5 מיקרון מפריד אותו */
    let len = 0, n = 0; for(const r of m){ n++; for(let i=0;i<r.length;i++){ const a = r[i], b = r[(i + 1)%r.length]; len += Math.hypot(a.x - b.x, a.y - b.y); } }
    let unanch = 0; const pads = [];
    const an = prof.anchor || {mode:'undefined'};
    if(an.mode === 'points') for(const b of bs){ const got = an.points.filter(p=>area(diff([circle(p[0], p[1], p[2] || an.padMm)], off(b, 6))) < EPS_AREA); if(got.length < (an.minPerPart || 1)) unanch++; got.forEach(p=>pads.push([p[0], p[1]])); }
    if(an.mode === 'per-part') for(const b of bs){ const e = bodies(off(b, -mm(an.padMm/2)))[0]; if(!e){ unanch++; continue; } pads.push(inside(e)); }
    const nk = narrow(m, prof.minBridgeMm);
    /* clipper מחזיר שני גופים גם כשהם נוגעים בנקודה; הרחבה של 5 מיקרון מגלה שהם נוגעים */
    return {parts, touch:parts > 1 && bodies(off(m, 5)).length < parts, unanch, pads, narrow:nk, loops:n, cutMm:len/U, areaMm2:a2(area(m))};
  }
  /* נקודה שבוודאות בתוך הגוף: אמצע הקטע הארוך ביותר על קו אופקי דרך האמצע */
  function inside(b){ const q = bounds(b); let best = null;
    for(const f of [0.5, 0.37, 0.63, 0.22, 0.78]){ const y = q.y0 + (q.y1 - q.y0)*f + 0.37, xs = []; for(const r of b) for(let i=0;i<r.length;i++){ const a = r[i], c = r[(i + 1)%r.length]; if((a.y > y) !== (c.y > y)) xs.push(a.x + (y - a.y)*(c.x - a.x)/(c.y - a.y)); }
      xs.sort((a, c)=>a - c); for(let i=0;i+1<xs.length;i+=2) if(!best || xs[i+1] - xs[i] > best.w) best = {w:xs[i+1] - xs[i], x:(xs[i] + xs[i+1])/2, y}; if(best && best.w > (q.x1 - q.x0)*0.5) break; }
    return best ? [+(best.x/U).toFixed(2), +(best.y/U).toFixed(2)] : center(b); }
  /* מה פוסל סדר: חלקים מנותקים (כשהפרופיל דורש גוף אחד), מגע בנקודה בלבד, וחלק בלי עיגון.
     22/12/2026 (רומן: "כן, תאפשר חלקים נפרדים"): חלקים נפרדים מותרים, אבל בין שני סדרים עדיף זה שיש בו פחות מהם — פחות יחידות למקם ולחבר */
  const costOf = (k, prof) => [(prof.allowDetached ? 0 : Math.max(0, k.parts - 1)) + k.unanch + (k.touch ? 1 : 0), Math.max(0, k.parts - 1), k.narrow.length, k.loops, k.cutMm, k.areaMm2];
  const addC = (a, b) => a.map((v, i)=>v + b[i]);
  const cmpC = (a, b) => { for(let i=0;i<a.length;i++) if(Math.abs(a[i] - b[i]) > 1e-6*Math.max(1, Math.abs(a[i]))) return a[i] - b[i]; return 0; };
  const CRIT = ['חיבור ועיגון', 'מספר החלקים הנפרדים', 'צווארים צרים', 'מספר התחלות חיתוך', 'אורך החיתוך', 'שטח הפלטות'];

  /* ---------- בחירת הסדר ----------
     M[i] הוא איחוד הצבעים שבשכבה ומלפנים לה — כלומר תלוי ב*קבוצה* ולא בסדר הפנימי. לכן במקום n! סדרים מספיקות 2^n−1 קבוצות,
     והתוצאה היא האופטימום המלא (תכנות דינמי). מעל התקציב (זמן או רוחב) ממשיכים רק עם הקבוצות הטובות — ואז partial=true, ולא "אופטימום".
     שובר שוויון: הסדר הלקסיקוגרפי של rals. tick() מחזיר true ⇒ ביטול */
  function search(tp, V, rals, prof, o){
    o = o || {}; const n = rals.length, L = [...rals].sort(), t0 = Date.now(), lim = o.ms || 6000, beam = o.beam || 48;
    if(!n) return {order:[], exact:true, partial:false, evaluated:0, orders:1, feasible:1, cost:[0, 0, 0, 0, 0, 0], cache:new Map()};
    if(n > 30) throw Object.assign(new Error('colors'), {code:'colors'});
    const cache = new Map(); let level = new Map([[0, {cost:[0, 0, 0, 0, 0, 0], ord:[], M:[], ways:1}]]), partial = false, ev = 0;
    for(let k=1;k<=n;k++){
      const next = new Map();
      for(const [S, st] of level) for(let c=0;c<n;c++){ if(S & (1<<c)) continue; const Q = S | (1<<c); let q = cache.get(Q);
        if(!q){ if(o.tick && o.tick(ev, Math.min(1, ev/(2**Math.min(n, 12) - 1)))) throw Object.assign(new Error('cancelled'), {code:'cancelled'}); const M = union(st.M, V[L[c]]); q = {M, k:measure(M, prof)}; cache.set(Q, q); ev++; }
        const lc = costOf(q.k, prof), cost = addC(st.cost, lc), ord = [L[c], ...st.ord], w = lc[0] === 0 ? st.ways : 0, e = next.get(Q);
        if(!e) next.set(Q, {cost, ord, M:q.M, ways:w}); else { e.ways += w; const d = cmpC(cost, e.cost); if(d < 0 || (d === 0 && ord.join() < e.ord.join())){ e.cost = cost; e.ord = ord; } } }
      if(next.size > beam && k < n && (Date.now() - t0 > lim*k/n || next.size > (o.maxLevel || 1000))){ partial = true; level = new Map([...next].sort((a, b)=>cmpC(a[1].cost, b[1].cost) || a[0] - b[0]).slice(0, beam)); } else level = next;
    }
    const r = level.get(2**n - 1); let f = 1; for(let i=2;i<=n;i++) f *= i;
    return {order:r.ord, cost:r.cost, exact:!partial, partial, evaluated:ev, orders:f, feasible:r.ways, ms:Date.now() - t0, cache, L};
  }

  /* ---------- אבחון ----------
     sev: block — אי אפשר לאשר; warn — לבדיקה; info. כל ממצא עם מקום (at, מ״מ בצירי התבנית) */
  function diagnose(tp, tg, plates, order, prof, ks){
    const D = [], add = (code, sev, layer, at, x) => D.push(Object.assign({code, sev, layer, at:at ? at.map(v=>+v.toFixed(1)) : null}, x || {}));
    if(!order.length) add('empty', 'block', 0, null);
    for(const o of tg.outside) add('outside', 'block', order.indexOf(o.ral) + 1, o.at, {area:+o.area.toFixed(1), region:o.id});
    const an = prof.anchor || {mode:'undefined'}, KM = mm(prof.holeMarginMm || 0);
    plates.forEach((m, i)=>{ const k = ks[i], n = i + 1;
      if(k.parts > 1 && (k.touch || !prof.allowDetached)){ const b = bodies(off(m, -5)); add(k.touch ? 'point-contact' : 'detached', 'block', n, center(b[b.length - 1]), {parts:k.parts}); }
      else if(k.parts > 1) add('parts', 'info', n, null, {parts:k.parts});
      if(an.mode === 'undefined') add('anchor-undefined', 'block', n, null); else if(k.unanch) add('unanchored', 'block', n, null, {parts:k.unanch});
      const seen = new Set(); for(const q of k.narrow){ if(seen.size >= 12) break; const key = q.at.map(v=>Math.round(v/3)).join(); if(seen.has(key)) continue; seen.add(key); add(q.kind, 'block', n, q.at, {min:prof.minBridgeMm}); }
      if(prof.minSlotMm) narrow(diff(tp.D, m), prof.minSlotMm).slice(0, 8).forEach(q=>add('slot', 'warn', n, q.at, {min:prof.minSlotMm}));
      tp.holes.forEach((h, j)=>{ const c = tp.T.holes[j], ring = diff([circle(c[0], c[1], c[2] + 2*(KM - 4)/U, 96)], [h]), cov = area(inter(ring, m)), full = area(ring);
        if(cov > 0.98*full) add('hole-in-art', 'warn', n, [c[0], c[1]], {hole:j + 1}); else if(cov > 2000) add('hole-edge', 'block', n, [c[0], c[1]], {hole:j + 1, min:prof.holeMarginMm}); }); });
    const st = stack(prof, order); if(prof.maxStackMm && st.total > prof.maxStackMm + 1e-9) add('stack', 'block', order.length, null, {mm:st.total, max:prof.maxStackMm});
    if(prof.maxPlates && order.length > prof.maxPlates) add('plates', 'block', order.length, null, {n:order.length, max:prof.maxPlates});
    if(!prof.approved) add('profile', 'block', 0, null, {name:prof.id});
    return D;
  }
  /* עובי מצטבר: z0 של כל פלטה מעל גב הבסיס, בציר לכיוון הצופה */
  function stack(prof, order){ const b = prof.baseThickMm, z = [0]; let s = b; const t = [b]; for(const c of order){ const h = (prof.thickByRal && prof.thickByRal[c]) || prof.thickMm; z.push(s); t.push(h); s += h; } return {z, t, total:+s.toFixed(3)}; }

  /* ---------- הצעות לגשר גלוי ----------
     בתוך D כל המסדרונות הנסתרים כבר בפנים (M מקסימלי), ולכן גשר בין חלקים מנותקים תמיד עובר בשטח שנראה — שינוי בלוגו, רק באישור */
  function bridges(tp, tg, plates, order, prof, layer){
    const m = plates[layer - 1], bs = bodies(m), out = []; if(bs.length < 2) return out;
    const w = mm(prof.bridgeMm || prof.minBridgeMm*1.5)/2, main = [bs[0]]; let rest = bs.slice(1, 40);
    while(rest.length){ let b = null; rest.forEach((q, i)=>main.forEach(z=>{ const n = nearest(z, q, 220); if(n && (!b || n.d < b.n.d)) b = {n, i}; })); if(!b) break;
      const {p, q} = b.n, d = Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)), ux = (q.x - p.x)/d, uy = (q.y - p.y)/d, ex = 2*w, R = (a, s, t) => ({x:Math.round(a.x + ux*s - uy*t), y:Math.round(a.y + uy*s + ux*t)});
      const poly = union([[R(p, -ex, -w), R(q, ex, -w), R(q, ex, w), R(p, -ex, w)]]), chg = diff(inter(poly, tp.D), m);
      out.push({t:'bridge', ral:order[layer - 1], poly:pack(poly), at:[(p.x + q.x)/2/U, (p.y + q.y)/2/U], areaMm2:+a2(area(chg)).toFixed(1), lenMm:+(d/U).toFixed(1)}); main.push(rest[b.i]); rest.splice(b.i, 1); }
    return out;
  }

  /* ---------- הכול יחד ----------
     o: {template, profile, regions:[{id, ral, paths(ints)}], order|null, edits, ms, tick} */
  function plan(o){
    const tp = template(o.template), prof = o.profile, t0 = Date.now(), tg = target(tp, o.regions, o.edits); let order, sr = null;
    if(o.order){ order = o.order.filter(c=>tg.V[c]); for(const c of tg.rals) if(!order.includes(c)) order.push(c); }   /* צבע חדש בסדר ידני — לחזית */
    else { sr = search(tp, tg.V, tg.rals, prof, {ms:o.ms, beam:o.beam, maxLevel:o.maxLevel, tick:o.tick}); order = sr.order; }
    const plates = solve(tp, tg.V, order), ks = plates.map(m=>measure(m, prof)), chk = verify(tp, tg.V, plates, order), diag = diagnose(tp, tg, plates, order, prof, ks), st = stack(prof, order);
    if(!chk.ok) diag.unshift({code:'mismatch', sev:'block', layer:0, at:chk.bad[0].at, area:chk.areaMm2});
    let why = null; if(sr && sr.orders > 1) why = decide(tg.V, sr, prof);
    return {eng:VER, order, plates:plates.map(pack), base:pack(tp.D), seen:Object.fromEntries(order.map(c=>[c, pack(tg.V[c])])), ks:ks.map(k=>({parts:k.parts, pads:k.pads, narrow:k.narrow.length, loops:k.loops, cutMm:+k.cutMm.toFixed(1), areaMm2:+k.areaMm2.toFixed(1)})),
      check:{ok:chk.ok, areaMm2:chk.areaMm2, devMm:chk.devMm, perColor:chk.perColor, bad:chk.bad.slice(0, 40)}, diag, stack:st,
      search:sr ? {exact:sr.exact, partial:sr.partial, evaluated:sr.evaluated, orders:sr.orders, feasible:sr.feasible, why, solved:sr.cost[0] === 0} : null, ms:Date.now() - t0};
  }
  /* מה הכריע: המדד הראשון שבו הסדר הנבחר טוב מהסדר ההפוך */
  function decide(V, sr, prof){ const rev = [...sr.order].reverse(); let S = 0, c = [0, 0, 0, 0, 0, 0]; for(let i=rev.length-1;i>=0;i--){ S |= 1<<sr.L.indexOf(rev[i]); const q = sr.cache.get(S); if(!q) return null; c = addC(c, costOf(q.k, prof)); }
    for(let i=0;i<c.length;i++) if(Math.abs(c[i] - sr.cost[i]) > 1e-6*Math.max(1, c[i])) return CRIT[i]; return null; }

  /* ---------- מאמנות לתבנית ----------
     art: {w, h, k, regions:[{id, src, paths}]} — מרחב שלם, y למעלה. t: {x, y} מרכז במ״מ, w — רוחב במ״מ (היחס נעול) */
  function place(art, t){ const k = t.w*U/art.w, ox = t.x*U - art.w*k/2, oy = t.y*U - art.h*k/2;
    return art.regions.map(g=>({id:g.id, ral:g.ral, paths:unpack(g.paths).map(r=>r.map(p=>({x:Math.round(p.x*k + ox), y:Math.round(p.y*k + oy)})))})); }
  /* shapes: מלמטה למעלה (סדר הציור), [{fill:'#rrggbb', rings:[[x,y,x,y…]], rule:'nonzero'|'evenodd'}] ביחידות המקור, y למטה.
     box: [x, y, w, h] של המקור או null (תיבת התוכן). אזורים: לכל צבע, כל גוף מחובר בנפרד — אפשר לשייך כל אחד ל-RAL אחר */
  function artFromShapes(shapes, o){
    o = o || {}; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for(const s of shapes) for(const r of s.rings) for(let i=0;i+1<r.length;i+=2){ const x = r[i], y = r[i+1]; if(!isFinite(x) || !isFinite(y)) throw Object.assign(new Error('coords'), {code:'coords'}); if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
    if(o.box){ [x0, y0] = o.box; x1 = x0 + o.box[2]; y1 = y0 + o.box[3]; }
    if(!(x1 > x0) || !(y1 > y0)) throw Object.assign(new Error('empty'), {code:'empty'});
    const K = 1e6/Math.max(x1 - x0, y1 - y0), W = Math.round((x1 - x0)*K), H = Math.round((y1 - y0)*K), page = [[{x:0, y:0}, {x:W, y:0}, {x:W, y:H}, {x:0, y:H}]];
    const conv = r => { const q = []; for(let i=0;i+1<r.length;i+=2) q.push({x:Math.round((r[i] - x0)*K), y:Math.round((y1 - r[i+1])*K)}); return q; };
    const by = new Map(), ord = []; let cov = [];
    for(let i=shapes.length-1;i>=0;i--){ const s = shapes[i]; if(o.tick && o.tick(shapes.length - i, 1 - i/shapes.length)) throw Object.assign(new Error('cancelled'), {code:'cancelled'});
      const p = inter(union(s.rings.map(conv).filter(r=>r.length > 2), null, s.rule === 'evenodd' ? EO : NZ), page), v = diff(p, cov); cov = cov.length ? union(cov, p) : p; if(!v.length || s.fill === 'none') continue;
      if(!by.has(s.fill)){ by.set(s.fill, []); ord.unshift(s.fill); } by.get(s.fill).push(...v); }
    const regions = [], min = (o.minArea || 2e-7)*W*H; let dropped = 0;
    for(const f of ord){ const bs = bodies(union(by.get(f))); for(const b of bs){ if(area(b) < min){ dropped++; continue; } regions.push({id:'r' + (regions.length + 1), src:f, paths:pack(b), a:area(b)}); } }
    if(!regions.length) throw Object.assign(new Error('empty'), {code:'empty'});
    if(regions.length > (o.maxRegions || 1500)) throw Object.assign(new Error('complex'), {code:'complex'});
    return {w:W, h:H, regions, dropped};
  }

  /* ========== פלטה בודדת: חזית שחורה חתוכה (22/12/2026, רומן: "תעשה את זה על פלטה בודדת" + הדוגמאות ב-Fusion) ==========
     כך בנויות ELEVEN, PROSOCCER ו-LOCKER ROOM: גב שחור מלא · פלטת צבע שלמה לכל צבע · חזית שחורה, והלוגו הוא חורים בחזית.
     כל הפלטות באותו מתאר ומחוברות יחד בשמונת הברגים, ולכן אותיות אינן נופלות; נופל רק מה שמוקף בחיתוך (החלל של O) — שם צריך גשר.
     order: הצבעים מאחור קדימה.  K[i] = כל הצבעים שמאחורי הפלטה.  M[i] = D פחות K[i].  החזית: D פחות כל הצבעים */
  function templateS(T, prof){ const q = a => union([a.map(([x, y])=>({x:mm(x), y:mm(y)}))]), back = q(T.outline), face = q(T.face), holes = T.holes.map(h=>circle(h[0], h[1], h[2])), mark = union((T.mark || []).map(r=>q(r)[0]));
    const b = bounds(mark), g = mm(8), box = b ? [[{x:b.x0 - g, y:b.y0 - g}, {x:b.x1 + g, y:b.y0 - g}, {x:b.x1 + g, y:b.y1 + g}, {x:b.x0 - g, y:b.y1 + g}]] : [];
    return {T, back:diff(back, holes), outline:face, holes, mark, D:diff(face, holes), A:diff(off(face, -mm(T.margin || 0)), box)}; }
  const holeIn = (tp, b) => tp.T.holes.some(h=>area(diff([circle(h[0], h[1], h[2] + 2)], [...b, circle(h[0], h[1], h[2] + .1)])) < 2*EPS_AREA);
  /* חלק צף בפלטת צבע שאיש לא רואה (מאחורי החלל השחור של O) — לא נחתך כלל, ולכן גם לא צריך גשר */
  const solveS = (tp, V, order, H) => { const M = []; let K = H || []; for(const c of order){ let m = diff(tp.D, K); for(const b of bodies(off(m, -5))) if(!holeIn(tp, b) && area(inter(b, V[c])) < EPS_AREA) m = diff(m, off(b, 10)); M.push(m); K = union(K, V[c]); } M.push(diff(tp.D, K)); return M; };
  /* מה העין רואה, מלוחות הפלטות בלבד: החזית קודם, ומה שחתוך בה — מהפלטה הבאה */
  function verifyS(tp, V, plates, order, H = []){ const lab = [...order, 'base'], seen = {}, per = {}, bad = []; let front = [], tot = 0, dev = 0, all = [];
    for(let i=plates.length-1;i>=0;i--){ const v = diff(plates[i], front); seen[lab[i]] = seen[lab[i]] ? union(seen[lab[i]], v) : v; front = union(front, plates[i]); }
    for(const c of order) all = union(all, V[c]); const want = Object.assign({}, V, {base:diff(tp.D, union(all, H))}), hole = xor(diff(tp.D, front), H);
    for(const c of lab){ const x = xor(want[c], seen[c] || []); per[c] = a2(area(x)); tot += area(x); for(const b of bodies(x)) if(area(b) > EPS_AREA){ const q = bounds(b); dev = Math.max(dev, Math.min(q.x1 - q.x0, q.y1 - q.y0)/U); bad.push({ral:c, at:center(b), area:a2(area(b)), poly:pack(b)}); } }
    if(area(hole) > EPS_AREA) bad.push({ral:'base', open:true, at:center(hole), area:a2(area(hole))});
    plates.forEach((m, i)=>{ const o = diff(m, tp.D); if(area(o) > EPS_AREA) bad.push({ral:lab[i], outside:true, at:center(o), area:a2(area(o))}); });
    return {ok:!bad.length, areaMm2:+a2(tot).toFixed(3), devMm:+dev.toFixed(3), perColor:per, bad}; }
  /* חלק שאין בו אף בורג — "צף". סימון IRON הקבוע אינו נבדק לרוחב: הוא נלקח כמו שהוא מהפלטות הקיימות */
  function measureS(tp, m, prof){ const bs = bodies(off(m, -5)), fl = bs.filter(b=>!holeIn(tp, b)); let len = 0;
    for(const r of m) for(let i=0;i<r.length;i++){ const a = r[i], b = r[(i + 1)%r.length]; len += Math.hypot(a.x - b.x, a.y - b.y); }
    return {parts:bs.length, float:fl, narrow:narrow(union(m, tp.mark), prof.minBridgeMm).filter(q=>!fl.some(b=>{ const z = bounds(b); return q.at[0]*U >= z.x0 && q.at[0]*U <= z.x1 && q.at[1]*U >= z.y0 && q.at[1]*U <= z.y1 && q.kind === 'thin-part'; })), loops:m.length, cutMm:len/U, areaMm2:a2(area(m)), pads:tp.T.holes.map(h=>[h[0], h[1]])}; }
  /* הפלטה ה-i תלויה רק בקבוצת הצבעים שמאחוריה — אותו תכנות דינמי, על קבוצות */
  function searchS(tp, V, rals, prof, o, H = []){ const n = rals.length, L = [...rals].sort(), t0 = Date.now(), lim = o.ms || 6000; if(n > 30) throw Object.assign(new Error('colors'), {code:'colors'}); let f = 1, ev = 0, partial = false; for(let i=2;i<=n;i++) f *= i;
    const cache = new Map(); let level = new Map([[0, {cost:[0, 0, 0, 0, 0, 0], ord:[], K:H}]]);
    for(let k=1;k<=n;k++){ const next = new Map(); for(const [S, st] of level){ if(!cache.has(S)){ if(o.tick && o.tick(ev, ev/(2**Math.min(n, 12)))) throw Object.assign(new Error('cancelled'), {code:'cancelled'}); const q = measureS(tp, diff(tp.D, st.K), prof); cache.set(S, [q.float.length, q.parts - 1, q.narrow.length, q.loops, q.cutMm, q.areaMm2]); ev++; }
        const cost = addC(st.cost, cache.get(S)); for(let c=0;c<n;c++){ if(S & (1<<c)) continue; const Q = S | (1<<c), ord = [...st.ord, L[c]], e = next.get(Q), d = e ? cmpC(cost, e.cost) : -1; if(d < 0 || (d === 0 && ord.join() < e.ord.join())) next.set(Q, {cost, ord, K:e ? e.K : union(st.K, V[L[c]])}); } }
      if(next.size > 48 && k < n && (Date.now() - t0 > lim*k/n || next.size > 1000)){ partial = true; level = new Map([...next].sort((a, b)=>cmpC(a[1].cost, b[1].cost) || a[0] - b[0]).slice(0, 48)); } else level = next; }
    const r = level.get(2**n - 1); return {order:r.ord, cost:r.cost, exact:!partial, partial, evaluated:ev, orders:f}; }
  /* גשרים לחלקים הצפים: פס דרך מרכז החלק, מצד אחד — משמאל (רומן, 27/12/2026). הצעה בלבד — הלוגו משתנה רק בלחיצה */
  function bridgesS(tp, V0, order, prof, H = []){ const V = Object.assign({}, V0), out = [], lab = [...order, 'base'], X = mm(tp.T.w + 10), Y = mm(tp.T.h + 10);
    for(let round=0;round<5;round++){ let any = false; const M = solveS(tp, V, order, H);
      for(let i=M.length-1;i>=0;i--){ const fl = measureS(tp, M[i], {minBridgeMm:0}).float; if(!fl.length) continue;   /* מהחזית לאחור: גשר בחזית מחבר גם את מה שמאחוריו */
        const K = diff(tp.D, M[i]);
        for(const b of fl.slice(0, 60)){ const q = bounds(b), cx = Math.round((q.x0 + q.x1)/2), cy = Math.round((q.y0 + q.y1)/2), near = off(b, 20); let best = null;
          /* רוחב הגשר: 4 מ״מ כמו בפלטות הקיימות, ובחלל קטן שליש ממנו, אבל לא פחות מהמינימום לחיתוך */
          const w = Math.round(Math.max(mm(prof.minBridgeMm), Math.min(mm(prof.bridgeMm), Math.min(q.x1 - q.x0, q.y1 - q.y0)*.34))/2);
          /* תמיד מהצד: הפס אופקי (רומן, 22/12/2026: "את החיתוכי לייזר תמיד תעשה מהצד זה הכלל"), ורק משמאל לחלל (רומן, 27/12/2026: "חיתוך רק מצד אחד — צד שמאל של ה-A").
             אין דרך משמאל ⇒ מימין; אין דרך מהצד ⇒ מלמעלה, החלק הקרוב בלבד */
          const mid = p => { const z = bounds(p); return [(z.x0 + z.x1)/2, (z.y0 + z.y1)/2]; }, one = (P, side) => { if(side){ const L = P.filter(p=>mid(p)[0] < cx).sort((a, b)=>mid(b)[0] - mid(a)[0]); if(L.length) return [L[0]]; } return [P.slice().sort((a, b)=>Math.hypot(mid(a)[0] - cx, mid(a)[1] - cy) - Math.hypot(mid(b)[0] - cx, mid(b)[1] - cy))[0]]; };
          for(const [side, band] of [[true, [[{x:-X, y:cy - w}, {x:X, y:cy - w}, {x:X, y:cy + w}, {x:-X, y:cy + w}]]], [false, [[{x:cx - w, y:-Y}, {x:cx + w, y:-Y}, {x:cx + w, y:Y}, {x:cx - w, y:Y}]]]]){ let P = best ? [] : bodies(inter(band, K)).filter(p=>area(inter(p, near)) > 0); if(!P.length) continue; P = one(P, side); best = {A:P.reduce((s, p)=>s + area(p), 0), P}; }
          if(!best) continue; const poly = union(best.P.flatMap(p=>off(p, 10))); out.push({t:'bridge', ral:lab[i], layer:i + 1, poly:pack(poly), at:center(b), n:best.P.length, areaMm2:+a2(best.A).toFixed(1)}); any = true;
          for(const c of order) V[c] = diff(V[c], poly); H = diff(H, poly); if(lab[i] !== 'base') V[lab[i]] = union(V[lab[i]], inter(poly, tp.D)); } if(any) break; }
      if(!any) break; }
    return out; }
  /* קצה מחודד (סהר, קצה של אות) מצטמצם לאפס בכל לוגו, והוא נחתך ונראה כמו שצויר. קצה = מחובר לגוף בצד אחד בלבד; פס דק ממש, צוואר וגשר בין שני צדדים עדיין מסומנים (22/12/2026, הלוגו של DM: שש אזהרות על קצות הסהר והרץ) */
  const tip = (q, w) => q.kind==='thin' && q.ends===1 && off(q.poly, -w*U*.3).length > 0;
  /* כל חלק פנימי שמוקף בחיתוך (O, D, ם) נופל, ולכן הגשר נוסף תמיד ולבד (רומן, 22/12/2026: "אתה צריך להוסיף קו חיתוך כי זה ברזל וזה נכון לכל לולאה או עיגול") */
  function planS(o){ let r = planS0(o), E = [], sr = r.search; for(let i=0;i<4 && o.profile.autoBridge && r.fix.length;i++){ E = E.concat(r.fix.map(({t, ral, poly})=>({t, ral, poly}))); r = planS0(Object.assign({}, o, {order:r.order, edits:(o.edits || []).concat(E)})); } r.search = sr; r.bridges = E.length; return r; }
  function planS0(o){ const prof = o.profile, t0 = Date.now(), tp = templateS(o.template, prof), tg = target(tp, o.regions, o.edits), H = tg.H, D = [], add = (code, sev, layer, at, x) => D.push(Object.assign({code, sev, layer, at:at ? at.map(v=>+v.toFixed(1)) : null}, x || {})); let order, sr = null;
    const mk = tg.rals.length && tp.mark.length ? (o.markPref || []).find(c=>tg.V[c]) || tg.rals[0] : null; if(mk) tg.V[mk] = union(tg.V[mk], tp.mark);
    if(o.order){ order = o.order.filter(c=>tg.V[c]); for(const c of tg.rals) if(!order.includes(c)) order.push(c); } else { sr = searchS(tp, tg.V, tg.rals, prof, o, H); order = sr.order; }
    const plates = order.length ? solveS(tp, tg.V, order, H) : [diff(tp.D, H)], chk = verifyS(tp, tg.V, plates, order, H), ks = plates.map(m=>measureS(tp, m, prof)), N = order.length + 2, st = {z:[0], t:[prof.baseThickMm], total:0};
    for(let i=1;i<N;i++){ st.z.push(+(st.z[i-1] + st.t[i-1]).toFixed(3)); st.t.push(prof.thickMm); } st.total = +(st.z[N-1] + st.t[N-1]).toFixed(3);
    if(!chk.ok) add('mismatch', 'block', 0, chk.bad[0].at, {area:chk.areaMm2}); if(!order.length) add('empty', 'block', 0, null); for(const q of tg.outside) add('outside', 'block', 0, q.at, {area:+q.area.toFixed(1), region:q.id});
    let all = []; for(const c of order) all = union(all, tg.V[c]); all = union(all, H); const art = diff(all, off(tp.mark, 20));
    ks.forEach((k, i)=>{ k.float.slice(0, 40).forEach(b=>add('island', prof.allowDetached ? 'warn' : 'block', i + 1, center(b))); const seen = new Set(); for(const q of k.narrow){ if(tip(q, prof.minBridgeMm)) continue; const key = q.at.map(v=>Math.round(v/3)).join(); if(seen.has(key) || seen.size > 11) continue; seen.add(key); add(q.kind, 'block', i + 1, q.at, {min:prof.minBridgeMm, w:widthAt(union(plates[i], tp.mark), q, prof.minBridgeMm)}); } });
    if(prof.minSlotMm) narrow(art, prof.minSlotMm).filter(q=>!tip(q, prof.minSlotMm)).slice(0, 40).forEach(q=>add('slot', 'block', 0, q.at, {min:prof.minSlotMm, w:widthAt(art, q, prof.minSlotMm)}));
    tp.T.holes.forEach((h, j)=>{ if(area(inter(all, [circle(h[0], h[1], h[2] + 2*(prof.holeMarginMm - .004), 96)])) > 2000) add('hole-edge', 'block', 0, [h[0], h[1]], {hole:j + 1, min:prof.holeMarginMm}); });
    if(!prof.approved) add('profile', 'block', 0, null, {name:prof.id});
    return {eng:VER, mode:'stencil', order, layers:[...order, 'base'], mark:mk, plates:plates.map(pack), base:pack(tp.back), seen:Object.assign(Object.fromEntries(order.map(c=>[c, pack(tg.V[c])])), H.length ? {back:pack(H)} : {}), ks:ks.map(k=>({parts:k.parts, float:k.float.length, pads:k.pads, narrow:k.narrow.length, loops:k.loops, cutMm:+k.cutMm.toFixed(1), areaMm2:+k.areaMm2.toFixed(1)})),
      check:{ok:chk.ok, areaMm2:chk.areaMm2, devMm:chk.devMm, perColor:chk.perColor, bad:chk.bad.slice(0, 40)}, diag:D, stack:st, search:sr ? {exact:sr.exact, partial:sr.partial, evaluated:sr.evaluated, orders:sr.orders, why:null} : null, fix:ks.some(k=>k.float.length) ? bridgesS(tp, tg.V, order, prof, H) : [], ms:Date.now() - t0}; }
  return {VER, U, mm, a2, union, diff, inter, xor, off, area, bounds, bodies, narrow, nearest, circle, pack, unpack, template, target, solve, composite, verify, measure, search, diagnose, stack, bridges, plan, planS, templateS, place, artFromShapes, inside, widthAt};
}
if(typeof module !== 'undefined') module.exports = {LGE_make};
globalThis.LGE_make = LGE_make;   /* ה-Worker הוא מודול: בלי זה הפונקציה אינה נראית לו */
