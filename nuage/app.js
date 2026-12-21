/* =====================================================================
   Badminton NDP · nuage de points : espace de jeu réellement utilisé
   Deux observateurs en même temps sur une tablette en paysage.
   Pour chaque frappe, l'observateur touche le terrain là où le volant arrive :
     appui bref = trajectoire Défensive (qui monte)
     appui moyen = trajectoire Neutre (à plat)
     appui long = trajectoire Offensive (qui descend)
     une barre de hauteur et la couleur du terrain montrent où on en est pendant l'appui
     appui avec 2 doigts = la frappe donne le point
   Hors des lignes de simple = faute dehors ; dans son propre camp = faute filet.
   Le bilan donne des repères AFL1 (CA4, référentiel LMC) et des pistes de travail.
   Échanges élève → prof (saisies, QR « R ») et prof → élèves
   (classe, code, adresse de l'appli, QR « S »), repris du kit N'EPS.
   ===================================================================== */

/* ---------------- Données ---------------- */
const ROOT_KEY = 'neps_app_' + CFG.id;
const TYPES = CFG.types;
const typeOf = id => TYPES.find(t => t.id === id) || TYPES[1];
const seuils = () => Object.assign({}, CFG.seuils, ROOT && ROOT.seuils || {});
const typeByTime = ms => { const S = seuils(); return typeOf(ms < S.neutre ? 'D' : ms < S.offensif ? 'N' : 'A'); };
const lab = T => `${T.fl} ${T.nom}`;   // nom avec la flèche de la trajectoire (↗ monte, → à plat, ↘ descend)
const dotStroke = T => T.id === 'N' ? '#4B5563' : '#fff';
let ROOT;
function loadRoot(){
  try { ROOT = JSON.parse(localStorage.getItem(ROOT_KEY) || 'null'); } catch(e){ ROOT = null; }
  ROOT = Object.assign({ role:null, pin:'0000', appUrl:'', seance:null, obs:{}, panes:{ g:null, d:null }, mir:{ g:true, d:false }, roster:{}, duo:null }, ROOT || {});
  ROOT.roster = normRoster(ROOT.roster || {});
  ROOT.panes = Object.assign({ g:null, d:null }, ROOT.panes); ROOT.mir = Object.assign({ g:true, d:false }, ROOT.mir);
  /* 2.7 : demi-terrain gauche à gauche de l'écran, demi-terrain droit à droite (filet au milieu) */
  if (!ROOT.mirV) { ROOT.mir = { g:true, d:false }; ROOT.mirV = 2; }
}
/* Liste de classe : { classe: [ { n:'Nom Prénom', s:'F' | 'G' | '' } ] } (les anciennes listes de noms sont converties) */
function normRoster(R){
  Object.keys(R).forEach(c => { R[c] = (R[c] || []).map(x => typeof x === 'string' ? { n:x, s:'' } : { n:String(x.n || ''), s:x.s === 'F' || x.s === 'G' ? x.s : '' }).filter(x => x.n); });
  return R;
}
const sexOf = (c, name) => { const k = normName(name); const e = (ROOT.roster[c] || []).find(x => normName(x.n) === k)
  || Object.values(ROOT.roster).flat().find(x => normName(x.n) === k); return e ? e.s : ''; };
const SEX = { F:'F', G:'G', '':'' };   // F = fille, G = garçon
function save(){ try { localStorage.setItem(ROOT_KEY, JSON.stringify(ROOT)); } catch(e){ toast('⚠️ Mémoire pleine'); } }
const UI = { view:'home', unlocked:false, res:{ cls:null, key:null, f:'all', tab:'joueur' } };
const isProf = () => ROOT.role === 'prof' && UI.unlocked;
/* 1 ou 2 observateurs : choix mémorisé ; par défaut 2 sur tablette, 1 sur téléphone */
const isDuo = () => ROOT.duo == null ? Math.max(innerWidth, innerHeight) >= 1000 : ROOT.duo;
const capName = s => String(s || '').trim().toLowerCase().replace(/(^|[\s\-'’])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
const normName = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

/* ---------------- Terrain (en cm) ----------------
   x : 0 → 1340 (longueur), filet en 670 ; le joueur observé est toujours côté x < 670.
   y : 0 → 610 (largeur) ; simple : couloir intérieur 46 → 564. */
const C = { L:1340, W:610, NET:670, SI:46, SO:564, SSL:198, DLS:76, M:140 };
function faultOf(x, y){
  if (x < C.NET) return 2;                                     // le volant ne passe pas le filet
  if (x > C.L || y < C.SI || y > C.SO) return 1;               // dehors (lignes de simple)
  return 0;
}
const FAULT_N = ['Dans le terrain', 'Faute : dehors', 'Faute : filet'];

function courtSVG(opts = {}){
  const { M, L, W, NET, SI, SO, SSL, DLS } = C;
  const lines = [
    [0, 0, L, 0], [0, W, L, W], [0, 0, 0, W], [L, 0, L, W],      // cadre (double)
    [0, SI, L, SI], [0, SO, L, SO],                                  // couloirs de simple
    [NET - SSL, 0, NET - SSL, W], [NET + SSL, 0, NET + SSL, W],      // lignes de service court
    [DLS, 0, DLS, W], [L - DLS, 0, L - DLS, W],                      // service long double
    [0, W / 2, NET - SSL, W / 2], [NET + SSL, W / 2, L, W / 2],      // lignes médianes
  ].map(a => `<line x1="${a[0]}" y1="${a[1]}" x2="${a[2]}" y2="${a[3]}"/>`).join('');
  return `<rect x="${-M}" y="${-M}" width="${L + 2 * M}" height="${W + 2 * M}" fill="url(#out-h)"/>
    <rect x="0" y="0" width="${L}" height="${W}" fill="#2F8F5B"/>
    <rect x="0" y="0" width="${L}" height="${SI}" fill="url(#alley-h)"/><rect x="0" y="${SO}" width="${L}" height="${W - SO}" fill="url(#alley-h)"/>
    ${opts.hl ? `<rect x="${NET}" y="${SI}" width="${L - NET}" height="${SO - SI}" fill="#3AA56A"/>` : ''}
    <g stroke="#fff" stroke-width="5" stroke-linecap="square">${lines}</g>
    <rect x="${L - 3}" y="${SI - 3}" width="6" height="${SO - SI + 6}" fill="#FFD000"/>
    <rect x="${NET}" y="${SI - 3}" width="${L - NET}" height="6" fill="#FFD000"/><rect x="${NET}" y="${SO - 3}" width="${L - NET}" height="6" fill="#FFD000"/>
    <line x1="${NET}" y1="-20" x2="${NET}" y2="${W + 20}" stroke="#20242E" stroke-width="10"/>
    <circle cx="${NET}" cy="-20" r="12" fill="#20242E"/><circle cx="${NET}" cy="${W + 20}" r="12" fill="#20242E"/>`;
}
const SVG_DEFS = `<defs>
  <pattern id="out-h" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="28" height="28" fill="#E4ECE7"/><line x1="0" y1="0" x2="0" y2="28" stroke="#F3D4D2" stroke-width="10"/></pattern>
  <pattern id="alley-h" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="20" height="20" fill="#2A7D50"/><line x1="0" y1="0" x2="0" y2="20" stroke="#24683F" stroke-width="8"/></pattern>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCEBFF"/><stop offset="1" stop-color="#F4F9FF"/></linearGradient></defs>`;
/* ---------------- Observations ---------------- */
function newObs(j, o, c){
  const id = rnd(6), s = ROOT.seance || {};
  ROOT.obs[id] = { id, j:capName(j), o:capName(o), c:c != null ? c : s.c || '', k:s.s || '', d:new Date().toISOString(), u:Date.now(), sh:[] };
  return id;
}
const paneObs = side => ROOT.obs[ROOT.panes[side]] || null;
const OWN = 50, BACK = 90, SIDE = 35;   // cm affichés pendant la saisie : bande du camp du joueur, derrière la ligne de fond, sur les côtés
const PANES = { g:{ gest:null, msg:'' }, d:{ gest:null, msg:'' } };

function shotDot(s, last){
  const T = typeOf(s.t), r = s.p ? 13 : 10;   // points 50 % plus petits (2.5)
  /* faute : croix rouge si le volant tombe dehors (couloir de double, derrière le terrain), violette si filet */
  if (s.f) { const k = 13, col = s.f === 1 ? '#E1000F' : '#8A2BE2';
    return `<g class="${last ? 'last' : ''}"><circle cx="${s.x}" cy="${s.y}" r="${k + 3}" fill="#fff" opacity=".85"/>
    <path d="M${s.x - k} ${s.y - k}L${s.x + k} ${s.y + k}M${s.x + k} ${s.y - k}L${s.x - k} ${s.y + k}" stroke="${col}" stroke-width="7" stroke-linecap="round"/></g>`; }
  return `<g class="${last ? 'last' : ''}">${s.p ? `<circle cx="${s.x}" cy="${s.y}" r="${r + 6}" fill="none" stroke="#FFD000" stroke-width="4"/>` : ''}
    <circle cx="${s.x}" cy="${s.y}" r="${r}" fill="${T.c}" stroke="${dotStroke(T)}" stroke-width="3"/></g>`;
}
const ptsAttr = pts => pts.map(p => `${Math.round(p.x)},${Math.round(p.y)}`).join(' ');

function paneSVG(side){
  const o = paneObs(side), mir = ROOT.mir[side];
  const sh = o ? o.sh : [], last = sh[sh.length - 1];
  /* on ne montre que le camp adverse et une bande du camp du joueur (touche = faute filet) : le terrain est plus grand sous le doigt */
  const x0 = mir ? -BACK : C.NET - OWN, w = C.L - C.NET + OWN + BACK;
  return `<svg class="pane-svg" data-side="${side}" viewBox="${x0} ${-SIDE} ${w} ${C.W + 2 * SIDE}" preserveAspectRatio="xMidYMid meet">${SVG_DEFS}
    <g ${mir ? `transform="matrix(-1 0 0 1 ${C.L} 0)"` : ''}>
      ${courtSVG({ hl:true })}
      <rect x="${C.NET - OWN - 10}" y="${-SIDE}" width="${OWN + 10}" height="${C.W + 2 * SIDE}" fill="#E1000F" opacity=".22"/>
      <g class="own-lbl" transform="translate(${C.NET - OWN / 2} ${C.W / 2}) scale(${mir ? -1 : 1} 1) rotate(${mir ? 90 : -90})"><text y="12">✖ FILET</text></g>
      <rect class="tint" x="${C.NET}" y="${-C.M}" width="${C.L - C.NET + C.M}" height="${C.W + 2 * C.M}" fill="#fff" opacity="0"/>
      ${zonesSVG(stats(sh), '#000091', true)}
      <g class="dots">${sh.map(s => shotDot(s, s === last)).join('')}</g>
      <g class="live"></g>
    </g></svg>`;
}
/* légende de saisie, affichée quand rien n'est en cours */
const legend = () => `<span class="legend">${TYPES.map(T => `<span class="lg lg-${T.id}" style="--c:${T.ui}"><b></b>appui ${T.appui} · ${lab(T)}</span>`).join('')}<span class="lg star">✌ 2 doigts = ⭐ point</span></span>`;
/* « Fin de l'observation » : en bas de la colonne de gauche (1 observateur), dans l'en-tête (2 observateurs) */
const finBtn = (side, cls) => `<button class="btn small save-btn keep-txt ${cls}" data-action="finish" data-side="${side}" title="Fin de l'observation : noter le score et enregistrer la fiche">🏁 ${cls === 'fin-head' ? 'Fin' : 'Fin de l\'observation'}</button>`;
function paneHead(side){
  const o = paneObs(side), P = PANES[side];
  if (!o) return '';
  const n = t => o.sh.filter(s => s.t === t).length;
  return `<div class="pane-top"><div class="pane-head">
    <button class="ph-name" data-action="rename" data-side="${side}" title="Changer les noms"><b>${esc(o.j)}</b><small>${o.o ? `👀 ${esc(o.o)}` : '👀 —'} ✎</small></button>
    <div class="ph-cnt">${TYPES.map(T => `<span class="tchip tc-${T.id}" style="--c:${T.c}" title="${T.nom}">${n(T.id)}</span>`).join('')}
      <span class="tchip star" title="Points gagnants">⭐ ${o.sh.filter(s => s.p && !s.f).length}</span><span class="tchip flt" title="Fautes directes">✖ ${o.sh.filter(s => s.f).length}</span><span class="tchip esp" title="Espace valorisé de ce match">📐 ${stats(o.sh).esp}%</span></div>
    <div class="ph-btns">
      <button class="btn ico-btn small" data-action="undo" data-side="${side}" aria-label="Annuler la dernière frappe" title="Annuler la dernière frappe" ${o.sh.length ? '' : 'disabled'}>↶</button>
      <button class="btn ico-btn small" data-action="mirror" data-side="${side}" aria-label="Changer de côté" title="Changer de côté">⇄</button>
      <button class="btn ico-btn small" data-action="reset" data-side="${side}" aria-label="Remise à zéro" title="Remise à zéro : effacer toutes les frappes" ${o.sh.length ? '' : 'disabled'}>⟲</button>
      <button class="btn ico-btn small cancel-head" data-action="stopObs" data-side="${side}" aria-label="Annuler l'observation" title="Annuler l'observation (rien n'est enregistré)">✖</button>
      ${finBtn(side, 'fin-head')}
    </div></div>
    <div class="pane-msg" id="msg-${side}">${P.msg || legend()}</div><button class="btn small keep-txt cancel-foot" data-action="stopObs" data-side="${side}" title="Annuler l'observation : rien n'est enregistré">✖ Annuler l'observation</button>${finBtn(side, 'fin-foot')}</div>`;
}
/* Choix du joueur et de l'observateur dans la liste de la classe importée (Excel) ; sinon saisie libre */
const rosterClasses = () => Object.keys(ROOT.roster).filter(c => (ROOT.roster[c] || []).length).sort((a, b) => a.localeCompare(b, 'fr'));
function paneClass(side){
  const cls = rosterClasses(), P = PANES[side];
  if (P.cls && cls.includes(P.cls)) return P.cls;
  return cls.includes(seanceTxt()) ? seanceTxt() : cls[0] || null;
}
const importBtn = (txt = 'Importer la liste de la classe (Excel)') => `<label class="btn small imp-btn" aria-label="${txt}" title="${txt}">📥 ${txt}<input type="file" accept=".xlsx,.xls,.ods,.csv" hidden onchange="ACT.importRoster(this)"></label>`;
function paneNameForm(side){
  const cur = paneClass(side), P = PANES[side];
  let fields;
  if (cur) {
    const pick = (k, label, empty) => { const v = P[k === 'j' ? 'pj' : 'po'];
      return `<div class="pick-row"><span class="lbl">${label}</span><button class="pick-btn ${v ? 'on' : ''}" data-action="pick" data-side="${side}" data-k="${k}">${v ? `${SEX[sexOf(cur, v)] ? `<i class="sx ${sexOf(cur, v)}">${SEX[sexOf(cur, v)]}</i>` : ''}${esc(v)}` : empty}</button></div>`; };
    fields = `${pick('j', '🏸 Joueur observé', 'Choisir l\'élève')}${pick('o', '👀 Observateur', 'Choisir (facultatif)')}`;
  } else {
    fields = `<label>🏸 Joueur observé<input id="j-${side}" type="text" autocomplete="off" autocapitalize="words" enterkeyhint="next" maxlength="30"></label>
    <label>👀 Observateur<input id="o-${side}" type="text" autocomplete="off" autocapitalize="words" enterkeyhint="go" maxlength="30"></label>`;
  }
  return `<div class="pane-form">${fields}
    <div class="form-legend">Touche le terrain là où le volant arrive :${legend()}</div>
    <div class="form-btns"><button class="btn primary big" data-action="startPane" data-side="${side}" aria-label="Commencer" title="Commencer">▶</button>${cur ? '' : importBtn()}</div></div>`;
}
/* Fenêtre de choix : un bouton par élève de la liste */
function pickModal(side, k){
  const P = PANES[side], cur = paneClass(side), cls = rosterClasses(); if (!cur) return;
  const seen = new Set(players(true).filter(p => p.c === cur && p.sh.length).map(p => normName(p.j)));
  const ob = paneObs(side), other = normName((ob ? ob[k === 'j' ? 'o' : 'j'] : P[k === 'j' ? 'po' : 'pj']) || '');
  const btns = ROOT.roster[cur].map(x => { const dis = normName(x.n) === other;
    return `<button class="st-btn ${x.s}" data-action="pickSet" data-side="${side}" data-k="${k}" data-v="${esc(x.n)}" ${dis ? 'disabled' : ''}>${SEX[x.s] ? `<i class="sx ${x.s}">${SEX[x.s]}</i>` : ''}<span>${esc(x.n)}</span>${k === 'j' && seen.has(normName(x.n)) ? '<b class="seen">✓</b>' : ''}</button>`; }).join('');
  modal(`<div class="pick-head"><h2>${k === 'j' ? '🏸 Joueur observé' : '👀 Observateur'}</h2>
      ${cls.length > 1 ? `<div class="filters">${cls.map(c => `<button class="chip ${c === cur ? 'on' : ''}" data-action="pickCls" data-side="${side}" data-k="${k}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}</div>
    <div class="st-grid">${btns}</div>
    <div class="btn-row spread" style="margin-top:12px">${k === 'o' ? `<button class="btn ghost" data-action="pickSet" data-side="${side}" data-k="o" data-v="">Personne</button>` : '<span></span>'}
      <span class="btn-row">${isProf() ? icoBtn('✎', 'Modifier la liste de la classe', `data-action="editRoster" data-c="${esc(cur)}"`, 'small') : ''}${importBtn('Autre liste (Excel)')}<button class="btn" data-action="closeModal">Fermer</button></span></div>`, { wide:true });
}
/* Édition de la liste : garçon / fille, supprimer, ajouter un élève */
function rosterModal(c){
  const L = ROOT.roster[c] || [];
  modal(`<h2>👥 ${esc(c)} <small class="muted">${L.length} élèves · F ${L.filter(x => x.s === 'F').length} · G ${L.filter(x => x.s === 'G').length}</small></h2>
    ${L.some(x => !x.s) ? '<p class="afl-warn">Touche F (fille) ou G (garçon) quand le fichier ne le dit pas.</p>' : ''}
    <div class="ro-list">${L.map((x, i) => `<div class="ro-row"><span>${esc(x.n)}</span>
      <button class="sx-btn F ${x.s === 'F' ? 'on' : ''}" data-action="rsSex" data-c="${esc(c)}" data-i="${i}" data-s="F" aria-label="Fille" title="Fille">F</button>
      <button class="sx-btn G ${x.s === 'G' ? 'on' : ''}" data-action="rsSex" data-c="${esc(c)}" data-i="${i}" data-s="G" aria-label="Garçon" title="Garçon">G</button>
      ${icoBtn('🗑', 'Retirer ' + esc(x.n) + ' de la liste', `data-action="rsDel" data-c="${esc(c)}" data-i="${i}"`, 'small')}</div>`).join('')}</div>
    <div class="btn-row spread" style="margin-top:12px">${icoBtn('＋', 'Ajouter un élève', `data-action="rsAdd" data-c="${esc(c)}"`)}<button class="btn primary" data-action="rsDone">OK</button></div>`, { wide:true });
}
function paneHTML(side){
  const o = paneObs(side);
  return `<section class="pane" id="pane-${side}">${o ? paneHead(side) + `<div class="pane-main">${hbarHTML(side)}<div class="svg-box">${paneSVG(side)}</div></div>` : paneNameForm(side)}</section>`;
}
function refreshPane(side){
  const el = $('#pane-' + side); if (!el) return;
  el.outerHTML = paneHTML(side); bindPane(side);
  const h = $('.rotate-hint'); if (h) h.innerHTML = rotateHint();
}
/* téléphone tenu en hauteur : on demande de le tourner, mais on peut toujours terminer ou annuler l'observation en cours */
function rotateHint(){
  const open = ['g', 'd'].filter(sd => (sd === 'g' || isDuo()) && paneObs(sd));
  return `<span>📱</span><b>↻</b><p class="rh-txt">Tourne le téléphone pour observer</p>
    ${open.map(sd => { const o = paneObs(sd); return `<div class="rh-obs"><b>${esc(o.j)}</b> <small>${o.sh.length} frappe${o.sh.length > 1 ? 's' : ''}</small>
      <div class="rh-btns"><button class="btn small keep-txt cancel-foot rh-cancel" data-action="stopObs" data-side="${sd}">✖ Annuler l'observation</button>${finBtn(sd, 'fin-foot rh-fin')}</div></div>`; }).join('')}`;
}
function setMsg(side, html, ms = 1800){
  const P = PANES[side]; P.msg = html; const m = $('#msg-' + side); if (m) m.innerHTML = html;
  clearTimeout(P.mh); P.mh = setTimeout(() => { P.msg = ''; const mm = $('#msg-' + side); if (mm && !P.gest) mm.innerHTML = legend(); }, ms);
}

/* Geste : on pose le doigt là où le volant arrive ; la durée de l'appui donne la trajectoire
   (bref = Défensif, moyen = Neutre, long = Offensif, seuils réglables). Pendant l'appui, une barre de hauteur
   monte, le mot change et le terrain prend la couleur de la trajectoire (bleu, blanc, rouge) en fondu.
   2 doigts posés pendant le geste = la frappe donne le point. Glisser annule le geste.
   Un doigt posé juste après que l'autre s'est levé (GRACE ms) compte dans le même geste. */
const GRACE = 90, SLIDE = 70;   // ms ; cm sur le terrain
function toLocal(svg, e, side){
  const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
  const q = p.matrixTransform(svg.getScreenCTM().inverse());
  return { x: ROOT.mir[side] ? C.L - q.x : q.x, y: q.y };
}
function gestPos(G){
  const a = [...G.downs.values()];
  return { x: a.reduce((t, p) => t + p.x, 0) / a.length, y: a.reduce((t, p) => t + p.y, 0) / a.length };
}
/* barre de hauteur, horizontale au-dessus du terrain : Défensif à gauche, Neutre au milieu, Offensif à droite ;
   les zones suivent les seuils, le remplissage avance pendant l'appui */
function hbarHTML(side){
  const S = seuils(), full = S.offensif * 1.4, w = ms => Math.round(ms / full * 100);
  return `<div class="hbar" id="hbar-${side}"><div class="hb-track">
      <div class="hb-z hb-D" style="left:0;width:${w(S.neutre)}%"><span>↗ Défensif</span></div>
      <div class="hb-z hb-N" style="left:${w(S.neutre)}%;width:${w(S.offensif) - w(S.neutre)}%"><span>→ Neutre</span></div>
      <div class="hb-z hb-A" style="left:${w(S.offensif)}%;right:0"><span>↘ Offensif</span></div>
      <div class="hb-fill"></div></div><div class="hb-word"></div></div>`;
}
function drawLive(side, G){
  const svg = $(`.pane-svg[data-side="${side}"]`); if (!svg) return;
  const g = svg.querySelector('.live'), tint = svg.querySelector('.tint'), hb = $('#hbar-' + side);
  if (!G) { if (g) g.innerHTML = ''; if (tint) tint.style.opacity = 0; if (hb) hb.classList.remove('on'); return; }
  const ms = (G.tUp || performance.now()) - G.t0, T = typeByTime(ms), p = gestPos(G), two = G.downs.size >= 2;
  if (g) g.innerHTML = `${two ? `<circle cx="${p.x}" cy="${p.y}" r="34" fill="none" stroke="#FFD000" stroke-width="7"/>` : ''}
    <circle cx="${p.x}" cy="${p.y}" r="22" fill="${T.c}" stroke="${dotStroke(T)}" stroke-width="4" opacity=".95"/>`;
  if (tint) { tint.setAttribute('fill', T.c); tint.style.opacity = T.id === 'N' ? .5 : .38; }
  if (hb) { hb.classList.add('on'); hb.dataset.t = T.id;
    hb.querySelector('.hb-fill').style.width = Math.min(100, ms / (seuils().offensif * 1.4) * 100) + '%';
    hb.querySelector('.hb-word').textContent = lab(T) + (two ? ' · ⭐' : ''); }
  if (G.lastT && G.lastT !== T.id && navigator.vibrate) navigator.vibrate(12);
  G.lastT = T.id;
  const m = $('#msg-' + side);
  if (m) m.innerHTML = `<span class="ok ok-${T.id}" style="--c:${T.ui}">${lab(T)}${two ? ' · ⭐ point' : ''}</span>`;
}
function bindPane(side){
  const svg = $(`.pane-svg[data-side="${side}"]`); if (!svg) return;
  const P = PANES[side]; P.gest = null;
  const loop = G => { if (P.gest !== G || G.tUp) return; drawLive(side, G); G.raf = requestAnimationFrame(() => loop(G)); };
  svg.addEventListener('pointerdown', e => {
    e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch(err){}
    const p = toLocal(svg, e, side);
    let G = P.gest;
    let start = false;
    if (!G) { G = P.gest = { downs:new Map(), live:new Set(), moved:false, t0:performance.now() }; start = true; }
    else if (G.tUp) { G.tUp = 0; start = true; }   // 2e doigt posé juste après le 1er : même geste, le temps continue
    clearTimeout(G.fin);
    if (!G.downs.has(e.pointerId) && G.downs.size < 2) G.downs.set(e.pointerId, { x:p.x, y:p.y, x0:p.x, y0:p.y });
    G.live.add(e.pointerId);
    if (start) loop(G); else drawLive(side, G);
  });
  svg.addEventListener('pointermove', e => {
    const G = P.gest; if (!G || !G.live.has(e.pointerId)) return;
    const d = G.downs.get(e.pointerId), p = toLocal(svg, e, side);
    if (d && Math.hypot(p.x - d.x0, p.y - d.y0) > SLIDE) G.moved = true;
  });
  const up = e => {
    const G = P.gest; if (!G || !G.live.has(e.pointerId)) return;
    G.live.delete(e.pointerId);
    if (e.type === 'pointercancel') G.cancel = true;
    if (G.live.size) return;
    G.tUp = performance.now(); cancelAnimationFrame(G.raf);
    G.fin = setTimeout(() => { P.gest = null; drawLive(side, null); finishGesture(side, G); }, GRACE);
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('contextmenu', e => e.preventDefault());
}
function finishGesture(side, G){
  const P = PANES[side], o = paneObs(side); if (!o) return;
  if (G.cancel || G.moved) { setMsg(side, '<span class="warn">✋ geste annulé</span>'); return; }
  const p = gestPos(G), T = typeByTime(G.tUp - G.t0), two = G.downs.size >= 2;
  const x = Math.round(Math.max(-C.M, Math.min(C.L + C.M, p.x))), y = Math.round(Math.max(-C.M, Math.min(C.W + C.M, p.y)));
  const f = faultOf(x, y), win = two && !f;
  const s = { x, y, t:T.id, p:two ? 1 : 0, f, h:Date.now() };
  o.sh.push(s); o.u = Date.now(); o.s = 0; save();
  if (navigator.vibrate) navigator.vibrate(f ? [60, 60, 60] : 35);
  P.msg = f ? `<span class="fault">✖ ${FAULT_N[f]} · ${lab(T)}</span>` : win ? `<span class="good">⭐ Point gagnant · ${lab(T)}</span>` : `<span class="ok ok-${T.id}" style="--c:${T.ui}">✓ ${T.nom}</span>`;
  refreshPane(side); setMsg(side, P.msg, 2200);
}
/* Réglage de la barre : à partir de combien de temps l'appui devient Neutre, puis Offensif */
function seuilModal(){
  const S = seuils();
  modal(`<h2>⏱ Réglage de la barre</h2>
    <p class="muted">Appui plus court que le 1er seuil = Défensif ; entre les deux = Neutre ; plus long que le 2e = Offensif.</p>
    <label class="sl-row"><span>Neutre à partir de <b id="sv-n">${S.neutre}</b> ms</span><input id="si-n" type="range" min="150" max="1200" step="50" value="${S.neutre}"></label>
    <label class="sl-row"><span>Offensif à partir de <b id="sv-a">${S.offensif}</b> ms</span><input id="si-a" type="range" min="300" max="2500" step="50" value="${S.offensif}"></label>
    <div class="btn-row spread" style="margin-top:14px"><button class="btn ghost" data-action="seuilReset">Valeurs par défaut</button><button class="btn primary" data-action="seuilOk">OK</button></div>`);
  const n = $('#si-n'), a = $('#si-a');
  const upd = () => { if (+a.value < +n.value + 150) a.value = +n.value + 150; $('#sv-n').textContent = n.value; $('#sv-a').textContent = a.value; };
  n.oninput = upd; a.oninput = upd;
}
function flash(side){ const el = $('#pane-' + side); if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

/* ---------------- Statistiques et zones ---------------- */
function hull(pts){
  if (pts.length < 3) return pts;
  const a = [...pts].sort((p, q) => p.x === q.x ? p.y - q.y : p.x - q.x), cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const l = []; for (const p of a) { while (l.length >= 2 && cross(l[l.length - 2], l[l.length - 1], p) <= 0) l.pop(); l.push(p); }
  const u = []; for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; while (u.length >= 2 && cross(u[u.length - 2], u[u.length - 1], p) <= 0) u.pop(); u.push(p); }
  u.pop(); l.pop(); return l.concat(u);
}
function area(poly){ if (poly.length < 3) return 0; let a = 0; for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length; a += poly[i].x * poly[j].y - poly[j].x * poly[i].y; } return Math.abs(a) / 2; }
const DEPTH = ['Avant', 'Milieu', 'Fond'], WIDTH = ['Gauche', 'Centre', 'Droite'];
const zoneOf = s => { const dx = (C.L - C.NET) / 3, dy = (C.SO - C.SI) / 3;
  return [Math.min(2, Math.max(0, Math.floor((s.x - C.NET) / dx))), Math.min(2, Math.max(0, Math.floor((s.y - C.SI) / dy)))]; };
/* zones comptées : regroupements d'au moins 3 « volants » (point gagnant = 2) dans un même rayon */
function zonesV(ins){
  const Z = CFG.zone || {}, Rr = Z.rayon || 100, min = Z.volants || 2, w = s => s.p ? 2 : 1;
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
  const ins = sh.filter(s => !s.f), n = sh.length;
  const z = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], dep = [0, 0, 0], wid = [0, 0, 0];
  ins.forEach(s => { const [i, j] = zoneOf(s); z[i][j]++; dep[i]++; wid[j]++; });
  /* espace valorisé (2.12, règle de Quentin) : une zone est comptée quand 2 volants tombent près l'un de l'autre (3 jusqu'à 2.12)
     (même rayon, CFG.zone.rayon) ; un point gagnant direct compte pour 2 ; les volants dehors / filet ne comptent pas.
     Les zones comptées se relient : 3 zones = un triangle, plus = un polygone plus grand ; espace % = sa surface / demi-terrain de simple */
  const zv = zonesV(ins), h = zv.length >= 3 ? hull(zv.map(c => ({ x:c.x, y:c.y }))) : zv.map(c => ({ x:c.x, y:c.y }));
  const esp = Math.min(100, Math.round(area(h) / ((C.L - C.NET) * (C.SO - C.SI)) * 100)), nz = zv.reduce((t, c) => t + c.n, 0);
  return { n, nin:ins.length, t:Object.fromEntries(TYPES.map(T => [T.id, sh.filter(s => s.t === T.id).length])),
    win:sh.filter(s => s.p && !s.f).length, out:sh.filter(s => s.f === 1).length, net:sh.filter(s => s.f === 2).length, z, dep, wid, hull:h, esp,
    zones:zv.length, zv, isol:ins.length - nz, centres:pct(wid[1], ins.length) };
}

/* Espace valorisé : calculé pour CHAQUE match (fiche), puis moyenne des matchs ; le reste des stats porte sur toutes les frappes */
const MATCH_C = ['#000091', '#D0161B', '#1F8D6B', '#B8860B', '#8A2BE2', '#0E7490', '#C2410C', '#4B5563'];
function statsOf(fiches){
  const st = stats(fiches.flatMap(o => o.sh));
  const per = fiches.map((o, i) => ({ o, st:stats(o.sh), c:MATCH_C[i % MATCH_C.length] })).filter(x => x.st.nin);
  if (per.length) st.esp = Math.round(per.reduce((t, x) => t + x.st.esp, 0) / per.length);
  st.per = per; return st;
}
/* zones comptées (cercles pointillés + centre) reliées par le triangle / polygone de l'espace valorisé */
function zonesSVG(st, c, live){
  const Rr = (CFG.zone || {}).rayon || 100;
  return `<g class="zv" pointer-events="none">${st.hull.length >= 3 ? `<polygon points="${ptsAttr(st.hull)}" fill="${c}" fill-opacity="${live ? .10 : .13}" stroke="${c}" stroke-width="${live ? 5 : 7}" stroke-linejoin="round"/>` : ''}
    ${st.zv.map(z => `<circle cx="${Math.round(z.x)}" cy="${Math.round(z.y)}" r="${Rr}" fill="${c}" fill-opacity=".06" stroke="${c}" stroke-width="4" stroke-dasharray="12 10"/><circle cx="${Math.round(z.x)}" cy="${Math.round(z.y)}" r="14" fill="${c}"/>`).join('')}</g>`;
}
const centroid = h => ({ x:h.reduce((t, p) => t + p.x, 0) / h.length, y:h.reduce((t, p) => t + p.y, 0) / h.length });
/* ---------------- Repères AFL1 (CA4, référentiel LMC) ----------------
   Indices tirés du nuage de points seulement : ils se croisent avec ce que
   l'enseignant observe (déplacement, replacement, frappe, anticipation). */
const DEG = ['', 'Degré 1 · passif', 'Degré 2 · inefficace', 'Degré 3 · efficace', 'Degré 4 · constructeur'];
function afl1(st){
  const E = CFG.eje, F = CFG.fautes, pT = id => pct(st.t[id], st.n);
  const fautes = pct(st.out + st.net, st.n);
  const eje = !st.nin ? 1 : st.centres >= E.centres ? 1 : st.esp >= E.d4 ? 4 : st.esp >= E.d3 ? 3 : st.esp >= E.d2 ? 2 : 1;
  const ejeTxt = st.centres >= E.centres ? `${st.centres} % des volants au centre` : `${st.esp} % d'espace valorisé`;
  const varie = TYPES.every(T => pT(T.id) >= 15);
  const traj = pT('N') >= 50 ? { d:2, txt:'Trajectoires souvent à plat' }
    : varie && pT('A') >= 25 ? { d:4, txt:'Trajectoires variées, attaque fréquente' }
    : varie ? { d:3, txt:'Trajectoires variées (défense, neutre, attaque)' }
    : pT('A') < 15 ? { d:2, txt:'Peu de trajectoires offensives' }
    : { d:2, txt:'Trajectoires peu variées' };
  const eff = fautes >= F.beaucoup ? { d:2, txt:`Beaucoup de fautes directes (${fautes} %)` }
    : fautes >= F.peu ? { d:3, txt:`Peu de fautes directes (${fautes} %)` } : { d:4, txt:`Efficacité importante (${fautes} % de fautes directes)` };
  return { eje, ejeTxt, traj, eff, petit:st.n < CFG.minFrappes };
}
/* Pistes de travail, rangées par familles de situations BadSitu */
function besoins(st){
  const out = [], pT = id => pct(st.t[id], st.n), pd = i => pct(st.dep[i], st.nin), pw = i => pct(st.wid[i], st.nin);
  if (st.nin && pd(2) < 20) out.push(['Espace', 'Jouer long : envoyer le volant au fond (dégagés)']);
  if (st.nin && pd(0) < 15) out.push(['Espace', 'Jouer court : amortis et contre-amortis près du filet']);
  const side = pw(0) <= pw(2) ? 0 : 2;
  if (st.nin && pw(side) < 15) out.push(['Espace', `Utiliser aussi le côté ${WIDTH[side].toLowerCase()} du terrain`]);
  if (st.nin && st.centres >= CFG.eje.centres) out.push(['Espace', 'Sortir le volant du centre pour faire déplacer l\'adversaire']);
  if (pT('A') < 15) out.push(['Situation favorable', 'Oser attaquer (smash, amorti) quand le volant arrive haut']);
  if (pT('N') >= 50) out.push(['Vitesse', 'Varier la hauteur : jouer haut pour se replacer, descendant pour attaquer']);
  if (pT('D') >= 60) out.push(['Défense / replacement', 'Sortir de la défense : prendre le volant plus tôt et plus haut']);
  if (pct(st.net, st.n) >= 10) out.push(['Servir / retourner', 'Passer le filet : sécuriser les volants joués au filet et le service']);
  if (pct(st.out, st.n) >= 15) out.push(['Défense / replacement', 'Garder le volant dans les limites du simple']);
  return out.slice(0, 4);
}
function aflPanel(st){
  if (!st.n) return '';
  const A = afl1(st), deg = d => `<span class="deg d${d}">${d}</span>`, B = besoins(st);
  return `<div class="card afl"><h3>🎯 Repères AFL1 · CA4</h3>
    ${A.petit ? `<p class="afl-warn">⚠️ Seulement ${st.n} frappes : observe au moins ${CFG.minFrappes} frappes pour un indice fiable.</p>` : ''}
    <div class="afl-row">${deg(A.eje)}<div><b>Espace de jeu exploité</b><small>${esc(A.ejeTxt)} · ${esc(DEG[A.eje])}</small></div></div>
    <div class="afl-row">${deg(A.traj.d)}<div><b>Trajectoires</b><small>${esc(A.traj.txt)}</small></div></div>
    <div class="afl-row">${deg(A.eff.d)}<div><b>Efficacité</b><small>${esc(A.eff.txt)}</small></div></div>
    <p class="afl-note">Indices à croiser avec ton observation du déplacement, du replacement et de la frappe.</p>
    ${B.length ? `<h3>🧭 Pistes de travail</h3>${B.map(([f, t]) => `<div class="need"><span class="fam">${esc(f)}</span>${esc(t)}</div>`).join('')}` : ''}</div>`;
}
/* joueurs : regroupement des observations par classe + nom ; en mode prof, tous les élèves des listes
   et tous les observateurs ont aussi leur fiche (travail de partenaire d'entraînement) */
function players(all = isProf()){
  const map = {}, get = (c, j) => { const key = (c || '') + '|' + normName(j);
    return map[key] = map[key] || { key, c:c || '', j:capName(j), obsv:new Set(), sh:[], obs:[], part:[] }; };
  Object.values(ROOT.obs).forEach(o => { if (!o.sh.length) return;
    const P = get(o.c, o.j); P.sh.push(...o.sh); P.obs.push(o.id); if (o.o) P.obsv.add(o.o);
    if (o.o) { if (all || map[(o.c || '') + '|' + normName(o.o)]) get(o.c, o.o).part.push(o.id); } });
  if (all) Object.entries(ROOT.roster).forEach(([c, L]) => L.forEach(x => get(c, x.n)));
  Object.values(map).forEach(P => { P.s = sexOf(P.c, P.j); });
  /* en mode élève, le travail d'observateur est compté pour les joueurs déjà présents */
  if (!all) Object.values(ROOT.obs).forEach(o => { if (!o.sh.length || !o.o) return; const P = map[(o.c || '') + '|' + normName(o.o)]; if (P && !P.part.includes(o.id)) P.part.push(o.id); });
  return Object.values(map).sort((a, b) => a.j.localeCompare(b.j, 'fr'));
}
const partStats = P => { const L = P.part.map(id => ROOT.obs[id]).filter(Boolean); return { n:L.length, sh:L.reduce((t, o) => t + o.sh.length, 0), list:L }; };
const classes = () => [...new Set(players().map(p => p.c))].sort((a, b) => a.localeCompare(b, 'fr'));

function resultCourt(sh, filt, per){
  const list = sh.filter(s => filt === 'all' || (filt === 'win' ? s.p && !s.f : filt === 'flt' ? s.f : s.t === filt));
  const st = stats(list), dx = (C.L - C.NET) / 3, dy = (C.SO - C.SI) / 3;
  const grid = [1, 2].map(k => `<line x1="${C.NET + k * dx}" y1="${C.SI}" x2="${C.NET + k * dx}" y2="${C.SO}"/><line x1="${C.NET}" y1="${C.SI + k * dy}" x2="${C.L}" y2="${C.SI + k * dy}"/>`).join('');
  const cells = st.nin ? st.z.map((row, i) => row.map((v, j) => { const p = pct(v, st.nin);
    return `<rect x="${C.NET + i * dx}" y="${C.SI + j * dy}" width="${dx}" height="${dy}" fill="#FFD000" opacity="${(p / 100 * .75).toFixed(2)}"/>
      <text x="${C.NET + (i + .5) * dx}" y="${C.SI + (j + .5) * dy + 9}">${p}%</text>`; }).join('')).join('') : '';
  return `<svg class="res-svg" viewBox="${-C.M} ${-C.M} ${C.L + 2 * C.M} ${C.W + 2 * C.M}">${SVG_DEFS}${courtSVG({ hl:true })}
    <g class="zcells">${cells}</g><g stroke="#fff" stroke-width="3" stroke-dasharray="14 12" opacity=".8">${grid}</g>
    ${filt === 'all' && per && per.length ? per.map(x => zonesSVG(x.st, x.c)).join('') : zonesSVG(st, '#000091')}
    <g>${list.map(s => shotDot(s)).join('')}</g>
    ${filt === 'all' && per && per.length ? per.filter(x => x.st.hull.length >= 3).map(x => { const k = centroid(x.st.hull);
      return `<g class="esp-lbl" transform="translate(${Math.round(k.x)} ${Math.round(k.y)})"><rect x="-62" y="-30" width="124" height="52" rx="26" fill="${x.c}"/><text y="10" fill="#fff">${x.st.esp}%</text></g>`; }).join('') : ''}
    <g class="pl-mark" transform="translate(150 ${C.W / 2})"><circle r="46" fill="#000091"/><text y="17" fill="#fff">🏸</text></g></svg>`;
}
function bar(label, v, tot, c){ const p = pct(v, tot); return `<div class="sbar"><span class="sl">${label}</span><span class="sb"><i style="width:${p}%;background:${c}"></i></span><b>${p}%</b><small>${v}</small></div>`; }
function statPanel(st){
  const np = (st.per || []).length;
  return `<div class="kpis"><div class="kpi"><b>${st.n}</b><span>🏸 frappes</span></div><div class="kpi"><b>${st.esp}%</b><span>📐 espace valorisé${np > 1 ? ` <small>(moyenne de ${np} matchs)</small>` : ''}</span></div>
      <div class="kpi"><b>${st.zones}</b><span>◎ zones comptées</span></div><div class="kpi"><b>${st.win}</b><span>⭐ points</span></div><div class="kpi"><b>${st.out + st.net}</b><span>✖ fautes directes</span></div></div>
    <p class="esp-note">Espace valorisé, match par match : une zone compte quand ${(CFG.zone || {}).volants || 2} volants tombent proches (point gagnant = 2, volants dehors exclus) ; 3 zones = un triangle, plus = un polygone${np <= 1 && st.isol ? ` · ${st.isol} volant${st.isol > 1 ? 's' : ''} isolé${st.isol > 1 ? 's' : ''} non compté${st.isol > 1 ? 's' : ''}` : ''}.</p>
    ${np > 1 ? `<div class="esp-per">${st.per.map(x => `<span style="--c:${x.c}"><i></i>${fdate(x.o)}${x.o.sc ? ` · ${scoreTxt(x.o)}` : ''}${x.o.adv ? ` · ${esc(x.o.adv)}` : ''} <b>${x.st.esp}%</b></span>`).join('')}</div>` : ''}
    <h3>Trajectoires</h3>${TYPES.map(T => bar(`${lab(T)} <small>${T.trajet}</small>`, st.t[T.id], st.n, T.id === 'N' ? '#C9CED6' : T.c)).join('')}
    <h3>Profondeur</h3>${DEPTH.map((d, i) => bar(d, st.dep[i], st.nin, ['#86DC96', '#3FB65C', '#0B4F1C'][i])).join('')}
    <h3>Largeur</h3>${WIDTH.map((d, i) => bar(d, st.wid[i], st.nin, ['#5EBA92', '#2C9468', '#5EBA92'][i])).join('')}
    <h3>Fautes directes</h3>${bar('Dehors', st.out, st.n, '#E8403B')}${bar('Filet', st.net, st.n, '#8A2BE2')}`;
}

const fdate = o => { const d = new Date(o.d); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' }); };

/* ---------------- Écrans ---------------- */
const icoBtn = (ico, label, attrs = '', cls = '') => `<button class="btn ico-btn ${cls}" ${attrs} aria-label="${label}" title="${label}">${ico}</button>`;
function roleSwitch(){
  if (!ROOT.role) return '';
  const p = isProf();
  return `<button class="role-tg ${p ? 'is-prof' : 'is-el'}" data-action="swRole" aria-label="${p ? 'Passer en mode élève' : 'Passer en mode prof'}" title="${p ? 'Mode élève' : 'Mode prof'}"><span class="rt-a">${p ? '🧑‍🏫' : '🧒'}</span><span class="rt-arrow">➜</span><span class="rt-b">${p ? '🧒' : '🧑‍🏫'}</span></button>`;
}
function setTop(main, sub, right = ''){ $('#tb-main').textContent = main; $('#tb-sub').textContent = sub || ''; $('#tb-right').innerHTML = right + roleSwitch(); }
/* Navigation : les écrans principaux restent à un toucher depuis n'importe quel écran */
const NAV_EL = [['home', '🏠', 'Accueil du nuage de points'], ['obs', '🏸', 'Observer'], ['results', '📊', 'Statistiques'], ['send', '📤', 'Envoyer'], ['receive', '📷', 'Recevoir']];
const NAV_PROF = [['home', '🏠', 'Accueil du nuage de points'], ['obs', '🏸', 'Observer'], ['results', '📊', 'Résultats'], ['pRecup', '📥', 'Récupérer'], ['pSeance', '📲', 'Envoyer la séance'], ['pReglages', '⚙️', 'Réglages']];
const homeBtn = () => `<span class="tb-nav">${(isProf() ? NAV_PROF : NAV_EL).map(([v, i, l]) =>
  `<button class="btn ico-btn nav-btn ${UI.view === v ? 'on' : ''}" data-action="go" data-view="${v}" aria-label="${l}" title="${l}" ${UI.view === v ? 'aria-current="page"' : ''}>${i}</button>`).join('')}</span>`;
const seanceTxt = () => ROOT.seance && ROOT.seance.c ? ROOT.seance.c : '';
function go(view, o = {}, fromHist){
  Object.assign(UI, o);
  if (!fromHist && view !== UI.view) try { history.pushState({ nv:view }, ''); } catch(e){}
  UI.view = view; render(); window.scrollTo(0, 0);
}
/* retour du téléphone ou du navigateur : ferme d'abord la fenêtre ouverte, sinon revient à l'écran précédent */
window.addEventListener('popstate', e => {
  const mr = document.getElementById('modal-root');
  if (mr && mr.innerHTML.trim()) { closeModal(); try { history.pushState({ nv:UI.view }, ''); } catch(err){} return; }
  go((e.state && e.state.nv) || 'home', {}, true);
});
try { if (!(history.state && history.state.nv)) history.replaceState({ nv:'home' }, ''); } catch(e){}

function render(){
  stopScan(); clearInterval(qrTimer);
  const m = $('#main'); let v = UI.view;
  document.body.classList.toggle('obs-mode', v === 'obs' && !!ROOT.role);
  if (!ROOT.role) { setTop(CFG.name, CFG.sub); m.innerHTML = viewRole(); return; }
  const prof = isProf();
  const elViews = ['home', 'obs', 'send', 'receive', 'results'], profViews = ['home', 'obs', 'results', 'pSeance', 'pRecup', 'pReglages'];
  if (!(prof ? profViews : elViews).includes(v)) v = UI.view = 'home';
  if (v === 'home') { setTop(CFG.name, prof ? 'Espace enseignant' + (seanceTxt() ? ' · ' + seanceTxt() : '') : CFG.sub, homeBtn()); m.innerHTML = prof ? viewProfHome() : viewHomeEleve(); }
  else if (v === 'obs') { const duo = isDuo();
    setTop('🏸 Observation', seanceTxt(), icoBtn(duo ? '👥' : '👤', duo ? '2 observateurs (toucher pour passer à 1)' : '1 observateur (toucher pour passer à 2)', 'data-action="duo"', 'duo-btn') + (isProf() ? icoBtn('⏱', 'Régler la barre (durées d\'appui)', 'data-action="seuils"') + icoBtn('⛶', 'Plein écran', 'data-action="fullscreen"') : '') + homeBtn());
    m.innerHTML = viewObs(); bindPane('g'); if (duo) bindPane('d'); bindForms(); }
  else if (v === 'results') { setTop('📊 Statistiques', prof ? 'Résultats de la classe' : 'Observations de cette tablette', icoBtn('🖨', 'Imprimer', 'data-action="print"') + homeBtn()); m.innerHTML = viewResults(); }
  else if (v === 'send') { setTop('📤 Envoyer', 'QR à scanner par l\'enseignant', homeBtn()); m.innerHTML = viewSend(); afterSend(); }
  else if (v === 'receive') { setTop('📷 Recevoir', 'QR de l\'enseignant', homeBtn()); m.innerHTML = viewReceive(); afterReceive(); }
  else if (v === 'pSeance') { setTop('📲 Envoyer la séance', 'QR à scanner par les tablettes élèves', homeBtn()); m.innerHTML = viewPSeance(); afterPSeance(); }
  else if (v === 'pRecup') { setTop('📥 Récupérer les saisies', 'QR des tablettes élèves', homeBtn()); m.innerHTML = viewPRecup(); afterPRecup(); }
  else if (v === 'pReglages') { setTop('⚙️ Réglages', '', homeBtn()); m.innerHTML = viewPReglages(); }
}
function viewRole(){
  return `<div class="home"><img class="home-logo" src="icons/icon-512.png" alt="">
    <div class="sec-head center-head"><div class="sec-title">${esc(CFG.name)}</div><div class="sec-sub">${esc(CFG.sub)}</div></div>
    <div class="home-grid two"><button class="home-btn prof" data-action="setRole" data-r="prof" aria-label="Tablette enseignant"><span class="ico">🧑‍🏫</span>Enseignant</button>
    <button class="home-btn saisie" data-action="setRole" data-r="eleve" aria-label="Tablette élève"><span class="ico">🧒</span>Élève</button></div></div>`;
}
function localCount(){ const o = Object.values(ROOT.obs).filter(x => x.sh.length); return { n:o.length, sh:o.reduce((a, x) => a + x.sh.length, 0), unsent:o.filter(x => !x.s).length }; }
function viewHomeEleve(){
  const c = localCount();
  return `<div class="home home-l"><img class="home-logo sm" src="icons/icon-512.png" alt="">
    <div class="home-lesson"><div class="big">${seanceTxt() ? esc(seanceTxt()) : '🏸 ' + esc(CFG.name)}</div>
      <div class="muted">👤 ${c.n} · 🏸 ${c.sh}${c.unsent ? ' · 📤 ' + c.unsent : ''}</div></div>
    <div class="home-grid four">
      <button class="home-btn saisie" data-action="go" data-view="obs"><span class="ico">🏸</span>Observer</button>
      <button class="home-btn tools" data-action="go" data-view="results" ${c.sh ? '' : 'disabled'}><span class="ico">📊</span>Statistiques</button>
      <button class="home-btn send" data-action="go" data-view="send" ${c.sh ? '' : 'disabled'}><span class="ico">📤</span>Envoyer</button>
      <button class="home-btn stats" data-action="go" data-view="receive"><span class="ico">📷</span>Recevoir</button></div>
    <div class="btn-row center-row home-icons">${appURL() ? icoBtn('📲', 'QR d\'accès à l\'appli', 'data-action="appQR"') : ''}${c.n ? icoBtn('🗑', 'Effacer les observations de la tablette', 'data-action="wipe"') : ''}</div></div>`;
}
function viewProfHome(){
  const P = players(), c = localCount();
  return `<div class="home home-l">
    <div class="home-lesson"><div class="big">${seanceTxt() ? esc(seanceTxt()) : '🧑‍🏫'}</div><div class="muted">👤 ${P.length} · 🏸 ${P.reduce((a, p) => a + p.sh.length, 0)}</div></div>
    <div class="menu-grid wide5">
      <button class="menu-btn hl" data-action="go" data-view="pSeance"><span class="ico">📲</span>Envoyer la séance</button>
      <button class="menu-btn" data-action="go" data-view="pRecup"><span class="ico">📥</span>Récupérer</button>
      <button class="menu-btn" data-action="go" data-view="results" ${P.length ? '' : 'disabled'}><span class="ico">📊</span>Résultats</button>
      <button class="menu-btn" data-action="go" data-view="obs"><span class="ico">🏸</span>Observer</button>
      <button class="menu-btn" data-action="go" data-view="pReglages"><span class="ico">⚙️</span>Réglages</button></div>
    ${backupReminder(c)}</div>`;
}
function backupReminder(c){
  if (!c.n) return '';
  const last = ROOT.lastBackup ? Math.round((Date.now() - ROOT.lastBackup) / 864e5) : null;
  if (last != null && last < 7) return '';
  return `<div class="card warn-card center">💾 ${last == null ? 'Aucune sauvegarde' : 'Dernière sauvegarde : il y a ' + last + ' j'} ${icoBtn('💾', 'Sauvegarder', 'data-action="backup"', 'small')}</div>`;
}

/* --- Observation (2 observateurs) --- */
function viewObs(){
  const duo = isDuo();
  return `<div class="rotate-hint">${rotateHint()}</div><div class="obs-wrap ${duo ? 'duo' : 'solo'}">${paneHTML('g')}${duo ? paneHTML('d') : ''}</div>`;
}
function bindForms(){
  ['g', 'd'].forEach(side => { const j = $('#j-' + side), o = $('#o-' + side); if (!j) return;
    j.onkeydown = e => { if (e.key === 'Enter') o.focus(); };
    o.onkeydown = e => { if (e.key === 'Enter') ACT.startPane({ side }); }; });
}

/* --- Résultats --- */
function viewResults(){
  const prof = isProf(), all = players(), R = UI.res;
  const cls = classes(); if (R.cls != null && !cls.includes(R.cls)) R.cls = null;
  const list = all.filter(p => R.cls == null || p.c === R.cls);
  if (!list.length) return `<div class="card center"><b>🏸 0</b></div>`;
  if (R.tab === 'joueur' && !list.some(p => p.key === R.key)) R.key = list[0].key;
  const tabs = `<div class="stabs">${icoBtn('👤', 'Par joueur', 'data-action="resTab" data-t="joueur"', R.tab === 'joueur' ? 'on' : '')}${icoBtn('👥', 'Classe', 'data-action="resTab" data-t="classe"', R.tab === 'classe' ? 'on' : '')}
    ${prof ? icoBtn('📊', 'Exporter Excel', 'data-action="excel"') : ''}</div>`;
  const clsSel = cls.length > 1 || (cls.length === 1 && cls[0]) ? `<div class="filters"><b>🏫</b><button class="chip ${R.cls == null ? 'on' : ''}" data-action="resCls" data-c="">Toutes</button>${cls.map(c => `<button class="chip ${R.cls === c ? 'on' : ''}" data-action="resCls" data-c="${esc(c)}" data-set="1">${esc(c || 'Sans classe')}</button>`).join('')}</div>` : '';
  if (R.tab === 'classe') return tabs + clsSel + classTable(list);
  const P = list.find(p => p.key === R.key);
  /* fiches d'observation du joueur : chacune reste consultable seule */
  const fiches = P.obs.map(id => ROOT.obs[id]).filter(Boolean).sort((a, b) => (a.d || '').localeCompare(b.d || ''));
  if (R.o && !fiches.some(o => o.id === R.o)) R.o = null;
  const F1 = R.o ? ROOT.obs[R.o] : null, sh = F1 ? F1.sh : P.sh, ST = statsOf(F1 ? [F1] : fiches);
  const ficheChips = `<div class="filters fiches"><b>📄</b><button class="chip ${!R.o ? 'on' : ''}" data-action="resO" data-o="">Toutes les fiches <small>${fiches.length}</small></button>${fiches.map(o => `<button class="chip ${R.o === o.id ? 'on' : ''}" data-action="resO" data-o="${o.id}">${fdate(o)}${o.sc ? ` <b>${scoreTxt(o)}</b>` : ''}${o.o ? ` <small>👀 ${esc(o.o)}</small>` : ''} <small>${o.sh.length}</small>${stats(o.sh).nin ? ` <small class="esp-chip">📐 ${stats(o.sh).esp}%</small>` : ''}</button>`).join('')}</div>`;
  const chips = `<div class="filters players">${list.map(p => `<button class="chip ${p.key === R.key ? 'on' : ''}" data-action="resKey" data-k="${esc(p.key)}">${SEX[p.s] ? `<i class="sx ${p.s}">${SEX[p.s]}</i>` : ''}${esc(p.j)}${R.cls == null && cls.length > 1 ? ` <small>${esc(p.c)}</small>` : ''} <small>${p.sh.length}</small></button>`).join('')}</div>`;
  const F = [['all', 'Tout', '#000091'], ...TYPES.map(T => [T.id, lab(T), T.ui]), ['win', '⭐ Points', '#B8860B'], ['flt', '✖ Fautes directes', '#E8403B']];
  const filt = `<div class="filters">${F.map(([k, l, c]) => `<button class="chip ${R.f === k ? 'on' : ''}" data-action="resF" data-f="${k}" style="--c:${c}">${l}</button>`).join('')}</div>`;
  return `${tabs}${clsSel}${chips}${ficheChips}
    <div class="res-grid"><div class="card res-court"><div class="res-title"><b>${esc(P.j)}</b>${P.c ? ` · ${esc(P.c)}` : ''}${F1 ? ` · 📄 ${fdate(F1)}${F1.sc ? ` · 🏆 ${scoreTxt(F1)}${F1.adv ? ' contre ' + esc(F1.adv) : ''}` : ''}${F1.o ? ` · 👀 ${esc(F1.o)}` : ''}` : P.obsv.size ? ` · 👀 ${esc([...P.obsv].join(', '))}` : ''}
      ${F1 ? icoBtn('🗑', 'Supprimer cette fiche', `data-action="delFiche" data-o="${F1.id}"`, 'small') : ''}${prof && !F1 ? icoBtn('🗑', 'Supprimer ce joueur', `data-action="delPlayer" data-k="${esc(P.key)}"`, 'small') : ''}</div>${filt}${resultCourt(sh, R.f, ST.per)}</div>
    <div class="res-side">${partCard(P)}${sh.length ? `<div class="card res-stats">${statPanel(ST)}</div>${aflPanel(ST)}` : '<div class="card center muted">Pas encore d\'observation de son jeu.</div>'}</div></div>`;
}
function partCard(P){
  const S = partStats(P);
  return `<div class="card part"><h3>🤝 Partenaire d'entraînement</h3><div class="part-k"><b>${S.n}</b><span>fiche${S.n > 1 ? 's' : ''} observée${S.n > 1 ? 's' : ''}</span><b>${S.sh}</b><span>frappes saisies</span></div>
    ${S.list.length ? `<div class="part-l">${S.list.sort((a, b) => (a.d || '').localeCompare(b.d || '')).map(o => `<span>${fdate(o)} · 🏸 ${esc(o.j)} <small>${o.sh.length}</small></span>`).join('')}</div>` : ''}</div>`;
}
function classTable(list){
  return `<div class="card scroll-x"><table class="tbl"><thead><tr><th>Joueur</th><th>🏸</th>${TYPES.map(T => `<th>${lab(T)}</th>`).join('')}
    <th>Avant</th><th>Milieu</th><th>Fond</th><th>📐 Espace</th><th>◎ Zones</th><th>⭐</th><th>✖</th><th>EJE</th><th>📄 Fiches</th><th>🤝 Partenaire</th></tr></thead><tbody>
    ${list.map(p => { const s = statsOf(p.obs.map(id => ROOT.obs[id]).filter(Boolean)); return `<tr data-action="resKey" data-k="${esc(p.key)}" data-tab="joueur"><td>${SEX[p.s] ? `<i class="sx ${p.s}">${SEX[p.s]}</i> ` : ''}<b>${esc(p.j)}</b>${p.c ? ` <small>${esc(p.c)}</small>` : ''}</td><td>${s.n}</td>
      ${TYPES.map(T => `<td>${pct(s.t[T.id], s.n)}%</td>`).join('')}${s.dep.map(v => `<td>${pct(v, s.nin)}%</td>`).join('')}<td>${s.esp}%</td><td>${s.zones}</td><td>${s.win}</td><td>${s.out + s.net}</td><td>${s.n ? `<span class="deg d${afl1(s).eje}">${afl1(s).eje}</span>` : '—'}</td><td>${p.obs.length}</td><td>${partStats(p).n} <small>(${partStats(p).sh} 🏸)</small></td></tr>`; }).join('')}
    </tbody></table></div>`;
}

/* --- Échanges : élève → prof (R) --- */
/* fiche : … + fin (date de clôture), sc (score [joueur, adversaire]), adv (adversaire) */
const packObs = o => [o.id, o.j, o.o, o.c, o.k, o.d, o.u, o.sh.map(s => [s.x, s.y, s.t, s.p, s.f, s.a ?? 0, s.h]), o.fin || 0, o.sc || null, o.adv || ''];
const unpackObs = a => Object.assign({ id:a[0], j:a[1], o:a[2], c:a[3], k:a[4], d:a[5], u:a[6], sh:a[7].map(s => ({ x:s[0], y:s[1], t:s[2], p:s[3], f:s[4], a:s[5], h:s[6] })) },
  a[8] ? { fin:a[8] } : {}, a[9] ? { sc:a[9] } : {}, a[10] ? { adv:a[10] } : {});
/* fiches à envoyer : toutes celles qui ont des frappes, sauf une observation encore en cours sur la tablette */
const openIds = () => new Set(Object.values(ROOT.panes).filter(id => id && ROOT.obs[id] && !ROOT.obs[id].fin));
const sendable = () => { const open = openIds(); return Object.values(ROOT.obs).filter(o => o.sh.length && !open.has(o.id)); };
function buildMine(){ return { a:CFG.id, k:'R', obs:sendable().map(packObs) }; }
const scoreTxt = o => o.sc ? `${o.sc[0]}–${o.sc[1]}` : '';
/* Fin d'observation : score, adversaire, puis la fiche est close (plus de saisie) */
function finishModal(side){
  const o = paneObs(side); if (!o) return;
  const P = PANES[side]; P.sc = P.sc || [0, 0];
  const names = Object.values(ROOT.roster).flat().map(x => x.n);
  modal(`<h2>🏁 Fin de l'observation</h2><p class="muted">${esc(o.j)} · ${o.sh.length} frappes</p>
    <div class="score-box">${[0, 1].map(k => `<div class="sc-col"><span class="sc-lbl">${k ? 'Adversaire' : esc(o.j)}</span>
      <div class="sc-step"><button class="btn ico-btn" data-action="scStep" data-side="${side}" data-k="${k}" data-v="-1" aria-label="moins">−</button>
      <b id="sc-${k}">${P.sc[k]}</b><button class="btn ico-btn" data-action="scStep" data-side="${side}" data-k="${k}" data-v="1" aria-label="plus">＋</button></div></div>`).join('<span class="sc-sep">–</span>')}</div>
    <label class="adv-l">Adversaire (facultatif)<input id="adv-in" type="text" list="adv-list" maxlength="40" value="${esc(P.adv || '')}"><datalist id="adv-list">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
    <div class="btn-row spread" style="margin-top:14px"><button class="btn ghost" data-action="closeModal">Continuer l'observation</button><button class="btn primary keep-txt" data-action="finishOk" data-side="${side}">💾 Enregistrer la fiche</button></div>
    <div class="center" style="margin-top:10px"><button class="btn ghost small danger-l keep-txt" data-action="stopObs" data-side="${side}">✖ Annuler l'observation</button></div>`);
}
/* Changer les noms d'une observation commencée (joueur observé, observateur) */
function renameModal(side){
  const o = paneObs(side); if (!o) return;
  const cur = paneClass(side);
  const body = cur
    ? ['j', 'o'].map(k => `<div class="pick-row"><span class="lbl">${k === 'j' ? '🏸 Joueur observé' : '👀 Observateur'}</span><button class="pick-btn on" data-action="pick" data-side="${side}" data-k="${k}">${esc(o[k] || '') || 'Choisir (facultatif)'}</button></div>`).join('')
    : `<label>🏸 Joueur observé<input id="rn-j" type="text" maxlength="30" value="${esc(o.j)}"></label><label>👀 Observateur<input id="rn-o" type="text" maxlength="30" value="${esc(o.o || '')}"></label>`;
  modal(`<h2>✎ Changer les noms</h2><div class="pane-form rn-form">${body}</div>
    <div class="btn-row spread" style="margin-top:14px"><span></span>${cur ? '<button class="btn primary" data-action="closeModal">OK</button>' : `<button class="btn primary" data-action="renameOk" data-side="${side}">OK</button>`}</div>`);
}
function viewSend(){
  const L = sendable(), open = openIds().size;
  return `<div class="card strong center"><b style="font-size:20px">📄 ${L.length} fiche${L.length > 1 ? 's' : ''} · 🏸 ${L.reduce((t, o) => t + o.sh.length, 0)}</b>
    ${open ? `<div class="muted">${open} observation${open > 1 ? 's' : ''} en cours, non envoyée${open > 1 ? 's' : ''} : termine-la avec 🏁 Fin de l'observation</div>` : ''}</div><div id="qr-area" class="center">…</div>
    <div class="btn-row" style="justify-content:center;margin-top:12px">${icoBtn('📤', 'Partager en fichier', 'data-action="fileMine"')}</div>`;
}
async function afterSend(){
  const payload = await encodePacket(buildMine());
  sendable().forEach(o => { o.s = 1; }); save();
  const area = $('#qr-area'); if (area) showQRSeries(chunkQR(payload, 'R', 300), area, '');
}
function mergePacket(p){
  if (!p || p.a !== CFG.id) throw new Error('QR d\'une autre appli');
  if (p.k === 'R') {
    let nw = 0, up = 0;
    (p.obs || []).forEach(a => { const o = unpackObs(a), cur = ROOT.obs[o.id];
      if (!cur) { ROOT.obs[o.id] = o; nw++; } else if ((o.u || 0) > (cur.u || 0)) { ROOT.obs[o.id] = Object.assign(o, { s:cur.s }); up++; } });
    save(); return { nw, up, n:(p.obs || []).length };
  }
  if (p.k === 'S') {
    ROOT.seance = { c:p.c || '', s:p.s || '', at:Date.now() }; if (p.pin) ROOT.pin = p.pin; if (p.url) ROOT.appUrl = p.url;
    if (Array.isArray(p.r) && p.r.length) { ROOT.roster[p.c || ''] = p.r; normRoster(ROOT.roster); }
    Object.values(ROOT.obs).forEach(o => { if (!o.c && !o.sh.length) { o.c = p.c || ''; o.k = p.s || ''; } });
    Object.values(ROOT.panes).forEach(id => { const o = ROOT.obs[id]; if (o && !o.c) { o.c = p.c || ''; o.k = p.s || ''; } });
    save(); return { seance:true };
  }
  throw new Error('QR non reconnu');
}

/* --- Échanges : prof → élèves (S) --- */
function buildSeance(){ const s = ROOT.seance || {}, r = ROOT.roster[s.c || ''];
  return Object.assign({ a:CFG.id, k:'S', c:s.c || '', s:s.s || '', pin:ROOT.pin, url:appURL() }, r && r.length ? { r } : {}); }
function viewReceive(){
  return `<div id="scan-area"></div>
    <div class="btn-row" style="justify-content:center;margin-top:12px"><label class="btn">📂 Importer un fichier<input type="file" id="file-sync" accept=".json,application/json" hidden></label></div>`;
}
function afterReceive(){
  startScan($('#scan-area'), ['S'], async p => { mergePacket(p); toast('✓ ' + (p.c || 'Séance reçue')); go('home'); return 'stop'; });
  bindFileImport();
}
function viewPSeance(){
  const s = ROOT.seance || {};
  return `<div class="card strong"><div class="form-row"><label class="lbl">🏫 Classe / groupe</label>
      <input id="cls-in" type="text" value="${esc(s.c || '')}" maxlength="30" style="flex:1;max-width:420px">${icoBtn('✓', 'Valider', 'data-action="setClasse"', 'primary')}</div></div>
    <div id="qr-seance" class="center">…</div>${appQRCard()}`;
}
async function afterPSeance(){
  const area = $('#qr-seance'); if (!area) return;
  showQRSeries(chunkQR(await encodePacket(buildSeance()), 'S', QR_CHUNK), area, '');
  const i = $('#cls-in'); if (i) i.onkeydown = e => { if (e.key === 'Enter') ACT.setClasse(); };
}
function viewPRecup(){
  const P = players();
  return `<div class="recup-grid"><div><div id="scan-area"></div>
      <div class="btn-row" style="justify-content:center;margin-top:12px"><label class="btn">📂 Importer un fichier<input type="file" id="file-sync" accept=".json,application/json" hidden></label></div></div>
    <div class="card" id="recup-list">${recupList()}</div></div>`;
}
/* Import d'une liste de classe : Excel (.xlsx, .xls, .ods) ou CSV.
   Colonnes reconnues : Nom + Prénom, ou Élève / Nom Prénom (export Pronote), et Classe si présente. */
function parseRoster(rows){
  const N = v => normName(String(v ?? '')).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  let hi = -1, h = [];
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const r = rows[i].map(N);
    if (r.some(x => /^(nom|prenom|eleve|eleves|nom prenom|nom et prenom|nom complet|identite|classe|sexe|genre)$/.test(x))) { hi = i; h = r; break; }
  }
  const ix = re => h.findIndex(x => re.test(x));
  const iFull = ix(/^(eleve|eleves|nom prenom|nom et prenom|nom complet|identite)$/), iNom = ix(/^nom( de famille)?$/), iPre = ix(/^prenom/), iCls = ix(/^(classe|groupe|division)/), iSex = ix(/^(sexe|genre|sex|f g|g f|m f|f m)$/);
  const sx = v => { v = N(v); return /^(f|fille|feminin|femme|female)$/.test(v) ? 'F' : /^(g|m|h|garcon|masculin|homme|male)$/.test(v) ? 'G' : ''; };
  const out = [];
  rows.slice(hi + 1).forEach(r => {
    const t = k => String(r[k] ?? '').trim();
    let name = '';
    if (iNom >= 0 && iPre >= 0) name = `${capName(t(iNom))} ${capName(t(iPre))}`.trim();   // même ordre que Pronote : Nom Prénom
    else if (iFull >= 0) name = capName(t(iFull));
    else if (iNom >= 0) name = capName(t(iNom));
    else { const cells = r.map(String).map(x => x.trim()).filter(x => x && !/^[\d\s\/.:-]+$/.test(x)); name = capName(cells.slice(0, 2).join(' ')); }
    if (!name || /^[\d\s]+$/.test(name)) return;
    out.push({ n:name, c:iCls >= 0 ? t(iCls) : '', s:iSex >= 0 ? sx(r[iSex]) : '' });
  });
  return out;
}
const recupList = () => { const L = Object.values(ROOT.obs).filter(o => o.sh.length).sort((a, b) => (b.u || 0) - (a.u || 0));
  return `<h3>📄 ${L.length} fiche${L.length > 1 ? 's' : ''}</h3>${L.map(o => `<div class="rl"><b>${esc(o.j)}</b> <small>${esc(o.c)} · ${fdate(o)}${o.sc ? ' · 🏆 ' + scoreTxt(o) : ''}${o.o ? ' · 👀 ' + esc(o.o) : ''}</small><span>🏸 ${o.sh.length}</span></div>`).join('')}`; };
function afterPRecup(){
  startScan($('#scan-area'), ['R'], async p => { const r = mergePacket(p); toast(`✓ ${r.n} 👤 (${r.nw} nouv.)`); const l = $('#recup-list'); if (l) l.innerHTML = recupList(); return 'continue'; });
  bindFileImport();
}
function bindFileImport(){
  const f = $('#file-sync'); if (!f) return;
  f.onchange = async e => { const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try { const o = JSON.parse(await file.text()); const r = mergePacket(o); toast(r.seance ? '✓ Séance reçue' : `✓ ${r.n} 👤`); render(); } catch(err){ toast('⚠️ ' + err.message, 3500); } };
}
const appURL = () => ROOT.appUrl || CFG.url || '';
function appQRCard(){
  const u = appURL();
  return `<div class="card"><h3>📲 QR d'accès à l'appli</h3><div class="app-qr">${u ? `<img src="${appQRImg()}" alt="">` : ''}
    <div><div class="app-url">${esc(u || '—')}</div><div class="btn-row">${icoBtn('✎', 'Adresse de l\'appli', 'data-action="setUrl"', 'small')}${u ? icoBtn('⛶', 'Agrandir', 'data-action="appQR"', 'small') : ''}</div></div></div></div>`;
}
const appQRImg = (size = 6) => { const qr = qrcode(0, 'M'); qr.addData(appURL()); qr.make(); return qr.createDataURL(size, 16); };
function rosterCard(){
  const cls = rosterClasses();
  return `<div class="card"><h3>👥 Listes de classe</h3>
    ${cls.length ? cls.map(c => `<div class="rl"><b>${esc(c)}</b><span>${ROOT.roster[c].length} élèves</span>${icoBtn('✎', 'Modifier la liste ' + esc(c) + ' (garçon / fille, retirer un élève)', `data-action="editRoster" data-c="${esc(c)}"`, 'small')}${icoBtn('🗑', 'Supprimer la liste ' + esc(c), `data-action="delRoster" data-c="${esc(c)}"`, 'small')}</div>`).join('') : '<p class="muted">Aucune liste : importe un fichier Excel (export Pronote ou colonnes Nom, Prénom, Classe).</p>'}
    <div class="btn-row">${importBtn()}</div><p class="muted small-note">La liste de la classe choisie dans « Envoyer la séance » part avec le QR vers les tablettes élèves.</p></div>`;
}
function viewPReglages(){
  return `<div class="card"><h3>🔒 Code enseignant</h3><div class="form-row"><b class="pin-show">${esc(ROOT.pin)}</b>${icoBtn('✎', 'Changer le code', 'data-action="setPin"', 'small')}</div></div>
    ${rosterCard()}
    ${appQRCard()}
    <div class="card"><h3>💾 Données</h3><div class="btn-row">
      ${icoBtn('📊', 'Exporter Excel', 'data-action="excel"')}${icoBtn('💾', 'Sauvegarder', 'data-action="backup"')}
      <label class="btn ico-btn" aria-label="Restaurer une sauvegarde" title="Restaurer une sauvegarde">📂<input type="file" id="file-restore" accept=".neps,.json,application/json" hidden onchange="ACT.restore(this)"></label>
      ${icoBtn('🗑', 'Tout effacer', 'data-action="wipe"', 'red')}</div></div>`;
}

/* --- Excel --- */
function exportExcel(){
  if (!window.XLSX) return toast('⚠️ Excel pas encore chargé');
  const P = players().filter(p => UI.res.cls == null || p.c === UI.res.cls);
  const rows = [], fiches = [];
  P.forEach(p => p.obs.map(id => ROOT.obs[id]).filter(Boolean).forEach(ob => {
    fiches.push({ Classe:p.c, Joueur:p.j, Date:fdate(ob), Observateur:ob.o || '', Frappes:ob.sh.length, 'Espace valorisé %':stats(ob.sh).esp, Adversaire:ob.adv || '',
      'Score joueur':ob.sc ? ob.sc[0] : '', 'Score adversaire':ob.sc ? ob.sc[1] : '', Résultat:ob.sc ? (ob.sc[0] > ob.sc[1] ? 'Gagné' : ob.sc[0] < ob.sc[1] ? 'Perdu' : 'Égalité') : '', Close:ob.fin ? 'Oui' : 'Non' });
    ob.sh.forEach((s, i) => { const [d, w] = zoneOf(s);
    rows.push({ Classe:p.c, Joueur:p.j, Date:fdate(ob), Observateur:ob.o || '', 'N°':i + 1, Trajectoire:typeOf(s.t).nom, Hauteur:typeOf(s.t).trajet, Appui:typeOf(s.t).appui, 'Fin de l\'échange':s.p ? 'Oui (point)' : 'Non',
      Résultat:FAULT_N[s.f], Profondeur:s.f ? '' : DEPTH[d], Largeur:s.f ? '' : WIDTH[w], 'x (m)':+(s.x / 100).toFixed(2), 'y (m)':+(s.y / 100).toFixed(2) }); }); }));
  const syn = P.map(p => { const s = statsOf(p.obs.map(id => ROOT.obs[id]).filter(Boolean)), ps = partStats(p), o = { Classe:p.c, Joueur:p.j, Sexe:p.s === 'F' ? 'Fille' : p.s === 'G' ? 'Garçon' : '', 'Fiches observées':p.obs.length,
      'Partenaire : fiches observées':ps.n, 'Partenaire : frappes saisies':ps.sh, Observateurs:[...p.obsv].join(', '), Frappes:s.n };
    TYPES.forEach(T => { o[T.nom + ' %'] = pct(s.t[T.id], s.n); });
    DEPTH.forEach((d, i) => { o[d + ' %'] = pct(s.dep[i], s.nin); }); WIDTH.forEach((d, i) => { o[d + ' %'] = pct(s.wid[i], s.nin); });
    const A = afl1(s);
    Object.assign(o, { 'Espace valorisé % (moyenne des matchs)':s.esp, 'Volants au centre %':s.centres, [`Zones comptées (${(CFG.zone || {}).volants || 2} volants proches)`]:s.zones, 'Points gagnants':s.win, 'Fautes directes dehors':s.out, 'Fautes directes filet':s.net,
      'Indice EJE (degré)':s.n ? A.eje : '', 'Indice trajectoires (degré)':A.traj.d, 'Indice efficacité (degré)':A.eff.d, 'Pistes de travail':besoins(s).map(b => b[1]).join(' · ') }); return o; });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(syn), 'Synthèse');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fiches), 'Fiches');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Frappes');
  XLSX.writeFile(wb, `badminton-ndp_${(UI.res.cls || 'classe').replace(/[^\w-]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

/* ---------------- Actions ---------------- */
const ACT = {
  go: d => go(d.view),
  setRole: d => { ROOT.role = d.r; save(); UI.unlocked = d.r === 'prof'; go('home'); },
  swRole: () => { if (isProf()) { UI.unlocked = false; ROOT.role = 'eleve'; save(); go('home'); } else pinPad(() => { ROOT.role = 'prof'; UI.unlocked = true; save(); go('home'); }); },
  fullscreen: async () => { try { if (!document.fullscreenElement) { await document.documentElement.requestFullscreen(); try { await screen.orientation.lock('landscape'); } catch(e){} } else await document.exitFullscreen(); } catch(e){ toast('⛶ ✖'); } },
  startPane: d => { const side = d.side, P = PANES[side], j = P.pj || ($('#j-' + side) || {}).value || '', o = P.po || ($('#o-' + side) || {}).value || '';
    if (!j.trim()) { if (paneClass(side)) return ACT.pick({ side, k:'j' }); toast('🏸 Choisis le joueur observé'); const i = $('#j-' + side); if (i) i.focus(); return; }
    P.pj = null;
    ROOT.panes[side] = newObs(j, o, paneClass(side)); save(); refreshPane(side); },
  finish: async d => { const o = paneObs(d.side); if (!o) return;
    if (o.sh.length) return finishModal(d.side);
    if (await confirmBox('💾 ' + esc(o.j), 'Aucune frappe saisie : arrêter cette observation ?', 'Arrêter', true)) ACT.newPlayer(d); },
  rename: d => renameModal(d.side),
  renameOk: d => { const o = paneObs(d.side); if (!o) return closeModal(); const j = (($('#rn-j') || {}).value || '').trim(), ob = (($('#rn-o') || {}).value || '').trim();
    if (!j) return toast('🏸 Le joueur observé doit avoir un nom'); o.j = capName(j); o.o = capName(ob); o.u = Date.now(); o.s = 0; save(); closeModal(); refreshPane(d.side); },
  reset: async d => { const o = paneObs(d.side); if (!o || !o.sh.length) return;
    if (!await confirmBox('⟲ Remise à zéro', `Effacer les ${o.sh.length} frappes de ${esc(o.j)} ? L'observation recommence à zéro.`, 'Effacer', true)) return;
    o.sh = []; o.u = Date.now(); o.s = 0; PANES[d.side].msg = ''; save(); refreshPane(d.side); },
  stopObs: async d => { const o = paneObs(d.side); if (!o) return closeModal(); closeModal();
    if (o.sh.length && !await confirmBox('✖ Annuler l\'observation', `${esc(o.j)} : les ${o.sh.length} frappes ne seront pas enregistrées.`, 'Annuler l\'observation', true)) return;
    delete ROOT.obs[o.id]; ROOT.panes[d.side] = null; PANES[d.side].sc = null; save(); refreshPane(d.side); bindForms(); },
  scStep: d => { const P = PANES[d.side]; P.sc = P.sc || [0, 0]; P.sc[+d.k] = Math.max(0, Math.min(99, P.sc[+d.k] + +d.v)); const b = $('#sc-' + d.k); if (b) b.textContent = P.sc[+d.k]; },
  finishOk: d => { const side = d.side, P = PANES[side], o = paneObs(side); if (!o) return closeModal();
    const adv = (($('#adv-in') || {}).value || '').trim();
    o.sc = P.sc || [0, 0]; o.adv = adv ? capName(adv) : ''; o.fin = Date.now(); o.u = Date.now(); o.s = 0;
    ROOT.panes[side] = null; P.sc = null; P.adv = null; save(); closeModal(); refreshPane(side); bindForms();
    const n = sendable().filter(x => !x.s).length;
    if (isProf()) return toast(`✓ Fiche close · ${o.j} ${scoreTxt(o)}`, 2500);
    modal(`<h2>✓ Fiche close</h2><p><b>${esc(o.j)}</b> · 🏆 ${scoreTxt(o)}${o.adv ? ' contre ' + esc(o.adv) : ''} · ${o.sh.length} frappes</p>
      <p class="muted">${n} fiche${n > 1 ? 's' : ''} à envoyer au prof.</p>
      <div class="btn-row spread"><button class="btn ghost" data-action="closeModal">Observer un autre joueur</button><button class="btn primary" data-action="sendNow">📤 Envoyer par QR</button></div>`); },
  sendNow: () => { closeModal(); go('send'); },
  newPlayer: async d => { const o = paneObs(d.side);
    if (o && !o.sh.length) delete ROOT.obs[o.id];
    ROOT.panes[d.side] = null; save(); refreshPane(d.side); bindForms(); },
  undo: d => { const P = PANES[d.side], o = paneObs(d.side); if (o && o.sh.length) { o.sh.pop(); o.u = Date.now(); o.s = 0; save(); }
    P.msg = ''; refreshPane(d.side); },
  mirror: d => { ROOT.mir[d.side] = !ROOT.mir[d.side]; save(); refreshPane(d.side); },
  resTab: d => { UI.res.tab = d.t; render(); },
  resCls: d => { UI.res.cls = d.set ? d.c : null; render(); },
  resKey: d => { UI.res.key = d.k; UI.res.o = null; if (d.tab) UI.res.tab = d.tab; render(); },
  resO: d => { UI.res.o = d.o || null; render(); },
  delFiche: async d => { const o = ROOT.obs[d.o]; if (!o) return;
    if (!await confirmBox('🗑 ' + esc(o.j), `Supprimer cette fiche (${o.sh.length} frappe(s)) ?`, 'Supprimer', true)) return;
    delete ROOT.obs[d.o]; UI.res.o = null; save(); render(); },
  pick: d => pickModal(d.side, d.k),
  pickCls: d => { PANES[d.side].cls = d.c; pickModal(d.side, d.k); },
  pickSet: d => { const P = PANES[d.side], ob = paneObs(d.side);
    if (ob) { if (d.k === 'o') ob.o = capName(d.v || ''); else if (d.v) ob.j = capName(d.v); ob.u = Date.now(); ob.s = 0; save(); closeModal(); refreshPane(d.side); return renameModal(d.side); }
    if (d.k === 'o') P.po = d.v || ''; else P.pj = d.v || null; closeModal(); refreshPane(d.side);
    if (d.k === 'j' && d.v && P.po == null) setTimeout(() => pickModal(d.side, 'o'), 120); },
  editRoster: d => rosterModal(d.c),
  rsSex: d => { const x = (ROOT.roster[d.c] || [])[+d.i]; if (!x) return; x.s = x.s === d.s ? '' : d.s; save(); rosterModal(d.c); },
  rsDel: async d => { const x = (ROOT.roster[d.c] || [])[+d.i]; if (!x) return;
    if (!await confirmBox('🗑 ' + esc(x.n), 'Retirer cet élève de la liste ? (ses observations sont gardées)', 'Retirer', true)) return rosterModal(d.c);
    ROOT.roster[d.c].splice(+d.i, 1); save(); rosterModal(d.c); },
  rsAdd: async d => { const n = await textBox('＋ Nom Prénom', ''); if (n) { const L = ROOT.roster[d.c] = ROOT.roster[d.c] || [];
      if (!L.some(x => normName(x.n) === normName(n))) L.push({ n:capName(n), s:'' }); L.sort((a, b) => a.n.localeCompare(b.n, 'fr')); save(); }
    rosterModal(d.c); },
  rsDone: () => { closeModal(); render(); },
  seuils: () => seuilModal(),
  seuilOk: () => { const n = +($('#si-n') || {}).value, a = +($('#si-a') || {}).value; if (n && a) { ROOT.seuils = { neutre:n, offensif:Math.max(a, n + 150) }; save(); } closeModal(); render(); },
  seuilReset: () => { delete ROOT.seuils; save(); closeModal(); render(); },
  duo: () => { ROOT.duo = !isDuo(); save(); render(); },
  importRoster: async inp => { const f = inp.files[0]; inp.value = ''; if (!f) return;
    if (!window.XLSX) return toast('⚠️ Excel pas encore chargé, réessaie');
    try {
      const wb = XLSX.read(await f.arrayBuffer());
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header:1, defval:'', raw:false });
      const list = parseRoster(rows); if (!list.length) return toast('⚠️ Aucun élève trouvé dans ce fichier', 3500);
      let def = '';
      if (list.some(x => !x.c)) { def = await textBox('🏫 Classe de cette liste', seanceTxt() || f.name.replace(/\.[^.]+$/, '')); if (def == null) return; def = def.trim(); }
      const by = {}; list.forEach(x => { const c = x.c || def; (by[c] = by[c] || []).push(x); });
      Object.entries(by).forEach(([c, L]) => { const cur = ROOT.roster[c] || [];
        L.forEach(x => { const e = cur.find(y => normName(y.n) === normName(x.n)); if (e) { if (x.s) e.s = x.s; } else cur.push({ n:x.n, s:x.s }); });
        ROOT.roster[c] = cur.sort((a, b) => a.n.localeCompare(b.n, 'fr')); });
      const first = Object.keys(by)[0]; ['g', 'd'].forEach(k => { PANES[k].cls = first; });
      save(); closeModal(); render(); toast(`✓ ${list.length} élèves · ${Object.keys(by).join(', ')}`, 3000);
      if (ROOT.roster[first].some(x => !x.s)) rosterModal(first);
    } catch(e){ toast('⚠️ ' + e.message, 3500); } },
  delRoster: async d => { if (!await confirmBox('🗑 ' + esc(d.c), 'Supprimer cette liste de classe ? (les observations sont gardées)', 'Supprimer', true)) return;
    delete ROOT.roster[d.c]; save(); render(); },
  resF: d => { UI.res.f = d.f; render(); },
  print: () => window.print(),
  excel: () => exportExcel(),
  fileMine: () => downloadJSON(buildMine(), `badminton-ndp_saisies_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`),
  appQR: () => { if (!appURL()) return; modal(`<img class="qr-big" src="${appQRImg(10)}" alt=""><p class="center app-url">${esc(appURL())}</p><div class="btn-row" style="justify-content:center"><button class="btn" data-action="closeModal">OK</button></div>`); },
  closeModal: () => closeModal(),
  setClasse: () => { const v = ($('#cls-in') || {}).value || '', s = ROOT.seance || {};
    if (v.trim() !== (s.c || '')) ROOT.seance = { c:v.trim(), s:rnd(4), at:Date.now() }; save(); render(); },
  setUrl: async () => { const u = await textBox('📲 https://…', appURL()); if (u == null) return; ROOT.appUrl = u.trim(); save(); render(); },
  setPin: async () => { const p = await textBox('🔒 0000', ROOT.pin); if (p == null) return; if (!/^\d{4}$/.test(p)) return toast('4 chiffres'); ROOT.pin = p; save(); render(); },
  backup: async () => { const b = await encodeBackup({ obs:ROOT.obs, seance:ROOT.seance, appUrl:ROOT.appUrl, pin:ROOT.pin, roster:ROOT.roster });
    await downloadJSON(b, `badminton-ndp_sauvegarde_${new Date().toISOString().slice(0, 10)}.neps`); ROOT.lastBackup = Date.now(); save(); render(); },
  restore: async inp => { const f = inp.files[0]; inp.value = ''; if (!f) return;
    try { const o = JSON.parse(await f.text()); const d = o.neps === 'sauvegarde' ? await decodeBackup(o) : o;
      if (d.k === 'R') { mergePacket(d); } else { Object.assign(ROOT.obs, d.obs || {}); if (d.seance) ROOT.seance = d.seance; if (d.appUrl) ROOT.appUrl = d.appUrl; if (d.roster) normRoster(Object.assign(ROOT.roster, d.roster)); }
      save(); toast('✓ Restauré'); render(); } catch(e){ toast('⚠️ ' + e.message, 3500); } },
  wipe: async () => { if (!await confirmBox('🗑', isProf() ? 'Effacer toutes les observations de cette tablette ?' : 'Effacer les observations de cette tablette ? (pense à les envoyer avant)', 'Effacer', true)) return;
    ROOT.obs = {}; ROOT.panes = { g:null, d:null }; save(); render(); },
  delPlayer: async d => { const P = players().find(p => p.key === d.k); if (!P) return;
    if (!await confirmBox('🗑 ' + esc(P.j), `${P.sh.length} frappe(s) supprimée(s).`, 'Supprimer', true)) return;
    P.obs.forEach(id => delete ROOT.obs[id]); UI.res.key = null; save(); render(); },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]'); if (!el || el.disabled) return;
  const f = ACT[el.dataset.action]; if (f) f(el.dataset, el);
});

/* ---------------- Démarrage ---------------- */
window.addEventListener('DOMContentLoaded', () => {
  const r = document.documentElement.style; r.setProperty('--navy', CFG.color); r.setProperty('--orange', CFG.accent);
  document.title = CFG.name;
  $('#signature').innerHTML = `<span>by</span> <b>${esc(CFG.author)}</b>`;
  $('#app-version').textContent = 'v' + APP_VERSION;
  loadRoot(); render();
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
});
