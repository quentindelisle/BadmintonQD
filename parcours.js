/* =====================================================================
   Badminton · carnet de l'élève et espace enseignant
   Parcours en 6 étapes :
     1. Diagnostic avec le nuage de points (manque repéré)
     2. Besoins : un ou plusieurs dans le panel (+ « Autre »), dont un prioritaire
     3. Situation écrite dans BadSitu pour corriger le besoin prioritaire
     4. Enseignant : corrections + note de pertinence (5 niveaux, jamais visible par l'élève)
     5. L'élève réalise sa situation (séances cochées)
     6. Matchs Elobad + nouvelles observations : progrès avant / après le choix du besoin
   Données : carnets dans le stockage de l'appli ; lecture directe (même adresse) des
   observations du nuage, de la situation en cours de BadSitu et du classement Elobad.
   Où sont les données (sans connexion, plusieurs tablettes) :
     · matchs Elobad : tablette de l'enseignant (mode prof) ;
     · observations du nuage : tablettes élèves, envoyées au prof par QR (dans le nuage) ;
     · situations : écrites en classe ou à la maison, rendues en PDF dans Pronote (« Travail à faire ») ;
       le PDF contient le carnet de l'élève : l'enseignant importe les PDF et chaque situation retombe dans la fiche.
   Transferts : PDF Pronote ou QR C (carnet élève → prof), QR V (retours prof → tablettes élèves, sans la note).
   ===================================================================== */
'use strict';
const ROOT_KEY = 'neps_app_' + CFG.id;
const MOD = CFG.modules, FAM = CFG.familles, PERT = CFG.pertinence;
let ROOT;
function loadRoot(){
  try { ROOT = JSON.parse(localStorage.getItem(ROOT_KEY) || 'null'); } catch(e){ ROOT = null; }
  ROOT = Object.assign({ role:null, pin:'0000', carnets:{}, cur:null, lastBackup:null }, ROOT || {});
}
function save(){ try { localStorage.setItem(ROOT_KEY, JSON.stringify(ROOT)); } catch(e){ toast('⚠️ Mémoire pleine'); } }
const readLS = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch(e){ return null; } };
const UI = { view:'home', unlocked:false, key:null, cls:null, edit:false };
const isProf = () => ROOT.role === 'prof' && UI.unlocked;

const capName = s => String(s || '').trim().toLowerCase().replace(/(^|[\s\-'’])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
const normName = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
const keyOf = (c, n) => (c || '') + '|' + normName(n);
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const fdate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit' }); };
const fdateH = iso => { const d = new Date(iso); return isNaN(d) ? '' : fdate(iso) + ' ' + d.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }); };

/* ---------------- Carnets ---------------- */
function carnet(c, n, create = true){
  const k = keyOf(c, n);
  if (!ROOT.carnets[k] && create) ROOT.carnets[k] = { c:c || '', n:capName(n), bes:[], autres:[], prio:null, ref:null, sit:null, env:null, prof:{}, real:[], u:Date.now() };
  return ROOT.carnets[k] || null;
}
const curCarnet = () => ROOT.carnets[UI.key] || null;
const besoinTxt = (C, id) => { if (!id) return ''; const b = CFG.besoins.find(x => x.id === id) || (C.autres || []).find(x => x.id === id); return b ? b.txt : ''; };
const besoinFam = (C, id) => { const b = CFG.besoins.find(x => x.id === id); return b ? b.fam : 'autre'; };
const besoinInd = id => { const b = CFG.besoins.find(x => x.id === id); return b && b.ind || null; };
/* étape où en est l'élève (1 à 6) */
function etape(C){
  if (!C.prio || !C.ref) return obsOf(C).length || C.skipObs ? 2 : 1;
  if (!C.sit) return 3;
  if (!C.prof || !C.prof.d) return 4;
  if (!C.real.length) return 5;
  return 6;
}

/* ---------------- Module nuage de points : lecture des observations ---------------- */
const NUAGE = () => Object.assign({ obs:{}, roster:{}, seance:null }, readLS(MOD.nuage.cle) || {});
function obsOf(C){
  const k = normName(C.n);
  return Object.values(NUAGE().obs).filter(o => o.sh && o.sh.length && normName(o.j) === k && (!C.c || !o.c || o.c === C.c))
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
function stats(sh){
  const ins = sh.filter(s => !s.f), n = sh.length, dx = (CT.L - CT.NET) / 3, dy = (CT.SO - CT.SI) / 3;
  const dep = [0, 0, 0], wid = [0, 0, 0], z = new Set();
  ins.forEach(s => { const i = Math.min(2, Math.max(0, Math.floor((s.x - CT.NET) / dx))), j = Math.min(2, Math.max(0, Math.floor((s.y - CT.SI) / dy)));
    dep[i]++; wid[j]++; z.add(i * 3 + j); });
  const esp = Math.min(100, Math.round(area(hull(ins)) / ((CT.L - CT.NET) * (CT.SO - CT.SI)) * 100));
  const t = id => sh.filter(s => s.t === id).length;
  return { n, nin:ins.length, D:t('D'), N:t('N'), A:t('A'), win:sh.filter(s => s.p && !s.f).length,
    out:sh.filter(s => s.f === 1).length, net:sh.filter(s => s.f === 2).length, dep, wid, esp, zones:z.size, centres:pct(wid[1], ins.length) };
}
/* Indicateurs suivis (sens : +1 = plus c'est mieux, -1 = moins c'est mieux) */
const IND = {
  espace:   { nom:'Espace de jeu exploité',      s:+1, v:st => st.esp },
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
/* besoins suggérés par le nuage (mêmes règles que les « pistes de travail » du nuage) */
function suggestions(st){
  if (!st || !st.n) return [];
  const out = [], pd = i => pct(st.dep[i], st.nin), pw = i => pct(st.wid[i], st.nin);
  if (st.nin && pd(2) < 20) out.push('esp1');
  if (st.nin && pd(0) < 15) out.push('esp2');
  if (st.nin && Math.min(pw(0), pw(2)) < 15) out.push('esp3');
  if (st.nin && st.centres >= CFG.eje.centres) out.push('esp4');
  if (pct(st.A, st.n) < 15) out.push('fav1');
  if (pct(st.N, st.n) >= 50) out.push('vit1');
  if (pct(st.D, st.n) >= 60) out.push('def1');
  if (pct(st.net, st.n) >= 10) out.push('svc2');
  if (pct(st.out, st.n) >= 15) out.push('def3');
  return out;
}

/* ---------------- Module BadSitu : situation en cours, ouverture d'une situation ---------------- */
const BS_UI = { activeMode:'placement', activePlayer:0, activeShot:'service', activeZoneType:'autorisee', pendingShotStart:null, flashLabels:[],
  selectedAnnotation:null, lastPlacedShot:'service', isPlayingShots:false, playIndex:-1, view:'3d', camAz:-72, camEl:26, v3:true };
const bsEmpty = () => ({ title:'', workKey:'multivolant', deviceText:'', players:[
  { id:0, label:'Joueur vert', color:'#4caf50', zoneId:null }, { id:1, label:'Partenaire', color:'#e53935', zoneId:null }, { id:2, label:'Partenaire 2', color:'#e53935', zoneId:null }], shots:[], zoneAnnotations:[] });
const bsState = () => readLS(MOD.badsitu.cle);
function bsCurrent(){ const s = bsState(); return s && s.situations ? s.situations[s.currentSituationIndex || 0] || null : null; }
const FORMES = { matchTheme:'Match à thème', routine:'Routine', multivolant:'Multivolant', posteFixe:'Poste fixe', libre:'Libre' };
const bsVide = s => !s || !(s.title || s.goal || s.deviceText || (s.shots || []).length || (s.zoneAnnotations || []).length || s.multi || s.posteFixe || s.theme);
/* écrit l'élève et son besoin en tête de BadSitu ; avec sit, l'ouvre comme une nouvelle situation */
function openBadSitu(C, sit){
  let s = bsState();
  if (!s || !Array.isArray(s.situations) || !s.situations.length) s = { meta:{}, situations:[bsEmpty()], currentSituationIndex:0, ui:Object.assign({}, BS_UI) };
  s.meta = Object.assign({}, s.meta, { studentName:C.n, theme:besoinTxt(C, C.prio) });
  if (C.prio && !s.meta.themeWhy) s.meta.themeWhy = 'Besoin repéré avec le nuage de points.';
  if (sit) {
    const copy = JSON.parse(JSON.stringify(sit)), cur = s.situations[s.currentSituationIndex || 0];
    if (bsVide(cur)) s.situations[s.currentSituationIndex || 0] = copy;
    else { s.situations.push(copy); s.currentSituationIndex = s.situations.length - 1; }
    const k = copy.workKey;
    s.ui = Object.assign({}, BS_UI, s.ui, { activeMode: k === 'posteFixe' ? 'pfCible' : k === 'multivolant' ? 'mvCible' : k === 'routine' ? 'frappe' : 'placement', isPlayingShots:false, playIndex:-1, pendingShotStart:null, selectedAnnotation:null, flashLabels:[] });
  }
  try { localStorage.setItem(MOD.badsitu.cle, JSON.stringify(s)); } catch(e){ toast('⚠️ Mémoire pleine'); return; }
  if (!isProf()) { C.bsOpen = true; save(); }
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

/* ---------------- Module Elobad : classement ---------------- */
function eloOf(C){
  const db = readLS(MOD.elobad.cle); if (!db || !db.classes) return null;
  const k = normName(C.n);
  for (const cl of Object.values(db.classes)) {
    const s = (cl.students || []).find(x => normName(x.nom + ' ' + x.prenom) === k || normName(x.prenom + ' ' + x.nom) === k);
    if (s) { const m = (db.matches || []).filter(x => x.playerAId === s.id || x.playerBId === s.id);
      const after = C.ref ? m.filter(x => x.date >= Date.parse(C.ref)).length : 0;
      return { elo:s.elo, mj:m.length, after, v:s.v || 0, cls:cl.name }; }
  }
  return null;
}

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
const TABS = [ { k:'carnet', ico:'📒', nom:'Carnet' }, { k:'nuage', ico:'🔍', nom:'Nuage de points' }, { k:'badsitu', ico:'✏️', nom:'BadSitu' }, { k:'elobad', ico:'🏆', nom:'Elobad', prof:true } ];
const TAB = { cur:'carnet', stale:{} };
function renderTabs(){
  const el = $('#tabs'); if (!el) return;
  const L = TABS.filter(t => !t.prof || isProf() || TAB.cur === t.k);
  const g = ROOT.role ? groupeActif() : '';
  el.innerHTML = L.map(t => `<button class="tab ${TAB.cur === t.k ? 'on' : ''}" data-action="tab" data-k="${t.k}" aria-label="${t.nom}"><span class="ico">${t.ico}</span><span class="tl">${t.nom}</span></button>`).join('')
    + (g ? `<button class="grp-pill" data-action="grpPick" title="Groupe actif (toucher pour changer)">👥 <b>${esc(g)}</b></button>` : '');
  el.hidden = !ROOT.role;
}
function showTab(k, reload){
  TAB.cur = k; document.body.classList.toggle('in-module', k !== 'carnet');
  $$('#frames iframe').forEach(f => f.hidden = f.dataset.k !== k);
  if (k !== 'carnet') {
    let f = $(`#frames iframe[data-k="${k}"]`);
    if (!f) { f = document.createElement('iframe'); f.dataset.k = k; f.allow = 'camera; fullscreen; clipboard-write'; f.title = MOD[k].nom; f.src = MOD[k].url + 'index.html'; $('#frames').appendChild(f); }
    else if (reload || TAB.stale[k]) f.contentWindow.location.reload();
    TAB.stale[k] = false;
  } else render();
  renderTabs();
}
const staleMod = (...ks) => ks.forEach(k => TAB.stale[k] = true);
/* liens vers un module : on reste dans l'appli */
const modLink = (k, txt, cls = '') => `<button class="btn keep-txt ${cls}" data-action="tab" data-k="${k}">${txt}</button>`;

/* ---------------- Barre haute ---------------- */
const icoBtn = (ico, label, attrs = '', cls = '') => `<button class="btn ico-btn ${cls}" ${attrs} aria-label="${label}" title="${label}">${ico}</button>`;
const homeBtn = () => icoBtn('⌂', 'Accueil', 'data-action="go" data-view="home"');
function roleSwitch(){
  if (!ROOT.role) return '';
  const p = isProf();
  return `<button class="role-tg ${p ? 'is-prof' : 'is-el'}" data-action="swRole" aria-label="${p ? 'Passer en mode élève' : 'Passer en mode prof'}" title="${p ? 'Mode élève' : 'Mode prof'}"><span class="rt-a">${p ? '🧑‍🏫' : '🧒'}</span><span class="rt-arrow">➜</span><span class="rt-b">${p ? '🧒' : '🧑‍🏫'}</span></button>`;
}
function setTop(main, sub, right = ''){ $('#tb-main').textContent = main; $('#tb-sub').textContent = sub || ''; $('#tb-right').innerHTML = right + roleSwitch(); }
function go(view, o = {}){ Object.assign(UI, o); UI.view = view;
  /* le carnet ouvert est retenu : on y revient après être passé par BadSitu ou le nuage */
  const cur = view === 'carnet' ? UI.key : view === 'home' ? null : ROOT.cur; if (cur !== ROOT.cur) { ROOT.cur = cur; save(); }
  render(); window.scrollTo(0, 0); }

function render(){
  stopScan(); clearInterval(qrTimer);
  const m = $('#main'); let v = UI.view;
  if (!ROOT.role) { setTop(CFG.name, CFG.sub); m.innerHTML = viewRole(); renderTabs(); return; }
  const prof = isProf();
  const elViews = ['home', 'carnet', 'send', 'receive'], profViews = ['home', 'carnet', 'pRecup', 'pRetours', 'pReglages', 'pClasses'];
  if (!(prof ? profViews : elViews).includes(v)) v = UI.view = 'home';
  if (v === 'carnet' && !curCarnet()) v = UI.view = 'home';
  if (v === 'home') { setTop(CFG.name, prof ? 'Espace enseignant' : CFG.sub); m.innerHTML = prof ? viewProfHome() : viewHomeEleve(); }
  else if (v === 'carnet') { const C = curCarnet();
    setTop((prof ? '📋 ' : '📒 ') + C.n, (C.c ? C.c + ' · ' : '') + (prof ? 'Carnet de l\'élève' : 'Mon carnet de progrès'), homeBtn()); m.innerHTML = prof ? viewProfCarnet(C) : viewCarnet(C); }
  else if (v === 'send') { setTop('📤 Envoyer au prof', 'QR à scanner par l\'enseignant', icoBtn('↩', 'Retour au carnet', 'data-action="go" data-view="carnet"')); m.innerHTML = `<div class="card"><div id="qr-area"></div></div>`; afterSend(); }
  else if (v === 'receive') { setTop('📷 Retour du prof', 'Scanne le QR de l\'enseignant', homeBtn()); m.innerHTML = `<div id="scan-area"></div>`; afterReceive(); }
  else if (v === 'pRecup') { setTop('📥 Récupérer les carnets', 'QR des tablettes élèves', homeBtn()); m.innerHTML = `<div class="card"><p class="muted">Chaque élève ouvre son carnet et touche 📤. Scanne les QR les uns après les autres.</p><div id="recup-list"></div></div><div id="scan-area"></div>`; afterRecup(); }
  else if (v === 'pRetours') { setTop('📲 Envoyer les retours', 'Corrections pour les tablettes élèves (sans la note de pertinence)', homeBtn()); m.innerHTML = viewRetours(); afterRetours(); }
  else if (v === 'pReglages') { setTop('⚙️ Réglages', '', homeBtn()); m.innerHTML = viewReglages(); }
  else if (v === 'pClasses') { setTop('👥 Groupes', 'Importés une fois, valables partout (carnet, nuage de points, Elobad)', homeBtn()); m.innerHTML = viewClasses(); }
  renderTabs();
}

function viewRole(){
  return `<div class="home"><img class="home-logo" src="icons/icon-512.png" alt="">
    <div class="sec-head center-head"><div class="sec-title">${esc(CFG.name)}</div><div class="sec-sub">${esc(CFG.sub)}</div></div>
    <div class="home-grid two"><button class="home-btn prof" data-action="setRole" data-r="prof" aria-label="Tablette enseignant"><span class="ico">🧑‍🏫</span>Enseignant</button>
    <button class="home-btn saisie" data-action="setRole" data-r="eleve" aria-label="Tablette élève"><span class="ico">🧒</span>Élève</button></div></div>`;
}
const openPdfBtn = (t = '📂 Ouvrir mon PDF') => `<label class="btn keep-txt">${t}<input type="file" accept=".pdf,application/pdf,.json,application/json" hidden data-action="importTravaux"></label>`;
/* Journal des séances : date (C.real) + réussite, résultat, remarque (C.journal[date]) */
const REUSSITE = [{ e:'😕', t:'Pas réussi' }, { e:'🙂', t:'À moitié' }, { e:'😀', t:'Réussi' }, { e:'🤩', t:'Très bien réussi' }];
function journalHtml(C){
  if (!C.real.length) return '';
  const J = C.journal || {};
  return `<div class="journal">${C.real.slice().reverse().map(d => { const e = J[d] || {}, R = REUSSITE[e.r];
    return `<div class="jr"><span class="jr-d">${fdate(d)}</span>${R ? `<span class="jr-r" title="${R.t}">${R.e} ${R.t}</span>` : ''}${e.res ? `<span class="tag">${esc(e.res)}</span>` : ''}${e.t ? `<span class="jr-t">${esc(e.t)}</span>` : ''}</div>`; }).join('')}</div>`;
}
/* les 6 étapes du cycle, en frise */
const ETAPES = [
  { ico:'🔍', nom:'Observer', mod:'nuage' }, { ico:'🧭', nom:'Mes besoins' }, { ico:'✏️', nom:'Ma situation', mod:'badsitu' },
  { ico:'🧑‍🏫', nom:'Retour du prof' }, { ico:'🏸', nom:'Je m\'entraîne' }, { ico:'📈', nom:'Mes progrès', mod:'elobad' } ];
function frise(cur){
  return `<div class="frise">${ETAPES.map((e, i) => `<div class="fr-step ${i + 1 < cur ? 'done' : i + 1 === cur ? 'now' : ''}"><span class="fr-n">${i + 1 < cur ? '✓' : i + 1}</span><span class="fr-i">${e.ico}</span><span class="fr-t">${e.nom}</span></div>`).join('')}</div>`;
}
const modBtns = () => `<div class="mod-row">${Object.entries(MOD).filter(([k]) => k !== 'elobad' || isProf()).map(([k, M]) => `<button class="mod-btn mod-${k}" data-action="tab" data-k="${k}"><span class="ico">${M.ico}</span>${esc(M.nom)}</button>`).join('')}</div>`;

/* ---------------- Élève : accueil (choix de son nom) ---------------- */
function viewHomeEleve(){
  const cls = classes(), c = groupeActif();
  const list = c ? eleves(c) : [], recent = Object.values(ROOT.carnets).sort((a, b) => b.u - a.u).slice(0, 6);
  return `<div class="home home-l">${frise(0)}
    ${list.length || cls.length > 1 ? '' : '<!--'}<div class="card"><h2>🏫 En classe : touche ton nom</h2>
      ${cls.length > 1 ? `<div class="chips">${cls.map(x => `<button class="chip ${x === c ? 'on' : ''}" data-action="pickCls" data-c="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
      ${list.length ? `<div class="names">${list.map(n => { const C = carnet(c, n, false);
        return `<button class="name-btn ${C ? 'has' : ''}" data-action="openMe" data-c="${esc(c)}" data-n="${esc(n)}">${esc(n)}${C ? `<small>étape ${etape(C)}/6</small>` : ''}</button>`; }).join('')}</div>`
        : `<p class="muted">Pas d'élève dans ce groupe sur cette tablette.</p>`}
      ${list.length ? `<div class="btn-row"><button class="btn keep-txt" data-action="addMe" data-c="${esc(c)}">➕ Je ne suis pas dans la liste</button></div>` : ''}</div>${list.length || cls.length > 1 ? '' : '-->'}
    <div class="card maison"><h2>🏠 À la maison</h2>
      <p>Tape ton nom pour ouvrir ton carnet, écrire ta situation dans BadSitu et la rendre sur Pronote. Ton prof la remet dans ta fiche.</p>
      <div class="maison-row"><input id="m-nom" placeholder="Nom et prénom" value="" autocomplete="off" list="m-noms"><input id="m-cls" placeholder="Groupe ou classe" value="${esc(c)}" autocomplete="off">
        <button class="btn primary keep-txt" data-action="maison">📒 Ouvrir mon carnet</button></div>
      <datalist id="m-noms">${Object.values(ROOT.carnets).map(C => `<option value="${esc(C.n)}">`).join('')}</datalist>
      <div class="btn-row">${openPdfBtn('📂 Continuer avec mon PDF')}</div><small class="muted">Ton PDF déjà rendu contient tout ton travail : ouvre-le pour le reprendre.</small></div>
    ${!list.length && recent.length ? `<div class="card"><h3>Carnets de la tablette</h3><div class="names">${recent.map(C => `<button class="name-btn has" data-action="openMe" data-c="${esc(C.c)}" data-n="${esc(C.n)}">${esc(C.n)}<small>étape ${etape(C)}/6</small></button>`).join('')}</div></div>` : ''}
    <div class="card"><h3>Les outils du cycle</h3>${modBtns()}</div></div>`;
}

/* ---------------- Élève : carnet en 6 étapes ---------------- */
function kpiRow(st){
  return `<div class="kpis"><div class="kpi"><b>${st.n}</b><span>🏸 frappes</span></div><div class="kpi"><b>${st.esp}%</b><span>📐 espace</span></div>
    <div class="kpi"><b>${pct(st.A, st.n)}%</b><span>↘ offensif</span></div><div class="kpi"><b>${pct(st.out + st.net, st.n)}%</b><span>✖ fautes</span></div></div>`;
}
function stepCard(i, cur, body){
  const e = ETAPES[i - 1];
  return `<section class="step ${i < cur ? 'done' : i === cur ? 'now' : 'todo'}"><div class="step-h"><span class="stp-n">${i < cur ? '✓' : i}</span><span class="stp-i">${e.ico}</span><h2>${e.nom}</h2></div><div class="step-b">${body}</div></section>`;
}
function prochaine(C, cur){
  const btn = (a, t, cls = 'primary') => `<button class="btn ${cls} keep-txt" ${a}>${t}</button>`;
  const P = C.prof || {};
  const L = {
    1:['Fais-toi observer pendant un match avec le nuage de points.', btn('data-action="tab" data-k="nuage"', '🔍 Observer') + btn('data-action="skipObs"', '🧭 Choisir mes besoins', '')],
    2:['Choisis tes besoins, puis l\'étoile ★ de ton besoin prioritaire.', btn('data-action="scrollStep" data-n="2"', '🧭 Mes besoins')],
    3:C.sit ? (C.env ? ['Ta situation est rendue. Attends le retour de ton prof.', btn('data-action="go" data-view="receive"', '📷 Recevoir le retour', '')]
        : ['Ta situation est prête : rends-la à ton prof.', btn('data-action="pdf"', '📄 Rendre sur Pronote (PDF)', 'orange') + btn('data-action="go" data-view="send"', '📤 Par QR en classe', '')])
      : ['Écris dans BadSitu la situation qui corrige ton besoin.', btn('data-action="writeSit"', '✏️ Écrire ma situation')],
    4:['Ta situation est rendue. Attends le retour de ton prof.', btn('data-action="go" data-view="receive"', '📷 Recevoir le retour', '') + btn('data-action="pdf"', '📄 Rendre à nouveau (PDF)', '')],
    5:[`Fais ta situation${P.sitc ? ' (corrigée par ton prof)' : ''} et note ton résultat.`, btn('data-action="doSit"', '▶ Voir ma situation', '') + btn('data-action="realise"', '✅ Noter une séance', 'green')],
    6:['Continue tes séances, joue des matchs et fais-toi observer pour voir tes progrès.', btn('data-action="realise"', '✅ Noter une séance', 'green') + btn('data-action="tab" data-k="nuage"', '🔍 Observer', '')],
  }[(cur === 3 || cur === 4) && C.sit && !C.env ? 3 : cur];
  return `<div class="next"><span class="next-ico">👉</span><div class="next-t"><small>À faire maintenant</small><b>${L[0]}</b></div><div class="btn-row">${L[1]}</div></div>`;
}
/* l'élève revient de BadSitu : sa situation entre toute seule dans le carnet */
function autoJoin(C){
  if (isProf() || !C.bsOpen) return;
  const st = bsState(), s = bsCurrent();
  if (bsVide(s) || !st || normName(st.meta && st.meta.studentName) !== normName(C.n)) return;
  if (C.sit && JSON.stringify(s) === JSON.stringify(C.sit.data)) return;
  C.sit = { data:JSON.parse(JSON.stringify(s)), d:new Date().toISOString() }; C.env = null; C.u = Date.now(); save();
  setTimeout(() => toast('📎 Ta situation est enregistrée dans ton carnet'), 50);
}
/* bouton « J'ai fini » de BadSitu (pont.js) */
window.finSituation = function(){ if (TAB.cur !== 'carnet') showTab('carnet'); const C = curCarnet(); if (C) { autoJoin(C); render(); setTimeout(() => { const r = $('.next'); if (r) r.scrollIntoView({ behavior:'smooth', block:'center' }); }, 80); } };
function viewCarnet(C){
  autoJoin(C);
  const cur = etape(C), O = obsOf(C), all = O.flatMap(o => o.sh), st = stats(all), sug = suggestions(st);
  /* 1 · diagnostic */
  const s1 = (O.length ? `<p>${O.length} observation${O.length > 1 ? 's' : ''} de ton jeu (dernière le ${fdate(O[O.length - 1].d)}).</p>${kpiRow(st)}
      ${st.n < CFG.minFrappes ? `<p class="warn">⚠️ Seulement ${st.n} frappes : fais-toi observer encore pour un diagnostic fiable.</p>` : ''}
      ${sug.length ? `<p class="muted">Le nuage repère : ${sug.map(id => esc(besoinTxt(C, id))).join(' · ')}</p>` : ''}`
    : `<p>Fais-toi observer pendant un match : ton partenaire touche le terrain là où tes volants arrivent.</p>`)
    + `<div class="btn-row">${modLink('nuage', '🔍 Ouvrir le nuage de points', 'primary')}</div>`;
  /* 2 · besoins */
  const sel = new Set(C.bes), edit = UI.edit || !C.ref;
  const chip = (id, txt) => `<button class="need-chip ${sel.has(id) ? 'on' : ''} ${C.prio === id ? 'prio' : ''} ${sug.includes(id) ? 'sug' : ''}" data-action="tgNeed" data-id="${id}">
      <span>${esc(txt)}</span>${sug.includes(id) ? '<em>repéré par le nuage</em>' : ''}${sel.has(id) ? `<i data-action="setPrio" data-id="${id}" title="Prioritaire">${C.prio === id ? '★' : '☆'}</i>` : ''}</button>`;
  const s2 = edit ? `<p>Touche un ou plusieurs besoins, puis l'étoile ☆ de celui qui est <b>prioritaire</b>.</p>
      ${Object.entries(FAM).map(([k, F]) => `<div class="fam-blk"><h3>${F.ico} ${esc(F.nom)}</h3><div class="need-list">${CFG.besoins.filter(b => b.fam === k).map(b => chip(b.id, b.txt)).join('')}</div></div>`).join('')}
      <div class="fam-blk"><h3>✍️ Autre</h3><div class="need-list">${(C.autres || []).map(b => chip(b.id, b.txt)).join('')}</div>
        <div class="btn-row"><button class="btn keep-txt" data-action="addAutre">➕ Autre besoin</button></div></div>
      <div class="btn-row"><button class="btn primary keep-txt" data-action="saveNeeds" ${C.prio ? '' : 'disabled'}>✓ Valider mes besoins</button>${C.prio ? '' : '<span class="muted">Choisis ton besoin prioritaire ★</span>'}</div>`
    : `<div class="prio-box">★ <b>${esc(besoinTxt(C, C.prio))}</b><small>prioritaire · choisi le ${fdate(C.ref)}</small></div>
      ${C.bes.filter(id => id !== C.prio).length ? `<p class="muted">Autres besoins : ${C.bes.filter(id => id !== C.prio).map(id => esc(besoinTxt(C, id))).join(' · ')}</p>` : ''}
      <div class="btn-row"><button class="btn keep-txt" data-action="editNeeds">✎ Modifier mes besoins</button></div>`;
  /* 3 · situation */
  const bsc = bsCurrent(), same = C.sit && bsc && JSON.stringify(bsc) === JSON.stringify(C.sit.data);
  const s3 = !C.prio ? '<p class="muted">Choisis d\'abord ton besoin prioritaire.</p>'
    : `<p>Écris dans BadSitu une situation d'entraînement qui corrige : <b>${esc(besoinTxt(C, C.prio))}</b>.</p>
      ${C.sit ? sitCard(C.sit.data, `📎 Jointe le ${fdate(C.sit.d)}${C.env ? ' · 📤 envoyée le ' + fdate(C.env) : ''}`) : ''}
      <div class="btn-row"><button class="btn primary keep-txt" data-action="writeSit">✏️ ${C.sit ? 'Reprendre' : 'Écrire'} ma situation dans BadSitu</button>
        ${!bsVide(bsc) && !same ? `<button class="btn keep-txt" data-action="joinSit">📎 Joindre « ${esc(bsc.title || 'situation en cours')} »</button>` : ''}
        </div>
      ${C.sit ? `<div class="rendu"><b>Rendre ma situation au prof</b>
        <div class="btn-row"><button class="btn orange keep-txt" data-action="pdf">📄 Rendre sur Pronote (PDF)</button>
        <button class="btn keep-txt" data-action="go" data-view="send">📤 Par QR, en classe</button></div>
        <small>À la maison : télécharge le PDF et dépose-le dans Pronote, rubrique « Travail à faire ». Ton prof le remet dans l'appli.</small></div>` : ''}`;
  /* 4 · retour du prof (jamais la note de pertinence) */
  const P = C.prof || {};
  const s4 = P.d ? `<p class="muted">Retour du ${fdate(P.d)}</p>${P.corr ? `<div class="corr">${esc(P.corr).replace(/\n/g, '<br>')}</div>` : '<p>Pas de correction : ta situation est validée.</p>'}
      ${P.sitc ? sitCard(P.sitc, '✎ Situation corrigée par le prof') : ''}`
    : `<p>${C.env ? 'Ta situation est envoyée : attends le retour de ton prof.' : 'Envoie ta situation au prof (étape 3).'}</p>`;
  const s4b = `<div class="btn-row"><button class="btn keep-txt" data-action="go" data-view="receive">📷 Recevoir le retour du prof</button></div>`;
  /* 5 · réaliser */
  const sitDo = P.sitc || (C.sit && C.sit.data);
  const s5 = !sitDo ? '<p class="muted">Ta situation apparaîtra ici.</p>'
    : `<p>Réalise ta situation avec ton partenaire${P.sitc ? ' (version corrigée)' : ''}.</p>
      <div class="btn-row"><button class="btn primary keep-txt" data-action="doSit">▶ Ouvrir ma situation dans BadSitu</button>
        <button class="btn green keep-txt" data-action="realise">✅ Noter une séance</button></div>
      ${journalHtml(C)}`;
  /* 6 · progrès */
  const s6 = progres(C, O) + eloBlock(C);
  return `<div class="carnet">${frise(cur)}${prochaine(C, cur)}
    ${stepCard(1, cur, s1)}${stepCard(2, cur, s2)}${stepCard(3, cur, s3)}${stepCard(4, cur, s4 + s4b)}${stepCard(5, cur, s5)}${stepCard(6, cur, s6)}
    <div class="btn-row center-row"><button class="btn keep-txt" data-action="go" data-view="home">👥 Changer d'élève</button>${openPdfBtn()}</div></div>`;
}
/* avant / après le choix du besoin prioritaire */
/* avant / après le choix du besoin prioritaire : { na, nb, fb (frappes après), focus, rows:[[clé, avant, après]] } */
function progData(C, O){
  if (!C.ref) return null;
  const ref = Date.parse(C.ref), av = O.filter(o => Date.parse(o.d) < ref), ap = O.filter(o => Date.parse(o.d) >= ref);
  if (!ap.length) return { na:av.length, nb:0, fb:0, focus:besoinInd(C.prio), rows:[] };
  const A = stats(av.flatMap(o => o.sh)), B = stats(ap.flatMap(o => o.sh));
  const focus = besoinInd(C.prio), keys = [...new Set([focus, 'espace', 'offensif', 'fautes', 'points'].filter(Boolean))];
  return { na:av.length, nb:ap.length, fb:B.n, focus, rows:keys.map(k => [k, A.n ? IND[k].v(A) : null, IND[k].v(B)]) };
}
function progres(C, O){
  if (!C.ref) return '<p class="muted">Les progrès se mesurent à partir du jour où tu choisis ton besoin prioritaire.</p>';
  let P = progData(C, O), recu = false;
  /* tablette élève sans les observations : résumé envoyé par le prof avec les retours */
  if ((!P || !P.nb) && C.prog && C.prog.nb) { P = C.prog; recu = true; }
  if (!P || !P.nb) return `<p>Joue des matchs (Elobad, sur la tablette du prof) et fais-toi observer avec le nuage de points : tes progrès s'afficheront ici (avant / après le ${fdate(C.ref)}).</p>`;
  const row = ([k, a, b]) => { const I = IND[k]; if (!I) return ''; const d = a == null ? null : b - a, good = d == null || d === 0 ? '' : d * I.s > 0 ? 'up' : 'down';
    return `<tr class="${k === P.focus ? 'focus' : ''}"><td>${k === P.focus ? '★ ' : ''}${esc(I.nom)}</td><td>${a == null ? '–' : a + ' %'}</td><td><b>${b} %</b></td>
      <td class="dl ${good}">${d == null ? '' : (d > 0 ? '+' : '') + d}${good === 'up' ? ' ▲' : good === 'down' ? ' ▼' : ''}</td></tr>`; };
  return `<table class="prog"><thead><tr><th></th><th>Avant<small>${P.na} obs.</small></th><th>Après<small>${P.nb} obs.</small></th><th></th></tr></thead>
    <tbody>${P.rows.map(row).join('')}</tbody></table>${recu ? '<p class="muted">Résultats de toutes tes observations, envoyés par le prof.</p>' : ''}
    ${P.focus ? '' : '<p class="muted">Ton besoin prioritaire ne se voit pas directement dans le nuage : regarde aussi l\'avis de ton partenaire et du prof.</p>'}
    ${P.fb < CFG.minFrappes ? `<p class="warn">⚠️ ${P.fb} frappes observées depuis ton choix : continue d'observer pour un résultat fiable.</p>` : ''}`;
}
function eloBlock(C){
  const E = eloOf(C);
  const prof = isProf();
  return `<div class="btn-row">${prof ? modLink('elobad', '🏆 Lancer un match avec Elobad', 'primary') : ''}${modLink('nuage', '🔍 Observer avec le nuage')}</div>
    ${E ? `<p class="muted">Elobad : ELO ${E.elo} · ${E.mj} match${E.mj > 1 ? 's' : ''}${C.ref ? ` dont ${E.after} depuis ${prof ? 'le choix du besoin' : 'ton choix'}` : ''}</p>` : ''}`;
}

/* ---------------- Élève : envoi au prof / retour du prof ---------------- */
const packCarnet = C => Object.assign({ c:C.c, n:C.n, bes:C.bes, autres:C.autres, prio:C.prio, ref:C.ref, refPrio:C.refPrio, sit:C.sit, real:C.real, journal:C.journal || {}, u:C.u, d:new Date().toISOString() },
  !isProf() && C.prof && C.prof.d ? { pr:{ corr:C.prof.corr || '', sitc:C.prof.sitc || null, d:C.prof.d } } : {});
async function afterSend(){
  const C = curCarnet(), area = $('#qr-area'); if (!C || !area) return;
  const payload = await encodePacket({ t:'C', app:CFG.id, list:[packCarnet(C)] });
  area.innerHTML = '<div id="qr-show"></div><div class="btn-row center-row"><button class="btn green keep-txt" data-action="sentOk">✓ Le prof a scanné</button><button class="btn keep-txt" data-action="sendFile">💾 Envoyer en fichier</button></div>';
  showQRSeries(chunkQR(payload, 'C', 300), $('#qr-show'), `📤 ${esc(C.n)}`);
}
function afterReceive(){
  startScan($('#scan-area'), ['V'], async p => { const n = mergeRetours(p); toast(n ? `✓ ${n} retour${n > 1 ? 's' : ''} du prof` : 'Aucun carnet de cette tablette dans ce QR'); go(curCarnet() ? 'carnet' : 'home'); return 'stop'; });
}
function mergeRetours(p){
  if (!p || p.app !== CFG.id || !Array.isArray(p.list)) return 0;
  let n = 0;
  p.list.forEach(r => { const C = carnet(r.c, r.n);
    /* le carnet arrive aussi sur les tablettes de la classe : l'élève le retrouve sur n'importe laquelle */
    if (!C.sit || (r.u && r.u >= (C.u || 0))) Object.assign(C, { bes:r.bes || [], autres:r.autres || [], prio:r.prio || null, ref:r.ref || null, sit:r.sit || null, real:[...new Set((C.real || []).concat(r.real || []))].sort(), journal:Object.assign({}, C.journal, r.journal), u:Math.max(C.u || 0, r.u || 0) });
    C.prof = { corr:r.corr || '', sitc:r.sitc || null, d:r.pd || r.d }; C.prog = r.prog || null; n++; });
  save(); return n;
}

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
    L.forEach(x => { const e = cur.find(y => normName(y.n) === normName(x.n)); if (e) { if (x.s) e.s = x.s; } else { cur.push({ n:x.n, s:x.s }); nb++; } });
    nu.roster[c] = cur.sort((a, b) => a.n.localeCompare(b.n, 'fr'));
    let ec = Object.values(elo.classes).find(k => normName(k.name) === normName(c));
    if (!ec) { const id = uid('c'); ec = elo.classes[id] = { id, name:c, createdAt:Date.now(), students:[] }; }
    L.forEach(x => { if (!ec.students.some(s => normName(s.nom + ' ' + s.prenom) === normName(x.n)))
      ec.students.push({ id:uid('s'), nom:x.nom, prenom:x.prenom, elo:100, mj:0, v:0, d:0, pf:0, pa:0, masteryElo:0, leaderWinStreak:0 }); });
    if (!elo.activeClassId) elo.activeClassId = ec.id;
  });
  localStorage.setItem(MOD.nuage.cle, JSON.stringify(nu)); localStorage.setItem(MOD.elobad.cle, JSON.stringify(elo));
  staleMod('nuage', 'elobad'); return nb;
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
  localStorage.setItem(MOD.elobad.cle, JSON.stringify(elo)); staleMod('elobad');
  /* élèves qui n'étaient pas dans le groupe : ajoutés aussi à la liste (carnet, nuage) */
  if (nouveaux.length) { const nu = readLS(MOD.nuage.cle) || {}; nu.roster = nu.roster || {}; const L = nu.roster[groupe] = nu.roster[groupe] || [];
    nouveaux.forEach(n => { if (!L.some(x => normName(x.n || x) === normName(n))) L.push({ n, s:'' }); }); L.sort((a, b) => String(a.n || a).localeCompare(String(b.n || b), 'fr'));
    localStorage.setItem(MOD.nuage.cle, JSON.stringify(nu)); staleMod('nuage'); }
  toast(`✓ ${newM.length} match${newM.length > 1 ? 's' : ''} importé${newM.length > 1 ? 's' : ''} dans « ${groupe} »${ajout ? ` · ${ajout} élève${ajout > 1 ? 's' : ''} ajouté${ajout > 1 ? 's' : ''}` : ''}`, 4500);
  render(); return true;
}
function viewClasses(){
  const R = NUAGE().roster || {}, elo = readLS(MOD.elobad.cle) || { classes:{} }, cls = Object.keys(R).sort((a, b) => a.localeCompare(b, 'fr'));
  return `<div class="card"><h2>📥 Importer un groupe</h2><p>Export Pronote (liste d'élèves) ou fichier Excel / CSV avec les colonnes Nom, Prénom, Sexe. Un fichier = un groupe, que tu nommes (ex. « Vendredi ») : les élèves restent ensemble même s'ils viennent de plusieurs classes. Une seule fois : le groupe sert au carnet, au nuage de points et à Elobad.</p>
      <div class="btn-row"><label class="btn primary keep-txt">📥 Choisir le fichier<input type="file" accept=".xlsx,.xls,.ods,.csv,.txt" hidden data-action="importClasse"></label></div></div>
    <div class="card"><h2>👥 Groupes</h2>${cls.length ? `<table class="tbl suivi"><thead><tr><th>Groupe</th><th>Élèves</th><th>Elobad</th><th></th></tr></thead><tbody>
      ${cls.map(c => { const ec = Object.values(elo.classes || {}).find(k => normName(k.name) === normName(c));
        return `<tr class="${c === groupeActif() ? 'grp-on' : ''}"><td><button class="chip ${c === groupeActif() ? 'on' : ''}" data-action="pickCls" data-c="${esc(c)}">${c === groupeActif() ? '✓ ' : ''}${esc(c)}</button></td><td>${(R[c] || []).length}</td><td>${ec ? `✓ ${ec.students.length}` : '–'}</td><td><button class="btn keep-txt" data-action="syncCls" data-c="${esc(c)}">↻ Envoyer à Elobad</button><label class="btn keep-txt">🏆 Importer des résultats Elobad<input type="file" accept=".json,application/json" hidden data-action="importElo" data-c="${esc(c)}"></label>${icoBtn('✎', 'Renommer le groupe', `data-action="renCls" data-c="${esc(c)}"`)}${icoBtn('🗑', 'Supprimer le groupe', `data-action="delCls" data-c="${esc(c)}"`)}</td></tr>`; }).join('')}</tbody></table>`
      : '<p class="muted">Aucune liste pour le moment.</p>'}
      <p class="muted">✎ Renommer un groupe avec le nom d'un autre groupe les réunit (ex. 3 classes → « Vendredi »). Garçon / fille, ajouter ou retirer un élève : dans le nuage de points (✎ sur la liste), puis « ↻ Envoyer à Elobad ».</p></div>`;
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
    toast(`✓ Groupe « ${nom.trim()} » · ${list.length} élèves (${nb} nouveaux) · carnet, nuage et Elobad`, 4000);
    setGroupe(Object.keys(by)[0]); render();
  } catch(e) { toast('⚠️ ' + e.message, 3500); }
}

/* ---------------- Enseignant ---------------- */
function viewProfHome(){
  const cls = classes(), c = groupeActif();
  const L = c ? eleves(c).map(n => carnet(c, n, false) || { c, n, vide:true }) : [];
  const nb = Object.values(ROOT.carnets).length, aCorr = Object.values(ROOT.carnets).filter(C => C.sit && !(C.prof && C.prof.d)).length;
  return `<div class="home home-l">
    <div class="menu-grid wide5">
      <label class="menu-btn hl"><span class="ico">📂</span>Importer les travaux Pronote<input type="file" accept=".pdf,application/pdf,.json,application/json" multiple hidden data-action="importTravaux"></label>
      <button class="menu-btn" data-action="go" data-view="pRecup"><span class="ico">📥</span>Récupérer par QR</button>
      <button class="menu-btn" data-action="go" data-view="pRetours" ${nb ? '' : 'disabled'}><span class="ico">📲</span>Envoyer les retours</button>
      <button class="menu-btn" data-action="exportCsv" ${nb ? '' : 'disabled'}><span class="ico">📄</span>Export tableur</button>
      <button class="menu-btn hl" data-action="go" data-view="pClasses"><span class="ico">👥</span>Groupes</button>
      <button class="menu-btn" data-action="go" data-view="pReglages"><span class="ico">⚙️</span>Réglages</button></div>
    ${(() => { const A = Object.values(ROOT.carnets).filter(C => C.aRanger); return A.length ? `<div class="card ranger"><h3>⚠️ ${A.length} travail${A.length > 1 ? 'x' : ''} à ranger</h3><p class="muted">Le nom tapé ne correspond à aucun élève de tes groupes : touche le travail et choisis l'élève.</p>
      <div class="names">${A.map(C => `<button class="name-btn" data-action="ranger" data-c="${esc(C.c)}" data-n="${esc(C.n)}">« ${esc(C.n)} »<small>${esc(C.c || 'sans groupe')}${C.sit ? ' · ' + esc(C.sit.data.title || 'situation') : ''}</small></button>`).join('')}</div></div>` : ''; })()}
    ${aCorr ? `<div class="card warn-card">✎ ${aCorr} situation${aCorr > 1 ? 's' : ''} à regarder.</div>` : ''}
    <div class="card"><h2>📋 Carnets de la classe</h2>
      ${cls.length > 1 ? `<div class="chips">${cls.map(x => `<button class="chip ${x === c ? 'on' : ''}" data-action="pickCls" data-c="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
      ${L.length ? `<div class="scroll-x"><table class="tbl suivi"><thead><tr><th>Élève</th>${ETAPES.map((e, i) => `<th title="${esc(e.nom)}">${i + 1}${e.ico}</th>`).join('')}<th>Besoin prioritaire</th><th>Pertinence</th></tr></thead><tbody>
        ${L.map(C => { const e = C.vide ? (obsOf(C).length ? 2 : 1) : etape(C), p = !C.vide && C.prof && C.prof.pert ? PERT.find(x => x.v === C.prof.pert) : null;
          return `<tr data-action="openCarnet" data-c="${esc(C.c)}" data-n="${esc(C.n)}" class="clk"><td><b>${esc(C.n)}</b></td>${ETAPES.map((x, i) => `<td class="cst">${i + 1 < e ? '✓' : i + 1 === e ? '●' : ''}</td>`).join('')}
            <td>${C.vide ? '' : esc(besoinTxt(C, C.prio))}</td><td>${p ? `<span class="pert-badge" style="background:${p.c}">${esc(p.nom)}</span>` : C.sit ? '<span class="muted">à noter</span>' : ''}</td></tr>`; }).join('')}
        </tbody></table></div>` : '<p class="muted">Aucun élève : importe la liste de classe dans le nuage de points, ou récupère les carnets des tablettes.</p>'}</div>
    <div class="card"><h3>Les outils du cycle</h3>${modBtns()}</div>${backupReminder()}</div>`;
}
function viewProfCarnet(C){
  const O = obsOf(C), st = stats(O.flatMap(o => o.sh)), P = C.prof || {}, bsc = bsCurrent();
  const sitShown = C.sit ? C.sit.data : null;
  return `<div class="carnet">${frise(etape(C))}
    <div class="btn-row" style="margin:0 0 10px">${C.aRanger ? '<span class="warn">⚠️ Nom inconnu dans tes groupes.</span>' : ''}<button class="btn keep-txt" data-action="ranger" data-c="${esc(C.c)}" data-n="${esc(C.n)}">🔀 Ce travail n'est pas à ${esc(C.n)} : le rattacher à un autre élève</button></div>
    <section class="step now"><div class="step-h"><span class="stp-i">🔍</span><h2>Diagnostic</h2></div><div class="step-b">
      ${O.length ? `<p>${O.length} observation${O.length > 1 ? 's' : ''} du jeu de l'élève.</p>${kpiRow(st)}` : '<p class="muted">Aucune observation de cet élève dans le nuage de points de cette tablette.</p>'}</div></section>
    <section class="step now"><div class="step-h"><span class="stp-i">🧭</span><h2>Besoins</h2></div><div class="step-b">
      ${C.prio ? `<div class="prio-box">★ <b>${esc(besoinTxt(C, C.prio))}</b><small>${esc((FAM[besoinFam(C, C.prio)] || { nom:'Autre' }).nom)} · le ${fdate(C.ref)}</small></div>
        ${C.bes.filter(id => id !== C.prio).length ? `<p class="muted">Autres : ${C.bes.filter(id => id !== C.prio).map(id => esc(besoinTxt(C, id))).join(' · ')}</p>` : ''}` : '<p class="muted">Pas encore de besoin choisi.</p>'}</div></section>
    <section class="step now"><div class="step-h"><span class="stp-i">✏️</span><h2>Situation de l'élève</h2></div><div class="step-b">
      ${sitShown ? sitCard(sitShown, `Écrite par l'élève · reçue le ${fdate(C.sit.d)}`) + `<div class="btn-row"><button class="btn keep-txt" data-action="profOpenSit">👁 Voir et corriger dans BadSitu</button>
        ${!bsVide(bsc) && JSON.stringify(bsc) !== JSON.stringify(sitShown) ? `<button class="btn keep-txt" data-action="profJoinSit">📎 Joindre ma version corrigée (« ${esc(bsc.title || 'situation en cours')} »)</button>` : ''}</div>
        ${P.sitc ? sitCard(P.sitc, '✎ Version corrigée jointe') + '<div class="btn-row"><button class="btn keep-txt" data-action="profDropSitc">✕ Retirer la version corrigée</button></div>' : ''}`
        : '<p class="muted">Pas encore de situation reçue.</p>'}</div></section>
    <section class="step now"><div class="step-h"><span class="stp-i">🧑‍🏫</span><h2>Mon retour</h2></div><div class="step-b">
      <label class="lbl">Corrections et conseils (vus par l'élève)</label>
      <textarea id="corr" rows="4" placeholder="Ex. Ajoute une zone cible au fond, 10 volants par série…">${esc(P.corr || '')}</textarea>
      <label class="lbl">Pertinence de la situation <span class="muted">· ne s'affiche jamais chez l'élève</span></label>
      <div class="pert-row">${PERT.map(p => `<button class="pert-btn ${P.pert === p.v ? 'on' : ''}" style="--pc:${p.c}" data-action="setPert" data-v="${p.v}">${esc(p.nom)}</button>`).join('')}</div>
      <div class="btn-row"><button class="btn primary keep-txt" data-action="saveRetour">✓ Enregistrer mon retour</button>${P.d ? `<span class="muted">Enregistré le ${fdateH(P.d)}</span>` : ''}</div></div></section>
    <section class="step now"><div class="step-h"><span class="stp-i">📈</span><h2>Entraînement et progrès</h2></div><div class="step-b">
      ${C.real.length ? `<p><b>Séances de l'élève</b></p>${journalHtml(C)}` : '<p>Situation pas encore réalisée.</p>'}${progres(C, O)}${eloBlock(C)}</div></section></div>`;
}
function viewRetours(){
  const L = Object.values(ROOT.carnets).filter(C => C.prof && C.prof.d);
  return `<div class="card"><p>${L.length} retour${L.length > 1 ? 's' : ''} prêt${L.length > 1 ? 's' : ''}. Chaque tablette élève touche « 📷 Recevoir le retour du prof » dans le carnet : elle garde les retours de ses élèves. La note de pertinence n'est jamais envoyée.</p><div id="qr-area"></div></div>`;
}
async function afterRetours(){
  const L = Object.values(ROOT.carnets).filter(C => C.prof && C.prof.d), area = $('#qr-area');
  if (!L.length || !area) return;
  const payload = await encodePacket({ t:'V', app:CFG.id, list:L.map(C => Object.assign(packCarnet(C), { corr:C.prof.corr || '', sitc:C.prof.sitc || null, pd:C.prof.d, prog:progData(C, obsOf(C)) })) });
  showQRSeries(chunkQR(payload, 'V', 300), area, '📲 Retours du prof');
}
function recupList(){
  const L = Object.values(ROOT.carnets).filter(C => C.sit).sort((a, b) => b.u - a.u).slice(0, 12);
  return L.length ? `<div class="names">${L.map(C => `<span class="name-btn has">${esc(C.n)}<small>${esc(C.c)}</small></span>`).join('')}</div>` : '';
}
function afterRecup(){
  const l = $('#recup-list'); if (l) l.innerHTML = recupList();
  startScan($('#scan-area'), ['C'], async p => { const n = mergeCarnets(p); toast(`✓ ${n} carnet${n > 1 ? 's' : ''}`); const l = $('#recup-list'); if (l) l.innerHTML = recupList(); return 'continue'; });
}
/* élève : son PDF (ou fichier) recrée son carnet, avec le retour du prof s'il y était (jamais de note) */
function mergeEleve(p){
  let n = 0;
  p.list.forEach(r => { const C = carnet(r.c, r.n);
    if (!C.u || !r.u || r.u >= C.u || !C.sit) Object.assign(C, { bes:r.bes || [], autres:r.autres || [], prio:r.prio || null, ref:r.ref || null, refPrio:r.refPrio || r.prio || null, sit:r.sit || null, u:r.u || Date.now() });
    C.real = [...new Set((C.real || []).concat(r.real || []))].sort(); C.journal = Object.assign({}, C.journal, r.journal);
    if (r.pr && (!C.prof || !C.prof.d || r.pr.d > C.prof.d)) C.prof = { corr:r.pr.corr || '', sitc:r.pr.sitc || null, d:r.pr.d };
    n++; });
  save(); return n;
}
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
  const C = carnet(c, n); if (!C.sit && !C.prio) C.aRanger = true; return C;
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
  const D = ROOT.carnets[kDst] || carnet(c, n), vide = x => !x.sit && !x.prio && !(x.real || []).length;
  if (vide(D) || (src.u || 0) >= (D.u || 0)) ['bes', 'autres', 'prio', 'ref', 'refPrio', 'sit', 'env', 'u'].forEach(k => { if (src[k] != null) D[k] = src[k]; });
  D.real = [...new Set((D.real || []).concat(src.real || []))].sort(); D.journal = Object.assign({}, src.journal, D.journal);
  if (src.prof && src.prof.d && !(D.prof && D.prof.d)) D.prof = src.prof;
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
    <div class="btn-row spread"><button class="btn ghost" data-x>Annuler</button>${src.aRanger ? '<button class="btn keep-txt" data-keep>✓ C\'est un nouvel élève</button>' : ''}</div>`, { wide:true });
  m.querySelector('#rt-q').oninput = e => { const q = normName(e.target.value); m.querySelectorAll('#rt-list [data-k]').forEach(b => b.hidden = q && !normName(b.textContent).includes(q)); };
  m.querySelector('[data-x]').onclick = closeModal;
  const keep = m.querySelector('[data-keep]'); if (keep) keep.onclick = () => { delete src.aRanger; save(); closeModal(); render(); toast('✓ Fiche gardée pour cet élève'); };
  m.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const e = L.find(x => keyOf(x.c, x.n) === b.dataset.k); closeModal();
    const D = rattacher(src, e.c, e.n); UI.key = keyOf(D.c, D.n); go(UI.view === 'carnet' ? 'carnet' : 'home'); toast(`✓ Travail rattaché à ${e.n}`); });
}
/* fusion côté prof : les champs de l'élève sont remplacés, les champs du prof (corrections, pertinence) sont gardés */
function mergeCarnets(p){
  if (!p || p.app !== CFG.id || !Array.isArray(p.list)) return 0;
  p.list.forEach(r => { const C = carnetProf(r.c, r.n);
    if (C.u && r.u && C.u > r.u && C.sit && !r.sit) return;
    const changed = JSON.stringify(C.sit) !== JSON.stringify(r.sit);
    Object.assign(C, { bes:r.bes || [], autres:r.autres || [], prio:r.prio || null, ref:r.ref || null, refPrio:r.refPrio || r.prio || null, sit:r.sit || null, real:[...new Set((C.real || []).concat(r.real || []))].sort(), journal:Object.assign({}, C.journal, r.journal), u:Date.now() });
    if (changed && C.prof && C.prof.d) C.prof.nouv = true; });
  save(); return p.list.length;
}
function viewReglages(){
  return `<div class="card"><h2>💾 Sauvegarde</h2><p>Les carnets, corrections et notes de pertinence restent sur cette tablette : sauvegarde-les régulièrement.</p>
      <div class="btn-row"><button class="btn primary keep-txt" data-action="backup">💾 Sauvegarder</button><label class="btn keep-txt">📂 Restaurer<input type="file" accept=".json,application/json" hidden data-action="restore"></label></div></div>
    <div class="card"><h2>🔒 Code enseignant</h2><p>Un seul code pour toute l'appli : il sert aussi au nuage de points et à l'administration d'Elobad, qui s'ouvrent directement en mode prof quand l'appli est déverrouillée.</p><div class="btn-row"><button class="btn keep-txt" data-action="setPin">✎ Changer le code</button></div></div>
    <div class="card"><h2>ℹ️ Versions</h2><table class="tbl suivi"><tbody><tr><td><b>Badminton</b> (l'appli)</td><td>v${esc(APP_VERSION)}</td><td></td></tr>
      ${Object.entries(MOD).map(([k, M]) => { const V = (window.MODULES_VERSIONS || {})[k] || {};
        return `<tr><td>${M.ico} ${esc(M.nom)}</td><td>${V.version ? 'v' + esc(V.version) : '<span class="muted">pas de numéro</span>'}</td><td class="muted">${V.date ? 'copie du ' + esc(V.date.split('-').reverse().join('/')) + ' · ' + esc(V.commit) : ''}</td></tr>`; }).join('')}</tbody></table></div>
    <div class="card"><h2>🔄 Mise à jour</h2><p>L'appli se met à jour toute seule quand la tablette est connectée. Si une ancienne version reste affichée, ce bouton vide la mémoire cache (les données des élèves sont gardées) et recharge la dernière version.</p>
      <div class="btn-row"><button class="btn keep-txt" data-action="forceMaj">🔄 Forcer la mise à jour</button></div></div>
    <div class="card"><h2>🗑 Carnets</h2><div class="btn-row"><button class="btn red keep-txt" data-action="wipe">🗑 Effacer tous les carnets de la tablette</button></div></div>`;
}
function backupReminder(){
  if (!Object.keys(ROOT.carnets).length) return '';
  const last = ROOT.lastBackup ? Math.round((Date.now() - ROOT.lastBackup) / 864e5) : null;
  if (last != null && last < 7) return '';
  return `<div class="card warn-card">💾 ${last == null ? 'Aucune sauvegarde des carnets.' : `Dernière sauvegarde il y a ${last} jours.`} <button class="btn keep-txt" data-action="backup">💾 Sauvegarder</button></div>`;
}
function exportCsv(){
  const rows = [['Classe', 'Élève', 'Besoin prioritaire', 'Famille', 'Autres besoins', 'Situation', 'Forme', 'Corrections', 'Pertinence (1-5)', 'Pertinence', 'Réalisée (fois)', 'Choix du besoin']];
  Object.values(ROOT.carnets).sort((a, b) => (a.c + a.n).localeCompare(b.c + b.n, 'fr')).forEach(C => { const P = C.prof || {}, p = PERT.find(x => x.v === P.pert);
    rows.push([C.c, C.n, besoinTxt(C, C.prio), (FAM[besoinFam(C, C.prio)] || { nom:C.prio ? 'Autre' : '' }).nom, C.bes.filter(id => id !== C.prio).map(id => besoinTxt(C, id)).join(' / '),
      C.sit ? C.sit.data.title || '' : '', C.sit ? FORMES[C.sit.data.workKey] || '' : '', P.corr || '', P.pert || '', p ? p.nom : '', C.real.length, C.ref ? fdate(C.ref) : '']); });
  const csv = '\ufeff' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type:'text/csv;charset=utf-8' }));
  a.download = `carnets-badminton-${new Date().toISOString().slice(0, 10)}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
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
async function rendrePDF(C){
  if (!C || !C.sit) return;
  if (!window.jspdf) return toast('⚠️ Outil PDF absent : recharge l\'appli avec une connexion');
  const doc = new window.jspdf.jsPDF({ unit:'mm', format:'a4' }), W = 210, M = 16, s = C.sit.data, P = C.prof || {};
  const ascii = t => String(t || '').replace(/[’]/g, "'").replace(/[«»]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\xFF\n]/g, '');
  let y = 0;
  doc.setFillColor(0, 0, 145); doc.rect(0, 0, W, 26, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text('Badminton - Ma situation d\'entraînement', M, 12);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.text(ascii(`${C.n}${C.c ? '  -  ' + C.c : ''}  -  rendu le ${new Date().toLocaleDateString('fr-FR')}`), M, 20);
  doc.setTextColor(10, 22, 51); y = 36;
  const bloc = (titre, txt, size = 11) => { if (!txt) return; doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(0, 0, 145); doc.text(ascii(titre), M, y); y += 6;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(size); doc.setTextColor(10, 22, 51);
    const L = doc.splitTextToSize(ascii(txt), W - 2 * M); if (y + L.length * 5.2 > 280) { doc.addPage(); y = 20; } doc.text(L, M, y); y += L.length * 5.2 + 5; };
  const fam = FAM[besoinFam(C, C.prio)];
  bloc('Mon besoin prioritaire', besoinTxt(C, C.prio) + (fam ? `  (${fam.nom})` : ''), 13);
  const autres = C.bes.filter(id => id !== C.prio).map(id => '- ' + besoinTxt(C, id)).join('\n'); bloc('Mes autres besoins', autres);
  doc.setDrawColor(31, 141, 107); doc.setLineWidth(.6); doc.line(M, y - 2, W - M, y - 2); y += 4;
  bloc('Titre de la situation', s.title || 'Situation sans titre', 13);
  bloc('Forme de travail', (FORMES[s.workKey] || s.workKey || '') + ((s.shots || []).length ? `  -  ${s.shots.length} frappes` : ''));
  toast('📄 Préparation du PDF…', 4000);
  const img = await captureSituation((P.sitc && !isProf()) ? P.sitc : s);
  if (img) { const h = (W - 2 * M) * 840 / 1500; if (y + h > 282) { doc.addPage(); y = 20; }
    doc.addImage(img, 'JPEG', M, y, W - 2 * M, h); doc.setDrawColor(200, 210, 224); doc.setLineWidth(.3); doc.rect(M, y, W - 2 * M, h); y += h + 7; }
  bloc('But', s.goal); bloc('Dispositif et consignes', s.deviceText); bloc('Critère de réussite', s.success);
  if (C.real.length) bloc('Mes séances', C.real.map(d => { const e = (C.journal || {})[d] || {}, Rr = REUSSITE[e.r];
    return `- ${fdate(d)}${Rr ? ' : ' + Rr.t : ''}${e.res ? ' (' + e.res + ')' : ''}${e.t ? ' - ' + e.t : ''}`; }).join('\n'));
  if (P.corr) bloc('Corrections du professeur', P.corr);
  doc.setFontSize(9); doc.setTextColor(91, 100, 120);
  doc.setPage(1); doc.text(ascii('Fichier à rendre dans Pronote (Travail à faire). La situation complète est dans ce PDF : dans l\'appli Badminton, « Ouvrir mon PDF » la fait revivre dans BadSitu.'), M, 290, { maxWidth:W - 2 * M });
  const payload = await encodePacket({ t:'C', app:CFG.id, list:[packCarnet(C)] });
  doc.setProperties({ title:ascii(`Situation badminton - ${C.n}`), subject:'Badminton - carnet de l\'élève', author:ascii(C.n), creator:'Badminton (N\'EPS)', keywords:PDF_TAG + payload });
  const name = `situation-badminton-${normName(C.n).replace(/[^a-z0-9]+/g, '-')}.pdf`;
  const blob = doc.output('blob');
  try { const f = new File([blob], name, { type:'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files:[f] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files:[f], title:name }); C.env = new Date().toISOString(); save(); render(); return; } } catch(e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  C.env = new Date().toISOString(); save(); render(); toast('📄 PDF prêt : dépose-le dans Pronote');
}
/* import côté prof : PDF rendus (un ou plusieurs) ou fichiers carnet .json */
async function importTravaux(files){
  let ok = 0, ko = [], last = null;
  for (const f of files) {
    try {
      let p = null;
      if (/\.json$/i.test(f.name) || f.type.includes('json')) p = JSON.parse(await f.text());
      else { const txt = new TextDecoder('latin1').decode(await f.arrayBuffer()), i = txt.indexOf(PDF_TAG);
        if (i < 0) throw new Error('pas de carnet'); const m = txt.slice(i + PDF_TAG.length).match(/^[0-9A-Z $%*+\-.\/:]+/); p = await decodePacket(m[0]); }
      if (!(p && p.app === CFG.id && p.list)) throw new Error('fichier inconnu');
      ok += isProf() ? mergeCarnets(p) || 0 : mergeEleve(p); last = p.list[0];
    } catch(e) { ko.push(f.name); }
  }
  toast(`✓ ${ok} situation${ok > 1 ? 's' : ''} importée${ok > 1 ? 's' : ''}${ko.length ? ` · ⚠️ ${ko.length} fichier${ko.length > 1 ? 's' : ''} non reconnu${ko.length > 1 ? 's' : ''}` : ''}`, 4000);
  if (ko.length) console.warn('Fichiers non reconnus :', ko);
  if (!isProf() && last) { const C = ROOT.carnets[keyOf(last.c, last.n)]; if (C) return go('carnet', { key:keyOf(C.c, C.n), edit:false }); }
  render();
}

/* ---------------- Actions ---------------- */
const ACT = {
  go: el => { if (TAB.cur !== 'carnet') showTab('carnet'); go(el.dataset.view); },
  tab: el => showTab(el.dataset.k),
  grpPick: () => { const cls = classes(); if (cls.length < 2) { if (isProf()) { showTab('carnet'); go('pClasses'); } return; }
    const m = modal(`<h2>👥 Groupe actif</h2><p class="muted">Utilisé partout : carnet, nuage de points, BadSitu, Elobad.</p><div class="names">${cls.map(c => `<button class="name-btn ${c === groupeActif() ? 'has' : ''}" data-g="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="btn-row"><button class="btn" data-g="">Fermer</button></div>`);
    m.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { closeModal(); if (!b.dataset.g) return; setGroupe(b.dataset.g); if (TAB.cur !== 'carnet') showTab(TAB.cur, true); else render(); renderTabs(); }); },
  renCls: async el => { const c = el.dataset.c, n = ((await textBox('👥 Nouveau nom du groupe', c)) || '').trim(); if (!n || n === c) return;
    /* renommer avec le nom d'un groupe existant = réunir les deux groupes (ex. 3 classes → « Vendredi ») */
    const nu = readLS(MOD.nuage.cle) || {}; if (nu.roster && nu.roster[c]) { const L = (nu.roster[n] || []).concat(nu.roster[c]);
      nu.roster[n] = L.filter((x, i) => L.findIndex(y => normName(y.n || y) === normName(x.n || x)) === i).sort((a, b) => String(a.n || a).localeCompare(String(b.n || b), 'fr')); delete nu.roster[c]; }
    if (nu.seance && nu.seance.c === c) nu.seance.c = n;
    Object.values(nu.obs || {}).forEach(o => { if (o.c === c) o.c = n; }); localStorage.setItem(MOD.nuage.cle, JSON.stringify(nu));
    const elo = readLS(MOD.elobad.cle); if (elo && elo.classes) {
      const tgt = Object.values(elo.classes).find(k => normName(k.name) === normName(n));
      Object.values(elo.classes).filter(k => normName(k.name) === normName(c)).forEach(k => {
        if (!tgt) { k.name = n; return; }
        k.students.forEach(st => { if (!tgt.students.some(x => normName(x.nom + ' ' + x.prenom) === normName(st.nom + ' ' + st.prenom))) tgt.students.push(st); });
        (elo.matches || []).forEach(m => { if (m.classId === k.id) m.classId = tgt.id; }); (elo.masteryAwards || []).forEach(m => { if (m.classId === k.id) m.classId = tgt.id; });
        if (elo.activeClassId === k.id) elo.activeClassId = tgt.id; delete elo.classes[k.id]; });
      localStorage.setItem(MOD.elobad.cle, JSON.stringify(elo)); }
    Object.keys(ROOT.carnets).forEach(k => { const C = ROOT.carnets[k]; if (C.c === c) { delete ROOT.carnets[k]; C.c = n; const k2 = keyOf(n, C.n); if (!ROOT.carnets[k2] || (ROOT.carnets[k2].u || 0) < (C.u || 0)) ROOT.carnets[k2] = C; } });
    save(); staleMod('nuage', 'elobad'); setGroupe(n); render(); toast('✓ Groupe renommé partout'); },
  delCls: async el => { const c = el.dataset.c;
    if (!(await confirmBox('Supprimer le groupe', `Retirer la liste « ${esc(c)} » du nuage de points ? Les observations, carnets et le classement Elobad sont gardés.`, 'Supprimer', true))) return;
    const nu = readLS(MOD.nuage.cle) || {}; if (nu.roster) delete nu.roster[c]; localStorage.setItem(MOD.nuage.cle, JSON.stringify(nu)); staleMod('nuage'); if (ROOT.groupe === c) setGroupe(null); render(); },
  syncCls: el => { const c = el.dataset.c, L = (NUAGE().roster[c] || []).map(x => { const n = typeof x === 'string' ? x : x.n, w = n.split(' ');
      return { n, nom:w[0], prenom:w.slice(1).join(' '), s:x.s || '' }; });
    ecrireClasses({ [c]:L }); toast('✓ Liste envoyée à Elobad'); render(); },
  setRole: el => { if (el.dataset.r === 'prof') pinPad(() => { ROOT.role = 'prof'; UI.unlocked = true; sessionStorage.setItem(ROOT_KEY + '_prof', '1'); save(); staleMod('nuage', 'elobad'); go('home'); }); else { ROOT.role = 'eleve'; save(); go('home'); } },
  swRole: () => { if (isProf()) { UI.unlocked = false; sessionStorage.removeItem(ROOT_KEY + '_prof'); ROOT.role = 'eleve'; save(); staleMod('nuage', 'elobad'); go('home'); } else pinPad(() => { ROOT.role = 'prof'; UI.unlocked = true; sessionStorage.setItem(ROOT_KEY + '_prof', '1'); save(); staleMod('nuage', 'elobad'); go('home'); }); },
  pickCls: el => { setGroupe(el.dataset.c); go(UI.view === 'pClasses' ? 'pClasses' : 'home'); },
  openMe: el => { const C = carnet(el.dataset.c, el.dataset.n); save(); go('carnet', { key:keyOf(C.c, C.n), edit:false }); },
  addMe: async el => { const n = await textBox('Ton nom et ton prénom', ''); if (!n) return;
    const c = el.dataset.c || (await textBox('Ta classe (ex. 2nde 4)', '')) || ''; const C = carnet(c.trim(), n); save(); go('carnet', { key:keyOf(C.c, C.n), edit:false }); },
  maison: () => { const n = ($('#m-nom').value || '').trim(), c = ($('#m-cls').value || '').trim(); if (!n) return toast('Tape ton nom et ton prénom');
    const ex = Object.values(ROOT.carnets).find(C => normName(C.n) === normName(n)), C = ex || carnet(c, n); save(); go('carnet', { key:keyOf(C.c, C.n), edit:false }); },
  ranger: el => { const C = ROOT.carnets[keyOf(el.dataset.c, el.dataset.n)]; if (C) choisirEleve(C); },
  openCarnet: el => { const C = carnet(el.dataset.c, el.dataset.n); save(); go('carnet', { key:keyOf(C.c, C.n) }); },
  tgNeed: (el, e) => { if (e.target.closest('[data-action="setPrio"]')) return; const C = curCarnet(), id = el.dataset.id, i = C.bes.indexOf(id);
    if (i >= 0) { C.bes.splice(i, 1); if (C.prio === id) C.prio = null; } else { C.bes.push(id); if (!C.prio) C.prio = id; }
    C.u = Date.now(); save(); render(); },
  setPrio: (el, e) => { e.stopPropagation(); const C = curCarnet(); C.prio = el.dataset.id; if (!C.bes.includes(C.prio)) C.bes.push(C.prio); C.u = Date.now(); save(); render(); },
  addAutre: async () => { const t = await textBox('Mon autre besoin', ''); if (!t) return; const C = curCarnet(), id = 'x' + rnd(4);
    C.autres = C.autres || []; C.autres.push({ id, txt:t }); C.bes.push(id); if (!C.prio) C.prio = id; C.u = Date.now(); save(); render(); },
  saveNeeds: () => { const C = curCarnet(); if (!C.prio) return;
    if (!C.ref || C.refPrio !== C.prio) { C.ref = new Date().toISOString(); C.refPrio = C.prio; }
    C.u = Date.now(); UI.edit = false; save(); render(); toast('✓ Besoins enregistrés'); },
  editNeeds: () => { UI.edit = true; render(); },
  writeSit: () => { const C = curCarnet(); openBadSitu(C, C.sit && JSON.stringify(bsCurrent()) !== JSON.stringify(C.sit.data) ? C.sit.data : null); },
  joinSit: () => { const C = curCarnet(), s = bsCurrent(); if (bsVide(s)) return; C.sit = { data:JSON.parse(JSON.stringify(s)), d:new Date().toISOString() }; C.env = null; C.u = Date.now(); save(); render(); toast('📎 Situation jointe au carnet'); },
  sentOk: () => { const C = curCarnet(); C.env = new Date().toISOString(); save(); go('carnet'); },
  pdf: () => rendrePDF(curCarnet()),
  sendFile: async () => { const C = curCarnet(); await downloadJSON({ neps:'carnet', app:CFG.id, list:[packCarnet(C)] }, `carnet-${normName(C.n).replace(/ /g, '-')}.json`); },
  doSit: () => { const C = curCarnet(); openBadSitu(C, (C.prof && C.prof.sitc) || C.sit.data); C.bsOpen = false; save(); },   // revoir, pas réécrire
  realise: () => { const C = curCarnet(), today = new Date().toISOString().slice(0, 10);
    const d0 = C.real.find(d => d.slice(0, 10) === today), e0 = (C.journal || {})[d0] || {};
    let r = e0.r != null ? e0.r : null;
    const m = modal(`<h2>✅ Ma séance du ${new Date().toLocaleDateString('fr-FR')}</h2>
      <label class="lbl">Ma réussite</label><div class="pert-row">${REUSSITE.map((x, i) => `<button class="pert-btn ${r === i ? 'on' : ''}" style="--pc:#1F8D6B" data-r="${i}">${x.e} ${x.t}</button>`).join('')}</div>
      <label class="lbl">Mon résultat <span class="muted">(ex. 7 / 10 dans la zone)</span></label><input id="j-res" class="big-input" style="width:100%" value="${esc(e0.res || '')}">
      <label class="lbl">Ce que j'ai appris, ce que je dois améliorer</label><textarea id="j-t" rows="3">${esc(e0.t || '')}</textarea>
      <div class="btn-row spread"><button class="btn ghost" data-x>Annuler</button><button class="btn green keep-txt" data-ok>✓ Enregistrer</button></div>`);
    m.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { r = +b.dataset.r; m.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); });
    m.querySelector('[data-x]').onclick = closeModal;
    m.querySelector('[data-ok]').onclick = () => { const d = d0 || new Date().toISOString(); if (!d0) C.real.push(d);
      C.journal = Object.assign({}, C.journal, { [d]:{ r, res:$('#j-res').value.trim(), t:$('#j-t').value.trim() } }); C.u = Date.now(); save(); closeModal(); render(); toast('✅ Séance notée, bravo !'); }; },
  skipObs: () => { const C = curCarnet(); C.skipObs = true; save(); render(); setTimeout(() => ACT.scrollStep({ dataset:{ n:2 } }), 60); },
  scrollStep: el => { const s = $$('.step')[+el.dataset.n - 1]; if (s) s.scrollIntoView({ behavior:'smooth', block:'start' }); },
  profOpenSit: () => { const C = curCarnet(); openBadSitu(C, (C.prof && C.prof.sitc) || C.sit.data); },
  profJoinSit: () => { const C = curCarnet(), s = bsCurrent(); C.prof = Object.assign({}, C.prof, { sitc:JSON.parse(JSON.stringify(s)) }); save(); render(); toast('📎 Version corrigée jointe'); },
  profDropSitc: () => { const C = curCarnet(); if (C.prof) delete C.prof.sitc; save(); render(); },
  setPert: el => { const C = curCarnet(), v = +el.dataset.v; keepCorr(C); C.prof = Object.assign({}, C.prof, { pert:C.prof && C.prof.pert === v ? null : v }); save(); render(); },
  saveRetour: () => { const C = curCarnet(); keepCorr(C); C.prof = Object.assign({}, C.prof, { d:new Date().toISOString() }); delete C.prof.nouv; save(); render(); toast('✓ Retour enregistré'); },
  exportCsv: () => exportCsv(),
  /* vide les caches hors ligne de l'appli (jamais les données : localStorage n'est pas touché) et recharge */
  forceMaj: async () => {
    if (!navigator.onLine) return toast('⚠️ Connecte la tablette à internet d\'abord');
    try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) if (r.scope.startsWith(new URL('./', location).href)) await r.unregister();
      if (window.caches) for (const k of await caches.keys()) if (k.startsWith('badminton-qd-')) await caches.delete(k); } catch(e){}
    location.replace(location.pathname + '?maj=' + Date.now()); },
  backup: async () => { await downloadJSON(await encodeBackup(ROOT), `sauvegarde-badminton-cycle-${new Date().toISOString().slice(0, 10)}.json`); ROOT.lastBackup = Date.now(); save(); render(); },
  setPin: async () => { const p = await textBox('Nouveau code (4 chiffres)', ''); if (!/^\d{4}$/.test(p || '')) return p && toast('4 chiffres'); ROOT.pin = p; save(); staleMod('nuage', 'elobad'); toast('✓ Code changé pour toute l\'appli'); },
  wipe: async () => { if (await confirmBox('Effacer les carnets', 'Tous les carnets, corrections et notes de cette tablette seront effacés. As-tu fait une sauvegarde ?', 'Effacer', true)) { ROOT.carnets = {}; save(); go('home'); } },
};
const keepCorr = C => { const t = $('#corr'); if (t) C.prof = Object.assign({}, C.prof, { corr:t.value.trim() }); };
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]'); if (!el || el.tagName === 'INPUT') return;
  const f = ACT[el.dataset.action]; if (f) f(el, e);
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.action === 'importTravaux' && el.files.length) { await importTravaux([...el.files]); el.value = ''; return; }
  if (el.dataset.action === 'importElo' && el.files[0]) { const f = el.files[0]; el.value = ''; await importEloResultats(f, el.dataset.c); return; }
  if (el.dataset.action === 'importClasse' && el.files[0]) { const f = el.files[0]; el.value = ''; await importClasse(f); return; }
  if (el.dataset.action !== 'restore' || !el.files[0]) return;
  try { const o = JSON.parse(await el.files[0].text());
    if (o.neps === 'carnet') { const n = mergeCarnets(o); toast(`✓ ${n} carnet${n > 1 ? 's' : ''}`); }
    else { const r = await decodeBackup(o); if (await confirmBox('Restaurer', 'Remplacer les carnets de la tablette par la sauvegarde ?', 'Restaurer', true)) { ROOT = Object.assign(ROOT, r, { role:ROOT.role }); save(); toast('✓ Restauré'); } }
    go('home');
  } catch(err) { toast('⚠️ ' + err.message); }
});
/* retour depuis un module (bouton précédent) : on relit les données */
addEventListener('pageshow', e => { if (e.persisted) render(); });
/* un module modifie ses données dans son cadre : le carnet relit tout quand on revient dessus (showTab → render) */
addEventListener('visibilitychange', () => { if (!document.hidden && ['home', 'carnet'].includes(UI.view)) { const t = $('#corr'); if (!t || document.activeElement !== t) render(); } });

/* ---------------- Démarrage ---------------- */
loadRoot();
UI.key = ROOT.cur;
$('#signature').innerHTML = `<span>by</span> <b>${esc(CFG.author)}</b>`;
$('#app-version').textContent = 'v' + APP_VERSION;
/* le code prof est redemandé à chaque ouverture de l'appli, pas en revenant de BadSitu ou d'Elobad */
UI.unlocked = ROOT.role === 'prof' && sessionStorage.getItem(ROOT_KEY + '_prof') === '1';
if (UI.key && ROOT.carnets[UI.key] && ROOT.role) UI.view = 'carnet';
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
