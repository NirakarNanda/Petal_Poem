// @ts-nocheck
/**
 * The Poem Garden engine: a realistic 3D flower garden (Three.js) where
 * every flower hides a poem. Ported faithfully from the original
 * single-file garden — same flowers, tree, mountains, sun, moon, bees,
 * fireflies and interactions.
 *
 * Poems live in lib/poems.ts; photographic CC0 assets in lib/assets.ts.
 * This runs only in the browser (started from components/PoemGarden.tsx).
 */
import * as THREE_NS from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as BufferGeometryUtils from "three/addons/utils/BufferGeometryUtils.js";
import { GARDEN, GOLDEN_POEM } from "./poems";
import {
  GROUND_TEXTURE,
  BARK_TEXTURE,
  BARK_NORMAL_TEXTURE,
  LEAF_CLUSTER_TEXTURE,
  EMPODIUM_MODEL,
  SORREL_MODEL,
} from "./assets";

export function startGarden() {
  const THREE = { ...THREE_NS, GLTFLoader, BufferGeometryUtils };
    
  "use strict";
  var errorBox = document.getElementById("error");
  function showError(msg) {
    errorBox.style.display = "block";
    errorBox.textContent = "The garden stumbled: " + msg;
  }
  window.addEventListener("error", function (e) { showError(e.message || "unknown error"); });
  window.addEventListener("unhandledrejection", function (e) { showError(String(e.reason || "unknown error")); });
  if (typeof THREE === "undefined") { showError("the 3D library could not load."); return; }

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var isSmall = Math.min(window.innerWidth, window.innerHeight) < 640;

  /* ---------------- poems: 48 originals, grouped by flower ---------------- */
  /* poems live in lib/poems.ts (GARDEN) */
  /* golden poem lives in lib/poems.ts (GOLDEN_POEM) */

  /* ---------------- seeded random ---------------- */
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry32(20261218);

  /* ---------------- renderer / scene ---------------- */
  var container = document.getElementById("scene");
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  var pixelRatio = Math.min(window.devicePixelRatio || 1, isSmall ? 1.3 : 1.25);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  /* software renderers (no GPU) get a lighter garden so it stays smooth */
  var softwareGL = false;
  try {
    var dbgExt = renderer.getContext().getExtension("WEBGL_debug_renderer_info");
    var gpuName = dbgExt ? String(renderer.getContext().getParameter(dbgExt.UNMASKED_RENDERER_WEBGL)) : "";
    softwareGL = /swiftshader|llvmpipe|software/i.test(gpuName);
  } catch (e) { softwareGL = false; }
  if (softwareGL) {
    renderer.setPixelRatio(0.42);
    renderer.shadowMap.enabled = false;
  }
  container.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe3ac96, 58, 245);
  var camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 460);

  var hemi = new THREE.HemisphereLight(0xffd9c2, 0x2e4a34, 0.9);
  scene.add(hemi);
  var sunLight = new THREE.DirectionalLight(0xffb37a, 2.3);
  sunLight.position.set(-27, 24, -40);
  sunLight.castShadow = !softwareGL;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -46; sunLight.shadow.camera.right = 46;
  sunLight.shadow.camera.top = 46; sunLight.shadow.camera.bottom = -46;
  sunLight.shadow.camera.near = 4; sunLight.shadow.camera.far = 130;
  sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight); scene.add(sunLight.target);
  var fill = new THREE.DirectionalLight(0xffd9c4, 0.5);
  fill.position.set(24, 16, 34);
  scene.add(fill);
  var rim = new THREE.DirectionalLight(0xff9d7a, 0.85);
  rim.position.set(-18, 9, -42);
  scene.add(rim);

  function softTexture() {
    var c = document.createElement("canvas"); c.width = c.height = 128;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  var softTex = softTexture();
  function glowSprite(color, scale, opacity) {
    var m = new THREE.SpriteMaterial({ map: softTex, color: color, transparent: true, opacity: opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    var s = new THREE.Sprite(m); s.scale.set(scale, scale, 1); return s;
  }


  /* ---------------- photographic + painted detail textures ----------------
     Bark / ground / leaf-cluster / scanned wildflowers: Poly Haven (CC0).
     Petal, leaf, moon, bee and wing detail is painted here at load. */
  var texLoader = new THREE.TextureLoader();
  function loadTex(url, srgb, repeat) {
    var t = texLoader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
    return t;
  }
  function makeCanvas(w, h, draw) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  /* petal: pale base deepening at the throat, veins fanning to a ruffled rim.
     Instance colour multiplies this, so one texture serves every flower. */
  var petalTex = makeCanvas(256, 256, function (g, w, h) {
    var grad = g.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, "#c4a8ae"); grad.addColorStop(0.22, "#e3d0d2");
    grad.addColorStop(0.55, "#f2e7e4"); grad.addColorStop(1, "#ffffff");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (var i = -9; i <= 9; i++) {
      g.strokeStyle = "rgba(145,112,118," + (0.05 - Math.abs(i) * 0.0035) + ")";
      g.lineWidth = i === 0 ? 1.6 : 1;
      g.beginPath(); g.moveTo(w / 2, h);
      g.quadraticCurveTo(w / 2 + i * 9, h * 0.52, w / 2 + i * 15.5, 6 + Math.abs(i) * 7);
      g.stroke();
    }
    for (var k = 0; k < 900; k++) {
      g.fillStyle = "rgba(" + (140 + rand() * 90 | 0) + "," + (105 + rand() * 70 | 0) + "," + (115 + rand() * 70 | 0) + ",0.13)";
      g.fillRect(rand() * w, rand() * h, 1.6, 1.6 + rand() * 3);
    }
    var sheen = g.createRadialGradient(w / 2, h * 0.3, 8, w / 2, h * 0.3, 150);
    sheen.addColorStop(0, "rgba(255,255,255,0.34)"); sheen.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = sheen; g.fillRect(0, 0, w, h);
  });
  var leafTex = makeCanvas(192, 256, function (g, w, h) {
    var grad = g.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, "#7d9a72"); grad.addColorStop(0.5, "#a9bf97"); grad.addColorStop(1, "#c4d4ae");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(240,246,220,0.85)"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 4); g.stroke();
    for (var i = 1; i < 11; i++) {
      var y = h - i * (h / 11);
      g.strokeStyle = "rgba(226,238,200,0.5)"; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w * 0.78, y - 16, w - 4, y - 34); g.stroke();
      g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w * 0.22, y - 16, 4, y - 34); g.stroke();
    }
    for (var k = 0; k < 700; k++) {
      g.fillStyle = "rgba(52,84,44," + (0.05 + rand() * 0.14) + ")";
      g.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });
  var centreTex = makeCanvas(192, 192, function (g, w, h) {
    g.fillStyle = "#eadfc2"; g.fillRect(0, 0, w, h);
    for (var k = 0; k < 650; k++) {
      var a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * w * 0.48;
      var x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r;
      g.fillStyle = rand() < 0.5 ? "rgba(120,88,40,0.55)" : "rgba(255,246,214,0.9)";
      g.beginPath(); g.arc(x, y, 1.6 + rand() * 2.6, 0, 6.29); g.fill();
    }
  });
  var moonTex = makeCanvas(512, 512, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    var grad = g.createRadialGradient(w * 0.38, h * 0.36, 30, w / 2, h / 2, w * 0.52);
    grad.addColorStop(0, "#e9e4d2"); grad.addColorStop(0.72, "#cfc9b8");
    grad.addColorStop(0.94, "#9aa0ae"); grad.addColorStop(1, "rgba(160,166,180,0)");
    g.fillStyle = grad; g.beginPath(); g.arc(w / 2, h / 2, w * 0.5, 0, 6.29); g.fill();
    g.save(); g.beginPath(); g.arc(w / 2, h / 2, w * 0.495, 0, 6.29); g.clip();
    var maria = [[0.36,0.34,0.17],[0.58,0.28,0.12],[0.66,0.48,0.15],[0.44,0.56,0.13],[0.3,0.62,0.1],[0.58,0.7,0.09],[0.74,0.66,0.07]];
    maria.forEach(function (m) {
      var mg = g.createRadialGradient(w * m[0], h * m[1], 4, w * m[0], h * m[1], w * m[2]);
      mg.addColorStop(0, "rgba(96,108,134,0.72)"); mg.addColorStop(1, "rgba(118,128,150,0)");
      g.fillStyle = mg; g.beginPath(); g.arc(w * m[0], h * m[1], w * m[2], 0, 6.29); g.fill();
    });
    for (var k = 0; k < 130; k++) {
      var a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * w * 0.46;
      var x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r, cr = 2 + rand() * 11;
      g.fillStyle = "rgba(112,120,138,0.5)";
      g.beginPath(); g.arc(x, y, cr, 0, 6.29); g.fill();
      g.strokeStyle = "rgba(255,255,248,0.5)"; g.lineWidth = 1.4;
      g.beginPath(); g.arc(x, y, cr, Math.PI * 0.9, Math.PI * 1.75); g.stroke();
    }
    var limb = g.createRadialGradient(w / 2, h / 2, w * 0.34, w / 2, h / 2, w * 0.5);
    limb.addColorStop(0, "rgba(70,80,105,0)"); limb.addColorStop(1, "rgba(70,80,105,0.34)");
    g.fillStyle = limb; g.fillRect(0, 0, w, h);
    g.restore();
  });
  var sunTex = makeCanvas(256, 256, function (g, w, h) {
    var grad = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(255,252,238,1)"); grad.addColorStop(0.34, "rgba(255,236,190,1)");
    grad.addColorStop(0.46, "rgba(255,196,120,0.92)"); grad.addColorStop(0.62, "rgba(255,150,84,0.34)");
    grad.addColorStop(1, "rgba(255,120,70,0)");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
  var beeTex = makeCanvas(256, 256, function (g, w, h) {
    var bands = [[0, "#3a2a1c"], [0.16, "#e8a83c"], [0.34, "#2e2015"], [0.5, "#f0b84a"],
                 [0.66, "#2e2015"], [0.8, "#e09a34"], [0.92, "#241812"]];
    for (var i = 0; i < bands.length; i++) {
      g.fillStyle = bands[i][1];
      g.fillRect(0, bands[i][0] * h, w, h * 0.2);
    }
    for (var k = 0; k < 2600; k++) { /* fuzz */
      g.strokeStyle = "rgba(" + (rand() < 0.6 ? "255,214,140" : "40,26,14") + "," + (0.12 + rand() * 0.3) + ")";
      g.lineWidth = 1;
      var x = rand() * w, y = rand() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 5, y + 3 + rand() * 5); g.stroke();
    }
  });
  var thoraxTex = makeCanvas(192, 192, function (g, w, h) {
    g.fillStyle = "#8a5f2c"; g.fillRect(0, 0, w, h);
    for (var k = 0; k < 3200; k++) {
      g.strokeStyle = "rgba(" + (rand() < 0.65 ? "240,196,110" : "70,44,20") + "," + (0.15 + rand() * 0.35) + ")";
      var x = rand() * w, y = rand() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 6, y + (rand() - 0.5) * 6); g.stroke();
    }
  });
  var wingTex = makeCanvas(256, 160, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    var grad = g.createRadialGradient(w * 0.2, h * 0.55, 6, w * 0.55, h * 0.5, w * 0.62);
    grad.addColorStop(0, "rgba(255,250,238,0.62)"); grad.addColorStop(0.7, "rgba(230,238,255,0.3)");
    grad.addColorStop(1, "rgba(210,224,255,0.05)");
    g.fillStyle = grad;
    g.beginPath(); g.ellipse(w * 0.52, h * 0.5, w * 0.48, h * 0.42, -0.12, 0, 6.29); g.fill();
    g.strokeStyle = "rgba(120,96,70,0.65)"; g.lineWidth = 2.2;
    g.beginPath(); g.ellipse(w * 0.52, h * 0.5, w * 0.48, h * 0.42, -0.12, 0, 6.29); g.stroke();
    g.lineWidth = 1.3; g.strokeStyle = "rgba(120,96,70,0.5)";
    [[0.95,0.22],[0.9,0.5],[0.78,0.78],[0.5,0.9]].forEach(function (p) {
      g.beginPath(); g.moveTo(6, h * 0.58);
      g.quadraticCurveTo(w * 0.45, h * (0.58 + p[1]) / 2, w * p[0], h * p[1]); g.stroke();
    });
  });
  function butterflyTex(base, accent, edge) {
    return makeCanvas(256, 256, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      function wing(cx, cy, rx, ry, rot) {
        var grad = g.createRadialGradient(18, h * 0.52, 8, cx, cy, rx * 1.25);
        grad.addColorStop(0, edge); grad.addColorStop(0.3, base); grad.addColorStop(0.78, accent); grad.addColorStop(1, edge);
        g.fillStyle = grad;
        g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, 6.29); g.fill();
        g.strokeStyle = edge; g.lineWidth = 7; g.stroke();
      }
      wing(w * 0.56, h * 0.3, w * 0.44, h * 0.27, -0.42);
      wing(w * 0.5, h * 0.72, w * 0.38, h * 0.25, 0.5);
      g.strokeStyle = "rgba(40,26,20,0.55)"; g.lineWidth = 2;
      [[0.94,0.14],[0.88,0.36],[0.8,0.66],[0.66,0.88]].forEach(function (p) {
        g.beginPath(); g.moveTo(10, h * 0.52); g.lineTo(w * p[0], h * p[1]); g.stroke();
      });
      g.fillStyle = "rgba(255,252,244,0.92)";
      [[0.86,0.18,7],[0.76,0.3,5],[0.9,0.42,5],[0.7,0.78,6],[0.56,0.88,4.5]].forEach(function (p) {
        g.beginPath(); g.arc(w * p[0], h * p[1], p[2], 0, 6.29); g.fill();
      });
    });
  }
  var dappleTex = makeCanvas(256, 256, function (g, w, h) {
    g.clearRect(0, 0, w, h);
    for (var k = 0; k < 240; k++) {
      var a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * w * 0.46;
      var x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r;
      var rad = 7 + rand() * 26;
      var grad = g.createRadialGradient(x, y, 1, x, y, rad);
      grad.addColorStop(0, "rgba(8,26,16,0.5)"); grad.addColorStop(1, "rgba(8,26,16,0)");
      g.fillStyle = grad; g.beginPath(); g.arc(x, y, rad, 0, 6.29); g.fill();
    }
  });

  /* wind: a ripple that travels across grass + stems, gusting with your pointer */
  var windTime = { value: 0 };
  var windStrength = { value: 1 };
  function addWind(material, amount) {
    material.onBeforeCompile = function (shader) {
      shader.uniforms.uWindTime = windTime;
      shader.uniforms.uWindStrength = windStrength;
      shader.vertexShader = "uniform float uWindTime;\nuniform float uWindStrength;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        ["#include <begin_vertex>",
         "#ifdef USE_INSTANCING",
         "  float wPhase = uWindTime * 2.1 - (instanceMatrix[3][0] + instanceMatrix[3][2]) * 0.32;",
         "  float wAmt = " + amount.toFixed(3) + " * uWindStrength * (0.3 + max(position.y, 0.0));",
         "  transformed.x += sin(wPhase) * wAmt;",
         "  transformed.z += cos(wPhase * 0.83) * wAmt * 0.6;",
         "#endif"].join("\n")
      );
    };
    material.customProgramCacheKey = function () { return "wind" + amount; };
    return material;
  }

  /* ---------------- sky, sun, moon, stars ---------------- */
  var skyUniforms = {
    topColor: { value: new THREE.Color(0x4a6aa8) },
    midColor: { value: new THREE.Color(0xeab09a) },
    botColor: { value: new THREE.Color(0xffdca6) }
  };
  var sky = new THREE.Mesh(
    new THREE.SphereGeometry(265, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: [
        "uniform vec3 topColor; uniform vec3 midColor; uniform vec3 botColor; varying vec3 vP;",
        "void main(){ float h = normalize(vP).y;",
        " vec3 c = h > 0.08 ? mix(midColor, topColor, smoothstep(0.08, 0.42, h))",
        "                  : mix(botColor, midColor, smoothstep(-0.06, 0.08, h));",
        " gl_FragColor = vec4(c, 1.0); }"
      ].join("\n")
    })
  );
  scene.add(sky);

  /* the sun: a bright disc inside layered warm halo, low over the ridge */
  var sunDisc = new THREE.Mesh(new THREE.CircleGeometry(7.2, 48),
    new THREE.MeshBasicMaterial({ map: sunTex, color: 0xffbe82, transparent: true, depthWrite: false, fog: false }));
  sunDisc.position.set(-14, 15, -124); scene.add(sunDisc);
  var sunGlow = glowSprite(0xffa668, 48, 0.72); sunGlow.position.copy(sunDisc.position); scene.add(sunGlow);
  var sunHalo = glowSprite(0xffc98f, 98, 0.26); sunHalo.position.copy(sunDisc.position); scene.add(sunHalo);

  /* the moon: cratered disc with a cool halo, rising as the sun sets */
  var moonDisc = new THREE.Mesh(new THREE.CircleGeometry(6.4, 48),
    new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  moonDisc.position.set(34, 6, -124); scene.add(moonDisc);
  var moonGlow = glowSprite(0xbcd2ff, 34, 0); moonGlow.position.copy(moonDisc.position); scene.add(moonGlow);

  /* sunset clouds: long soft bands catching the last light */
  var cloudMats = [];
  [[-58, 34, -150, 120, 13, 0xffb59d, 0.3], [8, 42, -158, 150, 15, 0xf2a7b8, 0.24],
   [66, 30, -146, 105, 11, 0xffc4a3, 0.26], [-96, 24, -118, 92, 10, 0xe89bb0, 0.22],
   [102, 40, -120, 98, 12, 0xf7b8a6, 0.2], [-20, 55, -165, 170, 16, 0xd9a4c4, 0.16]
  ].forEach(function (c) {
    var m = new THREE.SpriteMaterial({ map: softTex, color: c[5], transparent: true, opacity: c[6], depthWrite: false, fog: false });
    var sp = new THREE.Sprite(m);
    sp.position.set(c[0], c[1], c[2]); sp.scale.set(c[3], c[4], 1);
    scene.add(sp); cloudMats.push({ mat: m, base: c[6] });
  });

  var STAR_COUNT = 1700;
  var starPos = new Float32Array(STAR_COUNT * 3);
  for (var i = 0; i < STAR_COUNT; i++) {
    var sa = rand() * Math.PI * 2, se = Math.asin(rand() * 0.94 + 0.05), sr = 242;
    starPos[i * 3] = Math.cos(sa) * Math.cos(se) * sr;
    starPos[i * 3 + 1] = Math.sin(se) * sr;
    starPos[i * 3 + 2] = Math.sin(sa) * Math.cos(se) * sr;
  }
  var starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  var starMat = new THREE.PointsMaterial({ size: 2.0, sizeAttenuation: false, map: softTex, color: 0xeaf0ff, transparent: true, opacity: 0, depthWrite: false, fog: false });
  scene.add(new THREE.Points(starGeo, starMat));

  /* the Milky Way: a dense diagonal river of faint stars */
  var MW_COUNT = 1500;
  var mwPos = new Float32Array(MW_COUNT * 3);
  for (var mw = 0; mw < MW_COUNT; mw++) {
    var mt = (rand() - 0.5) * 2.1;
    var spread = (rand() + rand() + rand() - 1.5) * 0.14;
    var dir = new THREE.Vector3(Math.sin(mt) * 0.72 + spread, Math.cos(mt * 0.62) * 0.78 + spread * 0.5, -0.85 + spread).normalize();
    mwPos[mw * 3] = dir.x * 238; mwPos[mw * 3 + 1] = Math.abs(dir.y) * 238 + 14; mwPos[mw * 3 + 2] = dir.z * 238;
  }
  var mwGeo = new THREE.BufferGeometry();
  mwGeo.setAttribute("position", new THREE.BufferAttribute(mwPos, 3));
  var milkyMat = new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, map: softTex, color: 0xcdd9f5, transparent: true, opacity: 0, depthWrite: false, fog: false });
  scene.add(new THREE.Points(mwGeo, milkyMat));

  /* shooting stars */
  var meteors = [];
  for (var mi = 0; mi < 3; mi++) {
    var mSprite = glowSprite(0xdfeaff, 1, 0);
    mSprite.scale.set(10, 0.55, 1);
    mSprite.material.rotation = -0.42;
    mSprite.visible = false;
    scene.add(mSprite);
    meteors.push({ sprite: mSprite, active: false, life: 0, vx: 0, vy: 0 });
  }
  var nextMeteor = 4;

  /* ---------------- ground, mountains, trees ---------------- */
  var groundMat = new THREE.MeshStandardMaterial({
    map: loadTex(GROUND_TEXTURE, true, 42), roughness: 1, metalness: 0 });
  var ground = new THREE.Mesh(new THREE.CircleGeometry(165, 64), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  /* layered mountain ridges: forested feet, rock faces, snow catching
     the sunset, each farther range hazier than the one before */
  var mountainMats = [];
  function ridgeNoise(a, seed) {
    return Math.sin(a * 3 + seed) * 0.42 + Math.sin(a * 7 + seed * 1.7) * 0.28 +
           Math.sin(a * 13 + seed * 2.9) * 0.18 + Math.sin(a * 29 + seed * 4.3) * 0.12;
  }
  function makeRidge(radius, height, seed, forest, rock, snow, snowline) {
    var SEG = 240, ROWS = 6;
    var pos = [], col = [], idx = [];
    var cForest = new THREE.Color(forest), cRock = new THREE.Color(rock),
        cSnow = new THREE.Color(snow), cWarm = new THREE.Color(0xffc493), tmp = new THREE.Color();
    for (var si = 0; si <= SEG; si++) {
      var a = (si / SEG) * Math.PI * 2;
      var peak = height * Math.pow(Math.max(0.08, 0.62 + ridgeNoise(a, seed) * 0.62), 1.55);
      var sunFace = Math.max(0, -Math.sin(a) * 0.55 - Math.cos(a) * 0.45);
      for (var ri = 0; ri <= ROWS; ri++) {
        var t = ri / ROWS;
        var rr = radius + (1 - t) * 13 + ridgeNoise(a * 2, seed + ri) * 1.6 * t;
        var y = -2.5 + (peak + 2.5) * Math.pow(t, 1.35);
        pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
        var jag = ridgeNoise(a * 4, seed * 3 + ri) * 3.2;
        if (y > snowline + jag && t > 0.78) tmp.copy(cRock).lerp(cSnow, Math.min(1, (y - snowline - jag) / 6 + 0.3));
        else if (t > 0.45) tmp.copy(cForest).lerp(cRock, (t - 0.45) / 0.55);
        else tmp.copy(cForest);
        tmp.offsetHSL(0, 0, ridgeNoise(a * 5, seed + ri * 3.1) * 0.045 - t * 0.02);
        tmp.lerp(cWarm, sunFace * Math.max(0, t - 0.5) * 0.42);
        col.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (var sj = 0; sj < SEG; sj++) for (var rj = 0; rj < ROWS; rj++) {
      var a0 = sj * (ROWS + 1) + rj, b0 = (sj + 1) * (ROWS + 1) + rj;
      idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    var mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    mountainMats.push(mat);
    var mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);
    return mesh;
  }
  makeRidge(128, 34, 1.7, 0x4a6078, 0x77778e, 0xf3e2d2, 20);
  makeRidge(104, 24, 4.2, 0x35524a, 0x625e74, 0xf0dfcc, 16.5);
  makeRidge(82, 14.5, 8.9, 0x2e5240, 0x5d6076, 0xe9dccf, 12);

  /* valley mist drifting between the ridges */
  var mistMats = [];
  [[-52, 7, -92, 95, 11], [30, 6, -98, 110, 12], [88, 8, -62, 80, 10],
   [-94, 8, -52, 84, 10], [0, 4.5, -72, 90, 8]].forEach(function (m) {
    var mat = new THREE.SpriteMaterial({ map: softTex, color: 0xffd9c4, transparent: true, opacity: 0.17, depthWrite: false });
    var sp = new THREE.Sprite(mat);
    sp.position.set(m[0], m[1], m[2]); sp.scale.set(m[3], m[4], 1);
    scene.add(sp); mistMats.push(mat);
  });

  /* ---- realistic trees: tapered branching trunks in photographic bark,
          thousands of alpha-cut leaf clusters swaying in the wind ---- */
  var barkMat = new THREE.MeshStandardMaterial({
    map: loadTex(BARK_TEXTURE, true, 2),
    normalMap: loadTex(BARK_NORMAL_TEXTURE, false, 2),
    normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.95 });
  var leafClusterTex = loadTex(LEAF_CLUSTER_TEXTURE, true);
  var treeLeafMat = addWind(new THREE.MeshStandardMaterial({
    map: leafClusterTex, alphaTest: 0.34, side: THREE.DoubleSide,
    roughness: 0.88, metalness: 0,
    emissive: 0x2a4423, emissiveMap: leafClusterTex, emissiveIntensity: 0.42 }), 0.055);
  var leafCardGeo = new THREE.PlaneGeometry(1.85, 1.22, 2, 2);
  (function bendCard() {
    var pa = leafCardGeo.attributes.position;
    for (var vi = 0; vi < pa.count; vi++) {
      var vx = pa.getX(vi), vy = pa.getY(vi);
      pa.setZ(vi, Math.sin((vx / 1.85 + 0.5) * Math.PI) * 0.24 - Math.abs(vy) * 0.16);
    }
    leafCardGeo.computeVertexNormals();
  })();
  var HERO_TREE = { x: -16.5, z: -10 };
  function makeTree(tx, tz, scale, leafCount) {
    if (softwareGL) leafCount = Math.round(leafCount * 0.6);
    var branchGeos = [], anchors = [];
    function branch(start, dir, length, radius, depth) {
      var end = start.clone().addScaledVector(dir, length);
      end.x += (rand() - 0.5) * length * 0.14;
      end.z += (rand() - 0.5) * length * 0.14;
      var segLen = start.distanceTo(end);
      var geo = new THREE.CylinderGeometry(Math.max(radius * 0.6, 0.016), radius, segLen, depth < 2 ? 9 : 6, 2);
      geo.translate(0, segLen / 2, 0);
      var quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
      var mtx = new THREE.Matrix4().compose(start, quat, new THREE.Vector3(1, 1, 1));
      geo.applyMatrix4(mtx);
      branchGeos.push(geo);
      if (depth >= 3) anchors.push(end);
      if (depth >= 4) { anchors.push(end); return; }
      var kids = depth === 0 ? 4 : (rand() < 0.72 ? 3 : 2);
      for (var ki = 0; ki < kids; ki++) {
        var nd = dir.clone();
        var axis = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
        nd.applyAxisAngle(axis, 0.34 + rand() * 0.42);
        nd.y = Math.abs(nd.y) * 0.82 + 0.3;
        nd.normalize();
        branch(end, nd, length * (0.68 + rand() * 0.14), radius * 0.6, depth + 1);
      }
    }
    branch(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0.07, 1, 0.03).normalize(),
           3.9 * scale, 0.52 * scale, 0);
    /* roots flaring into the grass */
    for (var ri2 = 0; ri2 < 6; ri2++) {
      var ra = (ri2 / 6) * Math.PI * 2 + rand() * 0.5;
      var rootGeo = new THREE.CylinderGeometry(0.05 * scale, 0.2 * scale, 1.5 * scale, 6);
      rootGeo.translate(0, 0.75 * scale, 0);
      var rq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(Math.cos(ra) * 0.85, -0.42, Math.sin(ra) * 0.85).normalize());
      rootGeo.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(0, 0.55 * scale, 0), rq, new THREE.Vector3(1, 1, 1)));
      branchGeos.push(rootGeo);
    }
    var trunk = new THREE.Mesh(
      THREE.BufferGeometryUtils.mergeGeometries(branchGeos, false), barkMat);
    trunk.position.set(tx, 0, tz);
    trunk.castShadow = true; trunk.receiveShadow = true;
    scene.add(trunk);

    var leavesMesh = new THREE.InstancedMesh(leafCardGeo, treeLeafMat, leafCount);
    var d = new THREE.Object3D(), c = new THREE.Color();
    for (var li = 0; li < leafCount; li++) {
      var anchor = anchors[Math.floor(rand() * anchors.length)];
      var spread = (0.72 + rand() * 0.95) * scale;
      d.position.set(
        tx + anchor.x + (rand() + rand() - 1) * spread * 1.25,
        anchor.y + (rand() + rand() - 1) * spread * 0.72,
        tz + anchor.z + (rand() + rand() - 1) * spread * 1.25);
      d.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      d.scale.setScalar((0.92 + rand() * 1.05) * scale);
      d.updateMatrix();
      leavesMesh.setMatrixAt(li, d.matrix);
      if (rand() < 0.18) c.setHSL(0.09 + rand() * 0.04, 0.55, 0.66 + rand() * 0.2); /* sunset-kissed */
      else c.setHSL(0.27 + rand() * 0.07, 0.3 + rand() * 0.22, 0.66 + rand() * 0.3);
      leavesMesh.setColorAt(li, c);
    }
    leavesMesh.instanceMatrix.needsUpdate = true;
    if (leavesMesh.instanceColor) leavesMesh.instanceColor.needsUpdate = true;
    leavesMesh.receiveShadow = true;
    scene.add(leavesMesh);
    /* dappled shade pooling under the canopy */
    var dapple = new THREE.Mesh(new THREE.CircleGeometry(6.4 * scale, 36),
      new THREE.MeshBasicMaterial({ map: dappleTex, transparent: true, opacity: 0.62, depthWrite: false }));
    dapple.rotation.x = -Math.PI / 2;
    dapple.position.set(tx + 1.4 * scale, 0.03, tz + 0.8 * scale);
    dapple.renderOrder = 1;
    scene.add(dapple);
  }
  makeTree(HERO_TREE.x, HERO_TREE.z, 1.18, isSmall ? 1500 : 2300);
  makeTree(13.5, -13, 1.02, isSmall ? 750 : 1100);
  makeTree(-21, 8, 0.86, isSmall ? 550 : 800);
  makeTree(22, 10, 0.78, isSmall ? 450 : 650);
  for (var dti = 0; dti < 11; dti++) {
    var dta = rand() * Math.PI * 2, dtr = 40 + rand() * 24;
    var dtx = Math.cos(dta) * dtr, dtz = Math.sin(dta) * dtr;
    if (dtz > 16 && Math.abs(dtx) < 32) continue;
    makeTree(dtx, dtz, 0.85 + rand() * 0.55, isSmall ? 280 : 450);
  }

  /* ---------------- the flowers ---------------- */
  var FLOWER_COUNT = softwareGL ? 240 : (isSmall ? 400 : 560);
  var PETALS = 6;
  var flowers = [];
  var cellPoems = {};
  for (var fi = 0; fi < FLOWER_COUNT; fi++) {
    var fr = 29 * Math.sqrt(rand());
    var fa = rand() * Math.PI * 2;
    var fx = Math.cos(fa) * fr, fz = Math.sin(fa) * fr;
    var group = GARDEN[Math.floor(rand() * GARDEN.length)];
    var cellKey = Math.floor(fx / 4) + ":" + Math.floor(fz / 4);
    var used = cellPoems[cellKey] || (cellPoems[cellKey] = {});
    var poemIdx = Math.floor(rand() * group.poems.length), guard = 0;
    while (used[group.type + poemIdx] && guard++ < 12) poemIdx = Math.floor(rand() * group.poems.length);
    used[group.type + poemIdx] = true;
    flowers.push({
      x: fx, z: fz,
      h: 0.92 + rand() * 1.02,
      scale: 0.64 + rand() * 0.46,
      tilt: (rand() - 0.5) * 0.35,
      rot: rand() * Math.PI * 2,
      group: group,
      color: group.colors[Math.floor(rand() * group.colors.length)],
      poem: group.poems[poemIdx],
      golden: false
    });
  }
  /* one hidden golden flower, near enough to find, special enough to hunt */
  var goldenIdx = 0, goldenBest = Infinity;
  flowers.forEach(function (f, idx) {
    var d = (f.x - 4) * (f.x - 4) + (f.z - 9) * (f.z - 9);
    if (d < goldenBest) { goldenBest = d; goldenIdx = idx; }
  });
  var gf = flowers[goldenIdx];
  gf.golden = true; gf.color = 0xffc93c; gf.centerOverride = 0xfff2b0;
  gf.scale *= 1.42; gf.h += 0.42; gf.poem = GOLDEN_POEM;

  var dummy = new THREE.Object3D();
  var tmpColor = new THREE.Color();

  /* a real petal / leaf shape: narrow throat, broad belly, cupped across
     its width, arching then drooping, with a whisper of ruffle at the rim */
  function bladeGeometry(len, width, segU, segV, cup, droop, pointed) {
    var pos = [], uv = [], idx = [];
    for (var vi = 0; vi <= segV; vi++) {
      var v = vi / segV;
      var profile = pointed
        ? Math.pow(Math.sin(Math.PI * Math.pow(v, 0.78)), 0.72)
        : Math.pow(Math.sin(Math.PI * (0.04 + 0.8 * v)), 0.55);
      for (var ui = 0; ui <= segU; ui++) {
        var u = ui / segU, across = u * 2 - 1;
        pos.push(
          across * width * 0.5 * profile,
          cup * across * across * width + Math.sin(v * Math.PI) * len * 0.055 -
            droop * v * v * len + Math.sin(u * 9.4) * 0.007 * v * v * v,
          v * len - droop * v * v * len * 0.35);
        uv.push(u, v);
      }
    }
    for (var vj = 0; vj < segV; vj++) for (var uj = 0; uj < segU; uj++) {
      var a0 = vj * (segU + 1) + uj, b0 = a0 + segU + 1;
      idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }

  var stemGeo = new THREE.CylinderGeometry(0.026, 0.05, 1, 6, 2);
  stemGeo.translate(0, 0.5, 0);
  (function bendStem() {
    var pa = stemGeo.attributes.position;
    for (var vi = 0; vi < pa.count; vi++) {
      var y = pa.getY(vi);
      pa.setX(vi, pa.getX(vi) + y * y * 0.07);
    }
    stemGeo.computeVertexNormals();
  })();
  var stems = new THREE.InstancedMesh(stemGeo,
    addWind(new THREE.MeshStandardMaterial({ color: 0x3f7a48, roughness: 0.82 }), 0.045), FLOWER_COUNT);

  var leafGeo = bladeGeometry(0.82, 0.36, 4, 5, 0.34, 0.34, true);
  var leaves = new THREE.InstancedMesh(leafGeo,
    addWind(new THREE.MeshStandardMaterial({
      map: leafTex, roughness: 0.78, side: THREE.DoubleSide }), 0.05), FLOWER_COUNT * 2);

  var petalGeo = bladeGeometry(0.7, 0.52, 6, 7, 0.2, 0.16, false);
  var petalMat = addWind(new THREE.MeshStandardMaterial({
    map: petalTex, roughness: 0.55, metalness: 0, side: THREE.DoubleSide,
    emissive: 0xffffff, emissiveIntensity: 0 }), 0.16);
  var PETAL_LAYERS = 13; /* 8 outer + 5 inner, like a real open bloom */
  var petals = new THREE.InstancedMesh(petalGeo, petalMat, FLOWER_COUNT * PETAL_LAYERS);

  var sepalGeo = bladeGeometry(0.44, 0.21, 3, 4, 0.36, 0.5, true);
  var sepals = new THREE.InstancedMesh(sepalGeo,
    addWind(new THREE.MeshStandardMaterial({
      map: leafTex, roughness: 0.85, side: THREE.DoubleSide }), 0.14), FLOWER_COUNT * 5);

  var centreGeo = new THREE.SphereGeometry(0.19, 9, 6); centreGeo.scale(1, 0.58, 1);
  var centres = new THREE.InstancedMesh(centreGeo,
    addWind(new THREE.MeshStandardMaterial({ map: centreTex, roughness: 0.92 }), 0.16), FLOWER_COUNT);

  var stamenGeo = new THREE.OctahedronGeometry(0.045); stamenGeo.scale(1, 1.8, 1);
  var stamens = new THREE.InstancedMesh(stamenGeo,
    addWind(new THREE.MeshStandardMaterial({ roughness: 0.7, emissive: 0xffdf9a, emissiveIntensity: 0.14 }), 0.16),
    FLOWER_COUNT * 5);

  var shadowGeo = new THREE.CircleGeometry(0.42, 18); shadowGeo.rotateX(-Math.PI / 2);
  var shadows = new THREE.InstancedMesh(shadowGeo,
    new THREE.MeshBasicMaterial({ color: 0x0c2416, transparent: true, opacity: 0.17, depthWrite: false }), FLOWER_COUNT);
  var hitGeo = new THREE.SphereGeometry(0.66, 8, 6);
  var hitMesh = new THREE.InstancedMesh(hitGeo,
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }), FLOWER_COUNT);

  flowers.forEach(function (f, idx) {
    dummy.rotation.order = "XYZ";
    dummy.position.set(f.x, 0, f.z); dummy.rotation.set(0, f.rot, 0); dummy.scale.set(1, f.h, 1);
    dummy.updateMatrix(); stems.setMatrixAt(idx, dummy.matrix);
    stems.setColorAt(idx, tmpColor.setHSL(0.33 + rand() * 0.04, 0.42, 0.3 + rand() * 0.14));

    for (var lf = 0; lf < 2; lf++) {
      dummy.position.set(f.x + Math.sin(f.rot + lf * 2.4) * 0.05, f.h * (0.34 + lf * 0.24), f.z + Math.cos(f.rot + lf * 2.4) * 0.05);
      dummy.rotation.order = "YXZ";
      dummy.rotation.set(0.5 + rand() * 0.3, f.rot + lf * 2.4 + (rand() - 0.5) * 0.7, 0);
      dummy.scale.setScalar(f.scale * (0.85 + rand() * 0.4));
      dummy.updateMatrix(); leaves.setMatrixAt(idx * 2 + lf, dummy.matrix);
      leaves.setColorAt(idx * 2 + lf, tmpColor.setHSL(0.3 + rand() * 0.05, 0.34, 0.52 + rand() * 0.26));
    }

    dummy.rotation.order = "XYZ";
    dummy.position.set(f.x + 0.1, 0.02, f.z + 0.06); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(f.scale);
    dummy.updateMatrix(); shadows.setMatrixAt(idx, dummy.matrix);

    var headX = f.x + Math.sin(f.rot) * 0.07 * f.h, headZ = f.z + Math.cos(f.rot) * 0.07 * f.h;
    f.headX = headX; f.headZ = headZ;
    dummy.position.set(headX, f.h, headZ); dummy.rotation.set(f.tilt * 0.5, f.rot, f.tilt * 0.3);
    dummy.scale.setScalar(f.scale);
    dummy.updateMatrix(); centres.setMatrixAt(idx, dummy.matrix);
    centres.setColorAt(idx, tmpColor.set(f.centerOverride || f.group.center));

    dummy.position.set(headX, f.h, headZ); dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(Math.max(f.scale, 0.98));
    dummy.updateMatrix(); hitMesh.setMatrixAt(idx, dummy.matrix);

    for (var st = 0; st < 5; st++) {
      var sa2 = f.rot + (st / 5) * Math.PI * 2;
      dummy.position.set(headX + Math.cos(sa2) * 0.1 * f.scale, f.h + 0.13 * f.scale,
                         headZ + Math.sin(sa2) * 0.1 * f.scale);
      dummy.rotation.set(Math.sin(sa2) * 0.4, 0, Math.cos(sa2) * 0.4);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix(); stamens.setMatrixAt(idx * 5 + st, dummy.matrix);
      stamens.setColorAt(idx * 5 + st, tmpColor.setHSL(0.11 + rand() * 0.03, 0.85, 0.62 + rand() * 0.16));
    }

    for (var sp = 0; sp < 5; sp++) {
      dummy.position.set(headX, f.h - 0.05, headZ);
      dummy.rotation.order = "YXZ";
      dummy.rotation.set(0.72 + f.tilt, f.rot + (sp / 5) * Math.PI * 2 + 0.3, 0);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix(); sepals.setMatrixAt(idx * 5 + sp, dummy.matrix);
      sepals.setColorAt(idx * 5 + sp, tmpColor.setHSL(0.32, 0.4, 0.42 + rand() * 0.16));
    }

    for (var p = 0; p < PETAL_LAYERS; p++) {
      var inner = p >= 8;
      var ang = f.rot + ((p - (inner ? 8 : 0)) / (inner ? 5 : 8)) * Math.PI * 2 + (inner ? 0.31 : 0) + (rand() - 0.5) * 0.09;
      dummy.position.set(headX, f.h + (inner ? 0.045 : 0), headZ);
      dummy.rotation.order = "YXZ";
      dummy.rotation.set((inner ? -0.78 : -0.34) + f.tilt + (rand() - 0.5) * 0.14, ang, (rand() - 0.5) * 0.16);
      dummy.scale.setScalar(f.scale * (inner ? 0.62 : 1) * (0.92 + rand() * 0.16));
      dummy.updateMatrix();
      petals.setMatrixAt(idx * PETAL_LAYERS + p, dummy.matrix);
      tmpColor.set(f.color).offsetHSL((rand() - 0.5) * 0.012, -0.04, 0.035 + (inner ? 0.045 : 0) + (rand() - 0.5) * 0.05);
      petals.setColorAt(idx * PETAL_LAYERS + p, tmpColor);
    }
    dummy.rotation.order = "XYZ";
  });
  [stems, leaves, petals, sepals, centres, stamens, shadows, hitMesh].forEach(function (m) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.frustumCulled = false;
    scene.add(m);
  });
  petals.receiveShadow = true; leaves.receiveShadow = true; centres.receiveShadow = true;

  /* golden flower's soft permanent halo */
  var goldenHalo = glowSprite(0xffcf5e, 3.1, 0.34);
  goldenHalo.position.set(gf.x, gf.h + 0.15, gf.z);
  scene.add(goldenHalo);

  /* grass: curved tapered blades in tufts, dark at the root, lit at the tip */
  var GRASS = softwareGL ? 600 : (isSmall ? 1700 : 2400);
  var bladeGeos = [];
  for (var bg = 0; bg < 5; bg++) {
    var blade = bladeGeometry(0.95, 0.09, 1, 3, 0.1, 0.42, true);
    blade.rotateX(-Math.PI / 2); /* stand the blade upright, tip leaning */
    var bpa = blade.attributes.position, bcol = [];
    for (var bv = 0; bv < bpa.count; bv++) {
      var by = bpa.getY(bv);
      var shade = 0.32 + Math.max(0, Math.min(1, by)) * 0.85;
      bcol.push(shade * 0.82, shade, shade * 0.7);
    }
    blade.setAttribute("color", new THREE.Float32BufferAttribute(bcol, 3));
    var bm = new THREE.Matrix4()
      .makeRotationY((bg / 5) * Math.PI * 2 + rand() * 0.7)
      .setPosition((rand() - 0.5) * 0.22, 0, (rand() - 0.5) * 0.22);
    blade.applyMatrix4(bm);
    bladeGeos.push(blade);
  }
  var grassGeo = THREE.BufferGeometryUtils.mergeGeometries(bladeGeos, false);
  var grass = new THREE.InstancedMesh(grassGeo,
    addWind(new THREE.MeshStandardMaterial({ roughness: 0.94, side: THREE.DoubleSide, vertexColors: true }), 0.13), GRASS);
  for (var gi = 0; gi < GRASS; gi++) {
    var gr = 34 * Math.sqrt(rand()), ga = rand() * Math.PI * 2;
    dummy.position.set(Math.cos(ga) * gr, 0, Math.sin(ga) * gr);
    dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI, (rand() - 0.5) * 0.22);
    dummy.scale.set(0.9 + rand() * 0.7, 0.42 + rand() * 0.75, 0.9 + rand() * 0.7);
    dummy.updateMatrix(); grass.setMatrixAt(gi, dummy.matrix);
    grass.setColorAt(gi, tmpColor.setHSL(0.33 + rand() * 0.05, 0.4 + rand() * 0.14, 0.14 + rand() * 0.11));
  }
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  grass.frustumCulled = false;
  grass.receiveShadow = true;
  scene.add(grass);

  /* scanned real wildflowers (Poly Haven CC0 models) tucked between the
     poem flowers for photographic foreground detail */
  if (THREE.GLTFLoader) {
    var gltfLoader = new THREE.GLTFLoader();
    function scatterModel(url, count, scaleMin, scaleMax) {
      if (softwareGL) count = Math.round(count * 0.35);
      gltfLoader.load(url, function (gltf) {
        var variants = [];
        gltf.scene.traverse(function (node) { if (node.isMesh) variants.push(node); });
        if (!variants.length) return;
        var per = Math.ceil(count / variants.length);
        variants.forEach(function (node) {
          var mat = node.material.clone();
          mat.alphaTest = 0.42; mat.side = THREE.DoubleSide; mat.roughness = 0.85;
          var inst = new THREE.InstancedMesh(node.geometry, mat, per);
          var d2 = new THREE.Object3D();
          for (var ii = 0; ii < per; ii++) {
            var rr = 5 + 26 * Math.sqrt(rand()), aa = rand() * Math.PI * 2;
            var px = Math.cos(aa) * rr, pz = Math.sin(aa) * rr;
            if (Math.hypot(px - HERO_TREE.x, pz - HERO_TREE.z) < 2.2) px += 3;
            d2.position.set(px, 0, pz);
            d2.rotation.set(0, rand() * Math.PI * 2, 0);
            d2.scale.setScalar(scaleMin + rand() * (scaleMax - scaleMin));
            d2.updateMatrix(); inst.setMatrixAt(ii, d2.matrix);
          }
          inst.instanceMatrix.needsUpdate = true;
          inst.frustumCulled = false;
          inst.receiveShadow = true;
          scene.add(inst);
        });
      }, undefined, function () { /* the garden still blooms without them */ });
    }
    scatterModel(EMPODIUM_MODEL, isSmall ? 45 : 70, 4.2, 6.4);
    scatterModel(SORREL_MODEL, isSmall ? 35 : 55, 13, 20);
  }

  var farPos = new Float32Array(900 * 3), farCol = new Float32Array(900 * 3);
  for (var fp2 = 0; fp2 < 900; fp2++) {
    var frr = 29 + rand() * 30, faa = rand() * Math.PI * 2;
    farPos[fp2 * 3] = Math.cos(faa) * frr;
    farPos[fp2 * 3 + 1] = 0.35 + rand() * 0.5;
    farPos[fp2 * 3 + 2] = Math.sin(faa) * frr;
    var fg = GARDEN[Math.floor(rand() * GARDEN.length)];
    tmpColor.set(fg.colors[Math.floor(rand() * fg.colors.length)]);
    farCol[fp2 * 3] = tmpColor.r; farCol[fp2 * 3 + 1] = tmpColor.g; farCol[fp2 * 3 + 2] = tmpColor.b;
  }
  var farGeo = new THREE.BufferGeometry();
  farGeo.setAttribute("position", new THREE.BufferAttribute(farPos, 3));
  farGeo.setAttribute("color", new THREE.BufferAttribute(farCol, 3));
  var farFlowers = new THREE.Points(farGeo, new THREE.PointsMaterial({
    size: 0.55, map: softTex, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  farFlowers.frustumCulled = false;
  scene.add(farFlowers);

  /* night glow at every flower head */
  var glowPos = new Float32Array(FLOWER_COUNT * 3);
  var glowCol = new Float32Array(FLOWER_COUNT * 3);
  flowers.forEach(function (f, idx) {
    glowPos[idx * 3] = f.x; glowPos[idx * 3 + 1] = f.h + 0.08; glowPos[idx * 3 + 2] = f.z;
    tmpColor.set(f.color);
    glowCol[idx * 3] = tmpColor.r; glowCol[idx * 3 + 1] = tmpColor.g; glowCol[idx * 3 + 2] = tmpColor.b;
  });
  var glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute("position", new THREE.BufferAttribute(glowPos, 3));
  glowGeo.setAttribute("color", new THREE.BufferAttribute(glowCol, 3));
  var glowMat = new THREE.PointsMaterial({ size: 1.5, map: softTex, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  var glowPoints = new THREE.Points(glowGeo, glowMat);
  glowPoints.frustumCulled = false;
  scene.add(glowPoints);

  /* discovered flowers stay softly lit — progress you can see in the garden */
  var foundPos = new Float32Array(FLOWER_COUNT * 3);
  var foundCol = new Float32Array(FLOWER_COUNT * 3);
  for (var fp = 0; fp < FLOWER_COUNT; fp++) foundPos[fp * 3 + 1] = -30;
  var foundGeo = new THREE.BufferGeometry();
  foundGeo.setAttribute("position", new THREE.BufferAttribute(foundPos, 3));
  foundGeo.setAttribute("color", new THREE.BufferAttribute(foundCol, 3));
  var foundMat = new THREE.PointsMaterial({ size: 1.25, map: softTex, vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  var foundPoints = new THREE.Points(foundGeo, foundMat);
  foundPoints.frustumCulled = false;
  scene.add(foundPoints);

  /* ---------------- fireflies that write "for you" ---------------- */
  var FLIES = 400;
  var flyPos = new Float32Array(FLIES * 3);
  var flySeed = [];
  for (var s = 0; s < FLIES; s++) {
    flySeed.push({
      x: (rand() - 0.5) * 46, y: 1 + rand() * 6, z: (rand() - 0.5) * 46,
      p1: rand() * Math.PI * 2, p2: rand() * Math.PI * 2, p3: rand() * Math.PI * 2,
      sp: 0.35 + rand() * 0.6
    });
  }
  function textTargets() {
    var c = document.createElement("canvas"); c.width = 720; c.height = 200;
    var g = c.getContext("2d");
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "italic 600 128px Georgia, serif";
    g.fillText("for you", 360, 104);
    var data = g.getImageData(0, 0, 720, 200).data;
    var pts = [];
    for (var y = 0; y < 200; y += 4) for (var x = 0; x < 720; x += 4) {
      if (data[(y * 720 + x) * 4 + 3] > 120) pts.push([x, y]);
    }
    for (var k = pts.length - 1; k > 0; k--) { var j = Math.floor(rand() * (k + 1)); var t = pts[k]; pts[k] = pts[j]; pts[j] = t; }
    var targets = [];
    for (var n = 0; n < FLIES; n++) {
      var pt = pts.length ? pts[n % pts.length] : [360, 100];
      targets.push({
        x: (pt[0] / 720 - 0.5) * 24 + (rand() - 0.5) * 0.24,
        y: 14.1 - (pt[1] / 200) * 5.6 + (rand() - 0.5) * 0.24,
        z: -34 + (rand() - 0.5) * 1.2
      });
    }
    return targets;
  }
  var flyTargets = textTargets();
  var flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute("position", new THREE.BufferAttribute(flyPos, 3));
  var flyMat = new THREE.PointsMaterial({ size: 0.42, map: softTex, color: 0xffe29a, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
  var fireflies = new THREE.Points(flyGeo, flyMat);
  fireflies.frustumCulled = false;
  scene.add(fireflies);
  var flyForm = 0;

  /* ---------------- petals drifting from the tree ---------------- */
  var DRIFT = reducedMotion ? 0 : 90;
  var driftGeo = bladeGeometry(0.34, 0.22, 4, 5, 0.4, 0.35, false);
  var driftMesh = new THREE.InstancedMesh(driftGeo,
    new THREE.MeshStandardMaterial({ map: petalTex, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.96 }), Math.max(DRIFT, 1));
  driftMesh.frustumCulled = false;
  var driftState = [];
  var driftColors = [0xf7a8b8, 0xffffff, 0xffe3ec, 0xf9c6d3, 0xfff3d6];
  for (var di = 0; di < DRIFT; di++) {
    var fromTree = di % 5 !== 4;
    driftState.push({
      x: fromTree ? HERO_TREE.x + (rand() - 0.5) * 9 : (rand() - 0.5) * 50,
      y: fromTree ? 5.5 + rand() * 5 : 0.5 + rand() * 7,
      z: fromTree ? HERO_TREE.z + (rand() - 0.5) * 9 : (rand() - 0.5) * 46,
      rx: rand() * 6.28, ry: rand() * 6.28, rz: rand() * 6.28,
      sx: (rand() - 0.5) * 2.6, sy: (rand() - 0.5) * 2.6, sz: (rand() - 0.5) * 2.6,
      fall: 0.3 + rand() * 0.38, phase: rand() * 6.28, scale: 0.75 + rand() * 0.85, fromTree: fromTree
    });
    driftMesh.setColorAt(di, tmpColor.set(driftColors[di % driftColors.length]));
  }
  if (driftMesh.instanceColor) driftMesh.instanceColor.needsUpdate = true;
  driftMesh.count = DRIFT;
  scene.add(driftMesh);

  /* ---------------- butterflies by day, with patterned wings ---------------- */
  var butterflies = [];
  var butterflyMats = [];
  var butterflyPalettes = [
    ["#f28bb4", "#ffd3e2", "#5a2e3e"], ["#f5a623", "#ffe3a3", "#4a2c14"],
    ["#6fb7e8", "#cfeaff", "#22344e"], ["#a678e8", "#e2d2ff", "#38264e"],
    ["#ff8a5c", "#ffd9b8", "#552a18"], ["#f6ead2", "#ffffff", "#6b5636"],
    ["#7fd49a", "#dcffe4", "#274435"]];
  var wingGeoB = new THREE.PlaneGeometry(0.98, 0.82);
  wingGeoB.translate(0.49, 0, 0); wingGeoB.rotateX(-Math.PI / 2);
  for (var bi = 0; bi < (softwareGL ? 5 : 7); bi++) {
    var bGroup = new THREE.Group();
    var pal = butterflyPalettes[bi];
    var bMat = new THREE.MeshStandardMaterial({
      map: butterflyTex(pal[0], pal[1], pal[2]), alphaTest: 0.32,
      roughness: 0.62, side: THREE.DoubleSide, transparent: true, opacity: 0.97,
      emissive: new THREE.Color(pal[0]), emissiveIntensity: 0.1 });
    butterflyMats.push(bMat);
    var wingL = new THREE.Mesh(wingGeoB, bMat);
    var wingR = new THREE.Mesh(wingGeoB, bMat); wingR.scale.x = -1;
    var pivotL = new THREE.Group(); pivotL.add(wingL);
    var pivotR = new THREE.Group(); pivotR.add(wingR);
    var bodyMat = new THREE.MeshStandardMaterial({ color: 0x33261e, roughness: 0.92, transparent: true });
    butterflyMats.push(bodyMat);
    var body = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.4, 4, 8), bodyMat);
    body.rotation.x = Math.PI / 2;
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), bodyMat);
    head.position.set(0, 0.02, 0.3);
    bGroup.add(pivotL); bGroup.add(pivotR); bGroup.add(body); bGroup.add(head);
    [-1, 1].forEach(function (side) {
      var curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0.05, 0.34),
        new THREE.Vector3(side * 0.1, 0.2, 0.46),
        new THREE.Vector3(side * 0.17, 0.24, 0.52));
      var antenna = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.008, 5), bodyMat);
      var tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), bodyMat);
      tip.position.copy(curve.getPoint(1));
      bGroup.add(antenna); bGroup.add(tip);
    });
    bGroup.scale.setScalar(0.92);
    scene.add(bGroup);
    butterflies.push({
      group: bGroup, pivotL: pivotL, pivotR: pivotR,
      cx: (rand() - 0.5) * 30, cz: (rand() - 0.5) * 30,
      r1: 4 + rand() * 7, r2: 3 + rand() * 6,
      sp: 0.14 + rand() * 0.12, phase: rand() * 6.28, flap: 9 + rand() * 4
    });
  }

  /* ---------------- bees: fuzzy, striped, busy until dusk ---------------- */
  var bees = [];
  var beeMats = [];
  function beeMaterial(opts) {
    opts.transparent = true;
    var m = new THREE.MeshStandardMaterial(opts);
    m.userData.base = opts.opacity === undefined ? 1 : opts.opacity;
    beeMats.push(m);
    return m;
  }
  function makeBee() {
    var g = new THREE.Group();
    var abdomenGeo = new THREE.SphereGeometry(0.17, 18, 14);
    abdomenGeo.rotateX(Math.PI / 2); abdomenGeo.scale(0.92, 0.88, 1.45);
    var abdomen = new THREE.Mesh(abdomenGeo, beeMaterial({ map: beeTex, roughness: 0.94 }));
    abdomen.position.z = -0.24;
    var thorax = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12),
      beeMaterial({ map: thoraxTex, roughness: 1 }));
    thorax.scale.set(0.95, 0.95, 1.1); thorax.position.z = 0.08;
    var headB = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 11),
      beeMaterial({ color: 0x2b1d12, roughness: 0.75 }));
    headB.position.set(0, 0.02, 0.3);
    g.add(abdomen); g.add(thorax); g.add(headB);
    var eyeMat = beeMaterial({ color: 0x140d08, roughness: 0.22 });
    [-1, 1].forEach(function (side) {
      var eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), eyeMat);
      eye.scale.set(0.72, 1.05, 0.9);
      eye.position.set(side * 0.078, 0.045, 0.345);
      g.add(eye);
      var curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(side * 0.04, 0.1, 0.38),
        new THREE.Vector3(side * 0.11, 0.22, 0.48),
        new THREE.Vector3(side * 0.16, 0.2, 0.58));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.011, 5),
        beeMaterial({ color: 0x241812, roughness: 0.9 })));
    });
    var legMat = beeMaterial({ color: 0x2a1c10, roughness: 0.9 });
    for (var leg = 0; leg < 6; leg++) {
      var side2 = leg % 2 === 0 ? -1 : 1;
      var row = Math.floor(leg / 2);
      var hip = new THREE.Vector3(side2 * 0.1, -0.1, 0.16 - row * 0.13);
      var knee = new THREE.Vector3(side2 * 0.26, -0.2, 0.2 - row * 0.16);
      var foot = new THREE.Vector3(side2 * 0.3, -0.42, 0.14 - row * 0.2);
      [ [hip, knee], [knee, foot] ].forEach(function (seg) {
        var len = seg[0].distanceTo(seg[1]);
        var limb = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.011, len, 5), legMat);
        limb.position.copy(seg[0]).lerp(seg[1], 0.5);
        limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
          seg[1].clone().sub(seg[0]).normalize());
        g.add(limb);
      });
      if (row === 2) { /* pollen basket, laden and golden */
        var pollen = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8),
          beeMaterial({ color: 0xf2a63b, roughness: 1 }));
        pollen.position.copy(knee).y -= 0.05;
        g.add(pollen);
      }
    }
    var sting = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 8), legMat);
    sting.rotation.x = -Math.PI / 2; sting.position.z = -0.52;
    g.add(sting);
    /* two wing pairs, each with a blurred ghost for the 200Hz blur */
    var wingPivots = [];
    var beeWingGeo = new THREE.PlaneGeometry(0.52, 0.24);
    beeWingGeo.translate(0.27, 0, 0); beeWingGeo.rotateX(-Math.PI / 2);
    [-1, 1].forEach(function (side) {
      [[0.16, 0.1, 0.5, 1], [0.02, 0.08, 0.38, 0.78]].forEach(function (cfg) {
        var pivot = new THREE.Group();
        pivot.position.set(side * 0.06, 0.14, cfg[0]);
        var wm = beeMaterial({ map: wingTex, transparent: true, opacity: cfg[2],
          roughness: 0.35, side: THREE.DoubleSide, depthWrite: false });
        var wing = new THREE.Mesh(beeWingGeo, wm);
        wing.scale.set(side * cfg[3], 1, cfg[3]);
        var ghostMat = beeMaterial({ map: wingTex, transparent: true, opacity: cfg[2] * 0.4,
          roughness: 0.35, side: THREE.DoubleSide, depthWrite: false });
        var ghost = new THREE.Mesh(beeWingGeo, ghostMat);
        ghost.scale.copy(wing.scale); ghost.rotation.z = side * 0.5;
        pivot.add(wing); pivot.add(ghost);
        pivot.rotation.y = side * (cfg[0] > 0.1 ? -0.32 : -0.62);
        g.add(pivot);
        wingPivots.push({ pivot: pivot, side: side, phase: cfg[0] * 9 });
      });
    });
    g.scale.setScalar(1.16);
    return { group: g, wingPivots: wingPivots };
  }
  var BEE_COUNT = reducedMotion ? 0 : (isSmall ? 4 : 6);
  for (var bei = 0; bei < BEE_COUNT; bei++) {
    var bee = makeBee();
    var startFlower = flowers[0];
    for (var sf = 0; sf < 24; sf++) {
      var cand = flowers[Math.floor(rand() * FLOWER_COUNT)];
      if (cand.z > 4 && Math.abs(cand.x) < 17) { startFlower = cand; break; }
      startFlower = cand;
    }
    bee.pos = new THREE.Vector3(startFlower.x, startFlower.h + 1.2, startFlower.z);
    bee.from = bee.pos.clone();
    bee.target = bee.pos.clone();
    bee.t = 1; bee.duration = 1; bee.hover = rand() * 1.5;
    bee.phase = rand() * Math.PI * 2;
    bee.flower = startFlower;
    bee.group.position.copy(bee.pos);
    scene.add(bee.group);
    bees.push(bee);
  }
  function beePickFlower(bee) {
    var best = null, bestScore = Infinity;
    for (var tries = 0; tries < 14; tries++) {
      var f = flowers[Math.floor(Math.random() * FLOWER_COUNT)];
      var d = Math.hypot(f.x - bee.pos.x, f.z - bee.pos.z);
      var score = Math.abs(d - 7) + Math.random() * 5;
      if (score < bestScore) { bestScore = score; best = f; }
    }
    bee.flower = best;
    bee.from = bee.pos.clone();
    bee.target = new THREE.Vector3(best.headX || best.x, best.h + 0.42, best.headZ || best.z);
    bee.duration = Math.max(1.1, bee.from.distanceTo(bee.target) / 4.6);
    bee.t = 0;
  }

  /* ---------------- sparkle trail + petal bursts ---------------- */
  function makePool(count, size) {
    var pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    for (var n = 0; n < count; n++) pos[n * 3 + 1] = -40;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    var mat = new THREE.PointsMaterial({ size: size, map: softTex, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
    var points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    return { count: count, pos: pos, col: col, geo: geo, cursor: 0,
             life: new Float32Array(count), maxLife: new Float32Array(count),
             vel: new Float32Array(count * 3), base: new Float32Array(count * 3), grav: 0 };
  }
  var sparkles = makePool(260, 0.34);
  var burst = makePool(300, 0.5); burst.grav = 2.4;
  var sparkleColors = [new THREE.Color(0xffd97a), new THREE.Color(0xffb7c9), new THREE.Color(0xfff3df), new THREE.Color(0xc4b5fd)];

  function spawnParticle(pool, x, y, z, vx, vy, vz, life, color) {
    var n = pool.cursor; pool.cursor = (pool.cursor + 1) % pool.count;
    pool.pos[n * 3] = x; pool.pos[n * 3 + 1] = y; pool.pos[n * 3 + 2] = z;
    pool.vel[n * 3] = vx; pool.vel[n * 3 + 1] = vy; pool.vel[n * 3 + 2] = vz;
    pool.life[n] = life; pool.maxLife[n] = life;
    pool.base[n * 3] = color.r; pool.base[n * 3 + 1] = color.g; pool.base[n * 3 + 2] = color.b;
  }
  function updatePool(pool, dt) {
    for (var n = 0; n < pool.count; n++) {
      if (pool.life[n] <= 0) continue;
      pool.life[n] -= dt;
      if (pool.life[n] <= 0) { pool.pos[n * 3 + 1] = -40; pool.col[n * 3] = pool.col[n * 3 + 1] = pool.col[n * 3 + 2] = 0; continue; }
      pool.vel[n * 3 + 1] -= pool.grav * dt;
      pool.pos[n * 3] += pool.vel[n * 3] * dt;
      pool.pos[n * 3 + 1] += pool.vel[n * 3 + 1] * dt;
      pool.pos[n * 3 + 2] += pool.vel[n * 3 + 2] * dt;
      var fade = pool.life[n] / pool.maxLife[n];
      pool.col[n * 3] = pool.base[n * 3] * fade;
      pool.col[n * 3 + 1] = pool.base[n * 3 + 1] * fade;
      pool.col[n * 3 + 2] = pool.base[n * 3 + 2] * fade;
    }
    pool.geo.attributes.position.needsUpdate = true;
    pool.geo.attributes.color.needsUpdate = true;
  }
  var burstRing = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.03, 10, 44),
    new THREE.MeshBasicMaterial({ color: 0xffe6b8, transparent: true, opacity: 0, depthWrite: false }));
  burstRing.rotation.x = Math.PI / 2;
  scene.add(burstRing);
  var burstRingT = 1;
  function spawnBurst(f) {
    if (reducedMotion) return;
    var c1 = new THREE.Color(f.color), c2 = new THREE.Color(0xffd97a);
    for (var n = 0; n < 38; n++) {
      var a = Math.random() * Math.PI * 2, up = 1.2 + Math.random() * 2.2, out = 0.5 + Math.random() * 1.5;
      spawnParticle(burst, f.x, f.h + 0.15, f.z,
        Math.cos(a) * out, up, Math.sin(a) * out,
        1.1 + Math.random() * 0.8, Math.random() < 0.55 ? c1 : c2);
    }
    burstRing.position.set(f.x, f.h + 0.1, f.z);
    burstRingT = 0;
  }

  /* ---------------- selection highlight ---------------- */
  var halo = glowSprite(0xffe6b8, 2.4, 0);
  scene.add(halo);
  var ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 10, 40),
    new THREE.MeshBasicMaterial({ color: 0xffe6b8, transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = Math.PI / 2;
  scene.add(ring);
  var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 1, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffdfae, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  scene.add(beam);
  var pickLight = new THREE.PointLight(0xffd9a0, 0, 9, 1.6);
  scene.add(pickLight);

  /* ---------------- state + UI ---------------- */
  var discovered = {};
  var discoveredCount = 0;
  var selected = -1;
  var foundEl = document.getElementById("foundCount");
  document.getElementById("totalCount").textContent = FLOWER_COUNT;
  var hint = document.getElementById("hint");
  var toast = document.getElementById("toast");
  var toastTimer = null;
  function showToast(msg, ms) {
    toast.textContent = msg;
    toast.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, ms || 4200);
  }
  var card = document.getElementById("poemCard");
  var titleEl = document.getElementById("poemTitle");
  var linesEl = document.getElementById("poemLines");
  var flowerEl = document.getElementById("poemFlower");
  var swatchEl = document.getElementById("poemSwatch");
  var metaEl = document.getElementById("poemMeta");
  var copyBtn = document.getElementById("copyBtn");

  var azimuth = reducedMotion ? 0 : -0.7;
  var polar = reducedMotion ? 1.21 : 0.95;
  var radius = reducedMotion ? 23.5 : 37;
  var targetAzimuth = null;
  var introT = reducedMotion ? 1 : 0;
  var parallax = { x: 0, y: 0 }, parallaxTarget = { x: 0, y: 0 };
  var gust = 1;

  function nearestAngle(target, from) {
    var d = (target - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return from + d;
  }

  function openPoem(idx, swingCamera) {
    selected = idx;
    var f = flowers[idx];
    var firstTime = !discovered[idx];
    if (firstTime) {
      discovered[idx] = true; discoveredCount++;
      foundEl.textContent = discoveredCount;
      foundPos[idx * 3] = f.x; foundPos[idx * 3 + 1] = f.h + 0.1; foundPos[idx * 3 + 2] = f.z;
      tmpColor.set(f.color).lerp(new THREE.Color(0xfff0d0), 0.45);
      foundCol[idx * 3] = tmpColor.r; foundCol[idx * 3 + 1] = tmpColor.g; foundCol[idx * 3 + 2] = tmpColor.b;
      foundGeo.attributes.position.needsUpdate = true;
      foundGeo.attributes.color.needsUpdate = true;
      if (f.golden) showToast("✦ You found the golden flower ✦", 5200);
      else if (discoveredCount === 10) showToast("Ten poems found! Psst — one golden flower hides a special one…");
      else if (discoveredCount === 25) showToast("Twenty-five poems — the garden is glowing with you.");
      else if (discoveredCount === 50) showToast("Fifty poems! You are officially a flower whisperer.");
      else if (discoveredCount === 100) showToast("One hundred poems found. The fireflies are impressed.");
    }
    hint.classList.add("gone");
    flowerEl.textContent = f.golden ? "The Golden Flower · one of one ✦" : f.group.type + " · " + f.group.mood;
    var hex = "#" + new THREE.Color(f.color).getHexString();
    swatchEl.style.background = hex; swatchEl.style.color = hex;
    titleEl.textContent = f.poem[0];
    linesEl.textContent = f.poem[1];
    metaEl.textContent = f.golden
      ? "The rarest bloom in the garden — and it chose you."
      : "Flower No. " + (idx + 1) + " of " + FLOWER_COUNT + " — every flower here is hiding one.";
    card.classList.toggle("golden", !!f.golden);
    card.classList.add("open");
    card.setAttribute("aria-hidden", "false");
    document.body.classList.add("poem-open");
    copyBtn.textContent = "Copy poem";
    halo.position.set(f.x, f.h + 0.1, f.z);
    ring.position.set(f.x, f.h + 0.05, f.z);
    beam.scale.y = f.h; beam.position.set(f.x, f.h / 2, f.z);
    pickLight.position.set(f.x, f.h + 0.7, f.z);
    spawnBurst(f);
    playChime(1);
    if (swingCamera) targetAzimuth = nearestAngle(Math.atan2(f.x, f.z), azimuth);
  }
  function closePoem() {
    selected = -1;
    card.classList.remove("open");
    card.setAttribute("aria-hidden", "true");
    document.body.classList.remove("poem-open");
  }
  function pickRandom() {
    var idx, tries = 0;
    do { idx = Math.floor(Math.random() * FLOWER_COUNT); tries++; }
    while ((discovered[idx] || idx === selected) && tries < 60 && discoveredCount < FLOWER_COUNT);
    openPoem(idx, true);
  }
  document.getElementById("pickBtn").addEventListener("click", pickRandom);
  document.getElementById("nextBtn").addEventListener("click", pickRandom);
  document.getElementById("closeBtn").addEventListener("click", closePoem);
  copyBtn.addEventListener("click", function () {
    if (selected < 0) return;
    var f = flowers[selected];
    var text = f.poem[0] + "\n\n" + f.poem[1] + "\n\n— from " +
      (f.golden ? "the golden flower" : "a " + f.group.type.toLowerCase()) + " in the Poem Garden";
    function done() {
      copyBtn.textContent = "Copied ✓";
      setTimeout(function () { copyBtn.textContent = "Copy poem"; }, 2200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  });
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) { /* clipboard unavailable */ }
    document.body.removeChild(ta);
  }
  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closePoem();
    else if ((e.key === "n" || e.key === "N") && selected >= 0) pickRandom();
    else if (e.key === "ArrowLeft") { targetAzimuth = null; azimuth += 0.16; }
    else if (e.key === "ArrowRight") { targetAzimuth = null; azimuth -= 0.16; }
  });

  /* ---------------- gentle generated sound (off until asked) ---------------- */
  var audioCtx = null, masterGain = null, soundOn = false, nextChimeAt = 0;
  var soundBtn = document.getElementById("soundBtn");
  var CHIME_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  function ensureAudio() {
    if (audioCtx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(audioCtx.destination);
    /* soft wind: filtered noise with a slow swell */
    var len = audioCtx.sampleRate * 3;
    var buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    var data = buffer.getChannelData(0);
    var last = 0;
    for (var n = 0; n < len; n++) { var white = Math.random() * 2 - 1; last = (last + 0.02 * white) / 1.02; data[n] = last * 3.2; }
    var noise = audioCtx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    var filter = audioCtx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 420;
    var windGain = audioCtx.createGain(); windGain.gain.value = 0.16;
    var lfo = audioCtx.createOscillator(); lfo.frequency.value = 0.07;
    var lfoGain = audioCtx.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain); lfoGain.connect(windGain.gain);
    noise.connect(filter); filter.connect(windGain); windGain.connect(masterGain);
    noise.start(); lfo.start();
  }
  function playChime(bright) {
    if (!soundOn || !audioCtx) return;
    var freq = CHIME_NOTES[Math.floor(Math.random() * CHIME_NOTES.length)] * (bright ? 1 : 0.5);
    var osc = audioCtx.createOscillator(); osc.type = "sine"; osc.frequency.value = freq;
    var g = audioCtx.createGain();
    var now = audioCtx.currentTime;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    osc.connect(g); g.connect(masterGain);
    osc.start(now); osc.stop(now + 2.8);
  }
  soundBtn.addEventListener("click", function () {
    ensureAudio();
    if (!audioCtx) { showToast("Sound is not available in this browser."); return; }
    soundOn = !soundOn;
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    if (soundOn) {
      audioCtx.resume();
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.9, audioCtx.currentTime + 1.2);
      playChime(1);
      showToast("♪ Wind in the grass, and the occasional chime.");
    } else {
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.6);
    }
  });

  /* ---------------- time of day ---------------- */
  var timeOfDay = 0.08;
  var timeTarget = null;
  var userSetTime = false;
  var slider = document.getElementById("timeSlider");
  var nightBtn = document.getElementById("nightBtn");

  var PAL = {
    skyTop: [new THREE.Color(0x4a6aa8), new THREE.Color(0x060b24)],
    skyMid: [new THREE.Color(0xeab09a), new THREE.Color(0x1a2c58)],
    skyBot: [new THREE.Color(0xffdca6), new THREE.Color(0x2e4478)],
    fog: [new THREE.Color(0xe3a08f), new THREE.Color(0x182a52)],
    hemiSky: [new THREE.Color(0xffd9c2), new THREE.Color(0x8fa8d8)],
    hemiGround: [new THREE.Color(0x2e4a34), new THREE.Color(0x14231c)],
    sun: [new THREE.Color(0xffb37a), new THREE.Color(0x9db8ff)],
    ground: [new THREE.Color(0xcfe0c4), new THREE.Color(0x7288ad)],
    mountain: [new THREE.Color(0xffffff), new THREE.Color(0x6d81a8)],
    leaf: [new THREE.Color(0xffffff), new THREE.Color(0x879cbd)],
    mist: [new THREE.Color(0xffd9c4), new THREE.Color(0x93a9cf)],
    cloud: [new THREE.Color(0xffffff), new THREE.Color(0x5d6f96)]
  };
  function lerpPair(pair, t, out) { return out.copy(pair[0]).lerp(pair[1], t); }
  function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  var nightSwung = false;
  function applyTime(t) {
    if (t > 0.9 && !nightSwung) { nightSwung = true; targetAzimuth = nearestAngle(0, azimuth); }
    if (t < 0.5) nightSwung = false;
    if (t > 0.85) hint.classList.add("gone");
    else if (t < 0.5 && discoveredCount === 0) hint.classList.remove("gone");
    lerpPair(PAL.skyTop, t, skyUniforms.topColor.value);
    lerpPair(PAL.skyMid, t, skyUniforms.midColor.value);
    lerpPair(PAL.skyBot, t, skyUniforms.botColor.value);
    lerpPair(PAL.fog, t, scene.fog.color);
    scene.fog.near = 58 + 26 * t;
    lerpPair(PAL.hemiSky, t, hemi.color);
    lerpPair(PAL.hemiGround, t, hemi.groundColor);
    hemi.intensity = 0.92 - 0.34 * t;
    lerpPair(PAL.sun, t, sunLight.color);
    sunLight.intensity = 2.3 - 1.55 * t;
    /* the key light travels with the sun, then hands over to the moon */
    sunLight.position.set(-27 + 58 * t, 24 + 14 * t, -40);
    fill.intensity = 0.5 - 0.24 * t;
    rim.intensity = 0.85 * (1 - smooth(0.25, 0.8, t)) + 0.12;
    renderer.toneMappingExposure = 1.16 - 0.13 * t;
    lerpPair(PAL.ground, t, groundMat.color);
    mountainMats.forEach(function (m) { lerpPair(PAL.mountain, t, m.color); });
    lerpPair(PAL.leaf, t, treeLeafMat.color);
    treeLeafMat.emissiveIntensity = 0.42 - 0.3 * t;
    mistMats.forEach(function (m) {
      lerpPair(PAL.mist, t, m.color);
      m.opacity = 0.15 + 0.09 * t;
    });
    cloudMats.forEach(function (c) {
      lerpPair(PAL.cloud, t, c.mat.color);
      c.mat.opacity = c.base * 0.72 * (1 - 0.72 * t);
    });

    var sunY = 15 - 29 * t;
    sunDisc.position.set(-14 - 18 * t, sunY, -124);
    sunGlow.position.copy(sunDisc.position);
    sunHalo.position.copy(sunDisc.position);
    sunDisc.material.opacity = Math.max(0, 1 - smooth(0.42, 0.72, t));
    sunGlow.material.opacity = 0.72 * Math.max(0, 1 - smooth(0.3, 0.78, t));
    sunHalo.material.opacity = 0.26 * Math.max(0, 1 - smooth(0.2, 0.85, t));
    var moonY = 5 + 19 * smooth(0.3, 1, t);
    moonDisc.position.set(34 - 20 * t, moonY, -124);
    moonGlow.position.copy(moonDisc.position);
    moonDisc.material.opacity = smooth(0.38, 0.85, t);
    moonGlow.material.opacity = 0.5 * smooth(0.38, 0.9, t);

    starMat.opacity = smooth(0.42, 1, t);
    milkyMat.opacity = 0.75 * smooth(0.55, 1, t);
    glowMat.opacity = Math.pow(t, 1.6) * 0.8;
    petalMat.emissiveIntensity = Math.pow(t, 2) * 0.085;
    flyMat.opacity = 0.16 + 0.84 * smooth(0.25, 0.85, t);
    var bOpacity = 0.97 * (1 - smooth(0.45, 0.85, t));
    butterflyMats.forEach(function (m) { m.opacity = bOpacity; });
    var beeFade = 1 - smooth(0.48, 0.78, t);
    beeMats.forEach(function (m) { m.opacity = m.userData.base * beeFade; });
    if (document.activeElement !== slider) slider.value = Math.round(t * 100);
    nightBtn.textContent = t > 0.55 ? "Bring back the sunset" : "Let night fall";
  }
  applyTime(timeOfDay);

  slider.addEventListener("input", function () {
    userSetTime = true; timeTarget = null;
    timeOfDay = slider.value / 100;
    applyTime(timeOfDay);
  });
  nightBtn.addEventListener("click", function () {
    userSetTime = true;
    timeTarget = timeOfDay > 0.55 ? 0.08 : 1;
    if (timeTarget === 1) {
      targetAzimuth = nearestAngle(0, azimuth);
      showToast("Watch the fireflies… they have something to say.");
    }
  });

  /* ---------------- pointer: drag, tap, sparkles, gusts ---------------- */
  var raycaster = new THREE.Raycaster();
  var pointers = {};
  var downAt = null, downPos = null, pinchDist = 0, dragged = false;
  var lastSparkleAt = 0, lastSparklePos = null;

  function pointerWorld(clientX, clientY) {
    var ndc = new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    var o = raycaster.ray.origin, d = raycaster.ray.direction;
    var t = d.y < -0.04 ? (2.6 - o.y) / d.y : 24;
    t = Math.min(Math.max(t, 6), 34);
    return new THREE.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
  }

  container.addEventListener("pointerdown", function (e) {
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (Object.keys(pointers).length === 1) {
      downAt = performance.now(); downPos = { x: e.clientX, y: e.clientY }; dragged = false;
    } else if (Object.keys(pointers).length === 2) {
      var pts = Object.values(pointers);
      pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      dragged = true;
    }
    try { container.setPointerCapture(e.pointerId); } catch (err) { /* capture unsupported */ }
  });
  container.addEventListener("pointermove", function (e) {
    /* sparkle trail + wind gust + gentle parallax follow the pointer */
    if (!reducedMotion) {
      var now = performance.now();
      if (lastSparklePos) {
        var moved = Math.hypot(e.clientX - lastSparklePos.x, e.clientY - lastSparklePos.y);
        gust = Math.min(2.1, gust + moved * 0.004);
        if (moved > 14 && now - lastSparkleAt > 30) {
          lastSparkleAt = now;
          var wp = pointerWorld(e.clientX, e.clientY);
          for (var sn = 0; sn < 3; sn++) {
            spawnParticle(sparkles,
              wp.x + (Math.random() - 0.5) * 0.7, wp.y + (Math.random() - 0.5) * 0.7, wp.z + (Math.random() - 0.5) * 0.7,
              (Math.random() - 0.5) * 0.5, 0.35 + Math.random() * 0.5, (Math.random() - 0.5) * 0.5,
              0.7 + Math.random() * 0.7, sparkleColors[Math.floor(Math.random() * sparkleColors.length)]);
          }
        }
      }
      lastSparklePos = { x: e.clientX, y: e.clientY };
      if (finePointer) {
        parallaxTarget.x = (e.clientX / window.innerWidth - 0.5) * 2;
        parallaxTarget.y = (e.clientY / window.innerHeight - 0.5) * 2;
      }
    }
    if (!pointers[e.pointerId]) return;
    var prev = pointers[e.pointerId];
    var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2) {
      var pts = Object.values(pointers);
      var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchDist > 0) radius = Math.min(42, Math.max(15, radius * (pinchDist / d)));
      pinchDist = d; dragged = true;
    } else if (ids.length === 1 && downPos) {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 7) dragged = true;
      if (dragged) {
        targetAzimuth = null;
        azimuth -= dx * 0.005;
        polar = Math.min(1.36, Math.max(0.72, polar - dy * 0.0035));
      }
    }
  });
  function endPointer(e) {
    var wasTap = downPos && !dragged && performance.now() - downAt < 600 &&
                 Object.keys(pointers).length === 1;
    delete pointers[e.pointerId];
    if (wasTap) tapFlower(e.clientX, e.clientY);
    if (Object.keys(pointers).length === 0) { downPos = null; downAt = null; }
  }
  container.addEventListener("pointerup", endPointer);
  container.addEventListener("pointercancel", function (e) { delete pointers[e.pointerId]; downPos = null; });
  container.addEventListener("wheel", function (e) {
    e.preventDefault();
    radius = Math.min(42, Math.max(15, radius + e.deltaY * 0.02));
  }, { passive: false });

  function tapFlower(clientX, clientY) {
    var ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    var hits = raycaster.intersectObject(hitMesh);
    if (hits.length && typeof hits[0].instanceId === "number") {
      openPoem(hits[0].instanceId, false);
    } else if (selected >= 0) {
      closePoem();
    }
  }

  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------------- animation loop ---------------- */
  var lastNow = performance.now();
  var frameCost = 0, frameSamples = 0;
  var elapsed = 0;
  var lookTarget = new THREE.Vector3(0, 2.3, 0);

  var frameNo = 0;
  function frame() {
    requestAnimationFrame(frame);
    frameNo++;
    if (softwareGL && frameNo % 2 === 0) return;
    try {
      var nowMs = performance.now();
      var rawDt = (nowMs - lastNow) / 1000;
      var dt = Math.min(rawDt, 0.05);
      var dtReal = Math.min(rawDt, 0.25);
      lastNow = nowMs;
      if (document.hidden) return;
      frameCost += rawDt; frameSamples++;
      if (frameSamples >= 10) {
        if (frameCost / frameSamples > 0.04 && pixelRatio > 0.72) {
          pixelRatio = Math.max(0.72, pixelRatio - 0.24);
          renderer.setPixelRatio(pixelRatio);
          renderer.setSize(window.innerWidth, window.innerHeight);
        }
        frameCost = 0; frameSamples = 0;
      }
      elapsed += dt;
      windTime.value = elapsed;
      gust += (1 - gust) * Math.min(1, dt * 0.7);
      windStrength.value = reducedMotion ? 0.35 : (0.8 + 0.4 * Math.sin(elapsed * 0.45)) * gust;

      if (introT < 1) {
        introT = Math.min(1, introT + dtReal / 3.6);
        var e = 1 - Math.pow(1 - introT, 3);
        azimuth = -0.7 + 0.7 * e;
        radius = 37 - 13.5 * e;
        polar = 0.95 + 0.26 * e;
      } else if (!reducedMotion && selected < 0 && targetAzimuth === null && Object.keys(pointers).length === 0) {
        azimuth += dt * 0.015;
      }
      if (targetAzimuth !== null) {
        var diff = targetAzimuth - azimuth;
        azimuth += diff * Math.min(1, dtReal * 2.2);
        if (Math.abs(diff) < 0.003) targetAzimuth = null;
      }

      if (timeTarget !== null) {
        var step = dtReal / 6.5;
        timeOfDay += Math.sign(timeTarget - timeOfDay) * Math.min(step, Math.abs(timeTarget - timeOfDay));
        if (Math.abs(timeTarget - timeOfDay) < 0.001) { timeOfDay = timeTarget; timeTarget = null; }
        applyTime(timeOfDay);
      } else if (!userSetTime && !reducedMotion && introT >= 1 && timeOfDay < 1) {
        timeOfDay = Math.min(1, timeOfDay + dtReal / 75);
        applyTime(timeOfDay);
      }

      parallax.x += (parallaxTarget.x - parallax.x) * Math.min(1, dt * 2.5);
      parallax.y += (parallaxTarget.y - parallax.y) * Math.min(1, dt * 2.5);
      camera.position.set(
        radius * Math.sin(polar) * Math.sin(azimuth) + parallax.x * 1.1,
        radius * Math.cos(polar) - parallax.y * 0.7,
        radius * Math.sin(polar) * Math.cos(azimuth)
      );
      camera.lookAt(lookTarget.x + parallax.x * 0.8, lookTarget.y - parallax.y * 0.4, lookTarget.z);
      sunDisc.lookAt(camera.position);
      moonDisc.lookAt(camera.position);

      /* fireflies wander, then gather to write */
      var wantForm = smooth(0.78, 0.98, timeOfDay);
      flyForm += (wantForm - flyForm) * Math.min(1, dtReal * 0.85);
      var ff = flyForm * flyForm * (3 - 2 * flyForm);
      for (var n = 0; n < FLIES; n++) {
        var sd = flySeed[n], tg = flyTargets[n];
        var wx = sd.x + Math.sin(elapsed * sd.sp + sd.p1) * 2.4;
        var wy = sd.y + Math.sin(elapsed * sd.sp * 1.3 + sd.p2) * 0.9;
        var wz = sd.z + Math.cos(elapsed * sd.sp * 0.8 + sd.p3) * 2.4;
        var tw = Math.sin(elapsed * 2.2 + sd.p1 * 3) * 0.14;
        flyPos[n * 3]     = wx + (tg.x + tw - wx) * ff;
        flyPos[n * 3 + 1] = wy + (tg.y + Math.cos(elapsed * 1.8 + sd.p2 * 3) * 0.12 - wy) * ff;
        flyPos[n * 3 + 2] = wz + (tg.z - wz) * ff;
      }
      flyGeo.attributes.position.needsUpdate = true;
      flyMat.size = 0.42 + 0.34 * ff;

      /* drifting petals */
      for (var dn = 0; dn < DRIFT; dn++) {
        var ds = driftState[dn];
        ds.y -= ds.fall * dt;
        ds.x += (0.55 * windStrength.value + Math.sin(elapsed * 0.9 + ds.phase) * 0.5) * dt;
        ds.z += Math.cos(elapsed * 0.7 + ds.phase) * 0.4 * dt;
        ds.rx += ds.sx * dt; ds.ry += ds.sy * dt; ds.rz += ds.sz * dt;
        if (ds.y < 0.15 || ds.x > 34) {
          if (ds.fromTree) {
            ds.x = HERO_TREE.x + (Math.random() - 0.5) * 9;
            ds.y = 6 + Math.random() * 4.5;
            ds.z = HERO_TREE.z + (Math.random() - 0.5) * 9;
          } else {
            ds.x = -30 + Math.random() * 14; ds.y = 6 + Math.random() * 4; ds.z = (Math.random() - 0.5) * 50;
          }
        }
        dummy.position.set(ds.x, ds.y, ds.z);
        dummy.rotation.set(ds.rx, ds.ry, ds.rz);
        dummy.scale.setScalar(ds.scale);
        dummy.updateMatrix();
        driftMesh.setMatrixAt(dn, dummy.matrix);
      }
      if (DRIFT > 0) driftMesh.instanceMatrix.needsUpdate = true;

      /* butterflies */
      var butterfliesVisible = timeOfDay < 0.9;
      butterflies.forEach(function (b) {
        b.group.visible = butterfliesVisible;
        if (!butterfliesVisible) return;
        var t1 = elapsed * b.sp + b.phase;
        var px = b.cx + Math.sin(t1) * b.r1;
        var pz = b.cz + Math.sin(t1 * 1.7 + 1.3) * b.r2;
        var py = 2.6 + Math.sin(elapsed * 0.9 + b.phase * 2) * 0.9;
        var vx = Math.cos(t1) * b.r1, vz = Math.cos(t1 * 1.7 + 1.3) * b.r2 * 1.7;
        b.group.position.set(px, py, pz);
        b.group.rotation.y = Math.atan2(vx, vz);
        var flap = Math.sin(elapsed * b.flap + b.phase) * 0.92;
        b.pivotL.rotation.z = flap;
        b.pivotR.rotation.z = -flap;
        b.group.rotation.z = Math.sin(elapsed * 0.9 + b.phase) * 0.14;
      });

      /* bees work the flowers until dusk, then hand over to the fireflies */
      var beesVisible = timeOfDay < 0.8 && bees.length > 0;
      bees.forEach(function (bee) {
        bee.group.visible = beesVisible;
        if (!beesVisible) return;
        var prev = bee.pos.clone();
        if (bee.hover > 0) {
          bee.hover -= dt;
          var f = bee.flower;
          var dip = Math.sin(elapsed * 2.6 + bee.phase) * 0.13;
          bee.pos.set(
            (f.headX || f.x) + Math.sin(elapsed * 3.1 + bee.phase) * 0.16,
            f.h + 0.4 + dip,
            (f.headZ || f.z) + Math.cos(elapsed * 2.7 + bee.phase) * 0.16);
          if (bee.hover <= 0) beePickFlower(bee);
        } else {
          bee.t = Math.min(1, bee.t + dt / bee.duration);
          var e = bee.t * bee.t * (3 - 2 * bee.t);
          bee.pos.lerpVectors(bee.from, bee.target, e);
          bee.pos.y += Math.sin(bee.t * Math.PI) * 1.15 +
            Math.sin(elapsed * 7 + bee.phase) * 0.045;
          bee.pos.x += Math.sin(elapsed * 5.3 + bee.phase) * 0.05;
          if (bee.t >= 1) bee.hover = 1.6 + Math.random() * 1.9;
        }
        bee.group.position.copy(bee.pos);
        var vel = bee.pos.clone().sub(prev);
        if (vel.lengthSq() > 0.0000004) {
          var look = bee.pos.clone().add(vel.multiplyScalar(14));
          look.y = bee.pos.y + (bee.hover > 0 ? -0.34 : vel.y * 4);
          bee.group.lookAt(look);
        }
        bee.wingPivots.forEach(function (wp) {
          wp.pivot.rotation.z = wp.side *
            (0.28 + Math.sin(elapsed * 58 + bee.phase + wp.phase) * 0.62);
        });
      });

      /* shooting stars, once the sky is dark enough */
      if (!reducedMotion && timeOfDay > 0.72 && elapsed > nextMeteor) {
        nextMeteor = elapsed + 5 + Math.random() * 9;
        for (var mn = 0; mn < meteors.length; mn++) {
          if (!meteors[mn].active) {
            var met = meteors[mn];
            met.active = true; met.life = 0;
            met.sprite.visible = true;
            met.sprite.position.set(-42 + Math.random() * 30, 27 + Math.random() * 12, -72);
            met.vx = 24 + Math.random() * 10; met.vy = -8 - Math.random() * 4;
            break;
          }
        }
      }
      meteors.forEach(function (met) {
        if (!met.active) return;
        met.life += dt;
        met.sprite.position.x += met.vx * dt;
        met.sprite.position.y += met.vy * dt;
        var fade = Math.sin(Math.min(met.life / 1.7, 1) * Math.PI);
        met.sprite.material.opacity = fade * 0.85;
        if (met.life > 1.7) { met.active = false; met.sprite.visible = false; met.sprite.material.opacity = 0; }
      });

      /* particles + burst ring */
      updatePool(sparkles, dt);
      updatePool(burst, dt);
      if (burstRingT < 1) {
        burstRingT = Math.min(1, burstRingT + dt / 0.95);
        var br = 0.7 + burstRingT * 2.6;
        burstRing.scale.set(br, br, 1);
        burstRing.material.opacity = (1 - burstRingT) * 0.8;
      } else {
        burstRing.material.opacity = 0;
      }

      /* golden flower breathes with light, shedding the odd sparkle */
      goldenHalo.material.opacity = 0.3 + Math.sin(elapsed * 2.1) * 0.13 + timeOfDay * 0.18;
      if (!reducedMotion && Math.random() < dt * 2.2) {
        spawnParticle(sparkles, gf.x + (Math.random() - 0.5) * 0.8, gf.h + 0.3, gf.z + (Math.random() - 0.5) * 0.8,
          0, 0.55, 0, 1.1, sparkleColors[0]);
      }

      /* selection halo pulse */
      var haloTarget = selected >= 0 ? 0.75 + Math.sin(elapsed * 3.2) * 0.18 : 0;
      halo.material.opacity += (haloTarget - halo.material.opacity) * Math.min(1, dt * 6);
      ring.material.opacity = halo.material.opacity * 0.85;
      beam.material.opacity = halo.material.opacity * 0.22;
      pickLight.intensity = halo.material.opacity * 14;
      if (selected >= 0) {
        var hs = 2.3 + Math.sin(elapsed * 3.2) * 0.35;
        halo.scale.set(hs, hs, 1);
        ring.scale.setScalar(1 + Math.sin(elapsed * 3.2) * 0.1);
      }

      /* occasional soft chime when sound is on */
      if (soundOn && elapsed > nextChimeAt) {
        nextChimeAt = elapsed + 2.8 + Math.random() * 3.6;
        playChime(0);
      }

      renderer.render(scene, camera);
    } catch (err) {
      showError(err && err.message ? err.message : String(err));
    }
  }
  requestAnimationFrame(frame);
}
