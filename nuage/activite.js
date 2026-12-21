/* =====================================================================
   Badminton NDP · réglages de l'appli (identité, couleurs, seuils)
   Appli autonome construite avec les éléments du kit N'EPS 1.7 :
   thème académique (styles.css), bascule élève ⇄ prof, QR automatiques
   (Base45 + compression, série de QR qui défile), PWA hors ligne.
   ===================================================================== */
window.APP_CONFIG = {
  id: 'badminton-ndp-q7k2',          // NE JAMAIS CHANGER après diffusion : sépare les données et filtre les QR
  name: 'Badminton NDP',
  short: 'Bad NDP',
  sub: 'Nuage de points · espace de jeu réellement utilisé',
  author: 'Quentin Delisle',
  color: '#000091',                  // bleu France (académie de Nantes, comme BadSitu)
  accent: '#1F8D6B',                 // vert d'eau foncé (académie de Nantes)
  version: '2.13.0',                  // à augmenter à chaque mise en ligne (sw.js : CACHE)
  url: '',                           // adresse en ligne si connue ; sinon l'enseignant la saisit une fois

  /* Saisie : on touche le terrain là où le volant arrive ; la DURÉE de l'appui donne la trajectoire
     (barre de hauteur qui monte pendant l'appui). Appui avec 2 doigts = la frappe donne le point.
     Seuils par défaut en ms, réglables dans l'appli (⏱ pendant l'observation). */
  seuils: { neutre: 580, offensif: 1320 },   // chaque zone de la barre dure 50 % de plus qu'en 2.4

  /* Trajectoires (les identifiants restent ceux de la v1 : D = Défensif, N = Neutre, A = Offensif).
     c = couleur sur le terrain (bleu, blanc, rouge) ; ui = couleur lisible pour les textes et les barres */
  types: [
    { id:'D', nom:'Défensif', trajet:'qui monte',   appui:'bref',  fl:'↗', c:'#2A6FDB', ui:'#2A6FDB' },
    { id:'N', nom:'Neutre',   trajet:'à plat',      appui:'moyen', fl:'→', c:'#FFFFFF', ui:'#6B7280' },
    { id:'A', nom:'Offensif', trajet:'qui descend', appui:'long',  fl:'↘', c:'#D0161B', ui:'#D0161B' },
  ],

  /* Repères AFL1 du référentiel CA4 (LMC) pour l'espace de jeu exploité (EJE).
     espace = surface du nuage (enveloppe des volants dans le terrain) / demi-terrain de simple.
     Degré 1 : 75 % de volants centrés · 2 : 50 % de l'espace · 3 : 75 % · 4 : presque 100 %. */
  eje: { centres: 75, d2: 40, d3: 62, d4: 85 },
  /* Efficacité (fautes directes / frappes) : au-dessus de « beaucoup » → degré 2 ; sous « peu » → degré 4 */
  fautes: { beaucoup: 25, peu: 10 },
  zone: { volants: 2, rayon: 100 },  // espace valorisé (choix Quentin 21/12) : une zone compte quand 2 volants (point gagnant = 2) tombent à moins de « rayon » cm d'un même volant
  minFrappes: 15,                    // en dessous, le bilan signale que l'échantillon est trop petit
};
