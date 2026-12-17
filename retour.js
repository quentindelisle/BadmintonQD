/* Badminton · bouton de retour vers l'accueil de l'appli, ajouté dans chaque module
   (nuage/, badsitu/, elobad/) par outils/synchro-modules. Ne touche à rien d'autre. */
(function(){
  if (window.top !== window) return;
  var b = document.createElement('a');
  b.href = '../index.html'; b.id = 'bad-retour'; b.title = 'Retour à l\'appli Badminton (mon carnet)';
  b.setAttribute('aria-label', b.title); b.textContent = '⌂';
  b.style.cssText = 'position:fixed;left:10px;bottom:calc(30px + env(safe-area-inset-bottom,0px));z-index:99999;width:52px;height:52px;border-radius:50%;' +
    'background:#000091;color:#fff;font:700 28px/52px system-ui,sans-serif;text-align:center;text-decoration:none;box-shadow:0 3px 10px rgba(0,0,0,.35);border:3px solid #fff';
  var add = function(){ document.body.appendChild(b); };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
