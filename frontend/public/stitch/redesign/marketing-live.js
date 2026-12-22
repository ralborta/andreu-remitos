/**
 * Cleexs Marketing — UI operable contra /backend/api/marketing/*
 * Un solo IIFE, vanilla JS. Reemplaza el <main> según pageKey.
 */
(function () {
  var CARD = "mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
  var BTN =
    "inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold transition-colors";
  var BTN_PRIMARY =
    BTN + " bg-[#0f172a] hover:bg-[#13203b] text-white disabled:opacity-60 disabled:cursor-wait";
  var BTN_SECONDARY = BTN + " border border-slate-200 bg-white hover:bg-slate-50 text-slate-800";
  var BTN_DANGER = BTN + " border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700";
  var INPUT =
    "w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400";
  var SELECT = INPUT + " cursor-pointer";
  var LABEL = "block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5";
  var TEXTAREA =
    "w-full min-h-[84px] px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function go(href) {
    try {
      window.top.location.href = href;
    } catch (e) {
      window.location.href = href;
    }
  }

  function pageKey() {
    var p = "";
    try {
      p = window.top.location.pathname || "";
    } catch (e) {
      p = location.pathname || "";
    }
    var file = (location.pathname || "").split("/").pop() || "";
    if (file.indexOf("marketing-estrategia") === 0 || p.indexOf("/marketing/estrategia") === 0)
      return "estrategia";
    if (file.indexOf("marketing-email") === 0 || p.indexOf("/marketing/email") === 0) return "email";
    if (file.indexOf("marketing-contenidos") === 0 || p.indexOf("/marketing/contenidos") === 0)
      return "contenidos";
    if (file.indexOf("marketing-ofertas") === 0 || p.indexOf("/marketing/ofertas") === 0)
      return "ofertas";
    if (file.indexOf("marketing-visibilidad") === 0 || p.indexOf("/marketing/visibilidad") === 0)
      return "visibilidad";
    if (file.indexOf("marketing-difusion") === 0 || p.indexOf("/marketing/difusion") === 0)
      return "difusion";
    if (file.indexOf("marketing-resultados") === 0 || p.indexOf("/marketing/resultados") === 0)
      return "resultados";
    return "dashboard";
  }

  function toast(msg, tone) {
    var el = document.getElementById("sol-mkt-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "sol-mkt-toast";
      el.setAttribute("role", "status");
      el.style.cssText =
        "position:fixed;bottom:24px;right:24px;z-index:10050;max-width:380px;padding:12px 14px;border-radius:12px;font:600 12px/1.45 'Plus Jakarta Sans',system-ui,sans-serif;box-shadow:0 12px 32px rgba(15,23,42,.2);border:1px solid #e2e8f0;background:#fff;color:#0f172a;opacity:0;transform:translateY(8px);transition:opacity .18s,transform .18s;pointer-events:none;";
      document.body.appendChild(el);
    }
    el.style.borderColor = tone === "err" ? "#fecaca" : tone === "ok" ? "#bbf7d0" : "#e2e8f0";
    el.style.background = tone === "err" ? "#fff1f2" : tone === "ok" ? "#f0fdf4" : "#fff";
    el.textContent = msg;
    el.style.opacity = "1";
    el.style.transform = "translateY(0)";
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
    }, 3200);
  }

  function notice(msg, tone) {
    return (
      '<div class="rounded-xl border px-3 py-2 text-[12px] font-semibold flex items-start gap-2 ' +
      (tone === "err"
        ? "border-rose-200 bg-rose-50 text-rose-800"
        : tone === "ok"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-slate-200 bg-white text-slate-700") +
      '">' +
      icon(tone === "err" ? "error" : "info", 16) +
      "<span>" +
      esc(msg) +
      "</span></div>"
    );
  }

  function api(path, init) {
    init = init || {};
    var method = String(init.method || "GET").toUpperCase();
    var opts = {
      method: method,
      credentials: "include",
      headers: Object.assign({}, init.headers || {}),
    };
    // Fastify rechaza DELETE/GET con Content-Type application/json y body vacío (400).
    if (init.body != null) {
      opts.headers["Content-Type"] = opts.headers["Content-Type"] || "application/json";
      opts.body = typeof init.body === "string" ? init.body : JSON.stringify(init.body);
    }
    return fetch("/backend" + path, opts).then(function (r) {
      return r
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          if (!r.ok) {
            var err = new Error((data && (data.error || data.message)) || "HTTP " + r.status);
            err.status = r.status;
            err.data = data;
            throw err;
          }
          return data;
        });
    });
  }

  function reload() {
    try {
      window.location.reload();
    } catch (e) {
      location.reload();
    }
  }

  function mut(path, init, okMsg, after) {
    return api(path, init)
      .then(function (data) {
        toast(okMsg || "Listo", "ok");
        if (typeof after === "function") after(data);
        else setTimeout(reload, 350);
        return data;
      })
      .catch(function (err) {
        toast(err.message || "Error", "err");
      });
  }

  var MONTHS_ES = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];

  /** Fecha calendario sin corrimiento UTC (input type=date / ISO date-only). */
  function dateInputToIso(ymd) {
    var s = String(ymd || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    return s + "T12:00:00.000Z";
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    return window.SOL_FORMAT ? window.SOL_FORMAT.date(iso) : new Date(iso).toLocaleDateString("es-AR");
  }

  function truncate(str, max) {
    var t = String(str == null ? "" : str);
    if (t.length <= max) return t;
    return t.slice(0, Math.max(0, max - 1)) + "…";
  }

  var STATUS_ES = {
    proposed: "Propuesta",
    approved: "Aprobada",
    active: "Activa",
    finished: "Finalizada",
    archived: "Archivada",
    draft: "Borrador",
    discarded: "Descartada",
    expired: "Vencida",
    published: "Publicada",
    pending_approval: "En aprobación",
    idea: "Idea",
    queued: "En cola",
    in_progress: "En curso",
    covered: "Cubierta",
    candidate: "Candidata",
    recommended: "Recomendada",
    ready: "Listo",
    review: "En revisión",
    new: "Nuevo",
    running: "En curso",
    servicio: "Servicio",
    producto: "Producto",
  };

  function fmtNum(n) {
    if (n == null || n === "") return "—";
    var v = Number(n);
    if (!Number.isFinite(v)) return esc(String(n));
    try {
      return v.toLocaleString("es-AR");
    } catch (e) {
      return String(v);
    }
  }

  function badge(status) {
    var raw = String(status || "—");
    var s = raw.toLowerCase();
    var label = STATUS_ES[s] || raw;
    var cls = "bg-slate-100 text-slate-700 border-slate-200";
    if (s === "active" || s === "approved" || s === "published" || s === "completed")
      cls = "bg-emerald-50 text-emerald-700 border-emerald-200";
    else if (s === "proposed" || s === "draft" || s === "queued" || s === "idea" || s === "running")
      cls = "bg-amber-50 text-amber-800 border-amber-200";
    else if (s === "finished" || s === "archived" || s === "discarded" || s === "expired")
      cls = "bg-slate-100 text-slate-600 border-slate-200";
    else if (s === "alta") cls = "bg-rose-50 text-rose-700 border-rose-200";
    else if (s === "media") cls = "bg-amber-50 text-amber-800 border-amber-200";
    else if (s === "baja") cls = "bg-sky-50 text-sky-700 border-sky-200";
    return (
      '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide border ' +
      cls +
      '">' +
      esc(label) +
      "</span>"
    );
  }

  function icon(name, size) {
    return (
      '<span class="material-symbols-outlined" style="font-size:' +
      (size || 18) +
      'px;line-height:1">' +
      esc(name) +
      "</span>"
    );
  }

  function softChip(text, tone) {
    var cls =
      tone === "emerald"
        ? "bg-emerald-50 text-emerald-700"
        : tone === "sky"
          ? "bg-sky-50 text-sky-700"
          : tone === "amber"
            ? "bg-amber-50 text-amber-800"
            : tone === "demo"
              ? "bg-sky-50 text-sky-700 border border-sky-100"
              : "bg-slate-100 text-slate-600";
    return (
      '<span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ' +
      cls +
      '">' +
      esc(text) +
      "</span>"
    );
  }

  function statCard(label, value, hint, iconName) {
    return (
      '<div class="' +
      CARD +
      ' h-full flex flex-col justify-between min-h-[112px]">' +
      '<div class="flex items-start justify-between gap-2">' +
      '<div class="text-[12px] font-semibold text-slate-500">' +
      esc(label) +
      "</div>" +
      (iconName
        ? '<span class="w-8 h-8 rounded-xl bg-slate-50 text-slate-500 flex items-center justify-center shrink-0">' +
          icon(iconName, 18) +
          "</span>"
        : "") +
      "</div>" +
      '<div class="mt-2 text-[28px] font-bold tracking-tight text-slate-900 leading-none">' +
      esc(String(value == null ? "—" : value)) +
      "</div>" +
      (hint
        ? '<div class="mt-2 text-[12px] text-slate-500 leading-snug">' + esc(hint) + "</div>"
        : "") +
      "</div>"
    );
  }

  function pageHeader(title, subtitle, iconName, actionHtml) {
    return (
      '<div class="flex flex-col md:flex-row md:items-center justify-between gap-3">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      (iconName
        ? '<span class="mt-0.5 w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center shadow-sm shrink-0">' +
          icon(iconName, 22) +
          "</span>"
        : "") +
      '<div class="min-w-0">' +
      '<h1 class="text-[24px] md:text-[26px] font-bold tracking-tight text-slate-900">' +
      esc(title) +
      "</h1>" +
      (subtitle
        ? '<p class="mt-1 text-[13px] text-slate-500 max-w-2xl leading-snug">' + esc(subtitle) + "</p>"
        : "") +
      "</div></div>" +
      (actionHtml
        ? '<div class="flex items-center gap-2 flex-wrap shrink-0">' + actionHtml + "</div>"
        : "") +
      "</div>"
    );
  }

  function relDay(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return fmtDate(iso);
    var now = new Date();
    var a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    var b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((b - a) / 86400000);
    if (diff === 0) return "Hoy";
    if (diff === 1) return "Ayer";
    return fmtDate(iso);
  }

  function sparkline(values) {
    var nums = (values || []).map(Number).filter(function (n) {
      return Number.isFinite(n);
    });
    if (nums.length < 2) {
      // Curva demo ascendente suave cuando no hay historial suficiente.
      nums = [18, 22, 25, 28, 31, 34, 38, 43];
    } else if (nums.length === 2 && nums[0] === nums[1]) {
      nums = [nums[0] * 0.72, nums[0] * 0.8, nums[0] * 0.88, nums[0] * 0.94, nums[0]];
    }
    // Si la serie es casi lineal, suavizar a una curva ascendente/descendente legible.
    if (nums.length >= 3) {
      var first = nums[0];
      var last = nums[nums.length - 1];
      var mid = nums[Math.floor(nums.length / 2)];
      var expectedMid = (first + last) / 2;
      if (Math.abs(mid - expectedMid) < Math.abs(last - first) * 0.08 + 0.5) {
        nums = nums.map(function (_, i) {
          var t = i / (nums.length - 1);
          var ease = t * t * (3 - 2 * t); // smoothstep
          return first + (last - first) * ease;
        });
      }
    }
    var w = 148;
    var h = 40;
    var padX = 6;
    var padY = 7;
    var min = Math.min.apply(null, nums);
    var max = Math.max.apply(null, nums);
    var span = max - min || 1;
    var coords = nums.map(function (n, i) {
      var x = padX + (i / (nums.length - 1)) * (w - padX * 2);
      var y = h - padY - ((n - min) / span) * (h - padY * 2);
      return { x: x, y: y };
    });
    var linePts = coords
      .map(function (p) {
        return p.x.toFixed(1) + "," + p.y.toFixed(1);
      })
      .join(" ");
    var areaPts =
      padX +
      "," +
      (h - 2) +
      " " +
      linePts +
      " " +
      (w - padX).toFixed(1) +
      "," +
      (h - 2);
    var dots = coords
      .filter(function (_p, i) {
        return i === 0 || i === coords.length - 1 || i % 2 === 0;
      })
      .map(function (p, i, arr) {
        var last = i === arr.length - 1;
        return (
          '<circle cx="' +
          p.x.toFixed(1) +
          '" cy="' +
          p.y.toFixed(1) +
          '" r="' +
          (last ? "3.4" : "2.2") +
          '" fill="' +
          (last ? "#bfdbfe" : "#38bdf8") +
          '" stroke="#0f172a" stroke-width="' +
          (last ? "1.6" : "1.1") +
          '"></circle>'
        );
      })
      .join("");
    var gid = "mktSpark_" + Math.abs(Math.round((nums[nums.length - 1] || 0) * 100 + nums.length));
    return (
      '<svg viewBox="0 0 ' +
      w +
      " " +
      h +
      '" width="' +
      w +
      '" height="' +
      h +
      '" aria-hidden="true" style="display:block">' +
      "<defs>" +
      '<linearGradient id="' +
      gid +
      '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.45"/>' +
      '<stop offset="100%" stop-color="#7dd3fc" stop-opacity="0"/>' +
      "</linearGradient></defs>" +
      '<polygon fill="url(#' +
      gid +
      ')" points="' +
      areaPts +
      '"></polygon>' +
      '<polyline fill="none" stroke="#7dd3fc" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="' +
      linePts +
      '"></polyline>' +
      dots +
      "</svg>"
    );
  }

  function scoreRing(score) {
    var ring = score == null ? 0 : Math.max(0, Math.min(100, Number(score) || 0));
    var r = 26;
    var c = 2 * Math.PI * r;
    var offset = c * (1 - ring / 100);
    return (
      '<svg width="68" height="68" viewBox="0 0 68 68" aria-hidden="true" style="display:block;border-radius:9999px;overflow:visible">' +
      '<circle cx="34" cy="34" r="' +
      r +
      '" fill="none" stroke="#1e293b" stroke-width="7"></circle>' +
      '<circle cx="34" cy="34" r="' +
      r +
      '" fill="none" stroke="#60a5fa" stroke-width="7" stroke-linecap="round" ' +
      'stroke-dasharray="' +
      c.toFixed(2) +
      '" stroke-dashoffset="' +
      offset.toFixed(2) +
      '" transform="rotate(-90 34 34)"></circle>' +
      '<text x="34" y="37" text-anchor="middle" fill="#fff" font-size="11" font-weight="700" font-family="Plus Jakarta Sans,system-ui,sans-serif">' +
      esc(score == null ? "—" : ring + "/100") +
      "</text></svg>"
    );
  }

  function scoreRingTarget(score) {
    var ring = score == null ? 0 : Math.max(0, Math.min(100, Number(score) || 0));
    var r = 38;
    var c = 2 * Math.PI * r;
    var offset = c * (1 - ring / 100);
    return (
      '<div class="relative w-[96px] h-[96px] shrink-0">' +
      '<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" class="block">' +
      '<circle cx="48" cy="48" r="' +
      r +
      '" fill="none" stroke="#334155" stroke-width="8"></circle>' +
      '<circle cx="48" cy="48" r="' +
      r +
      '" fill="none" stroke="#60a5fa" stroke-width="8" stroke-linecap="round" ' +
      'stroke-dasharray="' +
      c.toFixed(2) +
      '" stroke-dashoffset="' +
      offset.toFixed(2) +
      '" transform="rotate(-90 48 48)"></circle></svg>' +
      '<span class="absolute inset-0 flex items-center justify-center text-sky-300">' +
      icon("track_changes", 28) +
      "</span></div>"
    );
  }

  function applyMarketingChrome() {
    if (document.getElementById("mkt-hub-style")) return;
    var style = document.createElement("style");
    style.id = "mkt-hub-style";
    style.textContent =
      "html,body{background:#f4f7fb!important}" +
      "main{background:transparent!important;max-width:1600px}" +
      '[data-sol-shell="marketing"]{background:#fff!important;border-bottom:1px solid #e2e8f0!important}' +
      '[data-sol-shell="marketing"] a{border-radius:10px!important}' +
      ".mkt-card{border-radius:16px}" +
      ".sol-desk-root{border-radius:16px!important;border-color:#e2e8f0!important;box-shadow:0 1px 2px rgba(15,23,42,.04)!important}" +
      ".sol-desk-root .sol-desk-send,.sol-desk-root [data-sol-desk-nueva]{background:#0f172a!important}" +
      ".sol-desk-root [data-sol-desk-historial]{background:#f8fafc}" +
      ".sol-desk-root .sol-desk-user{background:#e8f1ff!important;color:#0f172a!important}" +
      ".mkt-agent-card:hover{border-color:#cbd5e1;box-shadow:0 4px 14px rgba(15,23,42,.06)}" +
      ".mkt-action-row:hover,.mkt-opp-row:hover{background:#f8fafc}" +
      ".mkt-kpi{position:relative;overflow:hidden}" +
      ".mkt-kpi::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;border-radius:16px 0 0 16px;background:var(--mkt-kpi, #94a3b8)}" +
      ".mkt-filter-pill{border:1px solid #e2e8f0;background:#fff;color:#475569}" +
      ".mkt-filter-pill.is-active{border-color:transparent;color:#fff}" +
      ".mkt-filter-pill.is-active[data-filter='all']{background:#0f172a}" +
      ".mkt-filter-pill.is-active[data-filter='proposed']{background:#d97706}" +
      ".mkt-filter-pill.is-active[data-filter='active']{background:#059669}" +
      ".mkt-filter-pill.is-active[data-filter='approved']{background:#2563eb}" +
      ".mkt-filter-pill--navy{border:1px solid rgba(255,255,255,.28)!important;background:transparent!important;color:rgba(255,255,255,.82)!important}" +
      ".mkt-filter-pill--navy.is-active{background:#fff!important;color:#0f172a!important;border-color:transparent!important}" +
      ".mkt-filter-pill--navy-blue{border:1px solid rgba(255,255,255,.28)!important;background:transparent!important;color:rgba(255,255,255,.82)!important}" +
      ".mkt-filter-pill--navy-blue.is-active{background:#2563eb!important;color:#fff!important;border-color:transparent!important}" +
      ".mkt-camp-row[hidden],.mkt-camp-row.is-filtered{display:none!important}" +
      ".mkt-piece-thumb{position:relative;aspect-ratio:4/3;border-radius:14px;overflow:hidden;background:#0f172a}" +
      ".mkt-piece-thumb img,.mkt-piece-thumb .mkt-piece-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background-size:cover;background-position:center}" +
      ".mkt-piece-thumb::after{content:'';position:absolute;inset:0;background:linear-gradient(160deg,rgba(15,23,42,.15),rgba(15,23,42,.78))}" +
      ".mkt-piece-thumb-title{position:absolute;left:12px;right:12px;bottom:12px;z-index:1;color:#fff;font-size:14px;font-weight:800;letter-spacing:-.02em;line-height:1.2}" +
      ".mkt-piece-card.is-filtered{display:none!important}" +
      ".mkt-filter-pill.is-active[data-filter='draft']{background:#d97706}" +
      ".mkt-filter-pill.is-active[data-filter='ready']{background:#059669}" +
      ".mkt-filter-pill.is-active[data-filter='active']{background:#059669}" +
      ".mkt-filter-pill.is-active[data-filter='expired']{background:#e11d48}" +
      ".mkt-filter-pill.is-active[data-filter='review']{background:#d97706}" +
      ".mkt-filter-pill.is-active[data-filter='campaign']{background:#059669}" +
      ".mkt-filter-pill.is-active[data-filter='analysis']{background:#0284c7}" +
      ".mkt-filter-pill.is-active[data-filter='approved']{background:#059669}" +
      ".mkt-filter-pill.is-active[data-filter='prepared']{background:#0284c7}" +
      ".mkt-offer-card.is-filtered{display:none!important}" +
      ".mkt-opp-row.is-filtered{display:none!important}" +
      ".mkt-mention-row.is-filtered{display:none!important}" +
      ".mkt-mention-row.is-selected{background:#e8f1ff!important;border-color:#93c5fd!important;box-shadow:inset 3px 0 0 #2563eb}" +
      ".mkt-mention-detail.hidden{display:none!important}" +
      ".mkt-post{width:100%;max-width:280px;aspect-ratio:4/5;border-radius:18px;overflow:hidden;box-shadow:0 12px 28px rgba(15,23,42,.14);background:#fff;display:flex;flex-direction:column;position:relative}" +
      ".mkt-post-lg{max-width:380px}" +
      ".mkt-post-kicker{display:flex;align-items:center;gap:8px;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}" +
      ".mkt-post-kicker i{width:3px;height:14px;border-radius:2px;display:inline-block;flex:0 0 auto}" +
      ".mkt-post-headline{font-weight:800;letter-spacing:-.03em;line-height:1.05}" +
      ".mkt-post-sub{line-height:1.35}" +
      ".mkt-post-photo{background:#dbe4ee center/cover no-repeat;flex:1;min-height:0}" +
      ".mkt-post-brand{font-weight:800;letter-spacing:-.03em}" +
      ".mkt-post-cta{border-radius:12px;font-weight:700;white-space:nowrap}" +
      ".mkt-post-driver{background:#fff;color:#0b1b3a}" +
      ".mkt-post-driver .mkt-post-head{padding:16px 16px 12px}" +
      ".mkt-post-driver .mkt-post-kicker{color:#0f172a}" +
      ".mkt-post-driver .mkt-post-kicker i{background:#22c55e}" +
      ".mkt-post-driver .mkt-post-headline{margin-top:10px;font-size:24px;color:#0b1b3a}" +
      ".mkt-post-lg.mkt-post-driver .mkt-post-headline{font-size:32px}" +
      ".mkt-post-driver .mkt-post-sub{margin-top:8px;font-size:13px;color:#475569}" +
      ".mkt-post-driver .mkt-post-foot{background:#071433;color:#fff;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px}" +
      ".mkt-post-driver .mkt-post-brand{font-size:16px}" +
      ".mkt-post-driver .mkt-post-cta{border:1.5px solid #fff;padding:7px 10px;font-size:11px}" +
      ".mkt-post-warehouse .mkt-post-photo{flex:1.15}" +
      ".mkt-post-warehouse .mkt-post-head{padding:14px 16px 12px;background:#fff}" +
      ".mkt-post-warehouse .mkt-post-kicker{color:#1d4ed8}" +
      ".mkt-post-warehouse .mkt-post-kicker i{background:#22c55e}" +
      ".mkt-post-warehouse .mkt-post-headline{margin-top:8px;font-size:22px;color:#0b1b3a}" +
      ".mkt-post-lg.mkt-post-warehouse .mkt-post-headline{font-size:30px}" +
      ".mkt-post-warehouse .mkt-post-sub{margin-top:6px;font-size:13px;color:#475569}" +
      ".mkt-post-warehouse .mkt-post-foot{background:#071433;color:#fff;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px}" +
      ".mkt-post-warehouse .mkt-post-cta{background:#fff;color:#071433;padding:8px 10px;font-size:11px}" +
      ".mkt-post-tracking{background:#071433;color:#fff}" +
      ".mkt-post-tracking .mkt-post-split{display:flex;flex:1;min-height:0}" +
      ".mkt-post-tracking .mkt-post-head{width:52%;padding:16px 12px 12px 16px;display:flex;flex-direction:column}" +
      ".mkt-post-tracking .mkt-post-brand{font-size:18px;margin-bottom:18px}" +
      ".mkt-post-tracking .mkt-post-kicker{color:#60a5fa}" +
      ".mkt-post-tracking .mkt-post-kicker i{display:none}" +
      ".mkt-post-tracking .mkt-post-headline{margin-top:10px;font-size:22px;color:#fff}" +
      ".mkt-post-lg.mkt-post-tracking .mkt-post-headline{font-size:26px}" +
      ".mkt-post-head,.mkt-post-headline,.mkt-post-sub{overflow:hidden}" +
      ".mkt-post-tracking .mkt-post-sub{margin-top:10px;font-size:12px;color:#cbd5e1}" +
      ".mkt-post-tracking .mkt-post-photo{width:48%;border-top-left-radius:42px;border-bottom-left-radius:42px}" +
      ".mkt-post-tracking .mkt-post-foot{padding:12px 14px 14px}" +
      ".mkt-post-tracking .mkt-post-cta{display:flex;align-items:center;justify-content:center;border:1.5px solid #fff;padding:10px 12px;font-size:12px;width:100%;white-space:normal;text-align:center}" +
      ".mkt-post-modal{position:fixed;inset:0;z-index:10080;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(15,23,42,.62)}" +
      ".mkt-post-modal.is-open{display:flex}" +
      ".mkt-post-dialog{width:min(460px,100%);background:#fff;border-radius:20px;padding:18px;box-shadow:0 24px 60px rgba(15,23,42,.28)}" +
      ".mkt-post-dialog .mkt-post{margin:0 auto}";
    document.head.appendChild(style);
    document.documentElement.style.backgroundColor = "#f4f7fb";
    document.body.style.backgroundColor = "#f4f7fb";
  }

  function emptyState(msg) {
    return (
      '<div class="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-[13px] text-slate-500">' +
      esc(msg) +
      "</div>"
    );
  }

  function cleexsScoreBlock(cleexs) {
    if (!cleexs || !cleexs.configured || !cleexs.snapshot) {
      return (
        '<div class="h-full rounded-2xl border border-amber-200 bg-amber-50/50 px-4 py-4 flex flex-col justify-center">' +
        '<div class="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Cleexs Score</div>' +
        '<p class="mt-1 text-[13px] text-amber-900">' +
        esc(brandSafe((cleexs && cleexs.reason) || "Cleexs no configurado.")) +
        "</p></div>"
      );
    }
    var snap = cleexs.snapshot;
    var score = snap.cleexsScore != null ? Math.round(snap.cleexsScore) : null;
    var brand = brandSafe((snap.brand && snap.brand.name) || "Empliados Logística");
    var domain = brandSafe((snap.brand && snap.brand.domain) || "");
    var latest = snap.latest || {};
    var top3 = latest.brandInTop3Pct != null ? Math.round(latest.brandInTop3Pct) : null;
    var scoreLabel =
      score == null ? "Sin score" : score >= 70 ? "Buena presencia" : score >= 40 ? "Margen de mejora" : "Prioridad alta";
    var ring = score == null ? 0 : Math.max(0, Math.min(100, score));
    var r = 30;
    var c = 2 * Math.PI * r;
    var offset = c * (1 - ring / 100);
    var ringSvg =
      '<div class="relative w-[84px] h-[84px] shrink-0">' +
      '<svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true" class="block">' +
      '<circle cx="42" cy="42" r="' +
      r +
      '" fill="none" stroke="#334155" stroke-width="8"></circle>' +
      '<circle cx="42" cy="42" r="' +
      r +
      '" fill="none" stroke="#60a5fa" stroke-width="8" stroke-linecap="round" stroke-dasharray="' +
      c.toFixed(2) +
      '" stroke-dashoffset="' +
      offset.toFixed(2) +
      '" transform="rotate(-90 42 42)"></circle></svg>' +
      '<div class="absolute inset-0 flex items-center justify-center text-[13px] font-bold text-white">' +
      esc(score == null ? "—" : ring + "%") +
      "</div></div>";
    return (
      '<div class="h-full rounded-2xl bg-[#0f172a] text-white px-4 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.08)] flex flex-col justify-between gap-3">' +
      '<div class="flex items-start justify-between gap-3">' +
      "<div>" +
      '<div class="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">CLEEXS SCORE</div>' +
      '<div class="mt-1 text-[36px] font-bold tracking-tight leading-none">' +
      esc(score == null ? "—" : String(score)) +
      ' <span class="text-[16px] font-semibold text-slate-400">/100</span></div>' +
      '<div class="mt-2 text-[12px] text-slate-300 truncate max-w-[200px]">' +
      esc(brand) +
      (domain ? " · " + esc(domain) : "") +
      "</div>" +
      '<div class="mt-2.5"><span class="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2.5 py-1 text-[11px] font-bold">' +
      icon("warning", 13) +
      " " +
      esc(scoreLabel) +
      "</span></div></div>" +
      ringSvg +
      "</div>" +
      '<div class="text-[11px] text-slate-400 border-t border-white/10 pt-2.5">' +
      "Cobertura " +
      esc(top3 == null ? "—" : top3 + "%") +
      " · " +
      esc(String(latest.promptsAnalyzed != null ? latest.promptsAnalyzed : "—")) +
      " prompts analizados</div></div>"
    );
  }

  function opsBanner(ok, errMsg, workspaceName, opts) {
    opts = opts || {};
    if (!ok) {
      return notice(
        errMsg || "No se pudo cargar la API de Marketing. Revisá el backend.",
        "err",
      );
    }
    var name = "Empliados Logística";
    var trailing =
      opts.hint ||
      (opts.sendingEnabled
        ? "Envío conectado."
        : "Envío de emails pendiente de conectar dominio.");
    var dismiss =
      opts.dismissible
        ? '<button type="button" data-act="1" data-mkt-dismiss-banner class="ml-auto shrink-0 text-emerald-700/70 hover:text-emerald-900 leading-none" aria-label="Cerrar">' +
          icon("close", 16) +
          "</button>"
        : "";
    return (
      '<div data-mkt-ops-banner class="rounded-xl border border-emerald-200/80 bg-emerald-50 px-3.5 py-2 text-[12px] font-semibold text-emerald-800 flex items-start gap-2">' +
      icon("info", 16) +
      "<span>Datos de demostración · " +
      esc(name) +
      " · " +
      esc(trailing) +
      "</span>" +
      dismiss +
      "</div>"
    );
  }

  function errorMain(err) {
    var main = document.querySelector("main");
    if (!main) return;
    main.innerHTML =
      '<div class="space-y-4">' +
      opsBanner(false, err && err.message) +
      '<div class="' +
      CARD +
      '">' +
      "<h2 class=\"text-[16px] font-bold text-slate-900\">No hay datos de Marketing</h2>" +
      '<p class="mt-2 text-[13px] text-slate-600">La API falló; no se muestran KPIs inventados. Reintentá cuando el backend esté disponible.</p>' +
      '<button type="button" data-act="1" data-mkt="reload" class="' +
      BTN_PRIMARY +
      ' mt-4">Reintentar</button>' +
      "</div></div>";
    main.querySelector('[data-mkt="reload"]').addEventListener("click", reload);
  }

  /* ─── Dashboard ─── */
  function hubKpiCard(label, value, hint, iconName, tone, route) {
    var tones = {
      blue: "bg-sky-50 text-sky-700",
      amber: "bg-amber-50 text-amber-700",
      green: "bg-emerald-50 text-emerald-700",
      violet: "bg-violet-50 text-violet-700",
    };
    return (
      '<button type="button" data-act="1" data-mkt-go="' +
      esc(route) +
      '" class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] h-full flex flex-col justify-between min-h-[108px] hover:border-sky-200 transition-colors">' +
      '<div class="flex items-start justify-between gap-2">' +
      '<span class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ' +
      (tones[tone] || tones.blue) +
      '">' +
      icon(iconName, 18) +
      '</span><span class="text-slate-300">' +
      icon("chevron_right", 18) +
      "</span></div>" +
      '<div class="mt-2">' +
      '<div class="text-[12px] font-semibold text-slate-500">' +
      esc(label) +
      '</div><div class="mt-1 text-[26px] font-bold tracking-tight text-slate-900 leading-none">' +
      esc(String(value == null ? "—" : value)) +
      '</div><div class="mt-1.5 text-[11px] text-slate-500">' +
      esc(hint || "") +
      "</div></div></button>"
    );
  }

  function renderDashboard(data) {
    var s = data.summary || {};
    var agents = data.agents || [];
    var campaigns = (data.campaigns || []).slice(0, 5);
    var opportunities = (data.opportunities || []).slice(0, 4);
    var firstCamp = campaigns[0];
    var BTN_BLUE =
      BTN + " bg-[#2563eb] hover:bg-[#1d4ed8] text-white disabled:opacity-60 disabled:cursor-wait";
    var agentIcons = {
      estrategia: "calendar_month",
      email: "mail",
      contenidos: "description",
      ofertas: "percent",
      visibilidad: "monitoring",
      difusion: "forum",
      resultados: "insights",
    };
    var agentTitles = {
      estrategia: "Planificador",
      email: "Email Marketing",
      contenidos: "Contenidos",
      ofertas: "Promociones",
      visibilidad: "Rankear",
      difusion: "Menciones",
      resultados: "Analítica",
    };
    var cleexsScore =
      data.cleexs &&
      data.cleexs.snapshot &&
      data.cleexs.snapshot.cleexsScore != null
        ? Math.round(data.cleexs.snapshot.cleexsScore)
        : null;
    var agentMeta = {
      estrategia: {
        status: firstCamp
          ? brandSafe(truncate(firstCamp.sourceLabel || firstCamp.title || "Campaña lista", 34))
          : "Sin campañas todavía",
        chip: s.campaigns ? "Propuesta lista" : "Sin campañas",
        tone: s.campaigns ? "emerald" : "slate",
      },
      email: {
        status: (s.emailsDraft || 0) + " borradores",
        chip: (s.emailsApproved || 0) + " aprobado" + ((s.emailsApproved || 0) === 1 ? "" : "s"),
        tone: "emerald",
      },
      contenidos: {
        status: (s.pieces || 0) + " piezas",
        chip: (s.pieces || 0) ? "En revisión" : "Sin piezas",
        tone: "amber",
      },
      ofertas: {
        status: (s.offersExpired || 0)
          ? s.offersExpired + " ofertas requieren actualización"
          : "Catálogo al día",
        chip: (s.offersExpired || 0) ? "Atención" : "Listo",
        tone: (s.offersExpired || 0) ? "amber" : "emerald",
      },
      visibilidad: {
        status:
          "Visibilidad en IA y Google" +
          (cleexsScore != null ? " · Score " + cleexsScore : ""),
        chip: cleexsScore != null ? "Score " + cleexsScore : "Activo",
        tone: "sky",
      },
      difusion: {
        status: (s.diffusionOpportunities || 0) + " propuestas",
        chip: "Detectadas",
        tone: "sky",
      },
      resultados: {
        status: "Métricas operativas listas para revisar.",
        chip: "Lista",
        tone: "emerald",
      },
    };

    var gridAgents = agents.filter(function (a) {
      return a.key !== "resultados";
    });
    var analyticsAgent = agents.find(function (a) {
      return a.key === "resultados";
    });

    var agentsHtml = gridAgents
      .map(function (a) {
        var meta =
          agentMeta[a.key] || {
            status: "Disponible",
            chip: "Abrir",
            tone: "slate",
          };
        return (
          '<button type="button" data-act="1" data-mkt-go="' +
          esc(a.route) +
          '" class="mkt-agent-card rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-sky-200">' +
          '<div class="flex items-start justify-between gap-2">' +
          '<span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
          icon(agentIcons[a.key] || "campaign", 18) +
          '</span><span class="flex items-center gap-0.5 pt-1" aria-hidden="true">' +
          '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>' +
          '<span class="w-1.5 h-1.5 rounded-full bg-sky-400"></span>' +
          '<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>' +
          '<span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span></span></div>' +
          '<div class="mt-3 text-[13px] font-bold text-slate-900">' +
          esc(agentTitles[a.key] || a.name) +
          '</div><p class="mt-1 text-[11px] text-slate-500 leading-snug">' +
          esc(meta.status) +
          '</p><div class="mt-2.5">' +
          softChip(meta.chip, meta.tone) +
          "</div></button>"
        );
      })
      .join("");

    var analyticsHtml = analyticsAgent
      ? '<button type="button" data-act="1" data-mkt-go="' +
        esc(analyticsAgent.route) +
        '" class="mt-2.5 w-full rounded-2xl border border-sky-100 bg-[#e8f1ff] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:border-sky-200 transition-colors">' +
        '<div class="flex items-start gap-3 min-w-0">' +
        '<span class="w-9 h-9 rounded-xl bg-white text-sky-700 flex items-center justify-center shrink-0 border border-sky-100">' +
        icon("insights", 18) +
        '</span><div class="min-w-0"><div class="text-[13px] font-bold text-slate-900">Analítica</div>' +
        '<p class="mt-0.5 text-[12px] text-slate-600">' +
        esc((agentMeta.resultados && agentMeta.resultados.status) || "Métricas operativas listas para revisar.") +
        "</p></div></div>" +
        '<span class="inline-flex items-center gap-1 text-[12px] font-semibold text-sky-700 shrink-0">Ver análisis →</span></button>'
      : "";

    var actions = [];
    if (firstCamp) {
      actions.push({
        icon: "local_shipping",
        title: "Revisar propuesta de " + brandSafe(firstCamp.sourceLabel || firstCamp.title || "campaña"),
        hint:
          "Propuesta lista · " +
          brandSafe(firstCamp.audience || "e-commerce en AMBA"),
        route: "/marketing/estrategia",
      });
    }
    if (s.offersExpired) {
      actions.push({
        icon: "sell",
        title: "Actualizar " + s.offersExpired + " ofertas vencidas",
        hint: "Revisá y renová las ofertas que se vencieron",
        route: "/marketing/ofertas",
      });
    }
    if (!data.sendingEnabled) {
      actions.push({
        icon: "mail",
        title: "Conectar dominio para enviar emails",
        hint: "Configurá tu dominio para habilitar el envío",
        route: "/marketing/email",
      });
    }
    while (actions.length < 3) {
      actions.push({
        icon: "bolt",
        title: "Revisar prioridades de marketing",
        hint: "Abrí Analítica para el próximo movimiento",
        route: "/marketing/resultados",
      });
    }
    actions = actions.slice(0, 3);

    var actionsHtml = actions
      .map(function (a, i) {
        var num = String(i + 1).padStart(2, "0");
        return (
          '<article class="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-0">' +
          '<div class="text-[12px] font-bold text-sky-700 w-6 shrink-0 pt-1">' +
          esc(num) +
          '</div><span class="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
          icon(a.icon || "bolt", 16) +
          '</span><div class="min-w-0 flex-1"><div class="text-[13px] font-semibold text-slate-900">' +
          esc(truncate(a.title, 58)) +
          '</div><div class="text-[11px] text-slate-500 mt-0.5">' +
          esc(truncate(a.hint, 70)) +
          '</div></div><button type="button" data-act="1" data-mkt-go="' +
          esc(a.route) +
          '" class="w-8 h-8 rounded-full bg-[#2563eb] text-white flex items-center justify-center shrink-0 hover:bg-[#1d4ed8]" aria-label="Abrir">' +
          icon("arrow_forward", 16) +
          "</button></article>"
        );
      })
      .join("");

    function channelMeta(c) {
      if (c._count && c._count.emails) return { label: "Email", icon: "mail" };
      if (c.sourceType === "opportunity") return { label: "Rankear", icon: "monitoring" };
      if (String(c.channel || "").toLowerCase().indexOf("linkedin") >= 0)
        return { label: "LinkedIn", icon: "group" };
      if (String(c.channel || "").toLowerCase().indexOf("web") >= 0)
        return { label: "Web", icon: "language" };
      return { label: "Planificador", icon: "calendar_month" };
    }

    var campsHtml = campaigns.length
      ? '<div class="overflow-x-auto"><table class="w-full text-left">' +
        '<thead><tr class="text-[10px] uppercase tracking-wide text-slate-400 border-b border-slate-100">' +
        '<th class="py-2 pr-3 font-semibold">Campaña</th><th class="py-2 pr-3 font-semibold">Canal</th><th class="py-2 pr-3 font-semibold">Estado</th><th class="py-2 pr-3 font-semibold">Actualización</th><th></th></tr></thead><tbody>' +
        campaigns
          .map(function (c) {
            var ch = channelMeta(c);
            return (
              '<tr class="border-b border-slate-50 last:border-0">' +
              '<td class="py-3 pr-3">' +
              '<div class="text-[13px] font-semibold text-slate-900">' +
              esc(brandSafe(truncate(c.title, 48))) +
              "</div></td>" +
              '<td class="py-3 pr-3">' +
              '<div class="inline-flex items-center gap-1.5 text-[12px] text-slate-600">' +
              icon(ch.icon, 15) +
              esc(ch.label) +
              "</div></td>" +
              '<td class="py-3 pr-3">' +
              campStatusPill(c.status) +
              "</td>" +
              '<td class="py-3 pr-3 text-[12px] text-slate-500">' +
              esc(relDay(c.updatedAt || c.createdAt)) +
              '</td><td class="py-3 text-right"><button type="button" data-act="1" data-mkt-go="/marketing/estrategia" class="text-slate-400 hover:text-slate-700">' +
              icon("chevron_right", 18) +
              "</button></td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>"
      : emptyState("Todavía no hay campañas.");

    var oppIcons = ["local_shipping", "ac_unit", "monitoring", "storefront"];
    var oppHtml = opportunities.length
      ? opportunities
          .map(function (o, idx) {
            return (
              '<button type="button" data-act="1" data-mkt-go="/marketing/estrategia" class="mkt-opp-row w-full flex items-center gap-3 py-2.5 px-1 rounded-lg border-b border-slate-100 last:border-0 text-left">' +
              '<span class="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
              icon(oppIcons[idx % oppIcons.length], 16) +
              '</span><div class="min-w-0 flex-1"><div class="text-[13px] font-semibold text-slate-900 truncate">' +
              esc(brandSafe(o.keyword)) +
              '</div><div class="text-[11px] text-slate-500">Sugeridas por Rankear</div></div>' +
              '<div class="flex items-center gap-1.5 shrink-0">' +
              softChip("IA", "sky") +
              softChip("Google", "demo") +
              '<span class="text-slate-400">' +
              icon("chevron_right", 18) +
              "</span></div></button>"
            );
          })
          .join("")
      : emptyState("Sin oportunidades abiertas.");

    var stepDefs = [
      ["search", "Detecta", "bg-sky-50 text-sky-700 border-sky-100"],
      ["calendar_month", "Planifica", "bg-violet-50 text-violet-700 border-violet-100"],
      ["edit_note", "Prepara", "bg-amber-50 text-amber-700 border-amber-100"],
      ["check_circle", "Aprobás", "bg-emerald-50 text-emerald-700 border-emerald-100"],
      ["monitoring", "Mide", "bg-blue-50 text-blue-700 border-blue-100"],
    ];
    var steps = stepDefs
      .map(function (step, i) {
        return (
          (i
            ? '<span class="text-slate-300 shrink-0 px-0.5">' +
              icon("arrow_forward", 14) +
              "</span>"
            : "") +
          '<div class="flex flex-col items-center gap-1.5 min-w-[56px]">' +
          '<span class="w-10 h-10 rounded-xl border flex items-center justify-center ' +
          step[2] +
          '">' +
          icon(step[0], 18) +
          '</span><span class="text-[10px] font-semibold text-slate-600">' +
          esc(step[1]) +
          "</span></div>"
        );
      })
      .join("");

    var humanPill =
      '<span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/10 px-3 py-1.5 text-[12px] font-semibold text-slate-100 shrink-0">' +
      icon("person", 14) +
      " Revisión humana</span>";

    var hero =
      '<div class="rounded-2xl bg-[#0f172a] text-white px-5 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.08)]">' +
      '<div class="flex flex-col md:flex-row md:items-center justify-between gap-4">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      '<span class="w-12 h-12 rounded-xl bg-[#2563eb] text-white flex items-center justify-center shrink-0">' +
      icon("campaign", 24) +
      '</span><div class="min-w-0">' +
      '<h1 class="text-[22px] md:text-[26px] font-bold tracking-tight">Hub de Marketing</h1>' +
      '<p class="mt-1 text-[13px] text-slate-300 leading-snug">Detectamos oportunidades, creamos campañas y medimos resultados.</p>' +
      "</div></div>" +
      '<div class="flex flex-wrap items-center gap-2 shrink-0">' +
      humanPill +
      '<button type="button" data-act="1" data-mkt-go="/marketing/estrategia" class="' +
      BTN_BLUE +
      '">' +
      icon("add", 16) +
      " Nueva campaña</button></div></div></div>";

    return (
      '<div class="space-y-4">' +
      opsBanner(true, null, data.workspaceName, {
        sendingEnabled: data.sendingEnabled,
        dismissible: true,
        hint: "Envío de emails pendiente de conectar dominio.",
      }) +
      hero +
      '<div class="grid grid-cols-1 xl:grid-cols-[minmax(280px,1.05fr)_minmax(0,1.95fr)] gap-3 items-stretch">' +
      cleexsScoreBlock(data.cleexs) +
      '<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">' +
      hubKpiCard(
        "Campañas",
        s.campaigns,
        (s.campaignsApprovedOrActive || 0) + " activas / aprobadas",
        "campaign",
        "blue",
        "/marketing/estrategia",
      ) +
      hubKpiCard(
        "Ofertas",
        s.offersActive || 0,
        (s.offersExpired || 0) + " vencidas",
        "sell",
        "amber",
        "/marketing/ofertas",
      ) +
      hubKpiCard(
        "Emails",
        s.emailsDraft,
        (s.emailsApproved || 0) + " aprobado" + ((s.emailsApproved || 0) === 1 ? "" : "s"),
        "mail",
        "green",
        "/marketing/email",
      ) +
      hubKpiCard(
        "Oportunidades",
        s.opportunitiesOpen,
        (s.pieces || 0) + " piezas por preparar",
        "track_changes",
        "violet",
        "/marketing/visibilidad",
      ) +
      "</div></div>" +
      '<div class="grid xl:grid-cols-[1.65fr_0.95fr] gap-3">' +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="flex items-start gap-2.5 mb-3">' +
      '<span class="w-8 h-8 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">' +
      icon("layers", 18) +
      '</span><div><h2 class="text-[15px] font-bold text-slate-900">Agentes de Marketing</h2>' +
      '<p class="text-[12px] text-slate-500">Agentes especializados que proponen acciones. La IA propone. Tu equipo revisa y aprueba.</p></div></div>' +
      '<div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">' +
      agentsHtml +
      "</div>" +
      analyticsHtml +
      "</section>" +
      '<div class="space-y-3">' +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="flex items-start gap-2 mb-1">' +
      '<span class="text-amber-500">' +
      icon("bolt", 18) +
      '</span><div><h2 class="text-[15px] font-bold text-slate-900">Próximas acciones</h2>' +
      '<p class="text-[12px] text-slate-500">Acciones clave sugeridas por los agentes.</p></div></div>' +
      actionsHtml +
      "</section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="flex items-center gap-2 mb-3">' +
      icon("database", 18) +
      '<h2 class="text-[15px] font-bold text-slate-900">Cómo trabaja</h2></div>' +
      '<div class="flex items-center justify-between gap-1 overflow-x-auto py-1">' +
      steps +
      "</div></section></div></div>" +
      '<div class="grid xl:grid-cols-[1.65fr_0.95fr] gap-3">' +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="bg-[#0f172a] text-white px-4 py-3 flex items-center justify-between gap-3">' +
      '<div class="flex items-center gap-2"><span class="text-sky-300">' +
      icon("campaign", 18) +
      '</span><h2 class="text-[14px] font-bold">Últimas campañas</h2></div>' +
      '<button type="button" data-act="1" data-mkt-go="/marketing/estrategia" class="text-[12px] font-semibold text-sky-300 hover:text-white">Ver todas →</button></div>' +
      '<div class="p-4">' +
      campsHtml +
      "</div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="flex items-start gap-2 mb-1">' +
      '<span class="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
      icon("track_changes", 18) +
      '</span><div><h2 class="text-[15px] font-bold text-slate-900">Oportunidades detectadas</h2>' +
      '<p class="text-[12px] text-slate-500">Temas y palabras sugeridas para aumentar la visibilidad.</p></div></div>' +
      oppHtml +
      "</section></div></div>"
    );
  }

  function wireDashboard(root) {
    var dismiss = root.querySelector("[data-mkt-dismiss-banner]");
    if (dismiss) {
      dismiss.addEventListener("click", function () {
        var banner = root.querySelector("[data-mkt-ops-banner]");
        if (banner) banner.remove();
        try {
          sessionStorage.setItem("mkt-hub-banner-dismissed", "1");
        } catch (e) {}
      });
      try {
        if (sessionStorage.getItem("mkt-hub-banner-dismissed") === "1") {
          var banner = root.querySelector("[data-mkt-ops-banner]");
          if (banner) banner.remove();
        }
      } catch (e) {}
    }
  }

  /* ─── Estrategia ─── */
  var estrategiaFlash = null;

  function campaignForOpportunity(campaigns, opp) {
    var id = String(opp && opp.id ? opp.id : "");
    var keyword = String(opp && opp.keyword ? opp.keyword : "").toLowerCase();
    for (var i = 0; i < campaigns.length; i++) {
      var c = campaigns[i];
      if (c.sourceType === "opportunity" && String(c.sourceRefId || "") === id) return c;
      if (
        c.sourceType === "opportunity" &&
        keyword &&
        String(c.sourceLabel || "").toLowerCase() === keyword
      )
        return c;
    }
    return null;
  }

  function scoreTone(score) {
    var n = Number(score);
    if (!Number.isFinite(n)) return "bg-slate-100 text-slate-600";
    if (n >= 80) return "bg-emerald-50 text-emerald-700";
    if (n >= 70) return "bg-amber-50 text-amber-800";
    return "bg-slate-100 text-slate-600";
  }

  function refreshEstrategia(flash) {
    if (flash) estrategiaFlash = flash;
    return Promise.all([api("/api/marketing/overview"), api("/api/marketing/catalog")])
      .then(function (pair) {
        mount(renderEstrategia(pair[0], pair[1]), wireEstrategia);
        var targetId = estrategiaFlash && estrategiaFlash.campaignId;
        if (targetId) {
          var card = document.querySelector('[data-mkt-camp-card="' + targetId + '"]');
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      })
      .catch(function (err) {
        toast((err && err.message) || "No se pudo actualizar el planificador.", "err");
        throw err;
      });
  }

  function afterEstrategia(okText) {
    return function (data) {
      var campaign = data && data.campaign;
      refreshEstrategia({
        tone: "ok",
        text: campaign && campaign.title ? okText + ": " + campaign.title : okText,
        campaignId: campaign && campaign.id,
      });
    };
  }

  function brandSafe(str) {
    return String(str == null ? "" : str)
      .replace(/\bSOL Desk\b/gi, "Empliados Desk")
      .replace(/\bMotor de Marketing SOL\b/gi, "Motor de Marketing Empliados")
      .replace(/\bsoftware SOL\b/gi, "software Empliados")
      .replace(/\bSOL TransitOne\b/gi, "Empliados TransitOne")
      .replace(/\bTransitOne SOL\b/gi, "TransitOne Empliados")
      .replace(/\bTransitOne\b/g, "Empliados Logística")
      .replace(/\bSOL\b/g, "Empliados")
      .replace(/\btransitone\.com\.ar\b/gi, "empliados.com");
  }

  function titleCaseEs(str) {
    return String(str || "")
      .split(/\s+/)
      .filter(Boolean)
      .map(function (w) {
        return w.charAt(0).toUpperCase() + w.slice(1);
      })
      .join(" ");
  }

  function campChannels(c) {
    var tags = [];
    if (c && c._count && c._count.emails) tags.push("Email");
    if (c && c.sourceType === "opportunity") tags.push("Rankear");
    if (c && c.sourceType === "catalog") tags.push("Web");
    var raw = c && (c.channel || (Array.isArray(c.channels) ? c.channels.join(" ") : ""));
    var s = String(raw || "").toLowerCase();
    if (s.indexOf("linkedin") >= 0) tags.push("LinkedIn");
    if (s.indexOf("email") >= 0 || s.indexOf("mail") >= 0) tags.push("Email");
    if (s.indexOf("web") >= 0) tags.push("Web");
    if (s.indexOf("whatsapp") >= 0) tags.push("WhatsApp");
    if (!tags.length) {
      if (c && c.sourceType === "manual") tags.push("Manual");
      else tags.push("Planificador");
    }
    var seen = {};
    return tags.filter(function (t) {
      if (seen[t]) return false;
      seen[t] = 1;
      return true;
    });
  }

  function campStatusPill(status) {
    var s = String(status || "").toLowerCase();
    var label = STATUS_ES[s] || status || "—";
    var cls = "bg-slate-100 text-slate-700";
    if (s === "proposed") cls = "bg-amber-100 text-amber-800";
    else if (s === "active") cls = "bg-emerald-100 text-emerald-800";
    else if (s === "approved") cls = "bg-blue-100 text-blue-800";
    else if (s === "finished" || s === "archived") cls = "bg-slate-100 text-slate-600";
    return (
      '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ' +
      cls +
      '">' +
      esc(label) +
      "</span>"
    );
  }

  function kindPill(kind) {
    var s = String(kind || "").toLowerCase();
    var label = STATUS_ES[s] || kind || "Ítem";
    return (
      '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">' +
      esc(label) +
      "</span>"
    );
  }

  function sectionHead(tone, iconName, title, subtitle, rightHtml) {
    var wrap =
      tone === "navy"
        ? "bg-[#0f172a] text-white"
        : "bg-[#e8f1ff] text-[#0f172a]";
    var sub =
      tone === "navy" ? "text-slate-300" : "text-slate-600";
    var ico =
      tone === "navy"
        ? "bg-white/10 text-sky-300"
        : "bg-white text-sky-700 border border-sky-100";
    return (
      '<div class="px-4 py-3.5 ' +
      wrap +
      '">' +
      '<div class="flex items-start justify-between gap-3">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      '<span class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ' +
      ico +
      '">' +
      icon(iconName, 18) +
      "</span>" +
      '<div class="min-w-0">' +
      '<h2 class="text-[15px] font-bold tracking-tight">' +
      esc(title) +
      "</h2>" +
      (subtitle
        ? '<p class="mt-0.5 text-[12px] leading-snug ' + sub + '">' + esc(subtitle) + "</p>"
        : "") +
      "</div></div>" +
      (rightHtml || "") +
      "</div></div>"
    );
  }

  function kpiCard(label, value, hint, iconName, tone) {
    var tones = {
      amber: { bar: "#f59e0b", ico: "bg-amber-50 text-amber-700" },
      blue: { bar: "#2563eb", ico: "bg-sky-50 text-sky-700" },
      green: { bar: "#10b981", ico: "bg-emerald-50 text-emerald-700" },
      red: { bar: "#f43f5e", ico: "bg-rose-50 text-rose-700" },
    };
    var t = tones[tone] || tones.blue;
    return (
      '<div class="mkt-kpi mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] h-full min-h-[112px]" style="--mkt-kpi:' +
      t.bar +
      '">' +
      '<div class="flex items-start gap-3 pl-1">' +
      '<span class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ' +
      t.ico +
      '">' +
      icon(iconName, 18) +
      '</span><div class="min-w-0 flex-1">' +
      '<div class="text-[12px] font-semibold text-slate-500">' +
      esc(label) +
      '</div><div class="mt-1 text-[28px] font-bold tracking-tight text-slate-900 leading-none">' +
      esc(String(value == null ? "—" : value)) +
      "</div>" +
      (hint
        ? '<div class="mt-2 text-[12px] text-slate-500 leading-snug">' + esc(hint) + "</div>"
        : "") +
      "</div></div></div>"
    );
  }

  function softKpiCard(label, value, hint, iconName, tone) {
    var tones = {
      amber: "bg-amber-50 text-amber-700",
      blue: "bg-sky-50 text-sky-700",
      green: "bg-emerald-50 text-emerald-700",
    };
    var ico = tones[tone] || tones.blue;
    return (
      '<div class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] h-full min-h-[112px]">' +
      '<div class="flex items-start gap-3">' +
      '<span class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ' +
      ico +
      '">' +
      icon(iconName, 18) +
      '</span><div class="min-w-0 flex-1">' +
      '<div class="text-[12px] font-semibold text-slate-500">' +
      esc(label) +
      '</div><div class="mt-1 text-[28px] font-bold tracking-tight text-slate-900 leading-none">' +
      esc(String(value == null ? "—" : value)) +
      "</div>" +
      (hint
        ? '<div class="mt-2 text-[12px] text-slate-500 leading-snug">' + esc(hint) + "</div>"
        : "") +
      "</div></div></div>"
    );
  }

  function renderEstrategia(overview, catalog) {
    var opps = overview.opportunities || [];
    var campaigns = overview.campaigns || [];
    var items = (catalog && catalog.items) || [];
    var goals = (catalog && catalog.goals) || [];
    var BTN_BLUE =
      BTN + " bg-[#2563eb] hover:bg-[#1d4ed8] text-white disabled:opacity-60 disabled:cursor-wait";
    var BTN_FINISH =
      BTN + " bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-200";
    var BTN_ICON_DANGER =
      "inline-flex items-center justify-center w-9 h-9 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 transition-colors";

    var countProposed = campaigns.filter(function (c) {
      return c.status === "proposed";
    }).length;
    var countActive = campaigns.filter(function (c) {
      return c.status === "active";
    }).length;
    var countApproved = campaigns.filter(function (c) {
      return c.status === "approved";
    }).length;

    var flashHtml = "";
    if (estrategiaFlash && estrategiaFlash.text) {
      flashHtml =
        '<div class="rounded-2xl border px-4 py-3 text-[13px] font-semibold ' +
        (estrategiaFlash.tone === "err"
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800") +
        '">' +
        esc(brandSafe(estrategiaFlash.text)) +
        "</div>";
    }

    var oppIcons = ["local_shipping", "location_on", "inventory_2", "shopping_cart", "monitoring"];
    var oppHtml = opps.length
      ? opps
          .map(function (o, idx) {
            var existing = campaignForOpportunity(campaigns, o);
            var descParts = [];
            if (o.cluster) descParts.push(o.cluster);
            if (o.monthlySearches != null) descParts.push(fmtNum(o.monthlySearches) + " búsquedas/mes");
            if (o.intentLabel) descParts.push(o.intentLabel);
            if (o.scoreReason) descParts.push(truncate(o.scoreReason, 90));
            var action = existing
              ? '<button type="button" data-act="1" data-mkt-see-camp="' +
                esc(existing.id) +
                '" class="' +
                BTN_SECONDARY +
                ' shrink-0">Ver campaña</button>'
              : '<button type="button" data-act="1" data-mkt-camp-from-opp="' +
                esc(o.id) +
                '" class="' +
                BTN_PRIMARY +
                ' shrink-0">Crear campaña →</button>';
            return (
              '<article class="rounded-xl border border-slate-200 bg-white border-l-4 border-l-amber-400 p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">' +
              '<span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
              icon(oppIcons[idx % oppIcons.length], 18) +
              "</span>" +
              '<div class="min-w-0 flex-1">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="text-[14px] font-semibold text-slate-900">' +
              esc(titleCaseEs(brandSafe(o.keyword))) +
              "</h3>" +
              '<span class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800">Detectada</span>' +
              (existing ? campStatusPill(existing.status) : "") +
              "</div>" +
              '<p class="mt-1 text-[12px] text-slate-500 leading-snug">' +
              esc(brandSafe(descParts.join(" · ") || "Oportunidad detectada por Rankear")) +
              "</p></div>" +
              action +
              "</article>"
            );
          })
          .join("")
      : emptyState("No hay oportunidades abiertas.");

    var catOpts = items
      .map(function (it) {
        return (
          '<option value="' +
          esc(it.id) +
          '">' +
          esc(brandSafe(it.name)) +
          " · " +
          esc(STATUS_ES[it.kind] || it.kind) +
          "</option>"
        );
      })
      .join("");

    var goalOpts = goals
      .map(function (g) {
        return '<option value="' + esc(g.key) + '">' + esc(g.label) + "</option>";
      })
      .join("");

    var catalogList = items.length
      ? items
          .map(function (it) {
            return (
              '<div class="rounded-xl border border-slate-200 bg-white p-3.5 flex items-start justify-between gap-3">' +
              '<div class="flex items-start gap-3 min-w-0">' +
              '<span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
              icon(it.kind === "producto" ? "inventory_2" : "handyman", 18) +
              "</span>" +
              '<div class="min-w-0">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<span class="text-[13px] font-semibold text-slate-900 break-words">' +
              esc(brandSafe(truncate(it.name, 120))) +
              "</span>" +
              kindPill(it.kind) +
              "</div>" +
              '<p class="mt-1 text-[12px] text-slate-500 break-words">' +
              esc(brandSafe(truncate(it.description, 180))) +
              "</p>" +
              (it.priceText
                ? '<div class="mt-1 text-[11px] font-semibold text-slate-700">' +
                  esc(brandSafe(it.priceText)) +
                  "</div>"
                : "") +
              (it.audience
                ? '<div class="mt-0.5 text-[11px] text-slate-500">' +
                  esc(brandSafe(truncate(it.audience, 100))) +
                  "</div>"
                : "") +
              "</div></div>" +
              '<button type="button" data-act="1" data-mkt-del-cat="' +
              esc(it.id) +
              '" class="' +
              BTN_DANGER +
              ' shrink-0">Eliminar</button></div>'
            );
          })
          .join("")
      : emptyState("Catálogo vacío. Agregá un servicio o producto.");

    var campList = campaigns.length
      ? campaigns
          .map(function (c) {
            var actions = [];
            if (c.status === "proposed") {
              actions.push(
                '<button type="button" data-act="1" data-mkt-camp-status="' +
                  esc(c.id) +
                  '" data-status="approved" class="' +
                  BTN_PRIMARY +
                  '">Aprobar</button>',
              );
            }
            if (c.status === "approved") {
              actions.push(
                '<button type="button" data-act="1" data-mkt-camp-status="' +
                  esc(c.id) +
                  '" data-status="active" class="' +
                  BTN_PRIMARY +
                  '">Activar</button>',
              );
            }
            if (c.status === "active") {
              actions.push(
                '<button type="button" data-act="1" data-mkt-camp-status="' +
                  esc(c.id) +
                  '" data-status="finished" class="' +
                  BTN_FINISH +
                  '">Finalizar</button>',
              );
            }
            actions.push(
              '<button type="button" data-act="1" data-mkt-gen-email="' +
                esc(c.id) +
                '" class="' +
                BTN_SECONDARY +
                '">Generar email</button>',
            );
            actions.push(
              '<button type="button" data-act="1" data-mkt-del-camp="' +
                esc(c.id) +
                '" class="' +
                BTN_ICON_DANGER +
                '" title="Eliminar" aria-label="Eliminar">' +
                icon("delete", 18) +
                "</button>",
            );
            var channels = campChannels(c);
            var channelTags = channels
              .map(function (ch) {
                return (
                  '<span class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-600">' +
                  esc(ch) +
                  "</span>"
                );
              })
              .join("");
            var searchBlob = [
              c.title,
              c.objective,
              c.audience,
              c.sourceLabel,
              channels.join(" "),
            ]
              .join(" ")
              .toLowerCase();
            var highlight =
              estrategiaFlash && estrategiaFlash.campaignId === c.id
                ? " ring-2 ring-emerald-400 border-emerald-300"
                : "";
            var dateRange =
              c.startsAt || c.endsAt
                ? '<span class="inline-flex items-center gap-1 text-[12px] text-slate-500 shrink-0">' +
                  icon("calendar_month", 15) +
                  " " +
                  esc(fmtDate(c.startsAt)) +
                  " - " +
                  esc(fmtDate(c.endsAt)) +
                  "</span>"
                : "";
            return (
              '<article data-mkt-camp-card="' +
              esc(c.id) +
              '" data-mkt-filter-status="' +
              esc(c.status || "") +
              '" data-mkt-camp-search="' +
              esc(searchBlob) +
              '" class="mkt-camp-row rounded-2xl border border-slate-200 bg-white p-4' +
              highlight +
              '">' +
              '<div class="flex flex-col xl:flex-row xl:items-center gap-3">' +
              '<div class="flex items-start gap-3 min-w-0 flex-1">' +
              '<span class="mt-0.5 w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">' +
              icon("campaign", 18) +
              "</span>" +
              '<div class="min-w-0 flex-1">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<div class="text-[15px] font-bold text-slate-900">' +
              esc(brandSafe(truncate(c.title, 120))) +
              "</div>" +
              campStatusPill(c.status) +
              "</div>" +
              '<p class="mt-1 text-[12px] leading-5 text-slate-500">' +
              '<span class="font-semibold text-slate-600">Canales</span> · ' +
              esc(brandSafe(truncate(c.audience || c.sourceLabel || c.objective || "Sin contexto", 120))) +
              "</p>" +
              '<div class="mt-2 flex flex-wrap gap-1.5 items-center">' +
              channelTags +
              dateRange +
              "</div></div></div>" +
              '<div class="flex flex-wrap gap-2 xl:justify-end shrink-0">' +
              actions.join("") +
              "</div></div></article>"
            );
          })
          .join("")
      : emptyState("Sin campañas todavía.");

    var calItems = campaigns
      .filter(function (c) {
        return c.startsAt || c.endsAt;
      })
      .map(function (c) {
        return (
          '<div class="flex items-center justify-between gap-2 py-2.5 border-b border-slate-100 last:border-0 text-[12px]">' +
          '<span class="font-semibold text-slate-800 truncate">' +
          esc(brandSafe(truncate(c.title, 120))) +
          "</span>" +
          '<span class="inline-flex items-center gap-1 text-slate-500 shrink-0">' +
          icon("calendar_month", 14) +
          " " +
          esc(fmtDate(c.startsAt)) +
          " - " +
          esc(fmtDate(c.endsAt)) +
          "</span></div>"
        );
      })
      .join("");

    var hero =
      '<div class="rounded-2xl bg-[#0f172a] text-white px-5 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.08)]">' +
      '<div class="flex flex-col md:flex-row md:items-center justify-between gap-4">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      '<span class="w-12 h-12 rounded-full bg-[#2563eb] text-white flex items-center justify-center shrink-0">' +
      icon("calendar_month", 24) +
      "</span>" +
      '<div class="min-w-0">' +
      '<h1 class="text-[22px] md:text-[26px] font-bold tracking-tight">Planificador de campañas</h1>' +
      '<p class="mt-1 text-[13px] text-slate-300 leading-snug">Convertí oportunidades y servicios en próximas acciones.</p>' +
      "</div></div>" +
      '<button type="button" data-act="1" data-mkt-scroll-new-camp class="' +
      BTN_BLUE +
      ' h-10 px-4 shrink-0">' +
      icon("add", 18) +
      " Nueva campaña</button>" +
      "</div></div>";

    return (
      '<div class="space-y-5">' +
      opsBanner(true, null, overview.workspaceName, { sendingEnabled: overview.sendingEnabled }) +
      hero +
      flashHtml +
      '<div class="grid sm:grid-cols-3 gap-3">' +
      kpiCard("Oportunidades de Rankear", opps.length, "Temas para convertir", "payments", "amber") +
      kpiCard("Campañas", campaigns.length, "Propuestas y activas", "calendar_month", "blue") +
      kpiCard("Catálogo", items.length, "Servicios y productos", "inventory_2", "green") +
      "</div>" +
      '<div class="grid xl:grid-cols-[1.35fr_1fr] gap-4 items-start">' +
      '<div class="space-y-4">' +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "navy",
        "track_changes",
        "Oportunidades de Rankear",
        "Temas con potencial comercial para convertir en campañas.",
      ) +
      '<div class="p-4 space-y-3">' +
      oppHtml +
      "</div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "sky",
        "inventory_2",
        "Catálogo",
        "Servicios y productos disponibles para tus campañas.",
      ) +
      '<div class="p-4 space-y-4">' +
      '<form id="mkt-catalog" class="grid sm:grid-cols-2 gap-3" autocomplete="off" novalidate>' +
      '<div><label class="' +
      LABEL +
      '">Tipo</label><select name="catKind" class="' +
      SELECT +
      '"><option value="servicio">Servicio</option><option value="producto">Producto</option></select></div>' +
      '<div><label class="' +
      LABEL +
      '">Nombre</label><input name="catName" class="' +
      INPUT +
      '" required minlength="2" maxlength="200" placeholder="Ej: Distribución urbana"/></div>' +
      '<div class="sm:col-span-2"><label class="' +
      LABEL +
      '">Descripción</label><textarea name="catDescription" class="' +
      TEXTAREA +
      '" required minlength="5" maxlength="4000" placeholder="Qué es, para quién y qué lo hace distinto"></textarea></div>' +
      '<div><label class="' +
      LABEL +
      '">Precio</label><input name="catPrice" class="' +
      INPUT +
      '" maxlength="200" placeholder="Ej: Desde $18.500"/></div>' +
      '<div><label class="' +
      LABEL +
      '">Atributos</label><input name="catAudience" class="' +
      INPUT +
      '" maxlength="1000" placeholder="Público, cobertura, diferenciadores"/></div>' +
      '<div class="sm:col-span-2">' +
      formErrorSlot() +
      '<button type="submit" data-act="1" class="' +
      BTN_PRIMARY +
      ' mt-1">' +
      icon("add", 16) +
      " Agregar al catálogo</button></div></form>" +
      '<div class="space-y-2">' +
      catalogList +
      "</div></div></section></div>" +
      '<div class="space-y-4">' +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "sky",
        "auto_awesome",
        "Proponer desde catálogo",
        "Armá una propuesta de campaña basada en un servicio o producto del catálogo.",
      ) +
      '<div class="p-4">' +
      '<form id="mkt-propose" class="space-y-3.5" novalidate>' +
      '<div><label class="' +
      LABEL +
      '">Producto / servicio</label><select name="catalogItemId" class="' +
      SELECT +
      '" required><option value="">Elegí un servicio o producto</option>' +
      catOpts +
      "</select></div>" +
      '<div><label class="' +
      LABEL +
      '">Objetivo</label><select name="goal" class="' +
      SELECT +
      '" required><option value="">Elegí el objetivo de la campaña</option>' +
      goalOpts +
      "</select></div>" +
      '<div><label class="' +
      LABEL +
      '">Canal</label><select name="channel" class="' +
      SELECT +
      '"><option value="">Elegí un canal</option><option value="Email">Email</option><option value="LinkedIn">LinkedIn</option><option value="Web">Web</option><option value="WhatsApp">WhatsApp</option></select></div>' +
      '<div><label class="' +
      LABEL +
      '">Público / contexto</label><input name="audience" class="' +
      INPUT +
      '" placeholder="Ej. e-commerces en AMBA"/></div>' +
      '<div><label class="' +
      LABEL +
      '">Notas</label><textarea name="notes" class="' +
      TEXTAREA +
      '" placeholder="Contexto adicional"></textarea></div>' +
      formErrorSlot() +
      '<button type="submit" data-act="1" class="' +
      BTN_BLUE +
      ' w-full h-10">Proponer campaña</button></form></div></section>' +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("sky", "edit", "Nueva campaña manual", "Creá una campaña con nombre, descripción, canales y fechas.") +
      '<div class="p-4">' +
      '<form id="mkt-campaign" class="space-y-3" novalidate>' +
      '<div><label class="' +
      LABEL +
      '">Nombre</label><input name="title" class="' +
      INPUT +
      '" required placeholder="Nombre de la campaña"/></div>' +
      '<div><label class="' +
      LABEL +
      '">Descripción</label><textarea name="objective" class="' +
      TEXTAREA +
      '" required placeholder="Objetivo y mensaje principal"></textarea></div>' +
      '<div><label class="' +
      LABEL +
      '">Canales</label>' +
      '<div class="flex flex-wrap gap-3 text-[13px] text-slate-700">' +
      '<label class="inline-flex items-center gap-2"><input type="checkbox" name="channel" value="Email" checked/> Email</label>' +
      '<label class="inline-flex items-center gap-2"><input type="checkbox" name="channel" value="LinkedIn"/> LinkedIn</label>' +
      '<label class="inline-flex items-center gap-2"><input type="checkbox" name="channel" value="Web" checked/> Web</label>' +
      '<label class="inline-flex items-center gap-2"><input type="checkbox" name="channel" value="WhatsApp"/> WhatsApp</label>' +
      "</div></div>" +
      '<div class="grid grid-cols-2 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Desde</label><input type="date" name="startsAt" class="' +
      INPUT +
      '"/></div>' +
      '<div><label class="' +
      LABEL +
      '">Hasta</label><input type="date" name="endsAt" class="' +
      INPUT +
      '"/></div></div>' +
      formErrorSlot() +
      '<button type="submit" data-act="1" class="' +
      BTN_BLUE +
      '">Crear campaña</button></form></div></section>' +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("sky", "calendar_month", "Calendario", "Próximas campañas en el calendario.") +
      '<div class="p-4">' +
      (calItems || emptyState("Sin fechas de vigencia.")) +
      "</div></section></div></div>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "navy",
        "campaign",
        "Campañas",
        "Gestioná tus campañas, seguí su estado y avanzá con las próximas acciones.",
      ) +
      '<div class="p-4 space-y-4">' +
      '<div class="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">' +
      '<div class="relative flex-1 min-w-0">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">' +
      icon("search", 18) +
      "</span>" +
      '<input id="mkt-camp-search" type="search" class="' +
      INPUT +
      ' pl-10" placeholder="Buscar campaña por nombre, canal o contexto..."/></div>' +
      '<div class="flex flex-wrap gap-2 shrink-0" id="mkt-camp-filters">' +
      '<button type="button" data-act="1" data-filter="all" class="mkt-filter-pill is-active inline-flex items-center h-9 px-3 rounded-full text-[12px] font-semibold">Todas (' +
      campaigns.length +
      ")</button>" +
      '<button type="button" data-act="1" data-filter="proposed" class="mkt-filter-pill inline-flex items-center h-9 px-3 rounded-full text-[12px] font-semibold">Propuestas (' +
      countProposed +
      ")</button>" +
      '<button type="button" data-act="1" data-filter="active" class="mkt-filter-pill inline-flex items-center h-9 px-3 rounded-full text-[12px] font-semibold">Activas (' +
      countActive +
      ")</button>" +
      '<button type="button" data-act="1" data-filter="approved" class="mkt-filter-pill inline-flex items-center h-9 px-3 rounded-full text-[12px] font-semibold">Aprobadas (' +
      countApproved +
      ")</button>" +
      "</div></div>" +
      '<div class="space-y-3" id="mkt-camp-list">' +
      campList +
      "</div></div></section></div>"
    );
  }

  function setBusy(btn, label) {
    if (!btn) return function () {};
    var prev = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = label;
    return function () {
      btn.disabled = false;
      btn.innerHTML = prev;
    };
  }

  function formErrorSlot() {
    return '<p data-mkt-form-error class="hidden text-[12px] font-semibold text-rose-700"></p>';
  }

  function formError(form, message, fieldName) {
    toast(message, "err");
    if (!form) return;
    var slot = form.querySelector("[data-mkt-form-error]");
    if (!slot) {
      slot = document.createElement("p");
      slot.setAttribute("data-mkt-form-error", "1");
      slot.className = "text-[12px] font-semibold text-rose-700";
      form.appendChild(slot);
    }
    slot.textContent = message;
    slot.classList.remove("hidden");
    var field = fieldName ? form.querySelector('[name="' + fieldName + '"]') : form.querySelector("[required]");
    if (field) {
      field.classList.add("border-rose-400", "ring-2", "ring-rose-200");
      try {
        field.focus();
      } catch (e) {}
      field.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function clearFormError(form) {
    if (!form) return;
    var slot = form.querySelector("[data-mkt-form-error]");
    if (slot) {
      slot.textContent = "";
      slot.classList.add("hidden");
    }
    form.querySelectorAll(".border-rose-400").forEach(function (el) {
      el.classList.remove("border-rose-400", "ring-2", "ring-rose-200");
    });
  }

  function prepareMarketingForms(root) {
    if (!root) return;
    root.querySelectorAll("form").forEach(function (form) {
      form.setAttribute("novalidate", "novalidate");
    });
  }

  function wireEstrategia(root) {
    var campFilter = "all";
    var campQuery = "";

    function applyCampFilters() {
      var rows = root.querySelectorAll(".mkt-camp-row");
      rows.forEach(function (row) {
        var status = String(row.getAttribute("data-mkt-filter-status") || "");
        var blob = String(row.getAttribute("data-mkt-camp-search") || "");
        var statusOk = campFilter === "all" || status === campFilter;
        var queryOk = !campQuery || blob.indexOf(campQuery) >= 0;
        if (statusOk && queryOk) row.classList.remove("is-filtered");
        else row.classList.add("is-filtered");
      });
    }

    var searchInput = root.querySelector("#mkt-camp-search");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        campQuery = String(searchInput.value || "")
          .trim()
          .toLowerCase();
        applyCampFilters();
      });
    }

    var filterBar = root.querySelector("#mkt-camp-filters");
    if (filterBar) {
      filterBar.querySelectorAll("[data-filter]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          campFilter = String(btn.getAttribute("data-filter") || "all");
          filterBar.querySelectorAll("[data-filter]").forEach(function (el) {
            el.classList.toggle("is-active", el === btn);
          });
          applyCampFilters();
        });
      });
    }

    root.querySelectorAll("[data-mkt-scroll-new-camp]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var form = root.querySelector("#mkt-campaign");
        if (form) {
          form.scrollIntoView({ behavior: "smooth", block: "center" });
          var title = form.querySelector('[name="title"]');
          if (title) {
            try {
              title.focus();
            } catch (e) {}
          }
        }
      });
    });

    var propose = root.querySelector("#mkt-propose");
    if (propose) {
      propose.addEventListener("submit", function (e) {
        e.preventDefault();
        var fd = new FormData(propose);
        var catalogItemId = String(fd.get("catalogItemId") || "");
        var goal = String(fd.get("goal") || "");
        if (!catalogItemId || !goal) {
          formError(propose, "Elegí servicio y objetivo para proponer la campaña.", !catalogItemId ? "catalogItemId" : "goal");
          return;
        }
        clearFormError(propose);
        var channel = String(fd.get("channel") || "").trim();
        var notes = String(fd.get("notes") || "").trim();
        if (channel) notes = (notes ? notes + "\n" : "") + "Canal: " + channel;
        var btn = propose.querySelector('button[type="submit"]');
        var restore = setBusy(btn, "Proponiendo…");
        mut(
          "/api/marketing/campaigns/propose",
          {
            method: "POST",
            body: {
              catalogItemId: catalogItemId,
              goal: goal,
              audience: fd.get("audience") || undefined,
              notes: notes || undefined,
            },
          },
          "Campaña propuesta",
          afterEstrategia("Campaña propuesta"),
        ).then(function (data) {
          if (!data) restore();
        });
      });
    }
    var cat = root.querySelector("#mkt-catalog");
    if (cat) {
      cat.addEventListener("submit", function (e) {
        e.preventDefault();
        var fd = new FormData(cat);
        var name = String(fd.get("catName") || "").trim();
        var description = String(fd.get("catDescription") || "").trim();
        var priceText = String(fd.get("catPrice") || "").trim();
        var audience = String(fd.get("catAudience") || "").trim();
        if (name.length < 2 || description.length < 5) {
          formError(cat, "Completá nombre y descripción.", name.length < 2 ? "catName" : "catDescription");
          return;
        }
        if (priceText && !/\d/.test(priceText)) {
          formError(cat, "El precio debe incluir un número (ej: $ 18.500).", "catPrice");
          return;
        }
        clearFormError(cat);
        mut(
          "/api/marketing/catalog",
          {
            method: "POST",
            body: {
              kind: String(fd.get("catKind") || "servicio"),
              name: name,
              description: description,
              priceText: priceText || undefined,
              audience: audience || undefined,
            },
          },
          "Ítem agregado",
          function () {
            refreshEstrategia({ tone: "ok", text: "Ítem agregado al catálogo: " + name });
          },
        );
      });
    }
    var camp = root.querySelector("#mkt-campaign");
    if (camp) {
      camp.addEventListener("submit", function (e) {
        e.preventDefault();
        var fd = new FormData(camp);
        var channels = fd.getAll("channel").map(function (x) {
          return String(x || "").trim();
        }).filter(Boolean);
        var body = {
          title: String(fd.get("title") || "").trim().slice(0, 200),
          objective: String(fd.get("objective") || "").trim(),
          audience: channels.length ? channels.join(" · ") : undefined,
        };
        if (!body.title || body.title.length < 3 || !body.objective || body.objective.length < 5) {
          formError(camp, "Completá nombre y descripción.", !body.title || body.title.length < 3 ? "title" : "objective");
          return;
        }
        clearFormError(camp);
        var starts = dateInputToIso(fd.get("startsAt"));
        var ends = dateInputToIso(fd.get("endsAt"));
        if (starts) body.startsAt = starts;
        if (ends) body.endsAt = ends;
        mut(
          "/api/marketing/campaigns",
          { method: "POST", body: body },
          "Campaña creada",
          afterEstrategia("Campaña creada"),
        );
      });
    }
    root.querySelectorAll("[data-mkt-camp-from-opp]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var restore = setBusy(btn, "Creando…");
        mut(
          "/api/marketing/campaigns",
          { method: "POST", body: { opportunityId: btn.getAttribute("data-mkt-camp-from-opp") } },
          "Campaña creada",
          afterEstrategia("Campaña creada"),
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-see-camp]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var card = document.querySelector(
          '[data-mkt-camp-card="' + btn.getAttribute("data-mkt-see-camp") + '"]',
        );
        if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
    root.querySelectorAll("[data-mkt-del-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!confirm("¿Eliminar este ítem del catálogo?")) return;
        mut(
          "/api/marketing/catalog/" + encodeURIComponent(btn.getAttribute("data-mkt-del-cat")),
          { method: "DELETE" },
          "Eliminado",
          function () {
            refreshEstrategia({ tone: "ok", text: "Ítem eliminado del catálogo." });
          },
        );
      });
    });
    root.querySelectorAll("[data-mkt-camp-status]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mut(
          "/api/marketing/campaigns/" + encodeURIComponent(btn.getAttribute("data-mkt-camp-status")),
          { method: "PATCH", body: { status: btn.getAttribute("data-status") } },
          "Estado actualizado",
          function () {
            refreshEstrategia({
              tone: "ok",
              text: "Estado actualizado.",
              campaignId: btn.getAttribute("data-mkt-camp-status"),
            });
          },
        );
      });
    });
    root.querySelectorAll("[data-mkt-gen-email]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mut(
          "/api/marketing/campaigns/" +
            encodeURIComponent(btn.getAttribute("data-mkt-gen-email")) +
            "/generate-email",
          { method: "POST" },
          "Borrador de email creado",
          function () {
            refreshEstrategia({ tone: "ok", text: "Borrador de email creado." });
          },
        );
      });
    });
    root.querySelectorAll("[data-mkt-del-camp]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!confirm("¿Eliminar esta campaña?")) return;
        mut(
          "/api/marketing/campaigns/" + encodeURIComponent(btn.getAttribute("data-mkt-del-camp")),
          { method: "DELETE" },
          "Campaña eliminada",
          function () {
            refreshEstrategia({ tone: "ok", text: "Campaña eliminada." });
          },
        );
      });
    });
  }

  /* ─── Email ─── */
  var emailFlash = null;

  function refreshEmail(flash) {
    if (flash) emailFlash = flash;
    return Promise.all([api("/api/marketing/overview"), api("/api/marketing/visibilidad")])
      .then(function (pair) {
        mount(renderEmail(pair[0], pair[1]), wireEmail);
        var targetId = emailFlash && emailFlash.emailId;
        if (targetId) {
          var card = document.querySelector('[data-mkt-email-card="' + targetId + '"]');
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      })
      .catch(function (err) {
        toast((err && err.message) || "No se pudo actualizar Email.", "err");
        throw err;
      });
  }

  function afterEmail(okText) {
    return function (data) {
      var email = data && data.email;
      refreshEmail({
        tone: "ok",
        text: email && email.subject ? okText + ": " + email.subject : okText,
        emailId: email && email.id,
      });
    };
  }

  function emailStatusPill(status) {
    var s = String(status || "").toLowerCase();
    var label = s === "draft" ? "Borrador" : s === "approved" ? "Aprobado" : STATUS_ES[s] || status || "—";
    var cls = "bg-slate-100 text-slate-700";
    if (s === "draft") cls = "bg-amber-100 text-amber-800";
    else if (s === "approved") cls = "bg-emerald-100 text-emerald-800";
    else if (s === "discarded") cls = "bg-slate-100 text-slate-600";
    return (
      '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ' +
      cls +
      '">' +
      esc(label) +
      "</span>"
    );
  }

  function emailCampStatusPill(status) {
    var s = String(status || "").toLowerCase();
    var label = STATUS_ES[s] || status || "—";
    var cls = "bg-slate-100 text-slate-700";
    if (s === "proposed") cls = "bg-amber-100 text-amber-800";
    else if (s === "active") cls = "bg-emerald-100 text-emerald-700";
    else if (s === "approved") cls = "bg-emerald-50 text-emerald-700 border border-emerald-200";
    return (
      '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ' +
      cls +
      '">' +
      esc(label) +
      "</span>"
    );
  }

  function renderEmail(data, visibilidad) {
    var emails = data.emails || [];
    var campaigns = (data.campaigns || []).filter(function (c) {
      return c.status === "approved" || c.status === "active" || c.status === "proposed";
    });
    var questions = (visibilidad && visibilidad.questions) || [];
    var BTN_BLUE =
      BTN + " bg-[#2563eb] hover:bg-[#1d4ed8] text-white disabled:opacity-60 disabled:cursor-wait";
    var BTN_OUTLINE_BLUE =
      BTN + " border border-sky-300 bg-white hover:bg-sky-50 text-sky-700";
    var BTN_ICON_DANGER =
      "inline-flex items-center justify-center w-9 h-9 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 transition-colors";

    var draftCount = emails.filter(function (e) {
      return e.status === "draft";
    }).length;
    var approvedCount = emails.filter(function (e) {
      return e.status === "approved";
    }).length;

    var selectedId =
      (emailFlash && emailFlash.emailId) ||
      (emails[0] && emails[0].id) ||
      "";

    var flashHtml = "";
    if (emailFlash && emailFlash.text) {
      flashHtml =
        '<div class="rounded-2xl border px-4 py-3 text-[13px] font-semibold ' +
        (emailFlash.tone === "err"
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800") +
        '">' +
        esc(brandSafe(emailFlash.text)) +
        "</div>";
    }

    var questionHtml = questions.length
      ? '<div class="grid sm:grid-cols-2 gap-2.5">' +
        questions
          .map(function (q) {
            var text = brandSafe(q.question || q.text || q.prompt || "");
            return (
              '<article class="rounded-xl border border-slate-200 bg-white px-3 py-2.5 flex items-center gap-2.5">' +
              '<span class="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
              icon("chat", 16) +
              '</span><p class="min-w-0 flex-1 text-[12px] font-semibold text-slate-900 leading-snug line-clamp-2">' +
              esc(truncate(text, 110)) +
              '</p><span class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 shrink-0">Pendiente</span>' +
              '<button type="button" data-act="1" data-mkt-reply-question="' +
              esc(q.id || "") +
              '" data-request="' +
              esc(text) +
              '" class="' +
              BTN_OUTLINE_BLUE +
              ' h-8 px-2.5 text-[11px] shrink-0 whitespace-nowrap">Preparar respuesta →</button></article>'
            );
          })
          .join("") +
        "</div>"
      : emptyState("No hay consultas abiertas. Cargá el pedido del cliente arriba.");

    var campRows = campaigns.length
      ? campaigns
          .map(function (c) {
            var searchBlob = brandSafe(
              [c.title, c.objective, c.audience, c.sourceLabel].join(" "),
            ).toLowerCase();
            return (
              '<tr class="mkt-email-camp-row border-b border-slate-100 last:border-0" data-mkt-camp-search="' +
              esc(searchBlob) +
              '">' +
              '<td class="py-3.5 pr-3 align-top">' +
              '<div class="text-[13px] font-bold text-slate-900">' +
              esc(brandSafe(truncate(c.title, 90))) +
              '</div><div class="mt-0.5 text-[12px] text-slate-500">' +
              esc(brandSafe(truncate(c.objective || c.audience || c.sourceLabel || "", 110))) +
              "</div></td>" +
              '<td class="py-3.5 pr-3 align-top">' +
              '<span class="inline-flex items-center gap-1 rounded-full bg-sky-50 text-sky-700 px-2.5 py-1 text-[11px] font-semibold">' +
              icon("mail", 14) +
              " Email</span></td>" +
              '<td class="py-3.5 pr-3 align-top">' +
              emailCampStatusPill(c.status) +
              "</td>" +
              '<td class="py-3.5 text-right align-top">' +
              '<button type="button" data-act="1" data-mkt-gen-email="' +
              esc(c.id) +
              '" class="' +
              BTN_OUTLINE_BLUE +
              '">Generar email</button></td></tr>'
            );
          })
          .join("")
      : '<tr><td colspan="4" class="py-6">' +
        emptyState("No hay campañas para generar correos.") +
        "</td></tr>";

    var listHtml = emails.length
      ? emails
          .map(function (em) {
            var active = String(em.id) === String(selectedId);
            return (
              '<button type="button" data-act="1" data-mkt-email-select="' +
              esc(em.id) +
              '" class="mkt-email-item w-full text-left rounded-xl border px-3 py-3 flex items-start gap-3 transition-colors ' +
              (active
                ? "border-sky-200 bg-sky-50"
                : "border-transparent hover:bg-slate-50") +
              '">' +
              '<span class="mt-0.5 w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-500 flex items-center justify-center shrink-0">' +
              icon("description", 16) +
              "</span>" +
              '<div class="min-w-0 flex-1">' +
              '<div class="text-[13px] font-semibold text-slate-900 truncate">' +
              esc(brandSafe(truncate(em.subject || "Sin asunto", 80))) +
              '</div><div class="mt-1">' +
              emailStatusPill(em.status) +
              "</div></div></button>"
            );
          })
          .join("")
      : emptyState("Todavía no hay borradores.");

    var detailHtml = emails.length
      ? emails
          .map(function (em) {
            var active = String(em.id) === String(selectedId);
            var campLabel = "";
            if (em.campaignId) {
              for (var i = 0; i < (data.campaigns || []).length; i++) {
                if (String(data.campaigns[i].id) === String(em.campaignId)) {
                  campLabel = data.campaigns[i].title;
                  break;
                }
              }
            }
            if (!campLabel) {
              campLabel =
                em.kind === "reply" || em.source === "reply"
                  ? "Respuesta a cliente"
                  : em.segment || "Sin campaña";
            }
            var actions = [];
            if (em.status === "draft") {
              actions.push(
                '<button type="button" data-act="1" data-mkt-email-status="' +
                  esc(em.id) +
                  '" data-status="approved" class="' +
                  BTN_PRIMARY +
                  '">Aprobar</button>',
              );
            }
            actions.push(
              '<button type="button" data-act="1" data-mkt-email-edit="' +
                esc(em.id) +
                '" class="' +
                BTN_BLUE +
                '">Editar</button>',
            );
            actions.push(
              '<button type="button" data-act="1" data-mkt-email-save="' +
                esc(em.id) +
                '" class="' +
                BTN_SECONDARY +
                '" disabled>Guardar</button>',
            );
            actions.push(
              '<button type="button" data-act="1" data-mkt-del-email="' +
                esc(em.id) +
                '" class="' +
                BTN_ICON_DANGER +
                '" title="Eliminar" aria-label="Eliminar">' +
                icon("delete", 18) +
                "</button>",
            );
            return (
              '<div data-mkt-email-detail="' +
              esc(em.id) +
              '" class="mkt-email-detail space-y-4' +
              (active ? "" : " hidden") +
              '">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="text-[16px] font-bold text-slate-900">' +
              esc(brandSafe(em.subject || "Sin asunto")) +
              "</h3>" +
              emailStatusPill(em.status) +
              "</div>" +
              '<div class="flex items-center gap-1.5 text-[12px] text-slate-500">' +
              icon("campaign", 15) +
              " Campaña · " +
              esc(brandSafe(truncate(campLabel, 100))) +
              "</div>" +
              '<form data-mkt-email-form="' +
              esc(em.id) +
              '" class="space-y-3" novalidate>' +
              '<div class="grid sm:grid-cols-2 gap-3">' +
              '<div><label class="' +
              LABEL +
              '">Para</label><select name="segment" class="' +
              SELECT +
              '" disabled>' +
              '<option value="">Seleccionar destinatario</option>' +
              (em.segment
                ? '<option value="' +
                  esc(em.segment) +
                  '" selected>' +
                  esc(brandSafe(em.segment)) +
                  "</option>"
                : "") +
              '<option value="Lista general">Lista general</option>' +
              '<option value="Prospectos AMBA">Prospectos AMBA</option>' +
              "</select></div>" +
              '<div><label class="' +
              LABEL +
              '">Asunto</label><input name="subject" class="' +
              INPUT +
              '" value="' +
              esc(brandSafe(em.subject || "")) +
              '" disabled/></div></div>' +
              '<div><label class="' +
              LABEL +
              '">Contenido</label><textarea name="body" class="' +
              TEXTAREA +
              ' min-h-[220px]" disabled>' +
              esc(brandSafe(em.body || "")) +
              "</textarea></div>" +
              formErrorSlot() +
              "</form>" +
              '<div class="flex flex-wrap items-center justify-between gap-3 pt-1">' +
              '<div class="flex flex-wrap gap-2">' +
              actions.join("") +
              "</div>" +
              '<div class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600">' +
              icon("lock", 14) +
              " Envío pendiente de conectar dominio</div></div></div>"
            );
          })
          .join("")
      : emptyState("Generá una respuesta o un correo de campaña para revisar borradores.");

    var hero =
      '<div class="rounded-2xl bg-[#0f172a] text-white px-5 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.08)]">' +
      '<div class="flex flex-col md:flex-row md:items-center justify-between gap-4">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      '<span class="w-12 h-12 rounded-xl bg-[#2563eb] text-white flex items-center justify-center shrink-0">' +
      icon("mail", 24) +
      "</span>" +
      '<div class="min-w-0">' +
      '<h1 class="text-[22px] md:text-[26px] font-bold tracking-tight">Email</h1>' +
      '<p class="mt-1 text-[13px] text-slate-300 leading-snug">Prepará respuestas y campañas con el contexto de tu operación.</p>' +
      "</div></div>" +
      '<span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/10 px-3 py-1.5 text-[12px] font-semibold text-slate-100 shrink-0">' +
      icon("lock", 14) +
      " Revisión humana</span></div></div>";

    var infoStrip =
      '<div class="rounded-xl border border-sky-100 bg-sky-50 px-3.5 py-2.5 text-[12px] font-semibold text-sky-800 flex items-start gap-2">' +
      icon("info", 16) +
      "<span>Los correos quedan preparados para revisar. El envío se habilita al conectar el dominio.</span></div>";

    var campSearch =
      '<div class="relative w-full sm:w-[220px] shrink-0">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">' +
      icon("search", 16) +
      "</span>" +
      '<input id="mkt-email-camp-search" type="search" class="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-[12px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="Buscar campaña..."/></div>';

    return (
      '<div class="space-y-5">' +
      opsBanner(true, null, data.workspaceName, { sendingEnabled: data.sendingEnabled }) +
      hero +
      flashHtml +
      infoStrip +
      '<div class="grid sm:grid-cols-3 gap-3">' +
      softKpiCard("Borradores", draftCount, "Para revisión", "edit", "amber") +
      softKpiCard("Aprobados", approvedCount, "Listos para tu revisión", "check_circle", "green") +
      softKpiCard("Consultas", questions.length, "Preguntas de clientes", "chat", "blue") +
      "</div>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("sky", "edit", "Responder a un cliente") +
      '<div class="p-4 space-y-4">' +
      '<p class="text-[13px] text-slate-600">Prepará un borrador de respuesta contextual y alineado a tu operación. La IA lo redacta y luego lo revisás.</p>' +
      '<form id="mkt-reply" class="space-y-3.5" novalidate>' +
      '<div class="grid sm:grid-cols-2 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Asunto *</label><input name="subject" class="' +
      INPUT +
      '" required minlength="3" placeholder="Ej. Estado de entrega..."/></div>' +
      '<div><label class="' +
      LABEL +
      '">Canal *</label><select name="channel" class="' +
      SELECT +
      '" required><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="telefono">Teléfono</option><option value="web">Formulario web</option></select></div>' +
      "</div>" +
      '<div><label class="' +
      LABEL +
      '">¿Qué necesitás responder? *</label><textarea name="requestText" class="' +
      TEXTAREA +
      '" required minlength="5" placeholder="Contanos el contexto de la consulta..."></textarea></div>' +
      formErrorSlot() +
      '<button type="submit" data-act="1" class="' +
      BTN_BLUE +
      ' h-10 px-5">' +
      icon("edit", 16) +
      " Generar borrador</button></form></div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "navy",
        "forum",
        "Preguntas de clientes",
        "Consultas frecuentes de tu operación. Prepará borradores con IA y luego revisalos.",
      ) +
      '<div class="p-4">' +
      questionHtml +
      "</div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("navy", "campaign", "También desde campañas", null, campSearch) +
      '<div class="p-4 space-y-3">' +
      '<p class="text-[13px] text-slate-600">Generá borradores de email para campañas de tu operación logística.</p>' +
      '<div class="overflow-x-auto">' +
      '<table class="w-full text-left min-w-[640px]">' +
      '<thead><tr class="text-[11px] uppercase tracking-wide text-slate-400 border-b border-slate-100">' +
      '<th class="py-2 pr-3 font-semibold">Campaña</th><th class="py-2 pr-3 font-semibold">Canal</th><th class="py-2 pr-3 font-semibold">Estado</th><th class="py-2 font-semibold text-right">Acción</th></tr></thead><tbody>' +
      campRows +
      "</tbody></table></div></div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "navy",
        "mail",
        "Borradores",
        "Borradores generados por IA para revisar, ajustar y aprobar.",
      ) +
      '<div class="p-4">' +
      (emails.length
        ? '<div class="grid lg:grid-cols-[0.9fr_1.4fr] gap-4">' +
          '<div class="space-y-1.5 max-h-[560px] overflow-auto pr-1">' +
          listHtml +
          "</div>" +
          '<div class="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">' +
          detailHtml +
          "</div></div>"
        : detailHtml) +
      "</div></section></div>"
    );
  }

  function wireEmail(root) {
    function selectEmail(id) {
      root.querySelectorAll(".mkt-email-item").forEach(function (btn) {
        var active = btn.getAttribute("data-mkt-email-select") === id;
        btn.classList.toggle("border-sky-200", active);
        btn.classList.toggle("bg-sky-50", active);
        btn.classList.toggle("border-transparent", !active);
      });
      root.querySelectorAll(".mkt-email-detail").forEach(function (panel) {
        panel.classList.toggle("hidden", panel.getAttribute("data-mkt-email-detail") !== id);
      });
    }

    root.querySelectorAll("[data-mkt-email-select]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectEmail(btn.getAttribute("data-mkt-email-select"));
      });
    });

    var campSearch = root.querySelector("#mkt-email-camp-search");
    if (campSearch) {
      campSearch.addEventListener("input", function () {
        var q = String(campSearch.value || "")
          .trim()
          .toLowerCase();
        root.querySelectorAll(".mkt-email-camp-row").forEach(function (row) {
          var blob = String(row.getAttribute("data-mkt-camp-search") || "");
          row.style.display = !q || blob.indexOf(q) >= 0 ? "" : "none";
        });
      });
    }

    root.querySelectorAll("[data-mkt-email-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-mkt-email-edit");
        var form = root.querySelector('[data-mkt-email-form="' + id + '"]');
        if (!form) return;
        form.querySelectorAll("input, textarea, select").forEach(function (el) {
          el.disabled = false;
        });
        var saveBtn = root.querySelector('[data-mkt-email-save="' + id + '"]');
        if (saveBtn) saveBtn.disabled = false;
        var subject = form.querySelector('[name="subject"]');
        if (subject) {
          try {
            subject.focus();
          } catch (e) {}
        }
      });
    });

    root.querySelectorAll("[data-mkt-email-save]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-mkt-email-save");
        var form = root.querySelector('[data-mkt-email-form="' + id + '"]');
        if (!form) return;
        var fd = new FormData(form);
        var subject = String(fd.get("subject") || "").trim();
        var body = String(fd.get("body") || "").trim();
        var segment = String(fd.get("segment") || "").trim();
        if (subject.length < 3 || body.length < 5) {
          formError(form, "Completá asunto y contenido.", subject.length < 3 ? "subject" : "body");
          return;
        }
        clearFormError(form);
        var restore = setBusy(btn, "Guardando…");
        var patch = { subject: subject, body: body };
        if (segment) patch.segment = segment;
        mut(
          "/api/marketing/emails/" + encodeURIComponent(id),
          { method: "PATCH", body: patch },
          "Borrador guardado",
          function () {
            refreshEmail({ tone: "ok", text: "Borrador guardado.", emailId: id });
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });

    var reply = root.querySelector("#mkt-reply");
    if (reply) {
      reply.addEventListener("submit", function (e) {
        e.preventDefault();
        var fd = new FormData(reply);
        var requestText = String(fd.get("requestText") || "").trim();
        var subject = String(fd.get("subject") || "").trim();
        if (subject.length < 3) {
          formError(reply, "Completá el asunto.", "subject");
          return;
        }
        if (requestText.length < 5) {
          formError(reply, "Contá qué necesitás responder.", "requestText");
          return;
        }
        clearFormError(reply);
        var btn = reply.querySelector('button[type="submit"]');
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/emails",
          {
            method: "POST",
            body: {
              kind: "reply",
              requestText: "Asunto sugerido: " + subject + "\n\n" + requestText,
              channel: String(fd.get("channel") || "email"),
            },
          },
          "Respuesta generada",
          function (data) {
            var email = data && data.email;
            if (email && email.id && subject) {
              return api("/api/marketing/emails/" + encodeURIComponent(email.id), {
                method: "PATCH",
                body: { subject: subject },
              })
                .then(function () {
                  refreshEmail({
                    tone: "ok",
                    text: "Respuesta generada: " + subject,
                    emailId: email.id,
                  });
                })
                .catch(function () {
                  afterEmail("Respuesta generada")(data);
                });
            }
            afterEmail("Respuesta generada")(data);
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    }
    root.querySelectorAll("[data-mkt-reply-question]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/emails",
          {
            method: "POST",
            body: {
              kind: "reply",
              questionId: btn.getAttribute("data-mkt-reply-question") || undefined,
              requestText: btn.getAttribute("data-request") || "",
              channel: "rankear",
            },
          },
          "Respuesta generada",
          afterEmail("Respuesta generada"),
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-gen-email]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/campaigns/" +
            encodeURIComponent(btn.getAttribute("data-mkt-gen-email")) +
            "/generate-email",
          { method: "POST" },
          "Correo generado",
          afterEmail("Correo generado"),
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-email-status]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mut(
          "/api/marketing/emails/" + encodeURIComponent(btn.getAttribute("data-mkt-email-status")),
          { method: "PATCH", body: { status: btn.getAttribute("data-status") } },
          "Email actualizado",
          function () {
            refreshEmail({
              tone: "ok",
              text: "Email actualizado.",
              emailId: btn.getAttribute("data-mkt-email-status"),
            });
          },
        );
      });
    });
    root.querySelectorAll("[data-mkt-del-email]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!confirm("¿Eliminar este email?")) return;
        mut(
          "/api/marketing/emails/" + encodeURIComponent(btn.getAttribute("data-mkt-del-email")),
          { method: "DELETE" },
          "Email eliminado",
          function () {
            refreshEmail({ tone: "ok", text: "Email eliminado." });
          },
        );
      });
    });
  }

  /* ─── Ofertas ─── */
  var offerFlash = null;

  function ymdFromDate(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function refreshOfertas(flash) {
    if (flash) offerFlash = flash;
    return Promise.all([api("/api/marketing/overview"), api("/api/marketing/catalog")])
      .then(function (pair) {
        mount(renderOfertas(pair[0], pair[1]), wireOfertas);
        var targetId = offerFlash && offerFlash.offerId;
        if (targetId) {
          var card = document.querySelector('[data-mkt-offer-card="' + targetId + '"]');
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      })
      .catch(function (err) {
        toast((err && err.message) || "No se pudo actualizar Promociones.", "err");
        throw err;
      });
  }

  function afterOfertas(okText) {
    return function (data) {
      var offer = data && data.offer;
      refreshOfertas({
        tone: "ok",
        text: offer && offer.title ? okText + ": " + offer.title : okText,
        offerId: offer && offer.id,
      });
    };
  }

  function offerStatusKey(o) {
    return String((o && (o.derivedStatus || o.status)) || "").toLowerCase();
  }

  function offerStatusPill(status) {
    var s = String(status || "").toLowerCase();
    var label =
      s === "draft"
        ? "Borrador"
        : s === "expired"
          ? "Vencida"
          : s === "active"
            ? "Activa"
            : s === "approved"
              ? "Aprobada"
              : STATUS_ES[s] || status || "—";
    var cls = "bg-slate-100 text-slate-700";
    if (s === "draft") cls = "bg-amber-100 text-amber-800";
    else if (s === "active") cls = "bg-emerald-100 text-emerald-800";
    else if (s === "approved") cls = "bg-emerald-50 text-emerald-700 border border-emerald-200";
    else if (s === "expired") cls = "bg-rose-100 text-rose-700";
    else if (s === "proposed") cls = "bg-amber-100 text-amber-800";
    return (
      '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ' +
      cls +
      '">' +
      esc(label) +
      "</span>"
    );
  }

  function offerBorderTone(status) {
    var s = String(status || "").toLowerCase();
    if (s === "expired") return "border-l-rose-500";
    if (s === "active") return "border-l-emerald-500";
    if (s === "approved") return "border-l-emerald-400";
    return "border-l-amber-400";
  }

  function offerChannelIcons(channels) {
    var list = Array.isArray(channels) ? channels : [];
    if (!list.length) list = ["email"];
    return list
      .map(function (ch) {
        var s = String(ch || "").toLowerCase();
        var label = s === "email" || s === "mail" ? "Email" : s === "web" ? "Web" : s === "whatsapp" ? "WhatsApp" : ch;
        var ico = label === "Email" ? "mail" : label === "Web" ? "language" : label === "WhatsApp" ? "chat" : "campaign";
        return (
          '<span class="inline-flex items-center gap-1 rounded-full bg-slate-50 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">' +
          icon(ico, 13) +
          " " +
          esc(label) +
          "</span>"
        );
      })
      .join("");
  }

  function renderOfertas(data, catalog) {
    var offers = data.offers || [];
    var campaigns = data.campaigns || [];
    var goals = (catalog && catalog.goals) || [];
    var today = new Date();
    var later = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
    var BTN_BLUE =
      BTN + " bg-[#2563eb] hover:bg-[#1d4ed8] text-white disabled:opacity-60 disabled:cursor-wait";
    var BTN_OUTLINE_BLUE =
      BTN + " border border-sky-300 bg-white hover:bg-sky-50 text-sky-700";
    var BTN_ICON_DANGER =
      "inline-flex items-center justify-center w-9 h-9 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 transition-colors";

    var drafts = offers.filter(function (o) {
      return o.status === "draft";
    }).length;
    var live = offers.filter(function (o) {
      return offerStatusKey(o) === "active";
    }).length;
    var expired = offers.filter(function (o) {
      return offerStatusKey(o) === "expired";
    }).length;
    var selectedId =
      (offerFlash && offerFlash.offerId) || (offers[0] && offers[0].id) || "";

    var flashHtml = "";
    if (offerFlash && offerFlash.text) {
      flashHtml =
        '<div class="rounded-2xl border px-4 py-3 text-[13px] font-semibold ' +
        (offerFlash.tone === "err"
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800") +
        '">' +
        esc(brandSafe(offerFlash.text)) +
        "</div>";
    }

    var campOpts = campaigns
      .map(function (c) {
        return (
          '<option value="' +
          esc(c.id) +
          '">' +
          esc(brandSafe(truncate(c.title, 80))) +
          "</option>"
        );
      })
      .join("");
    var goalOpts = goals
      .map(function (g) {
        return '<option value="' + esc(g.key) + '">' + esc(g.label) + "</option>";
      })
      .join("");

    var campColors = ["bg-sky-50 text-sky-700", "bg-amber-50 text-amber-700", "bg-emerald-50 text-emerald-700", "bg-violet-50 text-violet-700"];
    var campHtml = campaigns.length
      ? '<div class="space-y-2.5">' +
        campaigns
          .map(function (c, idx) {
            return (
              '<article class="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col lg:flex-row lg:items-center gap-3">' +
              '<span class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ' +
              campColors[idx % campColors.length] +
              '">' +
              icon("campaign", 18) +
              "</span>" +
              '<div class="min-w-0 flex-1">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="text-[14px] font-bold text-slate-900">' +
              esc(brandSafe(truncate(c.title, 90))) +
              '</h3><span class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800">Demo</span>' +
              offerStatusPill(c.status) +
              "</div>" +
              '<div class="mt-2 flex flex-wrap gap-1.5">' +
              offerChannelIcons(["email", "web", "whatsapp"]) +
              "</div></div>" +
              '<button type="button" data-act="1" data-mkt-offer-campaign="' +
              esc(c.id) +
              '" data-concept="' +
              esc("Promoción para " + brandSafe(c.title || "la campaña")) +
              '" class="' +
              BTN_OUTLINE_BLUE +
              ' shrink-0">' +
              icon("sell", 16) +
              " Generar promoción</button></article>"
            );
          })
          .join("") +
        "</div>"
      : emptyState("No hay campañas para armar una promoción.");

    var offerCards = offers.length
      ? '<div class="grid lg:grid-cols-2 gap-3">' +
        offers
          .map(function (o) {
            var st = offerStatusKey(o);
            var filterKey =
              st === "expired" ? "expired" : st === "active" ? "active" : o.status === "draft" ? "draft" : "other";
            var searchBlob = brandSafe(
              [o.title, o.description, o.terms, (o.channels || []).join(" ")].join(" "),
            ).toLowerCase();
            var primary =
              o.status === "draft" || o.status === "approved"
                ? '<button type="button" data-act="1" data-mkt-offer-activate="' +
                  esc(o.id) +
                  '" class="' +
                  BTN_BLUE +
                  '">Revisar y activar</button>'
                : st === "expired"
                  ? '<button type="button" data-act="1" data-mkt-select-offer="' +
                    esc(o.id) +
                    '" class="' +
                    BTN_OUTLINE_BLUE +
                    '">Revisar vigencia</button>'
                  : '<button type="button" data-act="1" data-mkt-select-offer="' +
                    esc(o.id) +
                    '" class="' +
                    BTN_OUTLINE_BLUE +
                    '">Ver detalle</button>';
            return (
              '<article data-mkt-offer-card="' +
              esc(o.id) +
              '" data-mkt-filter-status="' +
              esc(filterKey) +
              '" data-mkt-offer-search="' +
              esc(searchBlob) +
              '" class="mkt-offer-card rounded-2xl border border-slate-200 bg-white border-l-4 ' +
              offerBorderTone(st) +
              ' p-4">' +
              '<div class="flex items-start gap-3">' +
              '<span class="w-9 h-9 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center shrink-0">' +
              icon("sell", 18) +
              "</span>" +
              '<div class="min-w-0 flex-1 space-y-2">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="text-[14px] font-bold text-slate-900">' +
              esc(brandSafe(truncate(o.title, 90))) +
              "</h3>" +
              offerStatusPill(st) +
              "</div>" +
              '<div class="flex flex-wrap gap-1.5">' +
              offerChannelIcons(o.channels) +
              "</div>" +
              '<div class="text-[12px] text-slate-500"><span class="font-semibold text-slate-600">Vigencia</span> · ' +
              esc(fmtDate(o.startsAt)) +
              " → " +
              esc(fmtDate(o.endsAt)) +
              ' <span class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800">Demo</span></div>' +
              '<div class="text-[12px] text-slate-500"><span class="font-semibold text-slate-600">Condiciones</span> · ' +
              esc(brandSafe(truncate(o.terms || o.description || "Sin condiciones", 110))) +
              "</div></div>" +
              '<div class="flex flex-wrap items-center justify-end gap-2 shrink-0 self-center">' +
              primary +
              '<button type="button" data-act="1" data-mkt-del-offer="' +
              esc(o.id) +
              '" class="' +
              BTN_ICON_DANGER +
              '" title="Eliminar" aria-label="Eliminar">' +
              icon("delete", 18) +
              "</button></div></div></article>"
            );
          })
          .join("") +
        "</div>"
      : emptyState("Todavía no hay promociones. Pedile una al agente.");

    var detailHtml = offers.length
      ? offers
          .map(function (o) {
            var st = offerStatusKey(o);
            var active = String(o.id) === String(selectedId);
            var actions = [];
            if (o.status === "draft" || o.status === "approved") {
              actions.push(
                '<button type="button" data-act="1" data-mkt-offer-activate="' +
                  esc(o.id) +
                  '" class="' +
                  BTN_BLUE +
                  '">' +
                  icon("check", 16) +
                  " Revisar y activar</button>",
              );
            }
            actions.push(
              '<button type="button" data-act="1" data-mkt-offer-save="' +
                esc(o.id) +
                '" class="' +
                BTN_OUTLINE_BLUE +
                '">Guardar</button>',
            );
            actions.push(
              '<button type="button" data-act="1" data-mkt-del-offer="' +
                esc(o.id) +
                '" class="' +
                BTN_DANGER +
                '">Eliminar</button>',
            );
            return (
              '<div data-mkt-offer-detail="' +
              esc(o.id) +
              '" class="mkt-offer-detail space-y-4' +
              (active ? "" : " hidden") +
              '">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="text-[16px] font-bold text-slate-900">' +
              esc(brandSafe(o.title || "Sin título")) +
              "</h3>" +
              offerStatusPill(st) +
              "</div>" +
              '<form data-mkt-offer-form="' +
              esc(o.id) +
              '" class="grid lg:grid-cols-2 gap-3" novalidate>' +
              '<div class="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">' +
              '<div class="flex items-center gap-1.5 text-[12px] font-semibold text-slate-600">' +
              icon("mail", 15) +
              " Mensaje para Email</div>" +
              '<textarea name="description" class="' +
              TEXTAREA +
              ' min-h-[120px] bg-white">' +
              esc(brandSafe(o.description || "")) +
              "</textarea></div>" +
              '<div class="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">' +
              '<div class="flex items-center gap-1.5 text-[12px] font-semibold text-slate-600">' +
              icon("description", 15) +
              " Condiciones y restricciones</div>" +
              '<textarea name="terms" class="' +
              TEXTAREA +
              ' min-h-[120px] bg-white">' +
              esc(brandSafe(o.terms || "")) +
              "</textarea></div>" +
              '<div class="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">' +
              '<div class="flex items-center gap-1.5 text-[12px] font-semibold text-slate-600">' +
              icon("language", 15) +
              " Texto para Web</div>" +
              '<textarea name="discountText" class="' +
              TEXTAREA +
              ' min-h-[120px] bg-white">' +
              esc(brandSafe(o.discountText || o.priceText || o.description || "")) +
              "</textarea></div>" +
              '<div class="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">' +
              '<div class="flex items-center gap-1.5 text-[12px] font-semibold text-slate-600">' +
              icon("calendar_month", 15) +
              " Vigencia</div>" +
              '<div class="text-[13px] text-slate-700 font-semibold">' +
              esc(fmtDate(o.startsAt)) +
              " → " +
              esc(fmtDate(o.endsAt)) +
              ' <span class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800">Demo</span></div>' +
              '<input type="hidden" name="title" value="' +
              esc(brandSafe(o.title || "")) +
              '"/>' +
              formErrorSlot() +
              "</div></form>" +
              '<div class="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 flex flex-wrap gap-2">' +
              actions.join("") +
              "</div></div>"
            );
          })
          .join("")
      : emptyState("Generá una promoción para ver el detalle acá.");

    var agentBadge =
      '<span class="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-sky-700 shrink-0">' +
      icon("auto_awesome", 14) +
      " Agente de promociones</span>";

    var searchBar =
      '<div class="relative w-full sm:w-[240px] shrink-0">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">' +
      icon("search", 16) +
      "</span>" +
      '<input id="mkt-offer-search" type="search" class="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-[12px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="Buscar promoción..."/></div>';

    var hero =
      '<div class="rounded-2xl border border-slate-200/90 bg-white px-5 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="flex flex-col md:flex-row md:items-center justify-between gap-4">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      '<span class="w-12 h-12 rounded-xl bg-[#2563eb] text-white flex items-center justify-center shrink-0 text-[22px] font-bold">%</span>' +
      '<div class="min-w-0">' +
      '<h1 class="text-[22px] md:text-[26px] font-bold tracking-tight text-slate-900">Promociones</h1>' +
      '<p class="mt-1 text-[13px] text-slate-500 leading-snug">Prepará ofertas claras para cada canal, con condiciones y vigencia.</p>' +
      "</div></div>" +
      '<span class="inline-flex items-center gap-1.5 rounded-full bg-[#0f172a] px-3 py-1.5 text-[12px] font-semibold text-white shrink-0">' +
      icon("person", 14) +
      " Revisión humana</span></div></div>";

    return (
      '<div class="space-y-5">' +
      opsBanner(true, null, data.workspaceName, {
        hint: "Revisá condiciones y vigencia antes de activar.",
      }) +
      hero +
      flashHtml +
      '<div class="grid sm:grid-cols-3 gap-3">' +
      kpiCard("Borradores", drafts, "", "description", "amber") +
      kpiCard("Activas", live, "", "play_arrow", "green") +
      kpiCard("Vencidas", expired, "", "schedule", "red") +
      "</div>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "sky",
        "chat",
        "Pedirle una promoción al agente",
        "Describí la promoción que necesitás. El agente preparará una propuesta con mensaje, condiciones y canales.",
        agentBadge,
      ) +
      '<div class="p-4">' +
      '<form id="mkt-offer" class="space-y-3.5" novalidate>' +
      '<div><label class="' +
      LABEL +
      '">¿Qué querés promocionar? *</label><textarea name="concept" class="' +
      TEXTAREA +
      '" required minlength="8" placeholder="Ej. Onboarding sin costo de setup para cuentas nuevas de última milla"></textarea></div>' +
      '<div><label class="' +
      LABEL +
      '">Contexto</label><textarea name="criteria" class="' +
      TEXTAREA +
      '" placeholder="Ej. Solo AMBA, cupo limitado, sin inventar descuentos que no existan"></textarea></div>' +
      '<div class="grid sm:grid-cols-2 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Nombre *</label><input name="title" class="' +
      INPUT +
      '" required minlength="3" placeholder="Ej. Onboarding última milla"/></div>' +
      '<div><label class="' +
      LABEL +
      '">Objetivo *</label><select name="goal" class="' +
      SELECT +
      '" required><option value="">Elegí un objetivo</option>' +
      goalOpts +
      "</select></div></div>" +
      '<div class="grid sm:grid-cols-2 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Campaña</label><select name="campaignId" class="' +
      SELECT +
      '"><option value="">Sin campaña</option>' +
      campOpts +
      '</select></div>' +
      '<div><label class="' +
      LABEL +
      '">Condiciones y restricciones</label><input name="terms" class="' +
      INPUT +
      '" placeholder="Ej. Válido para cuentas nuevas en AMBA"/></div></div>' +
      '<div><label class="' +
      LABEL +
      '">Canales *</label><div class="flex flex-wrap gap-3 text-[13px] text-slate-700">' +
      '<label class="inline-flex items-center gap-2"><input type="checkbox" name="channel" value="email" checked/> Email</label>' +
      '<label class="inline-flex items-center gap-2"><input type="checkbox" name="channel" value="web" checked/> Web</label>' +
      '<label class="inline-flex items-center gap-2"><input type="checkbox" name="channel" value="whatsapp"/> WhatsApp</label>' +
      "</div></div>" +
      '<div class="grid sm:grid-cols-2 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Desde *</label><input type="date" name="startsAt" class="' +
      INPUT +
      '" required value="' +
      ymdFromDate(today) +
      '"/></div>' +
      '<div><label class="' +
      LABEL +
      '">Hasta *</label><input type="date" name="endsAt" class="' +
      INPUT +
      '" required value="' +
      ymdFromDate(later) +
      '"/></div></div>' +
      formErrorSlot() +
      '<button type="submit" data-act="1" class="' +
      BTN_BLUE +
      ' h-10 px-5">' +
      icon("auto_awesome", 16) +
      " Generar promoción</button></form></div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "navy",
        "layers",
        "Desde una campaña",
        "Generá una promoción a partir de una campaña ya creada en el plan.",
      ) +
      '<div class="p-4">' +
      campHtml +
      "</div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "navy",
        "sell",
        "Promociones del agente",
        "Gestioná las promociones generadas por el agente y su estado.",
        searchBar,
      ) +
      '<div class="p-4 space-y-4">' +
      '<div class="flex flex-wrap gap-2" id="mkt-offer-filters">' +
      '<button type="button" data-act="1" data-filter="all" class="mkt-filter-pill is-active inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Todas (' +
      offers.length +
      ")</button>" +
      '<button type="button" data-act="1" data-filter="draft" class="mkt-filter-pill inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Borradores (' +
      drafts +
      ")</button>" +
      '<button type="button" data-act="1" data-filter="active" class="mkt-filter-pill inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Activas (' +
      live +
      ")</button>" +
      '<button type="button" data-act="1" data-filter="expired" class="mkt-filter-pill inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Vencidas (' +
      expired +
      ")</button></div>" +
      offerCards +
      "</div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("navy", "article", "Detalle de la promoción", "Revisá mensaje, condiciones y vigencia antes de activar.") +
      '<div class="p-4" id="mkt-offer-detail-root">' +
      detailHtml +
      "</div></section></div>"
    );
  }

  function wireOfertas(root) {
    var offerFilter = "all";
    var offerQuery = "";

    function applyOfferFilters() {
      root.querySelectorAll(".mkt-offer-card").forEach(function (card) {
        var status = String(card.getAttribute("data-mkt-filter-status") || "");
        var blob = String(card.getAttribute("data-mkt-offer-search") || "");
        var statusOk = offerFilter === "all" || status === offerFilter;
        var queryOk = !offerQuery || blob.indexOf(offerQuery) >= 0;
        card.classList.toggle("is-filtered", !(statusOk && queryOk));
      });
    }

    function selectOffer(id) {
      root.querySelectorAll(".mkt-offer-detail").forEach(function (panel) {
        panel.classList.toggle("hidden", panel.getAttribute("data-mkt-offer-detail") !== id);
      });
      var detail = root.querySelector("#mkt-offer-detail-root");
      if (detail) detail.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    var search = root.querySelector("#mkt-offer-search");
    if (search) {
      search.addEventListener("input", function () {
        offerQuery = String(search.value || "")
          .trim()
          .toLowerCase();
        applyOfferFilters();
      });
    }
    var filters = root.querySelector("#mkt-offer-filters");
    if (filters) {
      filters.querySelectorAll("[data-filter]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          offerFilter = String(btn.getAttribute("data-filter") || "all");
          filters.querySelectorAll("[data-filter]").forEach(function (el) {
            el.classList.toggle("is-active", el === btn);
          });
          applyOfferFilters();
        });
      });
    }
    root.querySelectorAll("[data-mkt-select-offer]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectOffer(btn.getAttribute("data-mkt-select-offer"));
      });
    });

    var form = root.querySelector("#mkt-offer");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var fd = new FormData(form);
        var concept = String(fd.get("concept") || "").trim();
        var title = String(fd.get("title") || "").trim();
        var goal = String(fd.get("goal") || "").trim();
        if (concept.length < 8) {
          formError(form, "Contá qué querés promocionar.", "concept");
          return;
        }
        if (title.length < 3) {
          formError(form, "Completá el nombre de la promoción.", "title");
          return;
        }
        if (!goal) {
          formError(form, "Elegí un objetivo.", "goal");
          return;
        }
        if (!fd.get("startsAt") || !fd.get("endsAt")) {
          formError(form, "Completá la vigencia.", !fd.get("startsAt") ? "startsAt" : "endsAt");
          return;
        }
        clearFormError(form);
        var channels = fd.getAll("channel").map(function (x) {
          return String(x);
        });
        if (!channels.length) {
          formError(form, "Elegí al menos un canal.");
          return;
        }
        var criteria = String(fd.get("criteria") || "").trim();
        var goalLabel = "";
        var goalOpt = form.querySelector('[name="goal"] option[value="' + goal + '"]');
        if (goalOpt) goalLabel = goalOpt.textContent;
        criteria =
          (criteria ? criteria + "\n" : "") +
          "Objetivo: " +
          (goalLabel || goal) +
          "\nTítulo sugerido: " +
          title;
        var btn = form.querySelector('button[type="submit"]');
        var restore = setBusy(btn, "Generando…");
        var body = {
          concept: concept,
          criteria: criteria || undefined,
          campaignId: String(fd.get("campaignId") || "").trim() || undefined,
          terms: String(fd.get("terms") || "").trim() || undefined,
          channels: channels,
        };
        var starts = dateInputToIso(fd.get("startsAt"));
        var ends = dateInputToIso(fd.get("endsAt"));
        if (starts) body.startsAt = starts;
        if (ends) body.endsAt = ends;
        mut(
          "/api/marketing/offers",
          { method: "POST", body: body },
          "Promoción generada",
          function (data) {
            var offer = data && data.offer;
            if (offer && offer.id && title) {
              return api("/api/marketing/offers/" + encodeURIComponent(offer.id), {
                method: "PATCH",
                body: { title: title },
              })
                .then(function () {
                  refreshOfertas({
                    tone: "ok",
                    text: "Promoción generada: " + title,
                    offerId: offer.id,
                  });
                })
                .catch(function () {
                  afterOfertas("Promoción generada")(data);
                });
            }
            afterOfertas("Promoción generada")(data);
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    }
    root.querySelectorAll("[data-mkt-offer-campaign]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/offers",
          {
            method: "POST",
            body: {
              concept: btn.getAttribute("data-concept") || "",
              campaignId: btn.getAttribute("data-mkt-offer-campaign") || undefined,
              criteria: "Alinear la promoción con la campaña, sin inventar precios.",
              channels: ["email", "web"],
            },
          },
          "Promoción generada",
          afterOfertas("Promoción generada"),
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-offer-activate]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-mkt-offer-activate");
        selectOffer(id);
        mut(
          "/api/marketing/offers/" + encodeURIComponent(id),
          { method: "PATCH", body: { status: "active" } },
          "Oferta actualizada",
          function () {
            refreshOfertas({
              tone: "ok",
              text: "Promoción activada.",
              offerId: id,
            });
          },
        );
      });
    });
    root.querySelectorAll("[data-mkt-offer-save]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-mkt-offer-save");
        var offerForm = root.querySelector('[data-mkt-offer-form="' + id + '"]');
        if (!offerForm) return;
        var fd = new FormData(offerForm);
        var description = String(fd.get("description") || "").trim();
        var terms = String(fd.get("terms") || "").trim();
        var discountText = String(fd.get("discountText") || "").trim();
        var title = String(fd.get("title") || "").trim();
        if (description.length < 5) {
          formError(offerForm, "Completá el mensaje para email.", "description");
          return;
        }
        clearFormError(offerForm);
        var restore = setBusy(btn, "Guardando…");
        var patch = {
          description: description,
          terms: terms || null,
          discountText: discountText || null,
        };
        if (title) patch.title = title;
        mut(
          "/api/marketing/offers/" + encodeURIComponent(id),
          { method: "PATCH", body: patch },
          "Promoción guardada",
          function () {
            refreshOfertas({
              tone: "ok",
              text: "Promoción guardada.",
              offerId: id,
            });
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-del-offer]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!confirm("¿Eliminar esta oferta?")) return;
        mut(
          "/api/marketing/offers/" + encodeURIComponent(btn.getAttribute("data-mkt-del-offer")),
          { method: "DELETE" },
          "Oferta eliminada",
          function () {
            refreshOfertas({ tone: "ok", text: "Oferta eliminada." });
          },
        );
      });
    });
    applyOfferFilters();
  }

  /* ─── Visibilidad ─── */
  var rankearFlash = null;

  function refreshVisibilidad(flash) {
    if (flash) rankearFlash = flash;
    return api("/api/marketing/visibilidad")
      .then(function (data) {
        mount(renderVisibilidad(data), wireVisibilidad);
        var targetId = rankearFlash && rankearFlash.runId;
        if (targetId) {
          var card = document.querySelector('[data-mkt-rankear-run="' + targetId + '"]');
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      })
      .catch(function (err) {
        toast((err && err.message) || "No se pudo actualizar Rankear.", "err");
        throw err;
      });
  }

  function campaignForOpportunity(campaigns, oppId) {
    return (campaigns || []).find(function (c) {
      return c.sourceType === "opportunity" && c.sourceRefId === oppId;
    });
  }

  function oppUiState(o, campaigns) {
    var existing = campaignForOpportunity(campaigns, o && o.id);
    if (existing) {
      return {
        key: "campaign",
        label: "En campaña",
        pill: "bg-emerald-100 text-emerald-800",
        campaign: existing,
      };
    }
    var st = String((o && o.status) || "").toLowerCase();
    if (st === "in_progress" || st === "queued" || st === "running") {
      return {
        key: "analysis",
        label: "En análisis",
        pill: "bg-sky-100 text-sky-800",
        campaign: null,
      };
    }
    return {
      key: "review",
      label: "Por revisar",
      pill: "bg-amber-100 text-amber-800",
      campaign: null,
    };
  }

  function oppOriginLabel(o) {
    var blob = String(
      ((o && o.scoreReason) || "") + " " + ((o && o.cluster) || "") + " " + ((o && o.keyword) || ""),
    ).toLowerCase();
    if (/\bia\b|inteligencia|cleexs|prompt|software|desk/.test(blob)) return "IA";
    return "Buscadores";
  }

  function oppIconName(o, idx) {
    var blob = String(((o && o.keyword) || "") + " " + ((o && o.cluster) || "")).toLowerCase();
    if (/software|desk|torre|control/.test(blob)) return "desktop_windows";
    if (/track|visib|eta/.test(blob)) return "monitoring";
    if (/fr[ií]o|refriger/.test(blob)) return "ac_unit";
    if (/e-?commerce|operador/.test(blob)) return "storefront";
    var icons = ["local_shipping", "search", "insights", "inventory_2", "local_shipping"];
    return icons[idx % icons.length];
  }

  function renderVisibilidad(data) {
    var google = data.google || {};
    var opps = data.opportunities || [];
    var questions = data.questions || [];
    var campaigns = data.campaigns || [];
    var runs = data.runs || [];
    var latest = runs[0] || null;
    var cleexs = data.cleexs || {};
    var snap = (cleexs.configured && cleexs.snapshot) || null;
    var score = snap && snap.cleexsScore != null ? Math.round(snap.cleexsScore) : null;
    var brandRaw = (snap && snap.brand && snap.brand.name) || data.workspaceName || "Empliados Logística";
    var domainRaw = (snap && snap.brand && snap.brand.domain) || "";
    var brand = brandSafe(brandRaw);
    var domain = brandSafe(domainRaw);
    var weak =
      (snap && snap.latest && Array.isArray(snap.latest.weakPrompts) && snap.latest.weakPrompts) ||
      [];
    var BTN_BLUE =
      BTN + " bg-[#2563eb] hover:bg-[#1d4ed8] text-white disabled:opacity-60 disabled:cursor-wait";
    var BTN_OUTLINE_BLUE =
      BTN + " border border-sky-300 bg-white hover:bg-sky-50 text-sky-700";
    var BTN_OUTLINE_NAVY =
      BTN + " border border-white/30 bg-transparent hover:bg-white/10 text-white";

    var flashHtml = "";
    if (rankearFlash && rankearFlash.text) {
      flashHtml =
        '<div class="rounded-2xl border px-4 py-3 text-[13px] font-semibold ' +
        (rankearFlash.tone === "err"
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800") +
        '">' +
        esc(brandSafe(rankearFlash.text)) +
        "</div>";
    }

    var scoreLabel =
      score == null ? "Sin score" : score >= 70 ? "Buena presencia" : score >= 40 ? "Margen de mejora" : "Prioridad alta";
    var scorePillCls =
      score == null
        ? "bg-slate-100 text-slate-700"
        : score >= 70
          ? "bg-emerald-100 text-emerald-800"
          : "bg-amber-100 text-amber-900";

    var cleexsLeft = snap
      ? '<div class="rounded-2xl bg-[#0f172a] text-white p-5 h-full flex flex-col justify-between gap-4 min-h-[200px]">' +
        '<div class="flex items-start justify-between gap-3">' +
        "<div>" +
        '<div class="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Cleexs Score</div>' +
        '<div class="mt-2 text-[42px] font-bold tracking-tight leading-none">' +
        esc(score == null ? "—" : String(score)) +
        ' <span class="text-[18px] font-semibold text-slate-400">/100</span></div>' +
        '<div class="mt-2 text-[13px] text-slate-300">' +
        esc(brand) +
        (domain ? " · " + esc(domain) : "") +
        "</div>" +
        '<div class="mt-3"><span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ' +
        scorePillCls +
        '">' +
        icon("warning", 14) +
        " " +
        esc(scoreLabel) +
        "</span></div></div>" +
        scoreRingTarget(score) +
        "</div></div>"
      : '<div class="rounded-2xl bg-[#0f172a] text-white p-5 h-full flex flex-col justify-center min-h-[200px]">' +
        '<div class="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Cleexs Score</div>' +
        '<p class="mt-2 text-[14px] text-slate-200">' +
        esc(brandSafe((cleexs && cleexs.reason) || "Cleexs no configurado todavía.")) +
        "</p></div>";

    var miniCards =
      '<div class="grid sm:grid-cols-3 gap-2.5">' +
      '<div class="rounded-xl bg-[#e8f1ff] border border-sky-100 px-3 py-3"><div class="flex items-start gap-2"><span class="w-8 h-8 rounded-lg bg-white text-sky-700 flex items-center justify-center shrink-0">' +
      icon("forum", 16) +
      '</span><div><div class="text-[12px] font-bold text-slate-900">Presencia en IA</div><div class="text-[11px] text-slate-500 mt-0.5">Revisar menciones</div></div></div></div>' +
      '<div class="rounded-xl bg-[#e8f1ff] border border-sky-100 px-3 py-3"><div class="flex items-start gap-2"><span class="w-8 h-8 rounded-lg bg-white text-sky-700 flex items-center justify-center shrink-0">' +
      icon("search", 16) +
      '</span><div><div class="text-[12px] font-bold text-slate-900">Presencia en buscadores</div><div class="text-[11px] text-slate-500 mt-0.5">Analizar consultas</div></div></div></div>' +
      '<div class="rounded-xl bg-[#e8f1ff] border border-sky-100 px-3 py-3"><div class="flex items-start gap-2"><span class="w-8 h-8 rounded-lg bg-white text-sky-700 flex items-center justify-center shrink-0">' +
      icon("deployed_code", 16) +
      '</span><div><div class="text-[12px] font-bold text-slate-900">Oportunidades de contenido</div><div class="text-[11px] text-slate-500 mt-0.5">' +
      esc(String(opps.length)) +
      " temas para explorar</div></div></div></div></div>";

    var visibilityHero =
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      '<div class="grid lg:grid-cols-2 gap-0">' +
      '<div class="p-4 lg:p-5">' +
      cleexsLeft +
      "</div>" +
      '<div class="p-4 lg:p-5 flex flex-col">' +
      '<div class="mb-3">' +
      '<h2 class="text-[18px] font-bold text-slate-900">Visibilidad de marca</h2>' +
      '<p class="mt-1 text-[13px] text-slate-500">Una lectura de tu presencia en IA y buscadores.</p></div>' +
      miniCards +
      '<div class="mt-auto pt-4"><div class="rounded-xl bg-[#0f172a] text-white text-center text-[12px] font-semibold tracking-wide px-3 py-2.5">Analizá → Revisá → Priorizá</div></div>' +
      "</div></div></section>";

    var demoBadge =
      '<span class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-100">Demo</span>';
    var kpiHtml =
      '<div class="grid sm:grid-cols-3 gap-3">' +
      '<div class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="flex items-start justify-between gap-2"><div class="flex items-center gap-2"><span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">' +
      icon("visibility", 18) +
      '</span><div class="text-[12px] font-semibold text-slate-500">Impresiones</div></div>' +
      demoBadge +
      '</div><div class="mt-3 text-[28px] font-bold tracking-tight text-slate-900 leading-none">' +
      esc(fmtNum(google.impressions)) +
      "</div></div>" +
      '<div class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="flex items-start justify-between gap-2"><div class="flex items-center gap-2"><span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">' +
      icon("ads_click", 18) +
      '</span><div class="text-[12px] font-semibold text-slate-500">Clics</div></div>' +
      demoBadge +
      '</div><div class="mt-3 text-[28px] font-bold tracking-tight text-slate-900 leading-none">' +
      esc(fmtNum(google.clicks)) +
      "</div></div>" +
      '<div class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="flex items-start justify-between gap-2"><div class="flex items-center gap-2"><span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">' +
      icon("groups", 18) +
      '</span><div class="text-[12px] font-semibold text-slate-500">Sesiones</div></div>' +
      demoBadge +
      '</div><div class="mt-3 text-[28px] font-bold tracking-tight text-slate-900 leading-none">' +
      esc(fmtNum(google.searches)) +
      "</div></div></div>";

    var channelOpts =
      '<option value="">Sin selección</option>' +
      '<option value="buscadores">Buscadores</option>' +
      '<option value="ia">IA</option>' +
      '<option value="ambos">IA y buscadores</option>';

    var askForm =
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "sky",
        "chat",
        "Pedirle un análisis a Rankear",
        "Escribí tu consulta o contexto. El agente analiza tu presencia y te propone acciones de mejora.",
      ) +
      '<div class="p-4">' +
      '<form id="mkt-rankear" class="space-y-3.5" novalidate>' +
      '<div><label class="' +
      LABEL +
      '">¿Qué querés analizar?</label><textarea name="concept" class="' +
      TEXTAREA +
      '" required minlength="8" placeholder="Ej. Entender por qué no aparecemos en última milla para e-commerce"></textarea></div>' +
      '<div><label class="' +
      LABEL +
      '">Contexto</label><textarea name="criteria" class="' +
      TEXTAREA +
      '" placeholder="Ej. Priorizar consultas de contratación, sin inventar scores"></textarea></div>' +
      '<div class="grid sm:grid-cols-2 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Título</label><input name="title" class="' +
      INPUT +
      '" placeholder="Ej. Análisis de presencia en última milla"/></div>' +
      '<div><label class="' +
      LABEL +
      '">Canal</label><select name="channel" class="' +
      SELECT +
      '">' +
      channelOpts +
      "</select></div></div>" +
      formErrorSlot() +
      '<button type="submit" data-act="1" class="' +
      BTN_BLUE +
      ' h-10 px-5">' +
      icon("auto_awesome", 16) +
      " Generar análisis</button></form></div></section>";

    var topOpp = opps[0] || null;
    var hallazgo = latest
      ? brandSafe(latest.diagnosis || latest.concept || "Sin hallazgo todavía.")
      : topOpp
        ? "Hay demanda clara en \"" +
          brandSafe(topOpp.keyword) +
          "\" (" +
          fmtNum(topOpp.monthlySearches) +
          " búsquedas/mes) con margen para mejorar la presencia de marca."
        : "Todavía no hay un análisis. Pedile a Rankear un concepto y un criterio.";
    var accion = latest && (latest.recommendations || [])[0]
      ? brandSafe(
          ((latest.recommendations[0].action || "") +
            (latest.recommendations[0].reason ? " — " + latest.recommendations[0].reason : "")).trim(),
        )
      : "Desarrollá contenidos y respuestas que cubran las consultas con mayor intención comercial.";
    var proximo = latest && (latest.recommendations || [])[1]
      ? brandSafe(
          ((latest.recommendations[1].action || "") +
            (latest.recommendations[1].reason ? " — " + latest.recommendations[1].reason : "")).trim(),
        )
      : "Convertí la oportunidad prioritaria en una campaña del Planificador y medí el impacto.";

    var lastAnalysis =
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden h-full" ' +
      (latest ? 'data-mkt-rankear-run="' + esc(latest.id) + '"' : "") +
      ">" +
      sectionHead(
        "navy",
        "description",
        "Último análisis",
        "",
        '<button type="button" data-act="1" data-mkt-rankear-full class="' +
          BTN_OUTLINE_NAVY +
          '">Ver análisis completo</button>',
      ) +
      '<div class="p-4 space-y-3">' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<h3 class="text-[15px] font-bold text-slate-900">Oportunidades para fortalecer tu presencia</h3>' +
      softChip("Datos demo", "demo") +
      "</div>" +
      '<div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex gap-3">' +
      '<span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
      icon("search", 18) +
      '</span><div><div class="text-[12px] font-bold text-slate-800">Hallazgo</div><p class="mt-1 text-[13px] text-slate-600 leading-snug">' +
      esc(hallazgo) +
      "</p></div></div>" +
      '<div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex gap-3">' +
      '<span class="w-9 h-9 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">' +
      icon("deployed_code", 18) +
      '</span><div><div class="text-[12px] font-bold text-slate-800">Acción sugerida</div><p class="mt-1 text-[13px] text-slate-600 leading-snug">' +
      esc(accion) +
      "</p></div></div>" +
      '<div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex gap-3">' +
      '<span class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">' +
      icon("check_circle", 18) +
      '</span><div><div class="text-[12px] font-bold text-slate-800">Próximo paso</div><p class="mt-1 text-[13px] text-slate-600 leading-snug">' +
      esc(proximo) +
      "</p></div></div>" +
      (latest
        ? '<div id="mkt-rankear-full" class="hidden rounded-xl border border-sky-100 bg-sky-50/50 p-3.5 space-y-2">' +
          '<div class="text-[12px] font-bold text-sky-800">' +
          esc(brandSafe(latest.title || latest.concept || "Análisis")) +
          "</div>" +
          '<p class="text-[13px] text-slate-700 leading-relaxed">' +
          esc(brandSafe(latest.diagnosis || latest.concept || "")) +
          "</p>" +
          ((latest.recommendations || [])
            .map(function (r) {
              return (
                '<div class="rounded-lg bg-white border border-slate-200 px-3 py-2"><div class="text-[11px] font-semibold text-slate-500">' +
                esc(brandSafe((r.agent || "agente") + " · " + (r.action || ""))) +
                '</div><p class="mt-1 text-[12px] text-slate-700">' +
                esc(brandSafe(r.reason || "")) +
                "</p></div>"
              );
            })
            .join("") || "") +
          "</div>"
        : "") +
      "</div></section>";

    var nextActionsSource = weak.length
      ? weak.slice(0, 3).map(function (w, i) {
          return {
            title: brandSafe(truncate(w.prompt || "Prompt débil", 70)),
            desc:
              "Score " +
              (w.score != null ? w.score : "—") +
              " · Ganan: " +
              brandSafe((w.top || []).slice(0, 2).join(", ") || "otros"),
            prompt: w.prompt || "",
            ico: ["local_shipping", "search", "description"][i % 3],
            kind: "weak",
          };
        })
      : opps.slice(0, 3).map(function (o, i) {
          return {
            title: brandSafe(truncate(o.keyword || "Oportunidad", 70)),
            desc: brandSafe(truncate(o.scoreReason || o.cluster || "Creá una campaña desde Rankear.", 90)),
            oppId: o.id,
            ico: oppIconName(o, i),
            kind: "opp",
          };
        });

    var nextActionsHtml = nextActionsSource.length
      ? '<div class="space-y-2.5">' +
        nextActionsSource
          .map(function (a, i) {
            var num = String(i + 1).padStart(2, "0");
            var btn =
              a.kind === "weak"
                ? '<button type="button" data-act="1" data-mkt-weak-camp="' +
                  esc(a.prompt) +
                  '" class="' +
                  BTN_BLUE +
                  ' shrink-0">Crear campaña</button>'
                : '<button type="button" data-act="1" data-mkt-camp-from-opp="' +
                  esc(a.oppId) +
                  '" class="' +
                  BTN_BLUE +
                  ' shrink-0">Crear campaña</button>';
            return (
              '<article class="rounded-xl border border-slate-200 bg-white p-3.5 flex items-start gap-3">' +
              '<div class="text-[13px] font-bold text-sky-700 w-7 shrink-0 pt-1">' +
              esc(num) +
              "</div>" +
              '<span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
              icon(a.ico, 18) +
              '</span><div class="min-w-0 flex-1"><div class="text-[13px] font-bold text-slate-900">' +
              esc(a.title) +
              '</div><p class="mt-0.5 text-[12px] text-slate-500 leading-snug">' +
              esc(a.desc) +
              "</p></div>" +
              btn +
              "</article>"
            );
          })
          .join("") +
        "</div>"
      : emptyState("Sin acciones próximas por ahora.");

    var nextActions =
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden h-full">' +
      sectionHead("navy", "bolt", "Próximas acciones", "") +
      '<div class="p-4">' +
      nextActionsHtml +
      "</div></section>";

    var reviewCount = 0;
    var campaignCount = 0;
    var analysisCount = 0;
    var oppRows = opps.length
      ? '<div class="space-y-2.5" id="mkt-opp-list">' +
        opps
          .map(function (o, idx) {
            var ui = oppUiState(o, campaigns);
            if (ui.key === "review") reviewCount += 1;
            else if (ui.key === "campaign") campaignCount += 1;
            else analysisCount += 1;
            var action = ui.campaign
              ? '<button type="button" data-act="1" data-mkt-go="/marketing/estrategia" class="' +
                BTN_OUTLINE_BLUE +
                ' shrink-0">Ver campaña</button>'
              : '<button type="button" data-act="1" data-mkt-camp-from-opp="' +
                esc(o.id) +
                '" class="' +
                BTN_BLUE +
                ' shrink-0">Crear campaña</button>';
            return (
              '<article class="mkt-opp-row rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col lg:flex-row lg:items-center gap-3" data-mkt-filter-status="' +
              esc(ui.key) +
              '">' +
              '<span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
              icon(oppIconName(o, idx), 18) +
              '</span><div class="min-w-0 flex-1">' +
              '<div class="text-[14px] font-bold text-slate-900">' +
              esc(brandSafe(o.keyword || "Oportunidad")) +
              '</div><div class="text-[12px] text-slate-500 mt-0.5">' +
              esc(brandSafe(truncate(o.scoreReason || o.cluster || "", 110))) +
              '</div><div class="mt-1.5 text-[11px] font-semibold text-slate-500">Origen: ' +
              esc(oppOriginLabel(o)) +
              "</div></div>" +
              '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ' +
              ui.pill +
              '">' +
              esc(ui.label) +
              "</span>" +
              action +
              "</article>"
            );
          })
          .join("") +
        "</div>"
      : emptyState("Sin oportunidades.");

    // recount properly - the map above mutates during string build which is wrong in JS... actually in the generated JS it works because map runs at runtime. Good.

    var oppFilters =
      '<div class="flex flex-wrap gap-2" id="mkt-opp-filters">' +
      '<button type="button" data-act="1" data-filter="all" class="mkt-filter-pill mkt-filter-pill--navy is-active inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Todas</button>' +
      '<button type="button" data-act="1" data-filter="review" class="mkt-filter-pill mkt-filter-pill--navy inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Por revisar</button>' +
      '<button type="button" data-act="1" data-filter="campaign" class="mkt-filter-pill mkt-filter-pill--navy inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">En campaña</button></div>';

    var oppSection =
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("navy", "deployed_code", "Oportunidades", "Cada oportunidad puede pasar a una campaña.", oppFilters) +
      '<div class="p-4">' +
      oppRows +
      "</div></section>";

    var qHtml = questions.length
      ? '<div class="grid md:grid-cols-2 gap-3">' +
        questions
          .slice(0, 4)
          .map(function (q) {
            return (
              '<article class="rounded-xl border border-slate-200 bg-white p-4 flex flex-col gap-3">' +
              '<p class="text-[14px] font-bold text-slate-900 leading-snug">' +
              esc(brandSafe(q.question || "")) +
              '</p><div class="flex flex-wrap items-center gap-2 mt-auto">' +
              '<span class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-100 shrink-0">Consulta</span>' +
              '<button type="button" data-act="1" data-mkt-rankear-content="' +
              esc(q.id || "") +
              '" data-concept="' +
              esc(brandSafe(q.question || "")) +
              '" data-keyword="' +
              esc(brandSafe(q.cluster || "")) +
              '" class="' +
              BTN_BLUE +
              ' h-8 px-3 text-[11px]">Generar contenido</button>' +
              '<button type="button" data-act="1" data-mkt-rankear-reply="' +
              esc(q.id || "") +
              '" data-request="' +
              esc(brandSafe(q.question || "")) +
              '" class="' +
              BTN_OUTLINE_BLUE +
              ' h-8 px-3 text-[11px]">' +
              icon("chat", 16) +
              " Preparar respuesta</button></div></article>"
            );
          })
          .join("") +
        "</div>"
      : emptyState("Sin preguntas.");

    var questionsSection =
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("navy", "forum", "Preguntas reales", "Rankear las pasa a Contenidos o a Email.") +
      '<div class="p-4">' +
      qHtml +
      "</div></section>";

    var hero =
      '<div class="rounded-2xl border border-slate-200/90 bg-white px-5 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      '<span class="w-12 h-12 rounded-full bg-[#2563eb] text-white flex items-center justify-center shrink-0">' +
      icon("track_changes", 26) +
      '</span><div class="min-w-0">' +
      '<h1 class="text-[22px] md:text-[26px] font-bold tracking-tight text-slate-900">Rankear</h1>' +
      '<p class="mt-1 text-[13px] text-slate-500 leading-snug">Detectá oportunidades de visibilidad y convertí hallazgos en acciones.</p>' +
      "</div></div></div>";

    return (
      '<div class="space-y-5">' +
      opsBanner(true, null, data.workspaceName, {
        hint: "Revisá el análisis antes de tomar decisiones.",
      }) +
      hero +
      flashHtml +
      visibilityHero +
      kpiHtml +
      askForm +
      '<div class="grid lg:grid-cols-2 gap-4">' +
      lastAnalysis +
      nextActions +
      "</div>" +
      oppSection +
      questionsSection +
      "</div>"
    );
  }

  function wireVisibilidad(root) {
    var oppFilter = "all";
    function applyOppFilters() {
      root.querySelectorAll(".mkt-opp-row").forEach(function (row) {
        var status = String(row.getAttribute("data-mkt-filter-status") || "");
        var ok = oppFilter === "all" || status === oppFilter;
        row.classList.toggle("is-filtered", !ok);
      });
    }
    var filters = root.querySelector("#mkt-opp-filters");
    if (filters) {
      filters.querySelectorAll("[data-filter]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          oppFilter = String(btn.getAttribute("data-filter") || "all");
          filters.querySelectorAll("[data-filter]").forEach(function (el) {
            el.classList.toggle("is-active", el === btn);
          });
          applyOppFilters();
        });
      });
    }
    var fullBtn = root.querySelector("[data-mkt-rankear-full]");
    if (fullBtn) {
      fullBtn.addEventListener("click", function () {
        var panel = root.querySelector("#mkt-rankear-full");
        if (panel) {
          panel.classList.toggle("hidden");
          panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
        } else {
          toast("Generá un análisis para ver el detalle completo.", "ok");
        }
      });
    }

    var form = root.querySelector("#mkt-rankear");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var fd = new FormData(form);
        var concept = String(fd.get("concept") || "").trim();
        if (concept.length < 8) {
          formError(form, "Contá qué querés analizar.", "concept");
          return;
        }
        clearFormError(form);
        var title = String(fd.get("title") || "").trim();
        var channel = String(fd.get("channel") || "").trim();
        var criteria = String(fd.get("criteria") || "").trim();
        if (title) criteria = (criteria ? criteria + "\n" : "") + "Título: " + title;
        if (channel) {
          var channelLabel =
            channel === "ia" ? "IA" : channel === "buscadores" ? "Buscadores" : channel === "ambos" ? "IA y buscadores" : channel;
          criteria = (criteria ? criteria + "\n" : "") + "Canal: " + channelLabel;
        }
        var btn = form.querySelector('button[type="submit"]');
        var restore = setBusy(btn, "Analizando…");
        mut(
          "/api/marketing/visibilidad",
          {
            method: "POST",
            body: {
              concept: concept,
              criteria: criteria || undefined,
              goal: "visibilidad",
            },
          },
          "Análisis generado",
          function (data) {
            var run = data && data.run;
            refreshVisibilidad({
              tone: "ok",
              text: run && run.title ? "Análisis generado: " + brandSafe(run.title) : "Análisis generado",
              runId: run && run.id,
            });
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    }
    root.querySelectorAll("[data-mkt-camp-from-opp]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var restore = setBusy(btn, "Creando…");
        mut(
          "/api/marketing/campaigns",
          { method: "POST", body: { opportunityId: btn.getAttribute("data-mkt-camp-from-opp") } },
          "Campaña creada",
          function (data) {
            var camp = data && data.campaign;
            refreshVisibilidad({
              tone: "ok",
              text: camp && camp.title ? "Campaña lista: " + brandSafe(camp.title) : "Campaña creada",
            });
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-weak-camp]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var prompt = btn.getAttribute("data-mkt-weak-camp") || "";
        var restore = setBusy(btn, "Creando…");
        mut(
          "/api/marketing/campaigns",
          {
            method: "POST",
            body: {
              title: "Cleexs: " + prompt.slice(0, 80),
              objective:
                "Mejorar la aparición de la marca en la consulta: \"" +
                prompt +
                "\". Contenidos + Rankear + email a prospectos.",
              audience: "Personas que consultan a IAs sobre este tema",
            },
          },
          "Campaña desde prompt débil",
          function (data) {
            var camp = data && data.campaign;
            refreshVisibilidad({
              tone: "ok",
              text: camp && camp.title ? "Campaña lista: " + brandSafe(camp.title) : "Campaña desde prompt débil",
            });
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-rankear-content]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/contenidos",
          {
            method: "POST",
            body: {
              concept: btn.getAttribute("data-concept") || "",
              questionId: btn.getAttribute("data-mkt-rankear-content") || undefined,
              questionText: btn.getAttribute("data-concept") || "",
              keyword: btn.getAttribute("data-keyword") || undefined,
              type: "article",
              goal: "visibilidad",
              tone: "claro",
              criteria: "Responder la consulta con claridad, sin inventar datos.",
            },
          },
          "Contenido generado",
          function (data) {
            var piece = data && data.piece;
            refreshVisibilidad({
              tone: "ok",
              text: piece && piece.title ? "Contenido generado: " + brandSafe(piece.title) : "Contenido generado",
            });
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-rankear-reply]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/emails",
          {
            method: "POST",
            body: {
              kind: "reply",
              questionId: btn.getAttribute("data-mkt-rankear-reply") || undefined,
              requestText: btn.getAttribute("data-request") || "",
              channel: "rankear",
            },
          },
          "Respuesta generada",
          function (data) {
            var email = data && data.email;
            refreshVisibilidad({
              tone: "ok",
              text: email && email.subject ? "Respuesta generada: " + brandSafe(email.subject) : "Respuesta generada",
            });
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-go]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        go(btn.getAttribute("data-mkt-go"));
      });
    });
    applyOppFilters();
  }

  /* ─── Contenidos ─── */
  var contentFlash = null;
  var lastContenidosPieces = [];
  var postPreviewChoice = {};
  var POST_TEMPLATES = ["driver", "warehouse", "tracking"];
  var POST_PHOTOS = {
    driver: "/stitch/redesign/mkt-posts/driver.webp",
    warehouse: "/stitch/redesign/mkt-posts/warehouse.webp",
    tracking: "/stitch/redesign/mkt-posts/tracking.webp",
  };

  function clipText(value, max) {
    var text = String(value || "").replace(/\s+/g, " ").trim();
    if (text.length <= max) return text;
    return text.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
  }

  function shortHeadline(p) {
    if (p && p.headline) return clipText(brandSafe(p.headline), 34);
    var title = String((p && p.title) || "Empliados")
      .replace(/[¡!]/g, "")
      .trim();
    title = brandSafe(title);
    var words = title.split(/\s+/).filter(Boolean);
    if (words.length > 5) title = words.slice(0, 5).join(" ");
    return clipText(title, 34);
  }

  function pieceVisual(p) {
    var excerpt = String((p && (p.subtitle || p.excerpt || p.concept || p.body)) || "")
      .replace(/\s+/g, " ")
      .trim();
    return {
      kicker: String((p && p.kicker) || "Logística para tu negocio").trim(),
      headline: shortHeadline(p),
      subtitle: clipText(excerpt, 78) || "Conectá tu operación con cada entrega.",
      cta: clipText(
        String((p && p.cta) || "Hablemos de tus envíos")
          .replace(/\s*→\s*$/, "")
          .trim(),
        28,
      ),
    };
  }

  function pickPostTemplate(p) {
    if (p && postPreviewChoice[p.id]) return postPreviewChoice[p.id];
    var text = [p && p.keyword, p && p.concept, p && p.title, p && p.headline, p && p.kicker]
      .join(" ")
      .toLowerCase();
    if (/visib|track|seguim|informaci/.test(text)) return "tracking";
    if (/distrib|dep[oó]sito|almac[eé]n|carga|empres/.test(text)) return "warehouse";
    if (/milla|[uú]ltima|entrega|repart|chofer|domicilio/.test(text)) return "driver";
    var id = String((p && p.id) || "");
    var n = 0;
    for (var i = 0; i < id.length; i++) n += id.charCodeAt(i);
    return POST_TEMPLATES[n % POST_TEMPLATES.length];
  }

  function renderPostPreview(p, large) {
    var visual = pieceVisual(p);
    var tpl = pickPostTemplate(p);
    var photo = POST_PHOTOS[tpl] || POST_PHOTOS.driver;
    var size = large ? " mkt-post-lg" : "";
    var cta = esc(visual.cta) + " →";
    if (tpl === "warehouse") {
      return (
        '<div class="mkt-post mkt-post-warehouse' +
        size +
        '">' +
        '<div class="mkt-post-photo" style="background-image:url(\'' +
        photo +
        "')\"></div>" +
        '<div class="mkt-post-head">' +
        '<div class="mkt-post-kicker"><i></i>' +
        esc(brandSafe(visual.kicker)) +
        "</div>" +
        '<div class="mkt-post-headline">' +
        esc(brandSafe(visual.headline)) +
        "</div>" +
        '<div class="mkt-post-sub">' +
        esc(brandSafe(visual.subtitle)) +
        "</div></div>" +
        '<div class="mkt-post-foot"><div class="mkt-post-brand">Empliados</div><div class="mkt-post-cta">' +
        cta +
        "</div></div></div>"
      );
    }
    if (tpl === "tracking") {
      return (
        '<div class="mkt-post mkt-post-tracking' +
        size +
        '">' +
        '<div class="mkt-post-split">' +
        '<div class="mkt-post-head">' +
        '<div class="mkt-post-brand">Empliados</div>' +
        '<div class="mkt-post-kicker">' +
        esc(brandSafe(visual.kicker)) +
        "</div>" +
        '<div class="mkt-post-headline">' +
        esc(brandSafe(visual.headline)) +
        "</div>" +
        '<div class="mkt-post-sub">' +
        esc(brandSafe(visual.subtitle)) +
        "</div></div>" +
        '<div class="mkt-post-photo" style="background-image:url(\'' +
        photo +
        "')\"></div></div>" +
        '<div class="mkt-post-foot"><div class="mkt-post-cta">' +
        cta +
        "</div></div></div>"
      );
    }
    return (
      '<div class="mkt-post mkt-post-driver' +
      size +
      '">' +
      '<div class="mkt-post-head">' +
      '<div class="mkt-post-kicker"><i></i>' +
      esc(brandSafe(visual.kicker)) +
      "</div>" +
      '<div class="mkt-post-headline">' +
      esc(brandSafe(visual.headline)) +
      "</div>" +
      '<div class="mkt-post-sub">' +
      esc(brandSafe(visual.subtitle)) +
      "</div></div>" +
      '<div class="mkt-post-photo" style="background-image:url(\'' +
      photo +
      "')\"></div>" +
      '<div class="mkt-post-foot"><div class="mkt-post-brand">Empliados</div><div class="mkt-post-cta">' +
      cta +
      "</div></div></div>"
    );
  }

  function ensurePostModal() {
    var modal = document.getElementById("mkt-post-modal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "mkt-post-modal";
    modal.className = "mkt-post-modal";
    modal.setAttribute("data-act", "1");
    modal.innerHTML =
      '<div class="mkt-post-dialog" role="dialog" aria-modal="true" aria-labelledby="mkt-post-title">' +
      '<div class="flex items-start justify-between gap-3 mb-3">' +
      '<div><div class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Vista de demo</div>' +
      '<h2 id="mkt-post-title" class="text-[16px] font-bold text-slate-900">Así se vería el post</h2>' +
      '<p class="mt-1 text-[12px] text-slate-500">Es una vista previa. La publicación real se habilita cuando el canal esté conectado.</p></div>' +
      '<button type="button" data-act="1" data-mkt-close-post class="' +
      BTN_SECONDARY +
      '">Cerrar</button></div>' +
      '<div id="mkt-post-stage"></div>' +
      '<div class="mt-4 flex flex-wrap gap-2">' +
      '<button type="button" data-act="1" data-mkt-cycle-post class="' +
      BTN_SECONDARY +
      '">Otro diseño</button>' +
      '<button type="button" data-act="1" data-mkt-close-post class="' +
      BTN_PRIMARY +
      '">Listo</button></div></div>';
    document.body.appendChild(modal);
    modal.addEventListener("click", function (ev) {
      if (ev.target === modal) closePostPreview();
    });
    modal.querySelectorAll("[data-mkt-close-post]").forEach(function (btn) {
      btn.addEventListener("click", closePostPreview);
    });
    modal.querySelector("[data-mkt-cycle-post]").addEventListener("click", function () {
      var id = modal.getAttribute("data-piece-id");
      var piece = lastContenidosPieces.filter(function (p) {
        return p.id === id;
      })[0];
      if (!piece) return;
      var current = pickPostTemplate(piece);
      var idx = POST_TEMPLATES.indexOf(current);
      postPreviewChoice[id] = POST_TEMPLATES[(idx + 1) % POST_TEMPLATES.length];
      openPostPreview(id);
      var cardPreview = document.querySelector('[data-mkt-piece-card="' + id + '"] [data-mkt-post-preview]');
      if (cardPreview) cardPreview.innerHTML = renderPostPreview(piece, false);
    });
    return modal;
  }

  function closePostPreview() {
    var modal = document.getElementById("mkt-post-modal");
    if (modal) modal.classList.remove("is-open");
  }

  function openPostPreview(id) {
    var piece = lastContenidosPieces.filter(function (p) {
      return p.id === id;
    })[0];
    if (!piece) {
      toast("No encontré esa pieza para mostrarla.", "err");
      return;
    }
    var modal = ensurePostModal();
    modal.setAttribute("data-piece-id", id);
    var title = document.getElementById("mkt-post-title");
    if (title) title.textContent = piece.title || "Así se vería el post";
    var stage = document.getElementById("mkt-post-stage");
    if (stage) stage.innerHTML = renderPostPreview(piece, true);
    modal.classList.add("is-open");
  }
  var CONTENT_TYPE_ES = {
    article: "Artículo",
    landing: "Landing",
    case_study: "Caso",
    news: "Nota",
    social: "Redes",
  };

  function refreshContenidos(flash) {
    if (flash) contentFlash = flash;
    return api("/api/marketing/contenidos")
      .then(function (data) {
        lastContenidosPieces = data.pieces || [];
        mount(renderContenidos(data), wireContenidos);
        var targetId = contentFlash && contentFlash.pieceId;
        if (targetId) {
          var card = document.querySelector('[data-mkt-piece-card="' + targetId + '"]');
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
          if (contentFlash && contentFlash.openPreview) openPostPreview(targetId);
        }
      })
      .catch(function (err) {
        toast((err && err.message) || "No se pudo actualizar Contenidos.", "err");
        throw err;
      });
  }

  function afterContenidos(okText) {
    return function (data) {
      var piece = data && data.piece;
      refreshContenidos({
        tone: "ok",
        text: piece && piece.title ? okText + ": " + piece.title : okText,
        pieceId: piece && piece.id,
        openPreview: true,
      });
    };
  }

  function pieceStatusPill(status) {
    var s = String(status || "").toLowerCase();
    var ready = s === "approved" || s === "published";
    var label = ready ? "Lista" : s === "draft" ? "Borrador" : STATUS_ES[s] || status || "—";
    var cls = ready
      ? "bg-emerald-100 text-emerald-800"
      : s === "draft"
        ? "bg-amber-100 text-amber-800"
        : "bg-slate-100 text-slate-700";
    return (
      '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ' +
      cls +
      '">' +
      esc(label) +
      "</span>"
    );
  }

  function pieceHashtags(p) {
    if (p && p.hashtags) return String(p.hashtags);
    var raw = String((p && (p.keyword || (p.cluster && p.cluster.name) || p.cluster)) || "");
    var tags = raw
      .split(/[\s,/]+/)
      .filter(function (w) {
        return w.length > 3;
      })
      .slice(0, 4)
      .map(function (w) {
        return "#" + w.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ0-9]/g, "");
      })
      .filter(Boolean);
    return tags.join(" ");
  }

  function pieceChannelLabel(p) {
    var ch = String((p && p.channel) || "").toLowerCase();
    if (ch.indexOf("linkedin") >= 0) return "LinkedIn";
    if (ch.indexOf("instagram") >= 0) return "Instagram";
    if (ch.indexOf("web") >= 0) return "Web";
    if (ch.indexOf("whatsapp") >= 0) return "WhatsApp";
    if (p && p.type === "social") return "LinkedIn";
    return "Web";
  }

  function pieceChannelIcon(label) {
    var s = String(label || "").toLowerCase();
    if (s.indexOf("linkedin") >= 0) return "group";
    if (s.indexOf("instagram") >= 0) return "photo_camera";
    if (s.indexOf("whatsapp") >= 0) return "chat";
    return "language";
  }

  function renderContenidos(data) {
    var pieces = data.pieces || [];
    var catalog = data.catalog || [];
    var campaigns = data.campaigns || [];
    var questions = data.questions || [];
    var types = data.types || [];
    var tones = data.tones || [];
    var BTN_BLUE =
      BTN + " bg-[#2563eb] hover:bg-[#1d4ed8] text-white disabled:opacity-60 disabled:cursor-wait";
    var BTN_OUTLINE_BLUE =
      BTN + " border border-sky-300 bg-white hover:bg-sky-50 text-sky-700";
    var drafts = pieces.filter(function (p) {
      return p.status === "draft";
    }).length;
    var ready = pieces.filter(function (p) {
      return p.status === "approved" || p.status === "published";
    }).length;
    var pageSize = 6;
    var selectedId =
      (contentFlash && contentFlash.pieceId) || (pieces[0] && pieces[0].id) || "";

    var flashHtml = "";
    if (contentFlash && contentFlash.text) {
      flashHtml =
        '<div class="rounded-2xl border px-4 py-3 text-[13px] font-semibold ' +
        (contentFlash.tone === "err"
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800") +
        '">' +
        esc(brandSafe(contentFlash.text)) +
        "</div>";
    }

    var campOpts = campaigns
      .map(function (c) {
        return (
          '<option value="' +
          esc(c.id) +
          '">' +
          esc(brandSafe(c.title)) +
          "</option>"
        );
      })
      .join("");
    var typeOpts = types
      .map(function (t) {
        return '<option value="' + esc(t.key) + '">' + esc(t.label) + "</option>";
      })
      .join("");
    var toneOpts = tones
      .map(function (t) {
        var label = t.key === "claro" ? "Claro y cercano" : t.label;
        return '<option value="' + esc(t.key) + '">' + esc(label) + "</option>";
      })
      .join("");

    var formatChips =
      '<div class="flex flex-wrap items-center gap-2 justify-end">' +
      '<span class="text-[11px] font-semibold text-sky-800/80">Formatos sugeridos:</span>' +
      '<button type="button" data-act="1" data-mkt-format-chip="social" class="inline-flex items-center h-8 px-3 rounded-full border border-sky-300 bg-white text-[11px] font-semibold text-sky-700 hover:bg-sky-50">Post</button>' +
      '<button type="button" data-act="1" data-mkt-format-chip="article" class="inline-flex items-center h-8 px-3 rounded-full border border-sky-300 bg-white text-[11px] font-semibold text-sky-700 hover:bg-sky-50">Artículo</button>' +
      '<button type="button" data-act="1" data-mkt-format-chip="news" class="inline-flex items-center h-8 px-3 rounded-full border border-sky-300 bg-white text-[11px] font-semibold text-sky-700 hover:bg-sky-50">Video</button>' +
      "</div>";

    var questionHtml = questions.length
      ? '<div class="grid sm:grid-cols-2 gap-2.5">' +
        questions
          .map(function (q) {
            var text = brandSafe(q.question || "");
            return (
              '<article class="rounded-xl border border-slate-200 bg-white px-3 py-2.5 flex items-center gap-2.5">' +
              '<span class="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
              icon("chat", 16) +
              '</span><p class="min-w-0 flex-1 text-[12px] font-semibold text-slate-900 leading-snug line-clamp-2">' +
              esc(truncate(text, 110)) +
              '</p><span class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 shrink-0">Pendiente</span>' +
              '<button type="button" data-act="1" data-mkt-piece-question="' +
              esc(q.id || "") +
              '" data-concept="' +
              esc(text) +
              '" data-keyword="' +
              esc(q.cluster || "") +
              '" class="' +
              BTN_OUTLINE_BLUE +
              ' h-8 px-2.5 text-[11px] shrink-0 whitespace-nowrap">Generar contenido →</button></article>'
            );
          })
          .join("") +
        "</div>"
      : emptyState("No hay consultas abiertas. Pedile la pieza al agente con concepto y criterio.");

    var gallery = pieces.length
      ? pieces
          .map(function (p, idx) {
            var readyStatus = p.status === "approved" || p.status === "published";
            var filterKey = readyStatus ? "ready" : p.status === "draft" ? "draft" : "other";
            var channel = pieceChannelLabel(p);
            var tpl = pickPostTemplate(p);
            var photo = POST_PHOTOS[tpl] || POST_PHOTOS.driver;
            var searchBlob = brandSafe(
              [p.title, p.keyword, p.concept, p.body, channel, CONTENT_TYPE_ES[p.type] || p.type].join(
                " ",
              ),
            ).toLowerCase();
            return (
              '<article data-mkt-piece-card="' +
              esc(p.id) +
              '" data-mkt-filter-status="' +
              esc(filterKey) +
              '" data-mkt-piece-search="' +
              esc(searchBlob) +
              '" class="mkt-piece-card rounded-2xl border border-slate-200 bg-white overflow-hidden' +
              (idx >= pageSize ? " is-collapsed hidden" : "") +
              '">' +
              '<div class="mkt-piece-thumb">' +
              '<div class="mkt-piece-bg" style="background-image:url(\'' +
              photo +
              "')\"></div>" +
              '<div class="mkt-piece-thumb-title">' +
              esc(brandSafe(truncate(p.title || "Sin título", 70))) +
              "</div></div>" +
              '<div class="p-3.5 space-y-2.5">' +
              '<div class="text-[14px] font-bold text-slate-900 leading-snug">' +
              esc(brandSafe(truncate(p.title || "Sin título", 90))) +
              "</div>" +
              '<div class="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">' +
              '<span class="inline-flex items-center gap-1">' +
              icon(pieceChannelIcon(channel), 14) +
              " " +
              esc(channel) +
              "</span>" +
              "<span>·</span><span>" +
              esc(CONTENT_TYPE_ES[p.type] || p.type || "Pieza") +
              "</span>" +
              pieceStatusPill(p.status) +
              '<button type="button" data-act="1" data-mkt-select-piece="' +
              esc(p.id) +
              '" class="ml-auto text-[12px] font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap">Ver pieza →</button>' +
              "</div></div></article>"
            );
          })
          .join("")
      : emptyState("Todavía no hay piezas. Pedile al agente que genere la primera.");

    var detailHtml = pieces.length
      ? pieces
          .map(function (p) {
            var active = String(p.id) === String(selectedId);
            var copy = brandSafe(p.body || p.subtitle || p.excerpt || p.concept || "");
            var actions = [];
            actions.push(
              '<button type="button" data-act="1" data-mkt-see-post="' +
                esc(p.id) +
                '" class="' +
                BTN_OUTLINE_BLUE +
                '">Ver post</button>',
            );
            if (p.status === "draft") {
              actions.push(
                '<button type="button" data-act="1" data-mkt-piece-save-approve="' +
                  esc(p.id) +
                  '" class="' +
                  BTN_BLUE +
                  '">' +
                  icon("check", 16) +
                  " Aprobar</button>",
              );
            }
            actions.push(
              '<button type="button" data-act="1" data-mkt-piece-download="' +
                esc(p.id) +
                '" class="' +
                BTN_SECONDARY +
                '">Descargar</button>',
            );
            actions.push(
              '<button type="button" data-act="1" data-mkt-del-piece="' +
                esc(p.id) +
                '" class="' +
                BTN_DANGER +
                '">Eliminar</button>',
            );
            return (
              '<div data-mkt-piece-detail="' +
              esc(p.id) +
              '" class="mkt-piece-detail' +
              (active ? "" : " hidden") +
              '">' +
              '<div class="grid lg:grid-cols-[280px_1fr] gap-5 items-start">' +
              '<div data-mkt-post-preview class="flex justify-center lg:justify-start">' +
              renderPostPreview(p, false) +
              "</div>" +
              '<div class="min-w-0 space-y-3">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="text-[16px] font-bold text-slate-900">' +
              esc(brandSafe(p.title || "Sin título")) +
              "</h3>" +
              pieceStatusPill(p.status) +
              "</div>" +
              '<form data-mkt-piece-form="' +
              esc(p.id) +
              '" class="space-y-3" novalidate>' +
              '<div><label class="' +
              LABEL +
              '">Título</label><input name="title" class="' +
              INPUT +
              '" value="' +
              esc(brandSafe(p.title || "")) +
              '"/></div>' +
              '<div><label class="' +
              LABEL +
              '">Copy</label><textarea name="body" class="' +
              TEXTAREA +
              ' min-h-[140px]">' +
              esc(copy) +
              "</textarea></div>" +
              '<div><label class="' +
              LABEL +
              '">Hashtags</label><input name="hashtags" class="' +
              INPUT +
              '" value="' +
              esc(brandSafe(pieceHashtags(p))) +
              '"/></div>' +
              '<div><span class="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold bg-slate-100 text-slate-600">' +
              esc(CONTENT_TYPE_ES[p.type] || p.type || "Pieza") +
              "</span></div>" +
              formErrorSlot() +
              "</form>" +
              '<div class="flex flex-wrap items-center justify-between gap-3 pt-1">' +
              '<div class="flex flex-wrap gap-2">' +
              actions.join("") +
              '</div><div class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">' +
              icon("info", 14) +
              " Publicación sujeta a revisión</div></div></div></div></div>"
            );
          })
          .join("")
      : emptyState("Generá una pieza para ver el detalle acá.");

    var hero =
      '<div class="rounded-2xl bg-[#0f172a] text-white px-5 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.08)]">' +
      '<div class="flex flex-col md:flex-row md:items-center justify-between gap-4">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      '<span class="w-12 h-12 rounded-xl bg-[#2563eb] text-white flex items-center justify-center shrink-0">' +
      icon("description", 24) +
      "</span>" +
      '<div class="min-w-0">' +
      '<h1 class="text-[22px] md:text-[26px] font-bold tracking-tight">Contenidos</h1>' +
      '<p class="mt-1 text-[13px] text-slate-300 leading-snug">Convertí campañas y consultas en piezas listas para revisar.</p>' +
      "</div></div>" +
      '<span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/10 px-3 py-1.5 text-[12px] font-semibold text-slate-100 shrink-0">' +
      icon("person", 14) +
      " Revisión humana</span></div></div>";

    var piecesToolbar =
      '<div class="flex flex-col xl:flex-row xl:items-center gap-3">' +
      '<div class="relative flex-1 min-w-0">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">' +
      icon("search", 16) +
      "</span>" +
      '<input id="mkt-piece-search" type="search" class="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-[12px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="Buscar contenido..."/></div>' +
      '<div class="flex flex-wrap gap-2" id="mkt-piece-filters">' +
      '<button type="button" data-act="1" data-filter="all" class="mkt-filter-pill mkt-filter-pill--navy-blue is-active inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Todas ' +
      pieces.length +
      "</button>" +
      '<button type="button" data-act="1" data-filter="draft" class="mkt-filter-pill mkt-filter-pill--navy-blue inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Borradores ' +
      drafts +
      "</button>" +
      '<button type="button" data-act="1" data-filter="ready" class="mkt-filter-pill mkt-filter-pill--navy-blue inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Listas ' +
      ready +
      "</button></div></div>";

    return (
      '<div class="space-y-5">' +
      opsBanner(true, null, data.workspaceName, {
        hint: "Revisá cada pieza antes de publicarla",
      }) +
      hero +
      flashHtml +
      '<div class="grid sm:grid-cols-3 gap-3">' +
      softKpiCard("Piezas", pieces.length, "", "layers", "blue") +
      softKpiCard("Borradores", drafts, "", "edit", "amber") +
      softKpiCard("Listas", ready, "", "check_circle", "green") +
      "</div>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "sky",
        "auto_awesome",
        "Pedirle una pieza al agente",
        "Indicale el objetivo, el contexto y el formato. El agente va a generar una propuesta lista para revisar.",
        formatChips,
      ) +
      '<div class="p-4">' +
      '<form id="mkt-piece" class="space-y-3.5" novalidate>' +
      '<div><label class="' +
      LABEL +
      '">¿Qué necesitás comunicar?</label><textarea name="concept" class="' +
      TEXTAREA +
      '" required minlength="8" placeholder="Ej. Explicar cómo elegir un operador de última milla sin perder el tracking"></textarea></div>' +
      '<div><label class="' +
      LABEL +
      '">Contexto</label><textarea name="criteria" class="' +
      TEXTAREA +
      '" placeholder="Ej. Hablarle a e-commerces de AMBA, sin inventar números, y cerrar invitando a consultar"></textarea></div>' +
      '<div class="grid sm:grid-cols-2 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Título</label><input name="keyword" class="' +
      INPUT +
      '" placeholder="Ej. Última milla en CABA"/></div>' +
      '<div><label class="' +
      LABEL +
      '">Texto de apoyo</label><input name="audience" class="' +
      INPUT +
      '" placeholder="Ej. e-commerces en AMBA"/></div></div>' +
      '<div class="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Formato</label><select name="type" class="' +
      SELECT +
      '">' +
      typeOpts +
      '</select></div>' +
      '<div><label class="' +
      LABEL +
      '">Canal</label><select name="channel" class="' +
      SELECT +
      '"><option value="LinkedIn">LinkedIn</option><option value="Web">Web</option><option value="Instagram">Instagram</option><option value="WhatsApp">WhatsApp</option></select></div>' +
      '<div><label class="' +
      LABEL +
      '">Campaña</label><select name="campaignId" class="' +
      SELECT +
      '"><option value="">Sin campaña</option>' +
      campOpts +
      '</select></div>' +
      '<div><label class="' +
      LABEL +
      '">Tono</label><select name="tone" class="' +
      SELECT +
      '">' +
      toneOpts +
      "</select></div></div>" +
      formErrorSlot() +
      '<button type="submit" data-act="1" class="' +
      BTN_BLUE +
      ' h-10 px-5">' +
      icon("auto_awesome", 16) +
      " Generar contenido</button></form></div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "navy",
        "forum",
        "Desde una consulta real",
        "Convertí preguntas frecuentes de tu operación en contenidos listos para comunicar.",
      ) +
      '<div class="p-4">' +
      questionHtml +
      "</div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "navy",
        "layers",
        "Piezas del agente",
        "Biblioteca de contenidos generados por el agente.",
        piecesToolbar,
      ) +
      '<div class="p-4 space-y-4">' +
      '<div id="mkt-piece-grid" class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">' +
      gallery +
      "</div>" +
      (pieces.length
        ? '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div id="mkt-piece-count" class="text-[12px] font-semibold text-slate-500">Mostrando ' +
          Math.min(pageSize, pieces.length) +
          " de " +
          pieces.length +
          "</div>" +
          (pieces.length > pageSize
            ? '<button type="button" data-act="1" id="mkt-piece-more" class="' +
              BTN_OUTLINE_BLUE +
              '">Ver más →</button>'
            : "") +
          "</div>"
        : "") +
      "</div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("navy", "preview", "Detalle de la pieza", "Revisá, ajustá y aprobá la pieza seleccionada.") +
      '<div class="p-4" id="mkt-piece-detail-root">' +
      detailHtml +
      "</div></section></div>"
    );
  }

  function wireContenidos(root) {
    var pieceFilter = "all";
    var pieceQuery = "";
    var pageSize = 6;
    var showAll = false;

    function visiblePieceCards() {
      return Array.prototype.slice.call(root.querySelectorAll(".mkt-piece-card")).filter(function (card) {
        var status = String(card.getAttribute("data-mkt-filter-status") || "");
        var blob = String(card.getAttribute("data-mkt-piece-search") || "");
        var statusOk = pieceFilter === "all" || status === pieceFilter;
        var queryOk = !pieceQuery || blob.indexOf(pieceQuery) >= 0;
        return statusOk && queryOk;
      });
    }

    function applyPieceFilters() {
      var cards = Array.prototype.slice.call(root.querySelectorAll(".mkt-piece-card"));
      var visible = 0;
      var shown = 0;
      cards.forEach(function (card) {
        var status = String(card.getAttribute("data-mkt-filter-status") || "");
        var blob = String(card.getAttribute("data-mkt-piece-search") || "");
        var statusOk = pieceFilter === "all" || status === pieceFilter;
        var queryOk = !pieceQuery || blob.indexOf(pieceQuery) >= 0;
        var match = statusOk && queryOk;
        card.classList.toggle("is-filtered", !match);
        if (!match) {
          card.classList.add("hidden");
          return;
        }
        visible += 1;
        var canShow = showAll || shown < pageSize;
        if (canShow) {
          card.classList.remove("hidden");
          shown += 1;
        } else {
          card.classList.add("hidden");
        }
      });
      var count = root.querySelector("#mkt-piece-count");
      if (count) count.textContent = "Mostrando " + shown + " de " + visible;
      var more = root.querySelector("#mkt-piece-more");
      if (more) more.classList.toggle("hidden", showAll || visible <= pageSize);
    }

    function selectPiece(id) {
      root.querySelectorAll(".mkt-piece-detail").forEach(function (panel) {
        panel.classList.toggle("hidden", panel.getAttribute("data-mkt-piece-detail") !== id);
      });
      var detail = root.querySelector("#mkt-piece-detail-root");
      if (detail) detail.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    var search = root.querySelector("#mkt-piece-search");
    if (search) {
      search.addEventListener("input", function () {
        pieceQuery = String(search.value || "")
          .trim()
          .toLowerCase();
        showAll = false;
        applyPieceFilters();
      });
    }
    var filters = root.querySelector("#mkt-piece-filters");
    if (filters) {
      filters.querySelectorAll("[data-filter]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          pieceFilter = String(btn.getAttribute("data-filter") || "all");
          filters.querySelectorAll("[data-filter]").forEach(function (el) {
            el.classList.toggle("is-active", el === btn);
          });
          showAll = false;
          applyPieceFilters();
        });
      });
    }
    var moreBtn = root.querySelector("#mkt-piece-more");
    if (moreBtn) {
      moreBtn.addEventListener("click", function () {
        showAll = true;
        applyPieceFilters();
      });
    }
    root.querySelectorAll("[data-mkt-select-piece]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectPiece(btn.getAttribute("data-mkt-select-piece"));
      });
    });
    root.querySelectorAll("[data-mkt-format-chip]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var form = root.querySelector("#mkt-piece");
        if (!form) return;
        var type = form.querySelector('[name="type"]');
        if (type) type.value = btn.getAttribute("data-mkt-format-chip");
        var concept = form.querySelector('[name="concept"]');
        if (concept) {
          try {
            concept.focus();
          } catch (e) {}
        }
      });
    });

    var form = root.querySelector("#mkt-piece");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var fd = new FormData(form);
        var concept = String(fd.get("concept") || "").trim();
        if (concept.length < 8) {
          formError(form, "Contá qué necesitás comunicar.", "concept");
          return;
        }
        clearFormError(form);
        var channel = String(fd.get("channel") || "").trim();
        var criteria = String(fd.get("criteria") || "").trim();
        var campaignId = String(fd.get("campaignId") || "").trim();
        if (channel) criteria = (criteria ? criteria + "\n" : "") + "Canal: " + channel;
        if (campaignId) {
          var opt = form.querySelector('[name="campaignId"] option[value="' + campaignId + '"]');
          if (opt) criteria = (criteria ? criteria + "\n" : "") + "Campaña: " + opt.textContent;
        }
        var btn = form.querySelector('button[type="submit"]');
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/contenidos",
          {
            method: "POST",
            body: {
              concept: concept,
              criteria: criteria || undefined,
              audience: String(fd.get("audience") || "").trim() || undefined,
              keyword: String(fd.get("keyword") || "").trim() || undefined,
              type: String(fd.get("type") || "social"),
              goal: "consultas",
              tone: String(fd.get("tone") || "claro"),
              channel: channel || undefined,
            },
          },
          "Contenido generado",
          afterContenidos("Contenido generado"),
        ).then(function (data) {
          if (!data) restore();
        });
      });
    }
    root.querySelectorAll("[data-mkt-piece-question]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/contenidos",
          {
            method: "POST",
            body: {
              concept: btn.getAttribute("data-concept") || "",
              questionId: btn.getAttribute("data-mkt-piece-question") || undefined,
              questionText: btn.getAttribute("data-concept") || "",
              keyword: btn.getAttribute("data-keyword") || undefined,
              type: "article",
              goal: "consultas",
              tone: "claro",
              criteria: "Responder la consulta con claridad, sin inventar datos, e invitar a contactarse.",
            },
          },
          "Contenido generado",
          afterContenidos("Contenido generado"),
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-piece-save-approve]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-mkt-piece-save-approve");
        var pieceForm = root.querySelector('[data-mkt-piece-form="' + id + '"]');
        var body = { status: "approved" };
        if (pieceForm) {
          var fd = new FormData(pieceForm);
          body.title = String(fd.get("title") || "").trim() || undefined;
          body.body = String(fd.get("body") || "").trim() || undefined;
          body.hashtags = String(fd.get("hashtags") || "").trim() || undefined;
        }
        mut(
          "/api/marketing/contenidos/" + encodeURIComponent(id),
          { method: "PATCH", body: body },
          "Pieza actualizada",
          function () {
            refreshContenidos({
              tone: "ok",
              text: "Pieza actualizada.",
              pieceId: id,
            });
          },
        );
      });
    });
    root.querySelectorAll("[data-mkt-piece-download]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-mkt-piece-download");
        var piece = lastContenidosPieces.filter(function (p) {
          return p.id === id;
        })[0];
        var pieceForm = root.querySelector('[data-mkt-piece-form="' + id + '"]');
        var title = piece && piece.title ? piece.title : "pieza";
        var body = piece && piece.body ? piece.body : "";
        var hashtags = pieceHashtags(piece || {});
        if (pieceForm) {
          var fd = new FormData(pieceForm);
          title = String(fd.get("title") || title).trim() || title;
          body = String(fd.get("body") || body).trim() || body;
          hashtags = String(fd.get("hashtags") || hashtags).trim() || hashtags;
        }
        var text =
          brandSafe(title) +
          "\n\n" +
          brandSafe(body) +
          (hashtags ? "\n\n" + brandSafe(hashtags) : "");
        var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = String(title || "pieza")
          .toLowerCase()
          .replace(/[^a-z0-9áéíóúñ]+/gi, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 60) + ".txt";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast("Pieza descargada", "ok");
      });
    });
    root.querySelectorAll("[data-mkt-see-post]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openPostPreview(btn.getAttribute("data-mkt-see-post"));
      });
    });
    root.querySelectorAll("[data-mkt-del-piece]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!confirm("¿Eliminar esta pieza?")) return;
        mut(
          "/api/marketing/contenidos/" + encodeURIComponent(btn.getAttribute("data-mkt-del-piece")),
          { method: "DELETE" },
          "Pieza eliminada",
          function () {
            refreshContenidos({ tone: "ok", text: "Pieza eliminada." });
          },
        );
      });
    });
    applyPieceFilters();
  }

  /* ─── Difusión ─── */
  var mentionFlash = null;

  function refreshDifusion(flash) {
    if (flash) mentionFlash = flash;
    return api("/api/marketing/difusion")
      .then(function (data) {
        mount(renderDifusion(data), wireDifusion);
        var targetId = mentionFlash && mentionFlash.opportunityId;
        if (targetId) {
          var card = document.querySelector('[data-mkt-mention-card="' + targetId + '"]');
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      })
      .catch(function (err) {
        toast((err && err.message) || "No se pudo actualizar Menciones.", "err");
        throw err;
      });
  }

  function mentionConceptFromForm(root) {
    var form = root.querySelector("#mkt-menciones");
    if (!form) return {};
    var fd = new FormData(form);
    return {
      concept: String(fd.get("concept") || "").trim(),
      criteria: String(fd.get("criteria") || "").trim() || undefined,
      audience: String(fd.get("audience") || "").trim() || undefined,
      catalogItemId: String(fd.get("catalogItemId") || "").trim() || undefined,
    };
  }

  function mentionUiStatus(o) {
    var drafts = (o && o.drafts) || [];
    var hasPending = drafts.some(function (d) {
      return d && d.status === "draft";
    });
    var hasApproved = drafts.some(function (d) {
      return d && d.status === "approved";
    });
    var ed = String((o && o.editorialStatus) || "").toLowerCase();
    if (hasApproved && !hasPending) {
      return { key: "approved", label: "Aprobada", pill: "bg-emerald-100 text-emerald-800" };
    }
    if (ed === "ready") {
      return {
        key: "prepared",
        label: "Propuesta preparada",
        pill: "bg-sky-100 text-sky-800",
      };
    }
    return { key: "review", label: "Por revisar", pill: "bg-amber-100 text-amber-800" };
  }

  function mentionPendingDraft(o) {
    var drafts = (o && o.drafts) || [];
    return (
      drafts.find(function (d) {
        return d && d.id && d.status === "draft" && (d.body || d.concept || true);
      }) || null
    );
  }

  function mentionLastDraft(o) {
    if (o && o.lastPitch && (o.lastPitch.body || o.lastPitch.concept)) return o.lastPitch;
    var drafts = (o && o.drafts) || [];
    var pending = mentionPendingDraft(o);
    if (pending && (pending.body || pending.concept)) return pending;
    var approved = drafts.find(function (d) {
      return d && d.status === "approved" && (d.body || d.concept);
    });
    if (approved) return approved;
    return drafts[0] || o.lastPitch || null;
  }

  function mentionRunPill(status) {
    var s = String(status || "").toLowerCase();
    if (s === "running" || s === "queued") {
      return {
        label: "En curso",
        pill: "bg-amber-100 text-amber-800",
      };
    }
    if (s === "completed" || s === "ready") {
      return {
        label: "Completada",
        pill: "bg-emerald-100 text-emerald-800",
      };
    }
    return {
      label: STATUS_ES[s] || status || "—",
      pill: "bg-slate-100 text-slate-700",
    };
  }

  function mentionTimeLabel(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return fmtDate(iso);
    var now = new Date();
    var a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    var b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((b - a) / 86400000);
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    var clock = hh + ":" + mm;
    if (diff === 0) return "Hoy · " + clock;
    if (diff === 1) return "Ayer · " + clock;
    return fmtDate(iso) + " · " + clock;
  }

  function renderDifusion(data) {
    var opps = data.opportunities || [];
    var runs = data.runs || [];
    var catalog = data.catalog || [];
    var BTN_BLUE =
      BTN + " bg-[#2563eb] hover:bg-[#1d4ed8] text-white disabled:opacity-60 disabled:cursor-wait";
    var BTN_OUTLINE_BLUE =
      BTN + " border border-sky-300 bg-white hover:bg-sky-50 text-sky-700";
    var humanPill =
      '<span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/10 px-3 py-1.5 text-[12px] font-semibold text-slate-100 shrink-0">' +
      icon("person", 14) +
      " Revisión humana</span>";
    var humanPillNavy =
      '<span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-white shrink-0">' +
      icon("person", 14) +
      " Revisión humana</span>";

    var draftCount = opps.reduce(function (n, o) {
      return (
        n +
        ((o.drafts || []).filter(function (d) {
          return d.status === "draft";
        }).length || 0)
      );
    }, 0);

    var selectedId =
      (mentionFlash && mentionFlash.opportunityId) || (opps[0] && opps[0].id) || "";

    var flashHtml = "";
    if (mentionFlash && mentionFlash.text) {
      flashHtml =
        '<div class="rounded-2xl border px-4 py-3 text-[13px] font-semibold ' +
        (mentionFlash.tone === "err"
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800") +
        '">' +
        esc(brandSafe(mentionFlash.text)) +
        "</div>";
    }

    var catOpts = catalog
      .map(function (c) {
        return (
          '<option value="' +
          esc(c.id) +
          '">' +
          esc(brandSafe(c.name)) +
          "</option>"
        );
      })
      .join("");

    var reviewCount = 0;
    var approvedCount = 0;
    var preparedCount = 0;
    opps.forEach(function (o) {
      var ui = mentionUiStatus(o);
      if (ui.key === "review") reviewCount += 1;
      else if (ui.key === "approved") approvedCount += 1;
      else if (ui.key === "prepared") preparedCount += 1;
    });

    var listHtml = opps.length
      ? '<div class="space-y-2" id="mkt-mention-list">' +
        opps
          .map(function (o) {
            var conv = o.conversation || {};
            var title = brandSafe(o.title || conv.title || conv.domain || "Medio");
            var topic = brandSafe(conv.topic || o.topic || "Medio demo");
            var kindLabel = /directorio/i.test(topic + " " + title)
              ? "Directorio"
              : /alianza|partner/i.test(topic + " " + title)
                ? "Alianza"
                : "Medio";
            var ui = mentionUiStatus(o);
            var searchBlob = (title + " " + topic + " " + ui.label).toLowerCase();
            var selected = String(o.id) === String(selectedId);
            return (
              '<button type="button" data-act="1" data-mkt-select-mention="' +
              esc(o.id) +
              '" data-mkt-mention-card="' +
              esc(o.id) +
              '" data-mkt-filter-status="' +
              esc(ui.key) +
              '" data-mkt-mention-search="' +
              esc(searchBlob) +
              '" class="mkt-mention-row w-full text-left rounded-xl border border-slate-200 bg-white px-3 py-3 flex items-start gap-3 transition-colors ' +
              (selected ? "is-selected" : "") +
              '">' +
              '<span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
              icon("badge", 18) +
              '</span><div class="min-w-0 flex-1">' +
              '<div class="flex items-center gap-2">' +
              '<div class="text-[13px] font-bold text-slate-900 leading-snug truncate min-w-0">' +
              esc(truncate(title, 72)) +
              '</div><span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ' +
              ui.pill +
              '">' +
              esc(ui.label) +
              '</span></div><div class="mt-0.5 text-[11px] text-slate-500">Medio demo · ' +
              esc(kindLabel) +
              "</div></div>" +
              '<span class="text-slate-400 shrink-0 self-center">' +
              icon("chevron_right", 18) +
              "</span></button>"
            );
          })
          .join("") +
        "</div>"
      : emptyState("Sin medios detectados.");

    var detailHtml = opps.length
      ? opps
          .map(function (o) {
            var conv = o.conversation || {};
            var title = brandSafe(o.title || conv.title || conv.domain || "Medio");
            var topic = brandSafe(conv.topic || o.topic || "");
            var domain = brandSafe(conv.domain || o.domain || "");
            var ui = mentionUiStatus(o);
            var last = mentionLastDraft(o);
            var pending = mentionPendingDraft(o);
            var active = String(o.id) === String(selectedId);
            var conceptText = brandSafe(
              (last && last.concept) ||
                "Presentar a Empliados Logística en " + title + (topic ? " sobre " + topic : ""),
            );
            var destinoText = brandSafe(
              (last && last.criterionSummary) ||
                topic ||
                domain ||
                "Destino editorial a confirmar",
            );
            var bodyText = brandSafe(
              (last && last.body) ||
                "Todavía no hay una propuesta del agente para este medio. Generá una desde el formulario o con Generar propuesta.",
            );
            var actions = [];
            if (pending) {
              actions.push(
                '<button type="button" data-act="1" data-mkt-mention-draft="' +
                  esc(o.id) +
                  '" data-draft="' +
                  esc(pending.id) +
                  '" data-status="approved" class="' +
                  BTN_BLUE +
                  '">' +
                  icon("check", 16) +
                  " Aprobar propuesta</button>",
              );
              actions.push(
                '<button type="button" data-act="1" data-mkt-mention-draft="' +
                  esc(o.id) +
                  '" data-draft="' +
                  esc(pending.id) +
                  '" data-status="discarded" class="' +
                  BTN_OUTLINE_BLUE +
                  '">Descartar</button>',
              );
            } else {
              actions.push(
                '<button type="button" data-act="1" data-mkt-mention-pitch="' +
                  esc(o.id) +
                  '" data-fallback-concept="' +
                  esc(conceptText) +
                  '" class="' +
                  BTN_BLUE +
                  '">Generar propuesta</button>',
              );
            }
            return (
              '<div data-mkt-mention-detail="' +
              esc(o.id) +
              '" class="mkt-mention-detail space-y-4' +
              (active ? "" : " hidden") +
              '">' +
              '<div class="flex flex-wrap items-start justify-between gap-3">' +
              '<div class="flex items-start gap-3 min-w-0">' +
              '<span class="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">' +
              icon("description", 20) +
              '</span><div class="min-w-0">' +
              '<h3 class="text-[16px] font-bold text-slate-900">' +
              esc(title) +
              '</h3><p class="mt-0.5 text-[12px] text-slate-500">' +
              esc(topic || "Medio demo") +
              (domain ? " · " + esc(domain) : "") +
              "</p></div></div>" +
              '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ' +
              ui.pill +
              '">' +
              esc(ui.label) +
              "</span></div>" +
              '<div class="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 space-y-2">' +
              '<div><div class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Concepto</div><p class="mt-1 text-[13px] text-slate-800">' +
              esc(conceptText) +
              "</p></div>" +
              '<div><div class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Destino</div><p class="mt-1 text-[13px] text-slate-800">' +
              esc(destinoText) +
              "</p></div></div>" +
              '<div class="rounded-xl border border-slate-200 bg-white overflow-hidden">' +
              '<div class="px-3.5 py-2.5 border-b border-slate-100 flex items-center gap-2 text-[12px] font-semibold text-slate-700">' +
              icon("mail", 16) +
              " Borrador de contacto</div>" +
              '<pre class="whitespace-pre-wrap text-[13px] leading-6 text-slate-700 px-3.5 py-3 max-h-56 overflow-auto">' +
              esc(bodyText) +
              "</pre></div>" +
              '<div class="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">' +
              '<div class="flex flex-wrap gap-2">' +
              actions.join("") +
              "</div>" +
              '<div class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600">' +
              icon("lock", 14) +
              " Envío pendiente de conectar dominio</div></div></div>"
            );
          })
          .join("")
      : emptyState("Seleccioná un medio para ver el detalle.");

    var searchBar =
      '<div class="relative w-full">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">' +
      icon("search", 16) +
      "</span>" +
      '<input id="mkt-mention-search" type="search" class="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-[12px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="Buscar medios o propuestas..."/></div>';

    var filters =
      '<div class="flex flex-wrap gap-2" id="mkt-mention-filters">' +
      '<button type="button" data-act="1" data-filter="all" class="mkt-filter-pill is-active inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Todos (' +
      opps.length +
      ")</button>" +
      '<button type="button" data-act="1" data-filter="review" class="mkt-filter-pill inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Por revisar (' +
      reviewCount +
      ")</button>" +
      '<button type="button" data-act="1" data-filter="approved" class="mkt-filter-pill inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Aprobada (' +
      approvedCount +
      ")</button>" +
      '<button type="button" data-act="1" data-filter="prepared" class="mkt-filter-pill inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold">Propuesta preparada (' +
      preparedCount +
      ")</button></div>";

    var runsHtml = runs.length
      ? '<div class="space-y-2.5">' +
        runs
          .map(function (r) {
            var pill = mentionRunPill(r.status);
            return (
              '<article class="rounded-xl border border-slate-200 bg-white px-3.5 py-3 flex flex-wrap items-start justify-between gap-3">' +
              '<div class="min-w-0 flex-1">' +
              '<div class="flex flex-wrap items-center gap-2">' +
              '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ' +
              pill.pill +
              '">' +
              esc(pill.label) +
              '</span><span class="text-[13px] font-bold text-slate-900">' +
              esc(brandSafe(r.concept || "Consulta de menciones")) +
              "</span></div>" +
              '<p class="mt-1 text-[12px] text-slate-500">' +
              esc(
                brandSafe(
                  r.criterionSummary ||
                    (r.opportunityCount != null
                      ? r.opportunityCount + " medios detectados"
                      : "Análisis del agente"),
                ),
              ) +
              "</p></div>" +
              '<span class="text-[12px] text-slate-500 shrink-0">' +
              esc(mentionTimeLabel(r.createdAt)) +
              "</span></article>"
            );
          })
          .join("") +
        "</div>"
      : emptyState("Sin corridas.");

    var hero =
      '<div class="rounded-2xl bg-[#0f172a] text-white px-5 py-5 shadow-[0_1px_2px_rgba(15,23,42,0.08)]">' +
      '<div class="flex flex-col md:flex-row md:items-center justify-between gap-4">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      '<span class="w-12 h-12 rounded-full bg-[#2563eb] text-white flex items-center justify-center shrink-0">' +
      icon("campaign", 24) +
      "</span>" +
      '<div class="min-w-0">' +
      '<h1 class="text-[22px] md:text-[26px] font-bold tracking-tight">Menciones</h1>' +
      '<p class="mt-1 text-[13px] text-slate-300 leading-snug">Encontrá medios y directorios para dar a conocer tu operación.</p>' +
      "</div></div>" +
      humanPill +
      "</div></div>";

    var infoStrip =
      '<div class="rounded-xl border border-sky-100 bg-sky-50 px-3.5 py-2.5 text-[12px] font-semibold text-sky-800 flex items-start gap-2">' +
      icon("info", 16) +
      "<span>Las propuestas requieren revisión. No se enviarán mensajes sin aprobación y dominio conectado.</span></div>";

    return (
      '<div class="space-y-5">' +
      hero +
      opsBanner(true, null, data.workspaceName, {
        hint: "Envío de emails pendiente de conectar dominio",
      }) +
      infoStrip +
      flashHtml +
      '<div class="grid sm:grid-cols-3 gap-3">' +
      softKpiCard("Medios", opps.length, "Directorios, medios y editoriales", "badge", "blue") +
      softKpiCard("Propuestas", draftCount, "Borradores listos para revisar", "description", "amber") +
      softKpiCard("Corridas", runs.length, "Análisis del agente", "layers", "green") +
      "</div>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "sky",
        "auto_awesome",
        "Pedirle menciones al agente",
        "Definí el concepto y el destino. El agente te va a proponer medios o directorios para mencionarte.",
      ) +
      '<div class="p-4">' +
      '<form id="mkt-menciones" class="space-y-3.5" novalidate>' +
      '<div><label class="' +
      LABEL +
      '">Concepto</label><textarea name="concept" class="' +
      TEXTAREA +
      '" required minlength="8" placeholder="Ej. Presentar a Empliados Logística como operador de última milla con tracking para e-commerce"></textarea></div>' +
      '<div><label class="' +
      LABEL +
      '">Destino</label><textarea name="criteria" class="' +
      TEXTAREA +
      '" placeholder="Ej. Directorios de logística, medios especializados y alianzas e-commerce"></textarea></div>' +
      '<div class="grid sm:grid-cols-2 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Público</label><div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">' +
      icon("person", 16) +
      '</span><input name="audience" class="' +
      INPUT +
      ' pl-9" placeholder="Ej. editores de logística y e-commerce"/></div></div>' +
      '<div><label class="' +
      LABEL +
      '">Servicio</label><select name="catalogItemId" class="' +
      SELECT +
      '"><option value="">Sin servicio puntual</option>' +
      catOpts +
      "</select></div></div>" +
      formErrorSlot() +
      '<button type="submit" data-act="1" class="' +
      BTN_BLUE +
      ' h-10 px-5">' +
      icon("auto_awesome", 16) +
      " Generar propuestas</button></form></div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "navy",
        "layers",
        "Medios y propuestas",
        "Medios o directorios detectados y propuestas de contacto del agente.",
        humanPillNavy,
      ) +
      '<div class="p-4">' +
      '<div class="grid lg:grid-cols-[340px_minmax(0,1fr)] gap-4">' +
      '<div class="space-y-3">' +
      searchBar +
      filters +
      listHtml +
      '</div><div class="min-w-0" id="mkt-mention-detail-root">' +
      detailHtml +
      "</div></div></div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("navy", "schedule", "Corridas", "Historial de consultas del agente.") +
      '<div class="p-4">' +
      runsHtml +
      "</div></section></div>"
    );
  }

  function wireDifusion(root) {
    var mentionFilter = "all";
    var mentionQuery = "";

    function applyMentionFilters() {
      root.querySelectorAll(".mkt-mention-row").forEach(function (row) {
        var status = String(row.getAttribute("data-mkt-filter-status") || "");
        var blob = String(row.getAttribute("data-mkt-mention-search") || "");
        var statusOk = mentionFilter === "all" || status === mentionFilter;
        var queryOk = !mentionQuery || blob.indexOf(mentionQuery) >= 0;
        row.classList.toggle("is-filtered", !(statusOk && queryOk));
      });
    }

    function selectMention(id) {
      root.querySelectorAll(".mkt-mention-row").forEach(function (row) {
        row.classList.toggle(
          "is-selected",
          row.getAttribute("data-mkt-select-mention") === id,
        );
      });
      root.querySelectorAll(".mkt-mention-detail").forEach(function (panel) {
        panel.classList.toggle("hidden", panel.getAttribute("data-mkt-mention-detail") !== id);
      });
    }

    var search = root.querySelector("#mkt-mention-search");
    if (search) {
      search.addEventListener("input", function () {
        mentionQuery = String(search.value || "")
          .trim()
          .toLowerCase();
        applyMentionFilters();
      });
    }
    var filters = root.querySelector("#mkt-mention-filters");
    if (filters) {
      filters.querySelectorAll("[data-filter]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          mentionFilter = String(btn.getAttribute("data-filter") || "all");
          filters.querySelectorAll("[data-filter]").forEach(function (el) {
            el.classList.toggle("is-active", el === btn);
          });
          applyMentionFilters();
        });
      });
    }
    root.querySelectorAll("[data-mkt-select-mention]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectMention(btn.getAttribute("data-mkt-select-mention"));
      });
    });

    var form = root.querySelector("#mkt-menciones");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var brief = mentionConceptFromForm(root);
        if (!brief.concept || brief.concept.length < 8) {
          formError(form, "Contá el concepto de la mención.", "concept");
          return;
        }
        clearFormError(form);
        var btn = form.querySelector('button[type="submit"]');
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/difusion",
          { method: "POST", body: brief },
          "Propuestas generadas",
          function (data) {
            var run = data && data.run;
            refreshDifusion({
              tone: "ok",
              text:
                run && run.concept
                  ? "Propuestas generadas: " + brandSafe(run.concept)
                  : "Propuestas generadas",
            });
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    }
    root.querySelectorAll("[data-mkt-mention-pitch]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var brief = mentionConceptFromForm(root);
        if (!brief.concept || brief.concept.length < 8) {
          var fallback = String(btn.getAttribute("data-fallback-concept") || "").trim();
          if (fallback.length >= 8) {
            brief.concept = fallback;
            brief.criteria =
              brief.criteria ||
              "Tono profesional, sin inventar cifras, y pedir un espacio en el medio.";
          }
        }
        if (!brief.concept || brief.concept.length < 8) {
          if (form) formError(form, "Contá el concepto de la mención.", "concept");
          else toast("Contá el concepto de la mención.", "err");
          return;
        }
        var restore = setBusy(btn, "Generando…");
        mut(
          "/api/marketing/difusion/" +
            encodeURIComponent(btn.getAttribute("data-mkt-mention-pitch")) +
            "/pitch",
          { method: "POST", body: brief },
          "Propuesta generada",
          function () {
            refreshDifusion({
              tone: "ok",
              text: "Propuesta generada.",
              opportunityId: btn.getAttribute("data-mkt-mention-pitch"),
            });
          },
        ).then(function (data) {
          if (!data) restore();
        });
      });
    });
    root.querySelectorAll("[data-mkt-mention-draft]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mut(
          "/api/marketing/difusion/" +
            encodeURIComponent(btn.getAttribute("data-mkt-mention-draft")) +
            "/drafts/" +
            encodeURIComponent(btn.getAttribute("data-draft")),
          { method: "PATCH", body: { status: btn.getAttribute("data-status") } },
          "Propuesta actualizada",
          function () {
            refreshDifusion({
              tone: "ok",
              text: "Propuesta actualizada.",
              opportunityId: btn.getAttribute("data-mkt-mention-draft"),
            });
          },
        );
      });
    });
    applyMentionFilters();
  }

  /* ─── Resultados ─── */
  var analiticaFlash = null;

  var STATUS_ES = {
    en_curso: "En curso",
    solicitado: "Solicitado",
    asignado: "Asignado",
    cancelado: "Cancelado",
    finalizado: "Finalizado",
    confirmado: "Confirmado",
    pendiente_revision: "Pendiente",
    incompleto: "Incompleto",
    proposed: "Propuesta",
    approved: "Aprobada",
    active: "Activa",
    draft: "Borrador",
    published: "Publicada",
    sent: "Enviado",
    emitido: "Emitido",
    entregado: "Entregado",
    pendiente: "Pendiente",
    nuevo: "Nuevo",
    en_proceso: "En proceso",
    escalado: "Escalado",
    resuelto: "Resuelto",
    nueva: "Nueva",
    en_gestion: "En gestión",
    resuelta: "Resuelta",
  };

  function labelStatus(key) {
    return STATUS_ES[key] || String(key || "").replace(/_/g, " ");
  }

  function demoPill() {
    return (
      '<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">' +
      icon("info", 12) +
      " Datos demo</span>"
    );
  }

  function priorityPill(level) {
    var s = String(level || "").toLowerCase();
    var label = s === "alta" ? "Alta" : s === "baja" ? "Baja" : s === "media" ? "Media" : labelStatus(s);
    var cls =
      s === "alta"
        ? "bg-rose-100 text-rose-700"
        : s === "baja"
          ? "bg-sky-100 text-sky-700"
          : "bg-amber-100 text-amber-800";
    return (
      '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ' +
      cls +
      '">' +
      esc(label) +
      "</span>"
    );
  }

  function findingIcon(rec) {
    var blob = String(
      ((rec && rec.agent) || "") + " " + ((rec && rec.action) || "") + " " + ((rec && rec.route) || ""),
    ).toLowerCase();
    if (/reclamo/.test(blob)) return { ico: "headset_mic", tone: "bg-amber-50 text-amber-700" };
    if (/incidencia/.test(blob)) return { ico: "warning", tone: "bg-rose-50 text-rose-700" };
    if (/oferta|promo/.test(blob)) return { ico: "sell", tone: "bg-emerald-50 text-emerald-700" };
    if (/contenido|pieza|public/.test(blob)) return { ico: "newspaper", tone: "bg-violet-50 text-violet-700" };
    if (/email|correo/.test(blob)) return { ico: "mail", tone: "bg-sky-50 text-sky-700" };
    if (/eta|demora/.test(blob)) return { ico: "schedule", tone: "bg-sky-50 text-sky-700" };
    if (/viaje|disponib/.test(blob)) return { ico: "local_shipping", tone: "bg-emerald-50 text-emerald-700" };
    return { ico: "monitoring", tone: "bg-sky-50 text-sky-700" };
  }

  function barChart(title, hint, rows, tone) {
    rows = rows || [];
    var max = rows.reduce(function (m, r) {
      return Math.max(m, Number(r.value) || 0);
    }, 1);
    var color = tone || "bg-blue-600";
    var body = rows.length
      ? rows
          .map(function (r) {
            var value = Number(r.value) || 0;
            var pct = Math.max(value ? 6 : 0, Math.round((value / max) * 100));
            return (
              '<div class="flex items-center gap-3 text-[12px]">' +
              '<span class="w-[108px] shrink-0 text-slate-600 truncate" title="' +
              esc(brandSafe(r.label)) +
              '">' +
              esc(brandSafe(r.label)) +
              '</span><div class="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden min-w-0">' +
              '<div class="h-full rounded-full ' +
              color +
              '" style="width:' +
              pct +
              '%"></div></div>' +
              '<span class="w-8 text-right font-bold text-slate-900 shrink-0">' +
              esc(String(value)) +
              "</span></div>"
            );
          })
          .join("")
      : '<div class="text-[12px] text-slate-500">Sin datos para graficar.</div>';
    return (
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] h-full">' +
      '<div class="flex items-start justify-between gap-3 mb-4">' +
      '<h3 class="text-[15px] font-bold text-slate-900">' +
      esc(title) +
      "</h3>" +
      demoPill() +
      "</div>" +
      '<div class="space-y-2.5">' +
      body +
      "</div></section>"
    );
  }

  function opsMetricsEmpty(ops) {
    var viajes = (ops && ops.viajes) || {};
    var remitos = (ops && ops.remitos) || {};
    var reclamos = (ops && ops.reclamos) || {};
    var incidencias = (ops && ops.incidencias) || {};
    var eta = (ops && ops.eta) || {};
    var evidence = (ops && ops.evidence) || {};
    return !(
      Number(viajes.total) ||
      Number(viajes.enCurso) ||
      Number(remitos.total) ||
      Number(reclamos.abiertos) ||
      Number(incidencias.abiertas) ||
      Number(eta.conEta) ||
      Number(evidence.ok)
    );
  }

  function demoOperations() {
    return {
      viajes: {
        total: 19,
        enCurso: 9,
        byStatus: { finalizado: 4, cancelado: 2, en_curso: 9, asignado: 4 },
      },
      remitos: {
        total: 18,
        byStatus: { emitido: 7, entregado: 6, pendiente: 5 },
      },
      reclamos: { abiertos: 8, resuelto: 5 },
      incidencias: { abiertas: 15, resuelta: 6 },
      eta: { enCola: 4, conEta: 13, demorasAbiertas: 3 },
      evidence: { ok: 13, pendientes: 5 },
    };
  }

  function demoMarketingCounts(c) {
    c = c || {};
    function mapEmpty(map) {
      var keys = Object.keys(map || {});
      if (!keys.length) return true;
      return keys.every(function (k) {
        return !Number(map[k]);
      });
    }
    return {
      campaignsByStatus: mapEmpty(c.campaignsByStatus)
        ? { proposed: 3, active: 2, approved: 4 }
        : c.campaignsByStatus,
      piecesByStatus: mapEmpty(c.piecesByStatus)
        ? { draft: 5, approved: 4, published: 3 }
        : c.piecesByStatus,
      emailsByStatus: mapEmpty(c.emailsByStatus)
        ? { draft: 4, approved: 3, sent: 2 }
        : c.emailsByStatus,
    };
  }

  function movementHint(r) {
    var route = String((r && r.route) || "");
    if (/ofertas/.test(route)) return "Revisá vigencia y condiciones de las ofertas.";
    if (/email/.test(route)) return "Prepará o enviá los borradores pendientes.";
    if (/contenidos/.test(route)) return "Publicá o refiná las piezas del agente.";
    if (/visibilidad|rankear/.test(route)) return "Convertí hallazgos de Rankear en campañas.";
    if (/difusion|mencion/.test(route)) return "Avanzá propuestas de medios y alianzas.";
    if (/estrategia|campan/.test(route)) return "Aprobá o activá la próxima campaña.";
    if (String((r && r.level) || "").toLowerCase() === "alta")
      return "Prioridad alta para esta semana.";
    return "Siguiente paso sugerido por Analítica.";
  }

  function donutChart(title, hint, rows) {
    rows = (rows || []).filter(function (r) {
      return Number(r.value) > 0;
    });
    var total = rows.reduce(function (n, r) {
      return n + (Number(r.value) || 0);
    }, 0);
    var colors = ["#10b981", "#e11d48", "#2563eb", "#d97706", "#64748b", "#7c3aed"];
    var statusColor = {
      finalizado: "#10b981",
      cancelado: "#e11d48",
      en_curso: "#2563eb",
      asignado: "#d97706",
      solicitado: "#64748b",
    };
    var acc = 0;
    var stops = rows
      .map(function (r) {
        var key = String(r.key || r.label || "").toLowerCase();
        var color = statusColor[key] || colors[0];
        var start = total ? (acc / total) * 360 : 0;
        acc += Number(r.value) || 0;
        var end = total ? (acc / total) * 360 : 0;
        return color + " " + start + "deg " + end + "deg";
      })
      .join(", ");
    // rebuild with per-row colors for legend
    var colored = rows.map(function (r, i) {
      var key = String(r.key || "").toLowerCase();
      return {
        label: r.label,
        value: r.value,
        color: statusColor[key] || colors[i % colors.length],
      };
    });
    stops = "";
    acc = 0;
    colored.forEach(function (r) {
      var start = total ? (acc / total) * 360 : 0;
      acc += Number(r.value) || 0;
      var end = total ? (acc / total) * 360 : 0;
      stops += (stops ? ", " : "") + r.color + " " + start + "deg " + end + "deg";
    });
    var legend = colored
      .map(function (r) {
        return (
          '<div class="flex items-center justify-between gap-3 text-[12px]">' +
          '<span class="flex items-center gap-2 text-slate-600"><span class="h-2.5 w-2.5 rounded-full" style="background:' +
          r.color +
          '"></span>' +
          esc(brandSafe(r.label)) +
          "</span>" +
          '<span class="font-semibold text-slate-900">' +
          esc(String(r.value)) +
          "</span></div>"
        );
      })
      .join("");
    return (
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] h-full">' +
      '<div class="flex items-start justify-between gap-3 mb-4">' +
      '<h3 class="text-[15px] font-bold text-slate-900">' +
      esc(title) +
      "</h3>" +
      demoPill() +
      "</div>" +
      '<div class="flex flex-col sm:flex-row items-center gap-5">' +
      '<div class="relative h-36 w-36 shrink-0 rounded-full" style="background:conic-gradient(' +
      (stops || "#e2e8f0 0deg 360deg") +
      ')">' +
      '<div class="absolute inset-5 rounded-full bg-white flex flex-col items-center justify-center">' +
      '<div class="text-[22px] font-bold text-slate-900">' +
      esc(String(total)) +
      '</div><div class="text-[10px] uppercase tracking-wide text-slate-500">Total</div>' +
      "</div></div>" +
      '<div class="w-full space-y-2">' +
      (legend || '<div class="text-[12px] text-slate-500">Sin datos para graficar.</div>') +
      "</div></div></section>"
    );
  }

  function rowsFromMap(map) {
    return Object.keys(map || {}).map(function (k) {
      return { key: k, label: labelStatus(k), value: map[k] };
    });
  }

  function refreshResultados(flash) {
    if (flash) analiticaFlash = flash;
    return api("/api/marketing/resultados")
      .then(function (data) {
        mount(renderResultados(data), wireResultados);
      })
      .catch(function (err) {
        toast((err && err.message) || "No se pudo actualizar Analítica.", "err");
        throw err;
      });
  }

  function renderResultados(data) {
    var c = data.counts || {};
    var opsRaw = data.operations || {};
    var useDemoOps = opsMetricsEmpty(opsRaw);
    var ops = useDemoOps ? demoOperations() : opsRaw;
    var mktCounts = demoMarketingCounts(c);
    var viajes = ops.viajes || {};
    var remitos = ops.remitos || {};
    var reclamos = ops.reclamos || {};
    var incidencias = ops.incidencias || {};
    var eta = ops.eta || {};
    var evidence = ops.evidence || {};
    var recs = data.recommendations || [];
    var runs = data.runs || [];
    var latest = runs[0] || null;
    var BTN_BLUE =
      BTN + " bg-[#2563eb] hover:bg-[#1d4ed8] text-white disabled:opacity-60 disabled:cursor-wait";
    var BTN_OUTLINE_BLUE =
      BTN + " border border-sky-300 bg-white hover:bg-sky-50 text-sky-700";

    var flashHtml = "";
    if (analiticaFlash && analiticaFlash.text) {
      flashHtml =
        '<div class="rounded-2xl border px-4 py-3 text-[13px] font-semibold ' +
        (analiticaFlash.tone === "err"
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800") +
        '">' +
        esc(brandSafe(analiticaFlash.text)) +
        "</div>";
    }

    var contextoOpts =
      '<option value="operacion_marketing">Operación + Marketing</option>' +
      '<option value="empliados_marketing" selected>Empliados + Marketing</option>';

    var findingsSource =
      latest && (latest.recommendations || []).length
        ? latest.recommendations
        : recs.slice(0, 4).map(function (r) {
            return {
              agent: "analítica",
              action: truncate(brandSafe(r.text || "Hallazgo"), 48),
              reason: brandSafe(r.text || ""),
              route: r.route,
              level: r.level,
            };
          });

    var findingsHtml = findingsSource.length
      ? '<div class="grid md:grid-cols-2 gap-3">' +
        findingsSource
          .slice(0, 4)
          .map(function (r) {
            var ico = findingIcon(r);
            var level =
              r.level ||
              (/alta|incidencia|reclamo/i.test(
                String(r.action || "") + String(r.reason || ""),
              )
                ? "alta"
                : "media");
            return (
              '<article class="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3">' +
              '<span class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ' +
              ico.tone +
              '">' +
              icon(ico.ico, 18) +
              '</span><div class="min-w-0 flex-1">' +
              '<h4 class="text-[13px] font-bold text-slate-900">' +
              esc(brandSafe(r.action || r.agent || "Hallazgo")) +
              '</h4><p class="mt-1 text-[12px] text-slate-600 leading-snug">' +
              esc(brandSafe(truncate(r.reason || "", 120))) +
              '</p></div><div class="flex items-center gap-2 shrink-0 self-start">' +
              priorityPill(level) +
              (r.route
                ? '<button type="button" data-act="1" data-mkt-go="' +
                  esc(r.route) +
                  '" class="' +
                  BTN_OUTLINE_BLUE +
                  ' h-8 px-2.5 text-[11px] whitespace-nowrap">Abrir →</button>'
                : "") +
              "</div></article>"
            );
          })
          .join("") +
        "</div>"
      : "";

    var analysisHtml = latest
      ? '<div class="space-y-4">' +
        '<h3 class="text-[18px] font-bold text-slate-900">' +
        esc(brandSafe(latest.title || latest.concept || "Último análisis")) +
        "</h3>" +
        '<div class="flex flex-wrap gap-2">' +
        '<span class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">Concepto · ' +
        esc(brandSafe(truncate(latest.concept || "", 60))) +
        "</span>" +
        '<span class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">Criterio · ' +
        esc(brandSafe(truncate(latest.criterionSummary || "", 70))) +
        "</span></div>" +
        '<p class="text-[13px] leading-6 text-slate-700">' +
        esc(brandSafe(latest.diagnosis || "")) +
        "</p>" +
        findingsHtml +
        "</div>"
      : emptyState("Todavía no hay un análisis. Pedile a Analítica un concepto y un criterio.");

    var recHtml = recs.length
      ? '<div class="space-y-2.5">' +
        recs
          .map(function (r) {
            return (
              '<article class="rounded-xl border border-slate-200 bg-white px-3.5 py-3 flex flex-wrap items-center gap-3">' +
              priorityPill(r.level) +
              '<span class="hidden sm:block w-px h-8 bg-slate-200 shrink-0" aria-hidden="true"></span>' +
              '<div class="min-w-0 flex-1">' +
              '<div class="text-[13px] font-bold text-slate-900">' +
              esc(brandSafe(truncate(r.text || "Movimiento", 56))) +
              '</div><p class="mt-0.5 text-[12px] text-slate-500">' +
              esc(movementHint(r)) +
              "</p></div>" +
              (r.route
                ? '<button type="button" data-act="1" data-mkt-go="' +
                  esc(r.route) +
                  '" class="' +
                  BTN_OUTLINE_BLUE +
                  ' shrink-0">Abrir →</button>'
                : "") +
              "</article>"
            );
          })
          .join("") +
        "</div>"
      : emptyState("Sin recomendaciones.");

    var heroMetrics = [
      { label: "Viajes", value: viajes.total },
      { label: "En curso", value: viajes.enCurso },
      { label: "Remitos", value: remitos.total },
      { label: "Reclamos abiertos", value: reclamos.abiertos },
      { label: "Incidencias", value: incidencias.abiertas },
      { label: "Conectividad", value: evidence.ok != null ? evidence.ok : eta.conEta },
    ];

    var hero =
      '<section class="rounded-2xl bg-[#0f172a] text-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.08)]">' +
      '<div class="grid lg:grid-cols-[1.1fr_1fr] gap-0">' +
      '<div class="p-5 lg:p-6">' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<div class="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Operación + Marketing</div>' +
      (useDemoOps ? demoPill() : "") +
      "</div>" +
      '<h2 class="mt-2 text-[24px] md:text-[28px] font-bold tracking-tight">Tablero con datos del sistema</h2>' +
      '<p class="mt-2 text-[13px] text-slate-300 max-w-xl leading-snug">' +
      (useDemoOps
        ? "Mostramos datos de demostración mientras la operación no reporta actividad."
        : "Una lectura integrada de viajes, documentos y acciones comerciales.") +
      "</p></div>" +
      '<div class="p-5 lg:p-6 lg:border-l border-white/10">' +
      '<div class="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4">' +
      heroMetrics
        .map(function (m) {
          return (
            '<div class="min-w-0">' +
            '<div class="text-[10px] uppercase tracking-wide text-slate-400">' +
            esc(m.label) +
            '</div><div class="mt-1 text-[22px] font-bold tracking-tight">' +
            esc(String(m.value == null ? "—" : m.value)) +
            "</div></div>"
          );
        })
        .join("") +
      "</div></div></div></section>";

    var pageHead =
      '<div class="flex flex-col md:flex-row md:items-center justify-between gap-3">' +
      '<div class="flex items-start gap-3 min-w-0">' +
      '<span class="w-11 h-11 rounded-xl bg-[#2563eb] text-white flex items-center justify-center shrink-0">' +
      icon("bar_chart", 22) +
      '</span><div class="min-w-0">' +
      '<h1 class="text-[22px] md:text-[26px] font-bold tracking-tight text-slate-900">Analítica</h1>' +
      '<p class="mt-1 text-[13px] text-slate-500 leading-snug">Conectá tu operación y tu marketing para decidir el próximo paso.</p>' +
      "</div></div>" +
      demoPill() +
      "</div>";

    return (
      '<div class="space-y-5">' +
      pageHead +
      flashHtml +
      hero +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead(
        "sky",
        "chat",
        "Pedirle un análisis a Analítica",
        "Describí un concepto y un criterio. Elegí un público y el contexto para obtener un análisis integrado.",
      ) +
      '<div class="p-4">' +
      '<form id="mkt-analitica" class="space-y-3.5" novalidate>' +
      '<div><label class="' +
      LABEL +
      '">Concepto</label><textarea name="concept" class="' +
      TEXTAREA +
      '" required minlength="8" placeholder="Ej. ¿La operación sostiene la promesa de última milla?"></textarea></div>' +
      '<div><label class="' +
      LABEL +
      '">Criterio</label><textarea name="criteria" class="' +
      TEXTAREA +
      '" placeholder="Ej. Considerando viajes, remitos, reclamos y acciones comerciales."></textarea></div>' +
      '<div class="grid sm:grid-cols-2 gap-3">' +
      '<div><label class="' +
      LABEL +
      '">Público</label><input name="audience" class="' +
      INPUT +
      '" placeholder="Ej. Operación, Comercial, Marketing"/></div>' +
      '<div><label class="' +
      LABEL +
      '">Contexto</label><select name="contexto" class="' +
      SELECT +
      '">' +
      contextoOpts +
      "</select></div></div>" +
      formErrorSlot() +
      '<button type="submit" data-act="1" class="' +
      BTN_BLUE +
      ' h-10 px-5">' +
      icon("auto_awesome", 16) +
      " Generar análisis</button></form></div></section>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("navy", "monitoring", "Último análisis", "", demoPill()) +
      '<div class="p-4">' +
      analysisHtml +
      "</div></section>" +
      '<div class="grid lg:grid-cols-2 gap-3">' +
      donutChart("Viajes por estado", "", rowsFromMap(viajes.byStatus)) +
      barChart("Remitos por estado", "", rowsFromMap(remitos.byStatus), "bg-emerald-600") +
      barChart(
        "Reclamos e incidencias",
        "",
        [
          { label: "Reclamos abiertos", value: reclamos.abiertos || 0 },
          { label: "Reclamos cerrados", value: reclamos.resuelto || 0 },
          { label: "Incidencias abiertas", value: incidencias.abiertas || 0 },
          { label: "Incidencias resueltas", value: incidencias.resuelta || 0 },
        ],
        "bg-amber-500",
      ) +
      barChart(
        "ETA y evidencias",
        "",
        [
          { label: "Estado ETA", value: eta.enCola || 0 },
          { label: "Con ETA", value: eta.conEta || 0 },
          { label: "Desactualizadas", value: eta.demorasAbiertas || 0 },
          { label: "POD OK", value: evidence.ok || 0 },
          { label: "POD pendientes", value: evidence.pendientes || 0 },
        ],
        "bg-blue-600",
      ) +
      "</div>" +
      '<div class="grid lg:grid-cols-3 gap-3">' +
      barChart(
        "Campañas por estado",
        "",
        rowsFromMap(mktCounts.campaignsByStatus),
        "bg-blue-600",
      ) +
      barChart("Piezas por estado", "", rowsFromMap(mktCounts.piecesByStatus), "bg-violet-600") +
      barChart("Emails por estado", "", rowsFromMap(mktCounts.emailsByStatus), "bg-slate-800") +
      "</div>" +
      '<section class="mkt-card rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">' +
      sectionHead("navy", "bolt", "Próximos movimientos", "") +
      '<div class="p-4">' +
      recHtml +
      "</div></section></div>"
    );
  }

  function wireResultados(root) {
    var form = root.querySelector("#mkt-analitica");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var concept = String((form.concept && form.concept.value) || "").trim();
      if (concept.length < 8) {
        formError(form, "Contá el concepto del análisis.", "concept");
        return;
      }
      clearFormError(form);
      var criteria = String((form.criteria && form.criteria.value) || "").trim();
      var contexto = String((form.contexto && form.contexto.value) || "").trim();
      var contextoLabel =
        contexto === "empliados_marketing"
          ? "Empliados + Marketing"
          : contexto === "operacion_marketing"
            ? "Operación + Marketing"
            : "";
      if (contextoLabel) {
        criteria = (criteria ? criteria + "\n" : "") + "Contexto: " + contextoLabel;
      }
      var btn = form.querySelector('button[type="submit"]');
      var restore = setBusy(btn, "Generando…");
      mut(
        "/api/marketing/resultados",
        {
          method: "POST",
          body: {
            concept: concept,
            criteria: criteria || undefined,
            audience: String((form.audience && form.audience.value) || "").trim() || undefined,
            goal: "visibilidad",
          },
        },
        "Análisis generado",
        function (data) {
          var run = data && data.run;
          refreshResultados({
            tone: "ok",
            text:
              run && run.concept
                ? "Análisis listo: " + brandSafe(run.concept)
                : "Análisis listo",
          });
        },
      ).then(function (data) {
        if (!data) restore();
      });
    });
  }

  function wireNav(root) {
    root.querySelectorAll("[data-mkt-go]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        go(btn.getAttribute("data-mkt-go"));
      });
    });
  }

  function mount(html, wireFn) {
    var main = document.querySelector("main");
    if (!main) {
      toast("No se encontró <main>", "err");
      return;
    }
    main.innerHTML = html;
    prepareMarketingForms(main);
    wireNav(main);
    if (typeof wireFn === "function") wireFn(main);
  }

  function boot() {
    applyMarketingChrome();
    var key = pageKey();
    var main = document.querySelector("main");
    if (main) {
      main.innerHTML =
        '<div class="flex items-center justify-center py-20 text-[13px] font-semibold text-slate-500">' +
        icon("progress_activity", 20) +
        ' <span class="ml-2">Cargando Marketing…</span></div>';
    }

    if (key === "dashboard") {
      api("/api/marketing/overview")
        .then(function (data) {
          mount(renderDashboard(data), wireDashboard);
        })
        .catch(errorMain);
      return;
    }

    if (key === "estrategia") {
      refreshEstrategia()
        .catch(errorMain);
      return;
    }

    if (key === "email") {
      refreshEmail()
        .catch(errorMain);
      return;
    }

    if (key === "ofertas") {
      refreshOfertas().catch(errorMain);
      return;
    }

    if (key === "visibilidad") {
      refreshVisibilidad().catch(errorMain);
      return;
    }

    if (key === "contenidos") {
      refreshContenidos().catch(errorMain);
      return;
    }

    if (key === "difusion") {
      refreshDifusion().catch(errorMain);
      return;
    }

    if (key === "resultados") {
      refreshResultados().catch(errorMain);
      return;
    }

    errorMain(new Error("Página de Marketing desconocida."));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
