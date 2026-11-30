// Injected into the recorded pages (page.addInitScript). Draws the demo cursor, click ripple, caption and
// full-screen title cards. State lives in sessionStorage so it survives navigations inside the site.
// On the phone stage (stage.html) the caption goes into the side panel instead of the bottom pill.
// Exposes window.__demo for record.ts. Adapted from Latera's scripts/demo/overlay.js.
(() => {
  if (window.top !== window) return;
  const S = sessionStorage;
  const get = (k, d) => {
    try {
      return JSON.parse(S.getItem("__demo." + k)) ?? d;
    } catch {
      return d;
    }
  };
  const put = (k, v) => {
    try {
      S.setItem("__demo." + k, JSON.stringify(v));
    } catch {}
  };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // The Fides mark (components/site/logo.tsx), plain colours.
  const LOGO = (px) => `<svg viewBox="0 0 28 28" width="${px}" height="${px}" style="border-radius:${px / 4.6}px;display:block">
    <rect width="28" height="28" fill="#0c0a08"/>
    <path d="M0 0H14V5.75H16.75A2.25 2.25 0 0 1 16.75 10.25H14V11.75H11.25A2.25 2.25 0 0 0 11.25 16.25H14V17.75H16.75A2.25 2.25 0 0 1 16.75 22.25H14V28H0Z" fill="#0b7a48"/>
    <path d="M14 0V5.75H16.75A2.25 2.25 0 0 1 16.75 10.25H14V11.75H11.25A2.25 2.25 0 0 0 11.25 16.25H14V17.75H16.75A2.25 2.25 0 0 1 16.75 22.25H14V28" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>`;

  const CARDS = {
    blank: () => "",
    intro: () => `
      <div class="c">
        <h1>Buying from Instagram and<br/>WhatsApp vendors runs on blind trust.</h1>
        <p>You pay first and hope the item shows up.</p>
      </div>`,
    cut: (text) => `<div class="c"><span class="clock"></span><h2>${text}</h2></div>`,
    brand: () => `
      <div class="c">
        <div class="brand draw">${LOGO(88)}<span>fides</span></div>
        <h1 style="animation:__demoIn .8s .5s ease both">Sell with money behind your name.</h1>
      </div>`,
    qie: () => `
      <div class="c">
        <p style="font-size:26px;color:#0c0a08">Built on QIE</p>
        <div class="chips">${["QUSDC", "QIE Wallet", "QIE ID", "QIEDEX", "QIE Oracle"]
          .map((t, i) => `<span style="animation-delay:${0.3 + i * 0.45}s">${t}</span>`)
          .join("")}</div>
        <div class="brand" style="margin-top:34px;animation:__demoIn .8s 2.8s ease both">${LOGO(64)}<span>fides</span></div>
        <h2 style="animation:__demoIn .8s 3.2s ease both">Trust you can check.</h2>
        <p class="url" style="animation:__demoIn .8s 3.6s ease both">usefides.vercel.app</p>
        <p style="animation:__demoIn .8s 4s ease both">Built in Lagos by Victor Jayeoba</p>
      </div>`,
    terminal: (text) => `<div class="term"><div class="bar"><i></i><i></i><i></i><span>contracts</span></div><pre>${text}</pre></div>`,
    outro: () => `
      <div class="c">
        <div class="brand">${LOGO(64)}<span>fides</span></div>
        <h1>Sell with money behind your name.</h1>
        <p class="url">usefides.vercel.app</p>
        <p>Built on QIE: .qie names · QUSDC · QIE Wallet · QIEDEX</p>
      </div>`,
  };

  const css = `
    html{scrollbar-width:none} ::-webkit-scrollbar{display:none}
    nextjs-portal{display:none!important}
    #__demo-cursor{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:28px;height:28px;
      will-change:transform;filter:drop-shadow(0 3px 6px rgba(0,0,0,.28))}
    #__demo-cursor:before{content:"";position:absolute;left:-19px;top:-19px;width:44px;height:44px;border-radius:50%;
      background:rgba(228,242,34,.38);z-index:-1}
    #__demo-ripple{position:fixed;left:0;top:0;z-index:2147483646;pointer-events:none;width:44px;height:44px;
      margin:-22px 0 0 -22px;border-radius:50%;border:2px solid rgba(11,122,72,.9);background:rgba(11,122,72,.18);opacity:0}
    #__demo-ripple.on{animation:__demoRipple .55s cubic-bezier(.2,.7,.3,1)}
    @keyframes __demoRipple{0%{transform:scale(.3);opacity:1}100%{transform:scale(1.5);opacity:0}}
    #__demo-cap{position:fixed;left:56px;bottom:48px;z-index:2147483645;pointer-events:none;display:flex;gap:12px;
      align-items:center;max-width:1180px;font:500 24px/1.25 var(--font-inter-tight,"Inter Tight"),system-ui,sans-serif;letter-spacing:-.01em;
      background:#0c0a08;color:#fff;border-radius:999px;padding:14px 26px 14px 14px;opacity:0;
      transform:translateY(10px);transition:opacity .3s,transform .3s;box-shadow:0 18px 50px -20px rgba(12,10,8,.5)}
    #__demo-cap.on{opacity:1;transform:none}
    #__demo-cap b,#stage-cap b{display:grid;place-items:center;height:32px;min-width:32px;padding:0 9px;border-radius:999px;
      background:#e4f222;color:#0c0a08;font-weight:600;font-size:15px;font-variant-numeric:tabular-nums;flex:none}
    #__demo-card{position:fixed;inset:0;z-index:2147483644;background:#fff;display:grid;place-items:center;
      opacity:0;pointer-events:none;transition:opacity .3s ease;font-family:var(--font-inter-tight,"Inter Tight"),system-ui,sans-serif;color:#0c0a08}
    #__demo-card.on{opacity:1}
    #__demo-card.on~#__demo-cursor,#__demo-card.on~#__demo-cap,#__demo-card.on~#__demo-ripple{opacity:0!important;transition:opacity .3s}
    #__demo-card .c{display:grid;justify-items:center;gap:24px;text-align:center;animation:__demoIn .9s ease both}
    @keyframes __demoIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
    #__demo-card h1{margin:6px 0 0;font-size:64px;line-height:1.05;letter-spacing:-.03em;font-weight:400}
    #__demo-card h2{margin:0;font-size:44px;letter-spacing:-.03em;font-weight:400}
    #__demo-card p{margin:0;font-size:24px;color:#6b6a66;letter-spacing:-.01em}
    #__demo-card p.url{font-family:ui-monospace,"IBM Plex Mono",monospace;color:#0b7a48;font-size:28px}
    #__demo-card .brand{display:flex;align-items:center;gap:16px;font-size:52px;font-weight:500;letter-spacing:-.03em}
    #__demo-card .chips{display:flex;gap:14px}
    #__demo-card .chips span{font-size:30px;padding:14px 24px;border-radius:999px;background:#0c0a08;color:#fff;
      opacity:0;animation:__demoPop .45s cubic-bezier(.2,.8,.3,1.3) both}
    @keyframes __demoPop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
    #__demo-card .draw svg{animation:__demoDraw 1s cubic-bezier(.2,.8,.3,1) both}
    @keyframes __demoDraw{from{opacity:0;transform:scale(.4) rotate(-20deg)}to{opacity:1;transform:none}}
    #__demo-card .term{width:1280px;height:780px;border-radius:18px;background:#0f1115;color:#c9d1d9;text-align:left;
      box-shadow:0 40px 90px -40px rgba(12,10,8,.6);overflow:hidden;animation:__demoIn .5s ease both}
    #__demo-card .term .bar{display:flex;gap:8px;align-items:center;padding:14px 18px;background:#1a1d23}
    #__demo-card .term .bar i{width:12px;height:12px;border-radius:50%;background:#3a3f48}
    #__demo-card .term .bar span{margin-left:10px;font:14px ui-monospace,Consolas,monospace;color:#8b949e}
    #__demo-card .term pre{margin:0;padding:18px 26px;font:17px/1.42 "IBM Plex Mono",ui-monospace,Consolas,monospace;white-space:pre}
    #__demo-card .term .ok{color:#3fb950}
    #__demo-card .term .hi{color:#e4f222;font-weight:600}
    #__demo-card .clock{width:54px;height:54px;border-radius:50%;border:3px solid #0c0a08;position:relative}
    #__demo-card .clock:after{content:"";position:absolute;left:50%;top:50%;width:3px;height:20px;background:#0b7a48;
      transform-origin:50% 0;animation:__demoSpin 1.2s linear infinite;margin-left:-1.5px}
    @keyframes __demoSpin{from{transform:rotate(180deg)}to{transform:rotate(540deg)}}
  `;

  const CURSOR = `<svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 2.5l15.5 9.2-6.9 1.4 3.9 7.3-2.9 1.5-3.9-7.3L4.9 19z"
    fill="#0c0a08" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

  let els;
  function mount() {
    if (els || !document.body) return;
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
    const make = (id, html = "") => {
      const el = document.createElement("div");
      el.id = id;
      el.innerHTML = html;
      document.body.appendChild(el);
      return el;
    };
    els = {
      card: make("__demo-card"),
      cap: make("__demo-cap"),
      ripple: make("__demo-ripple"),
      cursor: make("__demo-cursor", CURSOR),
    };
    const [x, y] = get("cursor", [800, 600]);
    els.cursor.style.transform = `translate(${x}px,${y}px)`;
    // Restore without animating: a navigation shouldn't replay fades.
    const card = get("card", null);
    if (card) {
      els.card.style.transition = "none";
      els.card.innerHTML = CARDS[card.kind]?.(card.text) ?? "";
      els.card.classList.add("on");
      requestAnimationFrame(() => (els.card.style.transition = ""));
    }
    const cap = get("cap", null);
    if (cap) {
      els.cap.style.transition = "none";
      setCap(cap.n, cap.text);
      requestAnimationFrame(() => (els.cap.style.transition = ""));
    }
  }
  document.addEventListener("DOMContentLoaded", mount);
  if (document.readyState !== "loading") mount();

  function setCap(n, text) {
    const side = document.getElementById("stage-cap");
    const html = `${n ? `<b>${n}</b>` : ""}<span>${text}</span>`;
    if (side) {
      side.innerHTML = html;
      els.cap.classList.remove("on");
    } else {
      els.cap.innerHTML = html;
      els.cap.classList.add("on");
    }
  }

  window.__demo = {
    async move(x, y, ms) {
      mount();
      const [fx, fy] = get("cursor", [800, 600]);
      const start = performance.now();
      await new Promise((done) => {
        const step = (now) => {
          const t = Math.min(1, (now - start) / ms);
          const k = ease(t);
          els.cursor.style.transform = `translate(${fx + (x - fx) * k}px,${fy + (y - fy) * k}px)`;
          t < 1 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      });
      put("cursor", [x, y]);
    },
    nudge() {
      // A 1px wiggle forces a fresh screencast frame after a cut.
      mount();
      const [x, y] = get("cursor", [800, 600]);
      els.cursor.style.transform = `translate(${x + 1}px,${y}px)`;
      requestAnimationFrame(() => (els.cursor.style.transform = `translate(${x}px,${y}px)`));
    },
    async punch(x, y, s, hold) {
      // Punch-in zoom: scale the page (the stage wrap, or the app root) around (x, y), hold, then back out.
      mount();
      const wrap = document.querySelector(".wrap");
      const targets = wrap ? [wrap] : [...document.body.children].filter((el) => !el.id.startsWith("__demo"));
      els.cursor.style.transition = "opacity .25s";
      els.cursor.style.opacity = "0";
      for (const el of targets) {
        const r = el.getBoundingClientRect();
        el.style.transformOrigin = `${x - r.left}px ${y - r.top}px`;
        el.style.transition = "transform .4s cubic-bezier(.2,.8,.2,1)";
        el.style.transform = `scale(${s})`;
      }
      await new Promise((r) => setTimeout(r, 400 + hold));
      for (const el of targets) el.style.transform = "";
      await new Promise((r) => setTimeout(r, 420));
      for (const el of targets) el.style.transition = "";
      els.cursor.style.opacity = "1";
    },
    ripple(x, y) {
      els.ripple.style.left = x + "px";
      els.ripple.style.top = y + "px";
      els.ripple.classList.remove("on");
      void els.ripple.offsetWidth;
      els.ripple.classList.add("on");
    },
    async scrollTo(top, ms) {
      const from = window.scrollY;
      const to = Math.max(0, Math.min(top, document.documentElement.scrollHeight - innerHeight));
      const start = performance.now();
      await new Promise((done) => {
        const step = (now) => {
          const t = Math.min(1, (now - start) / ms);
          window.scrollTo(0, from + (to - from) * ease(t));
          t < 1 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      });
    },
    caption(n, text) {
      mount();
      if (!text) {
        els.cap.classList.remove("on");
        put("cap", null);
        return;
      }
      put("cap", { n, text });
      if (els.cap.classList.contains("on")) {
        els.cap.classList.remove("on");
        setTimeout(() => setCap(n, text), 350);
      } else setCap(n, text);
    },
    card(kind, text = "") {
      mount();
      if (!kind) {
        els.card.classList.remove("on");
        put("card", null);
        return;
      }
      els.card.innerHTML = CARDS[kind](text);
      els.card.classList.add("on");
      put("card", { kind, text });
    },
  };
})();
