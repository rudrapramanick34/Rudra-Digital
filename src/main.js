import * as T from "three";
import { buildCamera, studio } from "./camera.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const works = window.WORKS || [];
const ACCENT = "#d3291c";

/* =============================== 3D stage =============================== */
const LOOKS = {
  studio:   { bg: "#d4d6da", on: "#0f0f11", key: 0xffffff, rim: 0xffffff, tint: null },
  daylight: { bg: "#b7c5d1", on: "#0f0f11", key: 0xf2f8ff, rim: 0x8fd0ff, tint: "#4aa3ff" },
  tungsten: { bg: "#d3c0a6", on: "#0f0f11", key: 0xffd9a6, rim: 0xffa84a, tint: "#ff9a2e" },
  night:    { bg: "#1a1d24", on: "#ffffff", key: 0xb9c8ee, rim: 0x7fa2ff, tint: "#3156b8" },
};

// p, rotation xyz, position xy, fit (share of the screen the object fills), explode, iris
// landscape and portrait get their own framing
const WIDE = [
  [0.00, 0.16, -0.72, 0, 0.05, -0.1, 0.84, 0, 0.35],
  [0.07, 0.16, -0.62, 0, 0.05, -0.1, 0.84, 0, 0.35],
  [0.24, 0.22, -1.22, 0.06, 0.265, 0.02, 0.72, 1, 0.2],
  [0.40, 0.16, -1.02, 0.04, 0.265, 0.02, 0.72, 1, 0.9],
  [0.54, 0.08, 1.18, 0, 0.36, 0, 1, 0, 0.5],
  [0.72, 0.06, 1.34, 0, 0.36, 0, 1, 0, 0.5],
  [0.84, 0, 0, 0, 0, 0.05, 0.9, 0, 0.12],
  [1.00, 0, 0, 0, 0, 0, 0.9, 0, 1.5],
];
const TALL = [
  [0.00, 0.2, -0.66, 0, 0.01, -0.012, 0.92, 0, 0.35],
  [0.07, 0.2, -0.56, 0, 0.01, -0.012, 0.92, 0, 0.35],
  [0.24, -1.0, -0.42, -0.3, -0.05, 0.1, 0.84, 1, 0.2],
  [0.40, -1.06, -0.2, -0.42, -0.05, 0.1, 0.84, 1, 0.9],
  [0.54, 0.1, 1.2, 0, 0.27, 0.1, 1.12, 0, 0.5],
  [0.72, 0.08, 1.36, 0, 0.29, 0.1, 1.12, 0, 0.5],
  [0.84, 0, 0, 0, 0, 0.04, 1.0, 0, 0.12],
  [1.00, 0, 0, 0, 0, 0, 1.0, 0, 1.5],
];

const stage = $("#stage"), canvas = $("#gl"), nameEl = $("#name"), veil = $("#veil");
const panels = [[-1, 0, 0.06, 0.11], [0.17, 0.23, 0.38, 0.43], [0.48, 0.54, 0.72, 0.77], [0.8, 0.84, 0.88, 0.92]]
  .map((r, i) => ({ el: $(".p" + i), r }));

const sample = (keys, p) => {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], t = ease(clamp((p - a[0]) / (b[0] - a[0])));
  return a.map((v, k) => v + (b[k] - v) * t);
};

function overlay(p) {
  for (const { el, r: [a, b, c, d] } of panels) {
    const o = Math.min(clamp((p - a) / (b - a)), 1 - clamp((p - c) / (d - c)));
    el.style.opacity = o;
    el.style.visibility = o > 0.02 ? "visible" : "hidden";
    el.style.transform = `translateY(${((1 - o) * (p > c ? -24 : 24)).toFixed(1)}px)`;
  }
  const n = clamp((p - 0.05) / 0.13);
  nameEl.style.opacity = 1 - n;
  nameEl.style.transform = `translateY(${-n * 18}vh) scale(${1 + n * 0.12})`;
  veil.style.opacity = clamp((p - 0.968) / 0.028);
}

const progress = () => clamp(-stage.getBoundingClientRect().top / (stage.offsetHeight - innerHeight));

function start3D() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new T.Scene();
  scene.environment = studio(renderer);
  const cam = new T.PerspectiveCamera(30, 1, 0.05, 80);
  const DIST = 14;
  cam.position.z = DIST;

  const key = new T.DirectionalLight(0xffffff, 2.2);
  key.position.set(-4, 6, 8);
  const rim = new T.DirectionalLight(0xffffff, 3.2);
  rim.position.set(5, 2, -5);
  scene.add(key, rim);

  const rig = buildCamera();
  // pivot near the middle of the whole camera
  const pivot = new T.Group();
  pivot.add(rig.root);
  scene.add(pivot);

  let W = 0, H = 0, tall = false, unit = 1, dpr = 1, viewH = 1, viewW = 1;
  const fit = () => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    tall = W < H;
    dpr = Math.min(devicePixelRatio || 1, tall ? 2 : 1.75) * quality;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    viewH = 2 * DIST * Math.tan((cam.fov * Math.PI) / 360);
    viewW = viewH * cam.aspect;
    unit = tall ? Math.min(viewW / 4.3, viewH / 7.4) : Math.min(viewH / 5.1, viewW / 7.6);
  };
  let quality = 1;
  fit();

  /* pictures from the portfolio go on the monitor and the sensor */
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const posters = works.filter((w) => w.poster).map((w) => w.poster);
  Promise.all(posters.map(load)).then((imgs) => {
    const good = imgs.filter(Boolean);
    if (good.length) { rig.setWall(good); rig.setShot(good[0]); }
  });

  /* looks */
  const keyTo = new T.Color(0xffffff), rimTo = new T.Color(0xffffff);
  $$(".looks button").forEach((b) => b.addEventListener("click", () => {
    const l = LOOKS[b.dataset.look];
    $$(".looks button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    root.style.setProperty("--stage", l.bg);
    root.style.setProperty("--on", l.on);
    $("meta[name=theme-color]").content = l.bg;
    keyTo.set(l.key); rimTo.set(l.rim); rig.setTint(l.tint);
  }));

  /* drag to spin */
  let spin = 0, spinV = 0, grab = null, px = 0, py = 0;
  canvas.addEventListener("pointerdown", (e) => { grab = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (grab !== null) { spinV = (e.clientX - grab) * 0.009; spin += spinV; grab = e.clientX; }
    if (e.pointerType === "mouse") { px = e.clientX / W - 0.5; py = e.clientY / H - 0.5; }
  });
  for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, () => (grab = null));

  /* part labels in the exploded view */
  const tags = $$("#tags b").map((el, i) => ({ el, part: [rig.matte, rig.iris, rig.sensor][i], r: [1.35, 0.76, 0.6][i], up: [1.5, 1.3, 1.75][i] }));
  const v = new T.Vector3();

  let p = progress(), last = 0, seen = true, slow = 0, frames = 0, lx = 0, ly = 0;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !seen) { last = 0; requestAnimationFrame(frame); }
    seen = e.isIntersecting;
  }).observe(stage);

  function frame(now) {
    if (!seen) return;
    requestAnimationFrame(frame);
    // nothing to draw once the stage has faded out or a video covers it
    if ((p > 0.998 && progress() > 0.998) || $("#player").open) { last = 0; return; }
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0.016;
    // phones that cannot hold the frame rate get fewer pixels, not fewer effects
    if (last && ++frames > 30) { slow = slow * 0.95 + (now - last) * 0.05; if (slow > 27 && quality > 0.55) { quality -= 0.15; slow = 0; frames = 0; fit(); } }
    last = now;
    p += (progress() - p) * (calm ? 1 : 1 - Math.exp(-dt * 8));

    const k = sample(tall ? TALL : WIDE, p);
    const [, rx, ry, rz, x, y, size, explode, open] = k;
    if (grab === null) { spin += spinV; spinV *= 0.92; spin *= 1 - Math.min(1, dt * 1.6); }
    lx += (px - lx) * 0.06; ly += (py - ly) * 0.06;
    const free = 1 - clamp((p - 0.74) / 0.08); // hands off while flying into the lens
    const idle = calm ? 0 : Math.sin(now / 1500) * 0.05;

    const dive = ease(clamp((p - 0.86) / 0.105));
    const packed = tall ? 0.56 : 0.6;
    const s = unit * size * (1 - explode * (1 - packed)) ;
    pivot.scale.setScalar(s);
    pivot.rotation.set(rx + (ly * 0.18 + idle * 0.3) * free, ry + (spin + lx * 0.3 + idle) * free, rz);
    // the lens flies over the viewer until the sensor fills the screen
    const nearGap = 0.3 * s / Math.tan((cam.fov * Math.PI) / 360) / Math.max(1, cam.aspect / 1.6) * 0.92;
    const mid = -0.15 + explode * -1.75; // keeps the middle of the rig on the pivot
    const rootZ = mid * (1 - dive);
    rig.root.position.z = rootZ;
    pivot.position.set(x * viewW * (1 - dive), (y * viewH + idle * 0.8 * free) * (1 - dive), DIST - DIST * (nearGap / DIST) ** dive);

    rig.set(explode, open);
    const inside = pivot.position.z + (rootZ + 1.9) * s > DIST - 0.2;
    rig.dive(dive, inside);
    rig.body.visible = !inside;
    key.color.lerp(keyTo, 0.08); rim.color.lerp(rimTo, 0.08);

    overlay(p);
    const show = clamp((explode - 0.85) / 0.15);
    renderer.render(scene, cam);
    for (const t of tags) {
      if (show > 0) {
        t.part.getWorldPosition(v);
        if (t.part === rig.matte) v.add(new T.Vector3(0, 0, 2.3 * s).applyQuaternion(pivot.quaternion));
        const edge = tall ? 0 : t.up * s;
        v.project(cam);
        const sx = (v.x * 0.5 + 0.5) * W + (tall ? (t.r * s / viewW) * W + 4 : -1);
        const sy = (-v.y * 0.5 + 0.5) * H - (edge / viewH) * H - (tall ? 12 : 34);
        t.el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`;
      }
      t.el.style.opacity = show;
    }
  }
  addEventListener("resize", () => { if (canvas.clientWidth !== W || canvas.clientHeight !== H) fit(); });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); root.classList.add("nogl"); });
  requestAnimationFrame(frame);
}

try { start3D(); } catch (err) {
  console.warn("3D unavailable, showing the plain version", err);
  root.classList.add("nogl");
  const flat = () => overlay(progress());
  addEventListener("scroll", flat, { passive: true });
  flat();
}
root.classList.add("ready");

/* ================================= work ================================= */
const reel = $("#reel");
const art = {
  // keyframe curve and clip stack, drawn for videos without a still
  curve: (c) => `<path d="M0 320H300M0 220H300M0 120H300M60 0V420M150 0V420M240 0V420" stroke="#2c2d31" stroke-width="2"/><path d="M20 330C110 330 100 90 170 90S215 190 280 170" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/><g fill="#fff"><path d="M20 314l16 16-16 16-16-16zM170 74l16 16-16 16-16-16zM280 154l16 16-16 16-16-16z"/></g><path d="M20 330H92M112 90H228" stroke="#fff" stroke-width="3"/>`,
  clips: (c) => [[10, 60, 120], [140, 60, 60], [40, 112, 90], [140, 112, 140], [10, 164, 180], [200, 164, 80], [80, 216, 60], [150, 216, 120], [10, 268, 100], [120, 268, 160], [50, 320, 210]]
    .map(([x, y, w], i) => `<rect x="${x}" y="${y}" width="${w}" height="42" rx="6" fill="${i % 3 ? "#3a3b40" : c}"/>`).join("") + `<path d="M152 20V400" stroke="#fff" stroke-width="4"/><path d="M138 16h28v16l-14 14-14-14z" fill="#fff"/>`,
};
const add = (parent, tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  parent.append(el);
  return el;
};
let shown = works, cards = [];

function build(type) {
  shown = type === "all" ? works : works.filter((w) => w.type === type);
  reel.textContent = "";
  cards = shown.map((w, i) => {
    const b = add(add(reel, "li"), "button", "card");
    b.setAttribute("aria-label", `Play ${w.title}. ${w.note}`);
    add(b, "strong", "", w.title);
    const pic = add(b, "span", "pic");
    if (w.poster) {
      const im = add(pic, "img");
      im.src = w.poster; im.alt = ""; im.draggable = false;
    } else {
      pic.innerHTML = `<svg class="art" viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice">${art[w.type === "motion" ? "curve" : "clips"](ACCENT)}</svg>`;
    }
    const cap = add(b, "span", "cap");
    add(cap, "span", "", w.note);
    add(cap, "span", "go");
    b.addEventListener("click", () => { if (!moved) open(i); });
    return b;
  });
  // start one card in, so the arc shows on both sides
  reel.scrollLeft = cards.length > 2 ? step() : 0;
  arc();
}
const step = () => (cards[1] ? cards[1].parentNode.offsetLeft - cards[0].parentNode.offsetLeft : 1);
function arc() {
  if (!cards.length) return;
  const first = cards[0].parentNode, mid = reel.scrollLeft + reel.clientWidth / 2, w = step() > 1 ? step() : first.offsetWidth;
  for (const c of cards) {
    const li = c.parentNode, o = clamp((li.offsetLeft + li.offsetWidth / 2 - reel.offsetLeft - mid) / w, -4, 4);
    c.style.transform = `translateY(${(o * o * 13).toFixed(1)}px) rotate(${(o * 4.5).toFixed(2)}deg) rotateY(${(-o * 11).toFixed(1)}deg) scale(${(1 - Math.min(Math.abs(o), 2) * 0.05).toFixed(3)})`;
  }
}
let queued = false;
const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; arc(); }); } };
reel.addEventListener("scroll", later, { passive: true });
addEventListener("resize", later);
const nudge = (d) => reel.scrollBy({ left: d * step(), behavior: calm ? "auto" : "smooth" });
$("#prev").onclick = () => nudge(-1);
$("#next").onclick = () => nudge(1);

// mouse drag (touch uses the browser's own scrolling)
let from = null, moved = false;
reel.addEventListener("pointerdown", (e) => { moved = false; if (e.pointerType === "mouse" && e.button === 0) from = [e.clientX, reel.scrollLeft]; });
addEventListener("pointermove", (e) => {
  if (!from) return;
  const dx = e.clientX - from[0];
  if (Math.abs(dx) > 6) { moved = true; reel.classList.add("drag"); }
  if (moved) reel.scrollLeft = from[1] - dx;
});
addEventListener("pointerup", () => {
  if (from && moved) {
    const to = Math.round(reel.scrollLeft / step()) * step();
    reel.scrollTo({ left: to, behavior: calm ? "auto" : "smooth" });
    setTimeout(() => reel.classList.remove("drag"), 420);
  }
  from = null;
});
$$(".chips button").forEach((b) => b.addEventListener("click", () => {
  $$(".chips button").forEach((x) => x.setAttribute("aria-pressed", x === b));
  build(b.dataset.type);
}));
$("#drive").href = window.DRIVE_FOLDER;
build("all");

/* ================================ player ================================ */
const player = $("#player"), screenEl = $("#screen");
let list = [], at = 0;
function load(i) {
  at = (i + list.length) % list.length;
  const w = list[at];
  $("#ptitle").textContent = w.title;
  $("#pnote").textContent = w.note;
  screenEl.textContent = "";
  screenEl.style.setProperty("--r", w.shape === "tall" ? 9 / 16 : 16 / 9);
  let el;
  if (w.video) {
    el = add(screenEl, "video");
    Object.assign(el, { src: w.video, controls: true, autoplay: true, playsInline: true, poster: w.poster || "" });
  } else {
    el = document.createElement("iframe");
    el.src = `https://drive.google.com/file/d/${w.drive}/preview`;
    el.allow = "autoplay; fullscreen";
    el.title = w.title;
    screenEl.append(el);
  }
  const d = $("#pdrive");
  d.style.visibility = w.drive && !w.video ? "visible" : "hidden";
  d.href = `https://drive.google.com/file/d/${w.drive}/view`;
}
function open(i, from = shown) {
  list = from;
  load(i);
  player.showModal();
  root.style.overflow = "hidden";
  history.pushState({ player: 1 }, ""); // phone back button closes the video
}
const shut = () => { if (player.open) history.back(); };
const clear = () => { screenEl.textContent = ""; root.style.overflow = ""; };
addEventListener("popstate", () => { if (player.open) { player.close(); clear(); } });
player.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
player.addEventListener("close", clear);
$("#close").onclick = shut;
$("#pprev").onclick = () => load(at - 1);
$("#pnext").onclick = () => load(at + 1);
const ba = works.findIndex((w) => w.title === "Before and after");
if (ba < 0) $("#playba").hidden = true;
$("#playba").onclick = () => open(ba, works);

/* ============================ smaller pieces ============================ */
$("#cut").addEventListener("input", (e) => $("#split").style.setProperty("--cut", e.target.value + "%"));

const clips = $$(".timeline li"), tl = $(".timeline"), nav = $("#nav"), wa = $("#wa"), contact = $("#contact");
let lastY = scrollY;
const onScroll = () => {
  const r = tl.getBoundingClientRect();
  if (!calm && r.bottom > 0 && r.top < innerHeight) {
    const t = (innerHeight / 2 - (r.top + r.height / 2)) / innerHeight;
    clips.forEach((c, i) => c.style.setProperty("--s", `${(t * (i % 2 ? 1 : -1) * (12 + i * 2)).toFixed(2)}vw`));
  }
  const past = stage.getBoundingClientRect().bottom < innerHeight * 0.5;
  nav.classList.toggle("away", past && scrollY > lastY + 2 ? true : past && Math.abs(scrollY - lastY) <= 2 ? nav.classList.contains("away") : false);
  wa.classList.toggle("on", $("#work").getBoundingClientRect().bottom < innerHeight * 0.6 && contact.getBoundingClientRect().top > innerHeight * 0.8);
  lastY = scrollY;
};
addEventListener("scroll", onScroll, { passive: true });
onScroll();

const finder = $("#finder");
const tilt = (x, y) => {
  finder.style.setProperty("--ry", x * 12 + "deg"); finder.style.setProperty("--rx", -y * 10 + "deg");
  finder.style.setProperty("--tx", -x * 16 + "px"); finder.style.setProperty("--ty", -y * 12 + "px");
};
if (!calm) {
  finder.addEventListener("pointermove", (e) => {
    const r = finder.getBoundingClientRect();
    tilt((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  });
  finder.addEventListener("pointerleave", () => tilt(0, 0));
}

$("#brief").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const text = `Hi Rudra, I'm ${f.get("who")}.\nI need: ${f.get("kind")}${f.get("msg") ? `\n${f.get("msg")}` : ""}`;
  window.open(`https://wa.me/917063062326?text=${encodeURIComponent(text)}`, "_blank", "noopener");
});
$("#yr").textContent = new Date().getFullYear();
