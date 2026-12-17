/* Badminton · pont entre l'appli et ses modules (ajouté par outils/synchro-modules.js dans nuage/ et elobad/).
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
    if (dir === 'nuage' && typeof ROOT !== 'undefined') {
      var chg = ROOT.pin !== pin; ROOT.pin = pin;
      if (prof && !(ROOT.role === 'prof' && UI.unlocked)) { ROOT.role = 'prof'; UI.unlocked = true; chg = true; }
      if (chg) { save(); render(); }
      /* l'import de liste du nuage passe par l'appli : un fichier = un groupe nommé, aussi envoyé à Elobad */
      if (window.parent !== window && typeof parent.importClasse === 'function' && typeof ACT !== 'undefined')
        ACT.importRoster = function(inp){ var f = inp.files[0]; inp.value = ''; if (!f) return;
          parent.importClasse(f).then(function(){ location.reload(); }); };
    }
    if (dir === 'elobad' && typeof DB !== 'undefined') {
      if (DB.adminPassword !== pin) { DB.adminPassword = pin; saveDB(); }
      /* « Importer JSON » d'Elobad remplaçait tout : dans l'appli, les résultats sont AJOUTÉS à la classe affichée */
      if (window.parent !== window && typeof parent.importEloResultats === 'function' && typeof importJson === 'function')
        importJson = function(file){ var c = typeof activeClass === 'function' && activeClass();
          if (!c) { toast('Choisis d’abord une classe', 'err'); return; }
          parent.importEloResultats(file, c.name).then(function(ok){ if (ok) location.reload(); }); };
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
