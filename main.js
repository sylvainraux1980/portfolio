// Comportements de la landing page.
(function () {
  var start = document.getElementById('start');
  var reveal = document.getElementById('reveal');
  var scan = document.querySelector('.scan');
  var hero = document.getElementById('hero');
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var R = Math.random;

  // Au rechargement, on repart toujours du haut de la page
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  // Le téléphone se souvient des cases cochées quand on recharge : on repart toujours de zéro
  function remiseAZero() {
    if (start) start.checked = false;
    if (reveal) reveal.checked = false;
    if (hero) hero.classList.remove('actif', 'rejoue');
    document.documentElement.classList.remove('histoire-lancee');
  }
  remiseAZero();
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });

  // ---------- Premier écran : le texte naît mot à mot (flou qui se précise), comme l'ouverture ----------
  (function () {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var i = 0;
    var decouper = function (parent) {
      Array.prototype.slice.call(parent.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var morceaux = n.textContent.split(/([ \t\n]+)/), frag = document.createDocumentFragment();
          morceaux.forEach(function (m) {
            if (!m) return;
            if (/^[ \t\n]+$/.test(m)) { frag.appendChild(document.createTextNode(' ')); return; }
            var s = document.createElement('span');
            s.className = 'hm'; s.textContent = m; s.style.setProperty('--i', i++);
            frag.appendChild(s);
          });
          parent.replaceChild(frag, n);
        } else if (n.nodeType === 1) decouper(n);
      });
    };
    var debut = 4.2;
    Array.prototype.forEach.call(document.querySelectorAll('#hero p.hero-t'), function (el) {
      i = 0; decouper(el);
      el.classList.add('mots');
      el.style.setProperty('--d', debut + 's');
      debut += i * 0.16 + 0.6;
    });
  })();

  // ---------- Ouverture : « Écoutez. » seul, puis « Cette lumière a des choses à vous dire. » ----------
  // Chaque texte naît mot à mot, reste un instant ; le premier s'efface avant le second,
  // puis tout s'efface en douceur et l'orbe apparaît (événement « intro:fin »).
  // Toucher l'écran pendant l'ouverture la raccourcit (le son, lui, se lance au toucher de l'écran devant l'orbe).
  var intro = document.querySelector('.intro');
  var textesIntro = intro ? Array.prototype.slice.call(intro.querySelectorAll('.intro-texte')) : [];
  if (intro && textesIntro.length) {
    var nbMots = textesIntro.map(function (texte) {
      var i = 0, morceaux = [];
      Array.prototype.forEach.call(texte.childNodes, function (n) {
        var accent = n.nodeType === 1 && n.classList.contains('accent');
        n.textContent.split(/\s+/).filter(Boolean).forEach(function (mot) {
          var s = document.createElement('span');
          s.className = 'mot' + (accent ? ' accent' : '');
          s.textContent = mot;
          s.style.setProperty('--i', i++);
          morceaux.push(s);
        });
      });
      texte.textContent = '';
      morceaux.forEach(function (s, k) { if (k) texte.appendChild(document.createTextNode(' ')); texte.appendChild(s); });
      return morceaux.length;
    });

    document.documentElement.classList.add('en-intro');
    var finie = false, minuteurs = [];
    var terminer = function () {
      if (finie) return;
      finie = true;
      minuteurs.forEach(clearTimeout);
      intro.classList.add('finie');
      setTimeout(function () { document.dispatchEvent(new Event('intro:fin')); }, calme ? 0 : 1400);
      setTimeout(function () { intro.classList.add('partie'); document.documentElement.classList.remove('en-intro'); }, calme ? 0 : 1900);
    };
    // l'un après l'autre : apparition mot à mot, pause, effacement (sauf le dernier, qui part avec tout l'écran)
    var t = 0.4;
    textesIntro.forEach(function (texte, k) {
      var dernier = k === textesIntro.length - 1;
      if (calme) { if (dernier) texte.classList.add('joue'); else texte.classList.add('efface'); return; }
      minuteurs.push(setTimeout(function () { texte.classList.add('joue'); }, t * 1000));
      t += 0.23 * (nbMots[k] - 1) + (dernier ? 1.8 + 2.2 : 1.6);
      // la phrase suivante arrive pendant que « Écoutez. » s'efface
      if (!dernier) { minuteurs.push(setTimeout(function () { texte.classList.add('efface'); }, t * 1000)); t += 0.5; }
    });
    minuteurs.push(setTimeout(terminer, (calme ? 3 : t) * 1000));
    document.addEventListener('pointerdown', function raccourcir() {
      document.removeEventListener('pointerdown', raccourcir);
      if (!finie) terminer();
    });
  } else {
    setTimeout(function () { document.dispatchEvent(new Event('intro:fin')); }, 0);
  }

  function vibre(ms) { if (navigator.vibrate) navigator.vibrate(ms || 30); }

  // ---------- Le départ ----------
  if (start && hero) {
    start.addEventListener('change', function () {
      if (!start.checked) return;
      vibre();
      document.documentElement.classList.add('histoire-lancee');   // le message de sortie s'efface en fondu
      hero.classList.add('actif');
    });
  }

  // ---------- Mots en bleu : direction au hasard, jamais deux fois la même de suite ----------
  var directions = ['de-gauche', 'de-droite', 'du-bas', 'du-haut', 'du-fond'];
  var precedente = null;
  document.querySelectorAll('.pop').forEach(function (el) {
    var choix = directions.filter(function (d) { return d !== precedente; });
    precedente = choix[Math.floor(R() * choix.length)];
    el.classList.add(precedente);
  });

  // ---------- Bruitages des scènes ----------
  // Scène 01 : une vibration douce. Scène 02 : un numéro composé très vite. Scène 05 (« la scène se rejoue ») :
  // les trois coups du théâtre. Un souffle feutré ailleurs.
  // Chaque élément ne refait du bruit qu'après 15 s, même si on repasse devant.
  var scenes = Array.prototype.slice.call(document.querySelectorAll('section.scene:not(#hero)'));
  function bruitage(pop) {
    if (!window.Sons) return;
    var maintenant = Date.now();
    if (pop._son && maintenant - pop._son < 15000) return;
    pop._son = maintenant;
    var i = scenes.indexOf(pop.closest('section'));
    if (i === 0) {
      Sons.jouer('vibration', { volume: 0.45, delai: 0.25 });
      setTimeout(function () { vibre(90); }, 250);
    } else if (i === 8) {
      Sons.troisCoups({ delai: 0.3, volume: 0.6 });
    } else {
      Sons.souffle(0.25);
    }
  }

  // ---------- Apparitions au défilement ----------
  // .vu quand l'élément est bien à l'écran ; retiré quand il en sort complètement, pour rejouer l'effet au retour.
  var cibles = document.querySelectorAll('.rv, .rv2, .rv3, .gl, section:not(#hero) .pop');
  if (calme || !('IntersectionObserver' in window)) {
    cibles.forEach(function (el) { el.classList.add('vu'); });
  } else {
    var entree = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting || e.target.classList.contains('vu')) return;
        e.target.classList.add('vu');
        if (e.target.classList.contains('pop')) bruitage(e.target);
        if (e.target.classList.contains('gl') && window.Sons) {          // le glitch grésille (au plus une fois par 15 s)
          var m = Date.now();
          if (!e.target._son || m - e.target._son > 15000) { e.target._son = m; Sons.gresille({ volume: 0.12 }); }
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });
    var sortie = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (!e.isIntersecting) e.target.classList.remove('vu'); });
    }, { threshold: 0 });
    cibles.forEach(function (el) { entree.observe(el); sortie.observe(el); });
  }

  // ---------- « un bon artisan près de chez moi » tapé au clavier ----------
  // La requête s'écrit lettre par lettre avec un bruit de touche. Quand on reprend le défilement, touche Entrée.
  // Elle s'efface quand on quitte la scène, pour se retaper au retour.
  var requete = document.querySelector('.recherche');
  var saisie = requete && requete.querySelector('.saisie');
  if (saisie && !calme && 'IntersectionObserver' in window) {
    var phrase = saisie.textContent, minuteur = null, etat = 'vide', scrollFin = 0;
    var effacer = function () {
      clearTimeout(minuteur);
      saisie.textContent = '';
      requete.classList.remove('envoyee');
      etat = 'vide';
    };
    var taper = function (i) {
      if (i > phrase.length) { etat = 'tapee'; scrollFin = window.scrollY; return; }
      saisie.textContent = phrase.slice(0, i);
      var lettre = phrase.charAt(i - 1);
      if (i > 0 && window.Sons) {
        Sons.jouer('touche-' + (1 + Math.floor(R() * 4)), {
          volume: 0.22 + R() * 0.12,
          vitesse: lettre === ' ' ? 0.82 : 0.94 + R() * 0.14        // la barre d'espace, plus sourde
        });
      }
      var pause = 65 + R() * 95;
      if (lettre === ' ') pause += 60;
      if (phrase.slice(0, i) === 'un bon artisan') pause += 380;   // petite hésitation, comme quand on cherche ses mots
      minuteur = setTimeout(function () { taper(i + 1); }, pause);
    };
    effacer();
    new IntersectionObserver(function (entries) {
      var e = entries[0];
      if (e.isIntersecting && etat === 'vide' && start && start.checked) {
        etat = 'en cours';
        minuteur = setTimeout(function () { taper(0); }, 1300);       // après l'arrivée du paragraphe
      }
    }, { rootMargin: '0px 0px -15% 0px', threshold: 0.5 }).observe(requete);
    new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) effacer();
    }, { threshold: 0 }).observe(requete);
    window.addEventListener('scroll', function () {
      if (etat === 'tapee' && window.scrollY - scrollFin > 40) {
        etat = 'envoyee';
        requete.classList.add('envoyee');
        if (window.Sons) Sons.jouer('entree', { volume: 0.55 });
      }
    }, { passive: true });
  }

  // ---------- Le temps de lire : chaque scène retient un peu le visiteur ----------
  // Quand une scène atteint le milieu de l'écran, la page se cale dessus et on ne peut plus descendre
  // pendant 60 % de son temps de lecture (200 mots par minute + 2,5 s d'apparition). On peut toujours remonter.
  // Le trait du compteur (01 —— 06) se remplit pendant ce temps ; si on insiste pour descendre, il pulse.
  // Une scène déjà lue ne retient plus.
  var aLire = Array.prototype.slice.call(document.querySelectorAll('section.scene:not(#hero)'));
  if (aLire.length && 'IntersectionObserver' in window) {
    var verrou = null;          // { scene, limite }
    var limiteDe = function (sc) {
      var r = sc.getBoundingClientRect();
      return Math.max(0, r.top + window.scrollY + (r.height - window.innerHeight) / 2);   // la scène centrée à l'écran
    };
    var insiste = function () {
      if (!verrou) return;
      var c = verrou.scene.classList;
      c.remove('insiste'); void verrou.scene.offsetWidth; c.add('insiste');
    };
    var lacher = function () {
      if (!verrou) return;
      verrou.scene.classList.remove('lecture'); verrou.scene.classList.add('lue'); verrou = null;
      document.dispatchEvent(new Event('lecture:fin'));      // la lumière file vers le bas : on la suit (esprit.js)
    };
    var retenir = function (sc) {
      var texte = (sc.querySelector('.sc-h') || {}).textContent + ' ' + (sc.querySelector('.sc-p') || {}).textContent;
      var mots = texte.split(/\s+/).filter(Boolean).length;
      var duree = Math.round((mots / 3.3 + 2.5) * 0.3 * 10) / 10;
      if (sc.querySelector('.recherche')) duree = Math.max(duree, 9);
      if (sc.querySelector('.ecg')) duree = Math.max(duree, 8);          // la scène du cœur : le temps d'entendre plusieurs battements   // la scène de la requête attend que tout soit tapé
      verrou = { scene: sc, limite: limiteDe(sc) };
      sc.style.setProperty('--lecture', duree + 's');
      sc.classList.add('lecture');
      if (window.scrollY < verrou.limite - 4) window.scrollTo({ top: verrou.limite, behavior: calme ? 'auto' : 'smooth' });   // la scène se cale
      setTimeout(lacher, duree * 1000);
    };
    var obsLecture = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && !verrou && !e.target.classList.contains('lue') && start && start.checked) retenir(e.target);
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    aLire.forEach(function (sc) { obsLecture.observe(sc); });

    // Empêcher de descendre pendant la lecture (molette, doigt, clavier) ; remonter reste libre
    window.addEventListener('wheel', function (e) {
      if (verrou && e.deltaY > 0 && window.scrollY >= verrou.limite - 4) { e.preventDefault(); insiste(); }
    }, { passive: false });
    var doigtY = null;
    window.addEventListener('touchstart', function (e) { doigtY = e.touches[0].clientY; }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (!verrou || doigtY === null) return;
      var y = e.touches[0].clientY;
      if (y < doigtY && window.scrollY >= verrou.limite - 4) { e.preventDefault(); insiste(); }   // le doigt monte : la page voudrait descendre
      doigtY = y;
    }, { passive: false });
    window.addEventListener('keydown', function (e) {
      if (verrou && ['ArrowDown', 'PageDown', 'End', ' ', 'Spacebar'].indexOf(e.key) >= 0 && window.scrollY >= verrou.limite - 4) { e.preventDefault(); insiste(); }
    });
    // Filet de sécurité (élan d'un défilement déjà lancé, barre de défilement) : on ramène à la limite
    window.addEventListener('scroll', function () {
      if (verrou && window.scrollY > verrou.limite + 2) window.scrollTo(0, verrou.limite);
    }, { passive: true });
    window.addEventListener('resize', function () { if (verrou) verrou.limite = limiteDe(verrou.scene); });
  }

  // ---------- L'accroche « Mardi, 19 h » : rejoue quand on remonte, et tic-tac discret ----------
  if (hero && start && 'IntersectionObserver' in window) {
    var heroVisible = true;
    var majTicTac = function () { if (window.Sons) Sons.boucle('tic-tac', start.checked && heroVisible, 0.16); };
    new IntersectionObserver(function (entries) {
      var ratio = entries[0].intersectionRatio;
      heroVisible = ratio > 0.35;
      if (start.checked) {
        if (ratio === 0 && !entries[0].isIntersecting) hero.classList.remove('actif'), hero.classList.add('rejoue');
        else if (ratio > 0.15) hero.classList.add('actif');
      }
      majTicTac();
    }, { threshold: [0, 0.15, 0.35, 0.6] }).observe(hero);
    start.addEventListener('change', function () { setTimeout(majTicTac, 1200); });
  }

  // ---------- La créature posée : la toucher révèle les tarifs ----------
  // Une branche après l'autre ; quand son point se pose, un petit « wiiizz » (choisi par Sylvain), à une hauteur différente pour chaque piste.
  // Sur téléphone (offres l'une sous l'autre) : à chaque « wiiizz », l'offre apparaît et la page descend jusqu'à elle.
  if (reveal && scan) {
    var hauteurs = [0.94, 1.06, 1.18, 1.32];   // crescendo : chaque offre un peu plus aiguë
    reveal.addEventListener('change', function () {
      vibre();
      if (!reveal.checked) return;
      var cartes = Array.prototype.slice.call(document.querySelectorAll('#tarifs .card'));
      var uneColonne = cartes.length > 1 && Math.abs(cartes[1].getBoundingClientRect().left - cartes[0].getBoundingClientRect().left) < 2;
      var pas = uneColonne ? 1.1 : 0.8, debut = uneColonne ? 0.5 : 0.1;
      if (uneColonne) cartes.forEach(function (c, i) { c.style.setProperty('--d', (debut + i * pas) + 's'); });
      // Une fois toutes posées, les offres réagissent tout de suite au survol
      setTimeout(function () { cartes.forEach(function (c) { c.classList.add('pose'); }); }, uneColonne ? 5300 : 4800);
      [0, 1, 2, 3].forEach(function (i) {
        setTimeout(function () {
          if (window.Sons) Sons.jouer('wiz', { volume: 0.3, echo: true, vitesse: hauteurs[i], pan: uneColonne ? 0 : -0.6 + i * 0.4 });   // de gauche à droite, comme les pistes
          if (uneColonne && cartes[i]) {
            var r = cartes[i].getBoundingClientRect();
            // l'offre au milieu de l'écran si elle tient, sinon calée en haut pour en voir le plus possible
            var marge = r.height > window.innerHeight - 40 ? 16 : Math.max(40, (window.innerHeight - r.height) / 2);
            window.scrollTo({ top: r.top + window.scrollY - marge, behavior: calme ? 'auto' : 'smooth' });
          }
        }, calme ? 0 : (debut + i * pas) * 1000);
      });
      // Sur ordinateur : on descend vers les branches, qui mènent aux quatre offres
      if (!uneColonne) {
        var y = scan.getBoundingClientRect().top + window.scrollY - 40;
        window.scrollTo({ top: y, behavior: calme ? 'auto' : 'smooth' });
        // puis, pendant que les branches atteignent les offres, on descend pour les montrer en entier
        setTimeout(function () {
          var g = document.querySelector('#tarifs .grille');
          if (!g) return;
          var bas = g.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 32;
          if (bas > window.scrollY) window.scrollTo({ top: bas, behavior: calme ? 'auto' : 'smooth' });
        }, calme ? 0 : 2300);
      }
    });
  }

  // ---------- « Et vous ? » ----------
  // À l'arrivée, la phrase apparaît, puis « Et vous ? » ; la créature vient se poser dessous.
  // La toucher fait descendre vers les deux façons de me joindre (téléphone, e-mail).
  var scene = document.querySelector('.ev-scene');
  var ev = scene && scene.querySelector('.ev-perche');
  var joindre = document.getElementById('joindre');
  if (scene && ev && joindre) {
    new IntersectionObserver(function (entries) {
      var e = entries[0];
      if (e.intersectionRatio > 0.55 && !scene.classList.contains('vue')) {
        scene.classList.add('vue');
      } else if (!e.isIntersecting && !document.documentElement.classList.contains('contact-ouvert')) {
        scene.classList.remove('vue');     // rejoue au retour
      }
    }, { threshold: [0, 0.55] }).observe(scene);
    var ouvrir = function () {
      if (!joindre.hidden) return;
      document.documentElement.classList.add('contact-ouvert');
      joindre.hidden = false;
      // tout en bas : « Parlons-en » en haut, la signature juste au-dessus du pied de page
      var bas = function (comportement) { window.scrollTo({ top: document.documentElement.scrollHeight - window.innerHeight, behavior: comportement }); };
      bas('auto');
      setTimeout(function () { bas('auto'); }, 600);
    };
    document.addEventListener('orbe:ouvre', ouvrir);       // envoyé par holo.js en plein flash de l'explosion
    ev.addEventListener('click', function () {
      ev.setAttribute('aria-expanded', 'true');
      document.dispatchEvent(new Event('holo:start'));     // la lumière fonce vers l'écran et explose
      vibre();
      if (window.Sons) Sons.jouer('scan', { volume: 0.3, echo: true });   // un son de transfert, un peu alien
    });
  }

  // ---------- Bouton du son : visible seulement tout en haut de la page ----------
  var racine = document.documentElement;
  racine.classList.add('en-haut');
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      racine.classList.toggle('en-haut', entries[0].intersectionRatio > 0.2);
    }, { threshold: [0, 0.2, 0.5] }).observe(hero);
  }

  // ---------- Flèche pour remonter ----------
  var fleche = document.querySelector('.remonter');
  // La flèche relance tout depuis le début : fondu au noir, puis la page repart de zéro en haut, orbe compris
  if (fleche) {
    fleche.addEventListener('click', function (e) {
      e.preventDefault();
      document.documentElement.classList.add('redemarre');
      setTimeout(function () { window.scrollTo(0, 0); location.reload(); }, calme ? 0 : 700);
    });
  }
  if (fleche) {
    var majFleche = function () { fleche.classList.toggle('visible', document.documentElement.classList.contains('contact-ouvert') && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 60); };
    window.addEventListener('scroll', majFleche, { passive: true });
    document.addEventListener('orbe:ouvre', function () { setTimeout(majFleche, 900); });
    majFleche();
  }
})();
