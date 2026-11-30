/* Century 21 SA concept: the 3D scene behind the home page story, built round Heiland (De Land Estate, Potchefstroom).
 *
 * The geometry is the real thing: A-Line Studio's working drawings for Gabrio Property Developers, modelled in Blender
 * and exported into heiland-data.js (window.HEILAND) by 3D Houses/Heiland Unit 18/unit18/export_web.py.
 *
 *   1. Unit 18, a 172 m² 3-bedroom house, floats as an exploded drawing over its own ground-floor plan. Scrolling
 *      settles it layer by layer: the slab, the brick courses, render and windows, the kitchen and furniture,
 *      the ceilings, the trusses, the roof sheets (chapters 1–2). Each part flies in the vertex shader.
 *   2. The estate: roads, lawn and walls come up, and the other 24 homes rise round it (chapter 3).
 *   3. Potchefstroom: the real street map (OpenStreetMap), rings round the estate, pins (chapter 4).
 *
 * The scene does not know about scrolling: story.js tweens the numbers in `state`.
 * Units: 1 world unit = 1 metre. Unit 18's centre is the origin; x east and z south on the plan (the plan's
 * north is 22.5° east of true north).
 */
window.Scene = (function () {
  "use strict";

  const D = window.HEILAND;
  const TOTAL = 25;
  const COLORS = { night: 0x1c1c1d, gold: 0xbeaf87, lit: 0xffc978, ground: 0x232325 };
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const range = (v, a, b) => clamp01((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;

  // Blender material -> colour, roughness, metalness (the house's own palette: red NFX brick, charcoal render and roof)
  const PALETTE = {
    nfx_face_brick: [0x8e4a37, 0.95], pier_brick: [0x83442f, 0.95], bagged_charcoal: [0x2c2e32, 0.9],
    render_charcoal: [0x2b2d31, 0.9], render_grey: [0x8a8a86, 0.95], plaster_white: [0xe7e3db, 0.9], ceiling: [0xefece5, 0.95],
    porcelain_600: [0xcdc7bd, 0.55], slab: [0x8a8781, 0.95], chromadek_x: [0x2e3034, 0.5, 0.35], chromadek_y: [0x2e3034, 0.5, 0.35],
    chromadek_obj_y: [0x2e3034, 0.5, 0.35], fascia_charcoal: [0x27292c, 0.5, 0.3], alu_charcoal: [0x1b1c1e, 0.4, 0.5],
    glass_dark: [0x1c2429, 0.2], garage_sectional: [0x2d2f32, 0.5, 0.3], garage_roller: [0x2d2f32, 0.5, 0.3],
    door_white: [0xe4e0d8, 0.6], door_oak: [0xb68c5e, 0.6], brushed_steel: [0xb6b6b4, 0.3, 0.8], matt_black: [0x161617, 0.5],
    stacked_stone: [0x6f6961, 0.95], pavers_charcoal: [0x3b3b3d, 0.95], road_pavers: [0x4b4b4d, 0.95], apron_pavers: [0x9f9a91, 0.95],
    lawn: [0x5d7c41, 1], lawn_far: [0x56733d, 1], soil: [0x3b2d21, 1], kerb: [0xa6a49e, 0.9], tank_green: [0x1e2f23, 0.6],
    cabinet_white: [0xe2ded6, 0.5], cabinet_charcoal: [0x2a2b2e, 0.5], oak: [0xc29a6b, 0.6], quartz: [0xe0dcd4, 0.35],
    hob_glass: [0x111214, 0.2], tv_glass: [0x0c0c0d, 0.2], ceramic: [0xededeb, 0.3], boucle: [0xd5ccbe, 0.95], linen: [0xe4dfd5, 0.95],
    teddy: [0xd3c6b1, 1], cushion: [0x5a6a5c, 0.95], throw: [0x9a5b3d, 0.95], art: [0xa07a5c, 0.8], art_b: [0x3a4542, 0.8],
    lamp_linen: [0xf3e7cf, 0.9], asphalt: [0x2b2b2d, 0.95], braai_glow: [0x4a1c08, 0.9],
  };
  const GLASS = ["glass", "obscure_glass"];
  const GLOW = ["downlight", "bulb", "lamp_linen"];

  // When each stage settles (0..1 of `assemble`) and how high it floats in the exploded drawing (m)
  const STAGE = {
    slab: { w: [0.0, 0.12], lift: 0.0 }, walls: { w: [0.1, 0.42], lift: 2.2 }, render: { w: [0.4, 0.52], lift: 3.2 },
    openings: { w: [0.44, 0.6], lift: 3.8 }, patio: { w: [0.5, 0.62], lift: 3.0 }, builtin: { w: [0.55, 0.7], lift: 5.0 },
    furniture: { w: [0.58, 0.72], lift: 5.6 }, decor: { w: [0.62, 0.74], lift: 6.0 }, ceiling: { w: [0.7, 0.8], lift: 8.0 },
    roof_frame: { w: [0.76, 0.88], lift: 10.0 }, roof: { w: [0.84, 1.0], lift: 12.5 },
  };

  function b64(s, Type) {
    const bin = atob(s);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Type(u8.buffer);
  }
  function decode(blk) {
    const [x0, y0, z0, x1, y1, z1] = blk.bbox;
    const sx = (x1 - x0) / 65535, sy = (y1 - y0) / 65535, sz = (z1 - z0) / 65535;
    return blk.groups.map((g) => {
      const q = b64(g.pos, Int16Array);
      const pos = new Float32Array(q.length);
      for (let i = 0; i < q.length; i += 3) {
        pos[i] = x0 + (q[i] + 32768) * sx;
        pos[i + 1] = y0 + (q[i + 1] + 32768) * sy;
        pos[i + 2] = z0 + (q[i + 2] + 32768) * sz;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      return { mat: g.mat, geo, part: g.part ? b64(g.part, Uint16Array) : null };
    });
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

  /* =================================================================== */
  function create(canvas, opts) {
    if (!D) throw new Error("heiland-data.js is missing");
    const mobile = !!opts.mobile;
    const dpr = window.devicePixelRatio || 1;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile || dpr < 2, alpha: true, powerPreference: "high-performance" });
    let pixelRatio = Math.min(dpr, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(COLORS.night, 60, 600);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 6000);
    const target = new THREE.Vector3();
    const state = {
      assemble: 0, site: 0, rise: 0, terrain: 0, pins: 0, shift: 1,
      cam: { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 },
    };

    /* ---------- Lights: a low warm sun from the west (late afternoon), a cool sky ---------- */
    const hemi = new THREE.HemisphereLight(0xe2dccd, 0x2a2a2e, 1.6);
    const sun = new THREE.DirectionalLight(0xffe2b8, 3.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    const rim = new THREE.DirectionalLight(0x9fb3c8, 0.7);
    scene.add(hemi, sun, sun.target, rim);

    /* ---------- The night ground, and the architect's drawing under Unit 18 ---------- */
    const base = new THREE.Mesh(new THREE.CircleGeometry(1400, 96), new THREE.MeshStandardMaterial({ color: COLORS.ground, roughness: 1 }));
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.06;
    base.receiveShadow = true;
    scene.add(base);
    const sh = D.sheet;
    const sheetTex = new THREE.TextureLoader().load(sh.uri);
    sheetTex.colorSpace = THREE.SRGBColorSpace;
    sheetTex.anisotropy = 4;
    const sheetMat = new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.9, transparent: true, opacity: 1 });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(sh.x1 - sh.x0, sh.z1 - sh.z0), sheetMat);
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.set((sh.x0 + sh.x1) / 2, -0.035, (sh.z0 + sh.z1) / 2);
    sheet.receiveShadow = true;
    scene.add(sheet);

    /* ---------- Materials ---------- */
    const U = { assemble: { value: 0 }, time: { value: 0 } };
    const FLY = `
      float tA = smoothstep(aWin.x, aWin.y, uAssemble);
      float kA = 1.0 - tA;
      transformed += aLift * kA + vec3(0.0, sin(uTime * 0.8 + aPhase) * 0.14 * kA, 0.0);`;
    function flying(mt) {
      mt.onBeforeCompile = (s) => {
        s.uniforms.uAssemble = U.assemble;
        s.uniforms.uTime = U.time;
        s.vertexShader = "attribute vec3 aLift;\nattribute vec2 aWin;\nattribute float aPhase;\nuniform float uAssemble;\nuniform float uTime;\n" +
          s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>" + FLY);
      };
      mt.customProgramCacheKey = () => "fly";
      return mt;
    }
    const depthFly = flying(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    const lit = { glass: [], glow: [] };
    function material(name, fly, side) {
      if (GLASS.includes(name)) {
        const m = new THREE.MeshStandardMaterial({ color: 0x3b4a52, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.5,
          emissive: new THREE.Color(COLORS.lit), emissiveIntensity: 0, side: THREE.DoubleSide });
        lit.glass.push(m);
        return fly ? flying(m) : m;
      }
      if (GLOW.includes(name)) {
        const m = new THREE.MeshStandardMaterial({ color: 0xf3e7cf, roughness: 0.6, emissive: new THREE.Color(COLORS.lit), emissiveIntensity: 0 });
        lit.glow.push(m);
        return fly ? flying(m) : m;
      }
      const p = PALETTE[name] || [0x9a9a96, 0.9];
      const m = new THREE.MeshStandardMaterial({ color: p[0], roughness: p[1], metalness: p[2] || 0, side: side || THREE.FrontSide });
      return fly ? flying(m) : m;
    }

    /* =============== 1. Unit 18, part by part =============== */
    const parts = D.blocks.house.parts;               // [stage, cx, cy, cz, course, top]
    const houseGroups = decode(D.blocks.house);
    const xs = parts.map((p) => p[1]);
    const xMin = Math.min(...xs), xMax = Math.max(...xs);
    const house = new THREE.Group();
    scene.add(house);
    const partWin = parts.map((p, i) => {
      const st = STAGE[D.stages[p[0]]] || STAGE.decor;
      let a = st.w[0], b = st.w[1];
      const sweep = (p[1] - xMin) / Math.max(1, xMax - xMin);      // west to east, like a crew working along
      if (D.stages[p[0]] === "walls") {
        const c = Math.min(8, p[4]);
        a = 0.1 + c * 0.035 + sweep * 0.03;
        b = a + 0.07;
      } else {
        const span = b - a;
        a += sweep * span * 0.45;
        b = a + span * 0.55;
      }
      const lift = st.lift;          // each layer hovers whole; walls still settle course by course
      return { a, b, lift, phase: (i * 2.399) % 6.283 };
    });
    houseGroups.forEach((g) => {
      const n = g.geo.attributes.position.count;
      const L = new Float32Array(n * 3), W = new Float32Array(n * 2), Ph = new Float32Array(n);
      for (let v = 0; v < n; v++) {
        const w = partWin[g.part[v]];
        L[v * 3 + 1] = w.lift;
        W[v * 2] = w.a;
        W[v * 2 + 1] = w.b;
        Ph[v] = w.phase;
      }
      g.geo.setAttribute("aLift", new THREE.BufferAttribute(L, 3));
      g.geo.setAttribute("aWin", new THREE.BufferAttribute(W, 2));
      g.geo.setAttribute("aPhase", new THREE.BufferAttribute(Ph, 1));
      const mesh = new THREE.Mesh(g.geo, material(g.mat, true));
      mesh.castShadow = !GLASS.includes(g.mat);
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = depthFly;
      mesh.frustumCulled = false;
      house.add(mesh);
    });
    const HERO = new THREE.Vector3(0, 0, 0);

    /* =============== 2. The estate =============== */
    // Units 15-17: Unit 18 again, finished, rising from the ground
    const neighbours = D.three_bed.slice(1).map(([x, y, z], k) => ({ x, z, delay: 0.05 + k * 0.08, up: 0 }));
    const nbMeshes = houseGroups.map((g) => {
      const m = new THREE.InstancedMesh(g.geo, material(g.mat, false), neighbours.length);
      m.castShadow = !GLASS.includes(g.mat);
      m.receiveShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
    // Unit 18's plot, drawn again for each of the four 3-bedroom units
    const lotGroups = decode(D.blocks.lot);
    const lotMeshes = lotGroups.map((g) => {
      const m = new THREE.InstancedMesh(g.geo, material(g.mat, false), 4);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
    // The 21 two-bedroom simplexes (some mirrored, so both faces are drawn)
    const twoGroups = decode(D.blocks.two);
    const twoMats = D.two_bed.map((u) => new THREE.Matrix4().fromArray(u.m));
    const twoPos = twoMats.map((m) => new THREE.Vector3().setFromMatrixPosition(m));
    const twoMeshes = twoGroups.map((g) => {
      const m = new THREE.InstancedMesh(g.geo, material(g.mat, false, THREE.DoubleSide), twoMats.length);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
    const maxD = Math.max(...twoPos.map((p) => Math.hypot(p.x, p.z)));
    const twoDelay = twoPos.map((p) => 0.12 + (Math.hypot(p.x, p.z) / maxD) * 0.55);
    // Roads, paving, lawn, the estate's walls, the gate
    const site = new THREE.Group();
    scene.add(site);
    decode(D.blocks.site).forEach((g) => {
      const m = new THREE.Mesh(g.geo, material(g.mat, false));
      m.receiveShadow = true;
      m.castShadow = !/lawn|pavers|asphalt|kerb/.test(g.mat);
      site.add(m);
    });
    // Trees and shrubs, low-poly; lamps, black and two-headed
    const tmp = new THREE.Object3D();
    const trees = D.plants.filter((p) => p[0] === "tree"), shrubs = D.plants.filter((p) => p[0] !== "tree");
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x55653f, roughness: 0.9, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 1 });
    const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), crownMat, trees.length + shrubs.length);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 1, 6), trunkMat, trees.length);
    crowns.castShadow = trunks.castShadow = true;
    crowns.frustumCulled = trunks.frustumCulled = false;
    scene.add(crowns, trunks);
    const lampN = D.lamps.length;
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x141415, roughness: 0.5, metalness: 0.4 });
    const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0x141415, roughness: 0.5, emissive: new THREE.Color(COLORS.lit), emissiveIntensity: 0 });
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 4.4, 8), lampMat, lampN);
    const heads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.23, 0.2, 0.18, 16), lampHeadMat, lampN * 2);
    poles.frustumCulled = heads.frustumCulled = false;
    scene.add(poles, heads);
    lit.glow.push(lampHeadMat);

    /* =============== 3. Potchefstroom: the real street map =============== */
    const MAP = window.POTCH_MAP || null;
    const LAT0 = -26.705, LON0 = 27.095;
    const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KZ = 110570;
    const HOME = opts.home || { lat: -26.6631, lon: 27.1134 };
    const mapX = (lon) => (lon - LON0) * KX - (HOME.lon - LON0) * KX;
    const mapZ = (lat) => -(lat - LAT0) * KZ + (HOME.lat - LAT0) * KZ;
    const offX = -(HOME.lon - LON0) * KX, offZ = (HOME.lat - LAT0) * KZ;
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
        m.rotation.x = Math.PI / 2;
        m.position.y = y;
        hood.add(m);
      });
    }
    if (MAP) {
      fillLayer(MAP.park, 0x2f3b2f, 0.9, -0.4);
      fillLayer(MAP.uni, 0x3a3428, 0.95, -0.35);
      if (!mobile) lineLayer(MAP.local, 0x8f8670, 0.16, 0);
      lineLayer(MAP.minor, 0xbeaf87, 0.55, 0.1);
      lineLayer(MAP.major, 0xe2d3a6, 0.9, 0.2);
      lineLayer(MAP.water, 0x6f8c99, 0.95, 0.3);
    }
    // Rings round the estate at 1, 2 and 3 km
    const RINGS = [1000, 2000, 3000];
    const rings = RINGS.map((r) => {
      const mt = new THREE.MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0, depthWrite: false });
      hoodMats.push([mt, r === 3000 ? 0.75 : 0.45]);
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 9, r + 9, 160), mt);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.5;
      hood.add(ring);
      return ring;
    });
    const glowTex = glowTexture();
    const PLACES = (opts.mapPins || []).map((p, i) => {
      const pos = new THREE.Vector3(mapX(p.lon), 0, mapZ(p.lat));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: p.kind === "home" ? 0xffe2a8 : COLORS.gold, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.setScalar(p.kind === "suburb" ? 260 + Math.min(p.count || 0, 40) * 14 : p.kind === "home" ? 420 : 200);
      glow.position.copy(pos).setY(10);
      hood.add(glow);
      let link = null;
      if (p.link) {
        const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 6, 0), new THREE.Vector3(pos.x, 6, pos.z)]);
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
      if (!force && w === width && Math.abs(h - height) < 120) return;
      width = w;
      height = h;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    /* ---------- Per-frame ---------- */
    const v = new THREE.Vector3();
    let time = 0, built = 0;
    const mtx = new THREE.Matrix4(), down = new THREE.Matrix4();

    function updateHouse() {
      U.assemble.value = state.assemble;
      U.time.value = time;
      const on = ease(range(state.assemble, 0.9, 1));
      lit.glass.forEach((m) => (m.emissiveIntensity = on * 0.55));
      lit.glow.forEach((m) => (m.emissiveIntensity = on * 1.4));
      sheetMat.opacity = 1 - ease(range(state.site, 0, 0.8));
      sheet.visible = sheetMat.opacity > 0.01;
    }

    function updateEstate() {
      const s = ease(state.site), r = state.rise;
      site.position.y = -2.2 * (1 - s);
      site.visible = s > 0.001;
      // the four plots come up with the site; the three neighbour houses and the simplexes rise after
      for (let k = 0; k < 4; k++) {
        const up = k === 0 ? s : ease(clamp01((r - (0.05 + (k - 1) * 0.08)) / 0.3));
        mtx.makeTranslation(D.three_bed[k][0], -2.5 * (1 - up), 0);
        lotMeshes.forEach((m) => m.setMatrixAt(k, mtx));
      }
      lotMeshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
      built = state.assemble > 0.95 ? 1 : 0;
      neighbours.forEach((n, k) => {
        const up = ease(clamp01((r - n.delay) / 0.3));
        if (up > 0.5) built++;
        mtx.makeTranslation(n.x, -7 * (1 - up), n.z);
        if (up < 0.001) mtx.makeScale(0.0001, 0.0001, 0.0001);
        nbMeshes.forEach((m) => m.setMatrixAt(k, mtx));
      });
      nbMeshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
      twoMats.forEach((m0, k) => {
        const up = ease(clamp01((r - twoDelay[k]) / 0.28));
        if (up > 0.5) built++;
        if (up < 0.001) mtx.makeScale(0.0001, 0.0001, 0.0001);
        else mtx.copy(down.makeTranslation(0, -7 * (1 - up), 0)).multiply(m0);
        twoMeshes.forEach((m) => m.setMatrixAt(k, mtx));
      });
      twoMeshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
      // plants grow, lamps come up with the site
      const grow = ease(clamp01((r - 0.1) / 0.6));
      let ci = 0;
      trees.forEach(([, x, y, z, h], i) => {
        const g = Math.max(0.0001, grow);
        tmp.position.set(x, y + h * 0.22 * g, z); tmp.scale.set(1, h * 0.45 * g, 1); tmp.rotation.set(0, 0, 0); tmp.updateMatrix();
        trunks.setMatrixAt(i, tmp.matrix);
        tmp.position.set(x, y + h * 0.62 * g, z); tmp.scale.set(h * 0.3 * g, h * 0.36 * g, h * 0.3 * g); tmp.rotation.set(0, i, 0); tmp.updateMatrix();
        crowns.setMatrixAt(ci++, tmp.matrix);
      });
      shrubs.forEach(([, x, y, z, h], i) => {
        const g = Math.max(0.0001, grow);
        tmp.position.set(x, y + h * 0.4 * g, z); tmp.scale.set(h * 0.55 * g, h * 0.45 * g, h * 0.55 * g); tmp.rotation.set(0, i, 0); tmp.updateMatrix();
        crowns.setMatrixAt(ci++, tmp.matrix);
      });
      crowns.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true;
      D.lamps.forEach(([x, z], i) => {
        const g = Math.max(0.0001, s);
        tmp.position.set(x, 2.2 * g - 0.06, z); tmp.scale.set(1, g, 1); tmp.rotation.set(0, 0, 0); tmp.updateMatrix();
        poles.setMatrixAt(i, tmp.matrix);
        [-0.62, 0.62].forEach((dx, j) => {
          tmp.position.set(x + dx, 4.65 * g, z); tmp.scale.setScalar(g); tmp.updateMatrix();
          heads.setMatrixAt(i * 2 + j, tmp.matrix);
        });
      });
      poles.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
    }

    function updateMap() {
      hoodMats.forEach(([mt, max]) => (mt.opacity = state.terrain * max));
      hood.visible = state.terrain > 0.001;
      PLACES.forEach((p) => {
        p.t = ease(clamp01((state.pins - p.delay) / 0.5));
        p.glow.material.opacity = p.t * (p.kind === "place" ? 0.5 : 0.85 + 0.15 * Math.sin(time * 3 + p.delay * 10));
        if (p.link) p.link.material.opacity = p.t * 0.75;
      });
      rings.forEach((ring, i) => { ring.scale.setScalar(Math.max(0.001, ease(clamp01((state.terrain - i * 0.15) / 0.6)))); });
    }

    const ESTATE = new THREE.Vector3(...D.estate_centre);
    function updateCamera() {
      const c = state.cam;
      camera.position.set(c.x, c.y, c.z);
      target.set(c.tx, c.ty, c.tz);
      camera.lookAt(target);
      const dist = camera.position.distanceTo(target);
      camera.near = Math.max(0.05, dist * 0.004);
      camera.far = Math.max(300, dist * 12);
      const s = state.shift;
      if (s > 0.001) {
        const wide = width > 720;
        camera.setViewOffset(width, height, wide ? -width * 0.2 * s : 0, wide ? 0 : height * 0.22 * s, width, height);
      } else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      scene.fog.near = dist * 1.6;
      scene.fog.far = dist * 5;
      // the sun's shadow box grows from the house to the whole estate
      const spread = lerp(20, 95, ease(clamp01(state.rise * 1.2)));
      const sc = sun.shadow.camera;
      if (Math.abs(sc.right - spread) > 0.01) {
        sc.left = -spread; sc.right = spread; sc.top = spread; sc.bottom = -spread;
        sc.near = 0.5; sc.far = 600;
        sc.updateProjectionMatrix();
      }
      const focus = v.copy(HERO).lerp(ESTATE, ease(clamp01(state.rise * 1.2)));
      sun.target.position.copy(focus);
      sun.position.copy(focus).add(new THREE.Vector3(-12, 17, 10).normalize().multiplyScalar(spread * 2.2));   // from behind the camera's left: the faces it sees are lit
      rim.position.copy(focus).add(new THREE.Vector3(14, 8, 16));
      sun.castShadow = state.terrain < 0.6;
    }

    function update(dt) {
      time += dt;
      updateHouse();
      updateEstate();
      updateMap();
      updateCamera();
    }
    let lastKey = "", slow = 0, settled = 0;
    function render(dtMs) {
      const c = state.cam;
      const key = [state.assemble, state.site, state.rise, state.terrain, state.pins, state.shift, c.x, c.y, c.z, c.tx, c.ty, c.tz, width, height].map((n) => Math.round(n * 1000)).join();
      const idleMotion = state.assemble < 0.999 || state.terrain > 0.02;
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
    function pinScreens() {
      return PLACES.map((p) => ({ ...p, home: p.kind === "home", place: p.place || (p.kind === "home" ? "below" : "above"), t: p.t, ...project(v.copy(p.pos).setY(20)) }));
    }

    resize();
    update(0);
    return {
      state, update, render, resize, pinScreens,
      townScreens: () => [],
      setPlotStatus: () => {},
      builtCount: () => built,
      total: TOTAL,
      plot15: HERO.clone(),
      estate: ESTATE.clone(),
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
