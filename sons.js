// Bruitages de la page (Web Audio).
// Rien ne joue avant le clic sur l'orbe : ce geste autorise le son dans tous les navigateurs.
// Fichiers : Freesound, licence CC0 (liste dans le README). Le son d'éclosion et les souffles
// sont fabriqués ici même (synthèse douce), pour rester dans une ambiance feutrée.
window.Sons = (function () {
  var FICHIERS = ['tic-tac', 'vibration', 'wiz', 'touche-1', 'touche-2', 'touche-3', 'touche-4', 'entree', 'musique', 'gouttes', 'pluie', 'baton-pluie', 'pluie-fond', 'scan', 'parlons-en'];
  var ctx = null, maitre = null, echo = null, bruit = null;
  var tampons = {}, boucles = {}, voulues = {};
  var muet = false;
  try { muet = localStorage.getItem('site300-muet') === '1'; } catch (e) {}

  function charger(nom) {
    return fetch('sons/' + nom + '.mp3')
      .then(function (r) { if (!r.ok) throw new Error('absent'); return r.arrayBuffer(); })   // fichier pas encore fourni : on passe
      .then(function (b) { return new Promise(function (ok, ko) { ctx.decodeAudioData(b, ok, ko); }); })
      .then(function (buf) { tampons[nom] = buf; appliquerBoucle(nom); })
      .catch(function () {});
  }

  // Préparation dès le chargement : le moteur de son est créé (en pause, les navigateurs l'exigent) et les fichiers
  // sont chargés d'avance, pour que la musique parte à l'instant même du toucher.
  function preparer() {
    if (ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    maitre = ctx.createGain();
    maitre.gain.value = muet ? 0 : 1;
    maitre.connect(ctx.destination);

    // Petit écho feutré, partagé par les sons de synthèse
    var retard = ctx.createDelay(1);
    retard.delayTime.value = 0.27;
    var retour = ctx.createGain(); retour.gain.value = 0.32;
    var adoucir = ctx.createBiquadFilter(); adoucir.type = 'lowpass'; adoucir.frequency.value = 1800;
    echo = ctx.createGain(); echo.gain.value = 0.35;
    echo.connect(retard); retard.connect(adoucir); adoucir.connect(retour); retour.connect(retard);
    adoucir.connect(maitre);

    // Bruit blanc de 2 s, source des souffles
    bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var d = bruit.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    FICHIERS.forEach(charger);
  }

  // iPhone : le bouton silencieux coupe le Web Audio. On passe la page en mode « lecture » (comme une vidéo),
  // qui ignore ce bouton. iOS 17+ : API officielle audioSession. Avant : technique éprouvée de unmute-ios-audio
  // (un son HTML silencieux en boucle, lancé pendant le geste, bascule toute la page en mode lecture).
  var iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var silence = null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  function wavSilencieux() {
    var n = 4000, b = new ArrayBuffer(44 + n), v = new DataView(b), i;
    function txt(o, s) { for (var k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); }
    txt(0, 'RIFF'); v.setUint32(4, 36 + n, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true);
    v.setUint16(32, 1, true); v.setUint16(34, 8, true); txt(36, 'data'); v.setUint32(40, n, true);
    for (i = 0; i < n; i++) v.setUint8(44 + i, 128);   // 8 bits : 128 = silence
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  }
  function modeLecture() {
    if (!iOS || navigator.audioSession || silence) return;
    try {
      silence = document.createElement('audio');
      silence.setAttribute('x-webkit-airplay', 'deny');
      silence.setAttribute('playsinline', '');
      silence.preload = 'auto';
      silence.loop = true;
      silence.src = wavSilencieux();
      var p = silence.play();
      if (p && p.catch) p.catch(function () { silence = null; });
    } catch (e) { silence = null; }
  }

  // À appeler dans le gestionnaire du clic (geste du visiteur) : le son est autorisé, la musique part aussitôt, sans fondu
  function deverrouiller() {
    preparer();
    if (!ctx) return;
    modeLecture();
    if (ctx.state !== 'running') ctx.resume();
    // Débloquage classique de Safari : un son vide joué pendant le geste
    try { var v = ctx.createBufferSource(); v.buffer = ctx.createBuffer(1, 1, 22050); v.connect(ctx.destination); v.start(0); } catch (e) {}
    if (!voulues.musique) { voulues.musique = { actif: true, volume: 0.2, fondu: 0.03, debutBoucle: 6 }; appliquerBoucle('musique'); }
  }
  preparer();

  // o : volume (0 à 1), vitesse, delai (s), filtre {type, freq}
  function jouer(nom, o) {
    o = o || {};
    if (!ctx || !tampons[nom]) return;
    var s = ctx.createBufferSource();
    s.buffer = tampons[nom];
    s.playbackRate.value = o.vitesse || 1;
    var g = ctx.createGain();
    g.gain.value = o.volume == null ? 1 : o.volume;
    var sortie = s;
    if (o.filtre) {
      var f = ctx.createBiquadFilter();
      f.type = o.filtre.type; f.frequency.value = o.filtre.freq;
      s.connect(f); sortie = f;
    }
    sortie.connect(g);
    var fin = g;
    if (o.pan && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); fin = p; }
    fin.connect(maitre);
    if (o.echo) fin.connect(echo);
    s.start(ctx.currentTime + (o.delai || 0));
  }

  // Éclosion : un accord feutré qui s'ouvre doucement (do, mi, sol, do), avec un léger écho
  function eclosion() {
    if (!ctx) return;
    var t = ctx.currentTime + 0.05;
    var filtre = ctx.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.setValueAtTime(600, t);
    filtre.frequency.linearRampToValueAtTime(2600, t + 1.2);
    filtre.connect(maitre); filtre.connect(echo);
    [261.63, 329.63, 392.0, 523.25, 783.99].forEach(function (f, i) {
      var o = ctx.createOscillator();
      o.type = i < 4 ? 'sine' : 'triangle';
      o.frequency.value = f;
      var g = ctx.createGain();
      var debut = t + i * 0.09, pic = i < 4 ? 0.07 : 0.025;
      g.gain.setValueAtTime(0, debut);
      g.gain.linearRampToValueAtTime(pic, debut + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, debut + 3.4);
      o.connect(g); g.connect(filtre);
      o.start(debut); o.stop(debut + 3.5);
    });
  }

  // Souffles : cinq façons de passer, tirées au hasard, jamais deux fois la même de suite.
  // Chaque profil : durée, fréquences du souffle (début, sommet, fin), aigus coupés, volume, nombre de bouffées.
  var PROFILS = [
    { nom: 'brise',    duree: [1.1, 1.5], freq: [280, 650, 320],  lp: 1400, vol: 0.22, bouffees: 1 }, // le souffle actuel
    { nom: 'velours',  duree: [1.3, 1.8], freq: [160, 420, 200],  lp: 900,  vol: 0.30, bouffees: 1 }, // plus grave et cotonneux
    { nom: 'voile',    duree: [1.6, 2.2], freq: [500, 1100, 600], lp: 2200, vol: 0.12, bouffees: 1 }, // léger, aérien, très doux
    { nom: 'soupir',   duree: [0.7, 0.9], freq: [250, 520, 280],  lp: 1200, vol: 0.20, bouffees: 2 }, // deux petites bouffées
    { nom: 'vague',    duree: [2.0, 2.6], freq: [220, 560, 240],  lp: 1100, vol: 0.18, bouffees: 1 }  // longue houle qui enfle lentement
  ];
  var dernierProfil = null, sensSouffle = 1;
  function souffle(delai) {
    if (!ctx || !bruit) return;
    var choix = PROFILS.filter(function (p) { return p !== dernierProfil; });
    var pr = dernierProfil = choix[Math.floor(Math.random() * choix.length)];
    var t0 = ctx.currentTime + (delai || 0);
    var variation = 0.85 + Math.random() * 0.3;                       // chaque passage un peu différent
    var sens = Math.random() < 0.5 ? 1 : -1;
    for (var b = 0; b < pr.bouffees; b++) {
      var t = t0 + b * pr.duree[0] * 0.75;
      var duree = pr.duree[0] + Math.random() * (pr.duree[1] - pr.duree[0]);
      var s = ctx.createBufferSource(); s.buffer = bruit;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.6;
      bp.frequency.setValueAtTime(pr.freq[0] * variation, t);
      bp.frequency.linearRampToValueAtTime(pr.freq[1] * variation, t + duree * 0.45);
      bp.frequency.linearRampToValueAtTime(pr.freq[2] * variation, t + duree);
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = pr.lp;
      var g = ctx.createGain();
      var vol = pr.vol * (b ? 0.7 : 1);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + duree * (pr.nom === 'vague' ? 0.55 : 0.4));
      g.gain.linearRampToValueAtTime(0, t + duree);
      s.connect(bp); bp.connect(lp); lp.connect(g);
      var fin = g;
      if (ctx.createStereoPanner) {
        var p = ctx.createStereoPanner();
        var large = 0.2 + Math.random() * 0.3;
        p.pan.setValueAtTime(-large * sens, t);
        p.pan.linearRampToValueAtTime(large * sens, t + duree);
        g.connect(p); fin = p;
      }
      fin.connect(maitre);
      if (pr.nom === 'voile') fin.connect(echo);                       // un soupçon d'écho sur le plus léger
      s.start(t, Math.random() * 0.5); s.stop(t + duree + 0.05);
    }
  }

  // Murmure : quelques syllabes chuchotées, incompréhensibles, comme une petite voix de lumière.
  // Du souffle passé dans deux « formants » (les résonances de la voix) qui changent à chaque syllabe.
  function murmure(o) {
    o = o || {};
    if (!ctx || !bruit) return;
    var t = ctx.currentTime + (o.delai || 0);
    var sortie = ctx.createGain();
    sortie.gain.value = 0.7 * (o.volume == null ? 1 : o.volume);   // très discret
    var voile = ctx.createBiquadFilter(); voile.type = 'lowpass'; voile.frequency.value = 1700;
    voile.connect(sortie);
    var fin = sortie;
    if (ctx.createStereoPanner && o.pan) {
      var p = ctx.createStereoPanner(); p.pan.value = o.pan;
      sortie.connect(p); fin = p;
    }
    fin.connect(maitre); fin.connect(echo);
    var syllabes = 3 + Math.floor(Math.random() * 4);
    for (var k = 0; k < syllabes; k++) {
      var duree = 0.2 + Math.random() * 0.16;
      var force = (0.6 + Math.random() * 0.4) * (1 - 0.45 * k / syllabes);
      var s = ctx.createBufferSource(); s.buffer = bruit;
      var env = ctx.createGain();
      // attaque et fin très arrondies, sans à-coup (sinon on croit entendre des ailes)
      env.gain.setValueAtTime(0, t);
      env.gain.setTargetAtTime(force, t, duree * 0.3);
      env.gain.setTargetAtTime(0, t + duree * 0.55, duree * 0.2);
      [[350, 750, 6], [1000, 2200, 8]].forEach(function (f) {
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = f[2];
        var a = f[0] + Math.random() * (f[1] - f[0]), b = f[0] + Math.random() * (f[1] - f[0]);
        bp.frequency.setValueAtTime(a, t);
        bp.frequency.linearRampToValueAtTime(b, t + duree);
        s.connect(bp); bp.connect(env);
      });
      if (Math.random() < 0.3) {                       // un « s » léger de temps en temps
        var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
        var gs = ctx.createGain(); gs.gain.value = 0.01;
        s.connect(hp); hp.connect(gs); gs.connect(env);
      }
      env.connect(voile);
      s.start(t, Math.random() * 1.5); s.stop(t + duree + 0.4);
      t += duree * 0.7 + Math.random() * 0.06;   // syllabes qui se chevauchent : un flux continu
    }
  }

  // Disparition du portrait : un souffle qui se gonfle à l'envers (l'aigu descend vers le grave), puis deux notes graves qui s'éteignent
  function mystere() {
    if (!ctx || !bruit) return;
    var t = ctx.currentTime + 0.05;
    var s = ctx.createBufferSource(); s.buffer = bruit;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(2800, t); bp.frequency.exponentialRampToValueAtTime(220, t + 1.1);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.17, t + 0.99); g.gain.linearRampToValueAtTime(0, t + 1.1);
    s.connect(bp); bp.connect(g); g.connect(maitre); g.connect(echo);
    s.start(t, Math.random()); s.stop(t + 1.2);
    [[174.6, 0.1, 0.5], [349.2, 0.04, 0.7]].forEach(function (n) {
      var d = t + 1.05, o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = n[0];
      var e = ctx.createGain();
      e.gain.setValueAtTime(0, d); e.gain.linearRampToValueAtTime(n[1], d + 0.01); e.gain.setTargetAtTime(0, d + 0.02, n[2]);
      o.connect(e); e.connect(maitre); e.connect(echo);
      o.start(d); o.stop(d + n[2] * 8 + 0.1);
    });
  }

  // Numérotation : dix chiffres tapés très vite, avec les tonalités du clavier téléphonique (deux notes par touche).
  // Plus discret que la vibration.
  var DTMF = { '0': [941, 1336], '1': [697, 1209], '2': [697, 1336], '3': [697, 1477], '4': [770, 1209],
               '5': [770, 1336], '6': [770, 1477], '7': [852, 1209], '8': [852, 1336], '9': [852, 1477] };
  function numerotation(o) {
    o = o || {};
    if (!ctx) return;
    var t = ctx.currentTime + (o.delai || 0);
    var sortie = ctx.createGain();
    sortie.gain.value = o.volume == null ? 1 : o.volume;
    var combine = ctx.createBiquadFilter(); combine.type = 'lowpass'; combine.frequency.value = 3200;  // un peu « combiné »
    combine.connect(sortie); sortie.connect(maitre);
    var numero = '06' + Array.from({ length: 8 }, function () { return Math.floor(Math.random() * 10); }).join('');
    numero.split('').forEach(function (c, k) {
      var duree = 0.075 + Math.random() * 0.03;
      var env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(0.055, t + 0.006);
      env.gain.setValueAtTime(0.055, t + duree - 0.01);
      env.gain.linearRampToValueAtTime(0, t + duree);
      env.connect(combine);
      DTMF[c].forEach(function (f) {
        var osc = ctx.createOscillator(); osc.frequency.value = f;
        osc.connect(env); osc.start(t); osc.stop(t + duree + 0.02);
      });
      t += duree + 0.05 + Math.random() * 0.05 + (k === 1 || k === 5 ? 0.12 : 0);   // petit temps après « 06 » et au milieu
    });
  }

  // Toc de bambou : un tube de bois creux frappé, qui résonne un court instant
  function bambou(t, hauteur, force, pan) {
    var sortie = ctx.createGain(); sortie.gain.value = force;
    var fin = sortie;
    if (ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = pan; sortie.connect(p); fin = p; }
    fin.connect(maitre); fin.connect(echo);
    [[1, 0.5, 0.22], [2.76, 0.18, 0.08]].forEach(function (h) {          // fondamentale et partiel du tube
      var o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(hauteur * h[0] * 1.04, t);
      o.frequency.exponentialRampToValueAtTime(hauteur * h[0], t + 0.03);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(h[1], t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + h[2]);
      o.connect(g); g.connect(sortie); o.start(t); o.stop(t + h[2] + 0.02);
    });
    var s = ctx.createBufferSource(); s.buffer = bruit;                    // le claquement du bois
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = hauteur * 3; bp.Q.value = 3;
    var gn = ctx.createGain();
    gn.gain.setValueAtTime(0.25, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    s.connect(bp); bp.connect(gn); gn.connect(sortie); s.start(t, Math.random()); s.stop(t + 0.05);
  }

  // Vent lointain : un souffle long et grave qui enfle, passe d'un côté à l'autre, puis retombe
  function vent() {
    if (!ctx || !bruit) return;
    var t = ctx.currentTime, duree = 6 + Math.random() * 4, sens = Math.random() < 0.5 ? 1 : -1;
    var s = ctx.createBufferSource(); s.buffer = bruit; s.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(240, t);
    bp.frequency.linearRampToValueAtTime(520 + Math.random() * 200, t + duree * 0.5);
    bp.frequency.linearRampToValueAtTime(260, t + duree);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1000;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.11, t + duree * 0.45);
    g.gain.linearRampToValueAtTime(0, t + duree);
    s.connect(bp); bp.connect(lp); lp.connect(g);
    var fin = g;
    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner();
      p.pan.setValueAtTime(-0.6 * sens, t); p.pan.linearRampToValueAtTime(0.6 * sens, t + duree);
      g.connect(p); fin = p;
    }
    fin.connect(maitre); fin.connect(echo);
    s.start(t, Math.random()); s.stop(t + duree + 0.1);
  }

  // Ambiance : un paysage d'Asie un peu sauvage, très discret et clairsemé, sous la musique.
  // Des gouttes dans une flaque, un toc de bambou, une brise, parfois un bâton de pluie ou une courte averse.
  var ambianceLancee = false, derniereLongue = 0;
  function ambiance() {
    if (!ctx || ambianceLancee) return;
    ambianceLancee = true;
    var pan = function () { return Math.random() * 1.4 - 0.7; };
    // Un fond continu, à peine perceptible, pour qu'il n'y ait jamais de vrai silence :
    // une pluie fine en boucle et un vent qui ondule lentement
    voulues['pluie-fond'] = { actif: true, volume: 0.03, fondu: 6 };
    appliquerBoucle('pluie-fond');
    var sv = ctx.createBufferSource(); sv.buffer = bruit; sv.loop = true;
    var bpv = ctx.createBiquadFilter(); bpv.type = 'bandpass'; bpv.Q.value = 0.6; bpv.frequency.value = 380;
    var lfoF = ctx.createOscillator(); lfoF.frequency.value = 0.045;
    var lfoFg = ctx.createGain(); lfoFg.gain.value = 160; lfoF.connect(lfoFg); lfoFg.connect(bpv.frequency);
    var lpv = ctx.createBiquadFilter(); lpv.type = 'lowpass'; lpv.frequency.value = 900;
    var gv = ctx.createGain(); gv.gain.setValueAtTime(0, ctx.currentTime); gv.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 8);
    var lfoV = ctx.createOscillator(); lfoV.frequency.value = 0.07;
    var lfoVg = ctx.createGain(); lfoVg.gain.value = 0.02; lfoV.connect(lfoVg); lfoVg.connect(gv.gain);
    sv.connect(bpv); bpv.connect(lpv); lpv.connect(gv); gv.connect(maitre);
    sv.start(); lfoF.start(); lfoV.start();
    var evenement = function () {
      var t = ctx.currentTime, r = Math.random(), longueOk = t - derniereLongue > 45;
      if (r < 0.3) {                                    // des gouttes qui tombent dans une flaque, au loin (vrai enregistrement)
        jouer('gouttes', { volume: 0.13, vitesse: 0.92 + Math.random() * 0.14, pan: pan(), echo: true });
      } else if (r < 0.5) {                            // un ou deux tocs de bambou
        var h = 380 + Math.random() * 260, p = pan();
        bambou(t + 0.05, h, 0.05, p);
        if (Math.random() < 0.5) bambou(t + 0.2 + Math.random() * 0.15, h * (Math.random() < 0.5 ? 0.84 : 1.12), 0.035, p);
      } else if (r < 0.82) {                            // un vent lointain
        vent();
      } else if (longueOk && r < 0.91) {                // le bâton de pluie
        derniereLongue = t;
        jouer('baton-pluie', { volume: 0.06, pan: pan() });
      } else if (longueOk) {                            // une courte averse sur la flaque
        derniereLongue = t;
        jouer('pluie', { volume: 0.018, echo: true });   // juste suggérée
      }
      setTimeout(evenement, 4000 + Math.random() * 6000);
    };
    setTimeout(evenement, 3000);
  }

  // Battement de cœur : « poum-poum » feutré, deux chocs graves rapprochés (assez aigus pour passer sur un téléphone)
  function coeur(o) {
    o = o || {};
    if (!ctx) return;
    var t = ctx.currentTime + (o.delai || 0);
    var sortie = ctx.createGain(); sortie.gain.value = o.volume == null ? 1 : o.volume;
    var sourd = ctx.createBiquadFilter(); sourd.type = 'lowpass'; sourd.frequency.value = 900;
    sourd.connect(sortie); sortie.connect(maitre);
    [[0, 0.5, 95], [0.16, 0.34, 80]].forEach(function (b) {
      var d = t + b[0];
      var osc = ctx.createOscillator(); osc.type = 'sine';
      osc.frequency.setValueAtTime(b[2], d);
      osc.frequency.exponentialRampToValueAtTime(b[2] * 0.55, d + 0.14);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, d);
      g.gain.linearRampToValueAtTime(b[1], d + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, d + 0.2);
      osc.connect(g); g.connect(sourd); osc.start(d); osc.stop(d + 0.22);
      // une harmonique plus haute : sans elle, un haut-parleur de téléphone ne rend presque rien
      var h = ctx.createOscillator(); h.type = 'sine';
      h.frequency.setValueAtTime(b[2] * 2, d);
      h.frequency.exponentialRampToValueAtTime(b[2] * 1.1, d + 0.12);
      var gh = ctx.createGain();
      gh.gain.setValueAtTime(0, d);
      gh.gain.linearRampToValueAtTime(b[1] * 0.8, d + 0.01);
      gh.gain.exponentialRampToValueAtTime(0.0001, d + 0.14);
      h.connect(gh); gh.connect(sourd); h.start(d); h.stop(d + 0.16);
      // le choc mat de la poitrine : un bruit bref et sourd, bien audible sur un petit haut-parleur
      var s = ctx.createBufferSource(); s.buffer = bruit;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 220; bp.Q.value = 1.5;
      var gn = ctx.createGain();
      gn.gain.setValueAtTime(0, d);
      gn.gain.linearRampToValueAtTime(b[1] * 1.6, d + 0.006);
      gn.gain.exponentialRampToValueAtTime(0.0001, d + 0.09);
      s.connect(bp); bp.connect(gn); gn.connect(sourd); s.start(d, Math.random()); s.stop(d + 0.1);
    });
  }

  // Grésillement du glitch : de courtes salves de parasites, calées sur les sauts de l'animation (1,3 s)
  function gresille(o) {
    o = o || {};
    if (!ctx || !bruit) return;
    var t0 = ctx.currentTime + (o.delai || 0);
    var sortie = ctx.createGain(); sortie.gain.value = o.volume == null ? 1 : o.volume;
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
    hp.connect(sortie); sortie.connect(maitre);
    [0.1, 0.21, 0.34, 0.49, 0.68, 0.9].forEach(function (moment, k) {     // les sauts : 8 %, 16 %, 26 %, 38 %, 52 %, 70 %
      var salves = k === 5 ? 1 : 2 + Math.floor(Math.random() * 2);
      for (var n = 0; n < salves; n++) {
        var t = t0 + moment + n * (0.02 + Math.random() * 0.03), d = 0.015 + Math.random() * 0.045;
        var s = ctx.createBufferSource(); s.buffer = bruit;
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
        bp.frequency.value = 2200 + Math.random() * 3500;
        var g = ctx.createGain();
        var force = (0.5 + Math.random() * 0.5) * (k === 5 ? 0.4 : 1);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(force, t + 0.002);
        g.gain.setValueAtTime(force * 0.6, t + d * 0.5);
        g.gain.linearRampToValueAtTime(0, t + d);
        s.connect(bp); bp.connect(g); g.connect(hp);
        s.start(t, Math.random() * 1.8); s.stop(t + d + 0.01);
      }
    });
  }

  // Les trois coups du théâtre : le bâton frappe le plancher de la scène, la salle résonne
  function troisCoups(o) {
    o = o || {};
    if (!ctx || !bruit) return;
    var t0 = ctx.currentTime + (o.delai || 0);
    var sortie = ctx.createGain();
    sortie.gain.value = o.volume == null ? 1 : o.volume;
    sortie.connect(maitre); sortie.connect(echo);
    [0, 0.85, 1.7].forEach(function (d, k) {
      var t = t0 + d, force = k === 2 ? 1 : 0.9;
      // le choc sourd du bois
      var osc = ctx.createOscillator(); osc.type = 'sine';
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.18);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.55 * force, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(g); g.connect(sortie);
      osc.start(t); osc.stop(t + 0.5);
      // le claquement du bâton sur les planches
      var s = ctx.createBufferSource(); s.buffer = bruit;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 1.4;
      var gn = ctx.createGain();
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(0.5 * force, t + 0.003);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      s.connect(bp); bp.connect(gn); gn.connect(sortie);
      s.start(t, Math.random()); s.stop(t + 0.12);
    });
  }

  // Boucle avec fondu d'entrée et de sortie (le tic-tac)
  function boucle(nom, actif, volume) {
    voulues[nom] = { actif: actif, volume: volume };
    appliquerBoucle(nom);
  }
  function appliquerBoucle(nom) {
    var v = voulues[nom];
    if (!v || !ctx || !tampons[nom]) return;
    var b = boucles[nom], t = ctx.currentTime;
    if (v.actif && !b) {
      var s = ctx.createBufferSource();
      s.buffer = tampons[nom];
      s.loop = true;
      // la musique joue une fois depuis son vrai début, puis boucle à partir de 6 s (sa fin est fondue dans ses 6 premières secondes)
      if (v.debutBoucle) { s.loopStart = v.debutBoucle; s.loopEnd = s.buffer.duration; }
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v.volume, t + (v.fondu || 1.5));
      s.connect(g);
      g.connect(maitre);
      s.start();
      boucles[nom] = { s: s, g: g, t0: t, debut: v.debutBoucle || 0 };
    } else if (!v.actif && b) {
      b.g.gain.cancelScheduledValues(t);
      b.g.gain.setValueAtTime(b.g.gain.value, t);
      b.g.gain.linearRampToValueAtTime(0, t + 1.2);
      b.s.stop(t + 1.3);
      delete boucles[nom];
    }
  }

  // Secondes avant que la musique ne reboucle (null si elle ne joue pas) : sert à recharger la page au bon moment
  function avantBoucle(nom) {
    var b = boucles[nom];
    if (!ctx || !b || !tampons[nom]) return null;
    var D = tampons[nom].duration, ecoule = ctx.currentTime - b.t0;
    if (ecoule < D) return D - ecoule;
    var cycle = D - b.debut;
    return cycle - ((ecoule - D) % cycle);
  }

  // Bouton pour couper le son, choix mémorisé
  var bouton = document.querySelector('.son');
  function majBouton() {
    if (!bouton) return;
    bouton.setAttribute('aria-pressed', muet ? 'true' : 'false');
    bouton.setAttribute('aria-label', muet ? 'Remettre le son' : 'Couper le son');
  }
  if (bouton) {
    majBouton();
    bouton.addEventListener('click', function () {
      muet = !muet;
      try { localStorage.setItem('site300-muet', muet ? '1' : '0'); } catch (e) {}
      majBouton();
      deverrouiller();
      if (maitre) {
        var t = ctx.currentTime;
        maitre.gain.cancelScheduledValues(t);
        maitre.gain.setValueAtTime(maitre.gain.value, t);
        maitre.gain.linearRampToValueAtTime(muet ? 0 : 1, t + 0.3);
      }
    });
  }

  // Onglet caché : on met le son en pause
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); if (silence) silence.pause(); }
    else { ctx.resume(); if (silence) { var p = silence.play(); if (p && p.catch) p.catch(function () {}); } }
  });

  // iPhone : après un appel ou l'écran verrouillé, le son reste « interrompu ». Le prochain toucher le relance.
  ['touchend', 'click'].forEach(function (ev) {
    document.addEventListener(ev, function () {
      if (ctx && ctx.state !== 'running' && !document.hidden && voulues.musique) {
        ctx.resume();
        if (silence) { var p = silence.play(); if (p && p.catch) p.catch(function () {}); }
      }
    }, { passive: true });
  });

  return { deverrouiller: deverrouiller, jouer: jouer, boucle: boucle, eclosion: eclosion, souffle: souffle, murmure: murmure, mystere: mystere, ambiance: ambiance, coeur: coeur, gresille: gresille, numerotation: numerotation, troisCoups: troisCoups, avantBoucle: avantBoucle };
})();
