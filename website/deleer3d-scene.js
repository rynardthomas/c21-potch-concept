/* Century 21 SA concept: the 3D scene behind the home page story, built round De Leer Student Hub (Potchefstroom).
 *
 * The geometry is the real thing: A-Line Studio's drawings for Gabrio Property Developers (rev. 10, 8 Oct 2025, and the
 * unit data sheet DS 01 rev 7), modelled in Blender and exported into deleer3d-data.js (window.DELEER) by
 * 3D Houses/De Leer Student Hub/deleer/export_web.py and pack_web.py.
 *
 *   1. One studio unit floats as an exploded drawing over its own 1:25 lay-out. Scrolling settles it layer by layer:
 *      the floor, the brick and plaster in courses, windows and the door, the kitchenette and bathroom, the furniture,
 *      the ceiling (chapters 1-2). Each part flies in the vertex shader.
 *   2. The estate: paving, lawns and parking come up, the other 189 units rise block by block and floor by floor, then
 *      the walkways and roofs (chapter 3).
 *   3. Potchefstroom: the real street map (OpenStreetMap), rings round De Leer, pins (chapter 4).
 *
 * The scene does not know about scrolling: story.js tweens the numbers in `state`.
 * Units: 1 world unit = 1 metre; x east, y up, z south; the hero unit's centre is the origin.
 */
window.Scene = (function () {
  "use strict";

  const D = window.DELEER;
  const COLORS = { night: 0x1c1c1d, gold: 0xbeaf87, lit: 0xffc978, ground: 0x232325 };
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const range = (v, a, b) => clamp01((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;

  // Blender material -> colour, roughness, metalness (face brick, white plaster panels, charcoal roofs and screens)
  const PALETTE = {
    face_brick: [0x8e4a37, 0.95], bagged_charcoal: [0x2c2e32, 0.9], plaster_paint: [0xe3ded3, 0.9], plaster_paint_dark: [0x2b2d31, 0.9],
    plaster_white: [0xe7e3db, 0.9], ceiling: [0xefece5, 0.95], porcelain_430: [0xb9b4ab, 0.5], bath_tiles: [0xe8e6e1, 0.4],
    concrete: [0x8a8781, 0.95], slab_edge: [0xa8a49c, 0.9], chromadek: [0x2e3034, 0.5, 0.35], fascia_charcoal: [0x27292c, 0.5, 0.3],
    alu_charcoal: [0x1b1c1e, 0.4, 0.5], steel_charcoal: [0x1d1e20, 0.45, 0.6], cnc_screen: [0x26282b, 0.5, 0.5],
    door_charcoal: [0x2d2f32, 0.5, 0.2], door_white: [0xe4e0d8, 0.6], pavers: [0x7d7b77, 0.95], pavers_dark: [0x4d4c4b, 0.95],
    asphalt: [0x2b2b2d, 0.95], road_paint: [0xd8d6cf, 0.8], kerb: [0xa6a49e, 0.9], lawn: [0x5d7c41, 1], matt_black: [0x161617, 0.5],
    cabinet_charcoal: [0x2a2b2e, 0.5], cabinet_white: [0xe2ded6, 0.5], oak: [0xc29a6b, 0.6], granite: [0x2a2a2a, 0.3],
    brushed_steel: [0xb6b6b4, 0.3, 0.8], hob_glass: [0x111214, 0.2], ceramic: [0xededeb, 0.3], boucle: [0xd5ccbe, 0.95],
    linen: [0xe4dfd5, 0.95], linen_rust: [0x9a5b3d, 0.95], duvet: [0x46525b, 0.95], cushion_sand: [0xa08d72, 0.95],
    rug: [0xd3c6b1, 1], sheer_linen: [0xece6da, 0.95], print: [0xc9875f, 0.8],
  };
  const GLASS = ["glass", "obscure_glass"];
  const GLOW = ["print"];

  // When each stage settles (0..1 of `assemble`) and how high it floats in the exploded drawing (m)
  const STAGE = {
    slab: { w: [0.0, 0.14], lift: 0.0 }, walls: { w: [0.08, 0.46], lift: 1.6 }, openings: { w: [0.42, 0.6], lift: 2.6 },
    builtin: { w: [0.52, 0.72], lift: 3.4 }, furniture: { w: [0.6, 0.82], lift: 4.2 }, ceiling: { w: [0.8, 1.0], lift: 5.6 },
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

  // Cut a mesh down to the strip xa..xb (whole triangles outside go, triangles across the line are clipped)
  function clipX(geo, xa, xb) {
    const p = geo.attributes.position.array, out = [];
    const cut = (poly, d) => {
      const res = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], da = d(a), db = d(b);
        if (da >= 0) res.push(a);
        if ((da >= 0) !== (db >= 0)) {
          const t = da / (da - db);
          res.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
        }
      }
      return res;
    };
    for (let i = 0; i < p.length; i += 9) {
      let poly = [[p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]];
      poly = cut(cut(poly, (v) => v[0] - xa), (v) => xb - v[0]);
      for (let k = 1; k + 1 < poly.length; k++) out.push(...poly[0], ...poly[k], ...poly[k + 1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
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

  // A small sky scene (warm horizon, pale zenith, darker ground, a bright sun patch) turned into an environment map
  function skyEnvironment(renderer) {
    const sky = new THREE.Scene();
    const geo = new THREE.SphereGeometry(50, 32, 16);
    const col = [];
    const pos = geo.attributes.position;
    const zen = new THREE.Color(0xb9c6d2), hor = new THREE.Color(0xf1e2c8), gnd = new THREE.Color(0x3a3631), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 50;
      if (y >= 0) c.copy(hor).lerp(zen, Math.pow(y, 0.6)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 3));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    sky.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sunPatch = new THREE.Mesh(new THREE.CircleGeometry(7, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1d6).multiplyScalar(6) }));
    sunPatch.position.set(10, 17, -12).normalize().multiplyScalar(45);
    sunPatch.lookAt(0, 0, 0);
    sky.add(sunPatch);
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(sky, 0.02).texture;
    pm.dispose();
    return tex;
  }

  /* =================================================================== */
  function create(canvas, opts) {
    if (!D) throw new Error("deleer3d-data.js is missing");
    const mobile = !!opts.mobile;
    const TOTAL = D.total || 190;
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

    /* ---------- Lights: a warm morning sun from the north-east, a cool sky ---------- */
    // A soft sky all round (image-based light): what makes plaster, glass and metal read as real materials
    scene.environment = skyEnvironment(renderer);
    const hemi = new THREE.HemisphereLight(0xe2dccd, 0x2a2a2e, 0.75);
    const sun = new THREE.DirectionalLight(0xffe2b8, 3.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 2048 : 4096, mobile ? 2048 : 4096);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    const rim = new THREE.DirectionalLight(0x9fb3c8, 0.7);
    scene.add(hemi, sun, sun.target, rim);

    /* ---------- The night ground, and the unit's drawing under it ---------- */
    const base = new THREE.Mesh(new THREE.CircleGeometry(1400, 96), new THREE.MeshStandardMaterial({ color: COLORS.ground, roughness: 1 }));
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.06;
    base.receiveShadow = true;
    scene.add(base);
    const sh = D.sheet;
    const sheetTex = new THREE.TextureLoader().load(sh.uri);
    sheetTex.colorSpace = THREE.SRGBColorSpace;
    sheetTex.anisotropy = 4;
    const sheetMat = new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.9, transparent: true, opacity: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });   // between the pavers and the asphalt
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(sh.x1 - sh.x0, sh.z1 - sh.z0), sheetMat);
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.set((sh.x0 + sh.x1) / 2, -0.035, (sh.z0 + sh.z1) / 2);
    sheet.receiveShadow = true;
    scene.add(sheet);

    /* ---------- Materials: parts that fly in (the unit) and parts that rise (the estate) ---------- */
    const U = { assemble: { value: 0 }, time: { value: 0 }, rise: { value: 0 } };
    const FLY = `
      float tA = smoothstep(aWin.x, aWin.y, uAssemble);
      float kA = 1.0 - tA;
      transformed += aLift * kA + vec3(0.0, sin(uTime * 0.8 + aPhase) * 0.08 * kA, 0.0);`;
    const RISE = `
      float tR = smoothstep(aWin.x, aWin.y, uRise);
      transformed.y -= aDrop * (1.0 - tR);`;
    function shaderMat(mt, chunk, key) {
      const before = mt.onBeforeCompile, beforeKey = mt.customProgramCacheKey();
      mt.onBeforeCompile = (s, r) => {
        before.call(mt, s, r);
        s.uniforms.uAssemble = U.assemble;
        s.uniforms.uTime = U.time;
        s.uniforms.uRise = U.rise;
        s.vertexShader = "attribute vec3 aLift;\nattribute vec2 aWin;\nattribute float aPhase;\nattribute float aDrop;\nuniform float uAssemble;\nuniform float uTime;\nuniform float uRise;\n" +
          s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>" + chunk);
      };
      mt.customProgramCacheKey = () => key + "|" + beforeKey;
      return mt;
    }
    /* ---------- Surface detail: brick courses, paving joints, tile grout and a little noise ----------
       Drawn in the shader from each piece's own coordinates (the model has no texture maps), and faded out where
       the pattern would be finer than a pixel, so it never shimmers. */
    const DETAIL_GLSL = `
      varying vec3 vDP; varying vec3 vDN;
      float dHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float dNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(dHash(i), dHash(i + vec2(1, 0)), f.x), mix(dHash(i + vec2(0, 1)), dHash(i + vec2(1, 1)), f.x), f.y); }
      vec2 dFace(out float top) { vec3 n = abs(normalize(vDN)); top = step(0.7, n.y);
        return top > 0.5 ? vDP.xz : (n.x > n.z ? vec2(vDP.z, vDP.y) : vec2(vDP.x, vDP.y)); }
      // joints of a running-bond grid: returns 1 on a joint, faded by distance
      float dJoint(vec2 uv, vec2 size, float joint, float bond, out vec2 cell) {
        float row = floor(uv.y / size.y); uv.x += mod(row, 2.0) * size.x * bond;
        cell = vec2(floor(uv.x / size.x), row);
        vec2 f = fract(uv / size) * size; vec2 w = fwidth(uv) * 1.2;
        float j = 1.0 - smoothstep(joint, joint + w.x, f.x) * smoothstep(joint, joint + w.y, f.y);
        float fade = clamp(max(w.x / size.y, w.y / size.y) * 6.0 - 0.5, 0.0, 1.0);
        return mix(j, joint / size.y, fade);
      }`;
    const DETAIL = {
      brick: `{ float top; vec2 uv = dFace(top); vec2 cell; float j = dJoint(uv, vec2(0.232, 0.083), 0.011, 0.5, cell);
        vec3 b = diffuseColor.rgb * (0.82 + 0.32 * dHash(cell)) * (0.94 + 0.12 * dNoise(uv * 40.0));
        diffuseColor.rgb = mix(b, vec3(0.42, 0.40, 0.37), j * (1.0 - top)); }`,
      plaster: `{ float top; vec2 uv = dFace(top); diffuseColor.rgb *= 0.965 + 0.05 * dNoise(uv * 3.0) + 0.02 * dNoise(uv * 23.0); }`,
      pavers: `{ float top; vec2 uv = dFace(top); vec2 cell; float j = dJoint(uv, vec2(0.2, 0.1), 0.006, 0.5, cell);
        vec3 b = diffuseColor.rgb * (0.88 + 0.2 * dHash(cell)) * (0.95 + 0.08 * dNoise(uv * 9.0));
        diffuseColor.rgb = mix(b, diffuseColor.rgb * 0.62, j * top); }`,
      tiles: `{ float top; vec2 uv = dFace(top); vec2 cell; float j = dJoint(uv, vec2(0.6, 0.6), 0.004, 0.0, cell);
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.97 + 0.05 * dHash(cell)), diffuseColor.rgb * 0.8, j * top); }`,
      asphalt: `{ float top; vec2 uv = dFace(top); diffuseColor.rgb *= 0.88 + 0.16 * dNoise(uv * 6.0) + 0.1 * dNoise(uv * 55.0); }`,
      lawn: `{ float top; vec2 uv = dFace(top); diffuseColor.rgb *= 0.78 + 0.3 * dNoise(uv * 1.3) + 0.14 * dNoise(uv * 17.0); }`,
      concrete: `{ float top; vec2 uv = dFace(top); diffuseColor.rgb *= 0.92 + 0.1 * dNoise(uv * 4.0) + 0.06 * dNoise(uv * 37.0); }`,
    };
    const DETAIL_OF = { face_brick: "brick", plaster_paint: "plaster", plaster_white: "plaster", pavers: "pavers", pavers_dark: "pavers",
      porcelain_430: "tiles", bath_tiles: "tiles", asphalt: "asphalt", lawn: "lawn", concrete: "concrete" };
    function detailed(mt, kind) {
      const code = DETAIL[kind];
      if (!code) return mt;
      mt.onBeforeCompile = (s) => {
        s.vertexShader = "varying vec3 vDP; varying vec3 vDN;\n" + s.vertexShader.replace("void main() {", "void main() {\n  vDP = position; vDN = normal;");
        s.fragmentShader = DETAIL_GLSL + "\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n" + code);
      };
      mt.customProgramCacheKey = () => "detail-" + kind;
      return mt;
    }

    const flying = (mt) => shaderMat(mt, FLY, "fly");
    const rising = (mt) => shaderMat(mt, RISE, "rise");
    const depthFly = flying(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    const depthRise = rising(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    const lit = { glass: [], glow: [] };
    function material(name, mode, side) {
      const wrap = (m) => (mode === "fly" ? flying(m) : mode === "rise" ? rising(m) : m);
      if (GLASS.includes(name)) {
        const m = new THREE.MeshStandardMaterial({ color: 0x3b4a52, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.5,
          emissive: new THREE.Color(COLORS.lit), emissiveIntensity: 0, side: THREE.DoubleSide });
        lit.glass.push(m);
        return wrap(m);
      }
      const p = PALETTE[name] || [0x9a9a96, 0.9];
      const m = detailed(new THREE.MeshStandardMaterial({ color: p[0], roughness: p[1], metalness: p[2] || 0, side: side || THREE.FrontSide }), DETAIL_OF[name]);
      // The concrete roof slab's edge sits in exactly the same plane as the plastered wall below it, so the two used to
      // flicker against each other (the shimmering band under the roof). Push the bare concrete back so the paint wins.
      if (name === "concrete") { m.polygonOffset = true; m.polygonOffsetFactor = 3; m.polygonOffsetUnits = 12; }
      if (GLOW.includes(name)) { m.emissive = new THREE.Color(COLORS.lit); m.emissiveIntensity = 0; lit.glow.push(m); }
      return wrap(m);
    }

    /* =============== 1. The unit, part by part =============== */
    const parts = D.blocks.house.parts;               // [stage, cx, cy, cz, course]
    const houseGroups = decode(D.blocks.house);
    const xs = parts.map((p) => p[1]);
    const xMin = Math.min(...xs), xMax = Math.max(...xs);
    const house = new THREE.Group();
    scene.add(house);
    const partWin = parts.map((p, i) => {
      const name = D.stages[p[0]];
      const st = STAGE[name] || STAGE.furniture;
      let a = st.w[0], b = st.w[1];
      const sweep = (p[1] - xMin) / Math.max(1, xMax - xMin);
      if (name === "walls") {
        a = 0.08 + p[4] * 0.06;
        b = a + 0.1;
      } else {
        const span = b - a;
        a += sweep * span * 0.45;
        b = a + span * 0.55;
      }
      return { a, b, lift: st.lift, phase: (i * 2.399) % 6.283 };
    });
    // Walls rise course by course. A wall face is two long triangles; if they belonged to different courses (or bobbed
    // with different phases while floating) a thin crack opened along the diagonal: the streaks across the plaster and
    // the face brick. Now a wall triangle's course comes from its lowest corner, which both halves of a face share, and
    // all wall pieces float together.
    const isWall = (i) => D.stages[parts[i][0]] === "walls";
    const maxCourse = Math.max(0, ...parts.filter((p, i) => isWall(i)).map((p) => p[4]));
    let wallY0 = Infinity, wallY1 = -Infinity;
    houseGroups.forEach((g) => {
      const pos = g.geo.attributes.position;
      for (let v = 0; v < pos.count; v++) if (isWall(g.part[v])) { wallY0 = Math.min(wallY0, pos.getY(v)); wallY1 = Math.max(wallY1, pos.getY(v)); }
    });
    const courseH = (wallY1 - wallY0) / (maxCourse + 1 || 1);
    houseGroups.forEach((g) => {
      const n = g.geo.attributes.position.count;
      const pos = g.geo.attributes.position;
      const L = new Float32Array(n * 3), W = new Float32Array(n * 2), Ph = new Float32Array(n);
      for (let t = 0; t < n; t += 3) {
        const pi = g.part[t];
        let w = partWin[pi];
        if (isWall(pi)) {
          const minY = Math.min(pos.getY(t), pos.getY(t + 1), pos.getY(t + 2));
          const course = Math.min(maxCourse, Math.max(0, Math.floor((minY - wallY0) / courseH + 0.001)));
          const a = 0.08 + course * 0.06;
          w = { a, b: a + 0.1, lift: STAGE.walls.lift, phase: 1.3 };
        }
        for (let v = t; v < t + 3 && v < n; v++) {
          L[v * 3 + 1] = w.lift;
          W[v * 2] = w.a;
          W[v * 2 + 1] = w.b;
          Ph[v] = w.phase;
        }
      }
      g.geo.setAttribute("aLift", new THREE.BufferAttribute(L, 3));
      g.geo.setAttribute("aWin", new THREE.BufferAttribute(W, 2));
      g.geo.setAttribute("aPhase", new THREE.BufferAttribute(Ph, 1));
      const mesh = new THREE.Mesh(g.geo, material(g.mat, "fly"));
      mesh.castShadow = !GLASS.includes(g.mat);
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = depthFly;
      mesh.frustumCulled = false;
      house.add(mesh);
    });
    const HERO = new THREE.Vector3(0, 0, 0);

    /* =============== 2. The estate =============== */
    // Block order: the hero's ring first, then the other ring, Block 6, Block 5, the gate house
    const BLOCK_DELAY = { 1: 0.0, 2: 0.0, 3: 0.16, 4: 0.16, 6: 0.3, 5: 0.42, 7: 0.5, 0: 0.5 };
    const FLOOR_DT = 0.1;
    // the other 189 units: one shell per storey kind, instanced (mirrored pairs share a duct, so draw both faces)
    const units = [];
    const shellMeshes = {};
    ["g", "m", "t"].forEach((lv) => {
      const list = D.units[lv];
      const groups = decode(D.blocks["shell_" + lv]);
      shellMeshes[lv] = groups.map((g) => {
        const m = new THREE.InstancedMesh(g.geo, material(g.mat, null, THREE.DoubleSide), list.length);
        m.castShadow = !GLASS.includes(g.mat);
        m.receiveShadow = true;
        m.frustumCulled = false;
        scene.add(m);
        return m;
      });
      list.forEach((u, k) => {
        const m0 = new THREE.Matrix4().fromArray(u.m);
        const delay = (BLOCK_DELAY[u.b] || 0) + u.f * FLOOR_DT + Math.min(9, u.k) * 0.006;
        units.push({ lv, k, m0, delay, drop: (u.f + 1) * 2.89 + 1.5 });
      });
    });
    // end walls, stair cores, walkways, roofs, court buildings, the gate house: rise in the vertex shader
    const pieces = D.blocks.bars.pieces;               // [kind, block, floor, ymin, ymax]
    const pieceWin = pieces.map(([kind, blk, fl, y0, y1]) => {
      const d = (BLOCK_DELAY[blk] || 0.5) + (kind === 2 ? fl * FLOOR_DT + 0.08 : kind === 1 ? fl * FLOOR_DT : 0);
      return { a: d, b: d + 0.2, drop: y1 + 1.0 };
    });
    decode(D.blocks.bars).forEach((g) => {
      const n = g.geo.attributes.position.count;
      const W = new Float32Array(n * 2), Dr = new Float32Array(n);
      for (let v = 0; v < n; v++) {
        const w = pieceWin[g.part[v]];
        W[v * 2] = w.a;
        W[v * 2 + 1] = w.b;
        Dr[v] = w.drop;
      }
      g.geo.setAttribute("aWin", new THREE.BufferAttribute(W, 2));
      g.geo.setAttribute("aDrop", new THREE.BufferAttribute(Dr, 1));
      const m = new THREE.Mesh(g.geo, material(g.mat, "rise", THREE.DoubleSide));
      m.castShadow = !GLASS.includes(g.mat);
      m.receiveShadow = true;
      m.customDepthMaterial = depthRise;
      m.frustumCulled = false;
      scene.add(m);
    });
    // paving, lawns, parking, the street, the boundary wall
    const site = new THREE.Group();
    scene.add(site);
    // Flat ground pieces sit at almost the same height (asphalt, parking lines, paving, lawn). Pull each layer
    // slightly towards the camera in the depth test so they never fight over the same pixels while scrolling.
    // Order follows the real heights in the model: pavers (-40 mm), asphalt (-35), parking lines (-30), lawn (0), kerbs (+30).
    const GROUND_LAYER = { pavers: 1, pavers_dark: 1, asphalt: 3, road_paint: 4, lawn: 5, concrete: 5, kerb: 6 };
    // Oudebrug Street was modelled 600 m long (x -330..270) for a 120 m estate (x -47..71): from the drone and on the
    // map it read as a huge road. Keep the street, its kerbs, verge and markings to the estate plus about 30 m a side.
    const STREET = /asphalt|kerb|lawn|road_paint/, STREET_X = [-78, 102];
    decode(D.blocks.site).forEach((g) => {
      if (STREET.test(g.mat)) g.geo = clipX(g.geo, STREET_X[0], STREET_X[1]);
      const mt = material(g.mat, null);
      const layer = GROUND_LAYER[g.mat];
      if (layer) { mt.polygonOffset = true; mt.polygonOffsetFactor = -layer; mt.polygonOffsetUnits = -layer * 4; }
      const m = new THREE.Mesh(g.geo, mt);
      m.receiveShadow = true;
      m.castShadow = !/lawn|pavers|asphalt|kerb|road/.test(g.mat);
      site.add(m);
    });
    // Trees and shrubs, low-poly
    const tmp = new THREE.Object3D();
    const trees = D.plants.filter((p) => p[0] === "tree"), shrubs = D.plants.filter((p) => p[0] !== "tree");
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x55653f, roughness: 0.9, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 1 });
    const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), crownMat, Math.max(1, trees.length + shrubs.length));
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 1, 6), trunkMat, Math.max(1, trees.length));
    crowns.castShadow = trunks.castShadow = true;
    crowns.frustumCulled = trunks.frustumCulled = false;
    scene.add(crowns, trunks);

    /* =============== 3. Potchefstroom: the real street map =============== */
    const MAP = window.POTCH_MAP || null;
    const LAT0 = -26.705, LON0 = 27.095;
    const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KZ = 110570;
    const HOME = opts.home || { lat: -26.6834, lon: 27.1002 };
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
    // Rings round De Leer at 1, 2 and 3 km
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
      glow.scale.setScalar(p.kind === "home" ? 420 : 200);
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
    const mtx = new THREE.Matrix4(), down = new THREE.Matrix4(), hide = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);

    function updateHouse() {
      U.assemble.value = state.assemble;
      U.time.value = time;
      const on = ease(range(state.assemble, 0.9, 1));
      lit.glass.forEach((m) => (m.emissiveIntensity = on * 0.55));
      lit.glow.forEach((m) => (m.emissiveIntensity = on * 0.2));
      sheetMat.opacity = 1 - ease(range(state.site, 0, 0.8));
      sheet.visible = sheetMat.opacity > 0.01;
    }

    function updateEstate() {
      const s = ease(state.site), r = state.rise;
      U.rise.value = r;
      site.position.y = -2.2 * (1 - s);
      site.visible = s > 0.001;
      built = state.assemble > 0.95 ? 1 : 0;
      units.forEach((u) => {
        const up = ease(clamp01((r - u.delay) / 0.22));
        if (up > 0.5) built++;
        if (up < 0.001) mtx.copy(hide);
        else mtx.copy(down.makeTranslation(0, -u.drop * (1 - up), 0)).multiply(u.m0);
        shellMeshes[u.lv].forEach((m) => m.setMatrixAt(u.k, mtx));
      });
      ["g", "m", "t"].forEach((lv) => shellMeshes[lv].forEach((m) => (m.instanceMatrix.needsUpdate = true)));
      // plants grow as the estate fills
      const grow = ease(clamp01((r - 0.45) / 0.5));
      let ci = 0;
      const g = Math.max(0.0001, grow);
      trees.forEach(([, x, y, z, h], i) => {
        tmp.position.set(x, y + h * 0.22 * g, z); tmp.scale.set(1, h * 0.45 * g, 1); tmp.rotation.set(0, 0, 0); tmp.updateMatrix();
        trunks.setMatrixAt(i, tmp.matrix);
        tmp.position.set(x, y + h * 0.62 * g, z); tmp.scale.set(h * 0.3 * g, h * 0.36 * g, h * 0.3 * g); tmp.rotation.set(0, i, 0); tmp.updateMatrix();
        crowns.setMatrixAt(ci++, tmp.matrix);
      });
      shrubs.forEach(([, x, y, z, h], i) => {
        tmp.position.set(x, y + h * 0.4 * g, z); tmp.scale.set(h * 0.55 * g, h * 0.45 * g, h * 0.55 * g); tmp.rotation.set(0, i, 0); tmp.updateMatrix();
        crowns.setMatrixAt(ci++, tmp.matrix);
      });
      crowns.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true;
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
    const SUN_DIR = new THREE.Vector3(10, 17, -12).normalize(), ORIGIN = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const lightRot = new THREE.Matrix4(), lightInv = new THREE.Matrix4(), snapV = new THREE.Vector3();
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
      // Stable shadows. The shadow box used to grow smoothly with the scroll, and the sun followed the camera's focus,
      // so the shadow map's pixels slid over the walls and paving on every frame: that's the flicker on roof edges and
      // the parking. Now there are two fixed boxes (the unit, then the whole estate), the sun only moves in whole
      // shadow-map pixels, and the bias follows the pixel size.
      const estatePhase = state.rise > 0.02;
      const spread = estatePhase ? 110 : 14;
      const sc = sun.shadow.camera;
      if (sc.right !== spread) {
        sc.left = -spread; sc.right = spread; sc.top = spread; sc.bottom = -spread;
        sc.near = 0.5; sc.far = 700;
        sc.updateProjectionMatrix();
        const texel = (2 * spread) / sun.shadow.mapSize.x;
        sun.shadow.normalBias = texel * 2.5;
        sun.shadow.bias = -0.0008;
        sun.shadow.needsUpdate = true;
      }
      const focus = v.copy(estatePhase ? ESTATE : HERO);
      const texel = (2 * spread) / sun.shadow.mapSize.x;
      // snap the focus to the shadow map's grid, measured in the light's own view
      lightRot.lookAt(SUN_DIR, ORIGIN, UP);
      snapV.copy(focus).applyMatrix4(lightInv.copy(lightRot).transpose());
      snapV.x = Math.round(snapV.x / texel) * texel;
      snapV.y = Math.round(snapV.y / texel) * texel;
      focus.copy(snapV.applyMatrix4(lightRot));
      sun.target.position.copy(focus);
      sun.position.copy(focus).addScaledVector(SUN_DIR, spread * 2.2);   // a morning sun from the north-east
      rim.position.copy(focus).add(new THREE.Vector3(-14, 8, 16));
      // Out at the map the estate is a few pixels: stop redrawing the shadow map. (Switching castShadow off instead
      // rebuilt every material's shader mid-zoom, a visible stall.)
      const shadowsLive = state.terrain < 0.6;
      if (shadowsLive && !renderer.shadowMap.autoUpdate) sun.shadow.needsUpdate = true;
      renderer.shadowMap.autoUpdate = shadowsLive;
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
    // Compile every shader now, the map's included, so nothing stalls the first time it comes into view mid-scroll
    hood.visible = site.visible = true;
    renderer.compile(scene, camera);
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
