// Prices. Change REEL or MINUTE here, then run: npm run build
const REEL = 1000, MINUTE = 400;
// Rupee prices are shown to visitors in India. Everyone else gets a quote.
const INDIA = ["Asia/Kolkata", "Asia/Calcutta"];
const rupees = (n) => "₹" + n.toLocaleString("en-IN");
const ask = (text) => `https://wa.me/917063062326?text=${encodeURIComponent(text)}`;

export function pricing(calm) {
  const $ = (s) => document.querySelector(s);
  let home = false;
  try { home = INDIA.includes(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch {}
  $("#rates").classList.toggle("abroad", !home);

  // totals roll to the new number instead of jumping
  const roll = (el) => {
    let shown = 0, run = 0;
    return (to) => {
      cancelAnimationFrame(run);
      const a = shown, t0 = performance.now();
      const go = (t) => {
        const u = calm ? 1 : Math.min(1, Math.max(0, (t - t0) / 320));
        shown = Math.round(a + (to - a) * (1 - (1 - u) ** 3));
        el.textContent = rupees(shown);
        if (u < 1) run = requestAnimationFrame(go);
      };
      go(t0);
    };
  };
  const reelTotal = roll($("#rtotal")), longTotal = roll($("#ltotal"));

  /* reels: a stack of phones, one per reel */
  let n = 1;
  const fan = $("#fan");
  const pics = ["portfolio", "10", "2", "5", "6"].map((p) => `assets/posters/${p}.webp`);
  fan.innerHTML = pics.map((p) => `<i style="background-image:url(${p})"></i>`).join("");
  function reels(v) {
    n = Math.min(30, Math.max(1, v));
    const show = Math.min(n, 5);
    [...fan.children].forEach((el, i) => {
      const o = i - (show - 1) / 2, on = i < show;
      el.style.transform = on ? `translateX(${o * 46}%) rotate(${o * 7}deg) translateY(${Math.abs(o) * 4}%)` : "translateY(130%)";
      el.style.opacity = on ? 1 : 0;
    });
    $("#rcount").textContent = n;
    $("#rword").textContent = n > 1 ? "reels" : "reel";
    $("#rless").disabled = n === 1;
    $("#rmore").disabled = n === 30;
    if (home) reelTotal(REEL * n);
    $("#rask").href = ask(`Hi Rudra, I'd like ${n} ${n > 1 ? "reels" : "reel"} edited.`);
  }
  $("#rless").onclick = () => reels(n - 1);
  $("#rmore").onclick = () => reels(n + 1);

  /* long video: drag the end of the clip */
  const range = $("#lrange"), clip = $("#lclip"), join = $("#ljoin");
  const KEEP = [[4, 9], [19, 5], [31, 12], [50, 6], [63, 10], [81, 8]]; // the parts of the raw footage that survive
  $("#lraw").innerHTML = KEEP.map(([x, w]) => `<i style="left:${x}%;width:${w}%"></i>`).join("");
  const whole = KEEP.reduce((a, [, w]) => a + w, 0);
  function minutes() {
    const m = +range.value, w = 16 + ((m - 1) / (range.max - 1)) * 84;
    clip.style.width = w + "%";
    let x = 0;
    join.innerHTML = KEEP.map(([a, b]) => { const p = (x / whole) * w, q = ((x += b) / whole) * w; return `<path d="M${a} 0H${a + b}L${q} 100H${p}z"/>`; }).join("");
    $("#lmin").textContent = `${m} min`;
    range.setAttribute("aria-valuetext", `${m} finished minutes`);
    if (home) { longTotal(MINUTE * m); $("#lsum").textContent = `${m} finished ${m > 1 ? "minutes" : "minute"} × ${rupees(MINUTE)}`; }
    else $("#lsum").textContent = `${m} finished ${m > 1 ? "minutes" : "minute"}`;
    $("#lask").href = ask(`Hi Rudra, I'd like a long video edited, about ${m} finished ${m > 1 ? "minutes" : "minute"}.`);
  }
  range.addEventListener("input", minutes);

  if (home) { $("#rrate").textContent = rupees(REEL); $("#lrate").textContent = rupees(MINUTE); }
  reels(3);
  minutes();
}
