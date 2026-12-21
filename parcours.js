/* =====================================================================
   Badminton · fiches des élèves et espace enseignant
   Élève (en classe) : il touche son prénom et ouvre sa fiche :
     · les dessins de ses observations (quand il jouait et qu'un camarade l'observait au nuage de points) ;
     · ses besoins : un ou deux dans le panel (+ « Autre »), ★ = prioritaire ;
     · ses situations (écrites dans BadSitu), le retour du prof, ses séances ;
     · ses matchs Elobad ; « Me faire observer » ouvre le nuage avec son nom déjà rempli.
   Enseignant : Elobad (tournoi), BadSitu (voir une situation d'élève, en projeter une), fiches de tous les élèves
   (corrections + note de pertinence, jamais visible par l'élève), état du cycle envoyé par QR aux tablettes.
   Données : fiches dans le stockage de l'appli ; lecture directe (même adresse) des observations du nuage,
   de BadSitu et d'Elobad.
   Transferts (sans connexion) :
     · PDF Pronote ou QR C : fiche élève → prof (situations écrites à la maison ou en classe) ;
     · QR E « état du cycle » : prof → tablettes élèves (groupe, observations, matchs Elobad, retours sans la note).
   ===================================================================== */
'use strict';
const ROOT_KEY = 'neps_app_' + CFG.id;
const MOD = CFG.modules, FAM = CFG.familles, PERT = CFG.pertinence, MAXB = CFG.maxBesoins || 2;
let ROOT;
function loadRoot(){
  try { ROOT = JSON.parse(localStorage.getItem(ROOT_KEY) || 'null'); } catch(e){ ROOT = null; }
  ROOT = Object.assign({ role:null, pin:'0000', carnets:{}, cur:null, lastBackup:null, noms:{} }, ROOT || {});
  ROOT.noms = ROOT.noms || {};
  Object.values(ROOT.carnets).forEach(migre);
}
function save(){ try { ecrire(ROOT_KEY, ROOT); } catch(e){ toast(e.message, 6000); } }
/* ---------------- Mémoire de la tablette ----------------
   Tout (appli, nuage, BadSitu, Elobad) partage la même mémoire du navigateur (environ 5 Mo sur iPad).
   Écriture sûre : si la mémoire est pleine, on fait le ménage sans rien perdre d'utile, puis on réessaie. */
const pleine = e => e && (e.name === 'QuotaExceededError' || e.code === 22 || /quota/i.test(e.message || ''));
function memoire(){ const L = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); L.push([k, (localStorage.getItem(k) || '').length]); } return L.sort((a, b) => b[1] - a[1]); }
const ko = n => n > 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' ko';
const NOMS_CLES = () => ({ [ROOT_KEY]:'Fiches (appli)', [MOD.nuage.cle]:'Nuage de points', [MOD.badsitu.cle]:'BadSitu (situations en cours)', [MOD.badsitu.banque]:'BadSitu (mes situations)', [MOD.elobad.cle]:'Elobad' });
function menage(){
  let gain = 0; const avant = memoire().reduce((t, x) => t + x[1], 0);
  /* BadSitu : situations vides ou en double (chaque ouverture depuis une fiche en ajoute une) */
  const bs = readLS(MOD.badsitu.cle);
  if (bs && Array.isArray(bs.situations)) { const cur = bs.situations[bs.currentSituationIndex || 0], vus = new Set();
    bs.situations = bs.situations.filter(x => { if (x === cur) return true; if (bsVide(x)) return false; const k = JSON.stringify(propre(x)); if (vus.has(k)) return false; vus.add(k); return true; });
    bs.currentSituationIndex = Math.max(0, bs.situations.indexOf(cur)); bs.ui = Object.assign({}, bs.ui, { flashLabels:[] });
    try { localStorage.setItem(MOD.badsitu.cle, JSON.stringify(bs)); } catch(e){} }
  /* nuage : observations vides, observations supprimées */
  const nu = readLS(MOD.nuage.cle);
  if (nu && nu.obs) { const open = new Set(Object.values(nu.panes || {})), supp = new Set(ROOT.obsSupp || []);
    Object.keys(nu.obs).forEach(id => { const o = nu.obs[id]; if (supp.has(id) || (!open.has(id) && !(o.sh || []).length)) delete nu.obs[id]; });
    try { localStorage.setItem(MOD.nuage.cle, JSON.stringify(nu)); } catch(e){} }
  /* fiches : fiches vides (élève sans besoin ni situation) */
  Object.keys(ROOT.carnets).forEach(k => { const C = ROOT.carnets[k]; if (!C.sits.length && !C.bes.length && !(C.depasses || []).length) delete ROOT.carnets[k]; });
  try { localStorage.setItem(ROOT_KEY, JSON.stringify(ROOT)); } catch(e){}
  gain = avant - memoire().reduce((t, x) => t + x[1], 0); return gain;
}
function ecrire(k, v){
  const txt = typeof v === 'string' ? v : JSON.stringify(v);
  try { localStorage.setItem(k, txt); return; } catch(e){ if (!pleine(e)) throw e; }
  menage();
  try { localStorage.setItem(k, txt); return; } catch(e){
    if (!pleine(e)) throw e;
    const N = NOMS_CLES(); throw new Error('⚠️ Mémoire de la tablette pleine (' + memoire().slice(0, 4).map(([c, n]) => (N[c] || c) + ' ' + ko(n)).join(' · ') + '). Fais une sauvegarde puis vide ce qui prend le plus de place (⚙️ Réglages → Mémoire).'); }
}
const readLS = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch(e){ return null; } };
const UI = { view:'home', unlocked:false, key:null, sit:null };
const isProf = () => ROOT.role === 'prof' && UI.unlocked;

const capName = s => String(s || '').trim().toLowerCase().replace(/(^|[\s\-'’])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
const normName = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
const keyOf = (c, n) => (c || '') + '|' + normName(n);
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const fdate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit' }); };
const fdateH = iso => { const d = new Date(iso); return isNaN(d) ? '' : fdate(iso) + ' ' + d.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }); };

const newId = () => 's' + Date.now().toString(36) + rnd(3);

/* ---------------- Fiches ----------------
   fiche : { c, n, bes[], autres[], prio, ref (date du choix), refPrio, bu (besoins modifiés le), sits[], u }
   situation : { id, data (situation BadSitu), d, u, env (rendue le), real[], journal{},
                 prof:{ corr, sitc (version corrigée), pert (note, jamais envoyée), d, nouv } } */
const sitId0 = sit => 's' + (Date.parse(sit && sit.d) || 0).toString(36);
function migre(C){
  /* fiches d'avant la v2.0 : une seule situation (C.sit) → liste de situations */
  if (!Array.isArray(C.sits)) { C.sits = [];
    if (C.sit && C.sit.data) C.sits.push({ id:sitId0(C.sit), data:C.sit.data, d:C.sit.d, u:C.u || 0, env:C.env || null, real:C.real || [], journal:C.journal || {}, prof:C.prof || {} }); }
  ['sit', 'env', 'prof', 'real', 'journal', 'skipObs', 'prog'].forEach(k => delete C[k]);
  C.bes = C.bes || []; C.autres = C.autres || [];
  return C;
}
function carnet(c, n, create = true){
  const k = keyOf(c, n);
  if (!ROOT.carnets[k] && create) ROOT.carnets[k] = { c:c || '', n:capName(n), bes:[], autres:[], prio:null, ref:null, sits:[], u:Date.now() };
  return ROOT.carnets[k] || null;
}
const curCarnet = () => ROOT.carnets[UI.key] || null;
const sitOf = (C, id) => (C && C.sits || []).find(s => s.id === id) || null;
const besoinTxt = (C, id) => { if (!id) return ''; const b = CFG.besoins.find(x => x.id === id) || (C.autres || []).find(x => x.id === id); return b ? b.txt : (CFG.anciensBesoins || {})[id] || ''; };
const besoinFam = (C, id) => { const b = CFG.besoins.find(x => x.id === id); return b ? b.fam : 'autre'; };
const besoinInd = id => { const b = CFG.besoins.find(x => x.id === id); return b && b.ind || null; };
const aCorriger = C => (C.sits || []).filter(S => !(S.prof && S.prof.d) || S.prof.nouv).length;

/* Prénom et nom : retenus à l'import du groupe, sinon dans Elobad, sinon le dernier mot est le prénom */
function nomPrenom(n, db){
  const k = normName(n), m = (ROOT.noms || {})[k]; if (m) return m;
  db = db || readLS(MOD.elobad.cle);
  if (db && db.classes) for (const cl of Object.values(db.classes)) { const s = (cl.students || []).find(x => normName(x.nom + ' ' + x.prenom) === k); if (s) return { nom:s.nom || '', prenom:s.prenom || '' }; }
  const w = String(n || '').trim().split(/\s+/); return w.length < 2 ? { nom:'', prenom:w[0] || '' } : { nom:w.slice(0, -1).join(' '), prenom:w[w.length - 1] };
}
/* « Prénom I. » (l'initiale s'allonge quand deux élèves se ressembleraient) */
function courts(L){
  const db = readLS(MOD.elobad.cle), P = L.map(n => nomPrenom(n, db));
  const lab = (p, k) => (capName(p.prenom) + (p.nom ? ' ' + p.nom.replace(/[^\p{L}]/gu, '').slice(0, k).toUpperCase() + '.' : '')).trim();
  return L.map((n, i) => { let k = 1; while (k < 6 && P.some((q, j) => j !== i && lab(q, k) === lab(P[i], k))) k++; return lab(P[i], k); });
}
const court1 = n => { const p = nomPrenom(n); return (capName(p.prenom) + (p.nom ? ' ' + p.nom.replace(/[^\p{L}]/gu, '').slice(0, 1).toUpperCase() + '.' : '')).trim(); };

/* ---------------- Module nuage de points : lecture des observations ---------------- */
const NUAGE = () => Object.assign({ obs:{}, roster:{}, seance:null }, readLS(MOD.nuage.cle) || {});
function obsOf(C){
  const k = normName(C.n);
  const supp = new Set(ROOT.obsSupp || []);
  return Object.values(NUAGE().obs).filter(o => o.sh && o.sh.length && !supp.has(o.id) && normName(o.j) === k && (!C.c || !o.c || o.c === C.c))
    .sort((a, b) => String(a.d).localeCompare(String(b.d)));
}
/* mêmes mesures que le nuage (terrain en coordonnées du nuage) */
const CT = { L:1340, NET:670, SI:46, SO:564 };
function hull(pts){
  if (pts.length < 3) return pts;
  const a = [...pts].sort((p, q) => p.x === q.x ? p.y - q.y : p.x - q.x), cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const l = []; for (const p of a) { while (l.length >= 2 && cross(l[l.length - 2], l[l.length - 1], p) <= 0) l.pop(); l.push(p); }
  const u = []; for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; while (u.length >= 2 && cross(u[u.length - 2], u[u.length - 1], p) <= 0) u.pop(); u.push(p); }
  u.pop(); l.pop(); return l.concat(u);
}
function area(poly){ if (poly.length < 3) return 0; let a = 0; for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length; a += poly[i].x * poly[j].y - poly[j].x * poly[i].y; } return Math.abs(a) / 2; }
function zonesV(ins){
  const Z = CFG.zone || {}, Rr = Z.rayon || 100, min = Z.volants || 3, w = s => s.p ? 2 : 1;
  let rest = ins.slice(); const out = [];
  for (;;) {
    let best = null, bw = 0;
    rest.forEach(a => { const W = rest.reduce((t, b) => t + (Math.hypot(a.x - b.x, a.y - b.y) <= Rr ? w(b) : 0), 0); if (W > bw) { bw = W; best = a; } });
    if (!best || bw < min) break;
    const g = rest.filter(b => Math.hypot(best.x - b.x, best.y - b.y) <= Rr), W = g.reduce((t, b) => t + w(b), 0);
    out.push({ x:g.reduce((t, b) => t + b.x * w(b), 0) / W, y:g.reduce((t, b) => t + b.y * w(b), 0) / W, n:g.length, w:W });
    rest = rest.filter(b => !g.includes(b));
  }
  return out;
}
function stats(sh){
  const ins = sh.filter(s => !s.f), n = sh.length, dx = (CT.L - CT.NET) / 3, dy = (CT.SO - CT.SI) / 3;
  const zoneOf = s => [Math.min(2, Math.max(0, Math.floor((s.x - CT.NET) / dx))), Math.min(2, Math.max(0, Math.floor((s.y - CT.SI) / dy)))];
  const dep = [0, 0, 0], wid = [0, 0, 0], z = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  ins.forEach(s => { const [i, j] = zoneOf(s); dep[i]++; wid[j]++; z[i][j]++; });
  /* espace valorisé (comme le nuage 2.12, règle de Quentin) : une zone est comptée quand CFG.zone.volants volants (2 depuis 2.15) tombent proches
     (rayon CFG.zone.rayon) ; un point gagnant direct compte 2 ; dehors / filet exclus. Les centres des zones se relient :
     3 zones = un triangle, plus = un polygone ; espace % = sa surface / demi-terrain de simple */
  const zv = zonesV(ins), poly = zv.length >= 3 ? hull(zv.map(c => ({ x:c.x, y:c.y }))) : [];
  const esp = Math.min(100, Math.round(area(poly) / ((CT.L - CT.NET) * (CT.SO - CT.SI)) * 100)), nz = zv.reduce((t, c) => t + c.n, 0);
  const t = id => sh.filter(s => s.t === id).length;
  return { n, nin:ins.length, D:t('D'), N:t('N'), A:t('A'), win:sh.filter(s => s.p && !s.f).length,
    out:sh.filter(s => s.f === 1).length, net:sh.filter(s => s.f === 2).length, dep, wid, z, poly, esp, zv, zones:zv.length, isol:ins.length - nz, centres:pct(wid[1], ins.length) };
}
/* Indicateurs suivis (sens : +1 = plus c'est mieux, -1 = moins c'est mieux) */
const IND = {
  espace:   { nom:'Espace de jeu (moyenne par match)', s:+1, v:st => st.espM != null ? st.espM : st.esp },
  fond:     { nom:'Volants au fond',             s:+1, v:st => pct(st.dep[2], st.nin) },
  avant:    { nom:'Volants à l\'avant',          s:+1, v:st => pct(st.dep[0], st.nin) },
  cotes:    { nom:'Volants sur les côtés',       s:+1, v:st => pct(st.wid[0] + st.wid[2], st.nin) },
  offensif: { nom:'Trajectoires offensives ↘',   s:+1, v:st => pct(st.A, st.n) },
  neutre:   { nom:'Trajectoires à plat →',       s:-1, v:st => pct(st.N, st.n) },
  defensif: { nom:'Trajectoires défensives ↗',   s:-1, v:st => pct(st.D, st.n) },
  fautes:   { nom:'Fautes directes',             s:-1, v:st => pct(st.out + st.net, st.n) },
  dehors:   { nom:'Fautes dehors',               s:-1, v:st => pct(st.out, st.n) },
  filet:    { nom:'Fautes au filet',             s:-1, v:st => pct(st.net, st.n) },
  points:   { nom:'Frappes qui donnent le point',s:+1, v:st => pct(st.win, st.n) },
};
/* besoins suggérés par le nuage de points */
function suggestions(st){
  if (!st || !st.n) return [];
  const out = [], pd = i => pct(st.dep[i], st.nin), pw = i => pct(st.wid[i], st.nin);
  if (st.nin && pd(2) < 20) out.push('ts7', 'ta4');
  if (st.nin && pd(0) < 15) out.push('ts4', 'ta3');
  if (st.nin && Math.min(pw(0), pw(2)) < 15) out.push('te5', 'ta1');
  if (st.nin && st.centres >= CFG.eje.centres) out.push('ta2');
  if (pct(st.A, st.n) < 15) out.push('ts3', 'ta5');
  if (pct(st.N, st.n) >= 50) out.push('ts8');
  if (pct(st.D, st.n) >= 60) out.push('te3');
  return [...new Set(out)];
}
/* dessin d'une observation : camp adverse vu de dessus, là où les volants du joueur sont arrivés */
const TCOL = { D:'#2A6FDB', N:'#FFFFFF', A:'#E1000F' };
function obsSVG(o, grand){
  const st = stats(o.sh), poly = st.poly.length > 2 ? `<polygon points="${st.poly.map(p => Math.round(p.x) + ',' + Math.round(p.y)).join(' ')}" fill="#FFD000" fill-opacity=".28" stroke="#FFD000" stroke-width="${grand ? 6 : 8}" stroke-linejoin="round"/>` : '';
  const Rr = (CFG.zone || {}).rayon || 100, zcs = st.zv.map(z => `<circle cx="${Math.round(z.x)}" cy="${Math.round(z.y)}" r="${Rr}" fill="#FFD000" fill-opacity=".10" stroke="#FFD000" stroke-width="5" stroke-dasharray="12 10"/>`).join(''),
    zpts = st.zv.map(z => `<circle cx="${Math.round(z.x)}" cy="${Math.round(z.y)}" r="13" fill="#FFD000" stroke="#7a6200" stroke-width="3"/>`).join('');
  const L = CT.L, W = 610, NET = CT.NET, SI = CT.SI, SO = CT.SO, SSL = 198, DLS = 76;
  const ln = (a, b, c, d) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`;
  const dots = o.sh.map(s => { const x = Math.round(s.x), y = Math.round(s.y);
    if (s.f) { const k = 18, c = s.f === 1 ? '#E1000F' : '#8A2BE2';
      return `<path d="M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}" stroke="#fff" stroke-width="14" stroke-linecap="round"/><path d="M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}" stroke="${c}" stroke-width="8" stroke-linecap="round"/>`; }
    return `${s.p ? `<circle cx="${x}" cy="${y}" r="26" fill="none" stroke="#FFD000" stroke-width="7"/>` : ''}<circle cx="${x}" cy="${y}" r="16" fill="${TCOL[s.t] || '#999'}" stroke="${s.t === 'N' ? '#333' : '#fff'}" stroke-width="4"/>`; }).join('');
  return `<svg class="obs-svg" viewBox="${NET - 70} -110 ${L - NET + 180} ${W + 220}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Observation du ${fdate(o.d)}">
    <rect x="${NET - 70}" y="-110" width="${L - NET + 180}" height="${W + 220}" fill="#E3F1E9"/>
    <rect x="${NET}" y="0" width="${L - NET}" height="${W}" fill="#2F8F5B"/><rect x="${NET}" y="${SI}" width="${L - NET}" height="${SO - SI}" fill="#3AA56A"/>
    <g stroke="#fff" stroke-width="6">${ln(NET, 0, L, 0)}${ln(NET, W, L, W)}${ln(L, 0, L, W)}${ln(NET, SI, L, SI)}${ln(NET, SO, L, SO)}${ln(NET + SSL, 0, NET + SSL, W)}${ln(L - DLS, 0, L - DLS, W)}${ln(NET + SSL, W / 2, L, W / 2)}</g>
    <rect x="${NET - 7}" y="-30" width="14" height="${W + 60}" fill="#2B2B2B"/>${zcs}${poly}${dots}${zpts}</svg>`;
}
const obsFig = o => `<figure class="obs-fig" data-action="openObs" data-id="${esc(o.id)}" title="Voir en grand avec les statistiques"><button class="obs-del" data-action="delObs" data-id="${esc(o.id)}" aria-label="Supprimer cette observation" title="Supprimer cette observation">🗑</button>${obsSVG(o)}<figcaption><b>${fdate(o.d)}</b> · <b class="esp-pill">📐 ${stats(o.sh).esp} %</b> · ${o.sh.length} frappes${o.sc ? ` · 🏆 ${o.sc[0]}-${o.sc[1]}` : ''}${o.adv ? ` contre ${esc(o.adv)}` : ''}${o.o ? `<br><span class="muted">👀 observé par ${esc(o.o)}</span>` : ''}</figcaption></figure>`;
/* pop-up d'une observation : terrain en grand + statistiques de CE match */
function obsModal(o){
  const st = stats(o.sh), n = st.n || 1, row = (l, v) => `<tr><td>${l}</td><td><b>${v}</b></td></tr>`;
  const m = modal(`<div class="obs-pop"><div class="op-svg">${obsSVG(o, true)}${obsLegende}</div><div class="op-st">
    <h2>🔍 Match du ${fdate(o.d)}</h2>
    <p class="muted">${esc(o.j)}${o.adv ? ` contre ${esc(o.adv)}` : ''}${o.sc ? ` · 🏆 ${o.sc[0]}-${o.sc[1]}` : ''}${o.o ? `<br>👀 observé par ${esc(o.o)}` : ''}</p>
    <div class="op-esp"><b>${st.esp} %</b><span>📐 espace de jeu valorisé<br><small>${st.zones} zone${st.zones > 1 ? 's' : ''} comptée${st.zones > 1 ? 's' : ''} (${(CFG.zone || {}).volants || 2} volants proches, point gagnant = 2)${st.zones && st.zones < 3 ? ' · il faut 3 zones pour un triangle' : ''}${st.isol ? ` · ${st.isol} volant${st.isol > 1 ? 's' : ''} isolé${st.isol > 1 ? 's' : ''} non compté${st.isol > 1 ? 's' : ''}` : ''}</small></span></div>
    <table class="tbl suivi"><tbody>
      ${row('🏸 Frappes', st.n)}${row('↗ Défensives', pct(st.D, n) + ' %')}${row('→ À plat', pct(st.N, n) + ' %')}${row('↘ Offensives', pct(st.A, n) + ' %')}
      ${row('⭐ Points gagnants', st.win)}${row('✖ Fautes directes', `${st.out + st.net} (${pct(st.out + st.net, n)} %)`)}${row('&nbsp;&nbsp;dehors / filet', `${st.out} / ${st.net}`)}
      ${row('Volants à l\'avant / milieu / fond', st.dep.map(v => pct(v, st.nin) + ' %').join(' · '))}${row('Volants à gauche / centre / droite', st.wid.map(v => pct(v, st.nin) + ' %').join(' · '))}
    </tbody></table>
    <div class="btn-row op-act">${isProf() ? `<button class="btn keep-txt" data-chg="j" title="Attribuer l'observation à un autre élève">👤 Changer l'élève</button><button class="btn keep-txt" data-chg="o">👀 Changer l'observateur</button>` : ''}<button class="btn primary" data-x>Fermer</button></div></div></div>`, { wide:true });
  m.querySelector('[data-x]').onclick = closeModal;
  m.querySelectorAll('[data-chg]').forEach(b => b.onclick = () => changerNomObs(o, b.dataset.chg));
}
/* prof : corriger une erreur de saisie dans le nuage (mauvais joueur, mauvais observateur) */
function changerNomObs(o, champ){
  const joueur = champ === 'j', actuel = o[champ] || '', L = tousEleves().filter(e => normName(e.n) !== normName(actuel));
  const g = o.c || groupeActif(), tri = L.sort((a, b) => (b.c === g) - (a.c === g) || a.n.localeCompare(b.n, 'fr'));
  const btn = e => `<button class="name-btn has" data-k="${esc(keyOf(e.c, e.n))}">${esc(e.n)}<small>${esc(e.c)}</small></button>`;
  const m = modal(`<h2>${joueur ? '👤 Attribuer l\'observation à un autre élève' : '👀 Changer l\'observateur'}</h2>
    <p>Match du ${fdate(o.d)} · ${joueur ? 'joueur' : 'observateur'} actuel : <b>${esc(actuel || '—')}</b></p>
    <input id="cn-q" placeholder="🔎 Chercher un nom" style="width:100%;margin-bottom:8px" autocomplete="off">
    <div class="names" id="cn-list" style="max-height:44vh;overflow:auto">${tri.map(btn).join('')}</div>
    <div class="btn-row spread"><button class="btn ghost" data-x>Annuler</button></div>`, { wide:true });
  m.querySelector('#cn-q').oninput = e => { const q = normName(e.target.value); m.querySelectorAll('#cn-list [data-k]').forEach(b => b.hidden = q && !normName(b.textContent).includes(q)); };
  m.querySelector('[data-x]').onclick = () => { closeModal(); obsModal(o); };
  m.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const e = tri.find(x => keyOf(x.c, x.n) === b.dataset.k), nu = readLS(MOD.nuage.cle) || {}, cur = (nu.obs || {})[o.id];
    if (!e || !cur) { closeModal(); return; }
    cur[champ] = e.n; if (joueur) cur.c = e.c; cur.u = Date.now();
    ecrire(MOD.nuage.cle, nu); staleMod('nuage'); primesObservateurs(); closeModal(); render();
    toast(joueur ? `✓ Observation attribuée à ${e.n}` : `✓ Observateur : ${e.n}`); obsModal(cur); });
}
/* Maîtrise Observateur (Elobad, +2 ELO comme l'arbitrage) : une par observation terminée, donnée à l'observateur.
   Tenue à jour sur la tablette du prof : observation supprimée ou observateur changé → la maîtrise suit. */
const MST_OBS = { id:'mst_observateur', sport:'general', name:'Maîtrise Observateur', description:"L'élève observe un match complet au nuage de points (observation terminée)", elo:2, scope:'observateur', active:true };
function primesObservateurs(){
  if (!isProf()) return false;
  const db = readLS(MOD.elobad.cle); if (!db || !db.classes) return false;
  db.masteryAwards = db.masteryAwards || [];
  const nu = NUAGE(), supp = new Set(ROOT.obsSupp || []), cls = Object.values(db.classes), voulu = {};
  Object.values(nu.obs || {}).forEach(o => { if (!o.fin || !o.o || !(o.sh || []).length || supp.has(o.id)) return;
    const L = cls.slice().sort((a, b) => (normName(b.name) === normName(o.c || '')) - (normName(a.name) === normName(o.c || '')));
    for (const cl of L) { const st = (cl.students || []).find(x => sameName(x.nom + ' ' + x.prenom, o.o)); if (!st) continue;
      /* classe sans réglages (créée par l'appli) : Elobad ajoutera la maîtrise du catalogue à son ouverture */
      const M = cl.settings && Array.isArray(cl.settings.masteries) ? cl.settings.masteries : null;
      let mst = M && M.find(x => x.id === MST_OBS.id);
      if (!mst && M) { mst = Object.assign({}, MST_OBS); M.push(mst); }
      mst = mst || MST_OBS;
      if (mst.active !== false) voulu[o.id] = { cl, st, mst, o };
      break; } });
  let chg = false;
  db.masteryAwards = db.masteryAwards.filter(a => { if (!a.obsId) return true; const v = voulu[a.obsId];
    if (v && v.cl.id === a.classId && v.st.id === a.studentId) { delete voulu[a.obsId]; return true; }
    const cl = db.classes[a.classId], st = cl && (cl.students || []).find(x => x.id === a.studentId);
    if (st) { st.elo = (st.elo || 0) - a.elo; st.masteryElo = (st.masteryElo || 0) - a.elo; }
    chg = true; return false; });
  Object.values(voulu).forEach(({ cl, st, mst, o }) => { const elo = mst.elo || 2;
    db.masteryAwards.push({ id:'aw_' + rnd(7) + Date.now().toString(36).slice(-4), classId:cl.id, studentId:st.id, masteryId:mst.id, masteryName:mst.name, elo,
      sessionLabel:'Observation du ' + fdate(o.d), date:o.fin > 1 ? o.fin : Date.now(), obsId:o.id });
    st.elo = (st.elo || 0) + elo; st.masteryElo = (st.masteryElo || 0) + elo; chg = true; });
  if (chg) { ecrire(MOD.elobad.cle, db); staleMod('elobad'); }
  return chg;
}
const obsLegende = `<div class="obs-leg"><span><i class="poly"></i>espace valorisé du match (zones de ${(CFG.zone || {}).volants || 2} volants proches reliées)</span><span><i style="background:#2A6FDB"></i>défensif ↗</span><span><i style="background:#fff;border-color:#333"></i>à plat →</span><span><i style="background:#E1000F"></i>offensif ↘</span><span><i class="ring"></i>point gagnant</span><span><b style="color:#E1000F">✖</b> dehors</span><span><b style="color:#8A2BE2">✖</b> filet</span></div>`;

/* ---------------- Module BadSitu : situation en cours, ouverture d'une situation ---------------- */
const BS_UI = { activeMode:'placement', activePlayer:0, activeShot:'service', activeZoneType:'autorisee', pendingShotStart:null, flashLabels:[],
  selectedAnnotation:null, lastPlacedShot:'service', isPlayingShots:false, playIndex:-1, view:'3d', camAz:-72, camEl:26, v3:true };
const bsEmpty = () => ({ title:'', workKey:'multivolant', deviceText:'', players:[
  { id:0, label:'Joueur vert', color:'#4caf50', zoneId:null }, { id:1, label:'Partenaire', color:'#e53935', zoneId:null }, { id:2, label:'Partenaire 2', color:'#e53935', zoneId:null }], shots:[], zoneAnnotations:[] });
const bsState = () => readLS(MOD.badsitu.cle);
function bsCurrent(){ const s = bsState(); return s && s.situations ? s.situations[s.currentSituationIndex || 0] || null : null; }
const FORMES = { matchTheme:'Match à thème', routine:'Routine', multivolant:'Multivolant', posteFixe:'Poste fixe', libre:'Libre' };
const bsVide = s => !s || !(s.title || s.goal || s.deviceText || (s.shots || []).length || (s.zoneAnnotations || []).length || s.multi || s.posteFixe || s.theme);
const propre = x => { const c = JSON.parse(JSON.stringify(x || {})); delete c._bqd; return c; };
const memeSit = (a, b) => JSON.stringify(propre(a)) === JSON.stringify(propre(b));
/* Ouvre une situation dans BadSitu (élève et besoin prioritaire écrits en tête).
   quoi = id de la situation de la fiche qui suit les changements (ou 'new' pour une nouvelle) ; sinon simple lecture. */
function openBadSitu(C, sit, quoi){
  let s = bsState();
  if (!s || !Array.isArray(s.situations) || !s.situations.length) s = { meta:{}, situations:[bsEmpty()], currentSituationIndex:0, ui:Object.assign({}, BS_UI) };
  if (C) { s.meta = Object.assign({}, s.meta, { studentName:C.n, theme:besoinTxt(C, C.prio) });
    /* « pourquoi ce choix » : un paragraphe que l'élève écrit lui-même dans BadSitu ; on lui rend le sien */
    if (!isProf() && quoi) { s.meta.themeWhy = (sit && sit.why) || C.why || ''; s.situations = []; s.currentSituationIndex = 0; } }
  if (sit) {
    const copy = propre(sit); copy._bqd = quoi || 'voir';
    let i = quoi && quoi !== 'new' ? s.situations.findIndex(x => x && x._bqd === quoi) : -1;
    const ci = s.currentSituationIndex || 0;
    if (i < 0 && bsVide(s.situations[ci])) i = ci;
    if (i >= 0) s.situations[i] = copy; else { s.situations.push(copy); i = s.situations.length - 1; }
    s.currentSituationIndex = i;
    const k = copy.workKey;
    s.ui = Object.assign({}, BS_UI, s.ui, { activeMode: k === 'posteFixe' ? 'pfCible' : k === 'multivolant' ? 'mvCible' : k === 'routine' ? 'frappe' : 'placement', isPlayingShots:false, playIndex:-1, pendingShotStart:null, selectedAnnotation:null, flashLabels:[] });
  }
  try { ecrire(MOD.badsitu.cle, s); } catch(e){ toast(e.message, 6000); return; }
  if (C && !isProf()) { C.bsOpen = quoi || null; save(); }
  showTab('badsitu', true);
}
function sitCard(sit, title){
  if (!sit) return '';
  const nb = (sit.shots || []).length;
  return `<div class="sit-card">${title ? `<div class="sit-lbl">${title}</div>` : ''}<b>${esc(sit.title || 'Situation sans titre')}</b>
    <span class="tag">${esc(FORMES[sit.workKey] || sit.workKey || '')}</span>${nb ? `<span class="tag">${nb} frappes</span>` : ''}
    ${sit.goal ? `<p><b>But :</b> ${esc(sit.goal)}</p>` : ''}${sit.deviceText ? `<p><b>Dispositif :</b> ${esc(sit.deviceText)}</p>` : ''}
    ${sit.success ? `<p><b>Réussite :</b> ${esc(sit.success)}</p>` : ''}</div>`;
}

/* ---------------- Module Elobad : classement et matchs de l'élève ---------------- */
function eloOf(C){
  const db = readLS(MOD.elobad.cle); if (!db || !db.classes) return null;
  const cls = Object.values(db.classes).sort((a, b) => (normName(b.name) === normName(C.c)) - (normName(a.name) === normName(C.c)));
  for (const cl of cls) {
    const S = cl.students || [], s = S.find(x => sameName(x.nom + ' ' + x.prenom, C.n)); if (!s) continue;
    const nm = id => { const x = S.find(y => y.id === id); return x ? `${x.prenom} ${x.nom}`.trim() : '?'; };
    const M = (db.matches || []).filter(m => m.classId === cl.id && (m.playerAId === s.id || m.playerBId === s.id)).sort((a, b) => b.date - a.date).map(m => {
      const A = m.playerAId === s.id, won = m.winnerId === s.id;
      const score = m.sets && m.sets.length ? m.sets.map(x => A ? x[0] + '-' + x[1] : x[1] + '-' + x[0]).join(', ') : m.ptsA != null ? (A ? m.ptsA + '-' + m.ptsB : m.ptsB + '-' + m.ptsA) : '';
      return { date:m.date, adv:nm(A ? m.playerBId : m.playerAId), won, score, delta:(won ? m.eloDeltaWinner : m.eloDeltaLoser) || 0, ab:!!m.abandonId }; });
    const rang = [...S].sort((a, b) => (b.elo || 0) - (a.elo || 0)).findIndex(x => x.id === s.id) + 1;
    return { elo:s.elo, v:M.filter(m => m.won).length, mj:M.length, rang, nb:S.length, cls:cl.name, M, after:C.ref ? M.filter(m => m.date >= Date.parse(C.ref)).length : 0 };
  }
  return null;
}
function matchsHtml(M){
  return M.length ? `<table class="tbl suivi matchs"><thead><tr><th>Date</th><th>Adversaire</th><th>Résultat</th><th>Score</th><th>ELO</th></tr></thead><tbody>${M.map(m => `<tr class="${m.won ? 'win' : 'lose'}">
    <td>${new Date(m.date).toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit' })}</td><td>${esc(m.adv)}</td><td>${m.won ? '✔ Victoire' : '✘ Défaite'}${m.ab ? ' (abandon)' : ''}</td><td>${esc(m.score)}</td>
    <td class="dl ${m.delta >= 0 ? 'up' : 'down'}">${m.delta >= 0 ? '+' : ''}${m.delta}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Pas encore de match.</p>';
}
const eloKpis = E => `<div class="kpis"><div class="kpi"><b>${E.elo}</b><span>ELO</span></div><div class="kpi"><b>${E.rang}<small> / ${E.nb}</small></b><span>rang</span></div><div class="kpi"><b>${E.v}</b><span>victoires</span></div><div class="kpi"><b>${E.mj}</b><span>matchs</span></div></div>`;

/* ---------------- Élèves : liste de classe (celle du nuage) + carnets ---------------- */
function classes(){
  const R = NUAGE().roster || {};
  return [...new Set(Object.keys(R).concat(Object.values(ROOT.carnets).map(c => c.c)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
}
function eleves(c){
  const R = NUAGE().roster || {}, map = {};
  (R[c] || []).forEach(x => { const n = typeof x === 'string' ? x : x.n; if (n) map[normName(n)] = capName(n); });
  Object.values(ROOT.carnets).filter(C => C.c === c).forEach(C => { map[normName(C.n)] = C.n; });
  return Object.values(map).sort((a, b) => a.localeCompare(b, 'fr'));
}
const seanceCls = () => { const s = NUAGE().seance; return s && s.c ? s.c : ''; };
/* Groupe actif : le même partout (carnet, séance du nuage, noms proposés dans BadSitu, classe d'Elobad) */
function groupeActif(){ const cls = classes(); return cls.includes(ROOT.groupe) ? ROOT.groupe : (cls.includes(seanceCls()) ? seanceCls() : cls[0] || ''); }
function setGroupe(g){ if (ROOT.groupe === g) return; ROOT.groupe = g || null; save(); staleMod('nuage', 'badsitu', 'elobad'); }

/* ---------------- Onglets : une seule appli, les modules s'affichent dedans ----------------
   Chaque module est chargé une fois dans un cadre (même adresse, mêmes données) et reste vivant :
   on passe de l'un à l'autre sans rien perdre. Quand le carnet change des données d'un module
   (liste de classe, situation à ouvrir), ce module est rechargé à son prochain affichage. */
const TABS = [ { k:'carnet', ico:'🏠', nom:'Accueil' }, { k:'nuage', ico:'🔍', nom:'Nuage de points', prof:true }, { k:'badsitu', ico:'✏️', nom:'BadSitu', prof:true }, { k:'elobad', ico:'🏆', nom:'Elobad', prof:true } ];
const TAB = { cur:'carnet', stale:{} };
/* en-tête sur une seule ligne (visuel C choisi par Quentin) : barre teintée selon le mode, Accueil, groupe, changement de mode */
function renderTabs(){
  const el = $('#tb-nav'); if (!el) return;
  const g = ROOT.role ? groupeActif() : '';
  el.innerHTML = ROOT.role ? `<button class="pill-nav" data-action="accueil">🏠 Accueil</button>${g ? `<button class="pill-nav grp" data-action="grpPick" title="Groupe actif (toucher pour changer)">👥 ${esc(g)}</button>` : ''}` : '';
  document.body.classList.toggle('mode-prof', isProf()); document.body.classList.toggle('mode-eleve', !!ROOT.role && !isProf());
  const tb = $('#topbar'); if (tb) document.documentElement.style.setProperty('--tbh', tb.offsetHeight + 'px');
}
function cadre(k){
  let f = $(`#frames iframe[data-k="${k}"]`);
  if (!f) { f = document.createElement('iframe'); f.dataset.k = k; f.allow = 'camera; fullscreen; clipboard-write'; f.title = MOD[k].nom; f.hidden = TAB.cur !== k;
    f.addEventListener('load', () => $('#frames').classList.remove('charge')); f.src = MOD[k].url + 'index.html'; $('#frames').appendChild(f); TAB.stale[k] = false; }
  return f;
}
/* les modules sont chargés en arrière-plan dès l'ouverture : passer de l'un à l'autre est immédiat */
function precharger(){ Object.keys(MOD).filter(k => k !== 'elobad' || isProf()).forEach((k, i) => setTimeout(() => cadre(k), 600 + i * 900)); }
function showTab(k, reload, sansHisto){
  const avant = TAB.cur;
  TAB.cur = k; document.body.classList.toggle('in-module', k !== 'carnet');
  chronoElo(avant, k);
  /* l'entrée d'historique de l'appli passe avant celles que le module ajoute lui-même */
  if (!sansHisto && avant !== k) histo();
  if (k !== 'carnet') {
    setTop(MOD[k].nom, '');
    const neuf = !$(`#frames iframe[data-k="${k}"]`), f = cadre(k);
    if (!neuf && (reload || TAB.stale[k])) {
      /* nuage et Elobad se rafraîchissent sur place (pont.js) ; BadSitu se recharge (nouvelle situation à ouvrir) */
      let doux = false; try { doux = !reload && typeof f.contentWindow.__bqdRafraichir === 'function' && f.contentWindow.__bqdRafraichir() !== false; } catch(e){}
      if (!doux) { $('#frames').classList.add('charge'); setTimeout(() => $('#frames').classList.remove('charge'), 8000); f.contentWindow.location.reload(); }
    } else if (neuf) $('#frames').classList.add('charge');
    TAB.stale[k] = false;
  } else render();
  $$('#frames iframe').forEach(f => f.hidden = f.dataset.k !== k);
  renderTabs();
}
const staleMod = (...ks) => ks.forEach(k => TAB.stale[k] = true);
/* liens vers un module : on reste dans l'appli */
const modLink = (k, txt, cls = '') => `<button class="btn keep-txt ${cls}" data-action="tab" data-k="${k}">${txt}</button>`;

/* ---------------- Barre haute ---------------- */
const icoBtn = (ico, label, attrs = '', cls = '') => `<button class="btn ico-btn ${cls}" ${attrs} aria-label="${label}" title="${label}">${ico}</button>`;
const homeBtn = () => '';  /* l'accueil est dans l'en-tête (🏠 Accueil) */
function roleSwitch(){
  if (!ROOT.role) return '';
  const p = isProf();
  /* bouton explicite : il dit où l'on va (demande de Quentin : bien distinguer les deux interfaces) */
  return `<button class="role-tg ${p ? 'is-prof' : 'is-el'}" data-action="swRole" aria-label="${p ? 'Passer en mode élève' : 'Passer en mode prof'}" title="${p ? 'Passer en mode élève' : 'Passer en mode prof (code)'}"><span class="rt-a">${p ? '🧒' : '🧑‍🏫'}</span><span class="rt-txt">${p ? 'Passer en mode élève' : 'Mode prof'}</span></button>`;
}
function setTop(main, sub, right = ''){ const m = !ROOT.role ? '' : isProf() ? '🧑‍🏫 Mode prof' : '🧒 Mode élève';
  $('#tb-main').textContent = main; $('#tb-sub').textContent = [m, sub].filter(Boolean).join(' · '); $('#tb-right').innerHTML = right + roleSwitch(); }
function go(view, o = {}, sansHisto){ const avant = UI.view + '|' + UI.key; Object.assign(UI, o); UI.view = view;
  /* le carnet ouvert est retenu : on y revient après être passé par BadSitu ou le nuage */
  const cur = view === 'carnet' ? UI.key : view === 'home' ? null : ROOT.cur; if (cur !== ROOT.cur) { ROOT.cur = cur; save(); }
  render(); window.scrollTo(0, 0); if (!sansHisto && avant !== UI.view + '|' + UI.key) histo(); }
/* bouton ou geste « retour » de la tablette : revient à l'écran précédent de l'appli au lieu de la quitter */
const histo = () => { try { history.pushState({ v:UI.view, key:UI.key, tab:TAB.cur }, ''); } catch(e){} };
addEventListener('popstate', e => { const st = e.state; if (!st || !ROOT.role) return; stopScan(); closeModal();
  if (st.tab && st.tab !== TAB.cur) showTab(st.tab, false, true);
  if (st.tab === 'carnet' || !st.tab) go(ROOT.carnets[st.key] || !['carnet', 'elo'].includes(st.v) ? st.v : 'home', { key:st.key }, true); });

function render(){
  stopScan(); clearInterval(qrTimer);
  const m = $('#main'); let v = UI.view;
  if (isProf()) try { primesObservateurs(); } catch(e){ console.warn(e); }
  if (!ROOT.role) { setTop(CFG.name, CFG.sub); m.innerHTML = viewRole(); renderTabs(); return; }
  const prof = isProf();
  const elViews = ['home', 'carnet', 'elo', 'send', 'receive'], profViews = ['home', 'carnet', 'elo', 'pRecup', 'pCycle', 'pReglages', 'pClasses', 'pSeances', 'pSeance'];
  if (!(prof ? profViews : elViews).includes(v)) v = UI.view = 'home';
  if ((v === 'carnet' || v === 'elo') && !curCarnet()) v = UI.view = 'home';
  const C = curCarnet(), retour = icoBtn('↩', 'Retour à la fiche', 'data-action="go" data-view="carnet"');
  if (v === 'home') { setTop(CFG.name, prof ? 'Espace enseignant' : 'Touche ton prénom'); m.innerHTML = prof ? viewProfHome() : viewHomeEleve(); }
  else if (v === 'carnet') { setTop((prof ? '📋 ' : '📒 ') + C.n, (C.c ? C.c + ' · ' : '') + (prof ? 'Fiche de l\'élève' : 'Ma fiche'), homeBtn()); m.innerHTML = viewFiche(C); }
  else if (v === 'elo') { setTop('🏆 ' + C.n, prof ? 'Matchs Elobad de l\'élève' : 'Ma fiche Elobad', retour); m.innerHTML = viewElo(C); }
  else if (v === 'send') { setTop('📤 Envoyer au prof', 'QR à scanner par l\'enseignant', retour); m.innerHTML = `<div class="card"><div id="qr-area"></div></div>`; afterSend(); }
  else if (v === 'receive') { setTop('📷 Recevoir', 'État du cycle ou retour du prof', homeBtn()); m.innerHTML = `<div class="card"><p class="muted">Scanne le QR affiché par ton prof (📲 État du cycle) : le groupe, les observations, les matchs Elobad et les retours du prof arrivent sur la tablette.</p></div><div id="scan-area"></div>`; afterReceive(); }
  else if (v === 'pRecup') { setTop('📥 Récupérer les fiches', 'QR des tablettes élèves', homeBtn()); m.innerHTML = `<div class="card"><p class="muted">Scanne les QR des tablettes élèves les uns après les autres : fiches (📤 sous une situation) et observations du nuage de points (📤 Envoyer dans le nuage).</p><div id="recup-list"></div></div><div id="scan-area"></div>`; afterRecup(); }
  else if (v === 'pCycle') { setTop('📲 État du cycle', 'Pour les tablettes élèves (sans les notes de pertinence)', homeBtn()); m.innerHTML = viewCycle(); afterCycle(); }
  else if (v === 'pReglages') { setTop('⚙️ Réglages', '', homeBtn()); m.innerHTML = viewReglages(); }
  else if (v === 'pSeances') { setTop('📅 Cycle', groupeActif() ? 'Groupe ' + groupeActif() + ' · leçons, appel, Elobad, BadSitu' : '', homeBtn()); m.innerHTML = viewSeances(); }
  else if (v === 'pSeance') { const S = seanceCour(); if (!S) { UI.view = 'pSeances'; return render(); }
    setTop(`📅 Leçon ${S.num} / ${nbLecons(S.g)}${S.d ? ' · ' + fdate(S.d) : ''}`, 'Groupe ' + S.g, icoBtn('↩', 'Tout le cycle', 'data-action="go" data-view="pSeances"')); m.innerHTML = viewSeance(S); }
  else if (v === 'pClasses') { setTop('👥 Groupes', 'Importés une fois, valables partout (fiches, nuage de points, BadSitu, Elobad)', homeBtn()); m.innerHTML = viewClasses(); }
  renderTabs();
}

function viewRole(){
  return `<div class="home"><img class="home-logo" src="icons/icon-512.png" alt="">
    <div class="sec-head center-head"><div class="sec-title">${esc(CFG.name)}</div><div class="sec-sub">${esc(CFG.sub)}</div></div>
    <div class="home-grid two"><button class="home-btn prof" data-action="setRole" data-r="prof" aria-label="Tablette enseignant"><span class="ico">🧑‍🏫</span>Enseignant</button>
    <button class="home-btn saisie" data-action="setRole" data-r="eleve" aria-label="Tablette élève"><span class="ico">🧒</span>Élève</button></div></div>`;
}
const openPdfBtn = (t = '📂 Ouvrir mon PDF') => `<label class="btn keep-txt">${t}<input type="file" accept=".pdf,application/pdf,.json,application/json" hidden data-action="importTravaux"></label>`;
/* Journal des séances d'une situation : date (S.real) + réussite, résultat, remarque (S.journal[date]) */
const REUSSITE = [{ e:'😕', t:'Pas réussi' }, { e:'🙂', t:'À moitié' }, { e:'😀', t:'Réussi' }, { e:'🤩', t:'Très bien réussi' }];
function journalHtml(S){
  if (!(S.real || []).length) return '';
  const J = S.journal || {};
  return `<div class="journal">${S.real.slice().reverse().map(d => { const e = J[d] || {}, R = REUSSITE[e.r];
    return `<div class="jr"><span class="jr-d">${fdate(d)}</span>${R ? `<span class="jr-r" title="${R.t}">${R.e} ${R.t}</span>` : ''}${e.res ? `<span class="tag">${esc(e.res)}</span>` : ''}${e.t ? `<span class="jr-t">${esc(e.t)}</span>` : ''}</div>`; }).join('')}</div>`;
}
const grpChips = () => { const cls = classes(), c = groupeActif();
  return cls.length > 1 ? `<div class="chips">${cls.map(x => `<button class="chip ${x === c ? 'on' : ''}" data-action="pickCls" data-c="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''; };

/* ---------------- Élève : la classe (Prénom + initiale) ---------------- */
function viewHomeEleve(){
  const c = groupeActif(), list = c ? eleves(c) : [], lab = courts(list);
  const ord = list.map((n, i) => [n, lab[i]]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  const recent = Object.values(ROOT.carnets).sort((a, b) => b.u - a.u).slice(0, 8);
  const recevoir = (cls = '') => `<button class="btn keep-txt ${cls}" data-action="go" data-view="receive">📷 Recevoir l'état du cycle</button>`;
  return `<div class="wide">
    ${list.length ? `<div class="card"><div class="card-h"><h2>🏸 Touche ton prénom</h2>${grpChips()}</div>
      <div class="names big">${ord.map(([n, l]) => `<button class="name-btn" data-action="openMe" data-c="${esc(c)}" data-n="${esc(n)}">${esc(l)}</button>`).join('')}</div>
      <div class="btn-row"><button class="btn keep-txt" data-action="addMe" data-c="${esc(c)}">➕ Je ne suis pas dans la liste</button>${recevoir()}</div></div>`
    : `<div class="card"><h2>🏫 En classe</h2><p>Pas encore de groupe sur cette tablette : ton prof l'envoie par QR code (📲 État du cycle).</p><div class="btn-row">${recevoir('primary')}</div></div>`}
    <div class="card maison"><h2>🏠 À la maison</h2>
      <p>1. Télécharge sur Pronote le PDF de ta classe. 2. Touche le bouton ci-dessous et choisis ce PDF. 3. Touche ta tuile : tes données reviennent (besoins, observations, situations, matchs).</p>
      <div class="btn-row"><label class="btn primary keep-txt big-maison">📥 Charger le PDF de la classe<input type="file" accept=".pdf,application/pdf,.json,application/json" hidden data-action="importTravaux"></label></div></div>
    ${!list.length && recent.length ? `<div class="card"><h3>Fiches de la tablette</h3><div class="names">${recent.map(C => `<button class="name-btn has" data-action="openMe" data-c="${esc(C.c)}" data-n="${esc(C.n)}">${esc(C.n)}</button>`).join('')}</div></div>` : ''}</div>`;
}

/* ---------------- Fiche de l'élève (élève et enseignant) ---------------- */
function kpiRow(st, O){
  if (O) st = Object.assign({}, st, { esp:Math.round(O.reduce((t, o) => t + stats(o.sh).esp, 0) / Math.max(1, O.length)) });
  return `<div class="kpis"><div class="kpi"><b>${st.n}</b><span>🏸 frappes</span></div><div class="kpi"><b>${st.esp}%</b><span>📐 espace${O ? ' (moyenne des matchs)' : ' valorisé'}</span></div>
    <div class="kpi"><b>${pct(st.A, st.n)}%</b><span>↘ offensif</span></div><div class="kpi"><b>${pct(st.out + st.net, st.n)}%</b><span>✖ fautes directes</span></div></div>`;
}
/* situation(s) écrite(s) dans BadSitu mais pas encore enregistrée(s) dans la fiche (l'élève doit l'enregistrer lui-même) */
const enAttente = C => autoJoin(C, true) > 0;
/* l'élève enregistre (bouton « 💾 Enregistrer » de BadSitu ou de sa fiche) : TOUTES ses situations de la séance BadSitu
   (la première et celles ajoutées par « ➕ Ajouter une nouvelle situation ») entrent ou se mettent à jour dans sa fiche,
   avec son paragraphe « Pourquoi ce choix ? ». Écrire dans BadSitu ne suffit pas : rien n'entre sans cet enregistrement.
   essai = true : on compte seulement ce qui changerait. */
function autoJoin(C, essai){
  if (isProf() || !C || !C.bsOpen) return 0;
  const st = bsState();
  if (!st || !Array.isArray(st.situations) || normName(st.meta && st.meta.studentName) !== normName(C.n)) return 0;
  const why = String((st.meta && st.meta.themeWhy) || '').trim(), cur = st.currentSituationIndex || 0;
  let n = 0, m = 0;
  st.situations.forEach((s, i) => {
    if (bsVide(s)) return;
    const tag = s._bqd || (s.ajoutee ? 'new' : i === cur ? C.bsOpen : null);   // situation prise dans la banque : celle en cours
    if (!tag || tag === 'voir') return;
    const data = propre(s); delete data.ajoutee; if (why) data.why = why;
    if (tag === 'new') { if (C.sits.some(x => memeSit(x.data, data))) return; n++; if (essai) return;
      const S = { id:newId(), data, d:new Date().toISOString(), u:Date.now(), env:null, real:[], journal:{}, prof:{} };
      C.sits.push(S); s._bqd = S.id; if (i === cur) C.bsOpen = S.id; return; }
    const S = sitOf(C, tag); if (!S || memeSit(S.data, data)) return; m++; if (essai) return;
    S.data = data; S.u = Date.now(); S.env = null;
  });
  if (essai || !(n + m)) return n + m;
  if (why) C.why = why;
  C.u = Date.now(); save(); try { ecrire(MOD.badsitu.cle, st); } catch(e){}
  setTimeout(() => toast(n ? `📎 ${n > 1 ? n + ' situations enregistrées' : 'Ta situation est enregistrée'} dans ta fiche` : '📎 Ta fiche est mise à jour'), 50);
  return n + m;
}
/* bouton « J'ai fini » de BadSitu (pont.js) */
/* « ✕ Annuler » dans BadSitu : rien n'entre dans la fiche, le brouillon d'une nouvelle situation est retiré de BadSitu */
window.annulerSituation = function(){
  const C = curCarnet(), st = bsState();
  if (st && Array.isArray(st.situations)) { const i = st.currentSituationIndex || 0, s = st.situations[i];
    /* les brouillons (nouvelle situation et situations ajoutées) sont retirés, les situations déjà rangées reprennent leur version enregistrée */
    st.situations = st.situations.filter(x => x && x._bqd !== 'new' && !(x.ajoutee && !x._bqd))
      .map(x => C && x._bqd && sitOf(C, x._bqd) ? Object.assign(propre(sitOf(C, x._bqd).data), { _bqd:x._bqd }) : x);
    if (!st.situations.length) st.situations.push(bsEmpty());
    st.currentSituationIndex = Math.min(i, st.situations.length - 1);
    try { ecrire(MOD.badsitu.cle, st); } catch(e){} }
  if (C) { C.bsOpen = null; save(); }
  staleMod('badsitu'); UI.view = C ? 'carnet' : 'home'; retourFiche(); toast('Situation abandonnée : rien n\'a changé dans ta fiche');
};
window.finSituation = function(){ const C = curCarnet(); if (C) autoJoin(C); UI.view = C ? 'carnet' : 'home'; retourFiche(); };
/* retour du module vers la fiche : on dépile l'historique (le geste « retour » ne renvoie pas dans BadSitu) */
function retourFiche(){
  if (TAB.cur !== 'carnet' && history.state && history.state.tab === TAB.cur) history.back();
  else if (TAB.cur !== 'carnet') showTab('carnet'); else render();
}
function sitBloc(C, S, prof){
  const P = S.prof || {};
  const etat = !P.d ? (S.env ? `📤 rendue le ${fdate(S.env)}${prof ? ' · à corriger' : ' · le prof va la regarder'}` : prof ? '✎ à corriger' : '✎ pas encore rendue')
    : P.nouv ? '🆕 modifiée depuis le retour' : `✓ retour du prof le ${fdate(P.d)}`;
  const p = prof && P.pert ? PERT.find(x => x.v === P.pert) : null;
  const b = (act, txt, cls = '') => `<button class="btn keep-txt ${cls}" data-action="${act}" data-id="${S.id}">${txt}</button>`;
  let h = `<div class="sit-bloc ${!P.d || P.nouv ? 'todo' : ''}">${sitCard(S.data, `${fdate(S.d)} · ${etat}${p ? ` · <span class="pert-badge" style="background:${p.c}">${esc(p.nom)}</span>` : ''}`)}`;
  if (!prof) {
    h += (P.d ? `<div class="corr"><b>🧑‍🏫 Retour du prof :</b><br>${P.corr ? esc(P.corr).replace(/\n/g, '<br>') : 'Situation validée, à toi de jouer !'}</div>` : '')
      + `<div class="btn-row">${b('openSit', '▶ Ouvrir dans BadSitu', 'primary')}${b('delSit', '🗑 Supprimer', 'red')}${P.sitc ? b('openSitc', '👁 Version corrigée par le prof') : ''}${b('pdf', '📄 Rendre sur Pronote (PDF)', 'orange')}${b('send', '📤 Par QR')}${b('realise', '✅ Noter une séance', 'green')}</div>${journalHtml(S)}`;
  } else {
    const bsc = bsCurrent(), joint = bsc && bsc._bqd === S.id && !bsVide(bsc) && !memeSit(bsc, S.data) && !memeSit(bsc, P.sitc);
    h += `<div class="btn-row">${b('profOpenSit', '👁 Voir / corriger dans BadSitu', 'primary')}${b('delSit', '🗑 Supprimer', 'red')}${joint ? b('profJoinSit', `📎 Joindre ma version corrigée`) : ''}${P.sitc ? b('profDropSitc', '✕ Retirer la version corrigée') : ''}</div>
      ${P.sitc ? sitCard(P.sitc, '✎ Version corrigée jointe') : ''}
      <label class="lbl">Corrections et conseils (vus par l'élève)</label><textarea class="corr-in" data-id="${S.id}" rows="3" placeholder="Ex. Ajoute une zone cible au fond, 10 volants par série…">${esc(P.corr || '')}</textarea>
      <label class="lbl">Pertinence de la situation <span class="muted">· ne s'affiche jamais chez l'élève</span></label>
      <div class="pert-row">${PERT.map(x => `<button class="pert-btn ${P.pert === x.v ? 'on' : ''}" style="--pc:${x.c}" data-action="setPert" data-id="${S.id}" data-v="${x.v}">${esc(x.nom)}</button>`).join('')}</div>
      <div class="btn-row">${b('saveRetour', '✓ Enregistrer mon retour', 'primary')}${P.d ? `<span class="muted">Enregistré le ${fdateH(P.d)}</span>` : ''}</div>
      ${(S.real || []).length ? `<p><b>Séances de l'élève</b></p>${journalHtml(S)}` : ''}`;
  }
  return h + '</div>';
}
function viewFiche(C){
  const prof = isProf(), O = obsOf(C), st = stats(O.flatMap(o => o.sh)), sug = suggestions(st), E = eloOf(C);
  const T = (ico, nom, act, cls = '') => `<button class="tile ${cls}" ${act}><span class="ico">${ico}</span><span>${nom}</span></button>`;
  const tiles = `<div class="tiles">
    ${T('🔍', prof ? 'Observer au nuage de points' : 'Me faire observer', 'data-action="observer"', 't-nuage')}
    ${T('✏️', 'Nouvelle situation dans BadSitu', 'data-action="newSit"', 't-badsitu' + (!prof && !C.bes.filter(id => besoinTxt(C, id)).length ? ' locked' : ''))}
    ${T('🏆', prof ? 'Ses matchs Elobad' : 'Ma fiche Elobad', 'data-action="go" data-view="elo"', 't-elobad')}
    ${prof ? T('🔀', 'Rattacher à un autre élève', `data-action="ranger" data-c="${esc(C.c)}" data-n="${esc(C.n)}"`, 't-gris') + T('🗑', 'Supprimer la fiche', 'data-action="delFiche"', 't-rouge') : T('👥', 'Changer d\'élève', 'data-action="go" data-view="home"', 't-gris')}</div>`;
  const B = C.bes.filter(id => besoinTxt(C, id));
  const besC = `<section class="card f-bes"><h2>🧭 Mes besoins</h2>
    ${B.length ? B.map(id => `<div class="prio-box ${id === C.prio ? '' : 'second'}">${prof || id === C.prio ? '' : `<button class="nb-star" data-action="prioNeed" data-id="${id}" title="Rendre prioritaire">☆</button>`}${id === C.prio ? '★' : prof ? '☆' : ''} <b>${esc(besoinTxt(C, id))}</b><small>${esc((FAM[besoinFam(C, id)] || { nom:'Autre' }).nom)}${id === C.prio && B.length > 1 ? ' · prioritaire' : ''}</small>${prof ? '' : `<span class="nb-act"><button class="btn green keep-txt" data-action="doneNeed" data-id="${id}" title="J'ai progressé : je n'ai plus ce besoin">🏅 J'ai progressé</button><button class="btn keep-txt" data-action="dropNeed" data-id="${id}" title="Supprimer ce besoin (choisi par erreur)">✕ Supprimer</button></span>`}</div>`).join('')
        + (C.ref ? `<p class="muted">Choisi${B.length > 1 ? 's' : ''} le ${fdate(C.ref)}</p>` : '')
      : `<p>${prof ? 'Pas encore de besoin choisi.' : 'Identifie un ou deux besoins à travailler.'}</p>`}
    ${sug.length ? `<p class="muted">Le nuage de points repère : ${sug.slice(0, 4).map(id => esc(besoinTxt(C, id))).join(' · ')}</p>` : ''}
    ${(C.depasses || []).length ? `<div class="depasses"><b>🏅 Besoins dépassés</b>${C.depasses.map(x => `<span class="dep">✓ ${esc(x.txt)} <small>le ${fdate(x.d)}</small></span>`).join('')}</div>` : ''}
    ${prof ? '' : `<div class="btn-row"><button class="btn primary keep-txt" data-action="needs">🧭 ${B.length ? 'Changer' : 'Choisir'} mes besoins</button></div>`}</section>`;
  const att = enAttente(C) ? `<div class="attente"><b>⚠️ Ce que tu as écrit dans BadSitu n'est pas encore enregistré.</b><span>Elle ne compte pas tant que tu ne l'as pas enregistrée dans ta fiche.</span>
      <div class="btn-row"><button class="btn primary keep-txt" data-action="saveBs">💾 Enregistrer dans ma fiche</button><button class="btn keep-txt" data-action="tab" data-k="badsitu">✏️ Continuer dans BadSitu</button></div></div>` : '';
  const sitsC = `<section class="card f-sit"><h2>✏️ Mes situations ${C.sits.length ? `<small>${C.sits.length}</small>` : ''}</h2>${att}
    ${prof ? '' : `<div class="btn-row"><button class="btn primary keep-txt" data-action="newSit">✏️ Utiliser BadSitu pour créer une situation</button><button class="btn green keep-txt" data-action="ficheSave" ${C.sits.length || enAttente(C) ? '' : 'disabled'}>💾 Enregistrer ma fiche</button></div>
      <p class="muted">« Enregistrer ma fiche » range tes situations dans ta fiche et prépare le PDF à rendre sur Pronote.</p>`}
    ${C.sits.length ? C.sits.slice().reverse().map(S => sitBloc(C, S, prof)).join('') : `<p class="muted">${prof ? 'Pas encore de situation reçue.' : 'Écris dans BadSitu une situation qui travaille ton besoin.'}</p>`}
    ${prof ? `<div class="btn-row"><button class="btn keep-txt" data-action="newSit">➕ Nouvelle situation</button></div>` : ''}</section>`;
  const obsC = `<section class="card f-obs"><h2>🔍 Mon nuage de points ${O.length ? `<small>${O.length}</small>` : ''}</h2>
    ${O.length ? `${kpiRow(st, O)}<div class="obs-grid">${O.slice().reverse().map(obsFig).join('')}</div>${obsLegende}${progres(C, O)}`
      : `<p class="muted">${prof ? 'Aucune observation de cet élève sur cette tablette.' : 'Pas encore d\'observation : touche « Me faire observer » avant ton match ; ton observateur met son nom et touche le terrain là où tes volants arrivent.'}</p>`}</section>`;
  const eloC = `<section class="card f-elo"><h2>🏆 Elobad</h2>${E ? eloKpis(E) + matchsHtml(E.M) : '<p class="muted">Pas encore de match.</p>'}
    <div class="btn-row"><button class="btn keep-txt" data-action="go" data-view="elo">🏆 ${prof ? 'Tous ses' : 'Tous mes'} matchs</button>${prof ? modLink('elobad', '▶ Lancer un match') : ''}</div></section>`;
  /* élève (demande de Quentin) : il part de son nuage de points, identifie ses besoins en dessous, et seulement
     ensuite crée sa situation ; Elobad ne s'ouvre que par la tuile « Ma fiche Elobad » */
  if (!prof) {
    const etape = (n, html) => html.replace('<h2>', `<h2><span class="etape">${n}</span>`);
    const sitsE = B.length ? sitsC : `<section class="card f-sit locked-card"><h2><span class="etape">3</span>✏️ Mes situations</h2><p>🔒 Identifie d'abord tes besoins (étape 2) : ensuite tu pourras créer ta situation dans BadSitu.</p></section>`;
    return `<div class="fiche eleve-flow">${tiles}${etape(1, obsC)}${etape(2, besC)}${B.length ? etape(3, sitsE) : sitsE}</div>`;
  }
  return `<div class="fiche">${C.aRanger ? '<p class="warn">⚠️ Nom inconnu dans tes groupes : rattache ce travail au bon élève.</p>' : ''}${tiles}
    <div class="fiche-grid"><div class="col">${besC}${sitsC}</div><div class="col">${obsC}${eloC}</div></div></div>`;
}
function viewElo(C){
  const E = eloOf(C);
  return `<div class="wide"><div class="card">${E ? `<h2>🏆 Groupe ${esc(E.cls)}</h2>${eloKpis(E)}${matchsHtml(E.M)}`
    : `<p>Aucun match Elobad pour ${esc(C.n)} sur cette tablette.</p><p class="muted">Les matchs se jouent sur la tablette du prof ; il les envoie aux tablettes avec 📲 l'état du cycle.</p>`}
    <div class="btn-row"><button class="btn keep-txt" data-action="go" data-view="carnet">↩ Retour à la fiche</button></div></div></div>`;
}
/* avant / après le choix du besoin prioritaire : { na, nb, fb (frappes après), focus, rows:[[clé, avant, après]] } */
function progData(C, O){
  if (!C.ref) return null;
  const ref = Date.parse(C.ref), av = O.filter(o => Date.parse(o.d) < ref), ap = O.filter(o => Date.parse(o.d) >= ref);
  if (!ap.length || !av.length) return null;
  const moy = L => Math.round(L.reduce((t, o) => t + stats(o.sh).esp, 0) / L.length);
  const A = Object.assign(stats(av.flatMap(o => o.sh)), { espM:moy(av) }), B = Object.assign(stats(ap.flatMap(o => o.sh)), { espM:moy(ap) });
  const focus = besoinInd(C.prio), keys = [...new Set([focus, 'espace', 'offensif', 'fautes', 'points'].filter(Boolean))];
  return { na:av.length, nb:ap.length, fb:B.n, focus, rows:keys.map(k => [k, IND[k].v(A), IND[k].v(B)]) };
}
function progres(C, O){
  const P = progData(C, O); if (!P) return '';
  const row = ([k, a, b]) => { const I = IND[k]; if (!I) return ''; const d = b - a, good = !d ? '' : d * I.s > 0 ? 'up' : 'down';
    return `<tr class="${k === P.focus ? 'focus' : ''}"><td>${k === P.focus ? '★ ' : ''}${esc(I.nom)}</td><td>${a} %</td><td><b>${b} %</b></td>
      <td class="dl ${good}">${(d > 0 ? '+' : '') + d}${good === 'up' ? ' ▲' : good === 'down' ? ' ▼' : ''}</td></tr>`; };
  return `<h3>📈 Progrès depuis le choix du besoin (${fdate(C.ref)})</h3><table class="prog"><thead><tr><th></th><th>Avant<small>${P.na} obs.</small></th><th>Après<small>${P.nb} obs.</small></th><th></th></tr></thead>
    <tbody>${P.rows.map(row).join('')}</tbody></table>
    ${P.fb < CFG.minFrappes ? `<p class="warn">⚠️ ${P.fb} frappes observées depuis le choix : continuer d'observer pour un résultat fiable.</p>` : ''}`;
}
/* choix des besoins : un ou deux dans le panel (ou « Autre »), ★ = prioritaire */
function needsModal(C){
  let sel = C.bes.filter(id => besoinTxt(C, id)), prio = C.prio, autres = (C.autres || []).slice();
  const sug = suggestions(stats(obsOf(C).flatMap(o => o.sh)));
  const m = modal(`<h2>🧭 Mes besoins <small class="muted">${MAXB > 1 ? 'un ou deux · touche l\'étoile ☆ du prioritaire' : 'un seul besoin à la fois'}</small></h2><div id="nd-body"></div>
    <div class="btn-row spread nd-foot"><button class="btn ghost" data-x>Annuler</button><button class="btn primary keep-txt" data-ok>✓ Valider</button></div>`, { wide:true });
  const chip = (id, txt) => `<button class="need-chip ${sel.includes(id) ? 'on' : ''} ${prio === id && sel.includes(id) ? 'prio' : ''} ${sug.includes(id) ? 'sug' : ''}" data-nd="${id}">
      <span>${esc(txt)}</span>${sug.includes(id) ? '<em>repéré par le nuage</em>' : ''}${sel.includes(id) ? `<i data-star="${id}" title="Prioritaire">${prio === id ? '★' : '☆'}</i><b class="nd-x" data-unsel="${id}" title="Retirer">✕</b>` : ''}</button>`;
  const draw = () => { m.querySelector('#nd-body').innerHTML = `<p class="nd-cnt">${sel.length} / ${MAXB} choisi${sel.length > 1 ? 's' : ''}${sel.length >= MAXB ? (MAXB > 1 ? ' · touche ✕ pour en retirer un et en choisir un autre' : ' · touche un autre besoin pour changer') : ''}</p>
    ${Object.entries(FAM).map(([k, F]) => `<div class="fam-blk"><h3>${F.ico} ${esc(F.nom)}</h3><div class="need-list">${CFG.besoins.filter(b => b.fam === k).map(b => chip(b.id, b.txt)).join('')}</div></div>`).join('')}
    <div class="fam-blk"><h3>✍️ Autre</h3><div class="need-list">${autres.map(b => chip(b.id, b.txt)).join('')}</div>
      <div class="maison-row"><input id="nd-autre" placeholder="Écris ton besoin…" autocomplete="off"><button class="btn keep-txt" data-autre>➕ Autre</button></div></div>`; };
  const tg = id => { const i = sel.indexOf(id);
    if (i >= 0) { sel.splice(i, 1); if (prio === id) prio = sel[0] || null; }
    else { if (sel.length >= MAXB) { if (MAXB > 1) return toast(`${MAXB} besoins au plus : touche ✕ sur un besoin pour l'enlever`, 3500); sel.length = 0; } sel.push(id); if (!prio || !sel.includes(prio)) prio = id; }
    draw(); };
  m.addEventListener('click', e => {
    const st = e.target.closest('[data-star]'); if (st) { prio = st.dataset.star; return draw(); }
    const un = e.target.closest('[data-unsel]'); if (un) { const id = un.dataset.unsel; sel = sel.filter(x => x !== id); if (prio === id) prio = sel[0] || null; autres = autres.filter(a => a.id !== id); return draw(); }
    const c = e.target.closest('[data-nd]'); if (c) return tg(c.dataset.nd);
    if (e.target.closest('[data-autre]')) { const t = ($('#nd-autre').value || '').trim(); if (!t) return toast('Écris ton besoin');
      if (sel.length >= MAXB) { if (MAXB > 1) return toast(`${MAXB} besoins au plus : enlève-en un d'abord`); sel.length = 0; }
      const id = 'x' + rnd(4); autres.push({ id, txt:t }); tg(id); return; }
    if (e.target.closest('[data-x]')) return closeModal();
    if (e.target.closest('[data-ok]')) {
      C.bes = sel; C.autres = autres.filter(a => sel.includes(a.id)); C.prio = sel.includes(prio) ? prio : sel[0] || null;
      if (!C.ref || C.refPrio !== C.prio) { C.ref = new Date().toISOString(); C.refPrio = C.prio; }
      C.bu = C.u = Date.now(); save(); closeModal(); render(); toast('✓ Besoins enregistrés'); }
  });
  draw();
}

/* ---------------- Élève : envoi au prof / réception ---------------- */
/* la note de pertinence n'est jamais dans un paquet : seuls corrections, version corrigée et date du retour voyagent */
const packCarnet = C => ({ c:C.c, n:C.n, bes:C.bes, depasses:C.depasses || [], supp:C.sitSupp || [], autres:C.autres, prio:C.prio, ref:C.ref, refPrio:C.refPrio, bu:C.bu || 0, u:C.u, d:new Date().toISOString(),
  sits:(C.sits || []).map(S => Object.assign({ id:S.id, data:S.data, d:S.d, u:S.u || 0, env:S.env || null, real:S.real || [], journal:S.journal || {} },
    S.prof && S.prof.d ? { pr:{ corr:S.prof.corr || '', sitc:S.prof.sitc || null, d:S.prof.d } } : {})) });
/* situations d'un paquet (les paquets d'avant la v2.0 n'en ont qu'une) */
function sitsDe(r){
  if (Array.isArray(r.sits)) return r.sits;
  if (r.sit && r.sit.data) return [{ id:sitId0(r.sit), data:r.sit.data, d:r.sit.d, u:r.u || 0, env:r.env || null, real:r.real || [], journal:r.journal || {},
    pr:r.pr || (r.pd ? { corr:r.corr || '', sitc:r.sitc || null, d:r.pd } : null) }];
  return [];
}
/* fusion d'un paquet dans une fiche ; cote 'prof' : garde corrections et notes du prof ; cote 'eleve' : reçoit les retours */
function mergeInto(C, r, cote){
  migre(C);
  if ((r.bu || r.u || 0) >= (C.bu || 0) && ((r.bes || []).length || (r.depasses || []).length || r.bu)) Object.assign(C, { bes:r.bes, depasses:r.depasses || C.depasses || [], autres:r.autres || [], prio:r.prio || null, ref:r.ref || null, refPrio:r.refPrio || r.prio || null, bu:r.bu || r.u || 0 });
  /* situations annulées par l'élève : retirées aussi chez le prof */
  if ((r.supp || []).length) { C.sits = C.sits.filter(S => !r.supp.includes(S.id)); C.sitSupp = [...new Set((C.sitSupp || []).concat(r.supp))];
    if (cote === 'prof') ROOT.sitSupp = [...new Set((ROOT.sitSupp || []).concat(r.supp))]; }
  const supp = new Set((ROOT.sitSupp || []).concat(C.sitSupp || []));
  sitsDe(r).forEach(x => {
    if (supp.has(x.id)) return;
    let S = sitOf(C, x.id);
    if (!S) { S = { id:x.id, data:x.data, d:x.d, u:x.u || 0, env:x.env || null, real:[], journal:{}, prof:{} }; C.sits.push(S); }
    else if ((x.u || 0) > (S.u || 0)) { const ch = !memeSit(S.data, x.data); Object.assign(S, { data:x.data, d:x.d, u:x.u, env:x.env || S.env }); if (ch && cote === 'prof' && S.prof && S.prof.d) S.prof.nouv = true; }
    else if (x.env && !S.env) S.env = x.env;
    S.real = [...new Set((S.real || []).concat(x.real || []))].sort(); S.journal = Object.assign({}, S.journal, x.journal);
    if (cote === 'eleve' && x.pr && (!S.prof || !S.prof.d || x.pr.d >= S.prof.d)) S.prof = { corr:x.pr.corr || '', sitc:x.pr.sitc || null, d:x.pr.d };
  });
  C.sits.sort((a, b) => String(a.d).localeCompare(String(b.d)));
  C.u = Math.max(C.u || 0, r.u || 0);
}
async function afterSend(){
  const C = curCarnet(), area = $('#qr-area'); if (!C || !area) return;
  const payload = await encodePacket({ t:'C', app:CFG.id, list:[packCarnet(C)], maison:dossierMaison(C) });
  area.innerHTML = '<div id="qr-show"></div><div class="btn-row center-row"><button class="btn green keep-txt" data-action="sentOk">✓ Le prof a scanné</button><button class="btn keep-txt" data-action="sendFile">💾 Envoyer en fichier</button></div>';
  showQRSeries(chunkQR(payload, 'C', 300), $('#qr-show'), `📤 ${esc(C.n)}`);
}
function afterReceive(){
  startScan($('#scan-area'), ['E', 'V'], async p => {
    if (p && p.t === 'E') { let n; try { n = recevoirEtat(p); } catch(e){ toast(e.message, 9000); console.warn(e); go('home'); return 'stop'; }
      toast(n >= 0 ? `✓ État du cycle reçu · groupe « ${p.g} »` : 'QR d\'une autre appli', 4000); }
    else { const n = mergeRetours(p); toast(n ? `✓ ${n} retour${n > 1 ? 's' : ''} du prof` : 'Aucune fiche de cette tablette dans ce QR'); }
    go(curCarnet() ? 'carnet' : 'home'); return 'stop'; });
}
function mergeRetours(p){
  if (!p || p.app !== CFG.id || !Array.isArray(p.list)) return 0;
  p.list.forEach(r => mergeInto(carnet(r.c, r.n), r, 'eleve'));
  save(); return p.list.length;
}
/* État du cycle (QR E du prof) : le groupe, les observations, la classe Elobad et ses matchs, les fiches avec les retours */
function recevoirEtat(p){
  if (!p || p.app !== CFG.id || !p.g) return -1;
  const g = p.g, nu = readLS(MOD.nuage.cle) || {}; nu.roster = nu.roster || {}; nu.obs = nu.obs || {};
  const L = (nu.roster[g] || []).map(x => typeof x === 'string' ? { n:x, s:'' } : x);
  (p.roster || []).forEach(([n, s, nom, prenom]) => { const e = L.find(y => normName(y.n) === normName(n)); if (e) { if (s) e.s = s; } else L.push({ n, s:s || '' });
    if (nom || prenom) ROOT.noms[normName(n)] = { nom:nom || '', prenom:prenom || '' }; });
  nu.roster[g] = L.sort((a, b) => a.n.localeCompare(b.n, 'fr'));
  ROOT.obsSupp = [...new Set((ROOT.obsSupp || []).concat(p.supp || []))]; ROOT.obsSupp.forEach(id => delete nu.obs[id]);
  (p.obs || []).forEach(a => { const o = unpackObs(a), cur = nu.obs[o.id]; if (ROOT.obsSupp.includes(o.id)) return; if (!cur || (o.u || 0) > (cur.u || 0)) nu.obs[o.id] = Object.assign(o, { s:cur ? cur.s || Date.now() : Date.now() }); });
  nu.seance = Object.assign({}, nu.seance || {}, { c:g, at:Date.now() });
  ecrire(MOD.nuage.cle, nu);
  if (p.elo && p.elo.cls) {
    const db = Object.assign({ classes:{}, matches:[], masteryAwards:[], activeClassId:null, adminPassword:ROOT.pin || '0000' }, readLS(MOD.elobad.cle) || {});
    /* la classe du prof remplace celle de la tablette (c'est le prof qui joue les matchs) */
    Object.values(db.classes).filter(k => k.id === p.elo.cls.id || normName(k.name) === normName(g)).forEach(k => { delete db.classes[k.id];
      db.matches = (db.matches || []).filter(m => m.classId !== k.id); db.masteryAwards = (db.masteryAwards || []).filter(a => a.classId !== k.id); });
    db.classes[p.elo.cls.id] = p.elo.cls; db.matches = (db.matches || []).concat(p.elo.m || []); db.masteryAwards = (db.masteryAwards || []).concat(p.elo.aw || []);
    db.activeClassId = p.elo.cls.id; ecrire(MOD.elobad.cle, db);
  }
  ROOT.sitSupp = [...new Set((ROOT.sitSupp || []).concat(p.sitSupp || []))];
  Object.values(ROOT.carnets).forEach(C => { C.sits = (C.sits || []).filter(S => !ROOT.sitSupp.includes(S.id)); });
  (p.carnets || []).forEach(r => mergeInto(carnet(r.c, r.n), r, 'eleve'));
  ROOT.groupe = g; save(); staleMod('nuage', 'elobad', 'badsitu');
  return (p.carnets || []).length;
}
/* observations : même format compact que le nuage de points */
const packObs = o => [o.id, o.j, o.o, o.c, o.k, o.d, o.u, o.sh.map(s => [Math.round(s.x), Math.round(s.y), s.t, s.p ? 1 : 0, s.f || 0, s.a ?? 0, s.h ?? null]), o.fin || 0, o.sc || null, o.adv || ''];
const unpackObs = a => Object.assign({ id:a[0], j:a[1], o:a[2], c:a[3], k:a[4], d:a[5], u:a[6], sh:a[7].map(s => ({ x:s[0], y:s[1], t:s[2], p:s[3], f:s[4], a:s[5], h:s[6] })) },
  a[8] ? { fin:a[8] } : {}, a[9] ? { sc:a[9] } : {}, a[10] ? { adv:a[10] } : {});

/* ---------------- Listes de classe : un seul import pour tout ----------------
   Fichier Excel ou CSV (export Pronote « Élève », ou colonnes Nom, Prénom, Sexe, Classe).
   La liste est écrite dans le nuage de points (choix joueur / observateur, carnets) ET dans Elobad
   (une classe Elobad par classe, élèves à 100 ELO ; les élèves déjà présents gardent leur ELO). */
function splitNom(raw){
  const w = String(raw || '').trim().split(/\s+/).filter(Boolean);
  let k = 0; while (k < w.length - 1 && w[k] === w[k].toUpperCase() && /\p{L}/u.test(w[k])) k++;
  if (k === 0) k = 1;
  return { nom:capName(w.slice(0, k).join(' ')), prenom:capName(w.slice(k).join(' ')) };
}
function parseClasse(rows){
  const N = v => normName(String(v ?? '')).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  let hi = -1, h = [];
  for (let i = 0; i < Math.min(10, rows.length); i++) { const r = rows[i].map(N);
    if (r.some(x => /^(nom|prenom|eleve|eleves|nom prenom|nom et prenom|nom complet|identite|classe|sexe|genre)$/.test(x))) { hi = i; h = r; break; } }
  const ix = re => h.findIndex(x => re.test(x));
  const iFull = ix(/^(eleve|eleves|nom prenom|nom et prenom|nom complet|identite)$/), iNom = ix(/^nom( de famille)?$/), iPre = ix(/^prenom/), iCls = ix(/^(classe|groupe|division)/), iSex = ix(/^(sexe|genre|sex|f g|g f|m f|f m)$/);
  const sx = v => { v = N(v); return /^(f|fille|feminin|femme|female)$/.test(v) ? 'F' : /^(g|m|h|garcon|masculin|homme|male)$/.test(v) ? 'G' : ''; };
  const out = [];
  rows.slice(hi + 1).forEach(r => { const t = k => String(r[k] ?? '').trim();
    let p;
    if (iNom >= 0 && iPre >= 0) p = { nom:capName(t(iNom)), prenom:capName(t(iPre)) };
    else if (iFull >= 0) p = splitNom(t(iFull));
    else if (iNom >= 0) p = splitNom(t(iNom));
    else { const cells = r.map(String).map(x => x.trim()).filter(x => x && !/^[\d\s\/.:-]+$/.test(x)); p = splitNom(cells.slice(0, 2).join(' ')); }
    const n = `${p.nom} ${p.prenom}`.trim(); if (!n || /^[\d\s]+$/.test(n)) return;
    out.push({ n, nom:p.nom, prenom:p.prenom, c:iCls >= 0 ? t(iCls) : '', s:iSex >= 0 ? sx(r[iSex]) : '' }); });
  return out;
}
function ecrireClasses(by){
  /* nuage de points */
  const nu = readLS(MOD.nuage.cle) || {}; nu.roster = nu.roster || {};
  /* Elobad */
  const elo = Object.assign({ classes:{}, matches:[], masteryAwards:[], activeClassId:null, adminPassword:'0000' }, readLS(MOD.elobad.cle) || {});
  const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let nb = 0;
  Object.entries(by).forEach(([c, L]) => {
    const cur = (nu.roster[c] || []).map(x => typeof x === 'string' ? { n:x, s:'' } : x);
    L.forEach(x => { if (x.nom || x.prenom) ROOT.noms[normName(x.n)] = { nom:x.nom || '', prenom:x.prenom || '' };
      const e = cur.find(y => normName(y.n) === normName(x.n)); if (e) { if (x.s) e.s = x.s; } else { cur.push({ n:x.n, s:x.s }); nb++; } });
    nu.roster[c] = cur.sort((a, b) => a.n.localeCompare(b.n, 'fr'));
    let ec = Object.values(elo.classes).find(k => normName(k.name) === normName(c));
    if (!ec) { const id = uid('c'); ec = elo.classes[id] = { id, name:c, createdAt:Date.now(), students:[] }; }
    L.forEach(x => { if (!ec.students.some(s => normName(s.nom + ' ' + s.prenom) === normName(x.n)))
      ec.students.push({ id:uid('s'), nom:x.nom, prenom:x.prenom, elo:100, mj:0, v:0, d:0, pf:0, pa:0, masteryElo:0, leaderWinStreak:0 }); });
    if (!elo.activeClassId) elo.activeClassId = ec.id;
  });
  ecrire(MOD.nuage.cle, nu); ecrire(MOD.elobad.cle, elo);
  save(); staleMod('nuage', 'elobad'); return nb;
}
/* ---------------- Résultats Elobad d'un autre appareil (sauvegarde JSON d'Elobad) ----------------
   Fusion dans le groupe choisi, sans rien effacer : les élèves sont retrouvés par leur nom,
   les matchs et maîtrises sont ajoutés, les points ELO gagnés ou perdus s'ajoutent à ceux du groupe.
   Un même fichier importé deux fois n'est compté qu'une fois (matchs repérés par leur identifiant). */
async function importEloResultats(f, groupe){
  let data; try { data = JSON.parse(await f.text()); } catch(e){ toast('⚠️ Fichier JSON illisible', 3500); return false; }
  if (!data || !data.classes || typeof data.classes !== 'object') { toast('⚠️ Ce n\'est pas une sauvegarde Elobad', 3500); return false; }
  const elo = Object.assign({ classes:{}, matches:[], masteryAwards:[], activeClassId:null, adminPassword:ROOT.pin || '0000' }, readLS(MOD.elobad.cle) || {});
  const nk = s => normName(s.nom + ' ' + s.prenom), nk2 = s => normName(s.prenom + ' ' + s.nom);
  let tgt = Object.values(elo.classes).find(k => normName(k.name) === normName(groupe));
  const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  if (!tgt) { const id = uid('c'); tgt = elo.classes[id] = { id, name:groupe, createdAt:Date.now(), students:[] }; }
  tgt.students = tgt.students || [];
  /* classe du fichier : celle qui a le plus d'élèves en commun avec le groupe (ou la seule) */
  const names = new Set(tgt.students.map(nk).concat((NUAGE().roster[groupe] || []).map(x => normName(x.n || x))));
  const src = Object.values(data.classes).map(k => ({ k, n:(k.students || []).filter(s => names.has(nk(s)) || names.has(nk2(s))).length }))
    .sort((a, b) => b.n - a.n || (b.k.students || []).length - (a.k.students || []).length)[0];
  if (!src) { toast('⚠️ Aucune classe dans ce fichier', 3500); return false; }
  const S = src.k, ms = (data.matches || []).filter(m => m.classId === S.id), aw = (data.masteryAwards || []).filter(a => a.classId === S.id);
  const known = new Set((elo.matches || []).map(m => m.id).concat((elo.masteryAwards || []).map(a => a.id)));
  const newM = ms.filter(m => !known.has(m.id)), newA = aw.filter(a => !known.has(a.id));
  if (!newM.length && !newA.length) { toast(ms.length ? '✓ Ces résultats sont déjà dans l\'appli' : '⚠️ Aucun match dans ce fichier pour ce groupe', 4000); return false; }
  const info = data.enregistrement ? ` du ${data.enregistrement.jour || data.enregistrement.date}` : '';
  if (!(await confirmBox('🏆 Importer les résultats Elobad', `Classe « ${esc(S.name)} »${esc(info)} : ${newM.length} match${newM.length > 1 ? 's' : ''}${newA.length ? ` et ${newA.length} maîtrise${newA.length > 1 ? 's' : ''}` : ''} ajoutés au groupe « ${esc(groupe)} ». Les points ELO s'ajoutent à ceux du groupe ; rien n'est effacé.`, 'Importer'))) return false;
  /* élèves : retrouvés par le nom, sinon ajoutés */
  const map = {}, nouveaux = []; let ajout = 0;
  (S.students || []).forEach(s => {
    let t = tgt.students.find(x => nk(x) === nk(s) || nk(x) === nk2(s));
    if (!t) { t = { id:uid('s'), nom:capName(s.nom || ''), prenom:capName(s.prenom || ''), elo:100, mj:0, v:0, d:0, pf:0, pa:0, masteryElo:0, leaderWinStreak:0 }; tgt.students.push(t); ajout++; nouveaux.push(`${t.nom} ${t.prenom}`.trim()); }
    map[s.id] = t.id;
    /* seule la part de ce fichier qui n'est pas encore là est ajoutée (import partiel ou complet) */
    const part = newM.length === ms.length && newA.length === aw.length;
    if (part) { t.elo = (t.elo || 100) + ((s.elo || 100) - 100); ['mj', 'v', 'd', 'pf', 'pa', 'masteryElo'].forEach(k => t[k] = (t[k] || 0) + (s[k] || 0)); t.leaderWinStreak = s.leaderWinStreak || t.leaderWinStreak || 0; }
  });
  /* import partiel (une partie déjà présente) : on rejoue seulement les nouveaux écarts ELO */
  if (!(newM.length === ms.length && newA.length === aw.length)) {
    newM.forEach(m => { const W = tgt.students.find(x => x.id === map[m.winnerId]), L = tgt.students.find(x => x.id === map[m.winnerId === m.playerAId ? m.playerBId : m.playerAId]);
      if (W) { W.elo += m.eloDeltaWinner || 0; W.mj++; W.v++; } if (L) { L.elo += m.eloDeltaLoser || 0; L.mj++; L.d++; } });
    newA.forEach(a => { const t = tgt.students.find(x => x.id === map[a.studentId]); if (t) { t.elo += a.elo || 0; t.masteryElo = (t.masteryElo || 0) + (a.elo || 0); } });
  }
  const re = id => id ? map[id] || id : id;
  elo.matches = (elo.matches || []).concat(newM.map(m => Object.assign({}, m, { classId:tgt.id, playerAId:re(m.playerAId), playerBId:re(m.playerBId), winnerId:re(m.winnerId), refereeId:re(m.refereeId), abandonId:re(m.abandonId) })));
  elo.masteryAwards = (elo.masteryAwards || []).concat(newA.map(a => Object.assign({}, a, { classId:tgt.id, studentId:re(a.studentId) })));
  /* maîtrises créées sur l'autre appareil : leur définition suit */
  if (S.settings && Array.isArray(S.settings.masteries)) { tgt.settings = tgt.settings || JSON.parse(JSON.stringify(S.settings)); tgt.settings.masteries = tgt.settings.masteries || [];
    S.settings.masteries.forEach(m => { if (!tgt.settings.masteries.some(x => x.id === m.id)) tgt.settings.masteries.push(m); }); }
  if (!elo.activeClassId) elo.activeClassId = tgt.id;
  ecrire(MOD.elobad.cle, elo); staleMod('elobad');
  /* élèves qui n'étaient pas dans le groupe : ajoutés aussi à la liste (carnet, nuage) */
  if (nouveaux.length) { const nu = readLS(MOD.nuage.cle) || {}; nu.roster = nu.roster || {}; const L = nu.roster[groupe] = nu.roster[groupe] || [];
    nouveaux.forEach(n => { if (!L.some(x => normName(x.n || x) === normName(n))) L.push({ n, s:'' }); }); L.sort((a, b) => String(a.n || a).localeCompare(String(b.n || b), 'fr'));
    ecrire(MOD.nuage.cle, nu); staleMod('nuage'); }
  toast(`✓ ${newM.length} match${newM.length > 1 ? 's' : ''} importé${newM.length > 1 ? 's' : ''} dans « ${groupe} »${ajout ? ` · ${ajout} élève${ajout > 1 ? 's' : ''} ajouté${ajout > 1 ? 's' : ''}` : ''}`, 4500);
  render(); return true;
}
function viewClasses(){
  const R = NUAGE().roster || {}, elo = readLS(MOD.elobad.cle) || { classes:{} }, cls = Object.keys(R).sort((a, b) => a.localeCompare(b, 'fr'));
  return `<div class="card"><h2>📥 Importer un groupe</h2><p>Export Pronote (liste d'élèves) ou fichier Excel / CSV avec les colonnes Nom, Prénom, Sexe. Un fichier = un groupe, que tu nommes (ex. « Vendredi ») : les élèves restent ensemble même s'ils viennent de plusieurs classes. Une seule fois : le groupe sert aux fiches des élèves, au nuage de points, à BadSitu et à Elobad.</p>
      <div class="btn-row"><label class="btn primary keep-txt">📥 Choisir le fichier<input type="file" accept=".xlsx,.xls,.ods,.csv,.txt" hidden data-action="importClasse"></label></div></div>
    <div class="card"><h2>👥 Groupes</h2>${cls.length ? `<table class="tbl suivi"><thead><tr><th>Groupe</th><th>Élèves</th><th>Elobad</th><th></th></tr></thead><tbody>
      ${cls.map(c => { const ec = Object.values(elo.classes || {}).find(k => normName(k.name) === normName(c));
        return `<tr class="${c === groupeActif() ? 'grp-on' : ''}"><td><button class="chip ${c === groupeActif() ? 'on' : ''}" data-action="pickCls" data-c="${esc(c)}">${c === groupeActif() ? '✓ ' : ''}${esc(c)}</button></td><td>${(R[c] || []).length}</td><td>${ec ? `✓ ${ec.students.length}` : '–'}</td><td><button class="btn primary keep-txt" data-action="editEleves" data-c="${esc(c)}">✎ Modifier les élèves</button><button class="btn keep-txt" data-action="syncCls" data-c="${esc(c)}">↻ Envoyer à Elobad</button><label class="btn keep-txt">🏆 Importer des résultats Elobad<input type="file" accept=".json,application/json" hidden data-action="importElo" data-c="${esc(c)}"></label>${icoBtn('✎', 'Renommer le groupe', `data-action="renCls" data-c="${esc(c)}"`)}${icoBtn('🗑', 'Supprimer le groupe', `data-action="delCls" data-c="${esc(c)}"`)}</td></tr>`; }).join('')}</tbody></table>`
      : '<p class="muted">Aucune liste pour le moment.</p>'}
      <p class="muted">✎ Renommer un groupe avec le nom d'un autre groupe les réunit (ex. 3 classes → « Vendredi »). « ✎ Modifier les élèves » : corriger un nom ou un prénom, fille / garçon, ajouter ou retirer un élève ; c'est fait partout (fiches, nuage de points, Elobad).</p></div>`;
}
/* ---------------- Modifier la liste d'un groupe (prof) ----------------
   Nom, prénom, fille / garçon, ajout, retrait : écrit dans le nuage (liste, observations), les fiches et Elobad (ELO et matchs gardés). */
function elevesModal(c){
  const db0 = readLS(MOD.elobad.cle);
  let L = (NUAGE().roster[c] || []).map(x => { const n = typeof x === 'string' ? x : x.n, p = nomPrenom(n, db0); return { old:n, nom:p.nom, prenom:p.prenom, s:x.s || '' }; });
  const m = modal(`<h2>✎ Élèves du groupe « ${esc(c)} »</h2><div id="ed-list"></div>
    <div class="btn-row"><button class="btn keep-txt" data-add>➕ Ajouter un élève</button></div>
    <div class="btn-row spread nd-foot"><button class="btn ghost" data-x>Annuler</button><button class="btn primary keep-txt" data-ok>✓ Enregistrer</button></div>`, { wide:true });
  const lire = () => m.querySelectorAll('.ed-row').forEach((r, i) => { L[i].nom = r.querySelector('.ed-nom').value.trim(); L[i].prenom = r.querySelector('.ed-pre').value.trim(); });
  const draw = () => { m.querySelector('#ed-list').innerHTML = `<div class="ed-h"><span>Nom</span><span>Prénom</span><span></span></div>` + L.map((x, i) => `<div class="ed-row ${x.del ? 'del' : ''}">
      <input class="ed-nom" value="${esc(x.nom)}" placeholder="Nom" ${x.del ? 'disabled' : ''}><input class="ed-pre" value="${esc(x.prenom)}" placeholder="Prénom" ${x.del ? 'disabled' : ''}>
      <span class="ed-b"><button class="sx-b ${x.s === 'F' ? 'on F' : ''}" data-s="F" data-i="${i}">F</button><button class="sx-b ${x.s === 'G' ? 'on G' : ''}" data-s="G" data-i="${i}">G</button>
      <button class="btn keep-txt ${x.del ? '' : 'red'}" data-del="${i}">${x.del ? '↩ Garder' : '🗑'}</button></span></div>`).join(''); };
  m.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.s) { lire(); const x = L[+t.dataset.i]; x.s = x.s === t.dataset.s ? '' : t.dataset.s; return draw(); }
    if (t.dataset.del != null) { lire(); const x = L[+t.dataset.del]; if (!x.old) L.splice(+t.dataset.del, 1); else x.del = !x.del; return draw(); }
    if (t.hasAttribute('data-add')) { lire(); L.push({ old:null, nom:'', prenom:'', s:'' }); draw(); const r = m.querySelectorAll('.ed-nom'); r[r.length - 1].focus(); return; }
    if (t.hasAttribute('data-x')) return closeModal();
    if (t.hasAttribute('data-ok')) { lire(); enregistrerEleves(c, L); closeModal(); render(); }
  });
  draw();
}
function enregistrerEleves(c, L){
  const nu = readLS(MOD.nuage.cle) || {}; nu.roster = nu.roster || {}; nu.obs = nu.obs || {};
  const db = Object.assign({ classes:{}, matches:[], masteryAwards:[], activeClassId:null, adminPassword:ROOT.pin || '0000' }, readLS(MOD.elobad.cle) || {});
  let ec = Object.values(db.classes).find(k => normName(k.name) === normName(c));
  if (!ec) { const id = 'c_' + Date.now().toString(36) + rnd(4); ec = db.classes[id] = { id, name:c, createdAt:Date.now(), students:[] }; }
  const uid = () => 's_' + Date.now().toString(36) + rnd(5), out = []; let ren = 0, add = 0, del = 0;
  L.forEach(x => {
    const nom = capName(x.nom), prenom = capName(x.prenom), n = `${nom} ${prenom}`.trim();
    const es = x.old ? ec.students.find(s => sameName(s.nom + ' ' + s.prenom, x.old)) : null;
    if (x.del) { del++;
      /* Elobad : un élève qui a joué garde ses matchs (classement), sinon il est retiré */
      if (es && !(db.matches || []).some(mm => mm.playerAId === es.id || mm.playerBId === es.id)) ec.students = ec.students.filter(s => s !== es);
      return; }
    if (!n) return;
    out.push({ n, s:x.s }); ROOT.noms[normName(n)] = { nom, prenom };
    if (!x.old) { add++; if (!ec.students.some(s => sameName(s.nom + ' ' + s.prenom, n))) ec.students.push({ id:uid(), nom, prenom, elo:100, mj:0, v:0, d:0, pf:0, pa:0, masteryElo:0, leaderWinStreak:0 }); return; }
    if (es) { es.nom = nom; es.prenom = prenom; } else ec.students.push({ id:uid(), nom, prenom, elo:100, mj:0, v:0, d:0, pf:0, pa:0, masteryElo:0, leaderWinStreak:0 });
    if (normName(x.old) !== normName(n)) { ren++;
      /* le nom change partout : observations (joueur, observateur), fiche */
      Object.values(nu.obs).forEach(o => { if (normName(o.j) === normName(x.old)) o.j = n; if (o.o && normName(o.o) === normName(x.old)) o.o = n; });
      const C = ROOT.carnets[keyOf(c, x.old)]; if (C) { delete ROOT.carnets[keyOf(c, x.old)]; C.n = n; ROOT.carnets[keyOf(c, n)] = C; }
      delete ROOT.noms[normName(x.old)]; }
  });
  nu.roster[c] = out.sort((a, b) => a.n.localeCompare(b.n, 'fr'));
  ecrire(MOD.nuage.cle, nu); ecrire(MOD.elobad.cle, db); save(); staleMod('nuage', 'elobad', 'badsitu');
  toast(`✓ Groupe « ${c} » : ${out.length} élèves${ren ? ` · ${ren} renommé${ren > 1 ? 's' : ''}` : ''}${add ? ` · ${add} ajouté${add > 1 ? 's' : ''}` : ''}${del ? ` · ${del} retiré${del > 1 ? 's' : ''}` : ''}`, 4000);
}
/* CSV : UTF-8 ou Windows-1252 (exports Pronote / Excel), séparateur ; , ou tabulation */
async function lireCSV(f){
  const buf = await f.arrayBuffer(); let txt;
  try { txt = new TextDecoder('utf-8', { fatal:true }).decode(buf); } catch(e){ txt = new TextDecoder('windows-1252').decode(buf); }
  txt = txt.replace(/^\ufeff/, ''); const first = txt.split(/\r?\n/)[0], d = ['\t', ';', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  return txt.split(/\r?\n/).filter(l => l.trim()).map(l => { const out = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === d && !q) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out.map(x => x.trim()); });
}
async function importClasse(f){
  const csv = /\.(csv|txt)$/i.test(f.name);
  if (!csv && !window.XLSX) return toast('⚠️ Excel pas encore chargé, réessaie');
  try {
    const rows = csv ? await lireCSV(f) : (wb => XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header:1, defval:'', raw:false }))(XLSX.read(await f.arrayBuffer()));
    const list = parseClasse(rows); if (!list.length) return toast('⚠️ Aucun élève trouvé dans ce fichier', 3500);
    /* un fichier = un groupe, même si les élèves viennent de plusieurs classes (ex. groupe du vendredi) :
       la colonne Classe est ignorée et l'enseignant nomme le groupe */
    const cls = [...new Set(list.map(x => x.c).filter(Boolean))];
    const nom = await textBox(`👥 Nom du groupe (${list.length} élèves${cls.length > 1 ? ', ' + cls.length + ' classes réunies' : ''})`, cls.length === 1 ? cls[0] : f.name.replace(/\.[^.]+$/, ''));
    if (!nom || !nom.trim()) return;
    const by = { [nom.trim()]:list };
    const nb = ecrireClasses(by);
    toast(`✓ Groupe « ${nom.trim()} » · ${list.length} élèves (${nb} nouveaux) · fiches, nuage, BadSitu et Elobad`, 4000);
    setGroupe(Object.keys(by)[0]); render();
  } catch(e) { toast('⚠️ ' + e.message, 3500); }
}

/* ---------------- Enseignant ---------------- */
function viewProfHome(){
  const c = groupeActif(), L = c ? eleves(c) : [], lab = courts(L), all = Object.values(ROOT.carnets);
  const aCorr = all.filter(C => !C.aRanger).reduce((t, C) => t + aCorriger(C), 0), A = all.filter(C => C.aRanger);
  const T = (ico, nom, sub, act, cls) => `<button class="tile big ${cls}" ${act}><span class="ico">${ico}</span><span>${nom}</span><small>${sub}</small></button>`;
  const fiche = (n, l) => { const C = carnet(c, n, false), O = obsOf(C || { c, n }).length, E = C ? eloOf(C) : eloOf({ c, n }), k = C ? aCorriger(C) : 0;
    return `<button class="eleve-card ${k ? 'todo' : ''}" data-action="openCarnet" data-c="${esc(c)}" data-n="${esc(n)}"><b>${esc(l)}</b><span class="ec-n">${esc(n)}</span>
      <span class="ec-b">${C && C.prio ? '★ ' + esc(besoinTxt(C, C.prio)) : '<i>pas de besoin</i>'}</span>
      <span class="ec-k">${absences(c, n) ? `<span title="Absences">🚫 ${absences(c, n)}</span>` : ''}<span title="Observations">🔍 ${O}</span><span title="Situations">✏️ ${C ? C.sits.length : 0}${k ? ` <em>${k} à corriger</em>` : ''}</span><span title="ELO">🏆 ${E ? E.elo : '–'}</span></span></button>`; };
  return `<div class="wide">
    <div class="tiles">
      ${T('🏆', 'Elobad', 'Lancer le tournoi', 'data-action="tab" data-k="elobad"', 't-elobad')}
      ${T('✏️', 'BadSitu', 'Voir une situation d\'élève ou en projeter une', 'data-action="tab" data-k="badsitu"', 't-badsitu')}
      ${T('🔍', 'Nuage de points', 'Observations et statistiques', 'data-action="tab" data-k="nuage"', 't-nuage')}
      ${T('📲', 'État du cycle', 'Envoyer aux tablettes par QR', 'data-action="go" data-view="pCycle"', 't-cycle')}
      ${T('📅', 'Cycle', 'Leçons, appel, Elobad, BadSitu', 'data-action="go" data-view="pSeances"', 't-seance')}</div>
    ${A.length ? `<div class="card ranger"><h3>⚠️ ${A.length} travail${A.length > 1 ? 'x' : ''} à ranger</h3><p class="muted">Le nom tapé ne correspond à aucun élève de tes groupes : touche le travail et choisis l'élève.</p>
      <div class="names">${A.map(C => `<button class="name-btn" data-action="ranger" data-c="${esc(C.c)}" data-n="${esc(C.n)}">« ${esc(C.n)} »<small>${esc(C.c || 'sans groupe')}${C.sits.length ? ' · ' + esc(C.sits[C.sits.length - 1].data.title || 'situation') : ''}</small></button>`).join('')}</div></div>` : ''}
    <div class="card"><div class="card-h"><h2>📋 Fiches des élèves${c ? ` · ${esc(c)}` : ''}</h2>${c ? `<button class="btn keep-txt" data-action="editEleves" data-c="${esc(c)}">✎ Modifier la liste</button><button class="btn keep-txt" data-action="pdfClasse" data-c="${esc(c)}" ${L.length ? '' : 'disabled'}>📄 Fichier pour la maison</button>` : ''}${aCorr ? `<span class="pill-todo">✎ ${aCorr} situation${aCorr > 1 ? 's' : ''} à corriger</span>` : ''}${grpChips()}</div>
      ${L.length ? `<div class="eleves">${L.map((n, i) => [n, lab[i]]).sort((a, b) => a[1].localeCompare(b[1], 'fr')).map(([n, l]) => fiche(n, l)).join('')}</div>`
        : '<p class="muted">Aucun élève : importe ton groupe (👥 Groupes ci-dessous).</p>'}</div>
    <div class="menu-grid wide5">
      <label class="menu-btn hl"><span class="ico">📂</span>Importer les travaux Pronote<input type="file" accept=".pdf,application/pdf,.json,application/json" multiple hidden data-action="importTravaux"></label>
      <button class="menu-btn" data-action="go" data-view="pRecup"><span class="ico">📥</span>Récupérer par QR</button>
      <button class="menu-btn hl" data-action="go" data-view="pClasses"><span class="ico">👥</span>Groupes</button>
      <button class="menu-btn" data-action="exportCsv" ${all.length ? '' : 'disabled'}><span class="ico">📄</span>Export tableur</button>
      <button class="menu-btn" data-action="go" data-view="pReglages"><span class="ico">⚙️</span>Réglages</button></div>
    ${backupReminder()}</div>`;
}
/* ---------------- Séances : appel, temps passé sur Elobad, BadSitu demandé (demande de Quentin) ----------------
   Une séance par groupe et par jour. Le temps Elobad se compte tout seul : il court tant que l'onglet Elobad
   est affiché en mode prof (la séance du jour est créée à ce moment-là si besoin) ; il reste modifiable. */
const jour = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const APPEL = { P:{ t:'Présent', i:'✓', c:'ok' }, A:{ t:'Absent', i:'✗', c:'abs' }, R:{ t:'En retard', i:'⏰', c:'ret' }, D:{ t:'Dispensé', i:'D', c:'disp' } };
const APPEL_ORDRE = ['P', 'A', 'R', 'D'];
/* Cycle (demande de Quentin) : le prof choisit le nombre de leçons ; chaque leçon a son numéro, sa date, ses infos et son appel */
const nbLecons = g => Math.max(1, ((ROOT.cycleNb || {})[g]) || 10);
function lecon(g, num, creer){
  ROOT.seances = ROOT.seances || {};
  let S = Object.values(ROOT.seances).find(x => x.g === g && x.num === num);
  if (!S && creer) { const id = 's' + Date.now().toString(36) + rnd(3); S = ROOT.seances[id] = { id, g, num, d:'', infos:'', appel:{}, eloMs:0, bs:false, consigne:'', notes:'' }; }
  return S || null;
}
/* anciennes séances (2.13, sans numéro) : numérotées dans l'ordre des dates */
function numeroter(g){
  const L = Object.values(ROOT.seances || {}).filter(S => S.g === g);
  let n = Math.max(0, ...L.map(S => S.num || 0));
  L.filter(S => !S.num).sort((a, b) => String(a.d).localeCompare(String(b.d))).forEach(S => { S.num = ++n; });
  if (n > nbLecons(g)) { ROOT.cycleNb = ROOT.cycleNb || {}; ROOT.cycleNb[g] = n; }
}
function seances(g){ if (g) numeroter(g); return Object.values(ROOT.seances || {}).filter(S => !g || S.g === g).sort((a, b) => (a.num || 0) - (b.num || 0)); }
/* leçon du jour : celle datée d'aujourd'hui, sinon la première leçon pas encore faite reçoit la date du jour */
function seanceDuJour(g, creer){
  g = g || groupeActif(); if (!g) return null;
  numeroter(g);
  let S = seances(g).find(x => x.d === jour()); if (S || !creer) return S || null;
  const N = nbLecons(g);
  for (let i = 1; i <= N + 1; i++) { const x = lecon(g, i, false); if (!x || (!x.d && !Object.keys(x.appel || {}).length && !x.eloMs)) { S = lecon(g, i, true); break; } }
  if (S.num > N) { ROOT.cycleNb = ROOT.cycleNb || {}; ROOT.cycleNb[g] = S.num; }
  S.d = jour(); save(); return S;
}
const seanceCour = () => (ROOT.seances || {})[UI.seance] || null;
const absences = (g, n) => seances(g).filter(S => (S.appel || {})[normName(n)] === 'A').length;
const minutes = ms => Math.round((ms || 0) / 60000);
const CHRONO = { t0:0, id:null };
function chronoStop(){ if (!CHRONO.t0) return; const S = (ROOT.seances || {})[CHRONO.id]; if (S) { S.eloMs = (S.eloMs || 0) + (Date.now() - CHRONO.t0); save(); } CHRONO.t0 = 0; CHRONO.id = null; }
function chronoElo(avant, k){
  if (avant === 'elobad' && k !== 'elobad') chronoStop();
  if (k === 'elobad' && isProf() && !CHRONO.t0) { const S = seanceDuJour(null, true); if (S) { CHRONO.t0 = Date.now(); CHRONO.id = S.id; } }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) chronoStop(); else if (TAB.cur === 'elobad') chronoElo('', 'elobad'); });
window.addEventListener('pagehide', chronoStop);
function eloMsLive(S){ return (S.eloMs || 0) + (CHRONO.t0 && CHRONO.id === S.id ? Date.now() - CHRONO.t0 : 0); }
function bilanSeance(S){
  const L = eleves(S.g), A = S.appel || {}, cnt = k => L.filter(n => (A[normName(n)] || 'P') === k).length;
  const sitsJour = L.filter(n => { const C = carnet(S.g, n, false); return C && C.sits.some(x => jour(x.d) === S.d); }).length;
  const obsJour = Object.values(NUAGE().obs || {}).filter(o => (o.sh || []).length && String(o.d).slice(0, 10) === S.d && L.some(n => normName(n) === normName(o.j))).length;
  return { n:L.length, P:cnt('P'), A:cnt('A'), R:cnt('R'), D:cnt('D'), sitsJour, obsJour, appelFait:Object.keys(A).length > 0 || !!S.appelOk };
}
function viewSeances(){
  const g = groupeActif(); if (!g) return '<div class="card"><p>Importe d\'abord un groupe (👥 Groupes).</p></div>';
  seances(g); const N = nbLecons(g), auj = seanceDuJour(g);
  const ligne = i => { const S = lecon(g, i, false), b = S ? bilanSeance(S) : null, fait = S && (S.d || b.appelFait);
    return `<tr class="${S && S.d === jour() ? 'auj' : ''}"><td><b>Leçon ${i}</b></td><td>${S && S.d ? fdate(S.d) : '<span class="muted">—</span>'}</td>
      <td class="lc-inf">${S && S.infos ? esc(S.infos) : '<span class="muted">—</span>'}</td>
      <td>${b && b.appelFait ? `${b.P + b.R} prés.${b.A ? ` · <span class="abs">${b.A} abs.</span>` : ''}${b.D ? ` · ${b.D} disp.` : ''}` : '<span class="muted">à faire</span>'}</td>
      <td>${S && S.eloMs ? minutes(eloMsLive(S)) + ' min' : '—'}</td><td>${S && S.bs ? '✔' : '—'}</td>
      <td><button class="btn keep-txt ${fait ? '' : 'ghost'}" data-action="openLecon" data-num="${i}">${fait ? 'Ouvrir' : 'Préparer'}</button></td></tr>`; };
  return `<div class="wide"><div class="card"><div class="card-h"><h2>📅 Cycle · ${esc(g)}</h2>${grpChips()}</div>
    <div class="cy-top"><label class="cy-nb">Nombre de leçons <button class="btn keep-txt" data-action="cycleNb" data-d="-1" aria-label="Une leçon de moins">−</button><b>${N}</b><button class="btn keep-txt" data-action="cycleNb" data-d="1" aria-label="Une leçon de plus">+</button></label>
      <button class="btn primary keep-txt" data-action="seanceJour">${auj ? `▶ Leçon du jour (n° ${auj.num})` : '▶ Commencer la leçon du jour'}</button>
      <button class="btn keep-txt" data-action="exportSeances">📄 Export tableur</button></div>
    <table class="tbl suivi seances"><thead><tr><th>Leçon</th><th>Date</th><th>Infos</th><th>Appel</th><th>Elobad</th><th>BadSitu</th><th></th></tr></thead>
      <tbody>${Array.from({ length:N }, (_, i) => ligne(i + 1)).join('')}</tbody></table></div></div>`;
}
function viewSeance(S){
  const L = eleves(S.g), lab = courts(L), A = S.appel || {}, b = bilanSeance(S);
  const ord = L.map((n, i) => [n, lab[i]]).sort((x, y) => x[1].localeCompare(y[1], 'fr'));
  return `<div class="wide seance-v">
    <section class="card lc-head"><div class="lc-row"><label>📆 Date <input type="date" class="sc-date" value="${esc(S.d || '')}"></label>
      <label class="lc-grow">📝 Infos de la leçon <input class="sc-infos" value="${esc(S.infos || '')}" placeholder="Contenu prévu, objectif, organisation…"></label>
      <span class="lc-nav">${S.num > 1 ? `<button class="btn keep-txt" data-action="openLecon" data-num="${S.num - 1}">◀ Leçon ${S.num - 1}</button>` : ''}${S.num < nbLecons(S.g) ? `<button class="btn keep-txt" data-action="openLecon" data-num="${S.num + 1}">Leçon ${S.num + 1} ▶</button>` : ''}</span></div></section>
    <div class="seance-grid">
    <section class="card"><div class="card-h"><h2>🙋 Appel</h2><span class="muted">${b.P + b.R} présent${b.P + b.R > 1 ? 's' : ''} · ${b.A} absent${b.A > 1 ? 's' : ''} · ${b.R} retard${b.R > 1 ? 's' : ''} · ${b.D} dispensé${b.D > 1 ? 's' : ''}</span></div>
      <p class="muted">Tous présents au départ : touche un élève pour passer à absent, en retard, dispensé.</p>
      <div class="appel">${ord.map(([n, l]) => { const v = A[normName(n)] || 'P', a = APPEL[v];
        return `<button class="ap-b ${a.c}" data-action="appel" data-n="${esc(n)}"><b>${esc(l)}</b><span>${a.i} ${a.t}</span></button>`; }).join('')}</div>
      <div class="btn-row"><button class="btn keep-txt ${b.appelFait ? '' : 'primary'}" data-action="appelOk">${b.appelFait ? '✔ Appel enregistré' : '✔ Valider l\'appel (tous présents)'}</button></div></section>
    <div class="col">
      <section class="card"><h2>🏆 Elobad</h2><div class="kpis one"><div class="kpi"><b>${minutes(eloMsLive(S))} min</b><span>passées sur Elobad${CHRONO.t0 && CHRONO.id === S.id ? ' (en cours)' : ''}</span></div></div>
        <p class="muted">Compté tout seul quand l'onglet Elobad est ouvert pendant la séance.</p>
        <div class="btn-row">${modLink('elobad', '▶ Ouvrir Elobad', 'primary')}<button class="btn keep-txt" data-action="eloMin">✎ Corriger le temps</button></div></section>
      <section class="card"><h2>✏️ BadSitu</h2>
        <label class="tg-row"><input type="checkbox" data-action="bsDemande" ${S.bs ? 'checked' : ''}> J'ai demandé aux élèves de remplir BadSitu</label>
        ${S.bs ? `<textarea class="sc-consigne" placeholder="Consigne donnée (facultatif)" rows="2">${esc(S.consigne || '')}</textarea>` : ''}
        <p class="muted">Aujourd'hui : ${b.sitsJour} élève${b.sitsJour > 1 ? 's ont' : ' a'} enregistré une situation · ${b.obsJour} observation${b.obsJour > 1 ? 's' : ''} au nuage de points.</p></section>
      <section class="card"><h2>📝 Notes</h2><textarea class="sc-notes" rows="3" placeholder="Ce qui s'est passé, à reprendre la prochaine fois…">${esc(S.notes || '')}</textarea></section>
      <div class="btn-row"><button class="btn red keep-txt" data-action="delSeance">🗑 Vider cette leçon</button></div>
    </div></div></div>`;
}
function exportSeances(){
  const g = groupeActif(), L = eleves(g), S = seances(g);
  const rows = [['Élève'].concat(S.map(x => `Leçon ${x.num}${x.d ? ' (' + fdate(x.d) + ')' : ''}`), ['Absences', 'Retards', 'Dispenses'])];
  L.forEach(n => { const v = S.map(x => (x.appel || {})[normName(n)] || 'P');
    rows.push([n].concat(v.map(k => APPEL[k].t), [v.filter(k => k === 'A').length, v.filter(k => k === 'R').length, v.filter(k => k === 'D').length])); });
  rows.push([]); rows.push(['Infos'].concat(S.map(x => x.infos || ''))); rows.push(['Minutes Elobad'].concat(S.map(x => minutes(eloMsLive(x))))); rows.push(['BadSitu demandé'].concat(S.map(x => x.bs ? 'oui' : 'non')));
  rows.push(['Consigne BadSitu'].concat(S.map(x => x.consigne || ''))); rows.push(['Notes'].concat(S.map(x => x.notes || '')));
  const csv = '\ufeff' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type:'text/csv;charset=utf-8' }));
  a.download = `seances-badminton-${normName(g).replace(/[^a-z0-9]+/g, '-')}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
/* ---------------- État du cycle : prof → tablettes élèves (QR E) ---------------- */
function etatCycle(){
  const g = groupeActif(), nu = NUAGE(), R = (nu.roster[g] || []).map(x => typeof x === 'string' ? { n:x, s:'' } : x), noms = new Set(R.map(x => normName(x.n)));
  const db = readLS(MOD.elobad.cle) || { classes:{} }, ec = Object.values(db.classes || {}).find(k => normName(k.name) === normName(g));
  const avecObs = UI.cycleObs !== false;
  return { t:'E', app:CFG.id, g, d:new Date().toISOString(),
    roster:R.map(x => { const p = nomPrenom(x.n, db); return [x.n, x.s || '', p.nom, p.prenom]; }),
    elo:ec ? { cls:ec, m:(db.matches || []).filter(m => m.classId === ec.id), aw:(db.masteryAwards || []).filter(a => a.classId === ec.id) } : null,
    supp:ROOT.obsSupp || [], sitSupp:ROOT.sitSupp || [],
    obs:avecObs ? Object.values(nu.obs || {}).filter(o => o.sh && o.sh.length && !(ROOT.obsSupp || []).includes(o.id) && (o.c === g || noms.has(normName(o.j)))).map(packObs) : [],
    carnets:Object.values(ROOT.carnets).filter(C => !C.aRanger && (C.c === g || noms.has(normName(C.n)))).map(packCarnet) };
}
function viewCycle(){
  const g = groupeActif(); if (!g) return '<div class="card"><p>Importe d\'abord un groupe (👥 Groupes).</p></div>';
  const E = etatCycle();
  return `<div class="wide"><div class="card"><h2>📲 État du cycle · ${esc(g)}</h2>
    <p>${E.roster.length} élèves · ${E.elo ? E.elo.m.length : 0} match${E.elo && E.elo.m.length > 1 ? 's' : ''} Elobad · ${E.carnets.length} fiche${E.carnets.length > 1 ? 's' : ''} (besoins, situations, tes retours) · ${E.obs.length} observation${E.obs.length > 1 ? 's' : ''}</p>
    <p class="muted">Sur chaque tablette élève : 🏠 Accueil → « 📷 Recevoir l'état du cycle », puis viser les QR qui défilent. Les notes de pertinence ne sont jamais envoyées.</p>
    <label class="tg-row"><input type="checkbox" id="cy-obs" ${UI.cycleObs !== false ? 'checked' : ''} data-action="cycleObs"> Envoyer aussi les dessins des observations (plus de QR)</label>
    <div id="qr-area"></div></div></div>`;
}
async function afterCycle(){
  const area = $('#qr-area'); if (!area || !groupeActif()) return;
  const payload = await encodePacket(etatCycle());
  showQRSeries(chunkQR(payload, 'E', 600), area, '📲 État du cycle');
}
function recupList(){
  const L = Object.values(ROOT.carnets).filter(C => C.sits.length).sort((a, b) => b.u - a.u).slice(0, 12);
  return L.length ? `<div class="names">${L.map(C => `<span class="name-btn has">${esc(C.n)}<small>${esc(C.c)}</small></span>`).join('')}</div>` : '';
}
function afterRecup(){
  const l = $('#recup-list'); if (l) l.innerHTML = recupList();
  /* deux sortes de QR élèves : fiche (📤 depuis la fiche, type C) et observations du nuage de points (📤 Envoyer du nuage, type R) */
  startScan($('#scan-area'), ['C', 'R'], async p => {
    if (p && p.k === 'R') { const r = mergeObsNuage(p); toast(`✓ ${r.n} observation${r.n > 1 ? 's' : ''} du nuage (${r.nw} nouvelle${r.nw > 1 ? 's' : ''})`); return 'continue'; }
    const n = mergeCarnets(p); toast(`✓ ${n} fiche${n > 1 ? 's' : ''}`); const l = $('#recup-list'); if (l) l.innerHTML = recupList(); return 'continue'; });
}
/* observations envoyées par le nuage d'une tablette élève (même format que le nuage) */
function mergeObsNuage(p){
  const nu = readLS(MOD.nuage.cle) || {}; nu.obs = nu.obs || {}; const supp = new Set(ROOT.obsSupp || []); let nw = 0;
  (p.obs || []).forEach(a => { const o = unpackObs(a), cur = nu.obs[o.id]; if (supp.has(o.id)) return;
    if (!cur) { nu.obs[o.id] = o; nw++; } else if ((o.u || 0) > (cur.u || 0)) nu.obs[o.id] = Object.assign(o, { s:cur.s }); });
  ecrire(MOD.nuage.cle, nu); staleMod('nuage'); return { n:(p.obs || []).length, nw };
}
/* élève : son PDF (ou fichier) recrée sa fiche, avec les retours du prof s'ils y étaient (jamais de note) */
function mergeEleve(p){ p.list.forEach(r => mergeInto(carnet(r.c, r.n), r, 'eleve')); save(); return p.list.length; }
/* l'élève tape sa classe à la maison (« 2nde4 », « 2de 4 »…) : on le retrouve d'abord par son nom dans les listes */
/* nom écrit dans l'autre ordre (« Léa Martin » pour « Martin Léa ») */
const inverse = n => { const w = normName(n).split(' '); return w.length < 2 ? normName(n) : w.slice(1).concat(w[0]).join(' '); };
const sameName = (a, b) => normName(a) === normName(b) || inverse(a) === normName(b) || normName(a) === inverse(b);
function carnetProf(c, n){
  const k = normName(n), simple = x => normName(x).replace(/[^a-z0-9]/g, '');
  /* 1. rattachement fait à la main par l'enseignant : retenu pour les prochains imports */
  const al = (ROOT.alias || {})[keyOf(c, n)] || (ROOT.alias || {})['|' + k]; if (al && ROOT.carnets[al]) return ROOT.carnets[al];
  const exact = ROOT.carnets[keyOf(c, n)]; if (exact) return exact;
  /* 2. même nom (accents, majuscules, ordre nom / prénom sans importance) */
  const byName = Object.values(ROOT.carnets).filter(C => !C.aRanger && sameName(C.n, n));
  if (byName.length === 1) return byName[0];
  const m = byName.find(C => simple(C.c) === simple(c)); if (m) return m;
  /* 3. élève des groupes (orthographe de la liste) */
  const R = NUAGE().roster || {}, hits = [];
  Object.keys(R).forEach(x => (R[x] || []).forEach(e => { const en = typeof e === 'string' ? e : e.n; if (sameName(en, n)) hits.push([x, en]); }));
  const h = hits.length === 1 ? hits[0] : hits.find(([x]) => simple(x) === simple(c));
  if (h) return carnet(h[0], h[1]);
  /* 4. inconnu : fiche « à ranger », l'enseignant la rattache lui-même */
  const C = carnet(c, n); if (!C.sits.length && !C.prio) C.aRanger = true; return C;
}
/* tous les élèves connus (groupes + fiches), pour rattacher un travail */
function tousEleves(){
  const R = NUAGE().roster || {}, map = {};
  Object.keys(R).forEach(c => (R[c] || []).forEach(e => { const n = typeof e === 'string' ? e : e.n; map[keyOf(c, n)] = { c, n }; }));
  Object.values(ROOT.carnets).filter(C => !C.aRanger).forEach(C => { map[keyOf(C.c, C.n)] = map[keyOf(C.c, C.n)] || { c:C.c, n:C.n }; });
  return Object.values(map).sort((a, b) => a.n.localeCompare(b.n, 'fr'));
}
/* distance entre deux noms (fautes de frappe), pour proposer l'élève le plus proche */
function distance(a, b){ a = normName(a); b = normName(b); const d = Array.from({ length:a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length]; }
/* l'enseignant rattache la fiche src à l'élève (c, n) : le travail suit, rien n'est perdu */
function rattacher(src, c, n){
  const kSrc = keyOf(src.c, src.n), kDst = keyOf(c, n); if (kSrc === kDst) { delete src.aRanger; save(); return src; }
  const D = ROOT.carnets[kDst] || carnet(c, n);
  mergeInto(D, packCarnet(src), 'prof');
  src.sits.forEach(S => { const T = sitOf(D, S.id); if (T && S.prof && (S.prof.d || S.prof.pert) && !(T.prof && T.prof.d)) T.prof = S.prof; });
  delete D.aRanger; delete ROOT.carnets[kSrc];
  ROOT.alias = ROOT.alias || {}; ROOT.alias[kSrc] = kDst; ROOT.alias['|' + normName(src.n)] = kDst;   // les prochains travaux de ce nom iront au même endroit
  Object.keys(ROOT.alias).forEach(k => { if (ROOT.alias[k] === kSrc) ROOT.alias[k] = kDst; });
  save(); return D;
}
function choisirEleve(src){
  const L = tousEleves().filter(e => keyOf(e.c, e.n) !== keyOf(src.c, src.n));
  const prop = L.map(e => [e, Math.min(distance(e.n, src.n), distance(inverse(e.n), src.n))]).sort((a, b) => a[1] - b[1]).slice(0, 3).filter(x => x[1] <= Math.max(3, normName(src.n).length / 3)).map(x => x[0]);
  const btn = e => `<button class="name-btn has" data-k="${esc(keyOf(e.c, e.n))}">${esc(e.n)}<small>${esc(e.c)}</small></button>`;
  const m = modal(`<h2>🔀 Rattacher ce travail</h2><p>Travail rendu au nom de <b>« ${esc(src.n)} »</b>${src.c ? ` (${esc(src.c)})` : ''}. Choisis l'élève à qui il appartient :</p>
    ${prop.length ? `<h3>Proposé</h3><div class="names">${prop.map(btn).join('')}</div>` : ''}
    <h3>Tous les élèves</h3><input id="rt-q" placeholder="🔎 Chercher un nom" style="width:100%;margin-bottom:8px" autocomplete="off">
    <div class="names" id="rt-list" style="max-height:40vh;overflow:auto">${L.map(btn).join('')}</div>
    <div class="btn-row spread"><button class="btn ghost" data-x>Annuler</button>${isProf() ? '<button class="btn red keep-txt" data-del>🗑 Supprimer ce travail</button>' : ''}${src.aRanger ? '<button class="btn keep-txt" data-keep>✓ C\'est un nouvel élève</button>' : ''}</div>`, { wide:true });
  m.querySelector('#rt-q').oninput = e => { const q = normName(e.target.value); m.querySelectorAll('#rt-list [data-k]').forEach(b => b.hidden = q && !normName(b.textContent).includes(q)); };
  m.querySelector('[data-x]').onclick = closeModal;
  const del = m.querySelector('[data-del]'); if (del) del.onclick = () => { ROOT.sitSupp = [...new Set((ROOT.sitSupp || []).concat(src.sits.map(S => S.id)))];
    delete ROOT.carnets[keyOf(src.c, src.n)]; save(); closeModal(); UI.key = null; go('home'); toast('🗑 Travail supprimé'); };
  const keep = m.querySelector('[data-keep]'); if (keep) keep.onclick = () => { delete src.aRanger; save(); closeModal(); render(); toast('✓ Fiche gardée pour cet élève'); };
  m.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const e = L.find(x => keyOf(x.c, x.n) === b.dataset.k); closeModal();
    const D = rattacher(src, e.c, e.n); UI.key = keyOf(D.c, D.n); go(UI.view === 'carnet' ? 'carnet' : 'home'); toast(`✓ Travail rattaché à ${e.n}`); });
}
/* fusion côté prof : besoins et situations de l'élève mis à jour, corrections et notes du prof gardées */
function mergeCarnets(p){
  if (!p || p.app !== CFG.id || !Array.isArray(p.list)) return 0;
  p.list.forEach(r => mergeInto(carnetProf(r.c, r.n), r, 'prof'));
  save(); return p.list.length;
}
function viewReglages(){
  return `<div class="card"><h2>💾 Sauvegarde</h2><p>Les fiches, corrections et notes de pertinence restent sur cette tablette : sauvegarde-les régulièrement.</p>
      <div class="btn-row"><button class="btn primary keep-txt" data-action="backup">💾 Sauvegarder</button><label class="btn keep-txt">📂 Restaurer<input type="file" accept=".json,application/json" hidden data-action="restore"></label></div></div>
    <div class="card"><h2>🔒 Code enseignant</h2><p>Un seul code pour toute l'appli : il sert aussi au nuage de points et à l'administration d'Elobad, qui s'ouvrent directement en mode prof quand l'appli est déverrouillée.</p><div class="btn-row"><button class="btn keep-txt" data-action="setPin">✎ Changer le code</button></div></div>
    <div class="card"><h2>ℹ️ Versions</h2><table class="tbl suivi"><tbody><tr><td><b>Badminton</b> (l'appli)</td><td>v${esc(APP_VERSION)}</td><td></td></tr>
      ${Object.entries(MOD).map(([k, M]) => { const V = (window.MODULES_VERSIONS || {})[k] || {};
        return `<tr><td>${M.ico} ${esc(M.nom)}</td><td>${V.version ? 'v' + esc(V.version) : '<span class="muted">pas de numéro</span>'}</td><td class="muted">${V.date ? 'copie du ' + esc(V.date.split('-').reverse().join('/')) + ' · ' + esc(V.commit) : ''}</td></tr>`; }).join('')}</tbody></table></div>
    <div class="card"><h2>💽 Mémoire de la tablette</h2><p>L'appli et ses modules partagent la mémoire du navigateur (environ 5 Mo sur iPad).</p>
      <table class="tbl suivi"><tbody>${(() => { const N = NOMS_CLES(), L = memoire(), T = L.reduce((t, x) => t + x[1], 0);
        return L.map(([k, n]) => `<tr><td>${esc(N[k] || k)}</td><td>${ko(n)}</td></tr>`).join('') + `<tr><td><b>Total</b></td><td><b>${ko(T)}</b></td></tr>`; })()}</tbody></table>
      <div class="btn-row"><button class="btn keep-txt" data-action="menage">🧹 Faire de la place</button><button class="btn keep-txt" data-action="videBs">🗑 Vider les situations en cours de BadSitu</button></div>
      <small class="muted">« Faire de la place » retire seulement ce qui est vide ou en double. Les situations des élèves restent dans leurs fiches.</small></div>
    <div class="card"><h2>🔄 Mise à jour</h2><p>L'appli se met à jour toute seule quand la tablette est connectée. Si une ancienne version reste affichée, ce bouton vide la mémoire cache (les données des élèves sont gardées) et recharge la dernière version.</p>
      <div class="btn-row"><button class="btn keep-txt" data-action="forceMaj">🔄 Forcer la mise à jour</button></div></div>
    <div class="card"><h2>🗑 Fiches</h2><div class="btn-row"><button class="btn red keep-txt" data-action="wipe">🗑 Effacer toutes les fiches de la tablette</button></div></div>`;
}
function backupReminder(){
  if (!Object.keys(ROOT.carnets).length) return '';
  const last = ROOT.lastBackup ? Math.round((Date.now() - ROOT.lastBackup) / 864e5) : null;
  if (last != null && last < 7) return '';
  return `<div class="card warn-card">💾 ${last == null ? 'Aucune sauvegarde des fiches.' : `Dernière sauvegarde il y a ${last} jours.`} <button class="btn keep-txt" data-action="backup">💾 Sauvegarder</button></div>`;
}
function exportCsv(){
  const rows = [['Groupe', 'Élève', 'Besoin prioritaire', 'Catégorie', 'Autre besoin', 'Situation', 'Forme', 'Écrite le', 'Corrections', 'Pertinence (1-5)', 'Pertinence', 'Réalisée (fois)', 'Choix du besoin']];
  Object.values(ROOT.carnets).sort((a, b) => (a.c + a.n).localeCompare(b.c + b.n, 'fr')).forEach(C => {
    const base = [C.c, C.n, besoinTxt(C, C.prio), (FAM[besoinFam(C, C.prio)] || { nom:C.prio ? 'Autre' : '' }).nom, C.bes.filter(id => id !== C.prio).map(id => besoinTxt(C, id)).join(' / ')];
    if (!C.sits.length) rows.push(base.concat(['', '', '', '', '', '', '', C.ref ? fdate(C.ref) : '']));
    C.sits.forEach(S => { const P = S.prof || {}, p = PERT.find(x => x.v === P.pert);
      rows.push(base.concat([S.data.title || '', FORMES[S.data.workKey] || '', fdate(S.d), P.corr || '', P.pert || '', p ? p.nom : '', (S.real || []).length, C.ref ? fdate(C.ref) : ''])); }); });
  const csv = '\ufeff' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type:'text/csv;charset=utf-8' }));
  a.download = `fiches-badminton-${new Date().toISOString().slice(0, 10)}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ---------------- Travail rendu sur Pronote : PDF lisible + carnet caché dedans ----------------
   Le PDF montre la situation (lisible dans Pronote) et garde le carnet de l'élève dans ses
   propriétés (mots-clés « NEPSBAD1: » + paquet Base45 compressé). L'enseignant importe les PDF
   téléchargés depuis Pronote : chaque situation retombe dans la fiche de l'élève. */
const PDF_TAG = 'NEPSBAD1:';
/* Vue de dessus de la situation, dessinée par BadSitu lui-même : BadSitu est chargé dans un cadre caché
   avec la situation, on recopie son terrain (SVG) en image, puis on remet BadSitu exactement comme avant. */
const SVG_PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity',
  'font-size', 'font-weight', 'font-family', 'text-anchor', 'dominant-baseline', 'paint-order', 'display', 'visibility'];
async function captureSituation(sit){
  const key = MOD.badsitu.cle, avant = localStorage.getItem(key);
  let st; try { st = JSON.parse(avant || 'null'); } catch(e){ st = null; }
  st = st && Array.isArray(st.situations) ? st : { meta:{}, situations:[], ui:Object.assign({}, BS_UI) };
  const tmp = Object.assign({}, st, { situations:[JSON.parse(JSON.stringify(sit))], currentSituationIndex:0,
    ui:Object.assign({}, BS_UI, st.ui, { view:'plan', isPlayingShots:false, playIndex:-1, pendingShotStart:null, selectedAnnotation:null, flashLabels:[] }) });
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;left:-3000px;top:0;width:1400px;height:900px;border:0;visibility:hidden';
  try {
    localStorage.setItem(key, JSON.stringify(tmp));
    await new Promise((ok, ko) => { fr.onload = ok; fr.onerror = ko; fr.src = MOD.badsitu.url + 'index.html?apercu=1'; document.body.appendChild(fr); setTimeout(ko, 8000); });
    await new Promise(r => setTimeout(r, 700));
    const svg = fr.contentDocument.getElementById('courtSvg'); if (!svg || !svg.childElementCount) throw new Error('terrain absent');
    const W = fr.contentWindow, copy = svg.cloneNode(true), src = [svg, ...svg.querySelectorAll('*')], dst = [copy, ...copy.querySelectorAll('*')];
    src.forEach((el, i) => { const cs = W.getComputedStyle(el); dst[i].setAttribute('style', SVG_PROPS.map(k => `${k}:${cs.getPropertyValue(k)}`).join(';')); });
    copy.querySelectorAll('image').forEach(im => im.remove());
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); copy.setAttribute('width', 1500); copy.setAttribute('height', 840);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type:'image/svg+xml' }));
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const cv = document.createElement('canvas'); cv.width = 1500; cv.height = 840; const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
    return cv.toDataURL('image/jpeg', .88);
  } catch(e) { console.warn('Capture du terrain impossible', e); return null; }
  finally { fr.remove(); if (avant == null) localStorage.removeItem(key); else localStorage.setItem(key, avant); }
}
/* S = une situation ; S = null : toute la fiche (« 💾 Enregistrer ma fiche » de l'élève), une page par situation */
async function rendrePDF(C, S){
  if (!C || (S === undefined)) return;
  const LS = S ? [S] : C.sits.slice(); if (!LS.length) return;
  if (!window.jspdf) return toast('⚠️ Outil PDF absent : recharge l\'appli avec une connexion');
  const doc = new window.jspdf.jsPDF({ unit:'mm', format:'a4' }), W = 210, M = 16;
  const ascii = t => String(t || '').replace(/[’]/g, "'").replace(/[«»]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\xFF\n]/g, '');
  let y = 0;
  doc.setFillColor(0, 0, 145); doc.rect(0, 0, W, 26, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text(S ? 'Badminton - Ma situation d\'entraînement' : 'Badminton - Ma fiche d\'entraînement', M, 12);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.text(ascii(`${C.n}${C.c ? '  -  ' + C.c : ''}  -  rendu le ${new Date().toLocaleDateString('fr-FR')}`), M, 20);
  doc.setTextColor(10, 22, 51); y = 36;
  const bloc = (titre, txt, size = 11) => { if (!txt) return; doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(0, 0, 145); doc.text(ascii(titre), M, y); y += 6;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(size); doc.setTextColor(10, 22, 51);
    const L = doc.splitTextToSize(ascii(txt), W - 2 * M); if (y + L.length * 5.2 > 280) { doc.addPage(); y = 20; } doc.text(L, M, y); y += L.length * 5.2 + 5; };
  const B = C.bes.filter(id => besoinTxt(C, id));
  bloc(B.length > 1 ? 'Mes besoins' : 'Mon besoin', B.map(id => (id === C.prio && B.length > 1 ? '* ' : '- ') + besoinTxt(C, id) + ((FAM[besoinFam(C, id)] || {}).nom ? `  (${FAM[besoinFam(C, id)].nom})` : '') + (id === C.prio && B.length > 1 ? '  - prioritaire' : '')).join('\n'), 12);
  const why = (LS.find(x => x.data && x.data.why) || {}).data; if (why) bloc('Pourquoi ce choix ?', why.why);
  toast('📄 Préparation du PDF…', 4000);
  for (let k = 0; k < LS.length; k++) {
    const X = LS[k], s = X.data, P = X.prof || {};
    if (k) { doc.addPage(); y = 20; }
    doc.setDrawColor(31, 141, 107); doc.setLineWidth(.6); doc.line(M, y - 2, W - M, y - 2); y += 4;
    bloc(LS.length > 1 ? `Situation ${k + 1} : titre` : 'Titre de la situation', s.title || 'Situation sans titre', 13);
    bloc('Forme de travail', (FORMES[s.workKey] || s.workKey || '') + ((s.shots || []).length ? `  -  ${s.shots.length} frappes` : ''));
    const img = await captureSituation((P.sitc && !isProf()) ? P.sitc : s);
    if (img) { const h = (W - 2 * M) * 840 / 1500; if (y + h > 282) { doc.addPage(); y = 20; }
      doc.addImage(img, 'JPEG', M, y, W - 2 * M, h); doc.setDrawColor(200, 210, 224); doc.setLineWidth(.3); doc.rect(M, y, W - 2 * M, h); y += h + 7; }
    bloc('But', s.goal); bloc('Dispositif et consignes', s.deviceText); bloc('Critère de réussite', s.success);
    if ((X.real || []).length) bloc('Mes séances', X.real.map(d => { const e = (X.journal || {})[d] || {}, Rr = REUSSITE[e.r];
      return `- ${fdate(d)}${Rr ? ' : ' + Rr.t : ''}${e.res ? ' (' + e.res + ')' : ''}${e.t ? ' - ' + e.t : ''}`; }).join('\n'));
    if (P.corr) bloc('Corrections du professeur', P.corr);
  }
  doc.setFontSize(9); doc.setTextColor(91, 100, 120);
  doc.setPage(1); doc.text(ascii('Fichier à rendre dans Pronote (Travail à faire). Ta fiche complète est dans ce PDF : dans l\'appli Badminton, le bouton « Charger le PDF » de l\'accueil la fait revivre.'), M, 290, { maxWidth:W - 2 * M });
  const payload = await encodePacket({ t:'C', app:CFG.id, list:[packCarnet(C)] });
  doc.setProperties({ title:ascii(`Situation badminton - ${C.n}`), subject:'Badminton - fiche de l\'élève', author:ascii(C.n), creator:'Badminton (N\'EPS)', keywords:PDF_TAG + payload });
  const name = `${S ? 'situation' : 'fiche'}-badminton-${normName(C.n).replace(/[^a-z0-9]+/g, '-')}${S && C.sits.length > 1 ? '-' + (C.sits.indexOf(S) + 1) : ''}.pdf`;
  const blob = doc.output('blob'), fini = () => { const now = new Date().toISOString(); LS.forEach(X => X.env = now); C.u = Date.now(); save(); render(); };
  try { const f = new File([blob], name, { type:'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files:[f] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files:[f], title:name }); return fini(); } } catch(e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  fini(); toast('📄 PDF prêt : dépose-le dans Pronote');
}
/* ---------------- Fiche pour la maison : tout ce que la tablette sait de l'élève, dans son PDF ----------------
   Sans serveur, la maison ne voit rien de la classe : le prof donne à chaque élève (Pronote) un PDF qui contient
   sa fiche (besoins, situations et corrections, jamais la note), ses observations et ses matchs Elobad.
   « 📂 Continuer avec mon PDF » à la maison remet tout dans l'appli. Les PDF rendus par l'élève l'emportent aussi. */
function dossierMaison(C){
  const g = C.c || groupeActif(), db = readLS(MOD.elobad.cle) || { classes:{} };
  const ec = Object.values(db.classes || {}).sort((a, b) => (normName(b.name) === normName(g)) - (normName(a.name) === normName(g)))
    .find(k => (k.students || []).some(x => sameName(x.nom + ' ' + x.prenom, C.n)));
  const st = ec && ec.students.find(x => sameName(x.nom + ' ' + x.prenom, C.n)), p = nomPrenom(C.n, db);
  return { g, roster:[[C.n, ((NUAGE().roster[g] || []).find(x => normName(x.n || x) === normName(C.n)) || {}).s || '', p.nom, p.prenom]],
    obs:obsOf(C).map(packObs),
    elo:ec && st ? { cls:ec, m:(db.matches || []).filter(m => m.classId === ec.id && (m.playerAId === st.id || m.playerBId === st.id)), aw:(db.masteryAwards || []).filter(a => a.classId === ec.id && a.studentId === st.id) } : null };
}
function recevoirMaison(M){
  if (!M || !M.g) return;
  const nu = readLS(MOD.nuage.cle) || {}; nu.roster = nu.roster || {}; nu.obs = nu.obs || {};
  const L = (nu.roster[M.g] || []).map(x => typeof x === 'string' ? { n:x, s:'' } : x);
  (M.roster || []).forEach(([n, sx, nom, prenom]) => { if (!L.some(y => normName(y.n) === normName(n))) L.push({ n, s:sx || '' }); if (nom || prenom) ROOT.noms[normName(n)] = { nom:nom || '', prenom:prenom || '' }; });
  nu.roster[M.g] = L.sort((a, b) => a.n.localeCompare(b.n, 'fr'));
  const supp = new Set(ROOT.obsSupp || []);
  (M.obs || []).forEach(a => { const o = unpackObs(a), cur = nu.obs[o.id]; if (supp.has(o.id)) return; if (!cur || (o.u || 0) > (cur.u || 0)) nu.obs[o.id] = Object.assign(o, { s:cur ? cur.s || Date.now() : Date.now() }); });
  ecrire(MOD.nuage.cle, nu);
  if (M.elo && M.elo.cls) {
    /* on ajoute sans jamais remplacer : une tablette de classe garde tous ses matchs */
    const db = Object.assign({ classes:{}, matches:[], masteryAwards:[], activeClassId:null, adminPassword:ROOT.pin || '0000' }, readLS(MOD.elobad.cle) || {});
    const ex = Object.values(db.classes).find(k => k.id === M.elo.cls.id);
    if (!ex && !Object.values(db.classes).some(k => normName(k.name) === normName(M.elo.cls.name))) { db.classes[M.elo.cls.id] = M.elo.cls; db.activeClassId = db.activeClassId || M.elo.cls.id; }
    if (db.classes[M.elo.cls.id]) { const ids = new Set((db.matches || []).map(m => m.id)), aws = new Set((db.masteryAwards || []).map(a => a.id));
      db.matches = (db.matches || []).concat((M.elo.m || []).filter(m => !ids.has(m.id))); db.masteryAwards = (db.masteryAwards || []).concat((M.elo.aw || []).filter(a => !aws.has(a.id))); }
    ecrire(MOD.elobad.cle, db);
  }
  if (!ROOT.groupe) ROOT.groupe = M.g;
  save(); staleMod('nuage', 'elobad', 'badsitu');
}
/* Fichier de la classe pour la maison (choix de Quentin) : un seul PDF déposé sur Pronote ;
   à la maison, l'élève l'ouvre et touche son prénom : seule SA fiche entre dans l'appli */
async function pdfClasse(c){
  if (!window.jspdf) { toast('⚠️ Outil PDF absent : recharge l\'appli avec une connexion'); return; }
  const L = eleves(c); if (!L.length) return;
  toast('📄 Préparation du fichier de la classe…', 4000);
  const doc = new window.jspdf.jsPDF({ unit:'mm', format:'a4' }), W = 210, M = 16;
  const ascii = t => String(t || '').replace(/[’]/g, "'").replace(/[«»]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\xFF\n]/g, '');
  doc.setFillColor(0, 0, 145); doc.rect(0, 0, W, 26, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text('Badminton - Fiches de la classe', M, 12);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.text(ascii(`${c}  -  état du ${new Date().toLocaleDateString('fr-FR')}`), M, 20);
  doc.setTextColor(10, 22, 51); doc.setFontSize(12);
  doc.text(doc.splitTextToSize(ascii('À la maison : ouvre l\'appli Badminton, touche « Continuer avec mon PDF », choisis ce fichier puis touche ton prénom. Ta fiche revient : besoins, observations du nuage de points, situations et corrections du professeur, matchs Elobad.'), W - 2 * M), M, 38);
  const lab = courts(L); doc.setFontSize(11); let y = 62;
  L.map((n, i) => lab[i]).sort((a, b) => a.localeCompare(b, 'fr')).forEach((l, i) => { const col = i % 3; if (i && !col) y += 6.5; if (y > 282) { doc.addPage(); y = 20; } doc.text(ascii('- ' + l), M + col * 60, y); });
  const payload = await encodePacket({ t:'K', app:CFG.id, g:c, d:new Date().toISOString(),
    eleves:L.map(n => { const C = carnet(c, n); return { n, lab:lab[L.indexOf(n)], carnet:packCarnet(C), maison:dossierMaison(C) }; }) });
  save();
  doc.setProperties({ title:ascii(`Fiches badminton - ${c}`), subject:'Badminton - fiches de la classe', creator:'Badminton (N\'EPS)', keywords:PDF_TAG + payload });
  const name = `fiches-badminton-${normName(c).replace(/[^a-z0-9]+/g, '-')}.pdf`, blob = doc.output('blob');
  try { const f = new File([blob], name, { type:'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files:[f] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files:[f], title:name }); return toast('📄 Fichier prêt : dépose-le dans Pronote', 4000); } } catch(e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  toast('📄 Fichier prêt : dépose-le dans Pronote (cahier de textes ou ressource de la classe)', 5000);
}
/* élève : choisir son prénom dans le fichier de la classe */
function choisirDansClasse(p){
  return new Promise(res => {
    const E = p.eleves.slice().sort((a, b) => (a.lab || a.n).localeCompare(b.lab || b.n, 'fr'));
    const m = modal(`<h2>🏸 Touche ton prénom</h2><p class="muted">Fichier de ${esc(p.g)} du ${fdate(p.d)} : seule ta fiche est ajoutée à l'appli.</p>
      <div class="names big">${E.map((e, i) => `<button class="name-btn" data-i="${i}">${esc(e.lab || e.n)}</button>`).join('')}</div>
      <div class="btn-row"><button class="btn ghost" data-x>Annuler</button></div>`, { wide:true });
    m.querySelector('[data-x]').onclick = () => { closeModal(); res(null); };
    m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { closeModal(); res(E[+b.dataset.i]); });
  });
}
/* import : PDF rendus (un ou plusieurs) ou fichiers fiche .json ; prof → fiches des élèves, élève → sa fiche */
async function importTravaux(files){
  let ok = 0, ko = [], last = null;
  for (const f of files) {
    try {
      let p = null;
      if (/\.json$/i.test(f.name) || f.type.includes('json')) p = JSON.parse(await f.text());
      else { const txt = new TextDecoder('latin1').decode(await f.arrayBuffer()), i = txt.indexOf(PDF_TAG);
        if (i < 0) throw new Error('pas de fiche'); const m = txt.slice(i + PDF_TAG.length).match(/^[0-9A-Z $%*+\-.\/:]+/); p = await decodePacket(m[0]); }
      if (p && p.app === CFG.id && p.t === 'K') {
        if (isProf()) { toast('Ce fichier est pour les élèves, à la maison', 4000); continue; }
        const e = await choisirDansClasse(p); if (!e) continue;
        p = { t:'C', app:CFG.id, list:[e.carnet], maison:e.maison };
      }
      if (!(p && p.app === CFG.id && p.list)) throw new Error('fichier inconnu');
      ok += isProf() ? mergeCarnets(p) || 0 : mergeEleve(p); last = p.list[0];
      if (!isProf() && p.maison) recevoirMaison(p.maison);
    } catch(e) { ko.push(f.name); }
  }
  toast(`✓ ${ok} fiche${ok > 1 ? 's' : ''} importée${ok > 1 ? 's' : ''}${ko.length ? ` · ⚠️ ${ko.length} fichier${ko.length > 1 ? 's' : ''} non reconnu${ko.length > 1 ? 's' : ''}` : ''}`, 4000);
  if (ko.length) console.warn('Fichiers non reconnus :', ko);
  if (!isProf() && last) { const C = ROOT.carnets[keyOf(last.c, last.n)]; if (C) return go('carnet', { key:keyOf(C.c, C.n) }); }
  render();
}

/* ---------------- Actions ---------------- */
const ACT = {
  go: el => { if (TAB.cur !== 'carnet') showTab('carnet'); go(el.dataset.view); },
  tab: el => showTab(el.dataset.k),
  /* depuis un module : retour là où on était (la fiche) ; dans l'appli : l'accueil */
  accueil: () => { if (TAB.cur !== 'carnet') showTab('carnet'); else go('home'); },
  grpPick: () => { const cls = classes(); if (cls.length < 2) { if (isProf()) { showTab('carnet'); go('pClasses'); } return; }
    const m = modal(`<h2>👥 Groupe actif</h2><p class="muted">Utilisé partout : fiches, nuage de points, BadSitu, Elobad.</p><div class="names">${cls.map(c => `<button class="name-btn ${c === groupeActif() ? 'has' : ''}" data-g="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="btn-row"><button class="btn" data-g="">Fermer</button></div>`);
    m.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { closeModal(); if (!b.dataset.g) return; setGroupe(b.dataset.g); if (TAB.cur !== 'carnet') showTab(TAB.cur, true); else render(); renderTabs(); }); },
  renCls: async el => { const c = el.dataset.c, n = ((await textBox('👥 Nouveau nom du groupe', c)) || '').trim(); if (!n || n === c) return;
    /* renommer avec le nom d'un groupe existant = réunir les deux groupes (ex. 3 classes → « Vendredi ») */
    const nu = readLS(MOD.nuage.cle) || {}; if (nu.roster && nu.roster[c]) { const L = (nu.roster[n] || []).concat(nu.roster[c]);
      nu.roster[n] = L.filter((x, i) => L.findIndex(y => normName(y.n || y) === normName(x.n || x)) === i).sort((a, b) => String(a.n || a).localeCompare(String(b.n || b), 'fr')); delete nu.roster[c]; }
    if (nu.seance && nu.seance.c === c) nu.seance.c = n;
    Object.values(nu.obs || {}).forEach(o => { if (o.c === c) o.c = n; }); ecrire(MOD.nuage.cle, nu);
    const elo = readLS(MOD.elobad.cle); if (elo && elo.classes) {
      const tgt = Object.values(elo.classes).find(k => normName(k.name) === normName(n));
      Object.values(elo.classes).filter(k => normName(k.name) === normName(c)).forEach(k => {
        if (!tgt) { k.name = n; return; }
        k.students.forEach(st => { if (!tgt.students.some(x => normName(x.nom + ' ' + x.prenom) === normName(st.nom + ' ' + st.prenom))) tgt.students.push(st); });
        (elo.matches || []).forEach(m => { if (m.classId === k.id) m.classId = tgt.id; }); (elo.masteryAwards || []).forEach(m => { if (m.classId === k.id) m.classId = tgt.id; });
        if (elo.activeClassId === k.id) elo.activeClassId = tgt.id; delete elo.classes[k.id]; });
      ecrire(MOD.elobad.cle, elo); }
    Object.keys(ROOT.carnets).forEach(k => { const C = ROOT.carnets[k]; if (C.c === c) { delete ROOT.carnets[k]; C.c = n; const k2 = keyOf(n, C.n); if (!ROOT.carnets[k2] || (ROOT.carnets[k2].u || 0) < (C.u || 0)) ROOT.carnets[k2] = C; } });
    save(); staleMod('nuage', 'elobad'); setGroupe(n); render(); toast('✓ Groupe renommé partout'); },
  delCls: async el => { const c = el.dataset.c;
    if (!(await confirmBox('Supprimer le groupe', `Retirer la liste « ${esc(c)} » du nuage de points ? Les observations, fiches et le classement Elobad sont gardés.`, 'Supprimer', true))) return;
    const nu = readLS(MOD.nuage.cle) || {}; if (nu.roster) delete nu.roster[c]; ecrire(MOD.nuage.cle, nu); staleMod('nuage'); if (ROOT.groupe === c) setGroupe(null); render(); },
  editEleves: el => elevesModal(el.dataset.c),
  syncCls: el => { const c = el.dataset.c, L = (NUAGE().roster[c] || []).map(x => { const n = typeof x === 'string' ? x : x.n, p = nomPrenom(n);
      return { n, nom:p.nom, prenom:p.prenom, s:x.s || '' }; });
    ecrireClasses({ [c]:L }); toast('✓ Liste envoyée à Elobad'); render(); },
  setRole: el => { setTimeout(precharger, 500); if (el.dataset.r === 'prof') pinPad(() => { ROOT.role = 'prof'; UI.unlocked = true; sessionStorage.setItem(ROOT_KEY + '_prof', '1'); save(); staleMod('nuage', 'elobad'); go('home'); }); else { ROOT.role = 'eleve'; save(); go('home'); } },
  swRole: () => { if (isProf()) { UI.unlocked = false; sessionStorage.removeItem(ROOT_KEY + '_prof'); ROOT.role = 'eleve'; save(); staleMod('nuage', 'elobad'); go('home'); } else pinPad(() => { ROOT.role = 'prof'; UI.unlocked = true; sessionStorage.setItem(ROOT_KEY + '_prof', '1'); save(); staleMod('nuage', 'elobad'); go('home'); }); },
  pickCls: el => { setGroupe(el.dataset.c); go(UI.view === 'pClasses' ? 'pClasses' : 'home'); },
  openMe: el => { const C = carnet(el.dataset.c, el.dataset.n); save(); go('carnet', { key:keyOf(C.c, C.n) }); },
  addMe: async el => { const n = await textBox('Ton nom et ton prénom', ''); if (!n) return;
    const c = el.dataset.c || (await textBox('Ta classe (ex. 2nde 4)', '')) || ''; const C = carnet(c.trim(), n); save(); go('carnet', { key:keyOf(C.c, C.n) }); },
  maison: () => { const n = ($('#m-nom').value || '').trim(), c = ($('#m-cls').value || '').trim(); if (!n) return toast('Tape ton nom et ton prénom');
    const ex = Object.values(ROOT.carnets).find(C => sameName(C.n, n)), C = ex || carnet(c, n); save(); go('carnet', { key:keyOf(C.c, C.n) }); },
  ranger: el => { const C = ROOT.carnets[keyOf(el.dataset.c, el.dataset.n)]; if (C) choisirEleve(C); },
  openCarnet: el => { const C = carnet(el.dataset.c, el.dataset.n); save(); go('carnet', { key:keyOf(C.c, C.n) }); },
  needs: () => needsModal(curCarnet()),
  menage: () => { const g = menage(); render(); toast(`🧹 ${ko(Math.max(0, g))} libérés`); },
  videBs: async () => { if (!(await confirmBox('🗑 Vider BadSitu', 'Les situations ouvertes dans BadSitu sur cette tablette sont effacées. Celles enregistrées dans les fiches des élèves et « Mes situations » sont gardées.', 'Vider', true))) return;
    localStorage.removeItem(MOD.badsitu.cle); staleMod('badsitu'); render(); toast('✓ BadSitu vidé'); },
  openObs: el => { const o = (NUAGE().obs || {})[el.dataset.id]; if (o) obsModal(o); },
  saveBs: () => { autoJoin(curCarnet()); render(); },
  delSit: async el => { const C = curCarnet(), S = sitOf(C, el.dataset.id); if (!S) return;
    if (!isProf()) { if (!(await confirmBox('🗑 Supprimer ma situation', `« ${esc(S.data.title || 'Situation sans titre')} » sera retirée de ta fiche${S.env ? ' (et de la fiche du prof au prochain envoi)' : ''}.`, 'Supprimer', true))) return;
      C.sits = C.sits.filter(x => x !== S); C.sitSupp = [...new Set((C.sitSupp || []).concat(S.id))]; if (C.bsOpen === S.id) C.bsOpen = null; C.u = Date.now(); save(); render(); return toast('🗑 Situation supprimée'); }
    if (!(await confirmBox('🗑 Supprimer la situation', `« ${esc(S.data.title || 'Situation sans titre')} » de ${esc(C.n)}, avec tes corrections et ta note. Elle ne reviendra pas si l'élève renvoie son PDF, et disparaîtra des tablettes avec 📲 l'état du cycle.`, 'Supprimer', true))) return;
    C.sits = C.sits.filter(x => x !== S); ROOT.sitSupp = [...new Set((ROOT.sitSupp || []).concat(S.id))]; save(); render(); toast('🗑 Situation supprimée'); },
  delFiche: async () => { const C = curCarnet(); if (!C) return;
    if (!(await confirmBox('🗑 Supprimer la fiche', `Fiche de ${esc(C.n)} : besoins, situations, corrections et notes effacés de cette tablette (l'élève reste dans son groupe, ses observations et ses matchs sont gardés).`, 'Supprimer', true))) return;
    ROOT.sitSupp = [...new Set((ROOT.sitSupp || []).concat(C.sits.map(S => S.id)))];
    delete ROOT.carnets[keyOf(C.c, C.n)]; Object.keys(ROOT.alias || {}).forEach(k => { if (ROOT.alias[k] === keyOf(C.c, C.n)) delete ROOT.alias[k]; });
    UI.key = null; save(); go('home'); toast('🗑 Fiche supprimée'); },
  dropNeed: el => { const C = curCarnet(), id = el.dataset.id; C.bes = C.bes.filter(x => x !== id); C.autres = (C.autres || []).filter(a => a.id !== id);
    if (C.prio === id) { C.prio = C.bes[0] || null; C.refPrio = C.prio; C.ref = C.prio ? new Date().toISOString() : null; }
    C.bu = C.u = Date.now(); save(); render(); toast('Besoin retiré'); },
  /* l'élève déclare avoir progressé : le besoin passe dans « Besoins dépassés » (gardé dans la fiche, vu par le prof) */
  doneNeed: async el => { const C = curCarnet(), id = el.dataset.id, txt = besoinTxt(C, id);
    if (!(await confirmBox('🏅 J\'ai progressé', `Tu n'as plus besoin de travailler « ${esc(txt)} » ? Il sera rangé dans tes besoins dépassés.`, 'Oui, j\'ai progressé'))) return;
    C.depasses = (C.depasses || []).filter(x => x.id !== id).concat({ id, txt, fam:besoinFam(C, id), d:new Date().toISOString() });
    C.bes = C.bes.filter(x => x !== id); C.autres = (C.autres || []).filter(a => a.id !== id);
    if (C.prio === id) { C.prio = C.bes[0] || null; C.refPrio = C.prio; C.ref = C.prio ? new Date().toISOString() : null; }
    C.bu = C.u = Date.now(); save(); render(); toast('🏅 Bravo ! Choisis un nouveau besoin à travailler', 3500); },
  prioNeed: el => { const C = curCarnet(); C.prio = el.dataset.id; C.ref = new Date().toISOString(); C.refPrio = C.prio; C.bu = C.u = Date.now(); save(); render(); },
  delObs: async el => { const id = el.dataset.id, nu = readLS(MOD.nuage.cle) || {}, o = (nu.obs || {})[id];
    if (!(await confirmBox('🗑 Supprimer l\'observation', `Observation${o ? ` du ${fdate(o.d)} (${o.sh.length} frappes)` : ''} supprimée de la fiche et du nuage de points. ${isProf() ? 'Elle disparaîtra aussi des tablettes élèves avec 📲 l\'état du cycle.' : ''}`, 'Supprimer', true))) return;
    if (nu.obs) delete nu.obs[id]; if (nu.panes) Object.keys(nu.panes).forEach(k => { if (nu.panes[k] === id) nu.panes[k] = null; });
    ecrire(MOD.nuage.cle, nu); ROOT.obsSupp = [...new Set((ROOT.obsSupp || []).concat(id))]; save(); staleMod('nuage'); render(); toast('🗑 Observation supprimée'); },
  /* nuage de points avec le nom de l'élève déjà rempli (pont.js) ; l'observateur choisit le sien */
  observer: () => { const C = curCarnet(); if (C) sessionStorage.setItem('bqd_joueur', JSON.stringify({ n:C.n, c:C.c, t:Date.now() })); staleMod('nuage'); showTab('nuage'); },
  newSit: () => { const C = curCarnet(); if (!isProf() && !C.bes.filter(id => besoinTxt(C, id)).length) { toast('🧭 Identifie d\'abord tes besoins (sous ton nuage de points)', 4000); return ACT.needs(); }
    if (!isProf()) autoJoin(C);   /* rien de ce qui a été écrit ne se perd */
    openBadSitu(C, bsEmpty(), isProf() ? null : 'new'); },
  ficheSave: () => { const C = curCarnet(); if (!C) return; autoJoin(C);
    if (!C.sits.length) return toast('✏️ Crée d\'abord ta situation avec BadSitu', 4000);
    render(); rendrePDF(C, null); },
  openSit: el => { const C = curCarnet(), S = sitOf(C, el.dataset.id); if (!S) return; if (!isProf()) autoJoin(C); openBadSitu(C, S.data, S.id); },
  openSitc: el => { const C = curCarnet(), S = sitOf(C, el.dataset.id); if (S && S.prof && S.prof.sitc) openBadSitu(C, S.prof.sitc, null); },
  send: el => { UI.sit = el.dataset.id; go('send'); },
  sentOk: () => { const C = curCarnet(), S = sitOf(C, UI.sit), now = new Date().toISOString(); (S ? [S] : C.sits.filter(x => !x.env)).forEach(x => x.env = now); C.u = Date.now(); save(); go('carnet'); },
  pdfClasse: el => pdfClasse(el.dataset.c),
  seanceJour: () => { const S = seanceDuJour(null, true); if (!S) { toast('Importe d\'abord un groupe (👥 Groupes)'); return; } UI.seance = S.id; if (TAB.cur !== 'carnet') showTab('carnet'); go('pSeance'); },
  openSeance: el => { UI.seance = el.dataset.id; go('pSeance'); },
  openLecon: el => { const S = lecon(groupeActif(), +el.dataset.num, true); save(); UI.seance = S.id; go('pSeance'); },
  cycleNb: el => { const g = groupeActif(); if (!g) return; const used = Math.max(0, ...seances(g).filter(S => S.d || Object.keys(S.appel || {}).length || S.infos).map(S => S.num));
    const n = Math.max(1, used, nbLecons(g) + +el.dataset.d); ROOT.cycleNb = Object.assign({}, ROOT.cycleNb, { [g]:n }); save(); render(); },
  appel: el => { const S = seanceCour(); if (!S) return; const k = normName(el.dataset.n), v = (S.appel || {})[k] || 'P';
    S.appel = S.appel || {}; S.appel[k] = APPEL_ORDRE[(APPEL_ORDRE.indexOf(v) + 1) % APPEL_ORDRE.length]; S.appelOk = true; save(); render(); },
  appelOk: () => { const S = seanceCour(); if (!S) return; S.appelOk = true; S.appel = S.appel || {}; eleves(S.g).forEach(n => { const k = normName(n); if (!S.appel[k]) S.appel[k] = 'P'; }); save(); render(); toast('✔ Appel enregistré'); },
  eloMin: async () => { const S = seanceCour(); if (!S) return; const v = await textBox('🏆 Minutes passées sur Elobad', String(minutes(eloMsLive(S)))); if (v == null) return;
    const n = parseInt(String(v).replace(/[^0-9]/g, ''), 10); if (isNaN(n)) return; if (CHRONO.id === S.id) chronoStop(); S.eloMs = n * 60000; save(); render(); },
  bsDemande: el => { const S = seanceCour(); if (!S) return; S.bs = el.checked; save(); render(); },
  delSeance: async () => { const S = seanceCour(); if (!S || !(await confirmBox('🗑 Vider la leçon', `Leçon ${S.num} : date, infos, appel, temps Elobad et notes effacés.`, 'Vider', true))) return;
    if (CHRONO.id === S.id) { CHRONO.t0 = 0; CHRONO.id = null; } delete ROOT.seances[S.id]; save(); go('pSeances'); },
  exportSeances: () => exportSeances(),
  pdf: el => { const C = curCarnet(); rendrePDF(C, sitOf(C, el.dataset.id)); },
  sendFile: async () => { const C = curCarnet(); await downloadJSON({ neps:'carnet', app:CFG.id, list:[packCarnet(C)] }, `fiche-${normName(C.n).replace(/ /g, '-')}.json`); },
  realise: el => { const C = curCarnet(), S = sitOf(C, el.dataset.id); if (!S) return; const today = new Date().toISOString().slice(0, 10);
    S.real = S.real || []; const d0 = S.real.find(d => d.slice(0, 10) === today), e0 = (S.journal || {})[d0] || {};
    let r = e0.r != null ? e0.r : null;
    const m = modal(`<h2>✅ Ma séance du ${new Date().toLocaleDateString('fr-FR')}</h2><p class="muted">${esc(S.data.title || 'Ma situation')}</p>
      <label class="lbl">Ma réussite</label><div class="pert-row">${REUSSITE.map((x, i) => `<button class="pert-btn ${r === i ? 'on' : ''}" style="--pc:#1F8D6B" data-r="${i}">${x.e} ${x.t}</button>`).join('')}</div>
      <label class="lbl">Mon résultat <span class="muted">(ex. 7 / 10 dans la zone)</span></label><input id="j-res" class="big-input" style="width:100%;max-width:none" value="${esc(e0.res || '')}">
      <label class="lbl">Ce que j'ai appris, ce que je dois améliorer</label><textarea id="j-t" rows="3">${esc(e0.t || '')}</textarea>
      <div class="btn-row spread"><button class="btn ghost" data-x>Annuler</button><button class="btn green keep-txt" data-ok>✓ Enregistrer</button></div>`);
    m.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { r = +b.dataset.r; m.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); });
    m.querySelector('[data-x]').onclick = closeModal;
    m.querySelector('[data-ok]').onclick = () => { const d = d0 || new Date().toISOString(); if (!d0) S.real.push(d);
      S.journal = Object.assign({}, S.journal, { [d]:{ r, res:$('#j-res').value.trim(), t:$('#j-t').value.trim() } }); S.u = Date.now(); C.u = Date.now(); save(); closeModal(); render(); toast('✅ Séance notée, bravo !'); }; },
  profOpenSit: el => { const C = curCarnet(), S = sitOf(C, el.dataset.id); if (!S) return; keepCorr(C); openBadSitu(C, (S.prof && S.prof.sitc) || S.data, S.id); },
  profJoinSit: el => { const C = curCarnet(), S = sitOf(C, el.dataset.id), s = bsCurrent(); if (!S || bsVide(s)) return; keepCorr(C); S.prof = Object.assign({}, S.prof, { sitc:propre(s) }); save(); render(); toast('📎 Version corrigée jointe'); },
  profDropSitc: el => { const C = curCarnet(), S = sitOf(C, el.dataset.id); if (S && S.prof) { keepCorr(C); delete S.prof.sitc; save(); render(); } },
  setPert: el => { const C = curCarnet(), S = sitOf(C, el.dataset.id), v = +el.dataset.v; if (!S) return; keepCorr(C); S.prof = Object.assign({}, S.prof, { pert:S.prof && S.prof.pert === v ? null : v }); save(); render(); },
  saveRetour: el => { const C = curCarnet(), S = sitOf(C, el.dataset.id); if (!S) return; keepCorr(C); S.prof = Object.assign({}, S.prof, { d:new Date().toISOString() }); delete S.prof.nouv; save(); render(); toast('✓ Retour enregistré : il partira avec 📲 l\'état du cycle'); },
  cycleObs: el => { UI.cycleObs = el.checked; render(); },
  exportCsv: () => exportCsv(),
  /* vide les caches hors ligne de l'appli (jamais les données : localStorage n'est pas touché) et recharge */
  forceMaj: async () => {
    if (!navigator.onLine) return toast('⚠️ Connecte la tablette à internet d\'abord');
    try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) if (r.scope.startsWith(new URL('./', location).href)) await r.unregister();
      if (window.caches) for (const k of await caches.keys()) if (k.startsWith('badminton-qd-')) await caches.delete(k); } catch(e){}
    location.replace(location.pathname + '?maj=' + Date.now()); },
  backup: async () => { await downloadJSON(await encodeBackup(ROOT), `sauvegarde-badminton-${new Date().toISOString().slice(0, 10)}.json`); ROOT.lastBackup = Date.now(); save(); render(); },
  setPin: async () => { const p = await textBox('Nouveau code (4 chiffres)', ''); if (!/^\d{4}$/.test(p || '')) return p && toast('4 chiffres'); ROOT.pin = p; save(); staleMod('nuage', 'elobad'); toast('✓ Code changé pour toute l\'appli'); },
  wipe: async () => { if (await confirmBox('Effacer les fiches', 'Toutes les fiches, corrections et notes de cette tablette seront effacées. As-tu fait une sauvegarde ?', 'Effacer', true)) { ROOT.carnets = {}; save(); go('home'); } },
};
/* les corrections tapées sont gardées quand la fiche se redessine */
const keepCorr = C => $$('.corr-in').forEach(t => { const S = sitOf(C, t.dataset.id); if (S) S.prof = Object.assign({}, S.prof, { corr:t.value.trim() }); });
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]'); if (!el || (el.tagName === 'INPUT' && el.type !== 'checkbox')) return;
  if (el.tagName === 'INPUT') return setTimeout(() => ACT[el.dataset.action] && ACT[el.dataset.action](el, e));
  const f = ACT[el.dataset.action]; if (f) f(el, e);
});
/* séance : consigne et notes gardées à la frappe */
document.addEventListener('input', e => { const t = e.target, S = seanceCour(); if (!S) return;
  if (t.classList.contains('sc-notes')) { S.notes = t.value; save(); } else if (t.classList.contains('sc-infos')) { S.infos = t.value; save(); } else if (t.classList.contains('sc-date')) { S.d = t.value; save(); } else if (t.classList.contains('sc-consigne')) { S.consigne = t.value; save(); } });
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.action === 'importTravaux' && el.files.length) { await importTravaux([...el.files]); el.value = ''; return; }
  if (el.dataset.action === 'importElo' && el.files[0]) { const f = el.files[0]; el.value = ''; await importEloResultats(f, el.dataset.c); return; }
  if (el.dataset.action === 'importClasse' && el.files[0]) { const f = el.files[0]; el.value = ''; await importClasse(f); return; }
  if (el.dataset.action !== 'restore' || !el.files[0]) return;
  try { const o = JSON.parse(await el.files[0].text());
    if (o.neps === 'carnet') { const n = mergeCarnets(o); toast(`✓ ${n} fiche${n > 1 ? 's' : ''}`); }
    else { const r = await decodeBackup(o); if (await confirmBox('Restaurer', 'Remplacer les fiches de la tablette par la sauvegarde ?', 'Restaurer', true)) { ROOT = Object.assign(ROOT, r, { role:ROOT.role }); Object.values(ROOT.carnets).forEach(migre); save(); toast('✓ Restauré'); } }
    go('home');
  } catch(err) { toast('⚠️ ' + err.message); }
});
/* retour depuis un module (bouton précédent) : on relit les données */
addEventListener('pageshow', e => { if (e.persisted) render(); });
/* un module modifie ses données dans son cadre : l'accueil relit tout quand on revient dessus (showTab → render) */
addEventListener('visibilitychange', () => { if (!document.hidden && TAB.cur === 'carnet' && ['home', 'carnet', 'elo'].includes(UI.view)) { const a = document.activeElement; if (!a || !a.classList.contains('corr-in')) render(); } });

/* ---------------- Démarrage ---------------- */
loadRoot();
UI.key = ROOT.cur;
$('#signature').innerHTML = `<span>by</span> <b>${esc(CFG.author)}</b>`;
$('#app-version').textContent = 'v' + APP_VERSION;
/* le code prof est redemandé à chaque ouverture de l'appli, pas en revenant de BadSitu ou d'Elobad */
UI.unlocked = ROOT.role === 'prof' && sessionStorage.getItem(ROOT_KEY + '_prof') === '1';
if (UI.key && ROOT.carnets[UI.key] && ROOT.role) UI.view = 'carnet';
render();
try { history.replaceState({ v:UI.view, key:UI.key, tab:'carnet' }, ''); } catch(e){}
if (ROOT.role) precharger();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
