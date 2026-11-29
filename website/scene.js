/* Century 21 SA concept: the 3D scene behind the home page story.
 *
 * One Three.js scene with three layers, all built from code (no model files to load):
 *   1. Plot 15: a detailed townhouse that assembles from floating parts
 *   2. Mooirivier Mews: the 48-plot development (same layout as the 2D site plan)
 *   3. The region: a contour-line terrain of North West and the Vaal with a pin per development
 *
 * The scene does not know about scrolling. story.js tweens the numbers in `state`
 * (0 → 1 for each chapter, plus the camera) and the scene draws whatever they say.
 *
 * Units: 1 unit = 8 m on the development (site plan pixels × 0.05). The region map uses a
 * squashed scale so all five developments fit on one screen.
 */
window.Scene = (function () {
  "use strict";

  const PX = 0.05;                       // site plan pixel → world units
  const M = 1 / 8;                       // metres → world units (house is modelled in metres)
  const HERO_PLOT = 15;
  const EXPLODE = 0.62;                  // how far apart the house parts float before it's built

  const COLORS = {
    night: 0x1c1c1d,
    wall: 0xebe7dd,
    wallShade: 0xd9d4c7,
    charcoal: 0x2b2b2d,
    roofSold: 0x2f2f31,
    gold: 0xbeaf87,
    goldDeep: 0x9c8b5e,
    glass: 0x3a4a52,
    glow: 0xffc978,
    pad: 0x3a393c,
    road: 0x262628,
    park: 0x2f3a33,
    tree: 0x56634d,
    river: 0x6f8c99,
  };

  /* ---------- Small helpers ---------- */
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);                       // ease-out cubic
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const range = (v, a, b) => clamp01((v - a) / (b - a));           // where v sits between a and b
  const lerp = (a, b, t) => a + (b - a) * t;

  // Same plot layout as assets/siteplan.js, so the 3D and 2D plans always agree
  function plotRect(n) {
    const i = (n - 1) % 12;
    if (n <= 12) return { x: 76 + i * 54, y: 38, w: 50, h: 70 };
    if (n <= 24) return { x: 92 + i * 51.5, y: 152, w: 48, h: 74 };
    if (n <= 36) return { x: 92 + i * 51.5, y: 230, w: 48, h: 74 };
    return { x: 76 + i * 54, y: 454, w: 50, h: 70 };
  }
  const toWorld = (sx, sy) => new THREE.Vector3((sx - 400) * PX, 0, (sy - 292) * PX);
  function plotCentre(n) {
    const r = plotRect(n);
    return toWorld(r.x + r.w / 2, r.y + r.h / 2);
  }

  // Gable roof: a triangular prism, ridge along x, base at y = 0, 1 × 1 × 1
  function gableGeometry() {
    const v = [
      -0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5,        // front gable
      0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5,     // back gable
      -0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5,         // left slope
      -0.5, 0, 0.5, 0, 1, -0.5, -0.5, 0, -0.5,
      0.5, 0, 0.5, 0.5, 0, -0.5, 0, 1, -0.5,       // right slope
      0.5, 0, 0.5, 0, 1, -0.5, 0, 1, 0.5,
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  }

  // Soft round glow, drawn once to a canvas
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

  /* ---------- Region map: geography (approximate, stylised) ---------- */
  const LON0 = 27.085, LAT0 = -26.705;            // Van der Hoff Park ≈ the development, at the origin
  const geo = (lon, lat) => ({ x: (lon - LON0) * 1250, z: -(lat - LAT0) * 1400 });

  // Gentle hills; flat around the development so the site sits on level ground
  function terrainHeight(x, z) {
    const r = Math.hypot(x, z);
    const flat = range(r, 45, 110);
    const h =
      16 * Math.sin(x * 0.0041 + 1.3) * Math.cos(z * 0.0052 - 0.4) +
      9 * Math.sin(x * 0.0113 + z * 0.0071) +
      5 * Math.cos(z * 0.0137 - x * 0.0063) +
      2.5 * Math.sin(x * 0.031 + z * 0.027);
    return (h + 6) * flat;
  }

  const RIVERS = [
    // Vaal River, east to west
    [[28.15, -26.86], [27.95, -26.68], [27.75, -26.75], [27.55, -26.86], [27.45, -26.91], [27.25, -26.98], [27.0, -26.97], [26.75, -26.98], [26.5, -27.06]],
    // Mooi River through Potchefstroom
    [[27.13, -26.38], [27.1, -26.58], [27.075, -26.69], [27.12, -26.84], [27.19, -26.975]],
  ];
  const ROADS = [
    [[27.085, -26.705], [26.9, -26.77], [26.665, -26.852]],              // N12 to Klerksdorp
    [[27.085, -26.705], [27.3, -26.8], [27.455, -26.905]],               // R53 to Parys
    [[27.085, -26.705], [27.45, -26.55], [27.75, -26.6], [27.98, -26.73]], // N12/R59 towards the Vaal
  ];
  const TOWNS = [
    { name: "Potchefstroom", lon: 27.07, lat: -26.66 },
    { name: "Klerksdorp", lon: 26.665, lat: -26.852 },
    { name: "Parys", lon: 27.455, lat: -26.905 },
    { name: "Vereeniging", lon: 27.93, lat: -26.67 },
  ];
  // Where each sample development sits on the map
  const DEV_GEO = {
    "mooirivier-mews": { lon: LON0, lat: LAT0 },
    "bult-studios": { lon: 27.2, lat: -26.64 },   // nudged apart from Mooirivier so the pins don't overlap
    "klipdrift-rise": { lon: 26.645, lat: -26.835 },
    "vaaloewer-stands": { lon: 27.98, lat: -26.73 },
    "parys-mill": { lon: 27.47, lat: -26.9 },
  };

  /* =================================================================== */

  function create(canvas, opts) {
    const dev = opts.dev;
    const developments = opts.developments;
    const mobile = !!opts.mobile;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(COLORS.night, 10, 60);

    const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 200);
    const target = new THREE.Vector3();

    /* What story.js animates */
    const state = {
      assemble: 0,      // 0 exploded → 1 built (chapter 2)
      site: 0,          // the development's ground, roads and park fade in
      rise: 0,          // 0 → 1 the other homes go up (chapter 3)
      terrain: 0,       // the region map fades in (chapter 4)
      pins: 0,          // the development pins fly in
      shift: 1,         // frames the house off-centre so the text has room
      cam: { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 },
    };

    /* ---------- Lights: late-afternoon sun ---------- */
    const hemi = new THREE.HemisphereLight(0xd8d2c4, 0x18181a, 1.1);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe6bf, 3.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    const rim = new THREE.DirectionalLight(0x9fb3c8, 0.9);
    scene.add(rim);

    const P15 = plotCentre(HERO_PLOT);

    /* =============== 1. Plot 15: the detailed house =============== */
    const house = new THREE.Group();
    house.position.copy(P15);
    house.scale.setScalar(M);
    scene.add(house);

    const mat = {
      wall: new THREE.MeshStandardMaterial({ color: COLORS.wall, roughness: 0.85 }),
      wallShade: new THREE.MeshStandardMaterial({ color: COLORS.wallShade, roughness: 0.9 }),
      charcoal: new THREE.MeshStandardMaterial({ color: COLORS.charcoal, roughness: 0.6, metalness: 0.1 }),
      slab: new THREE.MeshStandardMaterial({ color: 0x9a978f, roughness: 0.95 }),
      gold: new THREE.MeshStandardMaterial({ color: COLORS.gold, roughness: 0.35, metalness: 0.65 }),
      timber: new THREE.MeshStandardMaterial({ color: 0xb09466, roughness: 0.7 }),
      glass: new THREE.MeshStandardMaterial({ color: COLORS.glass, roughness: 0.18, metalness: 0.0, emissive: new THREE.Color(COLORS.glow), emissiveIntensity: 0 }),
      lawn: new THREE.MeshStandardMaterial({ color: 0x3f4d3b, roughness: 1 }),
      paving: new THREE.MeshStandardMaterial({ color: 0x77746c, roughness: 0.95 }),
      pool: new THREE.MeshStandardMaterial({ color: 0x3f7a86, roughness: 0.15, metalness: 0.2, emissive: new THREE.Color(0x2a6f7d), emissiveIntensity: 0.25 }),
      leaf: new THREE.MeshStandardMaterial({ color: COLORS.tree, roughness: 0.9, flatShading: true }),
      trunk: new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 1 }),
    };

    // Every part knows where it ends up and where it floats before it's built
    const parts = [];
    function part(mesh, from, window, opts2 = {}) {
      mesh.castShadow = opts2.cast !== false;
      mesh.receiveShadow = true;
      const g = new THREE.Group();
      g.add(mesh);
      house.add(g);
      parts.push({
        g,
        home: { p: g.position.clone(), r: g.rotation.clone() },
        from: { p: new THREE.Vector3(...from.p).multiplyScalar(EXPLODE), r: new THREE.Euler(...(from.r || [0, 0, 0])), s: from.s ?? 1 },
        win: window,                       // [start, end] within state.assemble
        bob: Math.random() * Math.PI * 2,  // phase for the idle float
      });
      return mesh;
    }
    const box = (w, h, d, m, x, y, z) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      return b;
    };

    // Footprint (metres): plot 19 × 28, house centred, front facing +z
    // Ground: lawn and paving
    part(box(18.6, 0.12, 27.4, mat.lawn, 0, 0.06, 0), { p: [0, -4, 0], s: 0.001 }, [0.0, 0.16], { cast: false });
    part(box(5.6, 0.14, 9, mat.paving, -5.6, 0.14, 9.2), { p: [0, -5, 4] }, [0.04, 0.2], { cast: false });
    // Foundation slab
    part(box(15.4, 0.5, 10.4, mat.slab, -0.6, 0.35, 0), { p: [0, -10, 0], r: [0.25, 0, -0.1] }, [0.02, 0.24]);

    // Ground floor living volume + garage
    part(box(10, 3.1, 10, mat.wall, 1.8, 2.15, 0), { p: [6, 14, -4], r: [0.3, 0.6, 0.2] }, [0.24, 0.42]);
    part(box(5.2, 2.8, 6.6, mat.wallShade, -5.6, 2.0, 1.4), { p: [-16, 6, 4], r: [0, -0.7, 0.15] }, [0.28, 0.46]);
    // Garage door
    part(box(4.2, 2.2, 0.12, mat.charcoal, -5.6, 1.7, 4.76), { p: [-6, 2, 14], r: [0, 0.6, 0] }, [0.36, 0.52]);
    // Upper floor, cantilevered over the front
    part(box(8.6, 2.9, 8.4, mat.wall, 2.4, 5.15, 0.9), { p: [3, 20, 2], r: [-0.25, -0.5, 0.2] }, [0.34, 0.54]);

    // Glazing: big sliding doors downstairs, ribbon window upstairs, side window
    part(box(6.8, 2.5, 0.1, mat.glass, 2.6, 1.95, 5.06), { p: [4, 3, 16], r: [0, 0.4, 0] }, [0.42, 0.58], { cast: false });
    part(box(6.4, 1.5, 0.1, mat.glass, 2.6, 5.3, 5.16), { p: [6, 9, 18], r: [0, -0.4, 0] }, [0.44, 0.6], { cast: false });
    part(box(0.1, 1.6, 4.2, mat.glass, 6.86, 2.2, -1.5), { p: [14, 4, -2], r: [0, 0.6, 0] }, [0.44, 0.6], { cast: false });
    // Front door
    part(box(1.1, 2.3, 0.14, mat.timber, -1.9, 1.75, 5.08), { p: [-3, 1, 12], r: [0, 0.8, 0] }, [0.46, 0.6]);

    // Roof slabs with thin overhangs (charcoal), the brass fascia line
    part(box(11.2, 0.32, 11.2, mat.charcoal, 1.8, 3.86, 0), { p: [0, 24, 0], r: [0.12, 0.3, -0.2] }, [0.56, 0.72]);
    part(box(6.2, 0.3, 7.6, mat.charcoal, -5.6, 3.55, 1.4), { p: [-10, 18, 2], r: [-0.2, 0, 0.3] }, [0.56, 0.74]);
    part(box(9.6, 0.34, 9.4, mat.charcoal, 2.4, 6.78, 0.9), { p: [2, 30, 0], r: [0.2, -0.4, 0.15] }, [0.6, 0.78]);
    part(box(9.64, 0.08, 0.08, mat.gold, 2.4, 6.6, 5.62), { p: [12, 26, 8] }, [0.64, 0.8], { cast: false });

    // Timber screen: vertical brass-toned slats beside the upper window
    const slats = new THREE.Group();
    for (let i = 0; i < 9; i++) slats.add(box(0.12, 2.6, 0.18, mat.timber, -1.25 + i * 0.32, 0, 0));
    slats.position.set(-0.6, 5.15, 5.2);
    part(slats, { p: [-14, 8, 6], r: [0, 1.2, 0] }, [0.62, 0.8]);

    // Garden: boundary wall, pool, trees
    part(box(18.6, 0.9, 0.25, mat.wallShade, 0, 0.55, 13.6), { p: [0, -4, 6] }, [0.8, 0.9]);
    part(box(4, 0.12, 6, mat.pool, 6.6, 0.16, -9), { p: [0, -2, 0], s: 0.001 }, [0.82, 0.94], { cast: false });
    [[-6.5, -9.5, 1.3], [7.4, 9.6, 1.0], [-7.8, 10.6, 0.8]].forEach(([x, z, s], i) => {
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 2.2, 6), mat.trunk);
      trunk.position.y = 1.1;
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 0), mat.leaf);
      crown.position.y = 3.2;
      crown.castShadow = true;
      t.add(trunk, crown);
      t.position.set(x, 0.1, z);
      t.scale.setScalar(s);
      part(t, { p: [0, 0, 0], s: 0.001 }, [0.84 + i * 0.03, 0.98]);
    });

    // Soft shadow under the floating house before the site appears
    const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial({ opacity: 0.35, transparent: true }));
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.copy(P15).setY(0.005);
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);

    // A brass ring that marks plot 15 once the drone has risen
    const glowTex = glowTexture();
    const beacon = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 1.85, 64),
      new THREE.MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0, depthWrite: false })
    );
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.copy(P15).setY(0.03);
    scene.add(beacon);

    /* =============== 2. The development =============== */
    const site = new THREE.Group();
    scene.add(site);
    const siteMats = [];
    const fading = (m) => { m.transparent = true; m.opacity = 0; siteMats.push(m); return m; };

    // Site pad
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(760 * PX, 544 * PX), fading(new THREE.MeshStandardMaterial({ color: COLORS.pad, roughness: 1 })));
    pad.rotation.x = -Math.PI / 2;
    pad.receiveShadow = true;
    site.add(pad);

    // Loop road: a rounded rectangle with a hole, plus the gate road
    function roundedRect(x, y, w, h, r) {
      const s = new THREE.Shape();
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    }
    const outer = roundedRect((47 - 400) * PX, (109 - 292) * PX, 706 * PX, 344 * PX, 34 * PX);
    outer.holes.push(roundedRect((73 - 400) * PX, (135 - 292) * PX, 654 * PX, 292 * PX, 10 * PX));
    const road = new THREE.Mesh(new THREE.ShapeGeometry(outer, 12), fading(new THREE.MeshStandardMaterial({ color: COLORS.road, roughness: 0.9 })));
    road.rotation.x = Math.PI / 2;   // shape is drawn in x/y; lay it flat on x/z
    road.position.y = 0.012;
    road.receiveShadow = true;
    site.add(road);
    const gate = new THREE.Mesh(new THREE.PlaneGeometry(60 * PX, 28 * PX), road.material);
    gate.rotation.x = -Math.PI / 2;
    gate.position.copy(toWorld(30, 290)).setY(0.012);
    site.add(gate);

    // Park and clubhouse
    const park = new THREE.Mesh(new THREE.PlaneGeometry(616 * PX, 92 * PX), fading(new THREE.MeshStandardMaterial({ color: COLORS.park, roughness: 1 })));
    park.rotation.x = -Math.PI / 2;
    park.position.copy(toWorld(400, 364)).setY(0.015);
    park.receiveShadow = true;
    site.add(park);
    const club = new THREE.Mesh(new THREE.BoxGeometry(80 * PX, 0.5, 48 * PX), fading(new THREE.MeshStandardMaterial({ color: COLORS.wall, roughness: 0.8 })));
    club.position.copy(toWorld(400, 364)).setY(0.25);
    club.castShadow = club.receiveShadow = true;
    site.add(club);

    // Trees: park and site edge (one instanced mesh)
    const treeSpots = [];
    for (let i = 0; i < 14; i++) treeSpots.push(toWorld(120 + i * 44, 364 + (i % 2 ? 14 : -14)));
    const edgeStep = mobile ? 70 : 46;
    for (let x = 40; x <= 760; x += edgeStep) { treeSpots.push(toWorld(x, 28)); treeSpots.push(toWorld(x, 556)); }
    for (let y = 80; y <= 520; y += edgeStep) { treeSpots.push(toWorld(28, y)); treeSpots.push(toWorld(772, y)); }
    const treeMat = fading(new THREE.MeshStandardMaterial({ color: COLORS.tree, roughness: 0.9, flatShading: true }));
    const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0), treeMat, treeSpots.length);
    trees.castShadow = true;
    const tmp = new THREE.Object3D();
    treeSpots.forEach((p, i) => {
      const s = 0.8 + ((i * 37) % 10) / 20;
      tmp.position.set(p.x, 0.45 * s, p.z);
      tmp.scale.set(s, s * 1.15, s);
      tmp.rotation.set(0, i, 0);
      tmp.updateMatrix();
      trees.setMatrixAt(i, tmp.matrix);
    });
    site.add(trees);

    // Homes: body + gable roof per plot, coloured by status
    const N = dev.plots.length;
    const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), N);
    const roofs = new THREE.InstancedMesh(gableGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.15, flatShading: true }), N);
    bodies.castShadow = bodies.receiveShadow = roofs.castShadow = true;
    bodies.frustumCulled = roofs.frustumCulled = false;
    site.add(bodies, roofs);

    const homes = dev.plots.map((p, i) => {
      const c = plotCentre(p.n);
      const tall = p.type === "C";
      const front = p.n <= 12 || (p.n > 24 && p.n <= 36) ? 1 : -1;  // which way the home faces
      return {
        n: p.n, i, status: p.status,
        x: c.x, z: c.z + front * 0.35,
        w: 1.85, h: tall ? 0.95 : 0.72, d: 2.0, rh: 0.55,
        delay: c.distanceTo(P15) / 26,
      };
    });

    const colWall = new THREE.Color(COLORS.wall);
    const colSold = new THREE.Color(COLORS.roofSold);
    const colRes = new THREE.Color(COLORS.gold);
    function paintHomes() {
      homes.forEach((h) => {
        bodies.setColorAt(h.i, colWall);
        roofs.setColorAt(h.i, h.status === "reserved" ? colRes : colSold);
      });
      bodies.instanceColor.needsUpdate = roofs.instanceColor.needsUpdate = true;
    }

    // Open plots: a brass outline, a ghost of the home, and a soft glow
    const ghostEdges = (() => {
      const b = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.85, 0.8, 2.0));
      b.translate(0, 0.4, 0);
      const r = new THREE.EdgesGeometry(gableGeometry());
      r.scale(2.0, 0.55, 2.2);
      r.translate(0, 0.8, 0);
      return [b, r];
    })();
    homes.forEach((h) => {
      const r = plotRect(h.n);
      const g = new THREE.Group();
      g.position.set(h.x, 0, h.z);
      const lineMat = new THREE.LineBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0, depthWrite: false });
      ghostEdges.forEach((e) => g.add(new THREE.LineSegments(e, lineMat)));
      const ow = r.w * PX * 0.92, od = r.h * PX * 0.92;
      const outline = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-ow / 2, 0.03, -od / 2), new THREE.Vector3(ow / 2, 0.03, -od / 2),
          new THREE.Vector3(ow / 2, 0.03, od / 2), new THREE.Vector3(-ow / 2, 0.03, od / 2),
        ]),
        lineMat
      );
      const c = plotCentre(h.n);
      outline.position.set(c.x - h.x, 0, c.z - h.z);
      g.add(outline);
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(ow * 1.6, od * 1.4),
        new THREE.MeshBasicMaterial({ map: glowTex, color: COLORS.gold, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(c.x - h.x, 0.02, c.z - h.z);
      g.add(glow);
      site.add(g);
      h.ghost = { group: g, lineMat, glowMat: glow.material };
    });
    paintHomes();

    /* =============== 3. The region map =============== */
    const region = new THREE.Group();
    scene.add(region);
    const MAP_C = new THREE.Vector2(300, 90);
    const MAP_SIZE = new THREE.Vector2(2900, 1500);
    const terrainGeo = new THREE.PlaneGeometry(MAP_SIZE.x, MAP_SIZE.y, mobile ? 180 : 290, mobile ? 94 : 150);
    terrainGeo.rotateX(-Math.PI / 2);
    terrainGeo.translate(MAP_C.x, 0, MAP_C.y);
    const tp = terrainGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) tp.setY(i, terrainHeight(tp.getX(i), tp.getZ(i)) - 0.4);
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.ShaderMaterial({
      transparent: true,
      extensions: { derivatives: true },
      uniforms: {
        uOpacity: { value: 0 },
        uBase: { value: new THREE.Color(0x232325) },
        uLine: { value: new THREE.Color(COLORS.gold) },
        uCenter: { value: MAP_C },
        uSize: { value: MAP_SIZE },
        uFogNear: { value: 100 }, uFogFar: { value: 1000 },
        uFog: { value: new THREE.Color(COLORS.night) },
      },
      vertexShader: `
        varying vec3 vPos; varying float vDepth;
        void main() {
          vPos = position;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOpacity, uFogNear, uFogFar; uniform vec3 uBase, uLine, uFog; uniform vec2 uCenter, uSize;
        varying vec3 vPos; varying float vDepth;
        void main() {
          // contour lines every 3 units of height
          float h = vPos.y / 3.0;
          float c = abs(fract(h - 0.5) - 0.5) / max(fwidth(h), 1e-4);
          float contour = 1.0 - min(c, 1.0);
          // faint survey grid every 100 units
          vec2 q = vPos.xz / 100.0;
          vec2 gq = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), vec2(1e-4));
          float grid = 1.0 - min(min(gq.x, gq.y), 1.0);
          // light the slopes
          vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
          float lam = clamp(dot(n, normalize(vec3(-0.45, 0.8, 0.35))), 0.0, 1.0);
          vec3 col = uBase * (0.7 + 0.6 * lam) + uLine * contour * 0.32 + vec3(grid * 0.035);
          // fade at the map edges and into the distance
          vec2 d = abs(vPos.xz - uCenter) / (uSize * 0.5);
          float edge = 1.0 - smoothstep(0.55, 1.0, max(d.x, d.y));
          float fog = smoothstep(uFogNear, uFogFar, vDepth);
          col = mix(col, uFog, fog);
          gl_FragColor = vec4(col, uOpacity * edge);
        }`,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.renderOrder = -1;
    region.add(terrain);

    const regionMats = [];
    const surface = (lon, lat, lift) => {
      const p = geo(lon, lat);
      return new THREE.Vector3(p.x, terrainHeight(p.x, p.z) + lift, p.z);
    };
    RIVERS.forEach((pts) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([lo, la]) => surface(lo, la, 3)));
      const m = new THREE.MeshBasicMaterial({ color: COLORS.river, transparent: true, opacity: 0, depthWrite: false });
      regionMats.push([m, 0.85]);
      region.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 2.4, 5, false), m));
    });
    ROADS.forEach((pts) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([lo, la]) => surface(lo, la, 1.5)));
      const samples = curve.getPoints(120).map((p) => p.setY(terrainHeight(p.x, p.z) + 1.5));
      const m = new THREE.LineDashedMaterial({ color: COLORS.gold, transparent: true, opacity: 0, dashSize: 10, gapSize: 7, depthWrite: false });
      regionMats.push([m, 0.55]);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(samples), m);
      line.computeLineDistances();
      region.add(line);
    });

    // Development pins: a light beam and a glowing head
    const beamGeo = new THREE.CylinderGeometry(2.2, 2.2, 1, 12, 1, true);
    beamGeo.translate(0, 0.5, 0);
    const beamMatBase = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color(COLORS.gold) } },
      vertexShader: `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying float vY; void main(){ gl_FragColor = vec4(uColor, (1.0 - vY) * 0.85 * uOpacity); }`,
    });
    const pins = developments.map((d, i) => {
      const g = DEV_GEO[d.id] || { lon: LON0, lat: LAT0 };
      const p = geo(g.lon, g.lat);
      const base = new THREE.Vector3(p.x, terrainHeight(p.x, p.z), p.z);
      const main = i === 0;
      const height = main ? 220 : 130;
      const beamMat = beamMatBase.clone();
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.copy(base);
      beam.scale.set(main ? 1.6 : 1, 0.001, main ? 1.6 : 1);
      const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: COLORS.gold, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      head.scale.setScalar(main ? 70 : 46);
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(main ? 16 : 10, main ? 18 : 11.5, 48),
        new THREE.MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0, depthWrite: false })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.copy(base).setY(base.y + 1.6);
      region.add(beam, head, halo);
      return { id: d.id, d, base, height, beam, beamMat, head, halo, main, delay: i * 0.12, t: 0 };
    });
    const towns = TOWNS.map((t) => ({ ...t, pos: surface(t.lon, t.lat, 4) }));

    /* ---------- Layout and framing ---------- */
    let width = 1, height = 1;
    function resize() {
      const r = canvas.getBoundingClientRect();
      width = Math.max(1, r.width);
      height = Math.max(1, r.height);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    /* ---------- Per-frame update ---------- */
    const v = new THREE.Vector3();
    let time = 0;

    function updateHouse() {
      const a = state.assemble;
      const floatAmt = 1 - ease(range(a, 0, 0.25)); // idle float fades as building starts
      parts.forEach((pt) => {
        const t = easeInOut(range(a, pt.win[0], pt.win[1]));
        const k = 1 - t;
        const bob = Math.sin(time * 0.9 + pt.bob) * 0.6 * floatAmt * k;
        pt.g.position.set(
          pt.home.p.x + pt.from.p.x * k,
          pt.home.p.y + pt.from.p.y * k + bob,
          pt.home.p.z + pt.from.p.z * k
        );
        pt.g.rotation.set(
          pt.from.r.x * k + Math.sin(time * 0.5 + pt.bob) * 0.05 * floatAmt * k,
          pt.from.r.y * k + time * 0.06 * floatAmt * k,
          pt.from.r.z * k
        );
        pt.g.scale.setScalar(lerp(pt.from.s, 1, t) || 0.001);
      });
      // Lights come on with the keys
      mat.glass.emissiveIntensity = ease(range(a, 0.86, 1)) * 1.6;
      shadowCatcher.material.opacity = 0.35 * (1 - state.site);
    }

    let built = 0;
    function updateHomes() {
      built = 0;
      homes.forEach((h) => {
        const hidden = h.n === HERO_PLOT;
        const open = h.status === "available";
        const t = clamp01((state.rise - h.delay * 0.62) / 0.34);
        const up = ease(t);
        if (!open && !hidden && t >= 0.5) built++;
        const sy = open || hidden ? 0.0001 : Math.max(0.0001, up);
        tmp.position.set(h.x, (h.h * sy) / 2, h.z);
        tmp.rotation.set(0, 0, 0);
        if (sy <= 0.0001) tmp.scale.setScalar(0.0001);
        else tmp.scale.set(h.w, h.h * sy, h.d);
        tmp.updateMatrix();
        bodies.setMatrixAt(h.i, tmp.matrix);
        const rt = open || hidden ? 0 : ease(range(t, 0.55, 1));
        tmp.position.set(h.x, h.h * sy + (1 - rt) * 0.6, h.z);
        if (rt < 0.001) tmp.scale.setScalar(0.0001); // not built yet: no floating roof
        else tmp.scale.set(h.w + 0.2, h.rh * rt, h.d + 0.25);
        tmp.updateMatrix();
        roofs.setMatrixAt(h.i, tmp.matrix);
        // Ghosts on open plots
        const g = h.ghost;
        g.group.visible = open && !hidden;
        if (g.group.visible) {
          g.lineMat.opacity = up * 0.75 * (1 - state.terrain * 0.6);
          g.glowMat.opacity = up * (0.55 + 0.25 * Math.sin(time * 2 + h.n));
        }
      });
      bodies.instanceMatrix.needsUpdate = roofs.instanceMatrix.needsUpdate = true;
      beacon.material.opacity = ease(range(state.rise, 0.05, 0.4)) * (0.7 + 0.3 * Math.sin(time * 2.2)) * (1 - state.terrain);
    }

    function updateSite() {
      siteMats.forEach((m) => (m.opacity = state.site));
      site.visible = state.site > 0.001;
      const tr = state.terrain;
      terrainMat.uniforms.uOpacity.value = tr;
      regionMats.forEach(([m, max]) => (m.opacity = tr * max));
      region.visible = tr > 0.001;
      pins.forEach((p) => {
        p.t = ease(clamp01((state.pins - p.delay) / 0.4));
        p.beam.scale.y = Math.max(0.001, p.height * p.t);
        p.beamMat.uniforms.uOpacity.value = p.t;
        p.head.position.copy(p.base).setY(p.base.y + p.height * p.t + 4);
        p.head.material.opacity = p.t * (0.85 + 0.15 * Math.sin(time * 3 + p.delay * 10));
        p.halo.material.opacity = p.t * 0.8;
        const pulse = 1 + ((time * 0.6 + p.delay) % 1) * 1.4;
        p.halo.scale.setScalar(pulse);
        p.halo.material.opacity = p.t * 0.8 * (1 - ((time * 0.6 + p.delay) % 1));
      });
    }

    function updateCamera() {
      const c = state.cam;
      camera.position.set(c.x, c.y, c.z);
      target.set(c.tx, c.ty, c.tz);
      camera.lookAt(target);
      const dist = camera.position.distanceTo(target);
      camera.near = Math.max(0.02, dist * 0.004);
      camera.far = Math.max(60, dist * 12);
      // Frame the subject off-centre: right of the text on wide screens, above it on phones
      const s = state.shift;
      if (s > 0.001) {
        const wide = width > 720;
        camera.setViewOffset(width, height, wide ? -width * 0.2 * s : 0, wide ? 0 : height * 0.16 * s, width, height);
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
      scene.fog.near = dist * 1.4;
      scene.fog.far = dist * 4.2;
      terrainMat.uniforms.uFogNear.value = dist * 1.2;
      terrainMat.uniforms.uFogFar.value = dist * 3.2;

      // Sun and shadows follow the subject: tight on the house, wide over the site
      const spread = lerp(3.2, 24, ease(clamp01(state.rise * 1.3)));
      const sc = sun.shadow.camera;
      if (Math.abs(sc.right - spread) > 0.01) {
        sc.left = -spread; sc.right = spread; sc.top = spread; sc.bottom = -spread;
        sc.near = 0.5; sc.far = 120;
        sc.updateProjectionMatrix();
      }
      const focus = v.copy(P15).lerp(new THREE.Vector3(0, 0, 0), ease(clamp01(state.rise * 1.3)));
      sun.target.position.copy(focus);
      sun.position.copy(focus).add(new THREE.Vector3(-14, 18, 12).multiplyScalar(spread / 6));
      rim.position.copy(focus).add(new THREE.Vector3(12, 6, -14));
      sun.castShadow = state.terrain < 0.6;
    }

    function update(dt) {
      time += dt;
      updateHouse();
      updateHomes();
      updateSite();
      updateCamera();
    }

    function render() {
      renderer.render(scene, camera);
    }

    /* ---------- Screen positions for the HTML pins ---------- */
    function project(p) {
      v.copy(p).project(camera);
      return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, behind: v.z > 1 };
    }
    function pinScreens() {
      return pins.map((p) => ({ id: p.id, d: p.d, main: p.main, t: p.t, ...project(v.copy(p.base).setY(p.base.y + p.height * p.t + 14)) }));
    }
    function townScreens() {
      return towns.map((t) => ({ name: t.name, ...project(t.pos) }));
    }

    /* ---------- Live changes from the sales office ---------- */
    function setPlotStatus(n, status) {
      const h = homes.find((x) => x.n === n);
      if (!h) return;
      h.status = status;
      paintHomes();
    }

    resize();
    return {
      state, update, render, resize, setPlotStatus, pinScreens, townScreens,
      builtCount: () => built,
      plot15: P15.clone(),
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
