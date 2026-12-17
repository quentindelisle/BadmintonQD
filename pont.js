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
  var prof = hub.role === 'prof' && sessionStorage.getItem(HUB + '_prof') === '1';
  var dir = location.pathname.replace(/\/[^\/]*$/, '').split('/').pop();
  try {
    var groupe = hub.groupe || '';
    var css = function(t){ var st = document.createElement('style'); st.textContent = t; document.head.appendChild(st); };
    var bandeau = function(txt, where){ var d = document.createElement('div');
      d.style.cssText = 'margin:8px auto;max-width:900px;padding:8px 14px;border-radius:14px;background:#E8EBFA;color:#000091;font:700 14px system-ui,sans-serif;text-align:center';
      d.textContent = txt; if (where) where.prepend(d); };
    var MSG = 'Les groupes s\'importent une seule fois dans l\'appli : onglet 📒 Carnet → mode prof → 👥 Groupes.';
    if (dir === 'nuage' && typeof ROOT !== 'undefined') {
      /* un seul import de groupe, dans l'appli : le bouton d'import du nuage est retiré */
      css('.imp-btn{display:none!important}');
      if (typeof ACT !== 'undefined') ACT.importRoster = function(inp){ inp.value = ''; toast(MSG, 4000); };
      /* le groupe actif de l'appli est celui de la séance */
      if (groupe && (!ROOT.seance || ROOT.seance.c !== groupe)) { ROOT.seance = Object.assign({}, ROOT.seance || {}, { c:groupe, at:Date.now() }); save(); render(); }
      var chg = ROOT.pin !== pin; ROOT.pin = pin;
      if (prof && !(ROOT.role === 'prof' && UI.unlocked)) { ROOT.role = 'prof'; UI.unlocked = true; chg = true; }
      if (chg) { save(); render(); }
    }
    if (dir === 'badsitu') {
      /* « Nom et prénom » : les élèves du groupe actif sont proposés */
      var nu = {}; try { nu = JSON.parse(localStorage.getItem('neps_app_badminton-ndp-q7k2') || '{}') || {}; } catch(e){}
      var R = nu.roster || {}, L = (groupe && R[groupe]) || [].concat.apply([], Object.keys(R).map(function(k){ return R[k]; }));
      var inp = document.getElementById('studentName');
      if (inp && L.length) { var dl = document.createElement('datalist'); dl.id = 'bad-eleves';
        L.map(function(x){ return x.n || x; }).sort().forEach(function(n){ var o = document.createElement('option'); o.value = n; dl.appendChild(o); });
        document.body.appendChild(dl); inp.setAttribute('list', 'bad-eleves'); inp.setAttribute('autocomplete', 'off'); }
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
      if (typeof renderAdmin === 'function') {
        var r = renderAdmin;
        renderAdmin = function(){ if (prof) STATE.adminUnlocked = true; return r.apply(this, arguments); };
        if (prof && STATE.view === 'admin') renderAdmin();
      }
    }
  } catch(e){ console.warn('Badminton : pont avec le module impossible', e); }
  };
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', run); else run();
})();
