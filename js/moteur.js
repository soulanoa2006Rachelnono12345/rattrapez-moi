/* ============================================================================
   MOTEUR DU JEU — toutes les règles, aucun affichage.

   L'état est un simple objet JSON (donc sauvegardable à tout moment).
   Une partie avance uniquement avec agir(etat, action) :
     - l'action est refusée si elle n'est pas permise à cet instant ;
     - la fonction renvoie la liste des événements à animer, dans l'ordre.

   RÈGLE D'OR : seule la case atteinte avec les dés s'active. Un pion déplacé
   par une question, un échange ou une case spéciale se pose sans effet.
   Il n'y a donc jamais de réaction en chaîne.
   ========================================================================== */
(function (racine) {
  const COULEURS = ["rouge", "violet", "jaune", "bleu"];

  /* Longueur du parcours : zones de couleur (par joueur) + cases spéciales. */
  const PARCOURS = {
    48: { zones: [3, 3, 3], speciales: 11 },
    72: { zones: [3, 3, 3, 4], speciales: 19 },
    96: { zones: [3, 3, 3, 3, 2, 4], speciales: 23 },
  };

  /* famille : cadeau (blanc), piege (noir), embrouille (turquoise)
     cible   : le joueur doit choisir un adversaire
     min/max : portion du parcours où la case peut apparaître (0 à 1) */
  const SPECIALES = {
    recul:    { nom: "Retour en arrière", texte: "Recule de 10 cases.", famille: "piege", min: .2, bouton: "Reculer, la tête basse" },
    prison:   { nom: "Prison", texte: "Tu restes enfermé pendant {prison}.", famille: "piege", min: .12, bouton: "Entrer en cellule" },
    chance:   { nom: "Coup de chance", texte: "Avance de 5 cases.", famille: "cadeau", bouton: "Avancer de 5" },
    echange:  { nom: "Échange", texte: "Tu échanges ta place avec le joueur le plus en retard.", famille: "piege", min: .2, bouton: "Échanger, à regret" },
    vol:      { nom: "Vol de position", texte: "Choisis un joueur : vous échangez vos places.", famille: "embrouille", min: .15, cible: true },
    bonus:    { nom: "Bonus", texte: "Rejoue tout de suite.", famille: "cadeau", bouton: "Rejouer" },
    malus:    { nom: "Malus", texte: "Tu perds ton prochain tour.", famille: "piege", bouton: "Encaisser" },
    accel:    { nom: "Accélération", texte: "Fonce jusqu'à la prochaine case de ta couleur.", famille: "cadeau", max: .8, bouton: "Accélérer" },
    duel:     { nom: "Duel", texte: "Choisis un adversaire. Premier qui buzze, premier qui répond. Le perdant recule de 3 cases.", famille: "embrouille", cible: true },
    revanche: { nom: "Revanche", texte: "Une question en plus. Bonne réponse : tu avances de 5 cases.", famille: "cadeau", bouton: "Tenter la question" },
    lasso:    { nom: "Lasso", texte: "Attrape le joueur juste devant toi et ramène-le sur ta case.", famille: "embrouille", min: .15, bouton: "Lancer le lasso" },
    seisme:   { nom: "Séisme", texte: "Tous les autres joueurs reculent de 3 cases.", famille: "embrouille", min: .12, bouton: "Faire trembler" },
    robin:    { nom: "Robin des Bois", texte: "Le premier recule de 4 cases, le dernier avance de 4.", famille: "embrouille", min: .15, bouton: "Rendre justice" },
    connais:  { nom: "Tu me connais ?", texte: "Un joueur répond en secret, tu devines. Trouvé : vous avancez tous les deux de 3. Raté : tu recules de 2.", famille: "embrouille", cible: true },
    bouclier: { nom: "Bouclier", texte: "Ton prochain recul sera annulé (sauf échange et finale).", famille: "cadeau", bouton: "Prendre le bouclier" },
    quitte:   { nom: "Quitte ou double", texte: "Lance un dé. Pair : tu avances de 6. Impair : tu recules de 6. Tu peux aussi refuser.", famille: "embrouille", min: .1, bouton: "Lancer le dé", refus: "Je me dégonfle" },
    gage:     { nom: "Gage", texte: "Relève le défi. Les autres votent. Réussi : avance de 4. Raté : recule de 2.", famille: "embrouille", bouton: "Voir le gage" },
  };

  const REGLAGES = { longueur: 72, penalite: 10, chrono: 45, prison: 2 };

  const borne = (v, a, b) => Math.max(a, Math.min(b, v));

  function Moteur(donnees, hasard) {
    const rnd = hasard || Math.random;
    const de = (n) => Math.floor(rnd() * n);
    const melange = (t) => { t = t.slice(); for (let i = t.length - 1; i > 0; i--) { const j = de(i + 1); [t[i], t[j]] = [t[j], t[i]]; } return t; };

    /* ───── Questions : un identifiant stable par question ───── */
    const cartes = {}, parPaquet = { rouge: [], violet: [], jaune: [], bleu: [] };
    const empreinte = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
    for (const c of COULEURS) for (const [cat, liste] of Object.entries(donnees.questions[c] || {})) for (const x of liste) {
      if (!x || !x.q || !Array.isArray(x.r) || x.r.length < 2 || x.r.length > 4) { if (racine.console) console.warn("Question ignorée (format)", x); continue; }
      const id = c[0] + empreinte(x.q + x.r[0]);
      if (cartes[id]) continue;
      cartes[id] = { id, couleur: c, cat, q: x.q, r: x.r, e: x.e || "", perso: !!x.perso };
      parPaquet[c].push(id);
    }

    /* Paquet = ordre mélangé + position. Aucun doublon avant d'être épuisé. */
    function accorder(paquet, ids) {
      if (!paquet || !Array.isArray(paquet.ordre)) return { ordre: melange(ids), pos: 0 };
      const connus = new Set(ids), avant = paquet.ordre.slice(0, paquet.pos).filter((i) => connus.has(i));
      const apres = paquet.ordre.slice(paquet.pos).filter((i) => connus.has(i));
      const deja = new Set([...avant, ...apres]);
      for (const i of ids) if (!deja.has(i)) apres.splice(de(apres.length + 1), 0, i);
      return { ordre: [...avant, ...apres], pos: avant.length };
    }
    const indices = (t) => t.map((_, i) => i);
    function accorderTout(p) {
      p = p || {}; const s = {};
      for (const c of COULEURS) s[c] = accorder(p[c], parPaquet[c]);
      s.perso = accorder(p.perso, indices(donnees.perso)); s.gage = accorder(p.gage, indices(donnees.gages));
      return s;
    }
    function piocher(s, nom) {
      const p = s.paquets[nom];
      if (p.pos >= p.ordre.length) { const derniere = p.ordre[p.ordre.length - 1]; p.ordre = melange(p.ordre); if (p.ordre.length > 1 && p.ordre[0] === derniere) p.ordre.push(p.ordre.shift()); p.pos = 0; }
      return p.ordre[p.pos++];
    }

    /* ───── Plateau ───── */
    function creerPlateau(longueur) {
      const conf = PARCOURS[longueur], tours = conf.zones.length;
      const tailles = {}; for (const c of COULEURS) tailles[c] = melange(conf.zones);
      const zones = []; let prec = null;
      for (let t = 0; t < tours; t++) { let ordre; do ordre = melange(COULEURS); while (ordre[0] === prec); prec = ordre[3]; for (const c of ordre) zones.push({ c, n: tailles[c][t] }); }
      /* une case spéciale après chaque zone, les suivantes doublées au hasard */
      const trous = zones.map(() => 1); let reste = conf.speciales - zones.length;
      if (reste < 0) for (const i of melange(indices(trous)).slice(0, -reste)) trous[i] = 0;
      else for (const i of melange(indices(trous).slice(1))) { if (reste-- <= 0) break; trous[i]++; }
      const cases = [{ k: "depart" }], places = [];
      zones.forEach((z, zi) => {
        for (let i = 0; i < z.n; i++) cases.push({ k: "zone", c: z.c, z: zi, n: z.n, i });
        for (let i = 0; i < trous[zi]; i++) { places.push(cases.length); cases.push({ k: "spe", s: null }); }
      });
      cases.push({ k: "arrivee" });
      /* choix puis placement des cases spéciales */
      const toutes = Object.keys(SPECIALES); let choix;
      if (conf.speciales <= toutes.length) { const socle = ["chance", "recul", "prison", "duel"]; choix = [...socle, ...melange(toutes.filter((x) => !socle.includes(x))).slice(0, conf.speciales - 4)]; }
      else choix = [...toutes, ...melange(["chance", "revanche", "gage", "connais", "duel", "bonus", "robin"]).slice(0, conf.speciales - toutes.length)];
      let ok = false;
      for (let essai = 0; essai < 3000 && !ok; essai++) {
        const m = melange(choix);
        ok = places.every((p, i) => { const s = SPECIALES[m[i]], f = p / longueur; return f >= (s.min || 0) && f <= (s.max || 1) && !(i && m[i] === m[i - 1]); });
        if (ok) places.forEach((p, i) => (cases[p].s = m[i]));
      }
      if (!ok) { /* repli : on trie par contrainte */ const m = choix.slice().sort((a, b) => (SPECIALES[a].min || 0) - (SPECIALES[b].min || 0)); places.forEach((p, i) => (cases[p].s = m[i])); }
      return cases;
    }

    /* ───── Outils ───── */
    const N = (s) => s.plateau.length - 1;
    const nom = (s, p) => s.joueurs[p].nom;
    const parCouleur = (s, c) => s.joueurs.findIndex((j) => j.couleur === c);
    const autres = (s, p) => [1, 2, 3].map((k) => (p + k) % 4);
    const cases = (n) => n + (n > 1 ? " cases" : " case");
    const dit = (s, p, t) => { s.journal.push({ p, t }); if (s.journal.length > 80) s.journal.shift(); };
    const classement = (s) => indices(s.joueurs).sort((a, b) => s.joueurs[b].pos - s.joueurs[a].pos || a - b);

    /* Prépare un déplacement ; un bouclier annule un recul. */
    function bouger(s, ev, p, d, mode) {
      const j = s.joueurs[p];
      if (d < 0 && j.bouclier) { j.bouclier = false; ev.push({ t: "bouclier", p }); dit(s, p, `Le bouclier de ${j.nom} annule le recul.`); return null; }
      const de_ = j.pos, a = borne(de_ + d, 0, N(s));
      if (a === de_) return null;
      j.pos = a;
      return { p, de: de_, a, mode: mode || (d > 0 ? "marche" : "recule") };
    }
    const animer = (ev, ...m) => { m = m.filter(Boolean); if (m.length) ev.push({ t: "bouge", m }); };
    function permuter(s, ev, a, b) {
      const pa = s.joueurs[a].pos, pb = s.joueurs[b].pos; s.joueurs[a].pos = pb; s.joueurs[b].pos = pa;
      animer(ev, { p: a, de: pa, a: pb, mode: "vol" }, { p: b, de: pb, a: pa, mode: "vol" });
    }

    /* ───── Enchaînement des tours ───── */
    function finir(s, ev, rejoue) {
      const f = [s.tour, ...autres(s, s.tour)].find((p) => s.joueurs[p].pos >= N(s));
      if (f !== undefined) {
        s.finale = { p: f, qui: autres(s, f), i: 0, rejoue: !!rejoue };
        s.joueurs[f].finales++;
        dit(s, f, `${nom(s, f)} entre dans son stand de finale !`);
        ev.push({ t: "finale", p: f });
        s.phase = { n: "finale" };
        return;
      }
      if (rejoue) { s.phase = { n: "lancer" }; ev.push({ t: "tour", p: s.tour, rejoue: true }); return; }
      for (;;) {
        s.tour = (s.tour + 1) % 4; if (s.tour === 0) s.manche++;
        const j = s.joueurs[s.tour];
        if (!j.bloque) break;
        j.bloque.n--; const r = j.bloque.n;
        dit(s, s.tour, j.bloque.type === "prison" ? `${j.nom} est en prison${r ? ` (encore ${r} tour)` : " et sort au prochain tour"}.` : `${j.nom} passe son tour.`);
        ev.push({ t: "passe", p: s.tour, type: j.bloque.type, reste: r });
        if (!r) j.bloque = null;
      }
      s.phase = { n: "lancer" };
      ev.push({ t: "tour", p: s.tour });
    }

    /* La case atteinte aux dés s'active. */
    function activer(s, ev) {
      const p = s.tour, j = s.joueurs[p], c = s.plateau[j.pos];
      if (c.k === "arrivee") return finir(s, ev);
      if (c.k === "zone") {
        const q = parCouleur(s, c.c);
        if (q === p) { dit(s, p, `${j.nom} arrive sur sa couleur : tranquille.`); ev.push({ t: "maison", p }); return finir(s, ev); }
        ev.push({ t: "zone", p, q, z: c.z });
        s.phase = { n: "piocher", qui: q, cible: p, enjeu: c.n, but: "zone" };
        return;
      }
      dit(s, p, `${j.nom} tombe sur « ${SPECIALES[c.s].nom} ».`);
      ev.push({ t: "speciale", p, s: c.s });
      s.phase = { n: "speciale", s: c.s, p };
    }

    const poser = (s, couleur, reste) => { const id = piocher(s, couleur); return Object.assign({ q: id, ordre: melange(indices(cartes[id].r)) }, reste); };

    /* ───── Actions autorisées, phase par phase ───── */
    const ACTIONS = {
      lancer: {
        lancer(s, ev) {
          const a = 1 + de(6), b = 1 + de(6), j = s.joueurs[s.tour], n = a + b;
          s.des = [a, b]; ev.push({ t: "des", p: s.tour, v: [a, b] });
          const m = bouger(s, ev, s.tour, n); dit(s, s.tour, `${j.nom} lance ${a} + ${b} et avance de ${m.a - m.de}.`);
          animer(ev, m); activer(s, ev);
        },
      },
      piocher: {
        piocher(s, ev) {
          const f = s.phase; ev.push({ t: "pioche", couleur: s.joueurs[f.qui].couleur });
          s.phase = poser(s, s.joueurs[f.qui].couleur, { n: "question", qui: f.qui, cible: f.cible, enjeu: f.enjeu, but: f.but });
        },
      },
      question: {
        repondre(s, ev, a) {
          const f = s.phase, c = cartes[f.q];
          if (a.choix !== -1 && !(a.choix >= 0 && a.choix < f.ordre.length)) refuser("choix");
          const bonne = f.ordre.indexOf(0), juste = a.choix === bonne, j = s.joueurs[f.cible];
          j.stats[juste ? "juste" : "faux"]++; const k = j.stats.cat[c.cat] || (j.stats.cat[c.cat] = [0, 0]); k[juste ? 0 : 1]++;
          ev.push({ t: "verdict", p: f.cible, juste });
          Object.assign(f, { n: "verdict", choix: a.choix, bonne, juste });
        },
      },
      verdict: {
        suite(s, ev) {
          const f = s.phase, qui = f.qui, p = f.cible;
          if (f.but === "zone") {
            if (f.juste) dit(s, p, `${nom(s, p)} répond juste et garde sa place.`);
            else {
              dit(s, p, `${nom(s, p)} se trompe et recule de ${cases(f.enjeu)}. ${nom(s, qui)} avance de ${f.enjeu}.`);
              s.joueurs[qui].stats.pieges++;
              animer(ev, bouger(s, ev, p, -f.enjeu), bouger(s, ev, qui, f.enjeu));
            }
            return finir(s, ev);
          }
          if (f.but === "revanche") {
            if (f.juste) { dit(s, p, `${nom(s, p)} prend sa revanche : +5 cases.`); animer(ev, bouger(s, ev, p, 5)); }
            else dit(s, p, `${nom(s, p)} rate sa revanche et reste sur place.`);
            return finir(s, ev);
          }
          /* finale */
          const F = s.finale;
          if (f.juste) {
            F.i++; dit(s, p, `${nom(s, p)} répond juste face à ${nom(s, qui)} (${F.i}/3).`); ev.push({ t: "etape", p, i: F.i });
            if (F.i === 3) { s.gagnant = p; dit(s, p, `${nom(s, p)} gagne la partie !`); ev.push({ t: "victoire", p }); s.phase = { n: "fin" }; return; }
            s.phase = { n: "piocher", qui: F.qui[F.i], cible: p, but: "finale" };
          } else {
            dit(s, p, `${nom(s, p)} échoue en finale et recule de ${cases(s.reglages.penalite)}.`);
            s.joueurs[qui].stats.pieges++;
            const de_ = s.joueurs[p].pos, a = borne(de_ - s.reglages.penalite, 0, N(s) - 1); s.joueurs[p].pos = a;
            s.finale = null; ev.push({ t: "echec", p }); animer(ev, { p, de: de_, a, mode: "vol" });
            finir(s, ev, F.rejoue);
          }
        },
      },
      speciale: {
        appliquer(s, ev, a) {
          const f = s.phase, p = f.p, j = s.joueurs[p], id = f.s, S = SPECIALES[id];
          if (S.cible && !autres(s, p).includes(a.cible)) refuser("cible");
          const cible = a.cible, rang = classement(s), dernier = Math.min(...s.joueurs.map((x) => x.pos));
          const rien = (t) => { dit(s, p, t); ev.push({ t: "rien", p, texte: t }); };
          switch (id) {
            case "recul": dit(s, p, `${j.nom} recule de 10 cases.`); animer(ev, bouger(s, ev, p, -10)); break;
            case "prison": j.bloque = { type: "prison", n: s.reglages.prison }; ev.push({ t: "prison", p }); break;
            case "malus": j.bloque = { type: "malus", n: 1 }; ev.push({ t: "malus", p }); break;
            case "chance": animer(ev, bouger(s, ev, p, 5)); break;
            case "bonus": return finir(s, ev, true);
            case "bouclier": j.bouclier = true; ev.push({ t: "gagneBouclier", p }); break;
            case "echange": {
              if (j.pos === dernier) { rien(`${j.nom} ferme déjà la marche : rien à échanger.`); break; }
              const c = melange(autres(s, p).filter((x) => s.joueurs[x].pos === dernier))[0];
              dit(s, p, `${j.nom} échange sa place avec ${nom(s, c)}.`); permuter(s, ev, p, c); break;
            }
            case "vol": dit(s, p, `${j.nom} vole la place de ${nom(s, cible)}.`); permuter(s, ev, p, cible); break;
            case "accel": {
              let k = j.pos + 1; while (k < N(s) && s.plateau[k].c !== j.couleur) k++;
              const d = k < N(s) ? k - j.pos : 3; dit(s, p, `${j.nom} accélère de ${cases(d)}.`); animer(ev, bouger(s, ev, p, d)); break;
            }
            case "lasso": {
              const devant = autres(s, p).filter((x) => s.joueurs[x].pos > j.pos).sort((x, y) => s.joueurs[x].pos - s.joueurs[y].pos)[0];
              if (devant === undefined) { rien(`${j.nom} est en tête : personne à attraper.`); break; }
              dit(s, p, `${j.nom} attrape ${nom(s, devant)} au lasso.`); animer(ev, bouger(s, ev, devant, j.pos - s.joueurs[devant].pos, "vol")); break;
            }
            case "seisme": dit(s, p, `Séisme ! Tout le monde recule de 3, sauf ${j.nom}.`); ev.push({ t: "seisme" }); animer(ev, ...autres(s, p).map((x) => bouger(s, ev, x, -3))); break;
            case "robin": {
              const premier = rang[0], der = rang[3];
              dit(s, p, `Robin des Bois : ${nom(s, premier)} doit reculer de 4, ${nom(s, der)} avance de 4.`);
              animer(ev, bouger(s, ev, premier, -4), bouger(s, ev, der, 4)); break;
            }
            case "revanche": s.phase = { n: "piocher", qui: melange(autres(s, p))[0], cible: p, but: "revanche" }; return;
            case "duel": {
              const arbitre = autres(s, p).filter((x) => x !== cible)[0];
              dit(s, p, `${j.nom} provoque ${nom(s, cible)} en duel.`);
              s.phase = poser(s, s.joueurs[arbitre].couleur, { n: "duel", a: p, b: cible, qui: arbitre, buzz: null }); return;
            }
            case "connais": s.phase = { n: "secret", p, qui: cible, k: piocher(s, "perso") }; return;
            case "gage": s.phase = { n: "gage", p, k: piocher(s, "gage") }; return;
            case "quitte": {
              if (a.refus) { rien(`${j.nom} se dégonfle.`); break; }
              const v = 1 + de(6); ev.push({ t: "des", p, v: [v] });
              dit(s, p, `${j.nom} fait ${v} : ${v % 2 ? "recule" : "avance"} de 6 cases.`); animer(ev, bouger(s, ev, p, v % 2 ? -6 : 6)); break;
            }
          }
          finir(s, ev);
        },
      },
      duel: {
        buzzer(s, ev, a) { const f = s.phase; if (f.buzz !== null || (a.p !== f.a && a.p !== f.b)) refuser("buzz"); f.buzz = a.p; ev.push({ t: "buzz", p: a.p }); },
        repondre(s, ev, a) {
          const f = s.phase; if (f.buzz === null) refuser("personne n'a buzzé");
          if (a.choix !== -1 && !(a.choix >= 0 && a.choix < f.ordre.length)) refuser("choix");
          const bonne = f.ordre.indexOf(0), juste = a.choix === bonne, autre = f.buzz === f.a ? f.b : f.a;
          s.joueurs[f.buzz].stats[juste ? "juste" : "faux"]++; ev.push({ t: "verdict", p: f.buzz, juste });
          Object.assign(f, { n: "duelFin", choix: a.choix, bonne, juste, perdant: juste ? autre : f.buzz });
        },
        personne(s) { const f = s.phase; if (f.buzz !== null) refuser("déjà buzzé"); Object.assign(f, { n: "duelFin", choix: -1, bonne: f.ordre.indexOf(0), juste: false, perdant: null }); },
      },
      duelFin: {
        suite(s, ev) {
          const f = s.phase;
          if (f.perdant === null) dit(s, f.a, "Duel : personne ne sait, personne ne bouge.");
          else { const g = f.perdant === f.a ? f.b : f.a; s.joueurs[g].stats.duels++; dit(s, g, `${nom(s, g)} gagne le duel. ${nom(s, f.perdant)} recule de 3 cases.`); animer(ev, bouger(s, ev, f.perdant, -3)); }
          finir(s, ev);
        },
      },
      secret: { choisir(s, ev, a) { const f = s.phase; if (!(a.choix >= 0 && a.choix < donnees.perso[f.k].r.length)) refuser("choix"); Object.assign(f, { n: "deviner", secret: a.choix }); } },
      deviner: { choisir(s, ev, a) { const f = s.phase; if (!(a.choix >= 0 && a.choix < donnees.perso[f.k].r.length)) refuser("choix"); const juste = a.choix === f.secret; ev.push({ t: "verdict", p: f.p, juste }); Object.assign(f, { n: "devinerFin", choix: a.choix, juste }); } },
      devinerFin: {
        suite(s, ev) {
          const f = s.phase;
          if (f.juste) { dit(s, f.p, `${nom(s, f.p)} connaît bien ${nom(s, f.qui)} : +3 cases chacun.`); animer(ev, bouger(s, ev, f.p, 3), bouger(s, ev, f.qui, 3)); }
          else { dit(s, f.p, `${nom(s, f.p)} connaît mal ${nom(s, f.qui)} et recule de 2.`); animer(ev, bouger(s, ev, f.p, -2)); }
          finir(s, ev);
        },
      },
      gage: {
        voter(s, ev, a) {
          const f = s.phase; ev.push({ t: "verdict", p: f.p, juste: !!a.ok });
          dit(s, f.p, a.ok ? `${nom(s, f.p)} réussit son gage : +4 cases.` : `${nom(s, f.p)} rate son gage : −2 cases.`);
          animer(ev, bouger(s, ev, f.p, a.ok ? 4 : -2)); finir(s, ev);
        },
      },
      finale: { suite(s) { s.phase = { n: "piocher", qui: s.finale.qui[0], cible: s.finale.p, but: "finale" }; } },
      fin: {},
    };

    function refuser(quoi) { const e = new Error("Action refusée : " + quoi); e.refus = true; throw e; }

    return {
      cartes, parPaquet,
      nouvelle(joueurs, reglages, paquets) {
        const r = Object.assign({}, REGLAGES, reglages); if (!PARCOURS[r.longueur]) r.longueur = 72;
        const s = {
          v: 1, reglages: r, plateau: creerPlateau(r.longueur), tour: 0, manche: 1, des: null, finale: null, gagnant: null,
          joueurs: joueurs.map((j) => ({ nom: j.nom, couleur: j.couleur, pos: 0, bloque: null, bouclier: false, finales: 0, stats: { juste: 0, faux: 0, pieges: 0, duels: 0, cat: {} } })),
          paquets: accorderTout(paquets), phase: { n: "lancer" }, journal: [],
        };
        dit(s, 0, `C'est parti ! ${joueurs[0].nom} commence.`);
        return s;
      },
      /* Renvoie les événements à animer. Refuse toute action interdite. */
      agir(s, action) {
        const f = ACTIONS[s.phase.n] && ACTIONS[s.phase.n][action.t]; if (!f) refuser(`${action.t} pendant ${s.phase.n}`);
        const ev = []; f(s, ev, action); return ev;
      },
      /* Remet une sauvegarde d'accord avec les questions actuelles. */
      reprendre(s) {
        if (!s || s.v !== 1 || !Array.isArray(s.plateau) || !s.phase) return null;
        s.paquets = accorderTout(s.paquets);
        if (s.phase.q && !cartes[s.phase.q]) return null;
        return s;
      },
      classement,
    };
  }

  const api = { Moteur, COULEURS, SPECIALES, PARCOURS, REGLAGES };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else racine.RMBN = api;
})(typeof window !== "undefined" ? window : globalThis);
