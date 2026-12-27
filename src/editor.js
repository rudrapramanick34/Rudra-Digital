// Full-screen edit, driven by the page scroll. Scroll position = playhead.
// Everything on screen is worked out from one number, s (0 to 1).
import { CUTS, PEAKS } from "./suite-data.js";

const FRAMES = 99, FPS = 30, END = CUTS[CUTS.length - 1];
// where each step starts: raw, cut, titles, motion (After Effects), colour, sound, export
export const STEPS = [0, 0.13, 0.3, 0.43, 0.63, 0.78, 0.89, 1];
const WORD = "GOLDEN HOUR";
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const between = (s, a, b) => clamp((s - a) / (b - a));
const spring = (u) => 1 + 2.9 * (u - 1) ** 3 + 1.9 * (u - 1) ** 2;
const noise = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

export function editor({ calm, play }) {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const box = $("#editor"), graded = $("#fgrade"), flat = $("#fflat");
  const g = graded.getContext("2d"), f = flat.getContext("2d");

  /* timeline clips, using the real cut points of the edit */
  const track = $("#t-cut");
  track.innerHTML = CUTS.slice(0, -1).map((a, i) => {
    const mid = Math.min(FRAMES - 1, Math.round(((a + CUTS[i + 1]) / 2) * 8));
    return `<i style="left:${(a / END) * 100}%;width:${((CUTS[i + 1] - a) / END) * 100}%" data-src="assets/seq/${String(mid).padStart(2, "0")}.webp"></i>`;
  }).join("");
  const clips = [...track.children];
  const mess = clips.map((_, i) => ({ x: (noise(i) - 0.5) * 34, y: -Math.floor(noise(i + 40) * 3.99), r: (noise(i + 80) - 0.5) * 26, w: 1.15 + noise(i + 120) * 0.9 }));
  $("#t-sound").innerHTML = `<i><svg viewBox="0 0 ${PEAKS.length} 100" preserveAspectRatio="none"><path d="${PEAKS.map((p, i) => { const h = Math.round(46 * (p / 99) ** 3) + 1; return `M${i + 0.5} ${50 - h}V${50 + h}`; }).join("")}"/></svg></i>`;
  $("#eruler").innerHTML = [0, 2, 4, 6, 8, 10].map((t) => `<span style="left:${(t / END) * 100}%">00:${String(t).padStart(2, "0")}</span>`).join("");

  /* After Effects comp */
  const word = $("#eword");
  word.innerHTML = WORD.split(" ").map((w) => `<span>${[...w].map((c) => `<b>${c}</b>`).join("")}</span>`).join(" ");
  const letters = $$("#eword b");
  const from = (i) => 0.06 + i * 0.045, LEN = 0.34;
  $$("#aelanes .keys").forEach((l, n) => (l.innerHTML = letters.map((_, i) => [from(i), from(i) + LEN].map((k) => `<b style="left:${(k + n * 0.012) * 100}%"></b>`).join("")).join("")));

  /* frames: a few first so there is always a picture, then the rest */
  const imgs = [];
  let drawn = -1, started = false;
  const get = (i) => new Promise((ok) => {
    if (imgs[i]) return ok();
    const im = new Image();
    im.onload = () => { imgs[i] = im; if (Math.abs(i - want) < 8) { drawn = -1; ask(); } ok(); };
    im.onerror = ok;
    im.src = `assets/seq/${String(i).padStart(2, "0")}.webp`;
  });
  async function loadAll() {
    if (started) return;
    started = true;
    clips.forEach((c) => (c.style.backgroundImage = `url(${c.dataset.src})`));
    for (const gap of [12, 4, 1]) {
      const jobs = [];
      for (let i = 0; i < FRAMES; i += gap) if (!imgs[i]) jobs.push(i);
      await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await get(jobs.shift()); }));
    }
  }
  let want = 0;
  function picture(i) {
    want = i;
    let n = i;
    for (let d = 0; d < FRAMES && !imgs[n]; d++) n = imgs[i - d] ? i - d : imgs[i + d] ? i + d : n;
    if (!imgs[n] || n === drawn) return;
    drawn = n;
    g.drawImage(imgs[n], 0, 0, 854, 480);
    f.drawImage(imgs[n], 0, 0, 854, 480);
  }

  const heads = $$("#eheads article"), tabs = $$("#esteps button");
  const head = $("#ehead"), aehead = $("#aehead"), code = $("#ecode"), title = $("#etitle"), bar = $("#ebar"), pct = $("#epct"), meter = $$("#emeter i"), lanes = $("#elanes");
  let step = -1, laneH = 0;
  const measure = () => (laneH = track.offsetHeight + 3);

  function draw(s) {
    const n = STEPS.findLastIndex((a) => s >= a), now = Math.min(n, 6);
    if (now !== step) {
      step = now;
      box.dataset.step = now;
      box.dataset.app = now === 3 ? "ae" : "pr";
      heads.forEach((h, i) => { h.classList.toggle("on", i === now); h.classList.toggle("past", i < now); });
      tabs.forEach((t, i) => (i === now ? t.setAttribute("aria-current", "step") : t.removeAttribute("aria-current")));
      const tab = tabs[now], row = tab.parentNode.parentNode;
      row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
    }
    const t = s * END, fr = Math.floor(t * FPS), two = (x) => String(x).padStart(2, "0");
    code.textContent = `00:00:${two(Math.floor(fr / FPS))}:${two(fr % FPS)}`;
    picture(Math.min(FRAMES - 1, Math.floor(t * 8)));
    head.style.left = s * 100 + "%";

    // cut: loose clips fall into order, one after another
    const c = between(s, 0.1, 0.285);
    clips.forEach((el, i) => {
      const u = 1 - smooth(between(c, (i / clips.length) * 0.65, (i / clips.length) * 0.65 + 0.35)), m = mess[i];
      el.style.transform = u ? `translate(${(m.x * u * lanes.clientWidth) / 100}px,${m.y * laneH * u}px) rotate(${m.r * u}deg) scaleX(${1 + (m.w - 1) * u})` : "none";
      el.style.zIndex = u > 0 ? 2 : 1;
    });

    // titles
    $("#t-title").style.setProperty("--in", smooth(between(s, 0.3, 0.335)));
    const ti = between(s, 0.315, 0.35), to = between(s, 0.41, 0.43);
    title.style.opacity = to ? 1 - to : ti;
    title.style.transform = `translateY(${(1 - spring(ti)) * 60}%)`;

    // motion: each letter has its own keys. It returns for the finished video
    const u = between(s, 0.43, 0.63), last = between(s, 0.9, 0.95);
    aehead.style.left = u * 100 + "%";
    const showing = s >= 0.43 && s < 0.63 ? 1 : last > 0 ? 1 : 0;
    word.style.visibility = showing ? "visible" : "hidden";
    if (showing) letters.forEach((el, i) => {
      const k = last > 0 ? between(last, i * 0.05, i * 0.05 + 0.45) : between(u, from(i), from(i) + LEN), e = spring(k), o = 1 - e;
      el.style.opacity = Math.min(1, k * 5);
      el.style.transform = `translateY(${(o * (i % 2 ? -130 : 130)).toFixed(1)}%) rotate(${(o * (i % 2 ? 48 : -48)).toFixed(1)}deg) scale(${(0.4 + 0.6 * e).toFixed(3)})`;
    });
    $("#t-motion").style.setProperty("--in", smooth(between(s, 0.625, 0.65)));

    // colour wipes across the picture and the track together
    const w = smooth(between(s, 0.645, 0.755)) * 100;
    box.style.setProperty("--wipe", w + "%");
    box.classList.toggle("wiping", w > 0 && w < 100);

    // sound
    box.style.setProperty("--sound", smooth(between(s, 0.79, 0.87)) * 100 + "%");
    const loud = s > 0.79 ? (PEAKS[Math.min(PEAKS.length - 1, Math.floor(s * PEAKS.length))] / 99) ** 2 : 0;
    meter.forEach((m, i) => (m.style.transform = `scaleY(${loud ? clamp(loud - i * 0.07, 0.04) : 0.02})`));

    // export
    const x = between(s, 0.9, 0.975);
    bar.style.transform = `scaleX(${x})`;
    pct.textContent = x < 1 ? `Exporting ${Math.round(x * 100)}%` : "Exported";
    box.classList.toggle("done", x >= 1);
  }

  /* scroll drives s, eased a little so the wheel feels like a jog dial */
  const span = () => box.offsetHeight - innerHeight;
  const target = () => clamp(-box.getBoundingClientRect().top / span());
  let s = target(), busy = false, seen = false;
  function ask() { if (!busy) { busy = true; requestAnimationFrame(tick); } }
  function tick() {
    busy = false;
    const to = target();
    s += (to - s) * (calm ? 1 : 0.22);
    if (Math.abs(to - s) < 0.0004) s = to;
    draw(s);
    if (s !== to && seen) ask();
  }
  addEventListener("scroll", () => seen && ask(), { passive: true });
  addEventListener("resize", () => { measure(); ask(); });
  new IntersectionObserver(([e]) => { if (e.isIntersecting) loadAll(); }, { rootMargin: "1600px" }).observe(box);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { measure(); } ask(); }).observe(box);

  const goto = (v, soft) => scrollTo({ top: box.getBoundingClientRect().top + scrollY + v * span(), behavior: soft && !calm ? "smooth" : "instant" });
  tabs.forEach((t, i) => (t.onclick = () => goto(i ? STEPS[i] + (STEPS[i + 1] - STEPS[i]) * 0.72 : 0.02, true)));

  /* dragging the timeline scrolls the page, so both always agree */
  let hold = false;
  const scrub = (e) => {
    const r = lanes.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width);
    goto(box.dataset.app === "ae" ? 0.431 + x * 0.198 : x, false);
  };
  const area = $("#elane-area");
  area.addEventListener("pointerdown", (e) => { if (e.button) return; hold = true; area.setPointerCapture(e.pointerId); if (e.pointerType === "mouse") scrub(e); });
  area.addEventListener("pointermove", (e) => hold && scrub(e));
  for (const k of ["pointerup", "pointercancel"]) area.addEventListener(k, () => (hold = false));
  $("#ewatch").onclick = play;

  measure();
  draw(s);
}

/* the thin timeline along the bottom of the rest of the page */
export function dock() {
  const el = document.querySelector("#dock"), head = el.querySelector("b"), code = el.querySelector("output"), row = el.querySelector("div");
  const links = [...el.querySelectorAll("a")], parts = links.map((a) => document.querySelector(a.hash));
  const ed = document.querySelector("#editor"), first = parts[0];
  let queued = false;
  function draw() {
    queued = false;
    const tops = parts.map((p) => p.getBoundingClientRect().top), mid = innerHeight * 0.5;
    let i = tops.findLastIndex((t) => t <= mid);
    const e = ed.getBoundingClientRect();
    const inside = e.top < innerHeight * 0.6 && e.bottom > innerHeight * 0.75;
    el.classList.toggle("on", first.getBoundingClientRect().top < innerHeight * 0.4 && !inside);
    i = Math.max(0, i);
    const h = (tops[i + 1] ?? parts[i].getBoundingClientRect().bottom) - tops[i];
    const u = clamp((mid - tops[i]) / h), a = links[i];
    head.style.transform = `translateX(${a.offsetLeft + a.offsetWidth * u}px)`;
    links.forEach((l, j) => (j === i ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current")));
    const fr = Math.floor(((i + u) / links.length) * 60 * 30), two = (x) => String(x).padStart(2, "0");
    code.textContent = `00:${two(Math.floor(fr / 1800))}:${two(Math.floor(fr / 30) % 60)}:${two(fr % 30)}`;
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  draw();
  return row;
}
