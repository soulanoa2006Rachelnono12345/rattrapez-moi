/* ============================================================================
   L'INTERFACE : écrans, cartes, menus, sauvegarde.
   Elle envoie des actions au moteur, puis montre ce qui s'est passé.
   ========================================================================== */
{
  const { Moteur, COULEURS, SPECIALES, REGLAGES } = RMBN, { TEINTES, FAMILLES, CATEGORIES, icone, portrait, de } = DESSINS;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const auHasard = (t) => t[Math.floor(Math.random() * t.length)];

  /* ───── Mémoire de l'appareil (peut être absente) ───── */
  const memoire = {
    lire(k) { try { return JSON.parse(localStorage.getItem("rmbn." + k)); } catch (e) { return null; } },
    ecrire(k, v) { try { localStorage.setItem("rmbn." + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    oublier(k) { try { localStorage.removeItem("rmbn." + k); } catch (e) {} },
  };

  let reglages = Object.assign({}, REGLAGES, { vitesse: 1, camera: true, son: true }, memoire.lire("reglages"));
  let brouillon = memoire.lire("joueurs"); if (!Array.isArray(brouillon) || brouillon.length !== 4 || new Set(brouillon.map((j) => j.couleur)).size !== 4) brouillon = COULEURS.map((c) => ({ nom: "", couleur: c }));
  let miennes = memoire.lire("questions"); if (!Array.isArray(miennes)) miennes = [];

  /* ───── Moteur : questions du jeu + questions ajoutées sur l'appareil ───── */
  let M;
  function monterMoteur() {
    const q = {}; for (const c of COULEURS) { q[c] = {}; for (const k of Object.keys(CATEGORIES)) q[c][k] = [...((QUESTIONS[c] || {})[k] || [])]; }
    for (const x of miennes) if (q[x.c] && q[x.c][x.k]) q[x.c][x.k].push({ q: x.q, r: x.r, e: x.e, perso: true });
    M = Moteur({ questions: q, perso: PERSO, gages: GAGES });
  }
  monterMoteur();

  let etat = null, ecran = "accueil", occupe = false, scene = null, vues = [], choix = null, pique = "", passe = false, seance = 0, tourVu = 0;
  const J = (i) => etat.joueurs[i], N = () => etat.plateau.length - 1;

  /* ───── Fond : la couleur envahit l'écran depuis un point ───── */
  for (const c of COULEURS) { const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" color="${TEINTES[c].f}"><g transform="translate(2 2) scale(.8)">${DESSINS.ICONES[c]}</g><g transform="translate(26 26) scale(.8)">${DESSINS.ICONES[c]}</g></svg>`; const r = document.createElement("style"); r.textContent = `.${c}{--motif:url("data:image/svg+xml,${encodeURIComponent(s)}")}`; document.head.append(r); }
  let couleurFond = null;
  function fond(c, depuis) {
    if (c === couleurFond) return; couleurFond = c; const f = $("#fond"), d = document.createElement("div"); d.className = c; f.append(d);
    const vieux = [...f.children].slice(0, -1), fini = () => vieux.forEach((v) => v.remove());
    if (vieux.length && d.animate) { const r = depuis && depuis.getBoundingClientRect(), x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight; d.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(150vmax at ${x}px ${y}px)` }], { duration: 750, easing: "ease-in-out" }).finished.then(fini, fini); } else fini();
  }

  /* ───── Écrans ───── */
  function caler() { const s = $(`#${ecran} .slot`); if (!s) return; const r = s.getBoundingClientRect(), p = $("#plateau").style; p.left = r.left + "px"; p.top = r.top + "px"; p.width = r.width + "px"; p.height = r.height + "px"; if (ecran === "jeu") { p.left = p.top = "0px"; p.width = innerWidth + "px"; p.height = innerHeight + "px"; } if (scene) scene.cadrer(ecran === "jeu" ? { x: r.left, y: r.top, l: r.width, h: r.height } : null); }
  function aller(e) { ecran = e; document.body.dataset.ecran = e; caler(); }
  let tAdapt; const veille = new ResizeObserver(() => { caler(); clearTimeout(tAdapt); tAdapt = setTimeout(() => { if (ecran === "jeu" && !occupe && scene) scene.adapter(); }, 350); }); veille.observe(document.body); $$(".slot").forEach((s) => veille.observe(s));

  function versAccueil() {
    seance++; occupe = false; $("#annonce").innerHTML = ""; stopChrono(); fermer(); $("#modale").hidden = true; aller("accueil"); fond("jaune");
    const s = memoire.lire("partie"); $("#b-reprendre").hidden = !(s && s.phase && s.phase.n !== "fin");
    if (scene) scene.accueil(M.nouvelle(COULEURS.map((c) => ({ nom: c, couleur: c })), { longueur: 48 }).plateau);
  }

  /* ───── Préparation ───── */
  function versPreparation() {
    aller("preparation"); fond("violet"); dessinerJoueurs();
    $("#longueur").innerHTML = "<legend>Longueur de la partie, durée estimée</legend>" + [[48, "Courte", "20 min"], [72, "Normale", "30 min"], [96, "Longue", "40 min"]].map(([v, t, d]) => `<label><input type="radio" name="lg" id="lg-${v}" value="${v}" ${reglages.longueur === v ? "checked" : ""}><span>${t}<small>${d}</small></span></label>`).join("");
    const s = memoire.lire("partie"); $("#ecrase").hidden = !(s && s.phase && s.phase.n !== "fin");
  }
  function dessinerJoueurs() {
    $("#joueurs").innerHTML = brouillon.map((j, i) => `<li class="${j.couleur}"><div class="tete">${portrait(j.couleur)}</div><label><span class="lecteur">Prénom du joueur ${i + 1}</span><input id="nom-${i}" maxlength="14" autocomplete="off" placeholder="Joueur ${i + 1}" value="${esc(j.nom)}"></label><div class="pastilles" role="group" aria-label="Couleur du joueur ${i + 1}">${COULEURS.map((c) => `<button type="button" class="${c}" data-j="${i}" data-c="${c}" aria-label="${TEINTES[c].nom}" aria-pressed="${c === j.couleur}"><span></span></button>`).join("")}</div></li>`).join("");
  }
  $("#joueurs").addEventListener("input", (e) => { brouillon[+e.target.id.slice(4)].nom = e.target.value; memoire.ecrire("joueurs", brouillon); });
  $("#joueurs").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; const i = +b.dataset.j, c = b.dataset.c, autre = brouillon.find((j) => j.couleur === c); autre.couleur = brouillon[i].couleur; brouillon[i].couleur = c; SONS.clic(); memoire.ecrire("joueurs", brouillon); dessinerJoueurs(); $(`[data-j="${i}"][data-c="${c}"]`).focus(); });
  $("#longueur").addEventListener("change", (e) => { reglages.longueur = +e.target.value; memoire.ecrire("reglages", reglages); });
  $("#b-ordre").addEventListener("click", () => { for (let i = 3; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [brouillon[i], brouillon[k]] = [brouillon[k], brouillon[i]]; } memoire.ecrire("joueurs", brouillon); SONS.carte(); dessinerJoueurs(); });
  $("#b-lancer").addEventListener("click", () => commencer(brouillon.map((j, i) => ({ nom: j.nom.trim() || `Joueur ${i + 1}`, couleur: j.couleur }))));

  function commencer(joueurs) {
    etat = M.nouvelle(joueurs, { longueur: reglages.longueur, penalite: reglages.penalite, chrono: reglages.chrono, prison: reglages.prison }, memoire.lire("paquets"));
    sauver(); ouvrirPartie(); annoncer(0, "À toi, " + J(0).nom, "Lance les dés pour ouvrir le bal.");
  }
  function sauver() { if (!etat) return; memoire.ecrire("paquets", etat.paquets); etat.phase.n === "fin" ? memoire.oublier("partie") : memoire.ecrire("partie", etat); }
  function reprendre(s) { s = M.reprendre(s || memoire.lire("partie")); if (!s) { memoire.oublier("partie"); $("#b-reprendre").hidden = true; return false; } etat = s; ouvrirPartie(); return true; }
  function ouvrirPartie() {
    seance++; tourVu = etat.tour; occupe = false; choix = null; passe = false; const fin = !!etat.finale || etat.phase.n === "fin"; aller(fin ? "finale" : "jeu"); fond(J(etat.finale ? etat.finale.p : etat.gagnant !== null ? etat.gagnant : etat.tour).couleur);
    vues = etat.joueurs.map((j) => j.pos); $("#des").innerHTML = ""; hud(); caler();
    if (scene) { scene.montrer(etat); scene.actif(etat.tour); requestAnimationFrame(() => { caler(); setTimeout(() => scene.adapter(), 120); }); }
    afficher();
  }

  /* ───── Tableau de bord ───── */
  const rangs = ["", "1er", "2e", "3e", "4e"];
  function hud() {
    const l = $("#classement"), avant = Object.fromEntries($$("li", l).map((x) => [x.dataset.i, x.getBoundingClientRect()]));
    const ordre = vues.map((_, i) => i).sort((a, b) => vues[b] - vues[a] || a - b);
    l.innerHTML = ordre.map((i, r) => { const j = J(i); return `<li data-i="${i}" class="${j.couleur} ${i === tourVu && etat.phase.n !== "fin" ? "actif" : ""}"><span class="rang" aria-label="${rangs[r + 1]}">${r + 1}</span><div class="tete">${portrait(j.couleur)}</div><div><div class="ou"><span class="nom">${esc(j.nom)}</span><small>${vues[i] ? `case ${vues[i]}` : "départ"}</small></div><div class="piste"><i style="width:${(vues[i] / N()) * 100}%"></i></div></div><div class="etats">${j.bloque ? `<span class="bloque" title="${j.bloque.type === "prison" ? "En prison" : "Passe son tour"}">${icone(j.bloque.type)}${j.bloque.n}</span>` : ""}${j.bouclier ? `<span title="Bouclier">${icone("bouclier")}</span>` : ""}</div></li>`; }).join("");
    $$("li", l).forEach((x) => { const a = avant[x.dataset.i], b = x.getBoundingClientRect(); if (a && x.animate && (Math.abs(a.top - b.top) > 2 || Math.abs(a.left - b.left) > 2)) x.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.3,1.2,.5,1)" }); });
    $("#journal ol").innerHTML = lignesJournal();
    const j = J(tourVu); $("#barre").className = j.couleur; $("#qui").innerHTML = `<div class="tete">${portrait(j.couleur)}</div><div><small>C'est le tour de</small><strong>${esc(j.nom)}</strong></div>`;
    $("#b-des").className = "gros teinte"; $("#b-des").disabled = occupe || etat.phase.n !== "lancer";
  }
  const lignesJournal = () => etat.journal.slice().reverse().map((x) => `<li class="${J(x.p).couleur}">${esc(x.t)}</li>`).join("");

  /* ───── Annonces en bandeau ───── */
  function annoncer(i, titre, texte, ms = 1350) {
    const c = J(i).couleur; $("#annonce").innerHTML = `<div class="${c}" style="--d:${ms}ms"><div class="tete">${portrait(c)}</div><div><h2>${esc(titre)}</h2>${texte ? `<p>${esc(texte)}</p>` : ""}</div></div>`;
    return new Promise((ok) => setTimeout(() => { $("#annonce").innerHTML = ""; ok(); }, ms));
  }

  /* ───── Une action : le moteur décide, on anime, puis on affiche la suite ───── */
  async function jouer(action) {
    if (occupe || !etat) return; let ev;
    try { ev = M.agir(etat, action); } catch (e) { if (e.refus) return; throw e; }
    occupe = true; sauver(); choix = null; const s0 = seance;
    if (!["question", "verdict", "duel", "duelFin", "deviner", "devinerFin", "secret"].includes(etat.phase.n)) { stopChrono(); }
    if (ev.some((e) => !["verdict", "pioche", "buzz"].includes(e.t))) fermer();
    if (ecran === "jeu") $("#b-des").disabled = true;
    try { for (const e of ev) { await animer(e); if (s0 !== seance) return; } } catch (e) { if (s0 !== seance) return; console.error(e); }
    occupe = false; tourVu = etat.tour; vues = etat.joueurs.map((j) => j.pos); if (scene) scene.etat(etat.joueurs); hud(); afficher();
  }

  const ANIM = {
    async des(e) { $("#des").innerHTML = ""; if (scene) await scene.lancer(e.v); $("#des").innerHTML = e.v.map(de).join("") + (e.v.length > 1 ? `<b>${e.v[0] + e.v[1]}</b>` : ""); if (scene) scene.rangerDes(); },
    async bouge(e) { if (scene) await scene.bouger(e.m); e.m.forEach((m) => (vues[m.p] = m.a)); const o = occupe; hudLeger(); occupe = o; },
    zone(e) { return scene && scene.zone(e.z); },
    maison(e) { SONS.juste(); return annoncer(e.p, "Chez toi !", "C'est ta couleur : personne ne t'embête."); },
    speciale(e) { return scene && scene.speciale(e.p); },
    bouclier(e) { SONS.speciale(); if (scene) scene.etat(etat.joueurs); return annoncer(e.p, "Bouclier !", `${J(e.p).nom} ne recule pas.`); },
    gagneBouclier(e) { SONS.speciale(); if (scene) { scene.etat(etat.joueurs); return scene.attendre(700); } },
    prison(e) { SONS.faux(); if (scene) scene.etat(etat.joueurs); return annoncer(e.p, "Au trou !", `${J(e.p).nom} passe ${etat.reglages.prison > 1 ? etat.reglages.prison + " tours" : "un tour"} en prison.`); },
    malus(e) { SONS.faux(); return annoncer(e.p, "Tour perdu", `${J(e.p).nom} passera son prochain tour.`); },
    passe(e) { tourVu = e.p; hudLeger(); fond(J(e.p).couleur); return annoncer(e.p, e.type === "prison" ? "En prison" : "Passe ton tour", e.type === "prison" ? (e.reste ? `Encore ${e.reste} tour pour ${J(e.p).nom}.` : `${J(e.p).nom} rejouera au prochain tour.`) : `${J(e.p).nom} reste sur la touche.`, 1500); },
    rien(e) { return annoncer(e.p, "Pour rien", e.texte, 1700); },
    seisme() { return scene && scene.seisme(); },
    buzz() { SONS.buzz(); if (navigator.vibrate) try { navigator.vibrate(60); } catch (x) {} },
    pioche() { SONS.carte(); },
    verdict(e) { pique = auHasard(PIQUES[e.juste ? "juste" : etat.phase.choix === -1 ? "temps" : "faux"]); e.juste ? SONS.juste() : SONS.faux(); if (scene) scene.fete(e.p, e.juste); },
    async tour(e) { tourVu = e.p; fond(J(e.p).couleur, $(`#classement li[data-i="${e.p}"]`)); if (scene) { scene.etat(etat.joueurs); scene.actif(e.p); scene.vue(); } vues = etat.joueurs.map((j) => j.pos); hudLeger(); SONS.tour(); await annoncer(e.p, e.rejoue ? "Rejoue !" : "À toi, " + J(e.p).nom, e.rejoue ? `${J(e.p).nom} relance les dés.` : "", 1150); $("#des").innerHTML = ""; },
    async finale(e) { SONS.finale(); fond(J(e.p).couleur); $("#manches").innerHTML = $("#scene-finale").innerHTML = ""; aller("finale"); if (scene) { await scene.attendre(60); await scene.finale(e.p); } },
    etape(e) { fermer(); manches(e.i); return scene && scene.etape(e.p, e.i); },
    async echec(e) { const s0 = seance; fermer(); SONS.faux(); await annoncer(e.p, "Éjection !", `Retour ${etat.reglages.penalite} cases en arrière. La course reprend.`, 1900); if (s0 !== seance) return; aller("jeu"); if (scene) { scene.sortieFinale(); scene.adapter(); await scene.attendre(500); } },
    async victoire(e) { SONS.victoire(); if (scene) await scene.victoire(e.p); },
  };
  const hudLeger = () => { const o = occupe; occupe = true; hud(); occupe = o; };
  const animer = (e) => ANIM[e.t] && ANIM[e.t](e);

  /* ───── Chrono ───── */
  let chrono = null;
  function stopChrono() { if (chrono) clearInterval(chrono.h); chrono = null; }
  function lancerChrono(cle, duree, fini) {
    if (chrono && chrono.cle === cle) return; stopChrono(); if (!duree) return;
    chrono = { cle, duree, reste: duree, t: performance.now() };
    chrono.h = setInterval(() => { const t = performance.now(), d = (t - chrono.t) / 1000; chrono.t = t; if (!$("#modale").hidden || document.hidden || d > 2) return; const av = Math.ceil(chrono.reste); chrono.reste -= d; const ap = Math.ceil(chrono.reste); if (ap !== av && ap <= 5 && ap > 0) SONS.tic(ap <= 3); peindreChrono(); if (chrono.reste <= 0) { stopChrono(); fini(); } }, 100);
    peindreChrono();
  }
  function peindreChrono() { const c = $(".chrono"); if (!c || !chrono) return; c.style.setProperty("--r", Math.max(0, chrono.reste / chrono.duree)); c.firstElementChild.textContent = Math.max(0, Math.ceil(chrono.reste)); c.classList.toggle("presse", chrono.reste <= 5); }

  /* ───── Cartes ───── */
  let derniere = "";
  function fermer() { $("#panneau").hidden = true; $("#panneau").innerHTML = ""; $("#scene-finale").innerHTML = ""; derniere = ""; }
  function montrer(html, cle) {
    const dans = ecran === "finale" ? $("#scene-finale") : $("#panneau"); if (ecran !== "finale") dans.hidden = false; const meme = derniere === cle; derniere = cle; const y = dans.scrollTop; dans.innerHTML = html;
    if (meme) { const c = $(".carte", dans); if (c) c.style.animation = "none"; dans.scrollTop = y; } peindreChrono();
    const b = $("[data-auto]", dans); if (b) b.focus({ preventScroll: true });
    if (meme) { const v = $(".verdict", dans); if (v) v.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  }
  const tete = (i) => `<div class="tete">${portrait(J(i).couleur)}</div>`;
  const rond = (duree) => (duree ? `<div class="chrono" role="timer"><span></span></div>` : "<span></span>");
  const cible = (liste, action) => `<div class="cibles">${liste.map((i) => `<button class="${J(i).couleur}" data-act='${JSON.stringify(Object.assign({}, action, { cible: i }))}'>${tete(i)}${esc(J(i).nom)}<small>${J(i).pos ? "case " + J(i).pos : "au départ"}</small></button>`).join("")}</div>`;
  const autres = (i) => [1, 2, 3].map((k) => (i + k) % 4);
  function reponses(textes, vu) {
    return `<div class="reponses ${vu ? "vu" : ""}">${textes.map((t, i) => { const b = vu && vu.bonne === i, r = vu && !b && vu.choix === i; return `<button data-choix="${i}" ${vu ? "disabled" : `aria-pressed="${choix === i}"`} class="${b ? "bonne" : r ? "ratee" : ""}"><i>${"ABCD"[i]}</i><span>${esc(t)}</span>${b ? icone("oui") : r ? icone("non") : ""}</button>`; }).join("")}</div>`;
  }
  const puces = (c) => `<div class="puces"><span>${icone(c.cat)}${CATEGORIES[c.cat]}</span>${c.perso ? "<span>Question maison</span>" : ""}</div>`;
  const pluriel = (n) => `${n} case${n > 1 ? "s" : ""}`;
  const perso = (k, nom) => esc(PERSO[k].q.replace(/\b(de|que) \{nom\}/g, (_, m) => (/^[aeiouyàâéèêëîïôûh]/i.test(nom) ? m[0] === "d" ? "d'" : "qu'" : m + " ") + nom).replace(/\{nom\}/g, nom));

  function afficher() {
    const f = etat.phase; if (etat.finale) manches(etat.finale.i);
    const V = VUES[f.n]; if (V) V(f); else fermer();
    if (f.n === "lancer") { $("#b-des").disabled = false; }
  }

  const VUES = {
    piocher(f) {
      const q = J(f.qui), c = J(f.cible), fin = f.but === "finale";
      const enjeu = f.but === "zone" ? `<div class="enjeu"><span><b>Juste</b>${esc(c.nom)} garde sa place.</span><span><b>Faux</b>${esc(c.nom)} recule de ${f.enjeu}, ${esc(q.nom)} avance de ${f.enjeu}.</span></div>` : f.but === "revanche" ? `<div class="enjeu"><span><b>Juste</b>${esc(c.nom)} avance de 5 cases.</span><span><b>Faux</b>${esc(c.nom)} reste sur place.</span></div>` : "";
      montrer(`<div class="carte ${q.couleur}"><div class="dos">${tete(f.qui)}<h2>${esc(q.nom)} interroge ${esc(c.nom)}</h2><p>${fin ? `Épreuve ${etat.finale.i + 1} sur 3.` : f.but === "zone" ? `${esc(c.nom)} arrive sur une zone ${TEINTES[q.couleur].fem} de ${pluriel(f.enjeu)}.` : "Question revanche."} Prends l'appareil et lis la question à voix haute.</p>${enjeu}<button class="gros clair" data-auto data-act='{"t":"piocher"}'>Piocher une carte ${TEINTES[q.couleur].fem}</button></div></div>`, "pioche" + f.qui);
    },
    question(f) { carteQuestion(f, false); },
    verdict(f) { carteQuestion(f, true); },
    speciale(f) {
      const S = SPECIALES[f.s], j = J(f.p), txt = S.texte.replace("{prison}", etat.reglages.prison > 1 ? etat.reglages.prison + " tours" : "1 tour");
      const a = S.cible ? cible(autres(f.p), { t: "appliquer" }) : `<div class="actions">${S.refus ? `<button class="gros clair" data-act='{"t":"appliquer","refus":true}'>${S.refus}</button>` : ""}<button class="gros" data-auto data-act='{"t":"appliquer"}'>${S.bouton}</button></div>`;
      montrer(`<div class="carte special ${S.famille}"><div class="grand">${icone(f.s)}<h2>${S.nom}</h2></div><div class="corps"><p>${esc(j.nom)}, ${txt[0].toLowerCase() + txt.slice(1)}</p>${a}</div></div>`, "spe" + f.p + f.s);
    },
    duel(f) {
      const c = M.cartes[f.q], b = f.buzz !== null; if (b) lancerChrono("duel" + f.q, 12, () => { choix = null; jouer({ t: "repondre", choix: -1 }); });
      montrer(`<div class="carte ${J(b ? f.buzz : f.qui).couleur}"><div class="tete-carte">${tete(b ? f.buzz : f.qui)}<p>${b ? "A buzzé en premier" : "Duel, arbitré par"}<strong>${esc(J(b ? f.buzz : f.qui).nom)}</strong></p>${rond(b)}</div><div class="corps">${puces(c)}<p class="question">${esc(c.q)}</p>${reponses(f.ordre.map((i) => c.r[i]), b ? null : { bonne: -1 }).replace('reponses vu"', 'reponses"')}${b ? valider() : `<div class="buzzers">${[f.a, f.b].map((p, i) => `<button class="${J(p).couleur}" data-act='{"t":"buzzer","p":${p}}'>${tete(p)}${esc(J(p).nom)}<small>touche ${i ? "P" : "A"}</small></button>`).join("")}</div><button class="fin" data-act='{"t":"personne"}'>Personne ne sait</button>`}</div></div>`, "duel" + f.q);
    },
    duelFin(f) {
      stopChrono(); const c = M.cartes[f.q], g = f.perdant === null ? null : f.perdant === f.a ? f.b : f.a;
      montrer(`<div class="carte ${J(g === null ? f.qui : g).couleur}"><div class="tete-carte">${tete(g === null ? f.qui : g)}<p>${g === null ? "Match nul" : "Gagne le duel"}<strong>${g === null ? "Zéro partout" : esc(J(g).nom)}</strong></p><span></span></div><div class="corps">${puces(c)}<p class="question">${esc(c.q)}</p>${reponses(f.ordre.map((i) => c.r[i]), f)}<div class="verdict"><h3>${g === null ? "Personne ne bouge" : `${esc(J(f.perdant).nom)} recule de 3`}</h3>${c.e ? `<p class="expl">${esc(c.e)}</p>` : ""}</div>${suite()}</div></div>`, "duel" + f.q);
    },
    secret(f) {
      const q = J(f.qui); if (!passe) return montrer(`<div class="carte ${q.couleur}"><div class="dos">${tete(f.qui)}<h2>Passe l'appareil à ${esc(q.nom)}</h2><p>${esc(q.nom)} va répondre en secret. Les autres regardent le plafond.</p><button class="gros clair" data-auto data-passe>C'est moi, personne ne regarde</button></div></div>`, "secret0");
      montrer(`<div class="carte ${q.couleur}"><div class="tete-carte">${tete(f.qui)}<p>Réponds en secret<strong>${esc(q.nom)}</strong></p><span></span></div><div class="corps"><p class="question">${perso(f.k, q.nom)}</p>${reponses(PERSO[f.k].r)}${valider("Garder le secret")}</div></div>`, "secret1");
    },
    deviner(f) { passe = false; const p = J(f.p); montrer(`<div class="carte retourne ${p.couleur}"><div class="tete-carte">${tete(f.p)}<p>Rends l'appareil. À toi de deviner<strong>${esc(p.nom)}</strong></p><span></span></div><div class="corps"><p class="question">${perso(f.k, J(f.qui).nom)}</p>${reponses(PERSO[f.k].r)}${valider("C'est ma réponse")}</div></div>`, "deviner"); },
    devinerFin(f) { const p = J(f.p); montrer(`<div class="carte ${p.couleur}"><div class="tete-carte">${tete(f.p)}<p>${f.juste ? "Connaît par cœur" : "Ne connaît pas du tout"}<strong>${esc(J(f.qui).nom)}</strong></p><span></span></div><div class="corps"><p class="question">${perso(f.k, J(f.qui).nom)}</p>${reponses(PERSO[f.k].r, { bonne: f.secret, choix: f.choix })}<div class="verdict"><h3>${f.juste ? "Trouvé !" : "Raté !"}</h3><p>${f.juste ? `${esc(p.nom)} et ${esc(J(f.qui).nom)} avancent de 3 cases.` : `${esc(p.nom)} recule de 2 cases.`}</p></div>${suite()}</div></div>`, "deviner"); },
    gage(f) { const j = J(f.p); montrer(`<div class="carte ${j.couleur}"><div class="tete-carte">${tete(f.p)}<p>Gage pour<strong>${esc(j.nom)}</strong></p><span></span></div><div class="corps"><p class="question">${esc(GAGES[f.k].replace(/\{nom\}/g, j.nom))}</p><p>Les autres joueurs votent : c'est réussi ?</p><div class="actions"><button class="gros clair" data-act='{"t":"voter","ok":false}'>Raté, −2</button><button class="gros" data-act='{"t":"voter","ok":true}'>Réussi, +4</button></div></div></div>`, "gage"); },
    finale() {
      const F = etat.finale, p = J(F.p); $("#manches").innerHTML = "";
      montrer(`<div class="entree"><h2>Finale</h2><p>${esc(p.nom)} arrive au bout du parcours. Trois adversaires, trois questions : il faut un sans-faute pour gagner. Une seule erreur, et c'est ${pluriel(etat.reglages.penalite)} en arrière.</p><ol class="adversaires">${F.qui.map((i) => `<li class="${J(i).couleur}">${tete(i)}${esc(J(i).nom)}</li>`).join("")}</ol><button class="gros teinte ${p.couleur}" data-auto data-act='{"t":"suite"}'>Affronter les trois</button></div>`, "finale");
    },
    fin() {
      stopChrono(); const titres = ["Légende de la soirée", "Naze honorable", "Naze de compétition", "Naze en chef"], g = etat.gagnant, ordre = [g, ...M.classement(etat).filter((i) => i !== g)]; $("#manches").innerHTML = "";
      montrer(`<div class="podium"><h2>${esc(J(g).nom)} gagne !</h2><ol>${ordre.map((i, r) => { const s = J(i).stats, t = s.juste + s.faux; return `<li class="${J(i).couleur}"><span>${r + 1}</span>${tete(i)}<div><b>${esc(J(i).nom)}</b><small>${titres[r]}</small></div><div class="score">${s.juste}/${t}<br><small>bonnes réponses</small></div></li>`; }).join("")}</ol><div class="actions"><button class="gros clair" data-va="accueil">Accueil</button><button class="gros teinte ${J(g).couleur}" id="b-encore" data-auto>La revanche</button></div></div>`, "fin");
    },
  };
  const valider = (t = "Valider la réponse") => `<button class="gros" id="b-valider" ${choix === null ? "disabled" : ""}>${t}</button>`;
  const suite = (t = "Continuer") => `<button class="gros" data-auto data-act='{"t":"suite"}'>${t}</button>`;
  function carteQuestion(f, vu) {
    const c = M.cartes[f.q], q = J(f.qui), p = J(f.cible), D = etat.reglages.chrono; if (vu) stopChrono(); else lancerChrono("q" + f.q, D, () => { choix = null; jouer({ t: "repondre", choix: -1 }); });
    const effet = f.but === "zone" ? (f.juste ? `${esc(p.nom)} garde sa place.` : `${esc(p.nom)} recule de ${pluriel(f.enjeu)}, ${esc(q.nom)} avance de ${f.enjeu}.`) : f.but === "revanche" ? (f.juste ? `${esc(p.nom)} avance de 5 cases.` : `${esc(p.nom)} reste sur place.`) : f.juste ? (etat.finale.i === 2 ? "Troisième épreuve passée !" : `Encore ${2 - etat.finale.i} épreuve${etat.finale.i === 0 ? "s" : ""}.`) : `La finale s'arrête là : ${pluriel(etat.reglages.penalite)} en arrière.`;
    montrer(`<div class="carte retourne ${q.couleur}"><div class="tete-carte">${tete(f.qui)}<p>${esc(q.nom)} demande à<strong>${esc(p.nom)}</strong></p>${vu ? "<span></span>" : rond(D)}</div><div class="corps">${puces(c)}<p class="question">${esc(c.q)}</p>${reponses(f.ordre.map((i) => c.r[i]), vu ? f : null)}${vu ? `<div class="verdict"><h3>${f.juste ? "Juste !" : f.choix === -1 ? "Temps écoulé !" : "Raté !"}</h3><p>${esc(pique)} <b>${effet}</b></p>${c.e ? `<p class="expl">${esc(c.e)}</p>` : ""}</div>${suite()}` : valider()}</div></div>`, "q" + f.q);
  }
  function manches(i) { const F = etat.finale, f = etat.phase; if (!F || f.n === "finale") return; $("#manches").innerHTML = `<h2>${esc(J(F.p).nom)}, ${i}/3</h2><ol aria-label="Épreuves">${F.qui.map((q, k) => `<li class="${J(q).couleur} ${k < i ? "ok" : k === i ? "cours" : ""}">${portrait(J(q).couleur)}${k < i ? icone("oui") : ""}</li>`).join("")}</ol>`; }

  /* ───── Fenêtres : règles, réglages, questions maison, menu ───── */
  function ouvrir(titre, html, cl = "") { const m = $("#modale"); m.hidden = false; m.innerHTML = `<div class="fenetre ${cl}"><header><h2>${titre}</h2><button class="rond" data-ferme aria-label="Fermer">${icone("fermer")}</button></header><div>${html}</div></div>`; $("[data-ferme]", m).focus({ preventScroll: true }); }
  const caseLi = (id) => { const S = SPECIALES[id]; return `<li class="${S.famille}"><span>${icone(id)}</span><div><b>${S.nom}</b>${S.texte.replace("{prison}", reglages.prison > 1 ? reglages.prison + " tours" : "1 tour")}</div></li>`; };
  const FENETRES = {
    regles() {
      ouvrir("Règles du jeu", `<p>Fais le tour du plateau, monte jusqu'au centre et réussis la finale. Chaque joueur a sa couleur, son pion et son paquet de 50 questions.</p>
      <ol class="regle"><li><b>Lance les deux dés</b>Ton pion avance du total. Un seul lancer par tour.</li><li><b>Tu tombes sur une couleur adverse</b>Le joueur de cette couleur te pose une question de son paquet.</li><li><b>Bonne réponse</b>Tu gardes ta place, le tour est fini.</li><li><b>Mauvaise réponse</b>Tu recules d'autant de cases que la zone en compte (3, parfois 2 ou 4) et celui qui t'a interrogé avance d'autant.</li><li><b>Tu tombes sur ta couleur</b>Tu es chez toi : pas de question.</li><li><b>Tu tombes sur une case spéciale</b>Lis la carte et subis. Ou profite.</li></ol>
      <div><h3>La règle d'or</h3><p>Seule la case atteinte avec les dés s'active. Si une question, un échange ou un séisme te déplace, tu te poses sans déclencher la case d'arrivée.</p></div>
      <div><h3>La finale</h3><p>Le premier au centre n'a pas encore gagné. Il entre dans le stand de sa couleur et chacun des trois autres lui pose une question. Trois bonnes réponses : victoire. Une erreur : ${pluriel(reglages.penalite)} en arrière et la partie continue.</p></div>
      <div><h3>Les cases spéciales</h3><ul class="cases">${Object.keys(SPECIALES).map(caseLi).join("")}</ul></div>`);
    },
    parametres() {
      const g = (id, titre, l, aide) => `<div><fieldset class="choix" data-reglage="${id}"><legend>${titre}</legend>${l.map(([v, t]) => `<label><input type="radio" name="r-${id}" id="r-${id}-${v}" value="${v}" ${String(reglages[id]) === String(v) ? "checked" : ""}><span>${t}</span></label>`).join("")}</fieldset>${aide ? `<p style="margin-top:6px;font-size:15px">${aide}</p>` : ""}</div>`;
      ouvrir("Paramètres", g("penalite", "Recul après une finale ratée", [[5, "5 cases"], [10, "10 cases"], [15, "15 cases"], [20, "20 cases"]]) + g("chrono", "Temps pour répondre", [[0, "Sans limite"], [30, "30 s"], [45, "45 s"], [60, "60 s"]]) + g("prison", "Durée de la prison", [[1, "1 tour"], [2, "2 tours"]]) + g("vitesse", "Vitesse des animations", [[1, "Normale"], [1.7, "Rapide"]]) + g("camera", "La caméra suit les pions", [[true, "Oui"], [false, "Non"]]) + g("son", "Sons", [[true, "Oui"], [false, "Non"]]) + `<button class="fin" data-va="questions">Ajouter mes propres questions</button>`);
    },
    questions() {
      ouvrir("Mes questions", `<p>Ajoute des questions sur ta famille ou tes amis : elles se mélangent aux paquets. Elles sont gardées sur cet appareil seulement.</p>
      <form id="f-question" class="menu" style="display:grid;gap:12px"><div class="deux"><label class="champ">Paquet<select id="q-couleur">${COULEURS.map((c) => `<option value="${c}">${TEINTES[c].nom}</option>`).join("")}</select></label><label class="champ">Catégorie<select id="q-cat">${Object.entries(CATEGORIES).map(([k, n]) => `<option value="${k}" ${k === "culture" ? "selected" : ""}>${n}</option>`).join("")}</select></label></div>
      <label class="champ">Question<textarea id="q-texte" rows="2" maxlength="180" required></textarea></label>
      <div class="deux"><label class="champ">Bonne réponse<input id="q-r0" maxlength="80" required></label><label class="champ">Mauvaise réponse<input id="q-r1" maxlength="80" required></label><label class="champ">Mauvaise réponse (facultatif)<input id="q-r2" maxlength="80"></label><label class="champ">Mauvaise réponse (facultatif)<input id="q-r3" maxlength="80"></label></div>
      <label class="champ">Explication (facultatif)<input id="q-e" maxlength="160"></label><p id="q-info" class="alerte" hidden></p><button class="gros">Ajouter la question</button></form>
      <div><h3>${miennes.length ? `${miennes.length} question${miennes.length > 1 ? "s" : ""} ajoutée${miennes.length > 1 ? "s" : ""}` : "Aucune question ajoutée pour l'instant"}</h3><ul class="miennes">${miennes.map((x, i) => `<li class="${COULEURS.includes(x.c) ? x.c : "rouge"}"><span>${esc(x.q)}</span><button data-retire="${i}" aria-label="Retirer cette question">${icone("fermer")}</button></li>`).join("")}</ul></div>`);
    },
    menu() { ouvrir("Pause", `<button class="gros" data-ferme>Continuer la partie</button><button class="fin" data-va="regles">Règles du jeu</button><button class="fin" data-va="parametres">Paramètres</button><button class="fin" id="b-plein">Plein écran</button><button class="fin" data-va="accueil">Quitter vers l'accueil</button><p>La partie est sauvegardée à chaque action sur cet appareil. Tu la retrouveras à l'accueil.</p>`, "menu"); },
    journal() { ouvrir("Historique", `<ol class="journal">${lignesJournal()}</ol>`); },
  };
  function fermerModale() { $("#modale").hidden = true; $("#modale").innerHTML = ""; }
  function appliquerReglages() { memoire.ecrire("reglages", reglages); SONS.regler(reglages.son); $("#b-son").innerHTML = icone(reglages.son ? "son" : "muet"); if (scene) scene.regler(reglages); if (etat) for (const k of ["penalite", "chrono", "prison"]) etat.reglages[k] = reglages[k]; }
  function changerQuestions() { memoire.ecrire("questions", miennes); monterMoteur(); if (etat && etat.phase.n !== "fin") { const s = M.reprendre(etat); if (s) { etat = s; sauver(); } } FENETRES.questions(); }

  const m = $("#modale");
  m.addEventListener("click", (e) => { if (e.target === m || e.target.closest("[data-ferme]")) return fermerModale(); const r = e.target.closest("[data-retire]"); if (r) { const x = miennes[+r.dataset.retire]; if (etat && etat.phase.q && M.cartes[etat.phase.q] && M.cartes[etat.phase.q].q === x.q) return; miennes.splice(+r.dataset.retire, 1); changerQuestions(); } if (e.target.closest("#b-plein")) { const d = document; (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen ? d.documentElement.requestFullscreen() : Promise.reject()).catch(() => { e.target.textContent = "Plein écran indisponible ici"; }); } });
  m.addEventListener("change", (e) => { const f = e.target.closest("[data-reglage]"); if (!f) return; const v = e.target.value; reglages[f.dataset.reglage] = v === "true" ? true : v === "false" ? false : +v; appliquerReglages(); SONS.clic(); });
  m.addEventListener("submit", (e) => { e.preventDefault(); const v = (i) => $("#" + i).value.trim(), r = [0, 1, 2, 3].map((i) => v("q-r" + i)).filter(Boolean), dire = (t) => { const p = $("#q-info"); p.hidden = false; p.textContent = t; }; if (!v("q-texte") || !v("q-r0") || r.length < 2) return dire("Il faut une question, une bonne réponse et au moins une mauvaise."); if (new Set(r.map((x) => x.toLowerCase())).size !== r.length) return dire("Deux réponses sont identiques."); if (miennes.some((x) => x.q === v("q-texte"))) return dire("Cette question est déjà dans la liste."); miennes.push({ c: v("q-couleur"), k: v("q-cat"), q: v("q-texte"), r, e: v("q-e") }); SONS.juste(); changerQuestions(); });

  /* ───── Clics et clavier ───── */
  const ALLER = { accueil: versAccueil, preparation: versPreparation, reprendre: () => reprendre(), regles: FENETRES.regles, parametres: FENETRES.parametres, questions: FENETRES.questions };
  document.addEventListener("click", (e) => {
    SONS.reveiller(); const b = e.target.closest("button"); if (!b || b.disabled) return;
    if (b.dataset.va) { SONS.clic(); return ALLER[b.dataset.va](); }
    if (b.dataset.act) { if (occupe) return; const a = JSON.parse(b.dataset.act); return jouer(a); }
    if (b.dataset.passe !== undefined) { passe = true; choix = null; return afficher(); }
    if (b.dataset.choix !== undefined) return choisir(+b.dataset.choix);
    if (b.id === "b-valider") return confirmer();
    if (b.id === "b-des") return jouer({ t: "lancer" });
    if (b.id === "b-encore") return commencer(etat.joueurs.map((j) => ({ nom: j.nom, couleur: j.couleur })));
  });
  function choisir(i) { if (occupe) return; const f = etat.phase; if (!["question", "duel", "secret", "deviner"].includes(f.n) || (f.n === "duel" && f.buzz === null)) return; const l = $$(".reponses button"); if (!l[i]) return; choix = i; SONS.clic(); l.forEach((b, k) => b.setAttribute("aria-pressed", k === i)); $("#b-valider").disabled = false; }
  function confirmer() { if (choix === null || occupe) return; const n = etat.phase.n; jouer({ t: n === "secret" || n === "deviner" ? "choisir" : "repondre", choix }); }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !m.hidden) return fermerModale(); if (!m.hidden || !etat || (ecran !== "jeu" && ecran !== "finale") || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const f = etat.phase, k = e.key.toLowerCase(), surBouton = document.activeElement && document.activeElement.tagName === "BUTTON";
    if (f.n === "duel" && f.buzz === null) { if (k === "a") jouer({ t: "buzzer", p: f.a }); if (k === "p") jouer({ t: "buzzer", p: f.b }); return; }
    if (k === " " && f.n === "lancer" && !(surBouton && document.activeElement.id !== "b-des")) { e.preventDefault(); return jouer({ t: "lancer" }); }
    const n = "1234".indexOf(k); if (n >= 0 && k.length === 1) return choisir(n);
    if (k === "enter" && choix !== null && !(surBouton && !document.activeElement.dataset.choix)) { e.preventDefault(); confirmer(); }
  });
  $("#b-menu").addEventListener("click", FENETRES.menu); $("#b-journal").addEventListener("click", FENETRES.journal);
  $("#b-son").addEventListener("click", () => { reglages.son = !reglages.son; appliquerReglages(); SONS.clic(); });
  $("#b-vue").addEventListener("click", () => scene && scene.vue());
  $("#b-menu").innerHTML = icone("menu"); $("#b-vue").innerHTML = icone("vue"); $("#b-journal").innerHTML = icone("journal"); $("#b-retour").innerHTML = icone("recul");

  /* Toucher une case : ce qu'elle fait. */
  let tBulle;
  function infoCase(i) { if (occupe || ecran !== "jeu" || !$("#panneau").hidden) return; const c = etat.plateau[i]; $$(".bulle").forEach((x) => x.remove()); const d = document.createElement("div"); if (c.k === "spe") { const S = SPECIALES[c.s]; d.className = "bulle " + S.famille; d.innerHTML = `<span>${icone(c.s)}</span><div><b>${S.nom}</b>${S.texte.replace("{prison}", etat.reglages.prison > 1 ? etat.reglages.prison + " tours" : "1 tour")}</div>`; } else { const q = etat.joueurs.find((j) => j.couleur === c.c); d.className = "bulle " + c.c; d.innerHTML = `<span>${icone(c.c)}</span><div><b>Case ${i} : zone de ${esc(q.nom)}</b>${esc(q.nom)} pose la question. Une erreur coûte ${pluriel(c.n)}.</div>`; } document.body.append(d); clearTimeout(tBulle); tBulle = setTimeout(() => d.remove(), 3200); }

  /* ───── Démarrage ───── */
  function demarrer(chaud) {
    fond("jaune");
    const police = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('900 40px "Anybody"'), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve();
    police.catch(() => {}).then(() => {
      try { scene = creerScene($("#plateau"), SONS); scene.surCase(infoCase); $("#attente").remove(); }
      catch (e) { console.error(e); $("#attente").textContent = "Cet appareil n'affiche pas la 3D : la partie marche, mais sans le plateau animé."; }
      appliquerReglages(); caler();
      if (chaud && chaud.ecran && chaud.etat && chaud.ecran !== "accueil" && chaud.ecran !== "preparation" && reprendre(chaud.etat)) return;
      versAccueil(); if (chaud && chaud.ecran === "preparation") versPreparation();
    });
  }
  const chaud = window.claude && window.claude.hot; if (chaud && chaud.snapshot) chaud.snapshot(() => ({ ecran, etat }));
  if (chaud && chaud.ready) chaud.ready((d) => demarrer(d || {})); else demarrer((chaud && chaud.data) || {});
  window.__jeu = { etat: () => etat, occupe: () => occupe, scene: () => scene, moteur: () => M, poser: (f) => { f(etat); sauver(); ouvrirPartie(); } };
}
