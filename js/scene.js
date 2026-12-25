/* ============================================================================
   LE PLATEAU EN 3D (three.js r128)
   Ne connaît aucune règle : il montre l'état du jeu et anime les événements.
   ========================================================================== */
window.creerScene = function (hote, sons) {
  const T = THREE, { TEINTES, ICONES, FACES } = DESSINS;
  const COUL = ["rouge", "violet", "jaune", "bleu"];
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lin = (h) => new T.Color(h).convertSRGBToLinear();
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));

  const rendu = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  rendu.outputEncoding = T.sRGBEncoding; rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap;
  rendu.setClearColor(0, 0); hote.appendChild(rendu.domElement);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, .5, 200);

  /* ───── Lumière : un studio photo, avec reflets doux ───── */
  const boite = new T.Scene();
  boite.add(new T.Mesh(new T.BoxGeometry(30, 30, 30), new T.MeshBasicMaterial({ color: 0x55505f, side: T.BackSide })));
  const panneau = (x, y, z, l, h, v) => { const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ color: new T.Color(v, v, v), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); boite.add(m); };
  panneau(0, 14, -7, 12, 4, 5); panneau(-13, 6, 6, 4, 12, 2.4); panneau(13, 5, -4, 4, 10, 1.8);
  const pm = new T.PMREMGenerator(rendu); scene.environment = pm.fromScene(boite, .04).texture; pm.dispose();
  scene.add(new T.HemisphereLight(0xffffff, 0x8a7aa0, .4));
  const soleil = new T.DirectionalLight(0xfff8f0, .62); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .03; soleil.shadow.radius = 3;
  scene.add(soleil, soleil.target);

  const mat = (h, r = .34, plus) => new T.MeshStandardMaterial(Object.assign({ color: lin(h), roughness: r, metalness: 0, envMapIntensity: .5 }, plus));

  /* ───── Boucle, interpolations ───── */
  let vitesse = 1; const anims = new Set(); const lisse = (t) => t * t * (3 - 2 * t), sortie = (t) => 1 - Math.pow(1 - t, 3);
  function anime(ms, f, ease) {
    ms = calme ? Math.min(ms, 160) : ms / vitesse;
    return new Promise((ok) => { const a = { t0: performance.now(), ms, f, ease: ease || ((t) => t), ok }; anims.add(a); });
  }
  const attendre = (ms) => anime(ms, () => {});

  /* ───── Textures ───── */
  const imageSvg = (id, coul, taille = 128, marge = 0) => {
    const c = document.createElement("canvas"); c.width = c.height = taille; const tx = new T.CanvasTexture(c); tx.encoding = T.sRGBEncoding; tx.anisotropy = 8;
    const im = new Image(); im.onload = () => { c.getContext("2d").drawImage(im, marge, marge, taille - 2 * marge, taille - 2 * marge); tx.needsUpdate = true; };
    im.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="0 0 24 24" color="${coul}">${ICONES[id]}</svg>`);
    return tx;
  };
  const dessiner = (l, h, f) => { const c = document.createElement("canvas"); c.width = l; c.height = h; const x = c.getContext("2d"); f(x, l, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; };
  const damier = dessiner(256, 64, (x) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? "#17131f" : "#ffffff"; x.fillRect(i * 32, j * 32, 32, 32); } });
  const plan = (l, h, t, op = 1) => { const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };

  /* ───── Formes ───── */
  function carreRond(l, h, r) { const s = new T.Shape(), x = l / 2 - r, y = h / 2 - r; s.absarc(x, -y, r, -Math.PI / 2, 0); s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); return s; }
  function dalle(l, h, e, r, b = .05, seg = 5) { const g = new T.ExtrudeGeometry(carreRond(l - 2 * b, h - 2 * b, Math.max(.01, r - b)), { depth: Math.max(.001, e - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: seg }); g.translate(0, 0, b); g.rotateX(-Math.PI / 2); return g; } /* base en y=0, dessus en y=e */
  function cubeRond(s, r) { const g = new T.BoxGeometry(s, s, s, 7, 7, 7), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), i = new T.Vector3(), m = s / 2 - r; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); i.set(borne(v.x, -m, m), borne(v.y, -m, m), borne(v.z, -m, m)); v.sub(i).normalize(); n.setXYZ(k, v.x, v.y, v.z); v.multiplyScalar(r).add(i); p.setXYZ(k, v.x, v.y, v.z); } return g; }

  /* ═════════════════ PIONS : quatre bestioles ═════════════════ */
  const ENCRE = "#17131f";
  function creerPion(c) {
    const g = new T.Group(), corps = new T.Group(), M = mat(TEINTES[c].c, .28), F = mat(TEINTES[c].f, .35), N = mat(ENCRE, .3), B = mat("#ffffff", .25), Jn = mat("#ffc806", .3);
    const add = (geo, m, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.castShadow = true; corps.add(o); return o; };
    const S = new T.SphereGeometry(1, 28, 20), yeux = new T.Group();
    const oeil = (x, y, z, r, dx = 0, dy = 0) => { const o = new T.Group(); const a = new T.Mesh(S, B); a.scale.setScalar(r); const b = new T.Mesh(S, N); b.scale.set(r * .52, r * .52, r * .3); b.position.set(dx, dy, r * .82); o.add(a, b); o.position.set(x, y, z); yeux.add(o); };
    const socle = new T.Mesh(new T.CylinderGeometry(.4, .43, .09, 32), B); socle.position.y = .045; socle.castShadow = true; g.add(socle);
    if (c === "rouge") {
      add(S, M, 0, .5, 0, .39, .43, .36);
      const corne = new T.ConeGeometry(.1, .36, 16), Cr = mat("#fff0d2", .4); add(corne, Cr, -.29, .95, 0, 1, 1, 1, 0, 0, .42); add(corne, Cr, .29, .95, 0, 1, 1, 1, 0, 0, -.42);
      oeil(-.15, .6, .28, .115, .02, -.01); oeil(.15, .6, .28, .115, -.02, -.01);
      const s = new T.BoxGeometry(.24, .065, .09); add(s, N, -.16, .74, .33, 1, 1, 1, 0, 0, -.42); add(s, N, .16, .74, .33, 1, 1, 1, 0, 0, .42);
      add(new T.BoxGeometry(.24, .07, .05), N, 0, .37, .34); const d = new T.ConeGeometry(.032, .07, 4); add(d, B, -.06, .37, .37, 1, 1, 1, Math.PI); add(d, B, .06, .37, .37, 1, 1, 1, Math.PI);
    } else if (c === "violet") {
      add(S, M, 0, .5, 0, .34, .45, .33); oeil(0, .6, .22, .185, .01, .01);
      add(new T.CylinderGeometry(.4, .42, .05, 32), F, 0, .84, 0, 1, 1, 1, 0, 0, .06); add(new T.TorusGeometry(.27, .045, 10, 32), Jn, 0, .88, 0, 1, 1, 1, Math.PI / 2, .06);
      add(new T.ConeGeometry(.27, .6, 28), F, -.03, 1.14, 0, 1, 1, 1, 0, 0, .12); add(S, Jn, -.075, 1.46, 0, .07);
      add(new T.TorusGeometry(.08, .02, 8, 16, Math.PI), N, 0, .34, .315, 1, 1, 1, 0, 0, Math.PI);
    } else if (c === "jaune") {
      add(cubeRond(.72, .2), M, 0, .47, 0, 1, 1.02, .9);
      oeil(-.15, .62, .3, .15, .03, .03); oeil(.18, .58, .3, .095, -.01, -.01);
      const f = new T.CylinderGeometry(.022, .022, .2, 8), z = (x, k) => { add(f, N, x, .92, 0, 1, 1, 1, 0, 0, .5 * k); add(f, N, x - .0 * k, 1.05, 0, 1, 1, 1, 0, 0, -.5 * k); add(S, N, x + .06 * k, 1.17, 0, .06); }; z(-.17, 1); z(.17, -1);
      add(new T.BoxGeometry(.34, .035, .04), N, 0, .4, .325); add(S, mat("#ee2737", .3), .06, .33, .34, .075, .11, .035);
    } else {
      const pr = []; for (let i = 0; i <= 22; i++) { const t = i / 22, y = t * 1.02, r = t < .42 ? Math.sin((t / .42) * Math.PI / 2) * .39 : .39 * Math.pow(Math.max(0, Math.cos(((t - .42) / .58) * Math.PI / 2)), 1.25); pr.push(new T.Vector2(Math.max(.001, r), y)); }
      add(new T.LatheGeometry(pr, 32), M, 0, .07, 0);
      add(new T.TorusGeometry(.375, .045, 10, 36), N, 0, .57, 0, 1, 1, 1.3, Math.PI / 2);
      const t = new T.TorusGeometry(.125, .04, 10, 24); add(t, N, -.145, .58, .335); add(t, N, .145, .58, .335); oeil(-.145, .58, .26, .12, .015, 0); oeil(.145, .58, .26, .12, -.015, 0);
      add(S, N, 0, .34, .37, .045, .045, .03);
    }
    corps.add(yeux); g.add(corps);
    /* accessoires d'état */
    const cage = new T.Group(), fer = mat("#c9c5d4", .3, { metalness: .6 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, b = new T.Mesh(new T.CylinderGeometry(.025, .025, 1.5, 6), fer); b.position.set(Math.cos(a) * .5, .75, Math.sin(a) * .5); cage.add(b); } const tr = new T.Mesh(new T.TorusGeometry(.5, .045, 8, 28), fer); tr.rotation.x = Math.PI / 2; tr.position.y = 1.5; cage.add(tr); cage.visible = false;
    const bulle = new T.Mesh(new T.SphereGeometry(.75, 28, 20), new T.MeshStandardMaterial({ color: lin("#1fe0bb"), transparent: true, opacity: .26, roughness: .05, envMapIntensity: 1.6, depthWrite: false })); bulle.position.y = .62; bulle.visible = false;
    const cour = new T.Group(), or = mat("#ffc806", .18, { metalness: .55 }); const an = new T.Mesh(new T.CylinderGeometry(.24, .21, .13, 24, 1, true), or); an.material.side = T.DoubleSide; cour.add(an); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, k = new T.Mesh(new T.ConeGeometry(.065, .2, 8), or); k.position.set(Math.cos(a) * .225, .14, Math.sin(a) * .225); cour.add(k); } cour.visible = false;
    g.add(cage, bulle, cour);
    return { c, g, corps, yeux, cage, bulle, cour, k: 1, cap: 0, occupe: false, cligne: Math.random() * 4 };
  }
  const pions = COUL.map(creerPion), pion = Object.fromEntries(pions.map((p) => [p.c, p])); pions.forEach((p) => scene.add(p.g));
  const SOMMET = { rouge: 1.12, violet: 1.55, jaune: 1.25, bleu: 1.1 };
  const fleche = new T.Mesh(new T.ConeGeometry(.22, .38, 20), mat("#ffffff", .2)); fleche.rotation.x = Math.PI; fleche.castShadow = true; fleche.visible = false; scene.add(fleche);

  /* ═════════════════ PLATEAU ═════════════════ */
  let P = null; /* géométrie du plateau courant */
  const PAS = 1.55; /* distance entre deux tours de spirale */
  const puis = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  function spirale(A, B, L) { /* spirale aux coins arrondis, dans le sens des aiguilles d'une montre */
    const K = 2600, t0 = (101 * Math.PI) / 180, pts = [], arc = [0];
    for (let k = 0; k <= K; k++) { const u = k / K, th = t0 + 2 * Math.PI * L * u, r = PAS * L * u; pts.push([(A - r) * puis(Math.cos(th), .57), (B - r) * puis(Math.sin(th), .57)]); if (k) arc.push(arc[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); }
    return { pts, arc, total: arc[K] };
  }
  const surArc = (sp, s) => { s = borne(s, 0, sp.total); let a = 0, b = sp.arc.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (sp.arc[m] <= s) a = m; else b = m; } const t = (s - sp.arc[a]) / (sp.arc[b] - sp.arc[a] || 1), p = sp.pts[a], q = sp.pts[b]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };

  function construire(plateau, ratio) {
    if (P) { scene.remove(P.g); P.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.garde) o.material.dispose(); if (o.dispose && o.isInstancedMesh) o.dispose(); }); }
    const N = plateau.length - 1, g = new T.Group(), H = 1.05;
    /* 1. longueur : pas serré dans une zone, plus large entre deux groupes */
    const s = [0]; let long = .85; s[1] = long; for (let i = 2; i <= N; i++) { const a = plateau[i - 1], b = plateau[i], meme = a.k === "zone" && b.k === "zone" && a.z === b.z; long += i === N ? 1.32 : meme ? 1.03 : 1.17; s[i] = long; } long += .1;
    /* 2. dimensions : autant de tours que possible en gardant de la place au centre */
    let sp, A, B, L, hx, hz, ech, debout;
    for (L = 2.4; L >= .85; L -= .05) {
      let lo = 1, hi = 60; for (let k = 0; k < 30; k++) { B = (lo + hi) / 2; A = B * ratio; if (Math.min(A, B) - PAS * L < .3) { lo = B; continue; } spirale(A, B, L).total < long ? (lo = B) : (hi = B); }
      hx = A - PAS * L - .66; hz = B - PAS * L - .66;
      const couche = Math.min(hx / 5.3, hz / 1.5), droit = Math.min(hx / 2.12, hz / 3.75); debout = droit > couche; ech = Math.max(couche, droit);
      if (ech >= .9) break;
    }
    ech = Math.min(ech, 1.15); sp = spirale(A, B, L);
    const cellules = plateau.map((c, i) => { const [x, z] = surArc(sp, s[i]), [x1, z1] = surArc(sp, s[i] - .2), [x2, z2] = surArc(sp, s[i] + .2); return { x, z, y: .1 + (H * i) / N, a: Math.atan2(z2 - z1, x2 - x1), saut: 0, eclat: 0 }; });

    /* 3. socle */
    const table = new T.Mesh(dalle((A + 1.05) * 2, (B + 1.15) * 2, .62, 2.1, .14, 14), mat("#2a2234", .5)); table.position.y = -.62; table.receiveShadow = true; table.castShadow = true; g.add(table);
    table.name = 'decor'; const liseres = new T.Mesh(dalle((A + 1.22) * 2, (B + 1.32) * 2, .3, 2.25, .1, 14), mat("#ffffff", .3)); liseres.position.y = -.74; liseres.castShadow = true; liseres.name = 'decor'; g.add(liseres);
    const ombre = new T.Mesh(new T.PlaneGeometry(120, 120), new T.ShadowMaterial({ opacity: .26 })); ombre.rotation.x = -Math.PI / 2; ombre.position.y = -1.5; ombre.receiveShadow = true; g.add(ombre);

    /* 4. cases : une seule instance par forme, donc fluide même sur téléphone */
    const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), W = new T.Vector3(), Y = .2;
    const corps = new T.InstancedMesh(dalle(.95, .95, Y, .22, .055), mat("#ffffff", .3), N), pieds = new T.InstancedMesh(dalle(1.01, 1.01, 1, .24, .02), mat("#ffffff", .55), N);
    corps.castShadow = corps.receiveShadow = pieds.receiveShadow = pieds.castShadow = true;
    const motifs = {}; const motif = (cle, tx, taille, op) => motifs[cle] || (motifs[cle] = { tx, taille, op, l: [] });
    for (let i = 1; i < N; i++) {
      const c = plateau[i], k = cellules[i]; let fond, pied;
      if (c.k === "zone") { fond = TEINTES[c.c].c; pied = TEINTES[c.c].f; k.m = motif(c.c, () => imageSvg(c.c, c.c === "jaune" ? "#a86c00" : "#ffffff"), .52, c.c === "jaune" ? .75 : .8); }
      else { const f = DESSINS.FAMILLES[RMBN.SPECIALES[c.s].famille]; fond = f.fond; pied = RMBN.SPECIALES[c.s].famille === "piege" ? "#ffffff" : RMBN.SPECIALES[c.s].famille === "cadeau" ? "#b9b2c6" : "#0d8f77"; k.m = motif("s_" + c.s, () => imageSvg(c.s, f.trait), .68, 1); }
      k.fond = lin(fond); k.mi = k.m.l.push(i) - 1;
      M4.compose(V.set(k.x, -.02, k.z), Q.setFromEuler(E.set(0, -k.a, 0)), W.set(1, k.y + .03, 1)); pieds.setMatrixAt(i - 1, M4); pieds.setColorAt(i - 1, lin(pied));
    }
    pieds.setMatrixAt(N - 1, M4.makeScale(0, 0, 0)); corps.setMatrixAt(N - 1, M4);
    for (const m of Object.values(motifs)) { const geo = new T.PlaneGeometry(m.taille, m.taille); geo.rotateX(-Math.PI / 2); m.mesh = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ map: m.tx(), transparent: true, opacity: m.op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), m.l.length); m.mesh.frustumCulled = false; g.add(m.mesh); }
    const blanc = new T.Color(1, 1, 1), tmp = new T.Color();
    const maj = (i) => { const k = cellules[i]; M4.compose(V.set(k.x, k.y + k.saut, k.z), Q.setFromEuler(E.set(0, -k.a, 0)), W.set(1, 1, 1)); corps.setMatrixAt(i - 1, M4); corps.setColorAt(i - 1, tmp.copy(k.fond).lerp(blanc, k.eclat)); corps.instanceMatrix.needsUpdate = true; corps.instanceColor.needsUpdate = true; M4.compose(V.set(k.x, k.y + k.saut + Y + .008, k.z), Q.identity(), W.set(1, 1, 1)); k.m.mesh.setMatrixAt(k.mi, M4); k.m.mesh.instanceMatrix.needsUpdate = true; };
    for (let i = 1; i < N; i++) maj(i);
    corps.frustumCulled = pieds.frustumCulled = false; g.add(corps, pieds);

    /* 5. l'entrepôt de départ */
    const dep = new T.Group(), [sx, sz] = surArc(sp, 0); const lx = 3.7, ox = sx + .35 + lx / 2;
    dep.position.set(ox, 0, sz + .04);
    const sol = new T.Mesh(dalle(lx, 1.85, .24, .25, .05), mat("#ffffff", .4)); sol.receiveShadow = sol.castShadow = true; dep.add(sol);
    const ligne = plan(1.7, .42, damier); ligne.rotation.z = Math.PI / 2; ligne.position.set(-lx / 2 + .3, .25, 0); dep.add(ligne);
    const plots = {}; [["rouge", -.8, -.28], ["bleu", .42, -.28], ["jaune", -.2, .46], ["violet", 1.02, .46]].forEach(([c, x, z]) => { const a = new T.Mesh(new T.CylinderGeometry(.46, .46, .04, 32), mat(TEINTES[c].c, .4)); a.position.set(x + .25, .25, z); a.receiveShadow = true; dep.add(a); plots[c] = { x: ox + x + .25, y: .27, z: sz + .04 + z }; });
    const mur = new T.Mesh(dalle(lx, .14, .62, .06, .02), mat("#17131f", .45)); mur.position.set(0, .2, -.88); mur.castShadow = true; dep.add(mur);
    const enseigne = dessiner(1024, 200, (x, l, h) => { x.fillStyle = "#17131f"; x.fillRect(0, 0, l, h); COUL.forEach((c, i) => { x.fillStyle = TEINTES[c].c; const k = i < 2 ? i * 74 : l - 148 + (i - 2) * 74; x.fillRect(k, 0, 74, h); }); x.fillStyle = "#fff"; x.font = `900 132px Anybody, "Arial Black", sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("DÉPART", l / 2, h / 2 + 12, l - 340); });
    const toit = new T.Group(); toit.position.set(0, .98, -.82); toit.rotation.x = .62; const planche = new T.Mesh(dalle(lx + .1, .78, .09, .08, .02), mat("#17131f", .4)); planche.castShadow = true; toit.add(planche); const ens = plan(lx - .04, .7, enseigne); ens.position.y = .096; toit.add(ens); dep.add(toit);
    dep.name = 'decor'; ombre.name = 'ombre'; g.add(dep);

    /* 6. arrivée et esplanade centrale */
    const fin = cellules[N], tuile = new T.Mesh(dalle(1.3, 1.3, fin.y + .2, .22, .05), mat("#ffffff", .3)); tuile.position.set(fin.x, 0, fin.z); tuile.rotation.y = -fin.a; tuile.castShadow = tuile.receiveShadow = true; g.add(tuile);
    const da = plan(1.12, 1.12, dessiner(128, 128, (x) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? "#17131f" : "#ffffff"; x.fillRect(i * 32, j * 32, 32, 32); } })); da.position.set(fin.x, fin.y + .212, fin.z); da.rotation.z = -fin.a; g.add(da);
    const hc = H * .82, place = new T.Mesh(dalle(hx * 2 + .1, hz * 2 + .1, hc, .9, .08, 10), mat("#3a3048", .5)); place.receiveShadow = place.castShadow = true; place.name = 'decor'; g.add(place);
    const rosace = plan(Math.min(hx, hz, 2.3) * 1.7, Math.min(hx, hz, 2.3) * 1.7, dessiner(512, 512, (x) => { COUL.forEach((c, i) => { x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, 250, (i * Math.PI) / 2 + .06, ((i + 1) * Math.PI) / 2 - .06); x.fillStyle = TEINTES[c].c; x.fill(); }); x.beginPath(); x.arc(256, 256, 190, 0, 7); x.fillStyle = "#3a3048"; x.fill(); x.beginPath(); x.arc(256, 256, 160, 0, 7); x.fillStyle = "#2a2234"; x.fill(); })); rosace.position.y = hc + .01; rosace.name = 'decor'; g.add(rosace);

    /* 7. les quatre stands de finale : 3 compartiments, un par adversaire */
    const stands = {}, lS = 3.95, pS = 1.2, ordreS = debout ? [["rouge", 0, -1, -1], ["violet", 0, -1, 1], ["jaune", 0, 1, -1], ["bleu", 0, 1, 1]] : [["rouge", -1, 0, -1], ["violet", -1, 0, 1], ["jaune", 1, 0, -1], ["bleu", 1, 0, 1]];
    for (const [c, ax, az, r] of ordreS) {
      const st = new T.Group(), X = ax * (hx - (lS / 2 + .12) * ech), Z = az * (hz - (pS + .2) * ech) + r * (pS / 2 + .08) * ech; st.position.set(X, hc, Z); st.scale.setScalar(ech);
      const bac = new T.Mesh(dalle(lS, pS, .3, .26, .06), mat(TEINTES[c].c, .3)); bac.castShadow = bac.receiveShadow = true; st.add(bac);
      const adv = COUL.filter((x) => x !== c), puits = [];
      adv.forEach((a, i) => { const x = -1.12 + i * 1.16; const f = new T.Mesh(dalle(1.0, .92, .05, .18, .02), mat(TEINTES[c].f, .5, { emissive: new T.Color(0, 0, 0) })); f.position.set(x, .285, 0); f.receiveShadow = true; st.add(f); const e = plan(.56, .56, imageSvg(a, TEINTES[a].c)); e.position.set(x, .345, 0); st.add(e); puits.push({ x, f }); });
      const tro = new T.Group(), or = mat("#ffc806", .2, { metalness: .5 }); [[new T.CylinderGeometry(.1, .13, .08, 20), .04], [new T.CylinderGeometry(.03, .03, .16, 10), .15], [new T.CylinderGeometry(.14, .05, .2, 20), .32]].forEach(([q, y]) => { const m = new T.Mesh(q, or); m.position.y = y; m.castShadow = true; tro.add(m); }); tro.position.set(1.79, .3, 0); tro.scale.setScalar(1.05); st.add(tro);
      st.name = 'decor'; g.add(st);
      stands[c] = { g: st, puits, entree: new T.Vector3(X - 1.78 * ech, hc + .3 * ech, Z), etape: (i) => new T.Vector3(X + (-1.12 + i * 1.16) * ech, hc + .34 * ech, Z), centre: new T.Vector3(X, hc, Z) };
    }
    scene.add(g);
    P = { g, N, cellules, A, B, H, hc, hx, hz, ech, ratio, plots, stands, maj, corps, plateau, Y };
    /* lumière ajustée à la taille du plateau */
    const R = Math.max(A, B) + 2.5; soleil.position.set(-R * .55, R * 1.7, R * .75); const o = soleil.shadow.camera; o.left = o.bottom = -R * 1.25; o.right = o.top = R * 1.25; o.near = .1; o.far = R * 4.5; o.updateProjectionMatrix();
  }

  /* ═════════════════ POSITION DES PIONS ═════════════════ */
  let J = [], finaleEn = null, actif = -1; /* J : [{couleur, pos}] */
  function base(pos, couleur) {
    if (pos <= 0) { const p = P.plots[couleur]; return new T.Vector3(p.x, p.y, p.z); }
    const k = P.cellules[pos]; return new T.Vector3(k.x, k.y + P.Y + (pos === P.N ? .01 : 0), k.z);
  }
  function emplacement(i) { /* plusieurs pions sur une case : on se serre */
    const j = J[i]; if (finaleEn && finaleEn.p === i) return { v: finaleEn.i ? P.stands[j.couleur].etape(finaleEn.i - 1) : P.stands[j.couleur].entree.clone(), k: .9 * P.ech };
    const v = base(j.pos, j.couleur); if (j.pos <= 0) return { v, k: .84 };
    const la = J.map((x, n) => n).filter((n) => J[n].pos === j.pos && !(finaleEn && finaleEn.p === n)), n = la.length, r = la.indexOf(i);
    if (n === 1) return { v, k: 1 };
    const d = n === 2 ? [[-.25, 0], [.25, 0]] : [[-.25, -.24], [.25, -.24], [-.25, .24], [.25, .24]]; v.x += d[r][0]; v.z += d[r][1]; return { v, k: n === 2 ? .74 : .66 };
  }
  function ranger(immediat) {
    return Promise.all(J.map((j, i) => { const p = pion[j.couleur], e = emplacement(i), a = p.g.position.clone(), k0 = p.k; if (immediat) { p.g.position.copy(e.v); p.k = e.k; return; } if (a.distanceTo(e.v) < .01 && Math.abs(k0 - e.k) < .01) return; return anime(220, (t) => { p.g.position.lerpVectors(a, e.v, t); p.k = k0 + (e.k - k0) * t; }, lisse); }));
  }
  function accessoires() { J.forEach((j) => { const p = pion[j.couleur]; p.cage.visible = !!(j.bloque && j.bloque.type === "prison"); p.bulle.visible = !!j.bouclier; }); }

  function pulser(i, force = 1, retard = 0) { if (!P || i < 1 || i >= P.N) return; const k = P.cellules[i]; setTimeout(() => anime(380, (t) => { k.eclat = Math.sin(t * Math.PI) * .6 * force; k.saut = Math.sin(t * Math.PI) * .16 * force; P.maj(i); }), retard); }
  async function bond(p, de, a, ms, h, k1) {
    const k0 = p.k, dx = a.x - de.x, dz = a.z - de.z, cap = Math.hypot(dx, dz) > .05 ? Math.atan2(dx, dz) : 0;
    p.capVoulu = cap * .55; await anime(ms, (t) => { p.g.position.lerpVectors(de, a, t); p.g.position.y += Math.sin(t * Math.PI) * h; p.ecrase = t < .15 ? -t : t > .85 ? (1 - t) * -1 : .12 * Math.sin(t * Math.PI); p.k = k0 + (k1 - k0) * t; }); p.ecrase = 0; p.tasse = 1;
  }
  async function trajet({ p: i, de, a, mode }) {
    const j = J[i], p = pion[j.couleur]; p.occupe = true; j.pos = a; const but = emplacement(i);
    if (mode === "vol") { sons.envol(); const d = p.g.position.clone(); await anime(950, (t) => { p.g.position.lerpVectors(d, but.v, lisse(t)); p.g.position.y += Math.sin(t * Math.PI) * 3.4; p.vrille = t * Math.PI * 4; p.k += (but.k - p.k) * t; }); p.vrille = 0; p.tasse = 1.4; pulser(a, 1); onde(but.v, j.couleur); }
    else {
      const s = Math.sign(a - de), n = Math.abs(a - de), ms = n > 8 ? 165 : 200; let ici = p.g.position.clone();
      for (let k = 1; k <= n; k++) { const c = de + s * k, fin = k === n, v = fin ? but.v : base(c, j.couleur); await bond(p, ici, v, ms, s > 0 ? .55 : .3, fin ? but.k : 1); s > 0 ? sons.pas(k - 1) : sons.recul(k - 1); pulser(c, fin ? 1.3 : .7); ici = v.clone(); }
      onde(but.v, j.couleur);
    }
    p.capVoulu = 0; p.occupe = false;
  }
  async function bouger(liste) {
    suivre(liste.length === 1 ? { pion: J[liste[0].p].couleur } : { pions: liste.map((m) => J[m.p].couleur) });
    if (liste.length > 1) { liste.forEach((m) => (J[m.p].pos = m.a)); }
    await Promise.all(liste.map(trajet)); await ranger(); await attendre(260);
  }

  /* ───── Effets : onde de choc et confettis ───── */
  function onde(v, couleur, grand) { const m = new T.Mesh(new T.RingGeometry(.82, 1, 48), new T.MeshBasicMaterial({ color: lin(couleur ? TEINTES[couleur].c : "#ffffff"), transparent: true, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.copy(v); m.position.y += .06; scene.add(m); anime(grand ? 900 : 480, (t) => { m.scale.setScalar(.35 + sortie(t) * (grand ? 4.5 : 1)); m.material.opacity = 1 - t; }).then(() => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }); }
  const NC = 260, conf = new T.InstancedMesh(new T.PlaneGeometry(.17, .1), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .5 }), NC), grains = []; conf.frustumCulled = false; conf.visible = false; scene.add(conf);
  const cM = new T.Matrix4(), cQ = new T.Quaternion(), cE = new T.Euler(), cS = new T.Vector3(1, 1, 1); let cI = 0;
  for (let i = 0; i < NC; i++) { grains.push({ v: new T.Vector3(0, -50, 0), d: new T.Vector3(), r: [0, 0, 0], w: [0, 0, 0], vie: 0 }); conf.setMatrixAt(i, cM.makeTranslation(0, -50, 0)); conf.setColorAt(i, new T.Color(1, 1, 1)); }
  function confettis(v, n = 40, couleurs = COUL, force = 1) { if (calme) return; conf.visible = true; for (let k = 0; k < n; k++) { const g = grains[cI]; g.v.copy(v); const a = Math.random() * 6.283, r = (.6 + Math.random() * 2) * force; g.d.set(Math.cos(a) * r, (3.5 + Math.random() * 3.5) * Math.sqrt(force), Math.sin(a) * r); g.r = [Math.random() * 6, Math.random() * 6, 0]; g.w = [Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 8 - 4]; g.vie = 1.8 + Math.random(); conf.setColorAt(cI, lin(couleurs[0][0] === "#" ? couleurs[k % couleurs.length] : TEINTES[couleurs[k % couleurs.length]].c)); cI = (cI + 1) % NC; } conf.instanceColor.needsUpdate = true; }

  /* ═════════════════ DÉS ═════════════════ */
  const ORD = [2, 5, 1, 6, 3, 4]; /* faces +x −x +y −y +z −z : les opposées font 7 */
  const matDe = ORD.map((v) => new T.MeshStandardMaterial({ roughness: .22, envMapIntensity: .8, map: dessiner(128, 128, (x) => { x.fillStyle = "#ffffff"; x.fillRect(0, 0, 128, 128); x.fillStyle = v === 1 ? "#ee2737" : ENCRE; for (const [a, b] of FACES[v]) { x.beginPath(); x.arc(32 + a * 32, 32 + b * 32, v === 1 ? 19 : 13.5, 0, 7); x.fill(); } }) }));
  const NORM = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((a) => new T.Vector3(...a)), geoDe = cubeRond(1, .17);
  const des = [0, 1].map(() => { const m = new T.Mesh(geoDe, matDe); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  async function lancer(vals) {
    suivre({ des: true }); const parPx = (2 * cam.b.d * Math.tan((camera.fov * Math.PI) / 360)) / H_, t = borne(92 * parPx, .95, 2.5), H = new T.Vector3(0, 1, 0);
    await Promise.all(vals.map(async (v, i) => {
      const m = des[i]; m.visible = true; m.scale.setScalar(t);
      const cote = vals.length === 1 ? 0 : i ? 1 : -1, fin = new T.Vector3(cote * t * .72, P.hc + t / 2 + .3, cote * t * .1 + .2), debut = new T.Vector3(fin.x + P.A * .9 + Math.random() * 2, fin.y + 5, fin.z + P.B * .55);
      const qF = new T.Quaternion().setFromUnitVectors(NORM[ORD.indexOf(v)], H); qF.premultiply(new T.Quaternion().setFromAxisAngle(H, (Math.random() - .5) * .9));
      const axe = new T.Vector3(Math.random() - .5, Math.random() * .4, -1).normalize(), tours = (3 + Math.floor(Math.random() * 2)) * Math.PI * 2, q = new T.Quaternion(), duree = 1250 + i * 130; let coups = 0; const seuils = [.42, .68, .86];
      await anime(duree, (u) => { const e = 1 - Math.pow(1 - u, 2.1); m.position.lerpVectors(debut, fin, e); let h; if (u < .42) h = 5 * (1 - Math.pow(u / .42, 2)); else if (u < .68) h = 1.7 * Math.sin(((u - .42) / .26) * Math.PI); else if (u < .86) h = .6 * Math.sin(((u - .68) / .18) * Math.PI); else h = .12 * Math.sin(((u - .86) / .14) * Math.PI); m.position.y = fin.y + h * t * .8; q.setFromAxisAngle(axe, tours * Math.pow(1 - u, 1.7)); m.quaternion.copy(q).multiply(qF); while (coups < 3 && u >= seuils[coups]) sons.rebond(1 - coups++ * .3); });
    }));
    await anime(260, (u) => vals.forEach((_, i) => des[i].scale.setScalar(t * (1 + Math.sin(u * Math.PI) * .16)))); await attendre(480);
  }
  function rangerDes() { const s = des.map((d) => d.scale.x); return anime(200, (t) => des.forEach((d, i) => d.scale.setScalar(Math.max(.001, s[i] * (1 - t))))).then(() => des.forEach((d) => (d.visible = false))); }

  /* ═════════════════ CAMÉRA ═════════════════ */
  let toile = [0, 0, 1, 1], L_ = 1, H_ = 1, mode = "vue", autoSuivi = true, secousse = 0; const usager = { az: 0, el: 0, z: 1 };
  const cam = { a: { x: 0, y: 0, z: 0, d: 30, az: 0, el: 1, sx: 0, sy: 0 }, b: { x: 0, y: 0, z: 0, d: 30, az: 0, el: 1, sx: 0, sy: 0 }, v: null };
  const placerCam = (c) => { const e = borne(c.el, .15, 1.45); camera.position.set(c.x + c.d * Math.sin(c.az) * Math.cos(e), c.y + c.d * Math.sin(e), c.z + c.d * Math.cos(c.az) * Math.cos(e)); camera.lookAt(c.x, c.y, c.z); };
  function cadrer() { /* distance minimale montrant tout le plateau */
    const el = L_ / H_ < .85 ? 1.06 : .96, X = P.A + 1.2, Z = P.B + 1.3, c = { x: 0, y: .4, z: 0, az: 0, el, d: 30, sx: 0, sy: 0 }, v = new T.Vector3(); camera.aspect = L_ / H_; camera.clearViewOffset(); camera.updateProjectionMatrix();
    const b = () => { placerCam(c); camera.updateMatrixWorld(); let x = 0, y0 = 9, y1 = -9; for (const [px, py, pz] of [[-X, -.5, Z], [X, -.5, Z], [-X, .4, -Z], [X, .4, -Z], [-X, 1.6, -Z + 2], [X, 1.6, -Z + 2], [0, 2.2, -Z + .8]]) { v.set(px, py, pz).project(camera); x = Math.max(x, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } return [x, y0, y1]; };
    let lo = 6, hi = 120; for (let k = 0; k < 26; k++) { c.d = (lo + hi) / 2; for (let n = 0; n < 3; n++) { const [, y0, y1] = b(); c.z -= (((y0 + y1) / 2) * c.d * Math.tan((camera.fov * Math.PI) / 360)) / Math.sin(el); } const [x, y0, y1] = b(); Math.max(x, (y1 - y0) / 2) > .975 ? (lo = c.d) : (hi = c.d); }
    cam.v = c;
  }
  function viser(o) { Object.assign(cam.b, cam.v, { sx: 0, sy: 0 }, o); }
  function suivre(o) {
    if (!P || mode === "finale" || mode === "accueil") return;
    usager.az = usager.el = 0; usager.z = 1;
    if (!o || !autoSuivi) { mode = "vue"; cam.suivi = null; return viser({}); }
    if (o.des) { mode = "vue"; cam.suivi = null; return viser({ d: cam.v.d * .86, z: cam.v.z * .6 }); }
    mode = "suivi"; cam.suivi = o.pion ? [o.pion] : o.pions;
  }
  function majSuivi() { const v = cam.suivi.map((c) => pion[c].g.position); const x0 = Math.min(...v.map((a) => a.x)), x1 = Math.max(...v.map((a) => a.x)), z0 = Math.min(...v.map((a) => a.z)), z1 = Math.max(...v.map((a) => a.z)), f = Math.max((x1 - x0) / (2 * P.A), (z1 - z0) / (2 * P.B)); const k = borne(.5 + f * .55, .5, 1), m = 1 - (k - .5) * 1.4; viser({ x: ((x0 + x1) / 2) * m, y: .8, z: ((z0 + z1) / 2) * m + cam.v.z * (1 - m), d: cam.v.d * k }); }

  /* ───── Gestes : tourner, zoomer, toucher une case ───── */
  const doigts = new Map(); let ecart = 0, glisse = 0, surCase = null; const el = rendu.domElement; el.style.touchAction = "none";
  el.addEventListener("pointerdown", (e) => { doigts.set(e.pointerId, [e.clientX, e.clientY]); glisse = 0; if (doigts.size === 2) { const [a, b] = [...doigts.values()]; ecart = Math.hypot(a[0] - b[0], a[1] - b[1]); } try { el.setPointerCapture(e.pointerId); } catch (_) {} });
  el.addEventListener("pointermove", (e) => { const d = doigts.get(e.pointerId); if (!d || mode === "accueil" || mode === "finale") return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; glisse += Math.abs(dx) + Math.abs(dy); doigts.set(e.pointerId, [e.clientX, e.clientY]); if (doigts.size === 1) { usager.az = borne(usager.az - dx * .005, -.7, .7); usager.el = borne(usager.el + dy * .004, -.45, .4); } else { const [a, b] = [...doigts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) usager.z = borne((usager.z * ecart) / n, .35, 1.25); ecart = n; } });
  const rayon = new T.Raycaster();
  const lever = (e) => { const tape = doigts.has(e.pointerId) && doigts.size === 1 && glisse < 9; doigts.delete(e.pointerId); ecart = 0; if (!tape || !P || !surCase || e.type !== "pointerup" || mode === "accueil") return; const r = el.getBoundingClientRect(); rayon.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); const h = rayon.intersectObject(P.corps)[0]; if (h) { pulser(h.instanceId + 1); surCase(h.instanceId + 1); } };
  el.addEventListener("pointerup", lever); el.addEventListener("pointercancel", lever);
  el.addEventListener("wheel", (e) => { if (mode === "accueil" || mode === "finale") return; e.preventDefault(); usager.z = borne(usager.z * (1 + e.deltaY * .0011), .35, 1.25); }, { passive: false });

  /* ═════════════════ ACCUEIL : la course-poursuite ═════════════════ */
  let accueil = null;
  function poursuite(t) {
    const f = t / 430 + 9, N = P.N - 1; const pos = (u) => { const i = Math.floor(u), k = u - i, a = base(1 + (i % N), "rouge"), b = base(1 + ((i + 1) % N), "rouge"); const s = borne((k - .12) / .76, 0, 1); const v = a.clone().lerp(b, s); v.y += Math.sin(s * Math.PI) * .5; return [v, Math.atan2(b.x - a.x, b.z - a.z), s]; };
    ["bleu", "rouge", "jaune", "violet"].forEach((c, n) => { const p = pion[c], [v, cap, s] = pos(f - n * 1.52 - (n ? .7 : 0)); p.g.position.copy(v); let d = cap - p.cap; d = Math.atan2(Math.sin(d), Math.cos(d)); p.cap += d * .25; p.g.rotation.y = p.cap; p.k = 1.06; p.ecrase = s > 0 && s < 1 ? .1 * Math.sin(s * Math.PI) : 0; });
    const [m, cap] = pos(f - 2.6), [av] = pos(f + 5), dir = Math.atan2(av.x - m.x, av.z - m.z); let d = dir - accueil.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); accueil.dir += d * .03;
    const large = L_ / H_ > 1.05; Object.assign(cam.b, { x: m.x, y: m.y + .5, z: m.z, d: large ? 11 : 12.5 * Math.max(1, .8 / (L_ / H_)), az: accueil.dir + .62, el: .5, sx: 0, sy: 0 });
  }

  /* ═════════════════ BOUCLE ═════════════════ */
  let avant = performance.now(), dernier = 0;
  function image(t) {
    requestAnimationFrame(image); if (!P || document.hidden) { avant = t; return; }
    const repos = !anims.size && mode === "vue" && !doigts.size; if (repos && t - dernier < 30) return; dernier = t;
    const dt = Math.min(.2, (t - avant) / 1000); avant = t;
    for (const a of [...anims]) { const u = borne((t - a.t0) / a.ms, 0, 1); a.f(a.ease(u), u); if (u >= 1) { anims.delete(a); a.ok(); } }
    if (accueil) poursuite(t - accueil.t0); else if (mode === "suivi" && cam.suivi) majSuivi(); else if (mode === "finale" && finaleEn && finaleEn.gagne) cam.b.az += dt * .35;
    const k = 1 - Math.exp(-dt * (accueil ? 4 : 5.5)); for (const c of Object.keys(cam.a)) if (cam.b[c] !== undefined) cam.a[c] += (cam.b[c] - cam.a[c]) * k;
    const c = Object.assign({}, cam.a); if (mode !== "accueil" && mode !== "finale") { c.az += usager.az; c.el += usager.el; c.d *= usager.z; }
    if (secousse > 0) { secousse -= dt; c.x += (Math.random() - .5) * .5 * secousse; c.z += (Math.random() - .5) * .5 * secousse; }
    placerCam(c); camera.setViewOffset(L_, H_, -c.sx * L_ - toile[0], -c.sy * H_ - toile[1], toile[2], toile[3]);
    pions.forEach((p, i) => { p.tasse = Math.max(0, (p.tasse || 0) - dt * 5); const e = (p.ecrase || 0) - p.tasse * .16, souffle = p.occupe || accueil ? 0 : Math.sin(t / 420 + i) * .015; p.corps.scale.set(1 - (e + souffle) * .6, 1 + e + souffle, 1 - (e + souffle) * .6); p.g.scale.setScalar(p.k); if (!accueil) { let d = (p.capVoulu || 0) - p.cap; p.cap += d * Math.min(1, dt * 14); p.g.rotation.y = p.cap + (p.vrille || 0) + (p.occupe ? 0 : cam.a.az); } p.cligne -= dt; if (p.cligne < 0) p.cligne = 2 + Math.random() * 4; p.yeux.scale.y = p.cligne < .11 ? .12 : 1; p.yeux.position.y = p.cligne < .11 ? .52 : 0; if (p.bulle.visible) p.bulle.scale.setScalar(1 + Math.sin(t / 300) * .03); });
    if (actif >= 0 && J[actif] && !accueil) { const p = pion[J[actif].couleur]; fleche.visible = !p.occupe && !finaleEn; fleche.position.copy(p.g.position); fleche.position.y += (SOMMET[p.c] + .42) * p.k + Math.abs(Math.sin(t / 260)) * .24; fleche.rotation.y = t / 500; } else fleche.visible = false;
    if (conf.visible) { let vif = false; for (let i = 0; i < NC; i++) { const g = grains[i]; if (g.vie <= 0) continue; vif = true; g.vie -= dt; g.d.y -= 9 * dt; g.d.multiplyScalar(1 - dt * 1.1); g.v.addScaledVector(g.d, dt); for (let q = 0; q < 3; q++) g.r[q] += g.w[q] * dt; if (g.vie <= 0) g.v.y = -50; conf.setMatrixAt(i, cM.compose(g.v, cQ.setFromEuler(cE.set(...g.r)), cS)); } conf.instanceMatrix.needsUpdate = true; if (!vif) conf.visible = false; }
    rendu.render(scene, camera);
  }
  requestAnimationFrame(image);

  const ratioVoulu = () => borne((L_ / H_) * (L_ / H_ < .85 ? .74 : .7), .58, 1.75);
  let cadre = null; /* zone utile dans la toile : le reste déborde derrière les panneaux */
  function taille() { const LT = Math.max(1, hote.clientWidth), HT = Math.max(1, hote.clientHeight); toile = cadre ? [cadre.x, cadre.y, LT, HT] : [0, 0, LT, HT]; L_ = cadre ? Math.max(1, cadre.l) : LT; H_ = cadre ? Math.max(1, cadre.h) : HT; const telephone = Math.min(innerWidth, innerHeight) < 600; rendu.setPixelRatio(Math.min(devicePixelRatio || 1, telephone ? 2 : 1.75)); rendu.setSize(LT, HT, false); if (P) { cadrer(); if (mode === "vue") viser({}); else if (mode === "finale" && finaleEn && J.length) viserFinale(); } }
  const obs = new ResizeObserver(taille); obs.observe(hote); taille();
  function viserFinale() { const S = P.stands[J[finaleEn.p].couleur], a = L_ / H_; Object.assign(cam.b, { x: S.centre.x - .1 * P.ech, y: S.centre.y + .6, z: S.centre.z, d: Math.max(8.8, 12.4 / a) * P.ech * (finaleEn.gagne ? .86 : 1), el: .62, sx: 0, sy: 0 }); if (!finaleEn.gagne) cam.b.az = .2; }
  const recadrer = (net) => { cadrer(); if (mode === "vue") viser({}); if (net) Object.assign(cam.a, cam.b); };

  return {
    /* Affiche un état de partie (nouvelle partie, reprise, changement d'écran). */
    montrer(etat, net = true) {
      anims.clear(); accueil = null; finaleEn = null; mode = "vue"; construire(etat.plateau, ratioVoulu());
      J = etat.joueurs.map((j) => ({ couleur: j.couleur, pos: j.pos, bloque: j.bloque, bouclier: j.bouclier })); pions.forEach((p) => { p.cour.visible = false; p.cap = 0; p.capVoulu = 0; p.occupe = false; p.ecrase = 0; });
      if (etat.finale || etat.gagnant !== null) finaleEn = { p: etat.finale ? etat.finale.p : etat.gagnant, i: etat.finale ? etat.finale.i : 3 };
      des.forEach((d) => (d.visible = false)); ranger(true); accessoires(); recadrer(net);
      if (finaleEn) this.finale(finaleEn.p, true);
    },
    /* Reconstruit le plateau si l'écran a beaucoup changé de forme. */
    adapter() { if (!P || accueil || finaleEn || anims.size || Math.abs(ratioVoulu() / P.ratio - 1) < .16) return; construire(P.plateau, ratioVoulu()); ranger(true); recadrer(true); },
    accueil(plateau) { anims.clear(); des.forEach((d) => (d.visible = false)); J = []; finaleEn = null; actif = -1; construire(plateau, 1.25); P.g.children.forEach((o) => { if (o.name === 'decor') o.visible = false; if (o.name === 'ombre') o.position.y = -.03; }); pions.forEach((p) => { p.cage.visible = p.bulle.visible = p.cour.visible = false; p.occupe = false; }); cadrer(); mode = "accueil"; accueil = { t0: performance.now(), dir: 0 }; poursuite(0); for (let i = 0; i < 200; i++) poursuite(0); Object.assign(cam.a, cam.b); },
    etat(joueurs) { joueurs.forEach((j, i) => { if (J[i]) { J[i].bloque = j.bloque; J[i].bouclier = j.bouclier; } }); accessoires(); },
    actif(i) { actif = i; }, vue() { suivre(null); }, regarder(i) { suivre({ pion: J[i].couleur }); },
    bouger, lancer, rangerDes, attendre, pulser, confettis,
    zone(z) { const l = P.plateau.map((c, i) => (c.z === z ? i : -1)).filter((i) => i > 0); l.forEach((i, n) => pulser(i, 1.5, n * 110)); return attendre(620); },
    speciale(i) { const v = base(J[i].pos, J[i].couleur); onde(v, null, true); pulser(J[i].pos, 2.2); confettis(v, 26, [DESSINS.FAMILLES[RMBN.SPECIALES[P.plateau[J[i].pos].s].famille].fond, TEINTES[J[i].couleur].c, "#ffffff"], .7); sons.speciale(); return attendre(520); },
    seisme() { sons.seisme(); secousse = calme ? 0 : 1; for (let i = 1; i < P.N; i++) pulser(i, .8, (i % 9) * 40); return attendre(700); },
    fete(i, juste) { if (juste) confettis(pion[J[i].couleur].g.position.clone().setY(1.5), 34, [TEINTES[J[i].couleur].c, "#ffffff"]); },
    async finale(i, net) {
      const c = J[i].couleur, S = P.stands[c]; mode = "finale"; cam.suivi = null; finaleEn = { p: i, i: finaleEn ? finaleEn.i : 0 };
      viserFinale();
      if (net) { ranger(true); for (let k = 0; k < finaleEn.i; k++) S.puits[k].f.material.emissive.copy(lin(TEINTES[c].c)); Object.assign(cam.a, cam.b); return; }
      const p = pion[c], e = emplacement(i), d = p.g.position.clone(); p.occupe = true; sons.envol(); await anime(1100, (t) => { p.g.position.lerpVectors(d, e.v, lisse(t)); p.g.position.y += Math.sin(t * Math.PI) * 2.6; p.vrille = lisse(t) * Math.PI * 4; p.k = 1 + (e.k - 1) * t; }); p.vrille = 0; p.occupe = false; p.tasse = 1.5; onde(e.v, c, true); await attendre(200);
    },
    async etape(i, n) { const c = J[i].couleur, p = pion[c], S = P.stands[c]; finaleEn.i = n; const e = emplacement(i); p.occupe = true; await bond(p, p.g.position.clone(), e.v, 520, 1, e.k); p.capVoulu = 0; p.occupe = false; sons.pas(4 + n * 2); const f = S.puits[n - 1].f.material; anime(400, (t) => f.emissive.copy(lin(TEINTES[c].c)).multiplyScalar(t)); confettis(e.v, 30, [TEINTES[c].c, "#ffffff"], .7); await attendre(350); },
    sortieFinale() { finaleEn = null; mode = "vue"; suivre(null); },
    async victoire(i) { const p = pion[J[i].couleur]; finaleEn = { p: i, i: 3, gagne: true }; mode = "finale"; p.cour.visible = true; p.cour.scale.setScalar(1.1); const h = SOMMET[p.c] - (p.c === "violet" ? 0 : .1); viserFinale(); await anime(800, (t) => { p.cour.position.y = h + (1 - t) * 4; p.cour.rotation.y = (1 - t) * 8; }, (t) => 1 - Math.pow(1 - t, 2)); p.tasse = 1.5; for (let k = 0; k < 7; k++) setTimeout(() => confettis(p.g.position.clone().setY(p.g.position.y + 1), 50, COUL, 1.3), k * 420); },
    cadrer(c) { cadre = c; taille(); },
    regler(r) { vitesse = r.vitesse || 1; autoSuivi = r.camera !== false; },
    surCase(f) { surCase = f; },
    _debug: () => ({ P, cam, J, mode, rendu }),
  };
};
