#!/usr/bin/env node
/* Badminton · recopie les 3 modules depuis leurs dépôts GitHub et prépare le hors-ligne.
   Lancé par GitHub (deploiement/modules.yml, bouton « Run workflow ») ou à la main : node outils/synchro-modules.js
   1. badsitu/, elobad/ ← dernière version de chaque dépôt (branche main) ;
      nuage/ n'a plus de dépôt à lui (Badminton, arrêté le 22/12/2026 à la demande de Quentin) : on le modifie ici même
   2. bouton ⌂ de retour vers le carnet (retour.js) ajouté dans chaque module
   3. un seul service worker pour tout le site (sw-commun.js) : une visite en ligne suffit,
      ensuite les 3 modules et le carnet marchent sans connexion. */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto'), os = require('os');
const ROOT = path.resolve(__dirname, '..');
const MODULES = [
  { dir:'nuage',   repo:null, sw:'sw.js' },              // source ici même (documentation : docs/nuage-de-points.md)
  { dir:'badsitu', repo:'quentindelisle/badsitu',   sw:'service-worker.js' },
  { dir:'elobad',  repo:'quentindelisle/elobad',    sw:'sw.js' },
];
const SKIP = new Set(['.git', '.github', 'deploiement', 'publier.cmd', 'README.md', 'LISEZMOI.txt', '.gitlab-ci.yml', '.gitattributes', '.nojekyll', 'test']);
const SW_MODULE = `/* Badminton : le service worker commun du site (../sw-commun.js) gère aussi ce module. */\nself.__BADROOT = '../';\nimportScripts('../sw-commun.js');\n`;
const copyDir = (a, b) => { fs.mkdirSync(b, { recursive:true });
  for (const f of fs.readdirSync(a)) { if (SKIP.has(f)) continue; const s = path.join(a, f), d = path.join(b, f);
    fs.statSync(s).isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d); } };

const onlyPrepare = process.argv.includes('--sans-telechargement');
/* versions des modules recopiés (affichées dans ⚙️ Réglages) */
const VFILE = path.join(ROOT, 'modules-versions.js');
const VERS = (() => { try { return JSON.parse(fs.readFileSync(VFILE, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, '')); } catch(e){ return {}; } })();
for (const M of MODULES) {
  const dest = path.join(ROOT, M.dir);
  if (!M.repo) {                                       // module gardé dans ce dépôt : on lit seulement sa version
    const act = (fs.readFileSync(path.join(dest, 'activite.js'), 'utf8').match(/version:\s*'([^']+)'/) || [])[1] || null;
    VERS[M.dir] = { version:act, commit:'BadmintonQD', date:(VERS[M.dir] || {}).version === act ? VERS[M.dir].date : new Date().toISOString().slice(0, 10) };
  } else if (!onlyPrepare) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mod-'));
    cp.execFileSync('git', ['clone', '-q', '--depth', '1', `https://github.com/${M.repo}.git`, tmp], { stdio:'inherit' });
    const git = a => cp.execFileSync('git', ['-C', tmp].concat(a)).toString().trim();
    const act = fs.existsSync(path.join(tmp, 'activite.js')) ? (fs.readFileSync(path.join(tmp, 'activite.js'), 'utf8').match(/version:\s*'([^']+)'/) || [])[1] : null;
    VERS[M.dir] = { version:act || null, commit:git(['rev-parse', '--short', 'HEAD']), date:git(['log', '-1', '--format=%cs']) };
    fs.rmSync(dest, { recursive:true, force:true }); copyDir(tmp, dest); fs.rmSync(tmp, { recursive:true, force:true });
    console.log(`✓ ${M.dir} ← ${M.repo}`);
  }
  const idx = path.join(dest, 'index.html'); let h = fs.readFileSync(idx, 'utf8');
  if (!h.includes('../retour.js')) h = h.replace(/<\/body>/i, '<script src="../retour.js"></script>\n</body>');
  /* pont : un seul code enseignant (nuage, Elobad) ; chargé après le code du module */
  if (!h.includes('../pont.js')) h = h.replace(/<\/body>/i, '<script src="../pont.js"></script>\n</body>');
  fs.writeFileSync(idx, h);
  fs.writeFileSync(path.join(dest, M.sw), SW_MODULE);
}

fs.writeFileSync(VFILE, 'window.MODULES_VERSIONS = ' + JSON.stringify(VERS, null, 2) + ';\n');

/* liste des fichiers à garder hors ligne + version du cache = empreinte du contenu */
const EXCL = /^(\.|outils\/|deploiement\/|docs\/|publier\.cmd$|README\.md$|sw-commun\.js$)/;
const files = [], hash = crypto.createHash('sha1');
(function walk(d){ for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) { const r = d ? d + '/' + f : f, abs = path.join(ROOT, r);
  if (EXCL.test(r) || f.startsWith('.')) continue; if (fs.statSync(abs).isDirectory()) walk(r); else { files.push(r); hash.update(r).update(fs.readFileSync(abs)); } } })('');
const tpl = fs.readFileSync(path.join(ROOT, 'outils', 'sw-commun.modele.js'), 'utf8');
fs.writeFileSync(path.join(ROOT, 'sw-commun.js'), tpl.replace('__VERSION__', hash.digest('hex').slice(0, 10)).replace('__FICHIERS__', files.map(f => JSON.stringify(f)).join(',\n  ')));
console.log(`✓ sw-commun.js : ${files.length} fichiers gardés hors ligne`);
