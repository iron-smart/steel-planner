/* ===== מיתוג אישי — STEP לייצור (24/12/2026, רומן: "אני צריך להוריד קובץ step מוכן לשליחה לייצור") =====
   הרכבה אחת, AP214, מ״מ 1:1: כל פלטה היא חלק בפני עצמו (שם, צבע RAL, עובי) ויושבת במקומה בערימה. הגב ב-z=0, החזית לכיוון z חיובי, הראשית בפינה השמאלית־תחתונה של הגב.
   הקווים שהמנוע מחזיר הם שברי קו קצרים. כאן הם הופכים לקווים ולקשתות אמיתיים, והחורים לגלילים — אחרת המכונה חותכת מצולע.
   tol: כמה מותר לקו לזוז מהנקודות (מ״מ). מתאר, חורים ולוגו IRON — 0.01; לוגו מתמונה — עד חצי פיקסל שלה, כי זה הדיוק של המקור */
function LGP_make(){
  const TAU = Math.PI*2, FINE = [.01, .07], hyp = Math.hypot;
  const areaOf = P => { let a = 0; for(let i=0;i<P.length;i++){ const p = P[i], q = P[(i + 1)%P.length]; a += p[0]*q[1] - q[0]*p[1]; } return a/2; };
  const turn = (a, b, c) => { const d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.atan2(Math.sin(d), Math.cos(d)); };

  /* ---------- התאמת קשת / קו לרצף נקודות. הקצוות תמיד נקודות מהמקור ---------- */
  function lineOk(P, i, j, tv){ const n = P.length, a = P[i%n], b = P[j%n], dx = b[0] - a[0], dy = b[1] - a[1], L = hyp(dx, dy); if(L < 1e-6) return false; let last = 0;
    for(let k=i+1;k<j;k++){ const p = P[k%n], t = ((p[0] - a[0])*dx + (p[1] - a[1])*dy)/L; if(t < last - tv || t > L + tv || Math.abs((p[0] - a[0])*dy - (p[1] - a[1])*dx)/L > tv) return false; last = Math.max(last, t); } return true; }
  function arcFit(P, i, j, tv, tm){ const n = P.length, a = P[i%n], b = P[j%n], mx = (a[0] + b[0])/2, my = (a[1] + b[1])/2, dx = b[0] - a[0], dy = b[1] - a[1], L = hyp(dx, dy); if(L < .02) return null;
    const ux = dx/L, uy = dy/L, h2 = L*L/4; let s = 0, w = 0; for(let k=i+1;k<j;k++){ const p = P[k%n], x = p[0] - mx, y = p[1] - my, u = x*ux + y*uy, v = -x*uy + y*ux; s += v*(u*u + v*v - h2); w += v*v; } if(w < 1e-9) return null;
    const h = s/(2*w), cx = mx - uy*h, cy = my + ux*h, r = hyp(a[0] - cx, a[1] - cy); if(!(r < 4000) || r < .05) return null;
    let sw = 0, dir = 0, q = a; for(let k=i+1;k<=j;k++){ const p = P[k%n]; if(Math.abs(hyp(p[0] - cx, p[1] - cy) - r) > tv || Math.abs(hyp((p[0] + q[0])/2 - cx, (p[1] + q[1])/2 - cy) - r) > tm) return null;
      const d = Math.atan2((q[0] - cx)*(p[1] - cy) - (q[1] - cy)*(p[0] - cx), (q[0] - cx)*(p[0] - cx) + (q[1] - cy)*(p[1] - cy)); if(dir && d*dir < 0) return null; dir = dir || Math.sign(d); sw += d; q = p; }
    return Math.abs(sw) > Math.PI*1.02 || !sw ? null : {c:[cx, cy], r, ccw:sw > 0, sw}; }
  /* עיגול שלם: מרכז בריבועים פחותים */
  function fullCircle(P, tv, tm){ const n = P.length; if(n < 12) return null; let mx = 0, my = 0; for(const p of P){ mx += p[0]/n; my += p[1]/n; } let uu = 0, vv = 0, uv = 0, a = 0, b = 0; for(const p of P){ const u = p[0] - mx, v = p[1] - my, z = u*u + v*v; uu += u*u; vv += v*v; uv += u*v; a += u*z/2; b += v*z/2; }
    const D = uu*vv - uv*uv; if(!(D > 0)) return null; const cx = +(mx + (a*vv - b*uv)/D).toFixed(3), cy = +(my + (b*uu - a*uv)/D).toFixed(3); let r = 0; for(const p of P) r += hyp(p[0] - cx, p[1] - cy)/n; r = +r.toFixed(3);
    for(let i=0;i<n;i++){ const p = P[i], q = P[(i + 1)%n]; if(Math.abs(hyp(p[0] - cx, p[1] - cy) - r) > tv || Math.abs(hyp((p[0] + q[0])/2 - cx, (p[1] + q[1])/2 - cy) - r) > tm) return null; } return {c:[cx, cy], r, ccw:areaOf(P) > 0}; }
  /* שני קטעים סמוכים נפגשים בקודקוד V. האם הם נחתכים שוב, במקום אחר? כך קורה בקצה מחודד (סהר, קצה של רגל), ואז הפאה פסולה */
  const onArc = (e, p) => { const {c, sw} = e.arc, t0 = Math.atan2(e.a[1] - c[1], e.a[0] - c[0]); let d = (Math.atan2(p[1] - c[1], p[0] - c[0]) - t0)*Math.sign(sw); d = (d%TAU + TAU)%TAU; return d > 1e-9 && d < Math.abs(sw) - 1e-9; };
  const onLine = (e, p) => { const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], t = ((p[0] - e.a[0])*dx + (p[1] - e.a[1])*dy)/(dx*dx + dy*dy); return t > 1e-9 && t < 1 - 1e-9; };
  function again(e, f){ const V = e.b, mir = (o, d) => { const l = hyp(d[0], d[1]); if(l < 1e-9) return null; const x = V[0] - o[0], y = V[1] - o[1], t = (x*d[0] + y*d[1])/l/l; return [o[0] + 2*t*d[0] - x, o[1] + 2*t*d[1] - y]; }; let p = null; if(e.arc && f.arc) p = mir(e.arc.c, [f.arc.c[0] - e.arc.c[0], f.arc.c[1] - e.arc.c[1]]); else if(e.arc || f.arc){ const a = e.arc ? e : f, l = e.arc ? f : e; p = mir(a.arc.c, [-(l.b[1] - l.a[1]), l.b[0] - l.a[0]]); }
    return !!p && hyp(p[0] - V[0], p[1] - V[1]) > 1e-6 && (e.arc ? onArc(e, p) : onLine(e, p)) && (f.arc ? onArc(f, p) : onLine(f, p)); }
  /* שארית עיגול של המנוע: שתי נקודות במרחק מיקרונים, או קו שחוזר על עצמו. שתיהן היו נעשות פאה פסולה */
  function clean(R){ let P = R; for(let g=0;g<6;g++){ const n = P.length, o = []; for(let i=0;i<n;i++){ const p = P[i], q = o[o.length - 1]; if(q && hyp(p[0] - q[0], p[1] - q[1]) < .006) continue; o.push(p); } while(o.length > 3 && hyp(o[0][0] - o[o.length-1][0], o[0][1] - o[o.length-1][1]) < .006) o.pop(); const m = o.length; P = o.filter((p, i)=>m < 4 || Math.abs(turn(o[(i + m - 1)%m], p, o[(i + 1)%m])) < 3.12); if(P.length===n) break; } return P; }
  /* טבעת ⇒ [{a, b, arc|null}]. מתחילים בפינה החדה ביותר, ובכל צעד לוקחים את הקטע הארוך ביותר שמתאים; קשת אינה חוצה פינה */
  function fit(R, tol){ const [tv, tm] = tol; let P = R; if(P.length < 3) return null;
    const full = fullCircle(P, tv, tm); if(full){ const {c, r, ccw} = full, a = [c[0] + r, c[1]], b = [c[0] - r, c[1]], g = s => ({c, r, ccw, sw:s}); const s = ccw ? Math.PI : -Math.PI; return [{a, b, arc:g(s)}, {a:b, b:a, arc:g(s)}]; }
    const n = P.length, T = P.map((p, i)=>Math.abs(turn(P[(i + n - 1)%n], p, P[(i + 1)%n]))); const s0 = T.indexOf(Math.max(...T)); P = P.slice(s0).concat(P.slice(0, s0)); const K = T.slice(s0).concat(T.slice(0, s0)).map(t=>t > .8), stop = new Set();
    const run = () => { const out = []; for(let i=0;i<n;){ let best = i + 1, arc = null, miss = 0, corner = false; for(let j=i+2;j<=n && miss < 6 && !stop.has(j - 1);j++){ corner = corner || K[j - 1]; const l = lineOk(P, i, j, tv); if(l && j < i + n){ best = j; arc = null; miss = 0; continue; } const q = !corner && j - i > 2 ? arcFit(P, i, j, tv, tm) : null; if(q){ best = j; arc = q; miss = 0; } else miss++; }
      out.push({a:P[i], b:P[best%n], arc, i, j:best}); i = best; } return out; };
    /* קצה מחודד: הקטע הצמוד לו נשאר בדיוק כמו במקור, משני הצדדים */
    let out = run(); for(let g=0;g<12;g++){ const bad = out.filter((e, k)=>again(e, out[(k + 1)%out.length])); if(!bad.length) break; for(const e of bad) for(const v of [e.j - 1, e.j, e.j%n + 1]) if(v > 0 && v < n) stop.add(v); out = run(); if(g===11) return null; }
    return out.length === 1 || (out.length === 2 && !out[0].arc && !out[1].arc) ? P.map((p, i)=>({a:p, b:P[(i + 1)%n], arc:null})) : out; }
  /* חזרה לנקודות, לבדיקה */
  function flat(E, d){ const o = []; for(const e of E){ o.push(e.a); if(e.arc){ const {c, r, sw} = e.arc, k = Math.max(2, Math.ceil(Math.abs(sw)/(2*Math.acos(Math.max(.5, 1 - (d || .01)/r))))), t0 = Math.atan2(e.a[1] - c[1], e.a[0] - c[0]); for(let i=1;i<k;i++) o.push([c[0] + r*Math.cos(t0 + sw*i/k), c[1] + r*Math.sin(t0 + sw*i/k)]); } } return o; }
  /* האם קווים נחתכים או נוגעים (בתוך טבעת או בין טבעות). רשת של 4 מ״מ, כדי שלא להשוות כל זוג */
  function crosses(L){ const G = new Map(), S = []; L.forEach((P, r)=>P.forEach((p, i)=>S.push([p, P[(i + 1)%P.length], r, i, P.length]))); const o = (a, b, c) => (b[0] - a[0])*(c[1] - a[1]) - (b[1] - a[1])*(c[0] - a[0]);
    const on = (a, b, c) => Math.min(a[0], b[0]) <= c[0] && c[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= c[1] && c[1] <= Math.max(a[1], b[1]);
    for(let k=0;k<S.length;k++){ const [a, b, r, i, m] = S[k], x0 = Math.floor(Math.min(a[0], b[0])/4), x1 = Math.floor(Math.max(a[0], b[0])/4), y0 = Math.floor(Math.min(a[1], b[1])/4), y1 = Math.floor(Math.max(a[1], b[1])/4);
      for(let x=x0;x<=x1;x++) for(let y=y0;y<=y1;y++){ const key = x*1e4 + y; let g = G.get(key); if(!g) G.set(key, g = []); for(const z of g){ const [c, d, r2, i2] = S[z]; if(r===r2 && (Math.abs(i - i2)===1 || Math.abs(i - i2)===m - 1)) continue;
        const p = o(a, b, c), q = o(a, b, d), s = o(c, d, a), t = o(c, d, b); if(((p > 0) !== (q > 0) && (s > 0) !== (t > 0) && p && q && s && t) || !p && on(a, b, c) || !q && on(a, b, d) || !s && on(c, d, a) || !t && on(c, d, b)) return {at:a, rings:[r, r2]}; } g.push(k); } } return null; }

  /* טבעת ברוחב מיקרונים (שארית של איחוד צורות) אינה חור ואינה חלק */
  const sliver = P => { if(P.length < 3) return true; const a = Math.abs(areaOf(P)); let l = 0; P.forEach((p, i)=>{ const q = P[(i + 1)%P.length]; l += hyp(p[0] - q[0], p[1] - q[1]); }); return a < .02 || a/l < .01; };
  /* גוף [חוץ, חור, …] של טבעות [x,y,…] במיקרון ⇒ לולאות במ״מ. קו שזז ונגע בשכנו ⇒ רק הוא חוזר קרוב יותר למקור, ובסוף למצולע עצמו */
  function loops(body, tolOf){ const R = body.map(r=>{ const P = []; for(let i=0;i<r.length;i+=2) P.push([r[i]/1000, r[i+1]/1000]); return clean(P); }).filter(P=>!sliver(P)), K = [1, .5, .2, 0], lv = R.map(()=>0);
    const one = (P, k) => { if(!k) return P.map((p, i)=>({a:p, b:P[(i + 1)%P.length], arc:null})); const t = tolOf(P); return fit(P, [Math.max(.004, t[0]*k), Math.max(.01, t[1]*k)]); };
    const good = (E, P) => { if(!E) return false; const a = areaOf(flat(E, .002)), b = areaOf(P); let len = 0; P.forEach((p, i)=>{ const q = P[(i + 1)%P.length]; len += hyp(p[0] - q[0], p[1] - q[1]); }); return a*b > 0 && Math.abs(a - b) < len*tolOf(P)[0]*.7 + .01; };
    const L = R.map((P, i)=>{ let E; while(!good(E = one(P, K[lv[i]]), P) && lv[i] < K.length - 1) lv[i]++; return E; });
    for(let g=0;g<R.length*4 + 4;g++){ const x = crosses(L.map(e=>flat(e))); if(!x) return L; const up = [...new Set(x.rings)].filter(r=>lv[r] < K.length - 1); if(!up.length) break; for(const r of up){ do lv[r]++; while(!good(L[r] = one(R[r], K[lv[r]]), R[r]) && lv[r] < K.length - 1); } }
    throw Object.assign(new Error('touch'), {code:'touch'}); }

  /* ---------- הכתיבה ----------
     o: {name, desc, plates:[{name, desc, hex, z, t, bodies}], tolOf(P)}. bodies: טבעת חוץ נגד כיוון השעון, חורים עם כיוון השעון (כך מהמנוע) */
  function write(o){ const L = [], add = s => { L.push(s); return '#' + L.length; }, num = v => { let s = (Math.abs(v) < 5e-10 ? 0 : v).toFixed(9).replace(/0+$/, ''); return s; }, str = s => "'" + String(s).replace(/[^\x20-\x7e]/g, '?').replace(/\\/g, '/').replace(/'/g, "''") + "'";
    const pt = (x, y, z) => add(`CARTESIAN_POINT('',(${num(x)},${num(y)},${num(z)}))`), dirs = new Map(), dir = (x, y, z) => { const k = [x, y, z].map(v=>{ let s = (Math.abs(v) < 5e-10 ? 0 : v).toFixed(9).replace(/0+$/, ''); return s; }).join(); if(!dirs.has(k)) dirs.set(k, add(`DIRECTION('',(${k}))`)); return dirs.get(k); }, ax = (p, z, x) => add(`AXIS2_PLACEMENT_3D('',${p},${z},${x})`);
    const app = add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')"); add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`); const pc = add(`PRODUCT_CONTEXT('',${app},'mechanical')`), dc = add(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`);
    const mm = add('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'), rad = add('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'), sr = add('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())'), un = add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),${mm},'distance_accuracy_value','')`);
    const ctx = add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${un}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${mm},${rad},${sr}))REPRESENTATION_CONTEXT('',''))`), Z = dir(0, 0, 1), NZ = dir(0, 0, -1), X = dir(1, 0, 0);
    const product = (name, desc) => { const p = add(`PRODUCT(${str(name)},${str(name)},${str(desc || '')},(${pc}))`); add(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${p}))`); const f = add(`PRODUCT_DEFINITION_FORMATION('','',${p})`), d = add(`PRODUCT_DEFINITION('design','',${f},${dc})`); return {d, s:add(`PRODUCT_DEFINITION_SHAPE('','',${d})`)}; };
    const st = {plates:[]};
    function solid(body, t, name, q){ const LO = loops(body, o.tolOf || (() => FINE)), faces = [], top = [], bot = [], or = (e, s) => add(`ORIENTED_EDGE('',*,*,${e},.${s ? 'T' : 'F'}.)`);
      for(const E of LO){ const n = E.length, v0 = [], v1 = [], up = []; for(const e of E){ const p = pt(e.a[0], e.a[1], 0), r = pt(e.a[0], e.a[1], t), a = add(`VERTEX_POINT('',${p})`), b = add(`VERTEX_POINT('',${r})`); v0.push(a); v1.push(b); up.push(add(`EDGE_CURVE('',${a},${b},${add(`LINE('',${p},${add(`VECTOR('',${Z},1.)`)})`)},.T.)`)); }
        const A = [], B = []; E.forEach((e, i)=>{ const j = (i + 1)%n; let lo, hi, sf, same = true; if(e.arc){ const {c, r, ccw} = e.arc, a0 = ax(pt(c[0], c[1], 0), Z, X), a1 = ax(pt(c[0], c[1], t), Z, X), s = ccw ? '.T.' : '.F.'; lo = add(`EDGE_CURVE('',${v0[i]},${v0[j]},${add(`CIRCLE('',${a0},${num(r)})`)},${s})`); hi = add(`EDGE_CURVE('',${v1[i]},${v1[j]},${add(`CIRCLE('',${a1},${num(r)})`)},${s})`); sf = add(`CYLINDRICAL_SURFACE('',${a0},${num(r)})`); same = ccw; q.arcs++; }
          else { const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], l = hyp(dx, dy), d = dir(dx/l, dy/l, 0), ve = add(`VECTOR('',${d},1.)`), p0 = pt(e.a[0], e.a[1], 0), p1 = pt(e.a[0], e.a[1], t); lo = add(`EDGE_CURVE('',${v0[i]},${v0[j]},${add(`LINE('',${p0},${ve})`)},.T.)`); hi = add(`EDGE_CURVE('',${v1[i]},${v1[j]},${add(`LINE('',${p1},${ve})`)},.T.)`); sf = add(`PLANE('',${ax(p0, dir(dy/l, -dx/l, 0), d)})`); q.lines++; }
          A.push(lo); B.push(hi); const lp = add(`EDGE_LOOP('',(${or(lo, true)},${or(up[j], true)},${or(hi, false)},${or(up[i], false)}))`); faces.push(add(`ADVANCED_FACE('',(${add(`FACE_OUTER_BOUND('',${lp},.T.)`)}),${sf},.${same ? 'T' : 'F'}.)`)); });
        const b = top.length ? 'FACE_BOUND' : 'FACE_OUTER_BOUND'; top.push(add(`${b}('',${add(`EDGE_LOOP('',(${B.map(e=>or(e, true)).join()}))`)},.T.)`)); bot.push(add(`${b}('',${add(`EDGE_LOOP('',(${[...A].reverse().map(e=>or(e, false)).join()}))`)},.T.)`)); }
      faces.push(add(`ADVANCED_FACE('',(${top.join()}),${add(`PLANE('',${ax(pt(0, 0, t), Z, X)})`)},.T.)`)); faces.push(add(`ADVANCED_FACE('',(${bot.join()}),${add(`PLANE('',${ax(pt(0, 0, 0), NZ, X)})`)},.T.)`)); q.faces += faces.length;
      q.areaMm2 += Math.abs(LO.reduce((s, E)=>s + areaOf(flat(E, .002)), 0)); q.loops.push(...LO); return add(`MANIFOLD_SOLID_BREP(${str(name)},${add(`CLOSED_SHELL('',(${faces.join()}))`)})`); }
    const root = product(o.name, o.desc), o0 = ax(pt(0, 0, 0), Z, X), comp = [], sty = []; for(const p of o.plates){ const q = {name:p.name, faces:0, lines:0, arcs:0, areaMm2:0, loops:[]}, S = p.bodies.filter(b=>{ const P = []; for(let i=0;i<b[0].length;i+=2) P.push([b[0][i]/1000, b[0][i+1]/1000]); return !sliver(P); }).map((b, i)=>solid(b, p.t, p.bodies.length > 1 ? `${p.name} / ${i + 1}` : p.name, q)), a = ax(pt(0, 0, 0), Z, X), pr = product(p.name, p.desc), rep = add(`ADVANCED_BREP_SHAPE_REPRESENTATION(${str(p.name)},(${[a, ...S].join()}),${ctx})`); add(`SHAPE_DEFINITION_REPRESENTATION(${pr.s},${rep})`);
      const c = [1, 3, 5].map(i=>num(parseInt(p.hex.slice(i, i + 2), 16)/255)).join(), fs = add(`PRESENTATION_STYLE_ASSIGNMENT((${add(`SURFACE_STYLE_USAGE(.BOTH.,${add(`SURFACE_SIDE_STYLE('',(${add(`SURFACE_STYLE_FILL_AREA(${add(`FILL_AREA_STYLE('',(${add(`FILL_AREA_STYLE_COLOUR('',${add(`COLOUR_RGB('',${c})`)})`)}))`)})`)}))`)})`)}))`); S.forEach(s=>sty.push(add(`STYLED_ITEM('color',(${fs}),${s})`)));
      comp.push({pr, rep, a, at:ax(pt(0, 0, p.z), Z, X), name:p.name}); st.plates.push(q); }
    const asm = add(`SHAPE_REPRESENTATION(${str(o.name)},(${[o0, ...comp.map(c=>c.at)].join()}),${ctx})`); add(`SHAPE_DEFINITION_REPRESENTATION(${root.s},${asm})`);
    comp.forEach((c, i)=>{ const rr = add(`(REPRESENTATION_RELATIONSHIP('','',${c.rep},${asm})REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(${add(`ITEM_DEFINED_TRANSFORMATION('','',${c.a},${c.at})`)})SHAPE_REPRESENTATION_RELATIONSHIP())`), nu = add(`NEXT_ASSEMBLY_USAGE_OCCURRENCE('${i + 1}',${str(c.name)},'',${root.d},${c.pr.d},$)`); add(`CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(${rr},${add(`PRODUCT_DEFINITION_SHAPE('','',${nu})`)})`); });
    add(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${sty.join()}),${ctx})`);
    const text = `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((${str(o.desc || o.name)}),'2;1');\nFILE_NAME(${str(o.name + '.step')},'${(o.at || new Date()).toISOString().slice(0, 19)}',('IRON FITNESS'),('IRON FITNESS'),'BUILD','BUILD','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${L.map((s, i)=>`#${i + 1}=${s};`).join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`; return {text, stats:st}; }
  /* גודל פיקסל של לוגו שהגיע מתמונה, ביחידות הלוגו: הקווים יושבים על רשת של חצי פיקסל (raster.js) */
  function grid(regions){ const C = new Map(); for(const g of regions) for(const r of g.paths) for(let i=0;i<r.length;i++){ const d = Math.abs(r[(i + 2)%r.length] - r[i]); if(d > 40) C.set(d, (C.get(d) || 0) + 1); } let b = 0, m = 8; for(const [d, n] of C) if(n > m){ m = n; b = d; } return b*2; }
  return {write, fit, flat, loops, crosses, clean, areaOf, grid, again, FINE};
}
globalThis.LGP_make = LGP_make; if(typeof module !== 'undefined') module.exports = {LGP_make};
