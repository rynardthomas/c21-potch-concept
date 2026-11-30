/* Century 21 SA concept: the 3D scene behind the home page story, built around De Leer.
 *
 * De Leer (deleer.co.za) is student housing in Potchefstroom: 190 one-bedroom units of about
 * 30.5 m², 650 m from North-West University. Everything here is built from code (no model files).
 *
 *   1. One unit: open-plan kitchen and living, a bedroom with en-suite, a study corner and storage.
 *      It floats in pieces, then assembles (chapters 1–2).
 *   2. The buildings: three-storey blocks with brick at the base, plaster above, open walkways,
 *      dark gable roofs and painted gable walls, around one green courtyard. The blocks go up
 *      floor by floor and the windows light up as the unit count climbs to 190 (chapter 3).
 *   3. Potchefstroom: the real street map (OpenStreetMap), walking rings around De Leer, and a pin
 *      per suburb with homes for sale, plus De Leer and landmarks (chapter 4).
 *
 * The block layout is illustrative: it is drawn from the published renders, not from a site plan.
 * The scene does not know about scrolling. story.js tweens the numbers in `state`.
 *
 * Units: 1 world unit = 1 metre.
 */
window.Scene = (function () {
  "use strict";

  const TOTAL = 190;
  const UNIT_W = 4;          // façade width of one unit
  const DEPTH = 9;           // block depth incl. the walkway
  const FLOOR = 3.1;         // storey height
  const FLOORS = 3;
  const EXPLODE = 0.7;

  const COLORS = {
    night: 0x1c1c1d,
    plaster: 0xeceae4,
    brick: 0x7a4636,
    brickDark: 0x7d4635,
    pilaster: 0x3b3b3e,
    roof: 0x37383b,
    rafter: 0x8c6a48,
    rail: 0x1f1f21,
    slab: 0xa7a49c,
    glassDark: 0x2b3238,
    lit: 0xffc978,
    gold: 0xbeaf87,
    lawn: 0x3d4a36,
    paving: 0x4a4844,
    tree: 0x55624a,
  };

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const range = (v, a, b) => clamp01((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- The layout (illustrative) ----------
     Two long blocks (north and south, 22 units a floor) and two short ones (east and west,
     10 units a floor, the west one with the entrance on the ground floor). 66 + 66 + 30 + 28 = 190. */
  const HALF_X = 44;               // north/south blocks run from x −44 to 44
  const COURT_Z = 20;              // courtyard runs from z −20 to 20
  const BLOCKS = [
    { id: "N", axis: "x", n: 22, x0: -HALF_X, z: -COURT_Z - DEPTH / 2, face: 1 },   // walkway faces +z (courtyard)
    { id: "S", axis: "x", n: 22, x0: -HALF_X, z: COURT_Z + DEPTH / 2, face: -1 },
    { id: "E", axis: "z", n: 10, z0: -COURT_Z, x: HALF_X - DEPTH / 2, face: -1 },   // walkway faces −x
    { id: "W", axis: "z", n: 10, z0: -COURT_Z, x: -HALF_X + DEPTH / 2, face: 1, gap: [[0, 4], [0, 5]] }, // entrance: two ground-floor slots
  ];
  // Every unit slot: block, index along the block, floor
  function slots() {
    const out = [];
    BLOCKS.forEach((b) => {
      for (let f = 0; f < FLOORS; f++) {
        for (let i = 0; i < b.n; i++) {
          if (b.gap && b.gap.some(([gf, gi]) => gf === f && gi === i)) continue;
          const along = (b.axis === "x" ? b.x0 : b.z0) + i * UNIT_W + UNIT_W / 2;
          out.push({ b, i, f, x: b.axis === "x" ? along : b.x, z: b.axis === "x" ? b.z : along });
        }
      }
    });
    return out;
  }
  const HERO = { block: "N", i: 11, f: 1 };   // the unit we build in front of you

  function gableGeometry() {
    const v = [
      -0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5,
      0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5,
      -0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5,
      -0.5, 0, 0.5, 0, 1, -0.5, -0.5, 0, -0.5,
      0.5, 0, 0.5, 0.5, 0, -0.5, 0, 1, -0.5,
      0.5, 0, 0.5, 0, 1, -0.5, 0, 1, 0.5,
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  }

  function glowTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,230,180,1)");
    g.addColorStop(0.35, "rgba(226,211,166,0.45)");
    g.addColorStop(1, "rgba(226,211,166,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // The painted gable walls: bold abstract shapes in the colours of the De Leer murals
  function muralTexture(seed) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 320;
    const x = c.getContext("2d");
    const pal = ["#F2A81D", "#E8642C", "#7B3FB5", "#3A2C8C", "#F7D046", "#D9467A"];
    let s = seed * 9301 + 49297;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    x.fillStyle = pal[seed % pal.length];
    x.fillRect(0, 0, 256, 320);
    for (let i = 0; i < 9; i++) {
      x.fillStyle = pal[Math.floor(r() * pal.length)];
      x.beginPath();
      const cx = r() * 256, cy = r() * 320, rad = 40 + r() * 110;
      x.ellipse(cx, cy, rad, rad * (0.6 + r() * 0.8), r() * Math.PI, 0, Math.PI * 2);
      x.fill();
    }
    x.strokeStyle = "rgba(255,255,255,0.55)";
    x.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.arc(r() * 256, r() * 320, 20 + r() * 40, 0, Math.PI * (1 + r()));
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Text on a sprite, for the neighbourhood rings
  /* =================================================================== */

  function create(canvas, opts) {
    const mobile = !!opts.mobile;

    // Phones: render sharp (up to 2x their pixels) but skip antialiasing, which a high-density screen
    // barely needs and which costs the most. If the phone can't keep up, the resolution steps down a little.
    const dpr = window.devicePixelRatio || 1;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile || dpr < 2, alpha: true, powerPreference: "high-performance" });
    let pixelRatio = Math.min(dpr, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(COLORS.night, 30, 400);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 4000);
    const target = new THREE.Vector3();

    const state = {
      assemble: 0,   // the unit: 0 floating → 1 built
      site: 0,       // courtyard, paths, trees
      rise: 0,       // the blocks go up floor by floor
      terrain: 0,    // the neighbourhood rings
      pins: 0,       // the ring labels
      shift: 1,
      cam: { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 },
    };

    /* ---------- Lights ---------- */
    const hemi = new THREE.HemisphereLight(0xd8d2c4, 0x18181a, 1.1);
    const sun = new THREE.DirectionalLight(0xffe6bf, 3.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    const rim = new THREE.DirectionalLight(0x9fb3c8, 0.8);
    scene.add(hemi, sun, sun.target, rim);

    const all = slots();
    const heroSlot = all.find((s) => s.b.id === HERO.block && s.i === HERO.i && s.f === HERO.f);
    const P = new THREE.Vector3(heroSlot.x, HERO.f * FLOOR, heroSlot.z);   // the hero unit's floor centre

    /* =============== 1. One unit, in pieces =============== */
    const unit = new THREE.Group();
    unit.position.copy(P);
    scene.add(unit);
    const m = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...extra });
    const mat = {
      slab: m(COLORS.slab, { roughness: 0.95 }),
      plaster: m(COLORS.plaster),
      brick: m(COLORS.brick, { roughness: 0.95 }),
      floor: m(0xb9a689, { roughness: 0.7 }),          // light timber-look floor
      oak: m(0xc9b08a, { roughness: 0.6 }),             // the light oak joinery in the renders
      granite: m(0x232325, { roughness: 0.3, metalness: 0.2 }),
      sage: m(0x9fae9c),                                // the sage feature wall
      bedding: m(0xe9e6df),
      throwRug: m(0x5d6c86),
      tile: m(0xd8d6d0, { roughness: 0.4 }),
      alu: m(0x2a2b2d, { roughness: 0.4, metalness: 0.6 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x3a4a52, roughness: 0.15, emissive: new THREE.Color(COLORS.lit), emissiveIntensity: 0, transparent: true, opacity: 0.55 }),
      lamp: new THREE.MeshBasicMaterial({ color: COLORS.lit, transparent: true, opacity: 0 }),
    };

    const parts = [];
    function part(mesh, from, win, cast = true) {
      mesh.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = true; } });
      const g = new THREE.Group();
      g.add(mesh);
      unit.add(g);
      parts.push({
        g,
        from: { p: new THREE.Vector3(...from.p).multiplyScalar(EXPLODE), r: new THREE.Euler(...(from.r || [0, 0, 0])), s: from.s ?? 1 },
        win,
        bob: Math.random() * Math.PI * 2,
      });
    }
    const box = (w, h, d, mt, x, y, z) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt);
      b.position.set(x, y, z);
      return b;
    };
    const grp = (...meshes) => { const g = new THREE.Group(); meshes.forEach((x) => g.add(x)); return g; };

    // Unit interior: 4 m wide (x), 7.6 m deep (z, the window at −z, the door at +z onto the walkway)
    const W = UNIT_W - 0.2, D = 7.6, H = FLOOR - 0.25, z0 = -DEPTH / 2 + 0.1; // back wall line
    const zc = z0 + D / 2;
    // Floor slab and floor finish
    part(box(UNIT_W, 0.25, DEPTH, mat.slab, 0, 0.125 - 0.25, 0), { p: [0, -8, 0], r: [0.2, 0, -0.1] }, [0.0, 0.2]);
    part(box(W, 0.04, D, mat.floor, 0, 0.02, zc), { p: [0, -5, 3] }, [0.04, 0.22], false);
    // Side walls (cut low so you can see in), back wall with the big window opening
    part(box(0.12, H, D, mat.plaster, -W / 2, H / 2, zc), { p: [-12, 4, 0], r: [0, 0, 0.4] }, [0.12, 0.32]);
    part(box(0.12, 1.1, D, mat.plaster, W / 2, 0.55, zc), { p: [12, 4, 0], r: [0, 0, -0.4] }, [0.14, 0.34]); // cut low, like an architect's model
    part(grp(
      box(W, 0.9, 0.2, mat.plaster, 0, 0.45, z0),              // sill wall
      box(W, 0.45, 0.2, mat.plaster, 0, H - 0.225, z0),         // head
      box(0.5, H - 1.35, 0.2, mat.plaster, -W / 2 + 0.25, 0.9 + (H - 1.35) / 2, z0),
      box(0.5, H - 1.35, 0.2, mat.plaster, W / 2 - 0.25, 0.9 + (H - 1.35) / 2, z0),
    ), { p: [0, 6, -14], r: [-0.4, 0, 0] }, [0.16, 0.36]);
    // Aluminium window with glass
    part(grp(
      box(W - 1, H - 1.35, 0.06, mat.glass, 0, 0.9 + (H - 1.35) / 2, z0),
      box(0.06, H - 1.35, 0.1, mat.alu, 0, 0.9 + (H - 1.35) / 2, z0),
      box(W - 1, 0.06, 0.1, mat.alu, 0, 0.9, z0),
    ), { p: [2, 9, -18], r: [0, 0.6, 0] }, [0.34, 0.5], false);
    // Front wall to the walkway, with the door
    const zf = z0 + D;
    part(box(W - 1.1, 1.1, 0.15, mat.plaster, 0.55, 0.55, zf), { p: [0, 7, 16], r: [0.4, 0, 0] }, [0.2, 0.4]); // cut low too
    part(box(0.86, 2.2, 0.06, mat.oak, -W / 2 + 0.45, 1.1, zf + 0.02), { p: [-6, 3, 12], r: [0, 1, 0] }, [0.36, 0.5]);

    // En-suite pod by the front door: tiled walls and a shower screen
    part(grp(
      box(1.6, H, 0.1, mat.tile, -W / 2 + 0.8, H / 2, zf - 2.0),
      box(0.1, H, 1.95, mat.tile, -W / 2 + 1.6, H / 2, zf - 1.05),
      box(0.9, 0.06, 0.9, mat.tile, -W / 2 + 0.55, 0.05, zf - 1.5),
    ), { p: [-10, 10, 10], r: [0.3, -0.6, 0.2] }, [0.4, 0.56]);

    // Kitchenette: oak base units, granite top, open shelves, sage wall behind
    part(box(0.06, 1.6, 2.4, mat.sage, W / 2 - 0.1, 1.2, zf - 3.4), { p: [14, 6, 4] }, [0.44, 0.58], false);
    part(grp(
      box(0.6, 0.86, 2.4, mat.oak, W / 2 - 0.42, 0.43, zf - 3.4),
      box(0.64, 0.04, 2.44, mat.granite, W / 2 - 0.42, 0.88, zf - 3.4),
      box(0.28, 0.03, 1.4, mat.oak, W / 2 - 0.26, 1.7, zf - 3.6),
      box(0.28, 0.03, 1.4, mat.oak, W / 2 - 0.26, 2.15, zf - 3.6),
    ), { p: [16, 4, 6], r: [0, -0.8, 0.2] }, [0.5, 0.66]);
    // Breakfast counter with two stools
    part(grp(
      box(1.2, 0.05, 0.45, mat.oak, 0.6, 1.05, zf - 4.4),
      box(0.05, 1.05, 0.4, mat.oak, 0.05, 0.52, zf - 4.4),
    ), { p: [4, 8, 10], r: [0.4, 0.4, 0] }, [0.54, 0.7]);

    // Bedroom at the window: bed with bedding, a throw, the study desk and chair, the wardrobe
    part(grp(
      box(1.45, 0.35, 2.0, mat.oak, -W / 2 + 0.85, 0.18, z0 + 1.2),
      box(1.4, 0.18, 1.95, mat.bedding, -W / 2 + 0.85, 0.44, z0 + 1.22),
      box(1.42, 0.05, 0.7, mat.throwRug, -W / 2 + 0.85, 0.55, z0 + 1.8),
      box(1.2, 0.12, 0.35, mat.bedding, -W / 2 + 0.85, 0.6, z0 + 0.4),
    ), { p: [-12, 12, -10], r: [0.3, 0.9, -0.2] }, [0.58, 0.76]);
    part(grp(
      box(1.3, 0.04, 0.6, mat.oak, W / 2 - 0.75, 0.75, z0 + 0.45),
      box(0.04, 0.75, 0.55, mat.oak, W / 2 - 1.38, 0.38, z0 + 0.45),
      box(0.45, 0.06, 0.45, mat.alu, W / 2 - 0.75, 0.46, z0 + 1.15),
      box(0.45, 0.45, 0.05, mat.alu, W / 2 - 0.75, 0.72, z0 + 1.38),
    ), { p: [12, 10, -12], r: [-0.3, -0.7, 0.2] }, [0.64, 0.8]);
    part(box(0.6, 2.2, 1.2, mat.oak, -W / 2 + 0.36, 1.1, z0 + 3.2), { p: [-14, 8, -2], r: [0, 0.8, 0] }, [0.68, 0.84]);

    // A warm ceiling light that comes on when the unit is done
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), mat.lamp);
    lamp.position.set(0, H - 0.2, zc);
    unit.add(lamp);
    const bulb = new THREE.PointLight(COLORS.lit, 0, 7, 1.6);
    bulb.position.copy(lamp.position);
    unit.add(bulb);

    const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.35, transparent: true }));
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.copy(P).setY(P.y - 0.3);
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);

    /* =============== 2. The buildings around the courtyard =============== */
    const site = new THREE.Group();
    scene.add(site);
    const siteMats = [];
    const fading = (mt) => { mt.transparent = true; mt.opacity = 0; siteMats.push(mt); return mt; };

    // Ground: paving around, lawn in the courtyard, a paved path ring and cross paths
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 110), fading(new THREE.MeshStandardMaterial({ color: COLORS.paving, roughness: 1 })));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    site.add(ground);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(2 * (HALF_X - DEPTH) - 2, 2 * COURT_Z - 2), fading(new THREE.MeshStandardMaterial({ color: COLORS.lawn, roughness: 1 })));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0.01;
    lawn.receiveShadow = true;
    site.add(lawn);
    const pathMat = fading(new THREE.MeshStandardMaterial({ color: 0x8d887d, roughness: 1 }));
    [[0, 0, 2.4, 2 * COURT_Z - 2], [0, 0, 2 * (HALF_X - DEPTH) - 2, 2.4]].forEach(([x, z, w, d]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(x, 0.02, z);
      p.receiveShadow = true;
      site.add(p);
    });

    // Courtyard trees (one instanced crown, one instanced trunk)
    const treeSpots = [];
    for (let i = 0; i < 10; i++) {
      const x = -28 + i * 6.2 + (i % 2 ? 1.5 : -1.5);
      treeSpots.push([x, i % 2 ? 9 : -9, 0.9 + (i % 3) * 0.2]);
    }
    treeSpots.push([-12, 0, 1.3], [14, 2, 1.2]);
    const crownMat = fading(new THREE.MeshStandardMaterial({ color: COLORS.tree, roughness: 0.9, flatShading: true }));
    const trunkMat = fading(new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 1 }));
    const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.4, 0), crownMat, treeSpots.length);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 4, 6), trunkMat, treeSpots.length);
    crowns.castShadow = trunks.castShadow = true;
    const tmp = new THREE.Object3D();
    treeSpots.forEach(([x, z, s], i) => {
      tmp.position.set(x, 2 * s, z); tmp.scale.setScalar(s); tmp.rotation.set(0, i, 0); tmp.updateMatrix();
      trunks.setMatrixAt(i, tmp.matrix);
      tmp.position.set(x, 5 * s, z); tmp.scale.set(s, s * 1.1, s); tmp.updateMatrix();
      crowns.setMatrixAt(i, tmp.matrix);
    });
    site.add(trunks, crowns);

    // Units as instances: a wall box (brick on the ground floor, plaster above) and a window
    const units = all.filter((s) => s !== heroSlot);
    const N = units.length;                                   // 189 + the hero unit = 190
    const cells = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), N);
    const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), N * 2);
    const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: COLORS.slab, roughness: 0.95 }), N);
    const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: COLORS.rail, roughness: 0.5, metalness: 0.4 }), N);
    [cells, slabs].forEach((x) => { x.castShadow = x.receiveShadow = true; });
    [cells, windows, slabs, rails].forEach((x) => { x.frustumCulled = false; site.add(x); });

    const colPlaster = new THREE.Color(COLORS.plaster);
    const colBrick = new THREE.Color(COLORS.brick);
    const colDark = new THREE.Color(COLORS.glassDark);
    const colLit = new THREE.Color(COLORS.lit);
    const heroDist = (s) => Math.hypot(s.x - P.x, s.z - P.z);
    const maxDist = Math.max(...units.map(heroDist));
    units.forEach((s, k) => {
      s.k = k;
      // Build order: floor by floor, spreading out from the hero unit
      s.delay = s.f * 0.28 + (heroDist(s) / maxDist) * 0.5;
      s.lit = ((k * 37) % 10) < 6;                             // most windows lit at night
      cells.setColorAt(k, s.f === 0 ? colBrick : colPlaster);
    });
    cells.instanceColor.needsUpdate = true;

    // Pilasters and roofs per block: built once the top floor is up
    const roofMat = fading(new THREE.MeshStandardMaterial({ color: COLORS.roof, roughness: 0.6, metalness: 0.15, flatShading: true }));
    const pilMat = fading(new THREE.MeshStandardMaterial({ color: COLORS.pilaster, roughness: 0.8 }));
    const rafterMat = fading(new THREE.MeshStandardMaterial({ color: COLORS.rafter, roughness: 0.7 }));
    const roofs = [];
    BLOCKS.forEach((b, bi) => {
      const len = b.n * UNIT_W;
      const along = (b.axis === "x" ? b.x0 : b.z0) + len / 2;
      const cx = b.axis === "x" ? along : b.x, cz = b.axis === "x" ? b.z : along;
      const roof = new THREE.Mesh(gableGeometry(), roofMat);
      roof.castShadow = true;
      if (b.axis === "x") roof.rotation.y = Math.PI / 2;  // ridge along the block
      roof.position.set(cx, FLOORS * FLOOR, cz);
      roof.userData = { len, sx: b.axis === "x" ? DEPTH + 1.6 : DEPTH + 1.6, bi };
      site.add(roof);
      roofs.push(roof);
      // Exposed rafter line under the eaves on the courtyard side
      const rafters = new THREE.Mesh(new THREE.BoxGeometry(b.axis === "x" ? len : 0.25, 0.25, b.axis === "x" ? 0.25 : len), rafterMat);
      rafters.position.set(cx + (b.axis === "z" ? b.face * (DEPTH / 2 + 0.6) : 0), FLOORS * FLOOR - 0.1, cz + (b.axis === "x" ? b.face * (DEPTH / 2 + 0.6) : 0));
      site.add(rafters);
      roof.userData.rafters = rafters;
      // Dark pilasters every two units on the courtyard face
      for (let i = 0; i <= b.n; i += 2) {
        const a = (b.axis === "x" ? b.x0 : b.z0) + i * UNIT_W;
        const pl = new THREE.Mesh(new THREE.BoxGeometry(b.axis === "x" ? 0.5 : 0.7, FLOORS * FLOOR, b.axis === "x" ? 0.7 : 0.5), pilMat);
        pl.position.set(b.axis === "x" ? a : b.x - b.face * (DEPTH / 2 - 0.1), (FLOORS * FLOOR) / 2, b.axis === "x" ? b.z - b.face * (DEPTH / 2 - 0.1) : a);
        pl.castShadow = true;
        pl.userData.bi = bi;
        site.add(pl);
        roof.userData.pils = (roof.userData.pils || []).concat(pl);
      }
    });

    // Painted gable walls on the ends of the long blocks (the De Leer murals, abstracted)
    const murals = [];
    BLOCKS.filter((b) => b.axis === "x").forEach((b, j) => {
      [-1, 1].forEach((end, k) => {
        const mt = fading(new THREE.MeshStandardMaterial({ map: muralTexture(j * 2 + k + 1), roughness: 0.9 }));
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH, FLOORS * FLOOR), mt);
        wall.position.set(end * (HALF_X + 0.02), (FLOORS * FLOOR) / 2, b.z);
        wall.rotation.y = end * Math.PI / 2;
        site.add(wall);
        murals.push(wall);
      });
    });

    /* =============== 3. Potchefstroom: the real street map =============== */
    // Streets, the Mooi River, parks and NWU from OpenStreetMap (assets/potch-map.js), in metres.
    // The map is moved so De Leer sits at the origin, where the buildings are.
    const MAP = window.POTCH_MAP || null;
    const LAT0 = -26.705, LON0 = 27.095;
    const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KZ = 110570;
    const DL = opts.deLeer || { lat: -26.6838, lon: 27.0999 };
    const mapX = (lon) => (lon - LON0) * KX - (DL.lon - LON0) * KX;
    const mapZ = (lat) => -(lat - LAT0) * KZ + (DL.lat - LAT0) * KZ;
    const offX = -(DL.lon - LON0) * KX, offZ = (DL.lat - LAT0) * KZ;

    const hood = new THREE.Group();
    scene.add(hood);
    const hoodMats = [];
    const disc = new THREE.Mesh(new THREE.CircleGeometry(9000, 96), (() => { const mt = new THREE.MeshBasicMaterial({ color: 0x202022, transparent: true, opacity: 0, depthWrite: false }); hoodMats.push([mt, 0.9]); return mt; })());
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.6;
    hood.add(disc);

    function lineLayer(list, color, max, y) {
      if (!list || !list.length) return;
      const pts = [];
      list.forEach((flat) => {
        for (let i = 0; i + 3 < flat.length; i += 2) pts.push(flat[i] + offX, y, flat[i + 1] + offZ, flat[i + 2] + offX, y, flat[i + 3] + offZ);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      const mt = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
      hoodMats.push([mt, max]);
      hood.add(new THREE.LineSegments(g, mt));
    }
    function fillLayer(list, color, max, y) {
      if (!list) return;
      list.forEach((flat) => {
        if (flat.length < 8) return;
        const shape = new THREE.Shape();
        for (let i = 0; i < flat.length; i += 2) (i ? shape.lineTo : shape.moveTo).call(shape, flat[i] + offX, flat[i + 1] + offZ);
        const mt = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
        hoodMats.push([mt, max]);
        const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), mt);
        m.rotation.x = Math.PI / 2;      // shape drawn in x/z-as-y; lay it flat
        m.position.y = y;
        hood.add(m);
      });
    }
    if (MAP) {
      fillLayer(MAP.park, 0x2f3b2f, 0.9, -0.4);
      fillLayer(MAP.uni, 0x3a3428, 0.95, -0.35);
      // Small residential streets make the map busy (and slow on phones): faint on desktop, left out on phones
      if (!mobile) lineLayer(MAP.local, 0x8f8670, 0.16, 0);
      lineLayer(MAP.minor, 0xbeaf87, 0.55, 0.1);
      lineLayer(MAP.major, 0xe2d3a6, 0.9, 0.2);
      lineLayer(MAP.water, 0x6f8c99, 0.95, 0.3);
    }

    // Walking rings around De Leer: 80 m (Mooirivier Junction), 400 m, 650 m (NWU)
    const ringMat = (op) => { const mt = new THREE.MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0, depthWrite: false }); hoodMats.push([mt, op]); return mt; };
    const RINGS = [80, 400, 650];
    const rings = RINGS.map((r) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 6, r + 6, 128), ringMat(r === 650 ? 0.85 : 0.5));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.5;
      hood.add(ring);
      return ring;
    });

    // Pins: suburbs with homes for sale, De Leer and landmarks (labels are HTML, placed by story.js)
    const glowTex = glowTexture();
    const PLACES = (opts.mapPins || []).map((p, i) => {
      const pos = new THREE.Vector3(mapX(p.lon), 0, mapZ(p.lat));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: p.kind === "home" ? 0xffe2a8 : COLORS.gold, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.setScalar(p.kind === "suburb" ? 260 + Math.min(p.count || 0, 40) * 14 : p.kind === "home" ? 420 : 200);
      glow.position.copy(pos).setY(10);
      hood.add(glow);
      // A dashed gold line from De Leer to each landmark shows how close it is
      let link = null;
      if (p.link) {
        const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(mapX(DL.lon), 6, mapZ(DL.lat)), new THREE.Vector3(pos.x, 6, pos.z)]);
        link = new THREE.Line(g, new THREE.LineDashedMaterial({ color: COLORS.gold, dashSize: 60, gapSize: 40, transparent: true, opacity: 0, depthWrite: false }));
        link.computeLineDistances();
        hood.add(link);
      }
      return { ...p, pos, glow, link, delay: p.kind === "home" ? 0 : 0.1 + (i % 12) * 0.05, t: 0 };
    });

    /* ---------- Layout ---------- */
    let width = 1, height = 1;
    function resize(force) {
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, r.width), h = Math.max(1, r.height);
      // The phone's address bar sliding in and out changes the height a little: don't rebuild for that
      if (!force && w === width && Math.abs(h - height) < 120) return;
      width = w;
      height = h;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    /* ---------- Per-frame ---------- */
    const v = new THREE.Vector3();
    let time = 0;

    function updateUnit() {
      const a = state.assemble;
      const floatAmt = 1 - ease(range(a, 0, 0.25));
      parts.forEach((pt) => {
        const t = easeInOut(range(a, pt.win[0], pt.win[1]));
        const k = 1 - t;
        const bob = Math.sin(time * 0.9 + pt.bob) * 0.5 * floatAmt * k;
        pt.g.position.set(pt.from.p.x * k, pt.from.p.y * k + bob, pt.from.p.z * k);
        pt.g.rotation.set(pt.from.r.x * k, pt.from.r.y * k + time * 0.05 * floatAmt * k, pt.from.r.z * k);
        pt.g.scale.setScalar(lerp(pt.from.s, 1, t) || 0.001);
      });
      const on = ease(range(a, 0.86, 1));
      mat.glass.emissiveIntensity = on * 1.2;
      mat.lamp.opacity = on;
      bulb.intensity = on * 6;
      shadowCatcher.material.opacity = 0.35 * (1 - state.site);
    }

    let built = 0;
    function updateBlocks() {
      built = state.assemble > 0.5 ? 1 : 0;                   // the hero unit counts once it's built
      const r = state.rise;
      units.forEach((s) => {
        const t = clamp01((r - s.delay * 0.62) / 0.3);
        const up = ease(t);
        if (t >= 0.5) built++;
        const h = FLOOR * Math.max(0.0001, up);
        const y = s.f * FLOOR;
        const along = s.b.axis === "x";
        // The unit's wall box (back 7.6 m of the depth), rising from its floor
        const zOff = -s.b.face * 0.7;                          // set back from the walkway
        tmp.rotation.set(0, 0, 0);
        if (up < 0.001) tmp.scale.setScalar(0.0001);
        else tmp.scale.set(along ? UNIT_W - 0.02 : DEPTH - 1.4, h, along ? DEPTH - 1.4 : UNIT_W - 0.02);
        tmp.position.set(s.x + (along ? 0 : zOff), y + h / 2, s.z + (along ? zOff : 0));
        tmp.updateMatrix();
        cells.setMatrixAt(s.k, tmp.matrix);
        // Walkway slab in front, and its railing (upper floors only)
        const wz = s.b.face * (DEPTH / 2 - 0.7);
        if (up < 0.001) tmp.scale.setScalar(0.0001);
        else tmp.scale.set(along ? UNIT_W : 1.4, 0.22, along ? 1.4 : UNIT_W);
        tmp.position.set(s.x + (along ? 0 : wz), y + 0.11 + FLOOR * (1 - up) * 0.4, s.z + (along ? wz : 0));
        tmp.updateMatrix();
        slabs.setMatrixAt(s.k, tmp.matrix);
        const rz = s.b.face * (DEPTH / 2);
        if (up < 0.001 || s.f === 0) tmp.scale.setScalar(0.0001);
        else tmp.scale.set(along ? UNIT_W : 0.06, 1.0 * up, along ? 0.06 : UNIT_W);
        tmp.position.set(s.x + (along ? 0 : rz), y + 0.6, s.z + (along ? rz : 0));
        tmp.updateMatrix();
        rails.setMatrixAt(s.k, tmp.matrix);
        // Two windows: one on the courtyard face, one on the outside face
        const lit = up > 0.95 && s.lit;
        [1, -1].forEach((side, j) => {
          const idx = s.k * 2 + j;
          const off = side * s.b.face * ((DEPTH - 1.4) / 2 + 0.02) + zOff;
          if (up < 0.9) { tmp.scale.setScalar(0.0001); }
          else tmp.scale.set(1.5, 1.5, 1);
          tmp.position.set(s.x + (along ? (j ? 0.6 : -0.6) : off), y + 1.6, s.z + (along ? off : (j ? 0.6 : -0.6)));
          tmp.rotation.set(0, along ? (side * s.b.face > 0 ? 0 : Math.PI) : (side * s.b.face > 0 ? Math.PI / 2 : -Math.PI / 2), 0);
          tmp.updateMatrix();
          windows.setMatrixAt(idx, tmp.matrix);
          windows.setColorAt(idx, lit && (j === 0 || s.k % 3 === 0) ? colLit : colDark);
        });
      });
      cells.instanceMatrix.needsUpdate = slabs.instanceMatrix.needsUpdate = rails.instanceMatrix.needsUpdate = true;
      windows.instanceMatrix.needsUpdate = true;
      if (windows.instanceColor) windows.instanceColor.needsUpdate = true;

      // Roofs, rafters and pilasters arrive once the top floor is up
      const top = ease(range(r, 0.72, 1));
      roofs.forEach((roof) => {
        const d = roof.userData;
        const along = BLOCKS[d.bi].axis === "x";
        roof.scale.set(along ? d.sx : d.sx, Math.max(0.0001, 2.6 * top), along ? d.len + 1.2 : d.len + 1.2);
        if (!along) roof.scale.set(d.sx, Math.max(0.0001, 2.6 * top), d.len + 1.2);
        roof.position.y = FLOORS * FLOOR + (1 - top) * 3;
        roof.visible = top > 0.001;
        d.rafters.visible = top > 0.3;
        d.pils.forEach((pl) => { pl.visible = r > 0.35; pl.scale.y = Math.max(0.0001, ease(range(r, 0.35, 0.9))); pl.position.y = (FLOORS * FLOOR * pl.scale.y) / 2; });
      });
      murals.forEach((w) => { w.visible = top > 0.5; });
    }

    function updateSite() {
      siteMats.forEach((mt) => (mt.opacity = state.site));
      site.visible = state.site > 0.001;
      hoodMats.forEach(([mt, max]) => (mt.opacity = state.terrain * max));
      hood.visible = state.terrain > 0.001;
      PLACES.forEach((p) => {
        p.t = ease(clamp01((state.pins - p.delay) / 0.5));
        p.glow.material.opacity = p.t * (p.kind === "place" ? 0.5 : 0.85 + 0.15 * Math.sin(time * 3 + p.delay * 10));
        if (p.link) p.link.material.opacity = p.t * 0.75;
      });
      rings.forEach((ring, i) => { ring.scale.setScalar(Math.max(0.001, ease(clamp01((state.terrain - i * 0.15) / 0.6)))); });
    }

    function updateCamera() {
      const c = state.cam;
      camera.position.set(c.x, c.y, c.z);
      target.set(c.tx, c.ty, c.tz);
      camera.lookAt(target);
      const dist = camera.position.distanceTo(target);
      camera.near = Math.max(0.05, dist * 0.004);
      camera.far = Math.max(200, dist * 12);
      const s = state.shift;
      if (s > 0.001) {
        const wide = width > 720;
        camera.setViewOffset(width, height, wide ? -width * 0.2 * s : 0, wide ? 0 : height * 0.22 * s, width, height);
      } else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      scene.fog.near = dist * 1.4;
      scene.fog.far = dist * 4.5;

      const spread = lerp(9, 70, ease(clamp01(state.rise * 1.3)));
      const sc = sun.shadow.camera;
      if (Math.abs(sc.right - spread) > 0.01) {
        sc.left = -spread; sc.right = spread; sc.top = spread; sc.bottom = -spread;
        sc.near = 0.5; sc.far = 400;
        sc.updateProjectionMatrix();
      }
      const focus = v.copy(P).lerp(new THREE.Vector3(0, 0, 0), ease(clamp01(state.rise * 1.3)));
      sun.target.position.copy(focus);
      sun.position.copy(focus).add(new THREE.Vector3(-14, 18, 12).multiplyScalar(spread / 6));
      rim.position.copy(focus).add(new THREE.Vector3(12, 6, -14));
      sun.castShadow = state.terrain < 0.6;
    }

    function update(dt) {
      time += dt;
      updateUnit();
      updateBlocks();
      updateSite();
      updateCamera();
    }
    // Only draw when something moved, and on phones step the resolution down if frames run slow
    let lastKey = "", slow = 0, settled = 0;
    function render(dtMs) {
      const c = state.cam;
      const key = [state.assemble, state.site, state.rise, state.terrain, state.pins, state.shift, c.x, c.y, c.z, c.tx, c.ty, c.tz, width, height].map((n) => Math.round(n * 1000)).join();
      const idleMotion = state.assemble < 0.999 || state.terrain > 0.02;   // floating pieces / pulsing pin
      if (key === lastKey && !idleMotion) { if (++settled > 2) return false; } else settled = 0;
      lastKey = key;
      if (mobile && dtMs) {
        slow = dtMs > 26 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 30 && pixelRatio > 1.25) {
          pixelRatio = Math.max(1.25, pixelRatio - 0.25);
          renderer.setPixelRatio(pixelRatio);
          renderer.setSize(width, height, false);
          slow = 0;
        }
      }
      renderer.render(scene, camera);
      return true;
    }

    function project(p) {
      v.copy(p).project(camera);
      return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, behind: v.z > 1 };
    }
    // Labels for the map chapter
    function pinScreens() {
      return PLACES.map((p) => ({ ...p, home: p.kind === "home", place: p.place || (p.kind === "home" ? "below" : "above"), t: p.t, ...project(v.copy(p.pos).setY(20)) }));
    }

    resize();
    return {
      state, update, render, resize, pinScreens,
      townScreens: () => [],
      setPlotStatus: () => {},
      builtCount: () => built,
      total: TOTAL,
      plot15: P.clone(),     // the hero unit, for the camera keys
      renderer,
    };
  }

  function supported() {
    try {
      const c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
    } catch (_) {
      return false;
    }
  }

  return { create, supported };
})();
