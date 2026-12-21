/* Badminton · pont entre l'appli et ses modules (ajouté par outils/synchro-modules.js dans nuage/, badsitu/ et elobad/).
   Groupes : importés une seule fois dans l'appli ; le groupe actif est utilisé partout (séance du nuage,
   noms proposés dans BadSitu, classe affichée dans Elobad) ; les imports de liste des modules sont retirés.
   Un seul code enseignant : celui de l'appli Badminton.
   · le code de chaque module est aligné sur celui de l'appli ;
   · quand l'appli est déverrouillée en mode prof, le nuage de points et l'administration d'Elobad
     s'ouvrent directement en mode prof, sans redemander de code. */
(function(){
  /* après le démarrage du module (ses propres écouteurs DOMContentLoaded passent avant) */
  var run = function(){
  var HUB = 'neps_app_badminton-cycle-r4m8';
  var hub = {}; try { hub = JSON.parse(localStorage.getItem(HUB) || '{}') || {}; } catch(e){}
  var pin = String(hub.pin || '0000');
  var prof = hub.role === 'prof' && sessionStorage.getItem(HUB + '_prof') === '1'; window.__bqdProf = prof;
  var dir = location.pathname.replace(/\/[^\/]*$/, '').split('/').pop();
  try {
    var groupe = hub.groupe || '';
    var css = function(t){ var st = document.createElement('style'); st.textContent = t; document.head.appendChild(st); };
    var bandeau = function(txt, where){ var d = document.createElement('div');
      d.style.cssText = 'margin:8px auto;max-width:900px;padding:8px 14px;border-radius:14px;background:#E8EBFA;color:#000091;font:700 14px system-ui,sans-serif;text-align:center';
      d.textContent = txt; if (where) where.prepend(d); };
    var MSG = 'Les groupes s\'importent une seule fois dans l\'appli : onglet 🏠 Accueil → mode prof → 👥 Groupes.';
    if (dir === 'nuage' && typeof ROOT !== 'undefined') {
      /* un seul import de groupe, dans l'appli : le bouton d'import du nuage est retiré */
      css('.imp-btn{display:none!important}');
      if (typeof ACT !== 'undefined') ACT.importRoster = function(inp){ inp.value = ''; toast(MSG, 4000); };
      /* mode prof dans l'appli : la séance vient de l'appli (pas de « Envoyer la séance ») ;
         « Récupérer » devient « Recevoir les QR Nuages » (demande de Quentin) */
      css('.menu-btn[data-view="pSeance"]{display:none!important}.home-l .menu-grid.wide5{grid-template-columns:repeat(4,1fr)}');
      var REC = 'Recevoir les QR Nuages';
      if (typeof NAV_PROF !== 'undefined' && !NAV_PROF.__bqd) {
        for (var i = NAV_PROF.length - 1; i >= 0; i--) { if (NAV_PROF[i][0] === 'pSeance') NAV_PROF.splice(i, 1); else if (NAV_PROF[i][0] === 'pRecup') NAV_PROF[i][2] = REC; }
        NAV_PROF.__bqd = true; }
      if (typeof viewProfHome === 'function' && !viewProfHome.__bqd) {
        var vph = viewProfHome;
        viewProfHome = function(){ return vph.apply(this, arguments).replace('<span class="ico">📥</span>Récupérer</button>', '<span class="ico">📥</span>' + REC + '</button>'); };
        viewProfHome.__bqd = true; }
      if (typeof setTop === 'function' && !setTop.__bqd) {
        var st0 = setTop;
        setTop = function(t){ var a = [].slice.call(arguments); if (t === '📥 Récupérer les saisies') a[0] = '📥 ' + REC; return st0.apply(this, a); };
        setTop.__bqd = true; }
      /* le groupe actif de l'appli est celui de la séance */
      if (groupe && (!ROOT.seance || ROOT.seance.c !== groupe)) { ROOT.seance = Object.assign({}, ROOT.seance || {}, { c:groupe, at:Date.now() }); save(); render(); }
      var chg = ROOT.pin !== pin; ROOT.pin = pin;
      if (prof && !(ROOT.role === 'prof' && UI.unlocked)) { ROOT.role = 'prof'; UI.unlocked = true; chg = true; }
      if (chg) { save(); render(); }
      /* « Me faire observer » depuis la fiche de l'élève : son nom est déjà rempli, l'observateur choisit le sien */
      var J = null; try { J = JSON.parse(sessionStorage.getItem('bqd_joueur') || 'null'); } catch(e){}
      if (J && J.n && Date.now() - (J.t || 0) < 120000) {
        sessionStorage.removeItem('bqd_joueur');
        if (!ROOT.role) { ROOT.role = hub.role === 'prof' ? 'prof' : 'eleve'; save(); }
        var po = paneObs('g');
        /* observation ouverte sans aucune frappe : on la retire, le nouvel élève prend la place */
        if (po && !(po.sh || []).length) { delete ROOT.obs[po.id]; ROOT.panes.g = null; save(); po = null; }
        if (po && normName(po.j) === normName(J.n)) go('obs');   // c'est déjà lui qui est observé
        else if (po) { go('obs'); toast('💾 Enregistre ou arrête d\'abord l\'observation en cours', 4000); }
        else {
          var cls = paneClass('g'), nom = J.n;
          if (cls) (ROOT.roster[cls] || []).forEach(function(x){ if (normName(x.n || x) === normName(J.n)) nom = x.n || x; });
          PANES.g.pj = nom; PANES.g.po = null; go('obs');
          if (cls) setTimeout(function(){ pickModal('g', 'o'); }, 350);
          else setTimeout(function(){ var i = document.getElementById('j-g'), o = document.getElementById('o-g'); if (i) i.value = nom; if (o) o.focus(); }, 100);
        }
      }
    }
    if (dir === 'badsitu') {
      /* pas à pas de BadSitu : l'enseignant n'est pas bloqué ; l'élève n'a pas les consignes et explications à remplir */
      document.body.classList.add(prof ? 'mode-prof' : 'mode-eleve'); document.body.classList.remove(prof ? 'mode-eleve' : 'mode-prof');
      try { if (typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event('resize')); } catch(e){}
      /* « Nom et prénom » : les élèves du groupe actif sont proposés */
      var nu = {}; try { nu = JSON.parse(localStorage.getItem('neps_app_badminton-ndp-q7k2') || '{}') || {}; } catch(e){}
      var R = nu.roster || {}, L = (groupe && R[groupe]) || [].concat.apply([], Object.keys(R).map(function(k){ return R[k]; }));
      var inp = document.getElementById('studentName');
      if (inp && L.length) { var dl = document.createElement('datalist'); dl.id = 'bad-eleves';
        L.map(function(x){ return x.n || x; }).sort().forEach(function(n){ var o = document.createElement('option'); o.value = n; dl.appendChild(o); });
        document.body.appendChild(dl); inp.setAttribute('list', 'bad-eleves'); inp.setAttribute('autocomplete', 'off'); }
      /* dans l'appli : un gros bouton : l'élève enregistre sa situation dans sa fiche (rien n'y entre sans ce bouton) */
      if (window.parent !== window && typeof parent.finSituation === 'function') {
        var fin = document.createElement('button'); fin.type = 'button'; fin.id = 'bad-fin'; fin.textContent = prof ? '↩ Retour à la fiche' : '💾 Enregistrer dans ma fiche';
        fin.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:99999;padding:12px 20px;border:0;border-radius:999px;background:#1F8D6B;color:#fff;font:800 17px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer';
        fin.onclick = function(){ try { if (typeof saveState === 'function') saveState(); } catch(e){} parent.finSituation(); };
        document.body.appendChild(fin);
        if (!prof && typeof parent.annulerSituation === 'function') {
          var an = document.createElement('button'); an.type = 'button'; an.id = 'bad-annuler'; an.textContent = '✕ Annuler';
          an.style.cssText = 'position:fixed;right:14px;bottom:72px;z-index:99999;padding:10px 18px;border:2px solid #CE0500;border-radius:999px;background:#fff;color:#CE0500;font:800 15px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.2);cursor:pointer';
          an.onclick = function(){ if (confirm('Abandonner cette situation ? Rien ne sera enregistré dans ta fiche.')) parent.annulerSituation(); };
          document.body.appendChild(an); }
        /* BadSitu enregistre déjà à chaque changement ; on enregistre aussi avant de quitter l'onglet */
        document.addEventListener('visibilitychange', function(){ try { if (typeof saveState === 'function') saveState(); } catch(e){} });
      }
    }
    if (dir === 'elobad' && typeof DB !== 'undefined') {
      /* un seul import de groupe, dans l'appli : création de classe, import et suppression retirés d'Elobad */
      css('#btnImportJsonHome,#btnOpenNewClass,.class-card.add,#btnDeleteClass,#btnImportJsonBtn,#btnAddStudentManual,#btnSaveClassMeta{display:none!important}');
      if (typeof openNewClassModal === 'function') openNewClassModal = function(){ toast(MSG, 'err'); };
      if (typeof importJson === 'function') importJson = function(){ toast(MSG, 'err'); };
      bandeau('👥 ' + MSG.replace('Les groupes', 'Les groupes (et les résultats Elobad d\'un autre appareil)'), document.getElementById('view-home'));
      /* le groupe actif de l'appli est la classe affichée */
      if (groupe) { var k = Object.keys(DB.classes || {}).filter(function(id){ return String(DB.classes[id].name).trim().toLowerCase() === groupe.trim().toLowerCase(); })[0];
        if (k && DB.activeClassId !== k) { DB.activeClassId = k; saveDB(); if (typeof goView === 'function') goView(STATE.view || 'home'); } }
      if (DB.adminPassword !== pin) { DB.adminPassword = pin; saveDB(); }
      if (typeof renderAdmin === 'function' && !renderAdmin.__bqd) {
        var r = renderAdmin;
        renderAdmin = function(){ if (window.__bqdProf) STATE.adminUnlocked = true; return r.apply(this, arguments); }; renderAdmin.__bqd = true;
        if (prof && STATE.view === 'admin') renderAdmin();
      }
    }
  } catch(e){ console.warn('Badminton : pont avec le module impossible', e); }
  };
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', run); else run();
  /* l'appli demande un rafraîchissement (groupe, code, élève à observer…) : relecture des données sur place, sans recharger la page */
  var hubProf = function(){ var h = {}; try { h = JSON.parse(localStorage.getItem('neps_app_badminton-cycle-r4m8') || '{}') || {}; } catch(e){} return h.role === 'prof' && sessionStorage.getItem('neps_app_badminton-cycle-r4m8_prof') === '1'; };
  var dir0 = location.pathname.replace(/\/[^\/]*$/, '').split('/').pop();
  if (dir0 === 'nuage') window.__bqdRafraichir = function(){ try { closeModal(); loadRoot(); if (!hubProf()) UI.unlocked = false; render(); run(); return true; } catch(e){ return false; } };
  if (dir0 === 'elobad') window.__bqdRafraichir = function(){ try { DB = loadDB(); if (!hubProf()) STATE.adminUnlocked = false; run(); goView(STATE.view || 'home'); return true; } catch(e){ return false; } };
})();
