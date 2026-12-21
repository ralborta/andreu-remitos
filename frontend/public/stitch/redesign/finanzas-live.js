/**
 * Finanzas Stitch — 100% operable con datos de prueba (API demo + estado local).
 * Menú ⋮, detalle, filtros, búsqueda, comunicar/conciliar/cobrar/pagar en modo demo.
 */
(function () {
  var STORE_KEY = "emp-finanzas-demo-v1";
  var filter = "todas";
  var query = "";
  var live = false;
  var apiRows = [];
  var cobros = [];
  var selectedId = null;
  var selectedClienteKey = null;
  var menuEl = null;
  var drawerEl = null;
  var fichaEl = null;
  var programarEl = null;
  var programarIds = [];
  var cargarEl = null;
  var cargarBusy = false;
  var importarEl = null;
  var importarBusy = false;
  /** Estado del aviso de pasarela / match en Conciliación. */
  var pasarelaMatch = null;

  function fold(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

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
    if (file.indexOf("finanzas-clientes") === 0 || p.indexOf("/finanzas/clientes") === 0) return "clientes";
    if (file.indexOf("finanzas-facturas-cobro") === 0 || p.indexOf("/finanzas/facturas/cobro") === 0) return "facturas-cobro";
    if (file.indexOf("finanzas-facturas") === 0 || p.indexOf("/finanzas/facturas/pagos") === 0) return "facturas";
    if (file.indexOf("finanzas-cobranza") === 0 || p.indexOf("/cobranzas") >= 0) return "cobranza";
    if (file.indexOf("finanzas-conciliacion") === 0 || p.indexOf("/conciliacion") >= 0) return "conciliacion";
    if (file.indexOf("finanzas-comunicacion") === 0 || p.indexOf("/comunicacion") >= 0) return "comunicacion";
    return "dashboard";
  }

  function isFacturasList() {
    var k = pageKey();
    return k === "facturas" || k === "facturas-cobro";
  }

  function loadStore() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {};
    } catch (e) {
      return {};
    }
  }

  function saveStore(st) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(st || {}));
    } catch (e) {}
  }

  function patchLocal(id, patch) {
    var st = loadStore();
    st.facturas = st.facturas || {};
    st.facturas[id] = Object.assign({}, st.facturas[id] || {}, patch || {}, { updated_at: new Date().toISOString() });
    saveStore(st);
    return st.facturas[id];
  }

  function localOf(row) {
    var st = loadStore();
    return Object.assign({}, row || {}, (st.facturas && st.facturas[row && row.id]) || {});
  }

  function toast(msg, tone) {
    var el = document.getElementById("emp-fin-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "emp-fin-toast";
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
    }, 3400);
  }

  function money(n) {
    var v = Number(n);
    if (!Number.isFinite(v)) return "—";
    try {
      return v.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
    } catch (_) {
      return "$ " + String(Math.round(v));
    }
  }

  function moneyFine(n) {
    var v = Number(n);
    if (!Number.isFinite(v)) return "—";
    try {
      return v.toLocaleString("es-AR", {
        style: "currency",
        currency: "ARS",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    } catch (_) {
      return "$ " + v.toFixed(2);
    }
  }

  function parseMoneyAR(s) {
    var t = String(s || "").replace(/[^\d.,-]/g, "").trim();
    if (!t) return NaN;
    if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", ".");
    return Number(t);
  }

  function formatMoneyAR(n) {
    var v = Number(n);
    if (!Number.isFinite(v)) return "";
    return v.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function extractFacturaNumero(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    var part = s.split(/[·•|]/)[0] || s;
    return part.replace(/\s+/g, " ").trim();
  }

  function api(path, opts) {
    opts = opts || {};
    var init = { method: opts.method || "GET", credentials: "include" };
    if (opts.body instanceof FormData) {
      init.body = opts.body;
      // Dejar que el browser setee multipart boundary.
    } else if (opts.body) {
      init.headers = { "Content-Type": "application/json" };
      init.body = opts.body;
    }
    return fetch("/backend" + path, init).then(function (r) {
      return r
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          if (!r.ok) {
            var err = new Error((data && (data.error || data.message)) || "HTTP " + r.status);
            err.status = r.status;
            throw err;
          }
          return data;
        });
    });
  }

  function saldo(row) {
    return Math.max(0, Number(row.monto || 0) - Number(row.monto_aplicado || 0));
  }

  function estadoFactura(row) {
    row = localOf(row);
    if (row.demo_flag === "discrepancia") return { key: "discrepancias", label: "Discrepancia", cls: "bg-amber-50 text-amber-800 border-amber-200" };
    if (row.demo_flag === "observada") return { key: "pendientes", label: "Observada", cls: "bg-slate-100 text-slate-700 border-slate-200" };
    var s = saldo(row);
    var aplicado = Number(row.monto_aplicado || 0);
    // Al día / Pagada = sin saldo (no confundir con “aún no vence”)
    if (s <= 0.009 || row.estado === "saldada" || row.demo_pagada) {
      return {
        key: "al_dia",
        label: row.tipo === "pagar" ? "Pagada" : "Al día",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    }
    var vto = row.fecha_vto ? new Date(row.fecha_vto) : null;
    var now = new Date();
    var vencida = vto && !isNaN(vto) && vto < now;
    // Parcial: cobro/pago imputado pero sigue con saldo
    if (aplicado > 0.009 || row.demo_comunicada) {
      return {
        key: "en_gestion",
        label: row.demo_comunicada && aplicado <= 0.009 ? "En gestión" : "Parcial",
        cls: "bg-blue-50 text-blue-700 border-blue-200",
      };
    }
    if (vencida) return { key: "vencidas", label: "Vencida", cls: "bg-red-50 text-red-700 border-red-200" };
    // Con saldo y no vencida → por vencer (corriente)
    return { key: "por_vencer", label: "Por vencer", cls: "bg-amber-50 text-amber-800 border-amber-200" };
  }

  function findRow(id) {
    for (var i = 0; i < apiRows.length; i++) if (apiRows[i].id === id) return localOf(apiRows[i]);
    return null;
  }

  function clienteKeyOf(row) {
    if (!row) return "";
    if (row._cliente_key) return row._cliente_key;
    var cuit = String(row.cuit || row.cuit_emisor || "").replace(/\D/g, "");
    var rz = String(row.razon_social || "").trim();
    return cuit || fold(rz) || String(row.id || "");
  }

  function rowsOfCliente(key) {
    var k = String(key || "");
    if (!k) return [];
    return apiRows
      .map(localOf)
      .filter(function (r) {
        return clienteKeyOf(r) === k;
      });
  }

  function buildClienteProfile(keyOrRow) {
    var key = typeof keyOrRow === "string" ? keyOrRow : clienteKeyOf(keyOrRow);
    var rows = rowsOfCliente(key);
    if (!rows.length && keyOrRow && typeof keyOrRow === "object") {
      rows = [localOf(keyOrRow)];
      key = clienteKeyOf(rows[0]);
    }
    var first = rows[0] || {};
    var saldoTotal = 0;
    var abiertas = 0;
    var vencidas = 0;
    var aplicadas = 0;
    var facturado = 0;
    var ultimoPago = null;
    var plazos = [];
    var timeline = [];
    var today = new Date();
    rows.forEach(function (r) {
      var s = saldo(r);
      var monto = Number(r.monto || 0);
      var aplicado = Number(r.monto_aplicado || 0);
      facturado += monto;
      aplicadas += aplicado;
      saldoTotal += s;
      if (s > 0.009) abiertas += 1;
      var vto = r.fecha_vto ? new Date(r.fecha_vto) : null;
      if (s > 0.009 && vto && !isNaN(vto) && vto < today) vencidas += 1;
      if (vto && r.fecha) {
        var em = new Date(r.fecha);
        if (!isNaN(em) && !isNaN(vto)) plazos.push(Math.round((vto - em) / 86400000));
      }
      if (aplicado > 0) {
        var payAt = r.updated_at || r.fecha;
        if (payAt && (!ultimoPago || payAt > ultimoPago)) ultimoPago = payAt;
      }
      (r.pasos || []).forEach(function (p) {
        timeline.push({
          at: p.at || r.updated_at || r.fecha || "",
          label: p.label || "Evento",
          agente: p.agente || "",
          canal: p.canal || "",
          factura: r.numero || r.id,
          factura_id: r.id,
        });
      });
    });
    timeline.sort(function (a, b) {
      return String(b.at).localeCompare(String(a.at));
    });
    var plazoMedio =
      plazos.length > 0
        ? Math.round(plazos.reduce(function (a, b) {
            return a + b;
          }, 0) / plazos.length)
        : 30;
    var criticidad = vencidas >= 2 || saldoTotal > 1000000 ? "ALTA" : vencidas >= 1 || abiertas >= 2 ? "MEDIA" : "BAJA";
    return {
      key: key,
      razon_social: first.razon_social || "Cliente",
      cuit: first.cuit || first.cuit_emisor || "—",
      telefono: first.telefono || "",
      email: first.email || "",
      facturas: rows,
      metrics: {
        saldoPendiente: saldoTotal,
        facturado: facturado,
        aplicado: aplicadas,
        facturasTotal: rows.length,
        facturasAbiertas: abiertas,
        facturasVencidas: vencidas,
        plazoMedio: plazoMedio,
        ultimoPagoAt: ultimoPago,
        criticidad: criticidad,
      },
      timeline: timeline.slice(0, 20),
    };
  }

  function buildAiAnalisis(profile, mode) {
    var m = profile.metrics || {};
    var pagar = mode === "proveedor";
    var nombre = profile.razon_social || (pagar ? "El proveedor" : "El cliente");
    var keyPoints = [];
    var nextSteps = [];
    var sentiment = "neutral";
    var summary = "";
    if (m.facturasVencidas > 0) {
      sentiment = "negative";
      summary = pagar
        ? nombre +
          " tiene " +
          money(m.saldoPendiente) +
          " pendientes de pago, con " +
          m.facturasVencidas +
          " factura(s) vencida(s). Criticidad " +
          String(m.criticidad || "MEDIA").toLowerCase() +
          ": priorizar autorización de pago o renegociar fecha con el proveedor."
        : nombre +
          " concentra " +
          money(m.saldoPendiente) +
          " de saldo abierto, con " +
          m.facturasVencidas +
          " factura(s) vencida(s) sobre " +
          m.facturasAbiertas +
          " abierta(s). El riesgo de mora es " +
          String(m.criticidad || "MEDIA").toLowerCase() +
          "; conviene priorizar gestión comercial y acordar fecha cierta de pago.";
      keyPoints.push(m.facturasVencidas + " factura(s) en mora · saldo " + money(m.saldoPendiente));
      keyPoints.push("Plazo contractual medio ≈ " + m.plazoMedio + " días");
      if (profile.timeline && profile.timeline.length) {
        keyPoints.push("Última gestión: " + (profile.timeline[0].label || "sin detalle"));
      } else {
        keyPoints.push("Sin gestiones recientes registradas en el timeline");
      }
      if (pagar) {
        nextSteps.push("Autorizar pago de las facturas vencidas o pedir prórroga formal");
        nextSteps.push("Conciliar con extracto / OC-remito antes de liberar fondos");
        nextSteps.push("Avisar a mesa de pagos el impacto de caja de esta semana");
      } else {
        nextSteps.push("Contactar hoy por WhatsApp/email con detalle de facturas vencidas");
        nextSteps.push("Pedir promesa de pago con fecha y canal (transferencia / DEBIN)");
        nextSteps.push("Si no hay respuesta en 48 hs, escalar a intimación formal");
      }
    } else if (m.facturasAbiertas > 0) {
      sentiment = "neutral";
      summary = pagar
        ? nombre +
          " tiene " +
          m.facturasAbiertas +
          " factura(s) a pagar por " +
          money(m.saldoPendiente) +
          ", dentro de plazo. Programar autorización antes del vencimiento para evitar mora con el proveedor."
        : nombre +
          " tiene " +
          m.facturasAbiertas +
          " factura(s) abierta(s) por " +
          money(m.saldoPendiente) +
          ", todavía dentro de plazo. Cartera sana si se anticipa el recordatorio antes del vencimiento.";
      keyPoints.push("Saldo corriente " + money(m.saldoPendiente) + " · sin mora detectada");
      keyPoints.push((pagar ? "Plazo medio de pago ≈ " : "Plazo medio de cobro ≈ ") + m.plazoMedio + " días");
      keyPoints.push("Aplicado acumulado " + money(m.aplicado) + " de " + money(m.facturado));
      if (pagar) {
        nextSteps.push("Agendar autorización 2–3 días antes del vencimiento");
        nextSteps.push("Validar matching con remito/OC y retenciones");
        nextSteps.push("Confirmar CBU / medio de pago del proveedor");
      } else {
        nextSteps.push("Programar recordatorio suave 3–5 días antes del vencimiento");
        nextSteps.push("Confirmar contacto de cuentas a pagar actualizado");
        nextSteps.push("Ofrecer link DEBIN si el monto es operativo de un solo pago");
      }
    } else {
      sentiment = "positive";
      summary = pagar
        ? nombre +
          " no tiene saldo pendiente a pagar en la demo. Relación al día; monitorear próximas cargas OCR/AFIP."
        : nombre +
          " figura al día: no hay saldo pendiente en la cartera demo. Mantener relación comercial y monitorear nuevas emisiones.";
      keyPoints.push("Sin facturas abiertas en este momento");
      keyPoints.push("Histórico " + money(m.facturado));
      nextSteps.push(pagar ? "Mantener seguimiento pasivo de nuevas facturas del proveedor" : "Archivar gestiones abiertas y dejar seguimiento pasivo");
      nextSteps.push(pagar ? "Revisar al ingresar la próxima factura OCR" : "Revisar al emitir la próxima factura del cliente");
    }
    return {
      summary: summary,
      keyPoints: keyPoints,
      nextSteps: nextSteps,
      sentiment: sentiment,
      generatedAt: new Date().toISOString(),
    };
  }

  function criticidadBadge(c) {
    var map = {
      ALTA: "bg-rose-50 text-rose-700 border-rose-200",
      MEDIA: "bg-amber-50 text-amber-700 border-amber-200",
      BAJA: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
    return map[c] || "bg-slate-50 text-slate-700 border-slate-200";
  }

  function fmtDate(v, withTime) {
    if (!v) return "—";
    var d = new Date(v);
    if (isNaN(d)) return String(v).slice(0, 10);
    try {
      return d.toLocaleString("es-AR", withTime ? undefined : { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (_) {
      return String(v).slice(0, withTime ? 16 : 10);
    }
  }

  function rowFromEl(el) {
    var tr = el && el.closest ? el.closest("tr[data-emp-fin-cliente], tr[data-emp-fin-id], tr") : null;
    if (!tr) return null;
    var ck = tr.getAttribute("data-emp-fin-cliente");
    if (ck) {
      var prof = buildClienteProfile(ck);
      return Object.assign({}, prof.facturas[0] || {}, {
        _cliente_key: ck,
        razon_social: prof.razon_social,
        cuit: prof.cuit,
        id: (prof.facturas[0] && prof.facturas[0].id) || ck,
      });
    }
    var id = tr.getAttribute("data-emp-fin-id");
    if (id) return findRow(id);
    return {
      id: null,
      numero: ((tr.querySelector("td:nth-child(2)") || {}).textContent || "").replace(/\s+/g, " ").trim(),
      razon_social: ((tr.querySelector("td:nth-child(3)") || {}).textContent || "").replace(/\s+/g, " ").trim(),
      _tr: tr,
    };
  }

  function closeMenu() {
    if (menuEl) menuEl.classList.add("hidden");
  }

  function ensureMenu() {
    if (menuEl) return menuEl;
    menuEl = document.createElement("div");
    menuEl.id = "emp-fin-menu";
    menuEl.className = "hidden fixed z-[10040] w-56 rounded-xl border border-slate-200 bg-white shadow-xl py-1 overflow-hidden";
    menuEl.setAttribute("role", "menu");
    document.body.appendChild(menuEl);
    return menuEl;
  }

  function openMenu(anchor, row) {
    var menu = ensureMenu();
    selectedId = row && row.id ? row.id : null;
    var key = pageKey();
    var items = [];
    if (key === "facturas") {
      items = [
        { id: "ficha_proveedor", label: "Ver proveedor / historial" },
        { id: "pagar", label: "Pagar / Autorizar (demo)" },
        { id: "export_row", label: "Copiar N° factura" },
        { id: "ir_conciliacion", label: "Ir a conciliación" },
      ];
    } else if (key === "facturas-cobro") {
      items = [
        { id: "detalle", label: "Ver cliente / historial" },
        { id: "cobrar", label: "Registrar cobro (demo)" },
        { id: "comunicar", label: "Comunicar" },
        { id: "export_row", label: "Copiar N° factura" },
        { id: "ir_conciliacion", label: "Ir a conciliación" },
      ];
    } else if (key === "clientes") {
      items = [
        { id: "detalle", label: "Ver cliente" },
        { id: "ver_cobranza", label: "Ver cobranza" },
        { id: "comunicar", label: "Comunicar" },
        { id: "export_row", label: "Copiar razón social" },
      ];
    } else if (key === "cobranza") {
      items = [
        { id: "detalle", label: "Ver cliente / historial IA" },
        { id: "cobrar", label: "Registrar cobro (demo)" },
        { id: "comunicar", label: "Comunicar / WhatsApp" },
        { id: "ir_conciliacion", label: "Ir a conciliación" },
        { id: "export_row", label: "Copiar N° factura" },
      ];
    } else if (key === "conciliacion") {
      items = [
        { id: "detalle", label: "Ver movimiento" },
        { id: "conciliar", label: "Conciliar (demo)" },
        { id: "discrepancia", label: "Marcar discrepancia" },
        { id: "comunicar", label: "Avisar a cobranza" },
      ];
    } else {
      items = [
        { id: "detalle", label: "Ver detalle" },
        { id: "cobrar", label: "Registrar cobro (demo)" },
        { id: "comunicar", label: "Comunicar / WhatsApp" },
        { id: "ir_conciliacion", label: "Ir a conciliación" },
        { id: "export_row", label: "Copiar N° factura" },
      ];
    }
    menu.innerHTML = items
      .map(function (it) {
        return (
          '<button type="button" role="menuitem" data-emp-fin-menu-act="' +
          esc(it.id) +
          '" class="w-full text-left px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">' +
          esc(it.label) +
          "</button>"
        );
      })
      .join("");
    menu.querySelectorAll("[data-emp-fin-menu-act]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var act = btn.getAttribute("data-emp-fin-menu-act");
        closeMenu();
        handleAction(act, anchor, row);
      });
    });
    var rect = anchor.getBoundingClientRect();
    menu.classList.remove("hidden");
    var top = rect.bottom + 6;
    var left = Math.min(window.innerWidth - 240, Math.max(8, rect.right - 224));
    if (top + 220 > window.innerHeight) top = Math.max(8, rect.top - 220);
    menu.style.top = top + "px";
    menu.style.left = left + "px";
  }

  function ensureDrawer() {
    if (drawerEl) return drawerEl;
    drawerEl = document.createElement("div");
    drawerEl.id = "emp-fin-drawer";
    drawerEl.className = "hidden fixed inset-0 z-[10030]";
    drawerEl.innerHTML =
      '<div data-emp-fin-drawer-bg class="absolute inset-0 bg-slate-900/30"></div>' +
      '<aside class="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col">' +
      '<div class="flex items-center justify-between px-5 py-4 border-b border-slate-100">' +
      '<div><p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Detalle</p>' +
      '<h2 class="text-base font-extrabold text-slate-900" data-emp-fin-drawer-title>—</h2></div>' +
      '<button type="button" data-emp-fin-drawer-close class="p-2 rounded-lg hover:bg-slate-100 text-slate-500"><span class="material-symbols-outlined text-[20px]">close</span></button>' +
      "</div>" +
      '<div class="flex-1 overflow-y-auto px-5 py-4 space-y-3 text-sm" data-emp-fin-drawer-body></div>' +
      '<div class="border-t border-slate-100 p-4 flex flex-wrap gap-2" data-emp-fin-drawer-actions></div>' +
      "</aside>";
    document.body.appendChild(drawerEl);
    drawerEl.querySelector("[data-emp-fin-drawer-bg]").addEventListener("click", closeDrawer);
    drawerEl.querySelector("[data-emp-fin-drawer-close]").addEventListener("click", closeDrawer);
    return drawerEl;
  }

  function closeDrawer() {
    if (drawerEl) drawerEl.classList.add("hidden");
  }

  function closeFicha() {
    if (fichaEl) fichaEl.classList.add("hidden");
    selectedClienteKey = null;
  }

  function ensureFicha() {
    if (fichaEl) return fichaEl;
    fichaEl = document.createElement("div");
    fichaEl.id = "emp-fin-ficha";
    fichaEl.className = "hidden fixed inset-0 z-[10035]";
    fichaEl.innerHTML =
      '<div data-emp-fin-ficha-bg class="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"></div>' +
      '<aside class="absolute right-0 top-0 h-full w-full max-w-3xl bg-[#f8f9ff] shadow-2xl border-l border-slate-200 flex flex-col">' +
      '<div class="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-white">' +
      '<div class="min-w-0">' +
      '<button type="button" data-emp-fin-ficha-back class="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 mb-1">' +
      '<span class="material-symbols-outlined text-[16px]">arrow_back</span> Volver</button>' +
      '<p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400" data-emp-fin-ficha-eyebrow>Historia clínica</p>' +
      '<h2 class="text-lg font-extrabold text-slate-900 truncate" data-emp-fin-ficha-title>—</h2>' +
      '<p class="text-xs text-slate-500 mt-0.5" data-emp-fin-ficha-sub></p>' +
      "</div>" +
      '<div class="flex items-center gap-2 shrink-0">' +
      '<span data-emp-fin-ficha-crit class="inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border"></span>' +
      '<button type="button" data-emp-fin-ficha-close class="p-2 rounded-lg hover:bg-slate-100 text-slate-500" aria-label="Cerrar">' +
      '<span class="material-symbols-outlined text-[20px]">close</span></button>' +
      "</div></div>" +
      '<div class="flex-1 overflow-y-auto px-5 py-4 space-y-4" data-emp-fin-ficha-body></div>' +
      '<div class="border-t border-slate-200 bg-white p-4 flex flex-wrap gap-2" data-emp-fin-ficha-actions></div>' +
      "</aside>";
    document.body.appendChild(fichaEl);
    fichaEl.querySelector("[data-emp-fin-ficha-bg]").addEventListener("click", closeFicha);
    fichaEl.querySelector("[data-emp-fin-ficha-close]").addEventListener("click", closeFicha);
    fichaEl.querySelector("[data-emp-fin-ficha-back]").addEventListener("click", closeFicha);
    return fichaEl;
  }

  function openClienteFicha(keyOrRow) {
    openCuentaFicha(keyOrRow, "cliente");
  }

  function openProveedorFicha(keyOrRow) {
    openCuentaFicha(keyOrRow, "proveedor");
  }

  function openCuentaFicha(keyOrRow, mode) {
    mode = mode || (pageKey() === "facturas" ? "proveedor" : "cliente");
    var pagar = mode === "proveedor";
    var profile = buildClienteProfile(keyOrRow);
    if (!profile || !profile.facturas || !profile.facturas.length) {
      toast(pagar ? "No hay facturas a pagar para este proveedor." : "No hay cobranzas cargadas para este cliente.", "err");
      return;
    }
    selectedClienteKey = profile.key;
    selectedId = profile.facturas[0].id || null;
    closeDrawer();
    closeMenu();
    var el = ensureFicha();
    var m = profile.metrics;
    var ai = buildAiAnalisis(profile, mode);
    var back = el.querySelector("[data-emp-fin-ficha-back]");
    if (back) {
      back.innerHTML =
        '<span class="material-symbols-outlined text-[16px]">arrow_back</span> Volver a ' +
        (pagar ? "facturas" : "clientes");
    }
    var eyebrow = el.querySelector("[data-emp-fin-ficha-eyebrow]");
    if (eyebrow) {
      eyebrow.textContent = pagar ? "Historia clínica del proveedor" : "Historia clínica del cliente";
    }
    el.querySelector("[data-emp-fin-ficha-title]").textContent = profile.razon_social;
    el.querySelector("[data-emp-fin-ficha-sub]").textContent =
      "CUIT " + (profile.cuit || "—") +
      (profile.email ? " · " + profile.email : "") +
      (profile.telefono ? " · " + profile.telefono : "");
    var crit = el.querySelector("[data-emp-fin-ficha-crit]");
    crit.className = "inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border " + criticidadBadge(m.criticidad);
    crit.textContent = "Criticidad " + m.criticidad;

    var sentimentLabel =
      ai.sentiment === "positive" ? "Positivo" : ai.sentiment === "negative" ? "Negativo" : "Neutral";
    var sentimentCls =
      ai.sentiment === "positive"
        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
        : ai.sentiment === "negative"
          ? "bg-rose-50 text-rose-700 border-rose-200"
          : "bg-slate-100 text-slate-700 border-slate-200";

    var facturasHtml = profile.facturas
      .map(function (f) {
        var st = estadoFactura(f);
        var label = st.key === "al_dia" && pagar ? "Pagada" : st.label;
        return (
          '<tr class="border-t border-slate-100 hover:bg-slate-50/80" data-emp-fin-id="' +
          esc(f.id) +
          '">' +
          '<td class="py-2.5 px-3"><button type="button" data-emp-fin-ficha-fac="' +
          esc(f.id) +
          '" class="font-semibold text-blue-600 hover:underline text-left">' +
          esc(f.numero || f.id) +
          "</button></td>" +
          '<td class="py-2.5 px-3 font-mono text-right">' +
          esc(money(f.monto)) +
          "</td>" +
          '<td class="py-2.5 px-3 font-mono text-right">' +
          esc(money(f.monto_aplicado || 0)) +
          "</td>" +
          '<td class="py-2.5 px-3 font-mono text-right font-bold">' +
          esc(money(saldo(f))) +
          "</td>" +
          '<td class="py-2.5 px-3">' +
          esc(fmtDate(f.fecha_vto)) +
          "</td>" +
          '<td class="py-2.5 px-3 text-center"><span class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ' +
          st.cls +
          '">' +
          esc(label) +
          "</span></td></tr>"
        );
      })
      .join("");

    var timelineHtml = profile.timeline.length
      ? profile.timeline
          .map(function (ev) {
            return (
              '<div class="relative flex gap-3 pl-1">' +
              '<div class="mt-1 h-2.5 w-2.5 rounded-full bg-indigo-500 ring-4 ring-indigo-50 shrink-0"></div>' +
              '<div class="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-3">' +
              '<div class="flex flex-wrap items-start justify-between gap-2">' +
              '<p class="text-sm font-semibold text-slate-900">' +
              esc(ev.label) +
              "</p>" +
              '<span class="text-[11px] text-slate-400">' +
              esc(fmtDate(ev.at, true)) +
              "</span></div>" +
              '<p class="mt-1 text-[11px] text-slate-500">' +
              esc(ev.factura || "") +
              (ev.agente ? " · " + ev.agente : "") +
              (ev.canal ? " · " + ev.canal : "") +
              "</p></div></div>"
            );
          })
          .join("")
      : '<p class="py-6 text-center text-sm text-slate-500">Sin gestiones registradas todavía.</p>';

    el.querySelector("[data-emp-fin-ficha-body]").innerHTML =
      '<div class="grid gap-3 sm:grid-cols-4">' +
      '<div class="rounded-xl border border-slate-200 bg-white p-3"><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">' +
      (pagar ? "Saldo a pagar" : "Saldo pendiente") +
      '</p><p class="mt-1 text-xl font-black text-slate-900 font-mono">' +
      esc(money(m.saldoPendiente)) +
      "</p></div>" +
      '<div class="rounded-xl border border-slate-200 bg-white p-3"><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Facturas abiertas</p><p class="mt-1 text-xl font-black text-slate-900">' +
      m.facturasAbiertas +
      '</p><p class="text-[11px] text-rose-600 font-semibold">' +
      m.facturasVencidas +
      " vencidas</p></div>" +
      '<div class="rounded-xl border border-slate-200 bg-white p-3"><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">' +
      (pagar ? "Cargado / pagado" : "Facturado / aplicado") +
      '</p><p class="mt-1 text-sm font-bold text-slate-900 font-mono">' +
      esc(money(m.facturado)) +
      " / " +
      esc(money(m.aplicado)) +
      "</p></div>" +
      '<div class="rounded-xl border border-slate-200 bg-white p-3"><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">' +
      (pagar ? "Último pago" : "Último cobro") +
      '</p><p class="mt-1 text-sm font-bold text-slate-900">' +
      esc(fmtDate(m.ultimoPagoAt, true)) +
      "</p></div></div>" +
      '<section class="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">' +
      '<header class="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white">' +
      '<div class="flex items-center gap-2"><span class="material-symbols-outlined text-[18px]">auto_awesome</span>' +
      '<h3 class="text-sm font-bold">Análisis IA · ' +
      (pagar ? "cuentas a pagar" : "cobranza") +
      "</h3></div>" +
      '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ' +
      sentimentCls +
      ' bg-white/15 border-white/30 text-white">' +
      esc(sentimentLabel) +
      "</span></header>" +
      '<div class="p-4 space-y-3">' +
      '<div class="rounded-lg border-l-4 border-indigo-500 bg-indigo-50/80 py-3 px-3"><p class="text-sm leading-relaxed text-slate-800">' +
      esc(ai.summary) +
      "</p></div>" +
      '<div class="grid gap-4 sm:grid-cols-2">' +
      "<div><p class=\"text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5\">Puntos clave</p><ul class=\"space-y-1.5\">" +
      ai.keyPoints
        .map(function (p) {
          return (
            '<li class="flex items-start gap-2 text-sm text-slate-700"><span class="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0"></span>' +
            esc(p) +
            "</li>"
          );
        })
        .join("") +
      "</ul></div>" +
      "<div><p class=\"text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5\">Próximos pasos</p><ul class=\"space-y-1.5\">" +
      ai.nextSteps
        .map(function (p) {
          return (
            '<li class="flex items-start gap-2 text-sm text-slate-700"><span class="text-indigo-600 font-bold shrink-0">→</span>' +
            esc(p) +
            "</li>"
          );
        })
        .join("") +
      "</ul></div></div>" +
      '<p class="text-[10px] text-slate-400">Generado ' +
      esc(fmtDate(ai.generatedAt, true)) +
      " · patrón Constanza (resumen + puntos clave + próximos pasos)</p>" +
      "</div></section>" +
      '<section class="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">' +
      '<header class="px-4 py-3 border-b border-slate-100 bg-white"><h3 class="text-sm font-bold text-slate-900">' +
      (pagar ? "Facturas a pagar del proveedor" : "Cobranzas / facturas del cliente") +
      "</h3>" +
      '<p class="text-[11px] text-slate-500">' +
      (pagar
        ? "Comprobantes cargados (OCR/AFIP) imputados a este proveedor"
        : "Listado de comprobantes a cobrar imputados a esta cuenta") +
      "</p></header>" +
      '<div class="overflow-x-auto"><table class="w-full text-left text-xs">' +
      "<thead><tr class=\"bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px]\">" +
      "<th class=\"py-2.5 px-3\">Factura</th><th class=\"py-2.5 px-3 text-right\">Monto</th><th class=\"py-2.5 px-3 text-right\">Aplicado</th>" +
      "<th class=\"py-2.5 px-3 text-right\">Saldo</th><th class=\"py-2.5 px-3\">Vencimiento</th><th class=\"py-2.5 px-3 text-center\">Estado</th>" +
      "</tr></thead><tbody>" +
      facturasHtml +
      "</tbody></table></div></section>" +
      '<section class="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">' +
      '<header class="px-4 py-3 border-b border-slate-100"><h3 class="text-sm font-bold text-slate-900">Timeline de gestiones</h3></header>' +
      '<div class="p-4 space-y-3 relative">' +
      timelineHtml +
      "</div></section>";

    var first = profile.facturas[0];
    var unpaid = profile.facturas.find(function (f) {
      return saldo(f) > 0.009;
    }) || first;
    var acts = el.querySelector("[data-emp-fin-ficha-actions]");
    if (pagar) {
      acts.innerHTML =
        '<button type="button" data-emp-fin-ficha-act="pagar" class="px-3 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white">Pagar / Autorizar</button>' +
        '<button type="button" data-emp-fin-ficha-act="ir_conciliacion" class="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 text-slate-700 hover:bg-slate-50">Ir a conciliación</button>' +
        '<button type="button" data-emp-fin-ficha-act="comunicar" class="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 text-slate-700 hover:bg-slate-50">Comunicar</button>';
    } else {
      acts.innerHTML =
        '<button type="button" data-emp-fin-ficha-act="comunicar" class="px-3 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white">Comunicar</button>' +
        '<button type="button" data-emp-fin-ficha-act="cobrar" class="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 text-slate-700 hover:bg-slate-50">Registrar cobro</button>' +
        '<button type="button" data-emp-fin-ficha-act="ir_conciliacion" class="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 text-slate-700 hover:bg-slate-50">Ir a conciliación</button>';
    }
    acts.querySelectorAll("[data-emp-fin-ficha-act]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        handleAction(btn.getAttribute("data-emp-fin-ficha-act"), btn, unpaid);
      });
    });
    el.querySelectorAll("[data-emp-fin-ficha-fac]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var fac = findRow(btn.getAttribute("data-emp-fin-ficha-fac"));
        if (fac) openDrawer(fac);
      });
    });
    el.classList.remove("hidden");
  }

  function historialEvents(row) {
    var events = [];
    var msgs = Array.isArray(row && row.mensajes) ? row.mensajes : [];
    msgs.forEach(function (m) {
      var scheduledAt = m.meta && m.meta.programado_para;
      var isSched = !!scheduledAt || (m.meta && m.meta.estado === "programado");
      events.push({
        at: m.at,
        kind: m.direction === "in" ? "in" : isSched ? "scheduled" : "out",
        title: m.direction === "in" ? "Consulta del cliente" : isSched ? "Envío programado" : "Mensaje enviado",
        texto: isSched
          ? "[Programado para " + fmtDate(scheduledAt || m.at, true) + "]\n" + (m.texto || "")
          : m.texto || "",
        canal: m.canal,
        from: m.from || (m.direction === "in" ? "cliente" : "mesa"),
        ok: m.ok,
        mensaje_id: m.id,
        programado_para: scheduledAt || null,
      });
    });
    var pasos = Array.isArray(row && row.pasos) ? row.pasos : [];
    pasos.forEach(function (p) {
      // Evitar duplicar pasos que ya están representados por un mensaje.
      if (p.mensaje_id && msgs.some(function (m) { return m.id === p.mensaje_id; })) return;
      var isIn = String(p.agente || "") === "cliente" || /consulta del cliente/i.test(String(p.label || ""));
      events.push({
        at: p.at,
        kind: isIn ? "in" : "gestion",
        title: p.label || "Gestión",
        texto: "",
        canal: p.canal,
        from: p.agente || "sistema",
        ok: p.ok,
      });
    });
    events.sort(function (a, b) {
      return String(a.at || "").localeCompare(String(b.at || ""));
    });
    return events;
  }

  function pasosTimelineHtml(row) {
    var events = historialEvents(row);
    if (!events.length) {
      return '<p class="py-4 text-center text-sm text-slate-500">Sin mensajes ni gestiones en esta factura todavía. Acá también figuran las consultas del cliente.</p>';
    }
    return (
      '<div class="space-y-3">' +
      events
        .map(function (ev) {
          var isIn = ev.kind === "in";
          var isOut = ev.kind === "out";
          var isSched = ev.kind === "scheduled";
          var dot = isIn
            ? "bg-emerald-500 ring-emerald-50"
            : isSched
              ? "bg-amber-500 ring-amber-50"
              : isOut
                ? "bg-indigo-500 ring-indigo-50"
                : "bg-slate-400 ring-slate-100";
          var bubble = isIn
            ? "border-emerald-200 bg-emerald-50/60"
            : isSched
              ? "border-amber-200 bg-amber-50/60"
              : isOut
                ? "border-indigo-200 bg-indigo-50/50"
                : "border-slate-200 bg-white";
          var who = isIn
            ? "Cliente → Mesa"
            : isSched
              ? "Mesa → Cliente (programado)"
              : isOut
                ? "Mesa → Cliente"
                : esc(ev.from || "sistema");
          return (
            '<div class="relative flex gap-3 pl-1">' +
            '<div class="mt-1 h-2.5 w-2.5 rounded-full ' +
            dot +
            ' ring-4 shrink-0"></div>' +
            '<div class="min-w-0 flex-1 rounded-lg border ' +
            bubble +
            ' p-3">' +
            '<div class="flex flex-wrap items-start justify-between gap-2">' +
            '<p class="text-sm font-semibold text-slate-900">' +
            esc(ev.title) +
            "</p>" +
            '<span class="text-[11px] text-slate-400">' +
            esc(fmtDate(ev.at, true)) +
            "</span></div>" +
            (ev.texto
              ? '<p class="mt-1.5 text-[13px] text-slate-800 whitespace-pre-wrap">' + esc(ev.texto) + "</p>"
              : "") +
            '<p class="mt-1 text-[11px] text-slate-500">' +
            who +
            (ev.canal ? " · " + esc(ev.canal) : "") +
            (ev.ok === false ? " · falló" : ev.ok === true ? " · ok" : "") +
            "</p></div></div>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function openDrawer(row) {
    if (!row) return;
    if ((pageKey() === "clientes" || pageKey() === "cobranza") && (row._cliente_key || (!row.numero && row.razon_social))) {
      openCuentaFicha(row, "cliente");
      return;
    }
    if (pageKey() === "facturas" && row._cliente_key) {
      openCuentaFicha(row, "proveedor");
      return;
    }
    row = localOf(row);
    selectedId = row.id || null;
    var d = ensureDrawer();
    var st = estadoFactura(row);
    var key = pageKey();
    var isCobro = key === "facturas-cobro" || key === "cobranza" || row.tipo === "cobrar";
    d.querySelector("[data-emp-fin-drawer-title]").textContent =
      (isCobro ? "Historial · " : "") + (row.numero || row.razon_social || "Registro");
    d.querySelector("[data-emp-fin-drawer-body]").innerHTML =
      '<div class="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-2">' +
      '<div class="flex justify-between gap-3"><span class="text-slate-500">' +
      (isCobro ? "Cliente" : "Proveedor") +
      '</span><strong class="text-slate-800 text-right">' +
      esc(row.razon_social || "—") +
      "</strong></div>" +
      '<div class="flex justify-between gap-3"><span class="text-slate-500">CUIT</span><span class="font-mono text-slate-700">' +
      esc(row.cuit || row.cuit_emisor || row.cuit_receptor || "—") +
      "</span></div>" +
      '<div class="flex justify-between gap-3"><span class="text-slate-500">Vencimiento</span><span>' +
      esc(fmtDate(row.fecha_vto) || row.fecha_vto || "—") +
      "</span></div>" +
      '<div class="flex justify-between gap-3"><span class="text-slate-500">Saldo</span><strong class="font-mono">' +
      esc(money(saldo(row))) +
      "</strong></div>" +
      '<div class="flex justify-between gap-3"><span class="text-slate-500">Estado</span><span class="inline-flex px-2 py-0.5 rounded-full text-xs font-bold border ' +
      st.cls +
      '">' +
      esc(st.label) +
      "</span></div>" +
      (row.demo_comunicada
        ? '<div class="text-[11px] text-indigo-600 font-semibold">Comunicación demo registrada ' +
          esc(row.demo_comunicada_at || "") +
          "</div>"
        : "") +
      (row.demo_nota ? '<div class="text-[11px] text-slate-500">' + esc(row.demo_nota) + "</div>" : "") +
      "</div>" +
      '<section class="mt-3 rounded-xl border border-slate-200 bg-white overflow-hidden">' +
      '<header class="px-3 py-2.5 border-b border-slate-100 bg-white flex items-center gap-2">' +
      '<span class="material-symbols-outlined text-[16px] text-indigo-600">forum</span>' +
      '<h3 class="text-sm font-bold text-slate-900">Historial de mensajes y gestiones</h3></header>' +
      '<div class="p-3">' +
      pasosTimelineHtml(row) +
      "</div></section>" +
      '<p class="mt-2 text-[11px] text-slate-400">Incluye mensajes enviados por mesa y consultas del cliente sobre esta factura.</p>';
    var acts = d.querySelector("[data-emp-fin-drawer-actions]");
    var buttons =
      key === "facturas"
        ? [
            { id: "pagar", label: "Pagar / Autorizar", primary: true },
            { id: "comunicar", label: "Comunicar" },
          ]
        : key === "facturas-cobro"
          ? [
              { id: "comunicar", label: "Comunicar", primary: true },
              { id: "msg_cliente", label: "Registrar consulta cliente" },
              { id: "ficha_cliente", label: "Ver cliente" },
            ]
          : [
              { id: "cobrar", label: "Registrar cobro", primary: true },
              { id: "comunicar", label: "Comunicar" },
              { id: "msg_cliente", label: "Consulta cliente" },
              { id: "ir_conciliacion", label: "Conciliación" },
            ];
    acts.innerHTML = buttons
      .map(function (b) {
        return (
          '<button type="button" data-emp-fin-drawer-act="' +
          esc(b.id) +
          '" class="px-3 py-2 rounded-lg text-xs font-bold ' +
          (b.primary ? "bg-indigo-600 text-white" : "border border-slate-200 text-slate-700 hover:bg-slate-50") +
          '">' +
          esc(b.label) +
          "</button>"
        );
      })
      .join("");
    acts.querySelectorAll("[data-emp-fin-drawer-act]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        handleAction(btn.getAttribute("data-emp-fin-drawer-act"), btn, row);
      });
    });
    d.classList.remove("hidden");
  }

  function mainTables() {
    return Array.prototype.slice.call(document.querySelectorAll("main table tbody"));
  }

  function rowStatus(tr) {
    var forced = tr.getAttribute("data-emp-fin-status");
    if (forced) return forced;
    var cobro = tr.getAttribute("data-emp-fin-cobro");
    if (cobro) {
      var t0 = fold(tr.textContent || "");
      if (t0.indexOf("discrepan") >= 0 || t0.indexOf("revision") >= 0) return "discrepancias";
      if (t0.indexOf("rechaz") >= 0) return "rechazados";
      if (t0.indexOf("pendiente") >= 0) return "pendientes";
      if (t0.indexOf("conciliad") >= 0) return "al_dia";
    }
    var id = tr.getAttribute("data-emp-fin-id");
    if (id && pageKey() !== "conciliacion") {
      var row = findRow(id);
      if (row) return estadoFactura(row).key;
    }
    var t = fold(tr.textContent || "");
    if (t.indexOf("discrepan") >= 0 || t.indexOf("revision manual") >= 0) return "discrepancias";
    if (t.indexOf("rechaz") >= 0) return "rechazados";
    if (t.indexOf("vencida") >= 0 || t.indexOf("mora") >= 0) return "vencidas";
    if (t.indexOf("por vencer") >= 0 || t.indexOf("vence en") >= 0) return "por_vencer";
    if (t.indexOf("en gestion") >= 0 || t.indexOf("parcial") >= 0) return "en_gestion";
    if (t.indexOf("al dia") >= 0 || t.indexOf("pagad") >= 0 || t.indexOf("conciliad") >= 0) return "al_dia";
    if (t.indexOf("pendiente") >= 0 || t.indexOf("observad") >= 0) return "pendientes";
    return "otras";
  }

  function chipCountFor(key, counts) {
    if (key === "parciales") return counts.en_gestion || 0;
    if (key === "pagadas_mes") return counts.pagadas_mes || counts.al_dia || 0;
    if (key === "en_gestion") return counts.en_gestion || 0;
    if (counts[key] != null) return counts[key];
    return 0;
  }

  function applyFilters() {
    var q = fold(query);
    var total = 0;
    var shown = 0;
    var counts = {
      todas: 0,
      por_vencer: 0,
      vencidas: 0,
      pagadas_mes: 0,
      al_dia: 0,
      en_gestion: 0,
      parciales: 0,
      pendientes: 0,
      otras: 0,
    };
    mainTables().forEach(function (tbody) {
      Array.prototype.forEach.call(tbody.rows, function (tr) {
        if (tr.querySelector("td[colspan]")) return;
        total += 1;
        var st = rowStatus(tr);
        counts.todas += 1;
        if (counts[st] != null) counts[st] += 1;
        else counts.otras += 1;
        if (st === "al_dia") counts.pagadas_mes += 1;
        if (st === "en_gestion") counts.parciales += 1;
        var okFilter =
          filter === "todas" ||
          filter === "todos" ||
          filter === st ||
          (filter === "pagadas_mes" && st === "al_dia") ||
          (filter === "parciales" && st === "en_gestion") ||
          (filter === "en_gestion" && st === "en_gestion") ||
          (filter === "con_saldo" && (st === "vencidas" || st === "por_vencer" || st === "en_gestion")) ||
          (filter === "conciliados" && st === "al_dia");
        var okQuery = !q || fold(tr.textContent).indexOf(q) >= 0;
        var show = okFilter && okQuery;
        tr.style.display = show ? "" : "none";
        if (show) shown += 1;
      });
    });
    document.querySelectorAll("main").forEach(function (root) {
      root.querySelectorAll("*").forEach(function (el) {
        if (el.children && el.children.length) return;
        var txt = String(el.textContent || "");
        if (/Mostrando\s+\d+(\s+de\s+\d+)?(\s+filas|\s+registros)?/i.test(txt)) {
          el.textContent = "Mostrando " + shown + " de " + total + " registros";
        }
      });
    });
    paintChipCounts(counts);
    updateSelectedLabel();
  }

  function paintChipCounts(counts) {
    document.querySelectorAll("[data-emp-fin-chip]").forEach(function (b) {
      var key = b.getAttribute("data-emp-fin-chip");
      var n = chipCountFor(key, counts);
      var label = b.getAttribute("data-emp-fin-chip-label") || "";
      if (!label) {
        var first = b.querySelector("span:first-child");
        label = String((first && first.textContent) || b.textContent || "")
          .replace(/\s*\(\d+\)\s*$/, "")
          .replace(/\s+\d+\s*$/, "")
          .replace(/\s+/g, " ")
          .trim();
        b.setAttribute("data-emp-fin-chip-label", label);
      }
      var on = b.getAttribute("aria-pressed") === "true";
      var badgeCls =
        key === "vencidas"
          ? on
            ? "bg-white/20 text-rose-200"
            : "bg-red-50 text-red-700 border border-red-200"
          : key === "por_vencer"
            ? on
              ? "bg-white/20 text-amber-200"
              : "bg-amber-50 text-amber-800 border border-amber-200"
            : key === "parciales" || key === "en_gestion"
              ? on
                ? "bg-white/20 text-sky-200"
                : "bg-sky-50 text-sky-800 border border-sky-200"
              : key === "al_dia" || key === "pagadas_mes"
                ? on
                  ? "bg-white/20 text-emerald-200"
                  : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : on
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600";
      b.innerHTML =
        "<span>" +
        esc(label) +
        '</span><span class="' +
        badgeCls +
        ' px-1.5 py-0.5 rounded-full text-[10px] font-bold">' +
        n +
        "</span>";
    });
  }

  function paintChipActive(btn) {
    var cobranzaStyle = pageKey() === "cobranza";
    document.querySelectorAll("[data-emp-fin-chip]").forEach(function (b) {
      var on = b === btn;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (cobranzaStyle) {
        b.className = on
          ? "px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs shrink-0"
          : "px-3 py-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-50 text-xs font-medium flex items-center gap-1.5 transition-colors border border-transparent shrink-0";
      } else if (on) {
        b.className =
          "px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white shadow-xs shrink-0 inline-flex items-center gap-1";
      } else {
        b.className =
          "px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-600 hover:border-slate-300 shrink-0 inline-flex items-center gap-1";
      }
    });
  }

  function classifyChip(label) {
    var t = fold(label);
    if (t.indexOf("todas") === 0 || t.indexOf("todos") === 0) return "todas";
    if (t.indexOf("pagadas este mes") === 0 || t.indexOf("pagadas del mes") === 0 || t.indexOf("pagad") === 0) {
      return "pagadas_mes";
    }
    if (t.indexOf("vencid") === 0) return "vencidas";
    if (t.indexOf("por vencer") === 0) return "por_vencer";
    if (t.indexOf("en gestion") === 0) return "en_gestion";
    if (t.indexOf("parcial") === 0) return "parciales";
    if (t.indexOf("al dia") === 0) return "al_dia";
    if (t.indexOf("pendiente") === 0) return "pendientes";
    if (t.indexOf("conciliad") === 0) return "al_dia";
    if (t.indexOf("discrepan") === 0) return "discrepancias";
    if (t.indexOf("rechaz") === 0) return "rechazados";
    if (t.indexOf("con saldo") === 0) return "con_saldo";
    return null;
  }

  function wireChips() {
    document.querySelectorAll("main button").forEach(function (btn) {
      if (btn.closest("[data-emp-desk-chat], [data-emp-shell='chrome'], [data-emp-notif]")) return;
      if (btn.getAttribute("data-emp-fin-chip-wired")) return;
      var key = btn.getAttribute("data-emp-fin-chip") || classifyChip(btn.textContent || "");
      if (!key) return;
      btn.setAttribute("data-emp-fin-chip", key);
      btn.setAttribute("data-emp-fin-chip-wired", "1");
      if (!btn.getAttribute("data-emp-fin-chip-label")) {
        btn.setAttribute(
          "data-emp-fin-chip-label",
          String(btn.textContent || "")
            .replace(/\s*\(\d+\)\s*$/, "")
            .replace(/\s+\d+\s*$/, "")
            .replace(/\s+/g, " ")
            .trim(),
        );
      }
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        filter = key;
        paintChipActive(btn);
        applyFilters();
      });
    });
    var active = document.querySelector('[data-emp-fin-chip="' + filter + '"]') || document.querySelector('[data-emp-fin-chip="todas"]');
    if (active) paintChipActive(active);
  }

  function paintHoyChip() {
    var el = document.getElementById("emp-fin-hoy-chip");
    if (!el) return;
    try {
      el.textContent =
        "Hoy (" +
        new Date().toLocaleDateString("es-AR", { 
          day: "numeric", 
          month: "short",
          timeZone: "America/Argentina/Buenos_Aires"
        }) +
        ")";
    } catch (e) {
      el.textContent = "Hoy";
    }
  }

  function wireSearch() {
    document.querySelectorAll("main input[type='search'], main input[placeholder*='Buscar'], main input[placeholder*='buscar']").forEach(function (input) {
      if (input.getAttribute("data-emp-fin-search")) return;
      input.setAttribute("data-emp-fin-search", "1");
      input.addEventListener("input", function () {
        query = input.value || "";
        applyFilters();
      });
    });
  }

  function selectedCount() {
    return document.querySelectorAll("main tbody input[type='checkbox']:checked").length;
  }

  function selectedIds() {
    var ids = [];
    document.querySelectorAll("main tbody tr").forEach(function (tr) {
      var chk = tr.querySelector('input[type="checkbox"]');
      if (chk && chk.checked && tr.getAttribute("data-emp-fin-id")) ids.push(tr.getAttribute("data-emp-fin-id"));
    });
    return ids;
  }

  function updateComunicarSeleccionadasBtn() {
    var n = selectedCount();
    document.querySelectorAll("main button").forEach(function (btn) {
      var t = fold(btn.textContent || "");
      if (t.indexOf("comunicar seleccionadas") < 0) return;
      var span = btn.querySelector("span:last-child") || btn;
      if (span === btn) {
        btn.innerHTML =
          '<span class="material-symbols-outlined text-[17px]">mark_chat_unread</span><span>Comunicar seleccionadas (' +
          n +
          ")</span>";
      } else {
        span.textContent = "Comunicar seleccionadas (" + n + ")";
      }
      btn.disabled = n === 0;
      btn.classList.toggle("opacity-50", n === 0);
      btn.classList.toggle("pointer-events-none", n === 0);
    });
  }

  function updateSelectedLabel() {
    updateComunicarSeleccionadasBtn();
    var n = selectedCount();
    document.querySelectorAll("main button").forEach(function (btn) {
      var t = fold(btn.textContent || "");
      if (t.indexOf("comunicar seleccionadas") >= 0) {
        btn.innerHTML = '<span class="material-symbols-outlined text-[16px] align-middle">mark_chat_unread</span> Comunicar seleccionadas (' + n + ")";
      }
      if (t.indexOf("enviar recordatorio a seleccionado") >= 0) {
        btn.textContent = "Enviar Recordatorio a Seleccionados (" + n + " destinatario" + (n === 1 ? "" : "s") + ")";
      }
    });
    var kpi = document.getElementById("kpi-monto-seleccionado");
    if (kpi) kpi.textContent = n + " seleccionados";
  }

  function wireCheckboxes() {
    document.querySelectorAll("main tbody input[type='checkbox']").forEach(function (chk) {
      if (chk.getAttribute("data-emp-fin-chk")) return;
      chk.setAttribute("data-emp-fin-chk", "1");
      chk.addEventListener("change", function () {
        var tr = chk.closest("tr");
        if (tr) tr.classList.toggle("bg-indigo-50/40", chk.checked);
        updateSelectedLabel();
        syncWaActionPanel();
      });
    });
    var head = document.querySelector("main thead input[type='checkbox']");
    if (head && !head.getAttribute("data-emp-fin-chk-all")) {
      head.setAttribute("data-emp-fin-chk-all", "1");
      head.addEventListener("change", function () {
        document.querySelectorAll("main tbody tr").forEach(function (tr) {
          if (tr.style.display === "none") return;
          var c = tr.querySelector('input[type="checkbox"]');
          if (!c) return;
          c.checked = head.checked;
          tr.classList.toggle("bg-indigo-50/40", head.checked);
        });
        updateSelectedLabel();
        syncWaActionPanel();
      });
    }
  }

  function copyText(text) {
    var v = String(text || "").trim();
    if (!v) {
      toast("No hay texto para copiar.", "err");
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(v).then(
        function () {
          toast("Copiado: " + v.slice(0, 60), "ok");
        },
        function () {
          toast("No se pudo copiar.", "err");
        },
      );
    } else {
      toast("Copiá manualmente: " + v.slice(0, 80), "ok");
    }
  }

  function formatPhoneAR(tel) {
    var d = String(tel || "").replace(/\D/g, "");
    if (!d) return "+54 9 —";
    if (d.indexOf("54") === 0) d = d.slice(2);
    if (d.charAt(0) === "9") d = d.slice(1);
    if (d.length >= 10) return "+54 9 " + d.slice(0, 2) + " " + d.slice(2, 6) + "-" + d.slice(6, 10);
    return "+54 9 " + d;
  }

  function waTargetRow() {
    var ids = selectedIds();
    if (ids.length) {
      var found = findRow(ids[0]);
      if (found) return found;
    }
    if (selectedId) {
      var sel = findRow(selectedId);
      if (sel) return sel;
    }
    var unpaid = apiRows.map(localOf).filter(function (r) {
      return saldo(r) > 0.009;
    });
    return unpaid[0] || apiRows.map(localOf)[0] || null;
  }

  function syncWaActionPanel() {
    var panel = document.querySelector("[data-emp-fin-wa-panel]");
    if (!panel) return;
    var row = waTargetRow();
    panel.setAttribute("data-emp-fin-wa-id", row && row.id ? row.id : "");
    var set = function (sel, val) {
      var el = panel.querySelector(sel);
      if (el) el.textContent = val == null ? "—" : String(val);
    };
    if (!row) {
      set("[data-emp-fin-wa-numero]", "—");
      set("[data-emp-fin-wa-cliente]", "Sin facturas");
      set("[data-emp-fin-wa-saldo]", "—");
      set("[data-emp-fin-wa-estado]", "Seleccioná una factura en la mesa");
      set("[data-emp-fin-wa-tel]", "+54 9 —");
      set("[data-emp-fin-wa-contacto]", "Mesa de finanzas del dador");
      set("[data-emp-fin-wa-preview]", "Seleccioná una factura en la mesa para armar el mensaje de cobranza.");
      set("[data-emp-fin-wa-adjunto]", "Comprobante.pdf");
      set("[data-emp-fin-wa-hora]", "—");
      set("[data-emp-fin-wa-token]", "—");
      set("[data-emp-fin-wa-status]", "");
      return;
    }
    var st = estadoFactura(row);
    var s = saldo(row);
    var vtoHint = st.label;
    if (st.key === "vencidas" && row.fecha_vto) {
      var days = Math.max(0, Math.round((Date.now() - new Date(row.fecha_vto).getTime()) / 86400000));
      vtoHint = "Vencida (" + days + " días)";
    }
    set("[data-emp-fin-wa-numero]", row.numero || row.id);
    set("[data-emp-fin-wa-cliente]", row.razon_social || "Cliente");
    set("[data-emp-fin-wa-saldo]", money(s));
    set("[data-emp-fin-wa-estado]", vtoHint);
    set("[data-emp-fin-wa-tel]", formatPhoneAR(row.telefono));
    set("[data-emp-fin-wa-contacto]", "Mesa de finanzas · " + (row.razon_social || "dador"));
    set(
      "[data-emp-fin-wa-preview]",
      "Estimado dador de carga " +
        (row.razon_social || "") +
        ", le informamos que la factura " +
        (row.numero || "") +
        " vence el " +
        fmtDate(row.fecha_vto) +
        " con un saldo pendiente de " +
        money(s) +
        ".",
    );
    set("[data-emp-fin-wa-adjunto]", "Factura_" + String(row.numero || row.id).replace(/[^\w.-]+/g, "_") + ".pdf");
    set(
      "[data-emp-fin-wa-hora]",
      new Date().toLocaleTimeString("es-AR", { 
        hour: "2-digit", 
        minute: "2-digit",
        timeZone: "America/Argentina/Buenos_Aires"
      }),
    );
    set("[data-emp-fin-wa-token]", String(row.id || "sol").slice(-8).toLowerCase());
    var status = panel.querySelector("[data-emp-fin-wa-status]");
    if (status) {
      status.textContent = row.demo_comunicada
        ? "Último envío registrado: " + (row.demo_comunicada_at || "ok")
        : "Listo para enviar el recordatorio de esta factura.";
    }
  }

  function wireWaActionPanel() {
    var panel = document.querySelector("[data-emp-fin-wa-panel]");
    if (!panel || panel.getAttribute("data-emp-fin-wa-wired")) return;
    panel.setAttribute("data-emp-fin-wa-wired", "1");
    var send = panel.querySelector("[data-emp-fin-wa-send]");
    var det = panel.querySelector("[data-emp-fin-wa-detalle]");
    var plant = panel.querySelector("[data-emp-fin-wa-plantilla]");
    if (send) {
      send.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var ids = selectedIds();
        var target = panel.getAttribute("data-emp-fin-wa-id");
        if (!ids.length && target) ids = [target];
        demoComunicar(ids);
        syncWaActionPanel();
      });
    }
    if (det) {
      det.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var row = waTargetRow();
        if (!row) {
          toast("Seleccioná una factura primero.", "err");
          return;
        }
        openDrawer(row);
      });
    }
    if (plant) {
      plant.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        // Ir a Comunicación con las plantillas operativas (selector + preview).
        try {
          sessionStorage.setItem("emp-fin-open-templates", "1");
        } catch (_) {}
        go("/finanzas/comunicacion");
      });
    }
    syncWaActionPanel();
  }

  function demoComunicar(ids) {
    ids = ids || [];
    if (!ids.length && selectedId) ids = [selectedId];
    if (!ids.length) {
      toast("Seleccioná al menos una factura.", "err");
      return;
    }

    var facturaText = ids.length === 1 ? "1 factura" : ids.length + " facturas";
    var clientesPreview = ids
      .slice(0, 3)
      .map(function (id) {
        var row = localOf({ id: id });
        return row && row.razon_social ? row.razon_social : "Factura " + id;
      })
      .join(", ");
    if (ids.length > 3) clientesPreview += "...";

    if (!window.EMPLIADOS_MODAL || !window.EMPLIADOS_MODAL.confirm) {
      console.warn("EMPLIADOS_MODAL no disponible, ejecutando sin confirmación");
      ejecutarComunicar();
      return;
    }

    window.EMPLIADOS_MODAL.confirm({
      title: "Confirmar envío de recordatorio WhatsApp",
      message:
        "Se enviará un recordatorio de pago por WhatsApp a " +
        facturaText +
        ":\n\n" +
        clientesPreview +
        "\n\n¿Confirmar envío?",
      confirmText: "Enviar WhatsApp",
      cancelText: "Cancelar",
      confirmClass: "bg-emerald-700 text-white hover:bg-emerald-800",
      onConfirm: ejecutarComunicar,
    });

    function ejecutarComunicar() {
      var sel = document.querySelector("[data-emp-fin-tpl-select]");
      var plantilla = sel && sel.value ? sel.value : "corto";
      var done = 0;
      ids.forEach(function (id) {
        var row = findRow(id) || { id: id };
        var mensaje = mensajeRecordatorio(row);
        api("/api/finanzas/facturas/" + encodeURIComponent(id) + "/comunicar", {
          method: "POST",
          body: JSON.stringify({ canal: "whatsapp", mensaje: mensaje, plantilla: plantilla }),
        })
          .then(function (res) {
            if (res && res.factura) {
              apiRows = (apiRows || []).map(function (r) {
                return r.id === res.factura.id ? res.factura : r;
              });
              if (!apiRows.some(function (r) { return r.id === res.factura.id; })) apiRows.unshift(res.factura);
            }
          })
          .catch(function () {
            patchLocal(id, {
              demo_comunicada: true,
              demo_comunicada_at: new Date().toLocaleString("es-AR"),
              demo_nota: "Recordatorio WhatsApp (local)",
            });
          })
          .then(function () {
            done += 1;
            if (done >= ids.length) {
              toast("Mensaje guardado en el historial de " + ids.length + " factura(s).", "ok");
              refreshTables();
              syncWaActionPanel();
              if (selectedId && findRow(selectedId)) openDrawer(findRow(selectedId));
            }
          });
      });
    }
  }

  function mensajeRecordatorio(row) {
    var ctx = {
      cliente: (row && row.razon_social) || "Cliente",
      numero: (row && (row.numero || row.id)) || "—",
      saldo: money(saldo(localOf(row || {}))),
      vto: (row && (fmtDate(row.fecha_vto) || row.fecha_vto)) || "—",
    };
    return (
      "Hola " +
      ctx.cliente +
      ", te recordamos la factura " +
      ctx.numero +
      " con saldo " +
      ctx.saldo +
      " (vto " +
      ctx.vto +
      "). ¿Me confirmás fecha de pago?"
    );
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function defaultProgramarParts() {
    var d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return {
      fecha: d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()),
      hora: pad2(d.getHours()) + ":" + pad2(d.getMinutes()),
      date: d,
    };
  }

  function partsToIso(fecha, hora) {
    var fm = String(fecha || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    var hm = String(hora || "").match(/^(\d{1,2}):(\d{2})$/);
    if (!fm || !hm) return null;
    var d = new Date(
      Number(fm[1]),
      Number(fm[2]) - 1,
      Number(fm[3]),
      Number(hm[1]),
      Number(hm[2]),
      0,
      0,
    );
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString();
  }

  function resolveComIds(ids) {
    ids = ids || [];
    if (!ids.length && selectedId) ids = [selectedId];
    if (!ids.length) {
      var panel = document.querySelector("[data-emp-fin-wa-panel]");
      var waId = panel && panel.getAttribute("data-emp-fin-wa-id");
      if (waId) ids = [waId];
    }
    if (!ids.length) ids = selectedIds();
    return ids;
  }

  function closeProgramarModal() {
    if (programarEl) {
      programarEl.classList.add("hidden");
      programarEl.classList.remove("flex");
    }
    programarIds = [];
  }

  function ensureProgramarModal() {
    if (programarEl) return programarEl;
    programarEl = document.createElement("div");
    programarEl.id = "emp-fin-programar";
    programarEl.className =
      "hidden fixed inset-0 z-[10040] items-center justify-center bg-slate-900/40 p-4";
    programarEl.setAttribute("role", "presentation");
    programarEl.innerHTML =
      '<div class="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="emp-fin-prog-titulo">' +
      '<div class="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">' +
      '<div class="min-w-0 flex items-start gap-3">' +
      '<div class="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">' +
      '<span class="material-symbols-outlined text-[22px]">schedule</span></div>' +
      '<div class="min-w-0">' +
      '<p class="text-[11px] font-semibold uppercase tracking-wider text-amber-700">Comunicación</p>' +
      '<h3 id="emp-fin-prog-titulo" class="text-lg font-bold text-slate-900">Programar envío</h3>' +
      '<p class="mt-0.5 text-xs text-slate-500">Elegí fecha y hora. El recordatorio queda en el historial de cada factura (no envía WhatsApp ahora).</p>' +
      "</div></div>" +
      '<button type="button" data-emp-fin-prog-close class="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">' +
      '<span class="material-symbols-outlined text-[20px]">close</span></button>' +
      "</div>" +
      '<div class="space-y-4 overflow-y-auto px-5 py-4">' +
      '<div class="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3">' +
      '<div class="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">' +
      '<span class="material-symbols-outlined text-[16px] text-slate-400">group</span> Destinatarios' +
      "</div>" +
      '<p class="mt-1.5 text-sm font-semibold text-slate-900" data-emp-fin-prog-count>—</p>' +
      '<p class="mt-1 text-xs text-slate-600 leading-relaxed" data-emp-fin-prog-list></p>' +
      "</div>" +
      '<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">' +
      '<label class="block text-xs font-medium text-slate-500">' +
      '<span class="inline-flex items-center gap-1"><span class="material-symbols-outlined text-[15px] text-slate-400">calendar_month</span> Fecha</span>' +
      '<input data-emp-fin-prog-fecha type="date" required class="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"/>' +
      "</label>" +
      '<label class="block text-xs font-medium text-slate-500">' +
      '<span class="inline-flex items-center gap-1"><span class="material-symbols-outlined text-[15px] text-slate-400">schedule</span> Hora</span>' +
      '<input data-emp-fin-prog-hora type="time" required class="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"/>' +
      "</label>" +
      "</div>" +
      '<div>' +
      '<p class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Atajos</p>' +
      '<div class="flex flex-wrap gap-2">' +
      '<button type="button" data-emp-fin-prog-chip="manana9" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">' +
      '<span class="material-symbols-outlined text-[14px] text-amber-500">wb_sunny</span> Mañana 09:00</button>' +
      '<button type="button" data-emp-fin-prog-chip="hoy14" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">' +
      '<span class="material-symbols-outlined text-[14px] text-indigo-500">light_mode</span> Hoy 14:00</button>' +
      '<button type="button" data-emp-fin-prog-chip="lun9" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">' +
      '<span class="material-symbols-outlined text-[14px] text-emerald-500">event</span> Lunes 09:00</button>' +
      "</div></div>" +
      '<div class="rounded-xl border border-indigo-100 bg-indigo-50/50 px-3.5 py-3 flex gap-2.5">' +
      '<span class="material-symbols-outlined text-[18px] text-indigo-500 shrink-0">info</span>' +
      '<p class="text-xs text-indigo-900/80 leading-relaxed">Al confirmar se guarda un mensaje <strong>programado</strong> en el historial de cada factura seleccionada. Podés verlo con <strong>Ver historial</strong>.</p>' +
      "</div>" +
      '<p class="hidden text-xs font-medium text-rose-600" data-emp-fin-prog-err></p>' +
      "</div>" +
      '<div class="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-4">' +
      '<button type="button" data-emp-fin-prog-cancel class="inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200/70 transition">' +
      "Cancelar</button>" +
      '<button type="button" data-emp-fin-prog-ok class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition shadow-sm">' +
      '<span class="material-symbols-outlined text-[18px]">schedule_send</span> Programar envío</button>' +
      "</div></div>";
    document.body.appendChild(programarEl);

    programarEl.addEventListener("click", function (e) {
      if (e.target === programarEl) {
        if (Date.now() - (programarEl._openedAt || 0) < 400) return;
        closeProgramarModal();
      }
    });
    programarEl.querySelector("[data-emp-fin-prog-close]").addEventListener("click", closeProgramarModal);
    programarEl.querySelector("[data-emp-fin-prog-cancel]").addEventListener("click", closeProgramarModal);
    programarEl.querySelector("[data-emp-fin-prog-ok]").addEventListener("click", confirmarProgramarModal);
    programarEl.querySelectorAll("[data-emp-fin-prog-chip]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        aplicarChipProgramar(btn.getAttribute("data-emp-fin-prog-chip"));
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && programarEl && !programarEl.classList.contains("hidden")) {
        closeProgramarModal();
      }
    });
    return programarEl;
  }

  function setProgramarFields(fecha, hora) {
    var el = ensureProgramarModal();
    var f = el.querySelector("[data-emp-fin-prog-fecha]");
    var h = el.querySelector("[data-emp-fin-prog-hora]");
    if (f) f.value = fecha || "";
    if (h) h.value = hora || "";
  }

  function aplicarChipProgramar(chip) {
    var d = new Date();
    if (chip === "manana9") {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    } else if (chip === "hoy14") {
      d.setHours(14, 0, 0, 0);
      if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
    } else if (chip === "lun9") {
      var day = d.getDay(); // 0=dom
      var add = (1 - day + 7) % 7;
      if (add === 0) add = 7;
      d.setDate(d.getDate() + add);
      d.setHours(9, 0, 0, 0);
    } else {
      return;
    }
    setProgramarFields(
      d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()),
      pad2(d.getHours()) + ":" + pad2(d.getMinutes()),
    );
  }

  function openProgramarModal(ids) {
    ids = resolveComIds(ids);
    if (!ids.length) {
      toast("Seleccioná al menos una factura.", "err");
      return;
    }
    programarIds = ids.slice();
    var el = ensureProgramarModal();
    var parts = defaultProgramarParts();
    setProgramarFields(parts.fecha, parts.hora);
    var err = el.querySelector("[data-emp-fin-prog-err]");
    if (err) {
      err.textContent = "";
      err.classList.add("hidden");
    }
    var names = ids.slice(0, 4).map(function (id) {
      var row = findRow(id) || localOf({ id: id });
      var nom = (row && row.razon_social) || "Factura";
      var nro = (row && row.numero) || id;
      return nom + " · " + nro;
    });
    if (ids.length > 4) names.push("+" + (ids.length - 4) + " más");
    el.querySelector("[data-emp-fin-prog-count]").textContent =
      ids.length === 1 ? "1 factura seleccionada" : ids.length + " facturas seleccionadas";
    el.querySelector("[data-emp-fin-prog-list]").textContent = names.join(" · ");
    el._openedAt = Date.now();
    setTimeout(function () {
      el._openedAt = Date.now();
      el.classList.remove("hidden");
      el.classList.add("flex");
      var f = el.querySelector("[data-emp-fin-prog-fecha]");
      if (f) f.focus();
    }, 0);
  }

  function confirmarProgramarModal() {
    var el = ensureProgramarModal();
    var fecha = el.querySelector("[data-emp-fin-prog-fecha]").value;
    var hora = el.querySelector("[data-emp-fin-prog-hora]").value;
    var err = el.querySelector("[data-emp-fin-prog-err]");
    var whenIso = partsToIso(fecha, hora);
    if (!whenIso) {
      if (err) {
        err.textContent = "Completá fecha y hora válidas.";
        err.classList.remove("hidden");
      }
      return;
    }
    if (new Date(whenIso).getTime() < Date.now() - 60 * 1000) {
      if (err) {
        err.textContent = "La fecha/hora tiene que ser futura.";
        err.classList.remove("hidden");
      }
      return;
    }
    if (err) {
      err.textContent = "";
      err.classList.add("hidden");
    }
    var ids = programarIds.slice();
    var okBtn = el.querySelector("[data-emp-fin-prog-ok]");
    if (okBtn) {
      okBtn.disabled = true;
      okBtn.classList.add("opacity-60");
    }
    ejecutarProgramar(ids, whenIso, function () {
      if (okBtn) {
        okBtn.disabled = false;
        okBtn.classList.remove("opacity-60");
      }
      closeProgramarModal();
    });
  }

  function ejecutarProgramar(ids, whenIso, onDone) {
    var sel = document.querySelector("[data-emp-fin-tpl-select]");
    var plantilla = sel && sel.value ? sel.value : "corto";
    var done = 0;
    var lastWhen = whenIso;
    ids.forEach(function (id) {
      var row = findRow(id) || { id: id };
      api("/api/finanzas/facturas/" + encodeURIComponent(id) + "/programar", {
        method: "POST",
        body: JSON.stringify({
          canal: "whatsapp",
          mensaje: mensajeRecordatorio(row),
          plantilla: plantilla,
          programado_para: whenIso,
        }),
      })
        .then(function (res) {
          if (res && res.programado_para) lastWhen = res.programado_para;
          if (res && res.factura) {
            apiRows = (apiRows || []).map(function (r) {
              return r.id === res.factura.id ? res.factura : r;
            });
            if (!apiRows.some(function (r) { return r.id === res.factura.id; })) apiRows.unshift(res.factura);
          }
        })
        .catch(function (e) {
          toast((e && e.message) || "No se pudo programar.", "err");
        })
        .then(function () {
          done += 1;
          if (done >= ids.length) {
            toast(
              "Envío programado para " +
                fmtDate(lastWhen, true) +
                " · guardado en el historial de " +
                ids.length +
                " factura(s).",
              "ok",
            );
            refreshTables();
            syncWaActionPanel();
            if (selectedId && findRow(selectedId)) openDrawer(findRow(selectedId));
            else if (ids[0] && findRow(ids[0])) openDrawer(findRow(ids[0]));
            if (typeof onDone === "function") onDone();
          }
        });
    });
  }

  function demoProgramar(ids) {
    openProgramarModal(ids);
  }

  function closeCargarFacturaModal() {
    if (cargarBusy) return;
    if (cargarEl) {
      cargarEl.classList.add("hidden");
      cargarEl.classList.remove("flex");
    }
  }

  function setCargarStatus(msg, tone) {
    var el = ensureCargarFacturaModal();
    var st = el.querySelector("[data-emp-fin-cargar-status]");
    if (!st) return;
    st.textContent = msg || "";
    st.className =
      "text-xs font-medium " +
      (tone === "err" ? "text-rose-600" : tone === "ok" ? "text-emerald-700" : "text-slate-500");
  }

  function setCargarBusy(on) {
    cargarBusy = !!on;
    var el = ensureCargarFacturaModal();
    var ok = el.querySelector("[data-emp-fin-cargar-ok]");
    var demo = el.querySelector("[data-emp-fin-cargar-demo]");
    var file = el.querySelector("[data-emp-fin-cargar-file]");
    var drop = el.querySelector("[data-emp-fin-cargar-drop]");
    [ok, demo].forEach(function (b) {
      if (!b) return;
      b.disabled = !!on;
      b.classList.toggle("opacity-60", !!on);
    });
    if (file) file.disabled = !!on;
    if (drop) drop.classList.toggle("pointer-events-none", !!on);
    if (ok) {
      ok.innerHTML = on
        ? '<span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> Leyendo OCR…'
        : '<span class="material-symbols-outlined text-[18px]">document_scanner</span> Cargar y leer OCR';
    }
  }

  function ensureCargarFacturaModal() {
    if (cargarEl) return cargarEl;
    cargarEl = document.createElement("div");
    cargarEl.id = "emp-fin-cargar";
    cargarEl.className =
      "hidden fixed inset-0 z-[10040] items-center justify-center bg-slate-900/40 p-4";
    cargarEl.setAttribute("role", "presentation");
    cargarEl.innerHTML =
      '<div class="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="emp-fin-cargar-titulo">' +
      '<div class="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">' +
      '<div class="min-w-0 flex items-start gap-3">' +
      '<div class="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">' +
      '<span class="material-symbols-outlined text-[22px]">document_scanner</span></div>' +
      '<div class="min-w-0">' +
      '<p class="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">Facturas de pago · CxP</p>' +
      '<h3 id="emp-fin-cargar-titulo" class="text-lg font-bold text-slate-900">Cargar factura (OCR IA)</h3>' +
      '<p class="mt-0.5 text-xs text-slate-500">PDF o imagen → OCR digitaliza CUIT, CAE, monto y vencimiento → queda en la cola de pagos.</p>' +
      "</div></div>" +
      '<button type="button" data-emp-fin-cargar-close class="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">' +
      '<span class="material-symbols-outlined text-[20px]">close</span></button>' +
      "</div>" +
      '<div class="space-y-4 overflow-y-auto px-5 py-4">' +
      '<div data-emp-fin-cargar-drop class="rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50/70 transition-colors px-4 py-8 text-center cursor-pointer">' +
      '<div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white border border-indigo-100 text-indigo-600 shadow-xs">' +
      '<span class="material-symbols-outlined text-[26px]">upload_file</span></div>' +
      '<p class="text-sm font-bold text-slate-800">Arrastrá acá el comprobante o hacé clic para elegir</p>' +
      '<p class="mt-1 text-[11px] text-slate-500">PDF, JPG, PNG · hasta 25 MB</p>' +
      '<p class="mt-3 text-xs font-semibold text-indigo-700 truncate px-2" data-emp-fin-cargar-name>Ningún archivo seleccionado</p>' +
      '<input data-emp-fin-cargar-file type="file" accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff,application/pdf,image/*" class="hidden"/>' +
      "</div>" +
      '<div class="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3 flex gap-2.5">' +
      '<span class="material-symbols-outlined text-[18px] text-slate-400 shrink-0">info</span>' +
      '<p class="text-xs text-slate-600 leading-relaxed">También podés <strong>simular una factura demo</strong> si no tenés un PDF a mano: se carga a la cola con datos de prueba listos para confirmar.</p>' +
      "</div>" +
      '<p data-emp-fin-cargar-status class="text-xs font-medium text-slate-500"></p>' +
      "</div>" +
      '<div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-4">' +
      '<button type="button" data-emp-fin-cargar-demo class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition">' +
      '<span class="material-symbols-outlined text-[16px] text-amber-500">auto_awesome</span> Factura demo</button>' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<button type="button" data-emp-fin-cargar-cancel class="inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200/70 transition">Cancelar</button>' +
      '<button type="button" data-emp-fin-cargar-ok class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition shadow-sm">' +
      '<span class="material-symbols-outlined text-[18px]">document_scanner</span> Cargar y leer OCR</button>' +
      "</div></div></div>";
    document.body.appendChild(cargarEl);

    var drop = cargarEl.querySelector("[data-emp-fin-cargar-drop]");
    var fileInp = cargarEl.querySelector("[data-emp-fin-cargar-file]");
    cargarEl.addEventListener("click", function (e) {
      // Ignorar el mismo click que abrió el modal (si no, se cierra al instante).
      if (e.target === cargarEl && !cargarBusy) {
        if (Date.now() - (cargarEl._openedAt || 0) < 400) return;
        closeCargarFacturaModal();
      }
    });
    cargarEl.querySelector("[data-emp-fin-cargar-close]").addEventListener("click", closeCargarFacturaModal);
    cargarEl.querySelector("[data-emp-fin-cargar-cancel]").addEventListener("click", closeCargarFacturaModal);
    drop.addEventListener("click", function () {
      if (!cargarBusy) fileInp.click();
    });
    fileInp.addEventListener("change", function () {
      var f = fileInp.files && fileInp.files[0];
      cargarEl._file = f || null;
      cargarEl.querySelector("[data-emp-fin-cargar-name]").textContent = f
        ? f.name + " · " + Math.max(1, Math.round(f.size / 1024)) + " KB"
        : "Ningún archivo seleccionado";
      setCargarStatus(f ? "Listo para leer con OCR." : "", "ok");
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        drop.classList.add("border-indigo-400", "bg-indigo-100/50");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        drop.classList.remove("border-indigo-400", "bg-indigo-100/50");
      });
    });
    drop.addEventListener("drop", function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      cargarEl._file = f;
      try {
        var dt = new DataTransfer();
        dt.items.add(f);
        fileInp.files = dt.files;
      } catch (_) {}
      cargarEl.querySelector("[data-emp-fin-cargar-name]").textContent =
        f.name + " · " + Math.max(1, Math.round(f.size / 1024)) + " KB";
      setCargarStatus("Listo para leer con OCR.", "ok");
    });
    cargarEl.querySelector("[data-emp-fin-cargar-ok]").addEventListener("click", function () {
      var f = cargarEl._file || (fileInp.files && fileInp.files[0]);
      if (!f) {
        setCargarStatus("Seleccioná un PDF o imagen primero.", "err");
        return;
      }
      subirFacturaOcr(f);
    });
    cargarEl.querySelector("[data-emp-fin-cargar-demo]").addEventListener("click", function () {
      crearFacturaPagarDemo();
    });
    return cargarEl;
  }

  function openCargarFacturaModal() {
    if (pageKey() !== "facturas") {
      go("/finanzas/facturas/pagos");
      setTimeout(openCargarFacturaModal, 350);
      return;
    }
    var el = ensureCargarFacturaModal();
    el._file = null;
    el._openedAt = Date.now();
    var fileInp = el.querySelector("[data-emp-fin-cargar-file]");
    if (fileInp) fileInp.value = "";
    el.querySelector("[data-emp-fin-cargar-name]").textContent = "Ningún archivo seleccionado";
    setCargarStatus("", "");
    setCargarBusy(false);
    // Diferir el show: si se agrega el overlay en el mismo click, el evento lo cierra al toque.
    setTimeout(function () {
      el._openedAt = Date.now();
      el.classList.remove("hidden");
      el.classList.add("flex");
    }, 0);
  }

  function afterFacturaCargada(fac) {
    if (!fac || !fac.id) return;
    apiRows = (apiRows || []).filter(function (r) {
      return r.id !== fac.id;
    });
    apiRows.unshift(fac);
    selectedId = fac.id;
    refreshTables();
    openDrawer(fac);
    toast(
      "Factura " +
        (fac.numero || fac.id) +
        (fac.razon_social ? " · " + fac.razon_social : "") +
        " cargada en la cola de pagos.",
      "ok",
    );
  }

  function subirFacturaOcr(file) {
    if (!file || cargarBusy) return;
    if (file.size > 25 * 1024 * 1024) {
      setCargarStatus("El archivo supera 25 MB.", "err");
      return;
    }
    setCargarBusy(true);
    setCargarStatus("Subiendo y leyendo con OCR IA…", "");
    var fd = new FormData();
    fd.append("file", file, file.name || "factura.pdf");
    api("/api/finanzas/facturas/ingest", { method: "POST", body: fd })
      .then(function (fac) {
        setCargarBusy(false);
        closeCargarFacturaModal();
        afterFacturaCargada(fac);
      })
      .catch(function (err) {
        setCargarBusy(false);
        setCargarStatus(err.message || "No se pudo leer la factura.", "err");
        toast(err.message || "No se pudo cargar la factura.", "err");
      });
  }

  function crearFacturaPagarDemo() {
    if (cargarBusy) return;
    setCargarBusy(true);
    setCargarStatus("Generando factura demo…", "");
    var n = String(Math.floor(10000 + Math.random() * 89999));
    var hoy = new Date();
    var vto = new Date(hoy.getTime() + 15 * 86400000);
    var iso = function (d) {
      return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
    };
    // PDF mínimo válido (texto embebido) para pasar por ingest OCR/IA.
    var pdf =
      "%PDF-1.1\n" +
      "1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n" +
      "2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n" +
      "3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R >> >> >>endobj\n" +
      "4 0 obj<< /Length 220 >>stream\n" +
      "BT /F1 12 Tf 50 740 Td (FACTURA A) Tj 0 -20 Td (Proveedor Demo SRL) Tj 0 -20 Td (CUIT 30-71234567-8) Tj 0 -20 Td (Nro 0001-" +
      n +
      ") Tj 0 -20 Td (Fecha " +
      iso(hoy) +
      ") Tj 0 -20 Td (Vto " +
      iso(vto) +
      ") Tj 0 -20 Td (Total 158750.50 ARS) Tj 0 -20 Td (CAE 74012345678901) Tj ET\n" +
      "endstream\nendobj\n" +
      "5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n" +
      "xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000266 00000 n \n0000000540 00000 n \n" +
      "trailer<< /Size 6 /Root 1 0 R >>\nstartxref\n609\n%%EOF\n";
    var blob = new Blob([pdf], { type: "application/pdf" });
    var file = new File([blob], "factura-demo-" + n + ".pdf", { type: "application/pdf" });
    api("/api/finanzas/facturas/ingest", {
      method: "POST",
      body: (function () {
        var fd = new FormData();
        fd.append("file", file, file.name);
        return fd;
      })(),
    })
      .then(function (fac) {
        setCargarBusy(false);
        closeCargarFacturaModal();
        afterFacturaCargada(fac);
      })
      .catch(function () {
        // Fallback local si OCR/IA no está disponible en el entorno.
        var fac = {
          id: "FAC-DEMO-" + Date.now().toString(36).toUpperCase(),
          tipo: "pagar",
          origen: "pdf",
          estado: "leida",
          tipo_comprobante: "A",
          punto_venta: "0001",
          numero: "0001-" + n,
          fecha: iso(hoy),
          fecha_vto: iso(vto),
          cuit_emisor: "30-71234567-8",
          razon_social: "Proveedor Demo SRL",
          monto: 158750.5,
          moneda: "ARS",
          cae: "74012345678901",
          confianza: 0.92,
          ocr_disponible: true,
          pasos: [
            { at: new Date().toISOString(), agente: "facturas", label: "PDF demo recibido" },
            { at: new Date().toISOString(), agente: "facturas", label: "OCR simulado · datos de prueba" },
          ],
          mensajes: [],
        };
        setCargarBusy(false);
        closeCargarFacturaModal();
        afterFacturaCargada(fac);
        toast("OCR remoto no disponible: se cargó factura demo local.", "ok");
      });
  }

  function wireOcrDropZone() {
    if (pageKey() !== "facturas") return;
    var zone = document.querySelector('[data-purpose="ocr-drag-drop-container"]');
    if (!zone || zone.getAttribute("data-emp-fin-ocr-wired") === "1") return;
    zone.setAttribute("data-emp-fin-ocr-wired", "1");
    zone.addEventListener("click", function (e) {
      if (e.target.closest("button, a, input")) return;
      openCargarFacturaModal();
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      zone.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.add("border-indigo-400", "bg-indigo-50");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      zone.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove("border-indigo-400", "bg-indigo-50");
      });
    });
    zone.addEventListener("drop", function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      openCargarFacturaModal();
      setTimeout(function () {
        var el = ensureCargarFacturaModal();
        el._file = f;
        el.querySelector("[data-emp-fin-cargar-name]").textContent =
          f.name + " · " + Math.max(1, Math.round(f.size / 1024)) + " KB";
        setCargarStatus("Listo para leer con OCR.", "ok");
        subirFacturaOcr(f);
      }, 30);
    });
  }

  function closeImportarErpModal() {
    if (importarBusy) return;
    if (importarEl) {
      importarEl.classList.add("hidden");
      importarEl.classList.remove("flex");
    }
  }

  function setImportarStatus(msg, tone) {
    var el = ensureImportarErpModal();
    var st = el.querySelector("[data-emp-fin-imp-status]");
    if (!st) return;
    st.textContent = msg || "";
    st.className =
      "text-xs font-medium " +
      (tone === "err" ? "text-rose-600" : tone === "ok" ? "text-emerald-700" : "text-slate-500");
  }

  function setImportarBusy(on) {
    importarBusy = !!on;
    var el = ensureImportarErpModal();
    el.querySelectorAll("[data-emp-fin-imp-ok], [data-emp-fin-imp-demo], [data-emp-fin-imp-csv]").forEach(function (b) {
      b.disabled = !!on;
      b.classList.toggle("opacity-60", !!on);
    });
    var ok = el.querySelector("[data-emp-fin-imp-ok]");
    if (ok) {
      ok.innerHTML = on
        ? '<span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> Importando…'
        : '<span class="material-symbols-outlined text-[18px]">upload</span> Importar factura';
    }
  }

  function isoPlusDays(days) {
    var d = new Date();
    d.setDate(d.getDate() + (days || 0));
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function ensureImportarErpModal() {
    if (importarEl) return importarEl;
    importarEl = document.createElement("div");
    importarEl.id = "emp-fin-importar";
    importarEl.className =
      "hidden fixed inset-0 z-[10040] items-center justify-center bg-slate-900/40 p-4";
    importarEl.setAttribute("role", "presentation");
    importarEl.innerHTML =
      '<div class="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="emp-fin-imp-titulo">' +
      '<div class="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">' +
      '<div class="min-w-0 flex items-start gap-3">' +
      '<div class="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">' +
      '<span class="material-symbols-outlined text-[22px]">upload_file</span></div>' +
      '<div class="min-w-0">' +
      '<p class="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Facturas de cobranza · CxC</p>' +
      '<h3 id="emp-fin-imp-titulo" class="text-lg font-bold text-slate-900">Importar ERP / Excel</h3>' +
      '<p class="mt-0.5 text-xs text-slate-500">Traé cartera desde el ERP (CSV) o cargá una factura a cobrar manualmente. Queda con historial vacío listo para gestionar.</p>' +
      "</div></div>" +
      '<button type="button" data-emp-fin-imp-close class="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">' +
      '<span class="material-symbols-outlined text-[20px]">close</span></button>' +
      "</div>" +
      '<div class="space-y-4 overflow-y-auto px-5 py-4">' +
      '<div data-emp-fin-imp-drop class="rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/70 transition-colors px-4 py-5 text-center cursor-pointer">' +
      '<div class="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white border border-emerald-100 text-emerald-600 shadow-xs">' +
      '<span class="material-symbols-outlined text-[22px]">table_view</span></div>' +
      '<p class="text-sm font-bold text-slate-800">Arrastrá un CSV del ERP o hacé clic</p>' +
      '<p class="mt-1 text-[11px] text-slate-500">Columnas: numero, cliente, cuit, monto, fecha, vencimiento, telefono</p>' +
      '<p class="mt-2 text-xs font-semibold text-emerald-700 truncate px-2" data-emp-fin-imp-name>Ningún archivo seleccionado</p>' +
      '<input data-emp-fin-imp-file type="file" accept=".csv,text/csv,text/plain" class="hidden"/>' +
      "</div>" +
      '<div class="flex items-center gap-2">' +
      '<div class="h-px flex-1 bg-slate-200"></div>' +
      '<span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">o alta manual</span>' +
      '<div class="h-px flex-1 bg-slate-200"></div>' +
      "</div>" +
      '<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">' +
      '<label class="block text-xs font-medium text-slate-500 sm:col-span-2">Cliente / razón social' +
      '<input data-emp-fin-imp-cliente type="text" class="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" placeholder="Ej. TSB Logística S.A."/>' +
      "</label>" +
      '<label class="block text-xs font-medium text-slate-500">CUIT' +
      '<input data-emp-fin-imp-cuit type="text" class="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" placeholder="30-71234567-8"/>' +
      "</label>" +
      '<label class="block text-xs font-medium text-slate-500">Nº factura' +
      '<input data-emp-fin-imp-numero type="text" class="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" placeholder="A-0003-00018499"/>' +
      "</label>" +
      '<label class="block text-xs font-medium text-slate-500">Monto' +
      '<input data-emp-fin-imp-monto type="number" min="1" step="0.01" class="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" placeholder="158750.50"/>' +
      "</label>" +
      '<label class="block text-xs font-medium text-slate-500">Teléfono WhatsApp' +
      '<input data-emp-fin-imp-tel type="text" class="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" placeholder="54911…"/>' +
      "</label>" +
      '<label class="block text-xs font-medium text-slate-500">Fecha' +
      '<input data-emp-fin-imp-fecha type="date" class="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"/>' +
      "</label>" +
      '<label class="block text-xs font-medium text-slate-500">Vencimiento' +
      '<input data-emp-fin-imp-vto type="date" class="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"/>' +
      "</label>" +
      "</div>" +
      '<p data-emp-fin-imp-status class="text-xs font-medium text-slate-500"></p>' +
      "</div>" +
      '<div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-4">' +
      '<button type="button" data-emp-fin-imp-demo class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition">' +
      '<span class="material-symbols-outlined text-[16px] text-amber-500">auto_awesome</span> Factura demo</button>' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<button type="button" data-emp-fin-imp-cancel class="inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200/70 transition">Cancelar</button>' +
      '<button type="button" data-emp-fin-imp-ok class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition shadow-sm">' +
      '<span class="material-symbols-outlined text-[18px]">upload</span> Importar factura</button>' +
      "</div></div></div>";
    document.body.appendChild(importarEl);

    var drop = importarEl.querySelector("[data-emp-fin-imp-drop]");
    var fileInp = importarEl.querySelector("[data-emp-fin-imp-file]");
    importarEl.addEventListener("click", function (e) {
      if (e.target === importarEl && !importarBusy) {
        if (Date.now() - (importarEl._openedAt || 0) < 400) return;
        closeImportarErpModal();
      }
    });
    importarEl.querySelector("[data-emp-fin-imp-close]").addEventListener("click", closeImportarErpModal);
    importarEl.querySelector("[data-emp-fin-imp-cancel]").addEventListener("click", closeImportarErpModal);
    drop.addEventListener("click", function () {
      if (!importarBusy) fileInp.click();
    });
    fileInp.addEventListener("change", function () {
      var f = fileInp.files && fileInp.files[0];
      importarEl._file = f || null;
      importarEl.querySelector("[data-emp-fin-imp-name]").textContent = f
        ? f.name + " · " + Math.max(1, Math.round(f.size / 1024)) + " KB"
        : "Ningún archivo seleccionado";
      if (f) importarCsvFile(f);
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        drop.classList.add("border-emerald-400", "bg-emerald-100/50");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        drop.classList.remove("border-emerald-400", "bg-emerald-100/50");
      });
    });
    drop.addEventListener("drop", function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      importarEl._file = f;
      importarEl.querySelector("[data-emp-fin-imp-name]").textContent =
        f.name + " · " + Math.max(1, Math.round(f.size / 1024)) + " KB";
      importarCsvFile(f);
    });
    importarEl.querySelector("[data-emp-fin-imp-ok]").addEventListener("click", confirmarImportarManual);
    importarEl.querySelector("[data-emp-fin-imp-demo]").addEventListener("click", importarFacturaDemo);
    return importarEl;
  }

  function openImportarErpModal() {
    if (pageKey() !== "facturas-cobro") {
      go("/finanzas/facturas/cobro");
      setTimeout(openImportarErpModal, 350);
      return;
    }
    var el = ensureImportarErpModal();
    el._file = null;
    el._openedAt = Date.now();
    var fileInp = el.querySelector("[data-emp-fin-imp-file]");
    if (fileInp) fileInp.value = "";
    el.querySelector("[data-emp-fin-imp-name]").textContent = "Ningún archivo seleccionado";
    el.querySelector("[data-emp-fin-imp-cliente]").value = "";
    el.querySelector("[data-emp-fin-imp-cuit]").value = "";
    el.querySelector("[data-emp-fin-imp-numero]").value = "";
    el.querySelector("[data-emp-fin-imp-monto]").value = "";
    el.querySelector("[data-emp-fin-imp-tel]").value = "";
    el.querySelector("[data-emp-fin-imp-fecha]").value = isoPlusDays(0);
    el.querySelector("[data-emp-fin-imp-vto]").value = isoPlusDays(30);
    setImportarStatus("", "");
    setImportarBusy(false);
    setTimeout(function () {
      el._openedAt = Date.now();
      el.classList.remove("hidden");
      el.classList.add("flex");
      var c = el.querySelector("[data-emp-fin-imp-cliente]");
      if (c) c.focus();
    }, 0);
  }

  function afterFacturaCobrarImportada(fac, extraMsg) {
    if (!fac || !fac.id) return;
    apiRows = (apiRows || []).filter(function (r) {
      return r.id !== fac.id;
    });
    apiRows.unshift(fac);
    selectedId = fac.id;
    refreshTables();
    openDrawer(fac);
    toast(
      extraMsg ||
        ("Factura " +
          (fac.numero || fac.id) +
          (fac.razon_social ? " · " + fac.razon_social : "") +
          " importada a cartera CxC."),
      "ok",
    );
  }

  function postFacturaSistema(body) {
    return api("/api/finanzas/facturas/sistema", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  function confirmarImportarManual() {
    var el = ensureImportarErpModal();
    var numero = String(el.querySelector("[data-emp-fin-imp-numero]").value || "").trim();
    var monto = Number(el.querySelector("[data-emp-fin-imp-monto]").value);
    var cliente = String(el.querySelector("[data-emp-fin-imp-cliente]").value || "").trim();
    if (!numero) {
      setImportarStatus("Completá el número de factura.", "err");
      return;
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      setImportarStatus("Monto inválido.", "err");
      return;
    }
    setImportarBusy(true);
    setImportarStatus("Importando a cartera…", "");
    postFacturaSistema({
      numero: numero,
      monto: monto,
      razon_social: cliente || "Cliente importado",
      cuit: el.querySelector("[data-emp-fin-imp-cuit]").value || null,
      telefono: el.querySelector("[data-emp-fin-imp-tel]").value || null,
      fecha: el.querySelector("[data-emp-fin-imp-fecha]").value || null,
      fecha_vto: el.querySelector("[data-emp-fin-imp-vto]").value || null,
      tipo_comprobante: "A",
    })
      .then(function (fac) {
        setImportarBusy(false);
        closeImportarErpModal();
        afterFacturaCobrarImportada(fac);
      })
      .catch(function (err) {
        setImportarBusy(false);
        setImportarStatus(err.message || "No se pudo importar.", "err");
        toast(err.message || "No se pudo importar.", "err");
      });
  }

  function importarFacturaDemo() {
    if (importarBusy) return;
    setImportarBusy(true);
    setImportarStatus("Generando factura demo…", "");
    var n = "A-0003-" + String(10000000 + Math.floor(Math.random() * 89999999)).slice(0, 8);
    postFacturaSistema({
      numero: n,
      monto: 248500 + Math.floor(Math.random() * 900000),
      razon_social: "Cliente Demo Import ERP",
      cuit: "30-70998877-1",
      telefono: "5491133788190",
      fecha: isoPlusDays(-5),
      fecha_vto: isoPlusDays(20),
      tipo_comprobante: "A",
    })
      .then(function (fac) {
        setImportarBusy(false);
        closeImportarErpModal();
        afterFacturaCobrarImportada(fac, "Factura demo importada a cartera CxC.");
      })
      .catch(function (err) {
        setImportarBusy(false);
        setImportarStatus(err.message || "No se pudo crear la demo.", "err");
      });
  }

  function parseCsvLine(line) {
    var out = [];
    var cur = "";
    var q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') {
        if (q && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = !q;
      } else if ((ch === "," || ch === ";") && !q) {
        out.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function parseCsvFacturas(text) {
    var lines = String(text || "")
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .filter(function (l) {
        return l.trim();
      });
    if (!lines.length) return [];
    var headers = parseCsvLine(lines[0]).map(function (h) {
      return fold(h);
    });
    var idx = function (names) {
      for (var i = 0; i < names.length; i++) {
        var j = headers.indexOf(names[i]);
        if (j >= 0) return j;
      }
      return -1;
    };
    var iNum = idx(["numero", "nro", "factura", "nro_factura", "comprobante"]);
    var iCli = idx(["cliente", "razon_social", "razon social", "nombre"]);
    var iCuit = idx(["cuit", "cuit_cliente", "cuit emisor"]);
    var iMonto = idx(["monto", "importe", "total", "saldo"]);
    var iFecha = idx(["fecha", "fecha_emision", "emision"]);
    var iVto = idx(["vencimiento", "fecha_vto", "vto", "fecha_vencimiento"]);
    var iTel = idx(["telefono", "tel", "whatsapp", "celular"]);
    var rows = [];
    for (var r = 1; r < lines.length; r++) {
      var cols = parseCsvLine(lines[r]);
      var numero = iNum >= 0 ? cols[iNum] : cols[0];
      var montoRaw = iMonto >= 0 ? cols[iMonto] : cols[3];
      var monto = Number(String(montoRaw || "").replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, ""));
      if (!numero || !Number.isFinite(monto) || monto <= 0) continue;
      rows.push({
        numero: numero,
        razon_social: (iCli >= 0 ? cols[iCli] : cols[1]) || "Cliente CSV",
        cuit: iCuit >= 0 ? cols[iCuit] : null,
        monto: monto,
        fecha: iFecha >= 0 ? cols[iFecha] : isoPlusDays(0),
        fecha_vto: iVto >= 0 ? cols[iVto] : isoPlusDays(30),
        telefono: iTel >= 0 ? cols[iTel] : null,
        tipo_comprobante: "A",
      });
    }
    return rows;
  }

  function importarCsvFile(file) {
    if (!file || importarBusy) return;
    var name = String(file.name || "").toLowerCase();
    if (/\.xlsx?$/.test(name)) {
      setImportarStatus("Por ahora usá CSV (exportá el Excel a CSV). O cargá una Factura demo.", "err");
      return;
    }
    setImportarBusy(true);
    setImportarStatus("Leyendo CSV…", "");
    var reader = new FileReader();
    reader.onload = function () {
      var rows = parseCsvFacturas(String(reader.result || ""));
      if (!rows.length) {
        setImportarBusy(false);
        setImportarStatus("No encontré filas válidas. Revisá columnas numero/cliente/monto.", "err");
        return;
      }
      setImportarStatus("Importando " + rows.length + " factura(s)…", "");
      var done = 0;
      var ok = 0;
      var last = null;
      var fail = null;
      rows.slice(0, 25).forEach(function (body) {
        postFacturaSistema(body)
          .then(function (fac) {
            ok += 1;
            last = fac;
            if (fac && fac.id) {
              apiRows = (apiRows || []).filter(function (r) {
                return r.id !== fac.id;
              });
              apiRows.unshift(fac);
            }
          })
          .catch(function (err) {
            fail = err.message || "Error";
          })
          .then(function () {
            done += 1;
            if (done >= Math.min(rows.length, 25)) {
              setImportarBusy(false);
              refreshTables();
              if (ok) {
                closeImportarErpModal();
                if (last) openDrawer(last);
                toast("Importadas " + ok + " factura(s) desde CSV a cartera CxC.", "ok");
              } else {
                setImportarStatus(fail || "No se pudo importar ninguna fila.", "err");
              }
            }
          });
      });
    };
    reader.onerror = function () {
      setImportarBusy(false);
      setImportarStatus("No se pudo leer el archivo.", "err");
    };
    reader.readAsText(file);
  }

  function wireErpImportDropZone() {
    if (pageKey() !== "facturas-cobro") return;
    var zone = document.querySelector('[data-purpose="erp-import-drop-container"]');
    if (!zone || zone.getAttribute("data-emp-fin-erp-wired") === "1") return;
    zone.setAttribute("data-emp-fin-erp-wired", "1");
    zone.addEventListener("click", function (e) {
      if (e.target.closest("button, a, input")) return;
      openImportarErpModal();
    });
    ["dragenter", "dragover"].forEach(function (ev) {
      zone.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.add("border-indigo-400", "bg-indigo-50");
      });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      zone.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove("border-indigo-400", "bg-indigo-50");
      });
    });
    zone.addEventListener("drop", function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      openImportarErpModal();
      if (!f) return;
      setTimeout(function () {
        var el = ensureImportarErpModal();
        el._file = f;
        el.querySelector("[data-emp-fin-imp-name]").textContent =
          f.name + " · " + Math.max(1, Math.round(f.size / 1024)) + " KB";
        importarCsvFile(f);
      }, 40);
    });
  }

  function registrarConsultaCliente(row) {
    if (!row || !row.id) {
      toast("Seleccioná una factura primero.", "err");
      return;
    }
    var texto = window.prompt(
      "Consulta del cliente sobre " + (row.numero || row.id) + ":",
      "¿Pueden confirmar si recibieron el comprobante / reenviar POD?",
    );
    if (texto == null) return;
    texto = String(texto).trim();
    if (!texto) {
      toast("Mensaje vacío.", "err");
      return;
    }
    api("/api/finanzas/facturas/" + encodeURIComponent(row.id) + "/mensajes", {
      method: "POST",
      body: JSON.stringify({ direction: "in", canal: "whatsapp", texto: texto, from: "cliente" }),
    })
      .then(function (fac) {
        if (fac && fac.id) {
          apiRows = (apiRows || []).map(function (r) {
            return r.id === fac.id ? fac : r;
          });
          if (!apiRows.some(function (r) { return r.id === fac.id; })) apiRows.unshift(fac);
          openDrawer(fac);
        }
        toast("Consulta del cliente guardada en el historial de la factura.", "ok");
        refreshTables();
      })
      .catch(function (err) {
        toast(err.message || "No se pudo guardar la consulta.", "err");
      });
  }

  function demoCobrar(row) {
    if (!row || !row.id) {
      go("/finanzas/facturas/cobranzas");
      return;
    }
    var s = saldo(localOf(row));
    if (s <= 0) {
      toast("Esa factura ya figura saldada en la demo.", "ok");
      return;
    }
    var apply = Math.max(1, Math.round(s));
    var cliente = row.razon_social || row.cliente || "Cliente";
    var numeroFactura = row.numero || row.id;

    if (!window.EMPLIADOS_MODAL || !window.EMPLIADOS_MODAL.confirm) {
      console.warn("EMPLIADOS_MODAL no disponible, ejecutando sin confirmación");
      ejecutarCobro();
      return;
    }

    window.EMPLIADOS_MODAL.confirm({
      title: "Confirmar cobro de factura",
      message:
        "¿Registrar cobro de " +
        money(apply) +
        "?\n\n" +
        "Factura: " +
        numeroFactura +
        "\n" +
        "Cliente: " +
        cliente +
        "\n" +
        "Saldo pendiente: " +
        money(s) +
        "\n\nEsta acción registrará el cobro en la pasarela de pagos.",
      confirmText: "Confirmar cobro",
      cancelText: "Cancelar",
      confirmClass: "bg-emerald-700 text-white hover:bg-emerald-800",
      onConfirm: ejecutarCobro,
    });

    function ejecutarCobro() {
      patchLocal(row.id, {
        monto_aplicado: Number(row.monto_aplicado || 0) + apply,
        demo_pagada: true,
        estado: "saldada",
        demo_nota: "Cobro demo imputado " + money(apply),
      });
      // intentar pasarela demo
      api("/api/finanzas/pasarela", {
        method: "POST",
        body: JSON.stringify({
          monto: apply,
          numero_factura: row.numero,
          cuit: row.cuit || row.cuit_emisor,
          external_ref: "demo-" + row.id + "-" + Date.now(),
        }),
      })
        .then(function () {
          toast("Cobro demo registrado e imputado a " + (row.numero || row.id) + ".", "ok");
          return reloadData();
        })
        .catch(function () {
          toast("Cobro demo local en " + (row.numero || row.id) + " (API pasarela no disponible).", "ok");
          refreshTables();
        });
    }
  }

  function demoPagar(row) {
    if (!row || !row.id) {
      toast("Elegí una factura a pagar.", "err");
      return;
    }

    var monto = Number(row.monto || 0);
    var cliente = row.razon_social || row.proveedor || "Proveedor";
    var numeroFactura = row.numero || row.id;

    if (!window.EMPLIADOS_MODAL || !window.EMPLIADOS_MODAL.confirm) {
      console.warn("EMPLIADOS_MODAL no disponible, ejecutando sin confirmación");
      ejecutarPago();
      return;
    }

    window.EMPLIADOS_MODAL.confirm({
      title: "Confirmar pago/autorización de factura",
      message:
        "¿Autorizar pago de " +
        money(monto) +
        "?\n\n" +
        "Factura: " +
        numeroFactura +
        "\n" +
        "Proveedor: " +
        cliente +
        "\n\nEsta acción marcará la factura como pagada/autorizada.",
      confirmText: "Confirmar pago",
      cancelText: "Cancelar",
      confirmClass: "bg-emerald-700 text-white hover:bg-emerald-800",
      onConfirm: ejecutarPago,
    });

    function ejecutarPago() {
      patchLocal(row.id, {
        demo_pagada: true,
        estado: "pagada",
        monto_aplicado: Number(row.monto || 0),
        demo_nota: "Pago/autorización demo",
      });
      api("/api/finanzas/facturas/" + encodeURIComponent(row.id), {
        method: "PATCH",
        body: JSON.stringify({ estado: "confirmada" }),
      }).catch(function () {});
      toast("Factura " + (row.numero || "") + " marcada como autorizada (demo).", "ok");
      refreshTables();
    }
  }

  function demoConciliar(row) {
    if (pageKey() === "conciliacion" && pasarelaMatch && pasarelaMatch.facturaId) {
      aprobarPasarelaMatch();
      return;
    }
    var pending = cobros.filter(function (c) {
      return c.estado !== "aplicado";
    });
    var cobroId = null;
    var tr = null;
    try {
      tr = document.activeElement && document.activeElement.closest
        ? document.activeElement.closest("tr[data-emp-fin-cobro]")
        : null;
    } catch (e) {}
    if (tr) cobroId = tr.getAttribute("data-emp-fin-cobro");
    if (!cobroId && pending[0]) cobroId = pending[0].id;

    if (!row || !row.id) {
      toast("Elegí un movimiento o factura para conciliar.", "err");
      return;
    }

    var monto = Number(row.monto || 0);
    var cliente = row.razon_social || row.cliente || "Cliente";
    var numeroFactura = row.numero || row.id;
    var mensajeBase =
      "¿Conciliar cobro con la factura " +
      numeroFactura +
      "?\n\n" +
      "Cliente: " +
      cliente +
      "\n" +
      "Monto: " +
      money(monto);

    if (!window.EMPLIADOS_MODAL || !window.EMPLIADOS_MODAL.confirm) {
      console.warn("EMPLIADOS_MODAL no disponible, ejecutando sin confirmación");
      ejecutarConciliacion();
      return;
    }

    window.EMPLIADOS_MODAL.confirm({
      title: "Confirmar conciliación de cobro",
      message: cobroId
        ? mensajeBase + "\n\nSe aplicará el cobro #" + cobroId + " a esta factura."
        : mensajeBase + "\n\nSe registrará un auto-match del cobro.",
      confirmText: "Confirmar conciliación",
      cancelText: "Cancelar",
      confirmClass: "bg-emerald-700 text-white hover:bg-emerald-800",
      onConfirm: ejecutarConciliacion,
    });

    function ejecutarConciliacion() {
      if (cobroId) {
        api("/api/finanzas/cobros/" + encodeURIComponent(cobroId) + "/conciliar", {
          method: "POST",
          body: JSON.stringify({ factura_id: row.id }),
        })
          .then(function () {
            toast("Conciliación aplicada a " + (row.numero || row.id) + ".", "ok");
            return reloadData();
          })
          .catch(function () {
            patchLocal(row.id, {
              demo_nota: "Match local",
              monto_aplicado: Number(row.monto || 0),
              demo_pagada: true,
              estado: "saldada",
            });
            toast("Conciliación local aplicada a " + (row.numero || row.id) + ".", "ok");
            refreshTables();
          });
        return;
      }
      patchLocal(row.id, {
        demo_nota: "Auto-match",
        monto_aplicado: Number(row.monto || 0),
        demo_pagada: true,
        estado: "saldada",
      });
      toast("Ingreso + auto-match aplicado en " + (row.numero || "fila") + ".", "ok");
      refreshTables();
    }
  }

  function findFacturaByNumero(nro) {
    var want = fold(extractFacturaNumero(nro)).replace(/\s/g, "");
    if (!want) return null;
    var list = apiRows.map(localOf);
    for (var i = 0; i < list.length; i++) {
      var n = fold(list[i].numero || "").replace(/\s/g, "");
      if (n && (n === want || n.indexOf(want) >= 0 || want.indexOf(n) >= 0)) return list[i];
    }
    return null;
  }

  function pickPasarelaTarget() {
    var pending = cobros.filter(function (c) {
      return c && c.estado !== "aplicado";
    });
    if (pending[0]) {
      var fac =
        (pending[0].factura_id && findRow(pending[0].factura_id)) ||
        findFacturaByNumero(pending[0].factura_numero) ||
        null;
      return { cobro: pending[0], fac: fac };
    }
    var open = apiRows.map(localOf).filter(function (r) {
      return saldo(r) > 0.009;
    });
    return { cobro: null, fac: open[0] || null };
  }

  function paintPasarelaMatch(state) {
    pasarelaMatch = state || null;
    var root = document.querySelector("[data-emp-fin-pasarela]");
    if (!root) return;
    var score = root.querySelector("[data-emp-fin-match-score]");
    var vect = root.querySelector("[data-emp-fin-match-vectores]");
    var grade = root.querySelector("[data-emp-fin-match-grade]");
    var evt = root.querySelector("[data-emp-fin-match-evt]");
    var bruto = root.querySelector("[data-emp-fin-match-bruto]");
    var iibb = root.querySelector("[data-emp-fin-match-iibb]");
    var neto = root.querySelector("[data-emp-fin-match-neto]");
    var facEl = root.querySelector("[data-emp-fin-match-fac]");
    var status = root.querySelector("[data-emp-fin-match-status]");
    if (!state) {
      if (score) score.textContent = "—";
      if (vect) vect.textContent = "Completá el aviso de pasarela para evaluar el match.";
      if (grade) grade.textContent = "—";
      if (evt) evt.textContent = "#—";
      if (bruto) bruto.textContent = "—";
      if (iibb) iibb.textContent = "—";
      if (neto) neto.textContent = "—";
      if (facEl) facEl.textContent = "—";
      if (status) status.textContent = "";
      return;
    }
    if (score) score.textContent = state.scoreLabel || "—";
    if (vect) vect.textContent = state.vectores || "";
    if (grade) grade.textContent = state.grade || "—";
    if (evt) evt.textContent = state.evt || "#—";
    if (bruto) bruto.textContent = moneyFine(state.bruto);
    if (iibb) iibb.textContent = state.iibb > 0 ? "- " + moneyFine(state.iibb) : moneyFine(0);
    if (neto) neto.textContent = moneyFine(state.neto);
    if (facEl) facEl.textContent = state.facturaNumero || "—";
    if (status) status.textContent = state.statusText || "";
  }

  function buildMatchState(opts) {
    opts = opts || {};
    var fac = opts.fac || null;
    var neto = Number(opts.neto);
    var bruto = fac ? Number(fac.monto || 0) : neto;
    var iibb = Math.max(0, Math.round((bruto - neto) * 100) / 100);
    if (iibb < 0.01 && fac && bruto > 0) {
      iibb = Math.round(bruto * 0.015 * 100) / 100;
      bruto = Math.round((neto + iibb) * 100) / 100;
    }
    var matched = Boolean(fac);
    var aplicado = opts.aplicado === true;
    var score = matched ? (aplicado ? 99.2 : 97.4) : 42.0;
    var grade = matched ? (aplicado ? "A+" : "A") : "C";
    var vectors = matched
      ? "Vectores: CUIT, factura, monto" + (iibb > 0.01 ? " e IIBB." : ".")
      : "Sin factura candidata clara · revisión manual.";
    return {
      cobroId: opts.cobroId || null,
      facturaId: fac ? fac.id : null,
      facturaNumero: fac ? fac.numero : opts.facturaNumero || null,
      monto: neto,
      bruto: bruto,
      iibb: iibb,
      neto: neto,
      score: score,
      scoreLabel: score.toFixed(1) + "% " + (aplicado ? "Confirmed" : matched ? "Match listo" : "Bajo"),
      grade: grade,
      vectores: vectors,
      evt: opts.evt || "#EVT-" + String(Date.now()).slice(-5),
      aplicado: aplicado,
      statusText: aplicado
        ? "Cobro imputado · conciliación aplicada."
        : matched
          ? "Match listo · aprobá para imputar el cobro a la factura."
          : "Registrado sin match · observá o elegí otra factura.",
    };
  }

  function fillPasarelaForm(target) {
    var root = document.querySelector("[data-emp-fin-pasarela]");
    if (!root) return;
    target = target || pickPasarelaTarget();
    var fac = target.fac;
    var cobro = target.cobro;
    var montoEl = root.querySelector("[data-emp-fin-pasarela-monto]");
    var refEl = root.querySelector("[data-emp-fin-pasarela-ref]");
    var facEl = root.querySelector("[data-emp-fin-pasarela-factura]");
    var cuitEl = root.querySelector("[data-emp-fin-pasarela-cuit]");
    var razonEl = root.querySelector("[data-emp-fin-pasarela-razon]");
    var obsEl = root.querySelector("[data-emp-fin-pasarela-obs]");
    if (!fac && !cobro) return;
    var monto = cobro ? Number(cobro.monto) : fac ? saldo(fac) : 0;
    // Demo con retención IIBB 1.5% si el cobro aún no existe y hay saldo completo
    if (!cobro && fac && Math.abs(monto - Number(fac.monto || 0)) < 0.5) {
      monto = Math.round(Number(fac.monto) * 0.985 * 100) / 100;
    }
    if (montoEl && !String(montoEl.value || "").trim()) montoEl.value = formatMoneyAR(monto);
    if (refEl && !String(refEl.value || "").trim()) {
      refEl.value =
        (cobro && cobro.external_ref) ||
        "OP-MP-" + String(100000000 + Math.floor(Math.random() * 899999999));
    }
    if (facEl && !String(facEl.value || "").trim()) {
      var nro = (cobro && cobro.factura_numero) || (fac && fac.numero) || "";
      var rz = (fac && fac.razon_social) || "";
      facEl.value = nro ? nro + (rz ? " · " + rz : "") : "";
    }
    if (cuitEl && !String(cuitEl.value || "").trim()) {
      cuitEl.value = (fac && (fac.cuit || fac.cuit_emisor)) || (cobro && cobro.cuit) || "";
    }
    if (razonEl && !String(razonEl.value || "").trim()) {
      razonEl.value = (fac && fac.razon_social) || "";
    }
    if (obsEl && !String(obsEl.value || "").trim()) {
      obsEl.value =
        "Pago pasarela contra " +
        (((cobro && cobro.factura_numero) || (fac && fac.numero) || "factura") +
          " · Retención IIBB estimada 1.5%");
    }
  }

  function readPasarelaForm() {
    var root = document.querySelector("[data-emp-fin-pasarela]");
    if (!root) return null;
    var monto = parseMoneyAR((root.querySelector("[data-emp-fin-pasarela-monto]") || {}).value);
    var ref = String((root.querySelector("[data-emp-fin-pasarela-ref]") || {}).value || "").trim();
    var facturaRaw = String((root.querySelector("[data-emp-fin-pasarela-factura]") || {}).value || "").trim();
    var cuit = String((root.querySelector("[data-emp-fin-pasarela-cuit]") || {}).value || "").trim();
    var razon = String((root.querySelector("[data-emp-fin-pasarela-razon]") || {}).value || "").trim();
    var obs = String((root.querySelector("[data-emp-fin-pasarela-obs]") || {}).value || "").trim();
    var canal = String((root.querySelector("[data-emp-fin-pasarela-canal]") || {}).value || "").trim();
    return {
      monto: monto,
      ref: ref,
      facturaRaw: facturaRaw,
      numero: extractFacturaNumero(facturaRaw),
      cuit: cuit,
      razon: razon,
      obs: obs,
      canal: canal,
    };
  }

  function aplicarLocalPasarela(fac, monto, cobroId, ref) {
    if (fac && fac.id) {
      var aplicado = Number(fac.monto_aplicado || 0) + Number(monto || 0);
      var nextSaldo = Math.max(0, Number(fac.monto || 0) - aplicado);
      patchLocal(fac.id, {
        monto_aplicado: aplicado,
        estado: nextSaldo < 0.01 ? "saldada" : "parcial",
        demo_pagada: nextSaldo < 0.01,
        demo_nota: "Cobro pasarela " + money(monto) + " · ref " + (ref || cobroId || ""),
        demo_flag: null,
      });
    }
    var localCobro = {
      id: cobroId || "COB-LOC-" + Date.now(),
      origen: "pasarela",
      estado: "aplicado",
      monto: Number(monto),
      moneda: "ARS",
      external_ref: ref || null,
      cuit: fac && (fac.cuit || fac.cuit_emisor),
      factura_id: fac && fac.id,
      factura_numero: fac && fac.numero,
      settled_at: new Date().toISOString(),
      pasarela: "Mercado Pago",
    };
    cobros = [localCobro].concat(
      cobros.filter(function (c) {
        return c.id !== localCobro.id;
      }),
    );
    return localCobro;
  }

  function ejecutarPasarela() {
    var form = readPasarelaForm();
    if (!form || !Number.isFinite(form.monto) || form.monto <= 0) {
      toast("Ingresá un monto percibido válido.", "err");
      return;
    }
    var fac = findFacturaByNumero(form.numero);
    if (!fac && form.cuit) {
      var cuitDigits = String(form.cuit).replace(/\D/g, "");
      fac =
        apiRows.map(localOf).find(function (r) {
          return String(r.cuit_emisor || r.cuit || "").replace(/\D/g, "") === cuitDigits && saldo(r) > 0;
        }) || null;
    }
    if (!fac) fac = pickPasarelaTarget().fac;

    var cliente = (fac && fac.razon_social) || form.razon || "Cliente";
    var numeroFactura = form.numero || (fac && fac.numero) || "—";

    if (!window.EMPLIADOS_MODAL || !window.EMPLIADOS_MODAL.confirm) {
      console.warn("EMPLIADOS_MODAL no disponible, ejecutando sin confirmación");
      ejecutarRegistroPasarela();
      return;
    }

    window.EMPLIADOS_MODAL.confirm({
      title: "Confirmar registro de cobro en pasarela",
      message:
        "¿Registrar cobro de " +
        money(form.monto) +
        " en la pasarela?\n\n" +
        "Factura: " +
        numeroFactura +
        "\n" +
        "Cliente: " +
        cliente +
        "\n" +
        "Canal: " +
        (form.canal || "Mercado Pago") +
        "\n\nSe intentará conciliar automáticamente con la factura correspondiente.",
      confirmText: "Registrar cobro",
      cancelText: "Cancelar",
      confirmClass: "bg-emerald-700 text-white hover:bg-emerald-800",
      onConfirm: ejecutarRegistroPasarela,
    });

    function ejecutarRegistroPasarela() {
      var external = form.ref || "OP-MP-" + Date.now();
      var statusEl = document.querySelector("[data-emp-fin-pasarela-canal-status]");
      if (statusEl) statusEl.textContent = "Registrando cobro · evaluando auto-match…";

      // Sin numero_factura en el body: el cobro queda pendiente y el panel pide aprobación.
      api("/api/finanzas/pasarela", {
        method: "POST",
        body: JSON.stringify({
          monto: form.monto,
          cuit: form.cuit || (fac && (fac.cuit || fac.cuit_emisor)) || null,
          external_ref: external,
          metadata: {
            canal: form.canal,
            observaciones: form.obs,
            numero_sugerido: form.numero,
            razon_social: form.razon,
          },
        }),
      })
        .then(function (cobro) {
          var state = buildMatchState({
            fac: fac,
            neto: Number(cobro.monto || form.monto),
            cobroId: cobro.id,
            facturaNumero: form.numero,
            evt: "#EVT-" + String(cobro.id || "").replace(/\D/g, "").slice(-5),
            aplicado: cobro.estado === "aplicado",
          });
          if (cobro.estado === "aplicado" && fac) {
            state.statusText = "La pasarela ya imputó el cobro a " + (fac.numero || fac.id) + ".";
          }
          paintPasarelaMatch(state);
          if (statusEl) statusEl.textContent = "Canal webhook activo · cobro " + (cobro.external_ref || cobro.id);
          toast(
            cobro.estado === "aplicado"
              ? "Ingreso registrado y conciliado automáticamente."
              : "Ingreso registrado · match listo para aprobar.",
            "ok",
          );
          return reloadData().then(function () {
            fillPasarelaForm({ cobro: cobro, fac: fac });
          });
        })
        .catch(function () {
          // Fallback local: deja match listo; Aprobar imputa en localStorage.
          var cobroId = "COB-LOC-" + Date.now();
          var state = buildMatchState({
            fac: fac,
            neto: form.monto,
            cobroId: cobroId,
            facturaNumero: form.numero,
            aplicado: false,
          });
          cobros = [
            {
              id: cobroId,
              origen: "pasarela",
              estado: "pendiente",
              monto: form.monto,
              moneda: "ARS",
              external_ref: external,
              cuit: form.cuit,
              factura_id: null,
              factura_numero: form.numero || (fac && fac.numero),
              settled_at: new Date().toISOString(),
              pasarela: form.canal || "Mercado Pago",
            },
          ].concat(cobros);
          paintPasarelaMatch(state);
          if (statusEl) statusEl.textContent = "Cobro local · listo para aprobar conciliación";
          toast("Ingreso registrado · match listo para aprobar.", "ok");
          refreshTables();
        });
    }
  }

  function aprobarPasarelaMatch() {
    var state = pasarelaMatch;
    if (!state || !state.facturaId) {
      var form = readPasarelaForm();
      var fac = form && findFacturaByNumero(form.numero);
      if (!fac) {
        toast("No hay factura match para aprobar.", "err");
        return;
      }
      state = buildMatchState({
        fac: fac,
        neto: form ? form.monto : saldo(fac),
        cobroId: null,
        aplicado: false,
      });
      pasarelaMatch = state;
    }
    if (state.aplicado) {
      toast("Esa conciliación ya está aplicada.", "ok");
      return;
    }
    var fac = findRow(state.facturaId);
    var cobroId = state.cobroId;

    if (!window.EMPLIADOS_MODAL || !window.EMPLIADOS_MODAL.confirm) {
      console.warn("EMPLIADOS_MODAL no disponible, ejecutando sin confirmación");
      ejecutarAprobacionPasarela();
      return;
    }

    var cliente = (fac && fac.razon_social) || "Cliente";
    var numeroFactura = state.facturaNumero || (fac && fac.numero) || "—";
    var monto = state.neto || 0;

    window.EMPLIADOS_MODAL.confirm({
      title: "Aprobar conciliación automática",
      message:
        "¿Aprobar el match automático de pasarela?\n\n" +
        "Factura: " +
        numeroFactura +
        "\n" +
        "Cliente: " +
        cliente +
        "\n" +
        "Monto: " +
        money(monto) +
        "\n" +
        "Confianza: " +
        (state.scoreLabel || "Alta") +
        "\n\nSe aplicará el cobro a la factura correspondiente.",
      confirmText: "Aprobar conciliación",
      cancelText: "Cancelar",
      confirmClass: "bg-emerald-700 text-white hover:bg-emerald-800",
      onConfirm: ejecutarAprobacionPasarela,
    });

    function ejecutarAprobacionPasarela() {
      if (cobroId && String(cobroId).indexOf("COB-LOC-") !== 0) {
        api("/api/finanzas/cobros/" + encodeURIComponent(cobroId) + "/conciliar", {
          method: "POST",
          body: JSON.stringify({ factura_id: state.facturaId }),
        })
          .then(function () {
            toast("Conciliación automática aprobada · " + (state.facturaNumero || state.facturaId), "ok");
            paintPasarelaMatch(
              Object.assign({}, state, {
                aplicado: true,
                scoreLabel: "99.2% Confirmed",
                grade: "A+",
                statusText: "Conciliación aprobada e imputada.",
              }),
            );
            return reloadData();
          })
          .catch(function () {
            aplicarLocalPasarela(fac, state.neto, cobroId, state.evt);
            paintPasarelaMatch(
              Object.assign({}, state, {
                aplicado: true,
                scoreLabel: "99.2% Confirmed",
                grade: "A+",
                statusText: "Conciliación aprobada (local).",
              }),
            );
            toast("Conciliación automática aprobada · " + (state.facturaNumero || state.facturaId), "ok");
            refreshTables();
          });
        return;
      }
      aplicarLocalPasarela(fac, state.neto, cobroId || "COB-LOC-" + Date.now(), state.evt);
      paintPasarelaMatch(
        Object.assign({}, state, {
          aplicado: true,
          scoreLabel: "99.2% Confirmed",
          grade: "A+",
          statusText: "Conciliación aprobada e imputada.",
        }),
      );
      toast("Conciliación automática aprobada · " + (state.facturaNumero || state.facturaId), "ok");
      refreshTables();
    }
  }

  function observarDiscrepanciaPasarela() {
    var state = pasarelaMatch;
    var facId = state && state.facturaId;
    if (!facId) {
      var form = readPasarelaForm();
      var fac = form && findFacturaByNumero(form.numero);
      facId = fac && fac.id;
    }
    if (facId) {
      patchLocal(facId, { demo_flag: "discrepancia", demo_nota: "Discrepancia observada en conciliación" });
    }
    paintPasarelaMatch(
      state
        ? Object.assign({}, state, {
            scoreLabel: "— Observada",
            grade: "!",
            vectores: "Discrepancia marcada · queda fuera del auto-match hasta revisión.",
            statusText: "Observada · no se imputó el cobro.",
          })
        : null,
    );
    toast("Discrepancia marcada para revisión.", "ok");
    refreshTables();
  }

  function wirePasarelaPanel() {
    if (pageKey() !== "conciliacion") return;
    var root = document.querySelector("[data-emp-fin-pasarela]");
    if (!root || root.getAttribute("data-emp-fin-pasarela-wired")) return;
    root.setAttribute("data-emp-fin-pasarela-wired", "1");
    var form = root.querySelector("[data-emp-fin-pasarela-form]");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        ejecutarPasarela();
      });
    }
    var submitBtn = root.querySelector("[data-emp-fin-pasarela-submit]");
    if (submitBtn) {
      submitBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        ejecutarPasarela();
      });
    }
    var aprobar = root.querySelector("[data-emp-fin-match-aprobar]");
    if (aprobar) {
      aprobar.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        aprobarPasarelaMatch();
      });
    }
    var disc = root.querySelector("[data-emp-fin-match-discrepancia]");
    if (disc) {
      disc.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        observarDiscrepanciaPasarela();
      });
    }
    fillPasarelaForm();
  }

  function handleAction(kind, btn, row) {
    row = row || (selectedId ? findRow(selectedId) : null) || rowFromEl(btn);
    if (kind === "more") {
      openMenu(btn, row);
      return;
    }
    if (kind === "historial" || kind === "gestionar" || kind === "detalle") {
      if (kind === "detalle" && (pageKey() === "clientes" || pageKey() === "cobranza")) {
        openCuentaFicha(row || selectedClienteKey, "cliente");
        return;
      }
      if (kind === "detalle" && pageKey() === "facturas") {
        openCuentaFicha(row || selectedClienteKey, "proveedor");
        return;
      }
      openDrawer(row || { numero: "Sin ID", razon_social: "Fila de demostración", pasos: [], mensajes: [] });
      return;
    }
    if (kind === "msg_cliente") {
      registrarConsultaCliente(row);
      return;
    }
    if (kind === "ver_cobranza" || kind === "ficha_cliente") {
      openCuentaFicha(row || selectedClienteKey, "cliente");
      return;
    }
    if (kind === "ficha_proveedor") {
      openCuentaFicha(row || selectedClienteKey, "proveedor");
      return;
    }
    if (kind === "nuevo_cobro") {
      go("/finanzas/facturas/cobranzas");
      return;
    }
    if (kind === "cobrar") {
      demoCobrar(row);
      return;
    }
    if (kind === "pagar") {
      demoPagar(row);
      return;
    }
    if (kind === "chat" || kind === "comunicar") {
      if (row && row.id) demoComunicar([row.id]);
      else go("/finanzas/comunicacion");
      return;
    }
    if (kind === "comunicar_masivo" || kind === "enviar_seleccion") {
      var ids = selectedIds();
      if (!ids.length) {
        toast("Seleccioná al menos una factura.", "err");
        return;
      }
      demoComunicar(ids);
      return;
    }
    if (kind === "enviar_prueba" || kind === "enviar_wa") {
      var waIds = selectedIds();
      var panel = document.querySelector("[data-emp-fin-wa-panel]");
      var waId = panel && panel.getAttribute("data-emp-fin-wa-id");
      if (!waIds.length && waId) waIds = [waId];
      if (!waIds.length && row && row.id) waIds = [row.id];
      if (!waIds.length && apiRows[0]) waIds = [apiRows[0].id];
      demoComunicar(waIds);
      return;
    }
    if (kind === "ver_comprobante") {
      var target = waTargetRow() || row;
      if (!target) {
        toast("Seleccioná una factura primero.", "err");
        return;
      }
      openDrawer(target);
      return;
    }
    if (kind === "programar") {
      var progIds = selectedIds();
      if (!progIds.length && row && row.id) progIds = [row.id];
      demoProgramar(progIds);
      return;
    }
    if (kind === "ir_conciliacion") {
      go("/finanzas/conciliacion");
      return;
    }
    if (kind === "pasarela_submit") {
      ejecutarPasarela();
      return;
    }
    if (kind === "conciliar") {
      if (pageKey() === "conciliacion") {
        aprobarPasarelaMatch();
        return;
      }
      if (!(row && row.id)) {
        go("/finanzas/conciliacion");
        return;
      }
      demoConciliar(row);
      return;
    }
    if (kind === "discrepancia") {
      if (pageKey() === "conciliacion") {
        observarDiscrepanciaPasarela();
        return;
      }
      if (row && row.id) patchLocal(row.id, { demo_flag: "discrepancia", demo_nota: "Discrepancia marcada" });
      toast("Discrepancia marcada para revisión.", "ok");
      refreshTables();
      return;
    }
    if (kind === "debin") {
      if (row && row.id) patchLocal(row.id, { demo_nota: "Link DEBIN demo generado" });
      toast("Link DEBIN/QR de prueba generado (no cobra en banco real).", "ok");
      return;
    }
    if (kind === "sync") {
      toast("Sincronización demo OK · datos de prueba refrescardos.", "ok");
      reloadData();
      return;
    }
    if (kind === "export") {
      var lines = ["numero,cliente,saldo,estado"];
      apiRows.map(localOf).forEach(function (r) {
        lines.push([r.numero, r.razon_social, saldo(r), estadoFactura(r).label].map(function (x) {
          return '"' + String(x || "").replace(/"/g, '""') + '"';
        }).join(","));
      });
      var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "finanzas-demo.csv";
      a.click();
      toast("Export CSV demo descargado.", "ok");
      return;
    }
    if (kind === "export_row") {
      copyText((row && (row.numero || row.razon_social)) || "");
      return;
    }
    if (kind === "cargar_factura") {
      openCargarFacturaModal();
      return;
    }
    if (kind === "importar_erp") {
      openImportarErpModal();
      return;
    }
    if (kind === "nuevo_cliente") {
      toast("Alta de cliente: en esta demo los clientes salen de las facturas a cobrar.", "ok");
      go("/finanzas/clientes");
      return;
    }
    if (kind === "plantilla") {
      toast("Plantilla demo activa. Podés editar el texto en Comunicación y enviar prueba demo.", "ok");
      return;
    }
    if (kind === "filtros") {
      toast("Usá chips de estado + buscador. Filtro actual: " + filter + ".", "ok");
      return;
    }
    if (kind === "pager") {
      toast("Listado demo completo en una página (filtros aplican sobre todas las filas).", "ok");
      return;
    }
  }

  function actionKind(btn) {
    var forced = btn.getAttribute("data-emp-fin-act");
    if (forced) return forced;
    var t = fold(btn.textContent || "");
    var title = fold(btn.getAttribute("title") || btn.getAttribute("aria-label") || "");
    var all = (t + " " + title).trim();
    if (btn.closest("[data-emp-fin-menu], #emp-fin-menu, #emp-fin-drawer")) return null;
    if (btn.getAttribute("data-emp-fin-chip")) return null;
    if (/notifications/.test(btn.textContent || "") && btn.querySelector(".material-symbols-outlined")) return null;
    if (all.indexOf("nuevo cobro") >= 0) return "nuevo_cobro";
    if (all.indexOf("ver cobranza") >= 0 || all.indexOf("ver cobranzas") >= 0) return "ver_cobranza";
    if (all.indexOf("ver historial") >= 0 || all.indexOf("historial") >= 0) return "historial";
    if (all.indexOf("ver / gestionar") >= 0 || all.indexOf("ver/gestionar") >= 0 || all.indexOf("gestionar") >= 0) return "gestionar";
    if (all.indexOf("ver cliente") >= 0 || all.indexOf("historia clinica") >= 0) return "ficha_cliente";
    if (all.indexOf("ver proveedor") >= 0 || all.indexOf("ver recibo") >= 0) return pageKey() === "facturas" ? "ficha_proveedor" : "detalle";
    if (all === "cobrar" || all.indexOf("registrar pago") >= 0) return "cobrar";
    if (all.indexOf("pagadas") >= 0) return null;
    if (/(^|\s)pagar(\s|\/|$)/.test(all) || all.indexOf("autorizar") >= 0) return "pagar";
    if (all.indexOf("comunicar seleccionadas") >= 0 || all.indexOf("enviar recordatorio a seleccionado") >= 0) return "enviar_seleccion";
    if (all.indexOf("recordatorio masivo") >= 0 || all.indexOf("emitir reclamo") >= 0 || all.indexOf("comunicar masivo") >= 0) return "comunicar_masivo";
    if (all.indexOf("comunicar") >= 0 || all.indexOf("reclamar") >= 0 || all.indexOf("intimar") >= 0 || all.indexOf("recordar") >= 0 || all.indexOf("anticipar") >= 0) return "comunicar";
    if ((all === "chat" || title.indexOf("whatsapp") >= 0) && btn.querySelector(".material-symbols-outlined, .fa-solid, i, svg")) return "chat";
    if (all.indexOf("enviar prueba") >= 0) return "enviar_prueba";
    if (all.indexOf("programar envio") >= 0) return "programar";
    if (all.indexOf("enviar recordatorio por whatsapp") >= 0) return "enviar_wa";
    if (all.indexOf("ver detalle de comprobante") >= 0) return "ver_comprobante";
    if (all.indexOf("enviar recordatorio") >= 0) return "comunicar_masivo";
    if (all.indexOf("conciliacion con extracto") >= 0) return "ir_conciliacion";
    if (all.indexOf("registrar ingreso") >= 0 || all.indexOf("ejecutar auto-match") >= 0) return "pasarela_submit";
    if (all.indexOf("aprobar conciliacion") >= 0 || all.indexOf("conciliar") === 0) return "conciliar";
    if (all.indexOf("observar discrepancia") >= 0 || all === "ajustar" || all === "auditar") return "discrepancia";
    if (all.indexOf("generar link") >= 0 || all.indexOf("debin") >= 0) return "debin";
    if (all.indexOf("sincronizar") >= 0) return "sync";
    if (all.indexOf("exportar") >= 0 || all.indexOf("descargar informe") >= 0) return "export";
    if (all.indexOf("cargar factura") >= 0 || all.indexOf("ocr") >= 0) return "cargar_factura";
    if (all.indexOf("importar erp") >= 0 || all.indexOf("importar excel") >= 0 || all.indexOf("importar") >= 0) return "importar_erp";
    if (all.indexOf("registrar nuevo cliente") >= 0) return "nuevo_cliente";
    if (all.indexOf("nueva plantilla") >= 0 || all.indexOf("editar plantilla") >= 0) return "plantilla";
    if (all.indexOf("detalle") >= 0 || all.indexOf("ver detalle") >= 0) return "detalle";
    if (all.indexOf("filtros") >= 0) return "filtros";
    if (all === "anterior" || all === "siguiente" || /^\d+$/.test(t)) return "pager";
    if (all === "more_vert" || all.indexOf("mas opciones") >= 0 || all.indexOf("más opciones") >= 0) return "more";
    if (btn.querySelector(".material-symbols-outlined") && /more_vert/.test(btn.textContent || "")) return "more";
    return null;
  }

  function wireActions() {
    if (document.documentElement.getAttribute("data-emp-fin-actions")) return;
    document.documentElement.setAttribute("data-emp-fin-actions", "1");
    document.addEventListener(
      "click",
      function (e) {
        if (e.target.closest && e.target.closest("#emp-fin-menu")) return;
        var nameHit = e.target.closest("[data-emp-fin-open-cliente]");
        if (nameHit) {
          e.preventDefault();
          e.stopPropagation();
          closeMenu();
          openCuentaFicha(
            rowFromEl(nameHit) || nameHit.getAttribute("data-emp-fin-open-cliente"),
            pageKey() === "facturas" ? "proveedor" : "cliente",
          );
          return;
        }
        var rowHit = e.target.closest("tr[data-emp-fin-cliente]");
        if (rowHit && !e.target.closest("button, a, input, label") && pageKey() === "clientes") {
          e.preventDefault();
          e.stopPropagation();
          closeMenu();
          openCuentaFicha(rowFromEl(rowHit) || rowHit.getAttribute("data-emp-fin-cliente"), "cliente");
          return;
        }
        var facRow = e.target.closest("tr[data-emp-fin-id]");
        if (
          facRow &&
          (pageKey() === "facturas" || pageKey() === "facturas-cobro" || pageKey() === "cobranza") &&
          !e.target.closest("button, a, input, label") &&
          !e.target.closest("#emp-fin-ficha, #emp-fin-drawer")
        ) {
          e.preventDefault();
          e.stopPropagation();
          closeMenu();
          if (pageKey() === "facturas-cobro") {
            openDrawer(rowFromEl(facRow));
            return;
          }
          openCuentaFicha(rowFromEl(facRow), pageKey() === "facturas" ? "proveedor" : "cliente");
          return;
        }
        var btn = e.target.closest("button");
        if (!btn) {
          closeMenu();
          return;
        }
        if (btn.closest("[data-emp-desk-chat], [data-emp-shell='chrome'], [data-emp-notif]")) return;
        if (!btn.closest("main, aside, [data-purpose], #emp-fin-drawer, #emp-fin-ficha")) return;
        var kind = actionKind(btn);
        if (!kind) {
          if (!btn.closest("#emp-fin-menu")) closeMenu();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        handleAction(kind, btn, rowFromEl(btn));
      },
      true,
    );
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeMenu();
        closeDrawer();
        closeFicha();
        closeCargarFacturaModal();
        closeProgramarModal();
        closeImportarErpModal();
      }
    });
  }

  function setKpiByLabel(labelPart, value) {
    var want = fold(labelPart);
    document.querySelectorAll("main .font-label-caps, main span, main div, main p").forEach(function (el) {
      var txt = fold(el.textContent || "");
      if (txt !== want && txt.indexOf(want) !== 0) return;
      if ((el.textContent || "").length > 48) return;
      var card = el.closest(".bg-surface-container-lowest, .rounded-xl, .rounded-2xl, .border, .bg-white");
      if (!card) return;
      var metric = card.querySelector(".font-code-table, .text-metric-stat, .text-2xl, .text-3xl, .font-black, .font-extrabold, .text-xl");
      if (metric && metric !== el) metric.textContent = value;
    });
  }

  function paintResumen(res) {
    if (!res || typeof res !== "object") return;
    if (res.cartera_abierta != null) {
      setKpiByLabel("Deuda Pendiente", money(res.cartera_abierta));
      setKpiByLabel("Cartera abierta", money(res.cartera_abierta));
      setKpiByLabel("Cartera Total a Cobrar", money(res.cartera_abierta));
      setKpiByLabel("Total a Cobrar (Cartera)", money(res.cartera_abierta));
    }
    if (res.cobrado != null) {
      setKpiByLabel("Monto Total Cobrado", money(res.cobrado));
      setKpiByLabel("Cobrado este Mes", money(res.cobrado));
    }
    if (res.eficiencia != null) setKpiByLabel("Eficiencia de Cobro", String(res.eficiencia) + "%");
    if (res.vencidas != null) setKpiByLabel("Facturas vencidas", String(res.vencidas));
    if (res.pendiente_conciliar != null) setKpiByLabel("Pendiente de conciliar", money(res.pendiente_conciliar));
    if (res.facturas_cobrar != null) setKpiByLabel("Clientes con saldo", String(res.facturas_cobrar));
  }

  function paintCobranzaKpis(rows) {
    if (pageKey() !== "cobranza") return;
    rows = (rows || []).map(localOf);
    var cartera = 0;
    var cobrado = 0;
    var vencido = 0;
    var activas = 0;
    var wa = 0;
    var now = new Date();
    rows.forEach(function (r) {
      var s = saldo(r);
      var aplicado = Number(r.monto_aplicado || 0);
      cobrado += aplicado;
      if (s > 0.009) {
        activas += 1;
        cartera += s;
        var vto = r.fecha_vto ? new Date(r.fecha_vto) : null;
        if (vto && !isNaN(vto) && (now - vto) / 86400000 > 30) vencido += s;
      }
      (r.pasos || []).forEach(function (p) {
        if (fold(p.canal || "").indexOf("whatsapp") >= 0 || fold(p.agente || "").indexOf("comunicacion") >= 0) wa += 1;
      });
      if (r.demo_comunicada) wa += 1;
    });
    setKpiByLabel("Total a Cobrar (Cartera)", money(cartera));
    setKpiByLabel("Cobrado este Mes", money(cobrado));
    setKpiByLabel("Saldo Vencido (>30 Días)", money(vencido));
    setKpiByLabel("Saldo Vencido", money(vencido));
    setKpiByLabel("Recordatorios Enviados (WA)", String(wa || rows.filter(function (r) { return r.demo_comunicada; }).length));
    // footers bajo KPI cartera
    document.querySelectorAll("main .font-body-sm, main span").forEach(function (el) {
      var t = String(el.textContent || "");
      if (/\d+\s+facturas activas/i.test(t) && el.children.length === 0) {
        el.textContent = activas + " facturas activas · Demo Empliados";
      }
    });
  }

  function lastWaContact(row) {
    var pasos = (row && row.pasos) || [];
    for (var i = pasos.length - 1; i >= 0; i--) {
      var p = pasos[i];
      var canal = fold(p.canal || "");
      var agente = fold(p.agente || "");
      if (canal.indexOf("whatsapp") >= 0 || agente.indexOf("comunicacion") >= 0 || /whatsapp|aviso|recordatorio/i.test(p.label || "")) {
        return {
          at: p.at,
          label: p.label || "Contacto WhatsApp",
          ok: p.ok !== false,
        };
      }
    }
    if (row && row.demo_comunicada) {
      return { at: row.demo_comunicada_at || new Date().toISOString(), label: "Comunicación demo", ok: true };
    }
    return null;
  }

  function actionsHtml(row) {
    var key = pageKey();
    if (key === "facturas") {
      return (
        '<button type="button" class="px-2 py-1 bg-indigo-600 text-white rounded text-xs font-semibold">Pagar / Autorizar</button>' +
        '<button type="button" class="p-1 text-outline hover:text-on-surface rounded" title="Más opciones"><span class="material-symbols-outlined text-[18px]">more_vert</span></button>'
      );
    }
    if (key === "facturas-cobro") {
      return (
        '<button type="button" class="px-2 py-1 bg-surface-container-high hover:bg-surface-container-highest text-on-surface rounded text-xs font-semibold" title="Registrar Pago">Cobrar</button>' +
        '<button type="button" class="p-1 text-outline hover:text-on-surface rounded" title="Más opciones"><span class="material-symbols-outlined text-[18px]">more_vert</span></button>'
      );
    }
    if (key === "clientes") {
      return (
        '<button type="button" class="px-2 py-1 border border-slate-200 rounded text-xs font-semibold">Ver cobranza</button>' +
        '<button type="button" class="p-1 text-slate-400 hover:text-slate-700 rounded" aria-label="Más opciones" title="Más opciones"><span class="material-symbols-outlined text-[18px]">more_vert</span></button>'
      );
    }
    return (
      '<button type="button" class="px-2 py-1 bg-surface-container-high hover:bg-surface-container-highest text-on-surface rounded text-xs font-semibold" title="Registrar Pago">Cobrar</button>' +
      '<button type="button" class="p-1 text-emerald-600 hover:bg-emerald-50 rounded" title="Enviar Recordatorio WhatsApp"><span class="material-symbols-outlined text-[18px]">chat</span></button>' +
      '<button type="button" class="p-1 text-outline hover:text-on-surface rounded" title="Más opciones"><span class="material-symbols-outlined text-[18px]">more_vert</span></button>'
    );
  }

  function isoOffset(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function demoPaso(days, agente, label, extra) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(11, 0, 0, 0);
    return Object.assign({ at: d.toISOString(), agente: agente, label: label }, extra || {});
  }

  /** Asegura variedad de estados en Cobranza para que los chips filtren con sentido. */
  function enrichCobrarDemo(rows) {
    var list = (rows || []).map(localOf);
    var byId = {};
    list.forEach(function (r) {
      byId[r.id] = r;
    });
    // Parcial: si MYE no tiene aplicado, forzar demo local
    if (byId["FAC-SYS-0003"] && Number(byId["FAC-SYS-0003"].monto_aplicado || 0) < 1) {
      byId["FAC-SYS-0003"] = Object.assign({}, byId["FAC-SYS-0003"], {
        monto_aplicado: 120000,
        estado: "parcial",
      });
    }
    var extras = [
      {
        id: "FAC-SYS-0004",
        tipo: "cobrar",
        numero: "A-0002-00005501",
        razon_social: "Andes Cargo SRL",
        cuit_emisor: "30-74444444-1",
        fecha: isoOffset(-45),
        fecha_vto: isoOffset(-15),
        monto: 540000,
        monto_aplicado: 540000,
        estado: "saldada",
        demo_pagada: true,
        pasos: [demoPaso(-14, "conciliacion", "Cobro total conciliado · factura al día")],
      },
      {
        id: "FAC-SYS-0005",
        tipo: "cobrar",
        numero: "A-0005-00001220",
        razon_social: "Cuyo Express",
        cuit_emisor: "30-75555555-8",
        fecha: isoOffset(-2),
        fecha_vto: isoOffset(12),
        monto: 275000,
        monto_aplicado: 0,
        estado: "abierta",
        pasos: [demoPaso(-2, "facturas", "Emitida · flete Cuyo Express")],
      },
    ];
    extras.forEach(function (ex) {
      if (!byId[ex.id]) byId[ex.id] = ex;
    });
    return Object.keys(byId).map(function (k) {
      return byId[k];
    });
  }

  function demoPagarRows() {
    return [
      {
        id: "FAC-PAY-001",
        tipo: "pagar",
        numero: "FA-0003-00112",
        razon_social: "YPF Distribución",
        cuit_emisor: "30-54667674-9",
        fecha: isoOffset(-12),
        fecha_vto: isoOffset(3),
        monto: 2180000,
        monto_aplicado: 0,
        estado: "abierta",
        pasos: [
          demoPaso(-12, "facturas", "OCR + validación CUIT AFIP"),
          demoPaso(-2, "facturas", "Matching remito/OC OK · pendiente autorización"),
        ],
      },
      {
        id: "FAC-PAY-002",
        tipo: "pagar",
        numero: "FA-0003-00118",
        razon_social: "Neumáticos del Sur",
        cuit_emisor: "30-71112223-4",
        fecha: isoOffset(-20),
        fecha_vto: isoOffset(-8),
        monto: 420000,
        monto_aplicado: 420000,
        estado: "saldada",
        demo_pagada: true,
        pasos: [
          demoPaso(-20, "facturas", "Factura cargada por OCR"),
          demoPaso(-9, "conciliacion", "Pago autorizado y conciliado"),
        ],
      },
      {
        id: "FAC-PAY-003",
        tipo: "pagar",
        numero: "FA-0001-000884",
        razon_social: "Shell Argentina",
        cuit_emisor: "30-50123456-9",
        fecha: isoOffset(-5),
        fecha_vto: isoOffset(5),
        monto: 980000,
        monto_aplicado: 0,
        estado: "abierta",
        pasos: [demoPaso(-5, "facturas", "Ingreso manual · pendiente de pago")],
      },
      {
        id: "FAC-PAY-004",
        tipo: "pagar",
        numero: "FA-0002-000441",
        razon_social: "Mercado Libre Logistic",
        cuit_emisor: "30-70987654-1",
        fecha: isoOffset(-40),
        fecha_vto: isoOffset(-15),
        monto: 312000,
        monto_aplicado: 0,
        estado: "abierta",
        pasos: [
          demoPaso(-40, "facturas", "Factura ingresada"),
          demoPaso(-10, "facturas", "Alerta de vencimiento · sin autorización"),
        ],
      },
      {
        id: "FAC-PAY-005",
        tipo: "pagar",
        numero: "FA-0004-000210",
        razon_social: "Pirelli Neumáticos",
        cuit_emisor: "30-69874512-3",
        fecha: isoOffset(-10),
        fecha_vto: isoOffset(2),
        monto: 756000,
        monto_aplicado: 0,
        estado: "abierta",
        pasos: [demoPaso(-10, "facturas", "OCR OK · retenciones estimadas")],
      },
      {
        id: "FAC-PAY-006",
        tipo: "pagar",
        numero: "FA-0005-000099",
        razon_social: "Telecom Arg.",
        cuit_emisor: "30-65432109-8",
        fecha: isoOffset(-25),
        fecha_vto: isoOffset(-2),
        monto: 145000,
        monto_aplicado: 145000,
        estado: "saldada",
        demo_pagada: true,
        pasos: [
          demoPaso(-25, "facturas", "Servicios · factura cargada"),
          demoPaso(-3, "conciliacion", "Debitado y conciliado"),
        ],
      },
      {
        id: "FAC-PAY-007",
        tipo: "pagar",
        numero: "FA-0006-000333",
        razon_social: "Axion Energy",
        cuit_emisor: "30-61234567-0",
        fecha: isoOffset(-3),
        fecha_vto: isoOffset(10),
        monto: 1540000,
        monto_aplicado: 0,
        estado: "abierta",
        pasos: [demoPaso(-3, "facturas", "Combustible · en revisión")],
      },
      {
        id: "FAC-PAY-008",
        tipo: "pagar",
        numero: "FA-0007-000512",
        razon_social: "Iveco Argentina",
        cuit_emisor: "30-58765432-2",
        fecha: isoOffset(-18),
        fecha_vto: isoOffset(-1),
        monto: 890000,
        monto_aplicado: 0,
        estado: "abierta",
        pasos: [
          demoPaso(-18, "facturas", "Repuestos · cargada"),
          demoPaso(-1, "facturas", "Vencida · pendiente de caja"),
        ],
      },
    ];
  }

  function renderRows(rows) {
    var tbody = document.querySelector("main table tbody");
    if (!tbody) return;
    var key = pageKey();
    rows = (rows || []).map(localOf);
    if (!rows.length && key === "facturas") {
      rows = demoPagarRows().map(localOf);
      apiRows = rows.slice();
    }
    if (!rows.length) {
      tbody.innerHTML = '<tr><td class="py-6 px-4 text-sm text-slate-500" colspan="8">Sin datos de prueba en este listado.</td></tr>';
      return;
    }
    if (key === "clientes") {
      var byClient = {};
      rows.forEach(function (r) {
        var k = clienteKeyOf(r);
        if (!byClient[k]) {
          byClient[k] = {
            key: k,
            razon_social: r.razon_social,
            cuit: r.cuit || r.cuit_emisor,
            saldo: 0,
            n: 0,
            abiertas: 0,
            vencidas: 0,
            id: r.id,
            ultimo: null,
            plazo: 30,
          };
        }
        var s = saldo(r);
        byClient[k].saldo += s;
        byClient[k].n += 1;
        if (s > 0.009) byClient[k].abiertas += 1;
        var st = estadoFactura(r);
        if (st.key === "vencidas") byClient[k].vencidas += 1;
        var payAt = Number(r.monto_aplicado || 0) > 0 ? r.updated_at || r.fecha : null;
        if (payAt && (!byClient[k].ultimo || payAt > byClient[k].ultimo)) byClient[k].ultimo = payAt;
        if (r.fecha && r.fecha_vto) {
          var em = new Date(r.fecha);
          var vt = new Date(r.fecha_vto);
          if (!isNaN(em) && !isNaN(vt)) byClient[k].plazo = Math.max(1, Math.round((vt - em) / 86400000));
        }
      });
      var clients = Object.keys(byClient).map(function (k) {
        return byClient[k];
      });
      tbody.innerHTML = clients
        .map(function (c) {
          var inicial = String(c.razon_social || "?").trim().charAt(0).toUpperCase() || "?";
          var estadoLabel = c.vencidas > 0 ? "Vencido" : c.saldo > 0 ? "Saldo corriente" : "Al día";
          var estadoCls =
            c.vencidas > 0
              ? "bg-rose-50 text-rose-700 border-rose-200"
              : c.saldo > 0
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-emerald-50 text-emerald-700 border-emerald-200";
          var dot =
            c.vencidas > 0 ? "bg-rose-500" : c.saldo > 0 ? "bg-amber-500" : "bg-emerald-500";
          return (
            '<tr class="hover:bg-slate-50/90 transition-colors cursor-pointer" data-emp-fin-cliente="' +
            esc(c.key) +
            '" data-emp-fin-id="' +
            esc(c.id) +
            '">' +
            '<td class="py-3.5 px-4">' +
            '<div class="flex items-center gap-2.5">' +
            '<div class="w-8 h-8 rounded-md bg-blue-100 text-blue-700 font-black flex items-center justify-center text-xs">' +
            esc(inicial) +
            "</div><div>" +
            '<span data-emp-fin-open-cliente="' +
            esc(c.key) +
            '" class="font-bold text-slate-900 block hover:text-blue-600 cursor-pointer">' +
            esc(c.razon_social || "—") +
            '</span><span class="text-[10px] text-slate-400 font-mono">' +
            esc(c.cuit || "") +
            "</span></div></div></td>" +
            '<td class="py-3.5 px-4 font-mono text-slate-600">' +
            esc(c.cuit || "—") +
            "</td>" +
            '<td class="py-3.5 px-4 text-center"><span class="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">' +
            c.abiertas +
            "</span></td>" +
            '<td class="py-3.5 px-4 font-mono font-bold text-slate-900">' +
            esc(money(c.saldo)) +
            "</td>" +
            '<td class="py-3.5 px-4 text-center text-slate-500">' +
            c.plazo +
            " días</td>" +
            '<td class="py-3.5 px-4 font-mono text-slate-600">' +
            esc(c.ultimo ? fmtDate(c.ultimo) : "—") +
            "</td>" +
            '<td class="py-3.5 px-4 text-center"><span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ' +
            estadoCls +
            '"><span class="w-1.5 h-1.5 rounded-full ' +
            dot +
            '"></span> ' +
            esc(estadoLabel) +
            "</span></td>" +
            '<td class="py-3.5 px-4 text-right pr-6"><div class="inline-flex items-center justify-end gap-2">' +
            actionsHtml(c) +
            "</div></td></tr>"
          );
        })
        .join("");
    } else if (isFacturasList()) {
      var cobroList = key === "facturas-cobro";
      tbody.innerHTML = rows
        .slice(0, 40)
        .map(function (r) {
          var st = estadoFactura(r);
          var paid = st.key === "al_dia";
          var ck = clienteKeyOf(r);
          var primaryBtn = cobroList
            ? paid
              ? '<button type="button" class="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded">Ver historial</button>'
              : '<button type="button" class="px-2.5 py-1 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded shadow-xs">Ver / Gestionar</button>'
            : paid
              ? '<button type="button" class="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded">Ver Recibo</button>'
              : '<button type="button" class="px-2.5 py-1 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded shadow-xs">Pagar / Autorizar</button>';
          return (
            '<tr class="hover:bg-slate-50/80 transition-colors cursor-pointer" data-emp-fin-id="' +
            esc(r.id) +
            '" data-emp-fin-cliente="' +
            esc(ck) +
            '">' +
            '<td class="py-3.5 px-4 whitespace-nowrap"><span class="font-mono font-bold text-slate-900 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">' +
            esc(r.numero || r.id) +
            "</span></td>" +
            '<td class="py-3.5 px-4"><div data-emp-fin-open-cliente="' +
            esc(ck) +
            '" class="font-bold text-slate-900 hover:text-blue-600 cursor-pointer">' +
            esc(r.razon_social || "—") +
            '</div><div class="text-[11px] text-slate-400 font-normal">' +
            esc(r.descripcion || r.concepto || (cobroList ? "Factura a cobrar" : "Factura a pagar")) +
            "</div></td>" +
            '<td class="py-3.5 px-4 whitespace-nowrap font-mono text-slate-600 text-[11px]">' +
            esc(r.cuit || r.cuit_emisor || r.cuit_receptor || "—") +
            "</td>" +
            '<td class="py-3.5 px-4 whitespace-nowrap text-slate-600">' +
            esc(fmtDate(r.fecha)) +
            "</td>" +
            '<td class="py-3.5 px-4 whitespace-nowrap">' +
            esc(fmtDate(r.fecha_vto)) +
            "</td>" +
            '<td class="py-3.5 px-4 whitespace-nowrap text-right font-bold text-slate-900 font-mono text-sm">' +
            esc(money(r.monto != null ? r.monto : saldo(r))) +
            "</td>" +
            '<td class="py-3.5 px-4 whitespace-nowrap text-center"><span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ' +
            st.cls +
            '">' +
            esc(paid && r.tipo === "pagar" ? "Pagada" : st.label) +
            "</span></td>" +
            '<td class="py-3.5 px-4 whitespace-nowrap text-right"><div class="inline-flex items-center gap-1.5 justify-end">' +
            primaryBtn +
            '<button type="button" class="p-1 text-slate-400 hover:text-slate-700 rounded" title="Más opciones"><span class="material-symbols-outlined text-[18px]">more_vert</span></button>' +
            "</div></td></tr>"
          );
        })
        .join("");
    } else if (key === "cobranza") {
      tbody.innerHTML = rows
        .slice(0, 40)
        .map(function (r) {
          var st = estadoFactura(r);
          var ck = clienteKeyOf(r);
          var s = saldo(r);
          var aplicado = Number(r.monto_aplicado || 0);
          var wa = lastWaContact(r);
          var vtoHint = "";
          if (st.key === "vencidas" && r.fecha_vto) {
            var days = Math.max(0, Math.round((Date.now() - new Date(r.fecha_vto).getTime()) / 86400000));
            vtoHint = '<span class="inline-block mt-0.5 text-rose-600 font-bold text-[10px]">Vencida hace ' + days + "d</span>";
          } else if (st.key === "por_vencer" && r.fecha_vto) {
            var left = Math.max(0, Math.round((new Date(r.fecha_vto).getTime() - Date.now()) / 86400000));
            vtoHint = '<span class="inline-block mt-0.5 text-amber-700 font-bold text-[10px]">Vence en ' + left + "d</span>";
          }
          return (
            '<tr class="hover:bg-slate-50/80 transition-colors" data-emp-fin-id="' +
            esc(r.id) +
            '" data-emp-fin-cliente="' +
            esc(ck) +
            '">' +
            '<td class="px-3 py-3 text-center"><input class="w-4 h-4 rounded border-slate-300" type="checkbox"/></td>' +
            '<td class="px-3 py-3"><div class="flex flex-col"><span class="font-mono font-semibold text-slate-900">' +
            esc(r.numero || r.id) +
            '</span><span class="text-[11px] text-slate-400 mt-0.5">Viaje / remito demo</span></div></td>' +
            '<td class="px-3 py-3"><div class="flex flex-col">' +
            '<span data-emp-fin-open-cliente="' +
            esc(ck) +
            '" class="font-semibold text-slate-900 hover:text-blue-600 cursor-pointer">' +
            esc(r.razon_social || "—") +
            '</span><span class="text-[11px] text-slate-500">CUIT: ' +
            esc(r.cuit || r.cuit_emisor || "—") +
            (r.email ? " · " + esc(r.email) : "") +
            "</span></div></td>" +
            '<td class="px-3 py-3"><div class="flex flex-col"><span class="font-mono text-[12px] text-slate-600">' +
            esc(fmtDate(r.fecha)) +
            " → <strong class=\"text-slate-900\">" +
            esc(fmtDate(r.fecha_vto)) +
            "</strong></span>" +
            vtoHint +
            "</div></td>" +
            '<td class="px-3 py-3 text-right font-mono text-slate-800">' +
            esc(money(r.monto)) +
            "</td>" +
            '<td class="px-3 py-3 text-right font-mono text-slate-500">' +
            esc(money(aplicado)) +
            "</td>" +
            '<td class="px-3 py-3 text-right font-mono font-bold text-slate-900">' +
            esc(money(s)) +
            "</td>" +
            '<td class="px-3 py-3 text-center"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ' +
            st.cls +
            '"><span class="w-1.5 h-1.5 rounded-full ' +
            (st.key === "vencidas" ? "bg-rose-600" : st.key === "por_vencer" ? "bg-amber-500" : st.key === "en_gestion" ? "bg-sky-500" : "bg-emerald-500") +
            '"></span>' +
            esc(st.label) +
            "</span></td>" +
            '<td class="px-3 py-3">' +
            (wa
              ? '<div class="flex items-center gap-1.5 text-[11px] text-slate-600"><span class="material-symbols-outlined text-[16px] text-emerald-600">chat</span><span>' +
                esc(fmtDate(wa.at, true)) +
                (wa.ok ? ' · <span class="text-emerald-700 font-semibold">Leído</span>' : "") +
                "</span></div>"
              : '<span class="text-[11px] text-slate-400">Sin contacto WA</span>') +
            "</td>" +
            '<td class="px-3 py-3 text-right"><div class="inline-flex items-center justify-end gap-1.5">' +
            '<button type="button" class="px-2.5 py-1 rounded text-[11px] font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50" title="Registrar Pago">Cobrar</button>' +
            '<button type="button" class="p-1 rounded text-emerald-600 hover:bg-emerald-50" title="Enviar Recordatorio WhatsApp"><span class="material-symbols-outlined text-[18px]">chat</span></button>' +
            '<button type="button" class="p-1 rounded text-slate-400 hover:text-slate-700" title="Más opciones"><span class="material-symbols-outlined text-[18px]">more_vert</span></button>' +
            "</div></td></tr>"
          );
        })
        .join("");
      paintCobranzaKpis(rows);
      updateComunicarSeleccionadasBtn();
      syncWaActionPanel();
    } else {
      tbody.innerHTML = rows
        .slice(0, 40)
        .map(function (r) {
          var st = estadoFactura(r);
          return (
            '<tr class="hover:bg-surface-container-low transition-colors group" data-emp-fin-id="' +
            esc(r.id) +
            '">' +
            '<td class="py-3 px-4"><input class="rounded border-outline-variant h-4 w-4" type="checkbox"/></td>' +
            '<td class="py-3 px-4 font-code-table font-semibold text-sm">' +
            esc(r.numero || r.id) +
            "</td>" +
            '<td class="py-3 px-4"><div class="font-semibold text-sm">' +
            esc(r.razon_social || "—") +
            '</div><div class="text-[11px] text-slate-400 font-mono">' +
            esc(r.cuit || r.cuit_emisor || r.cuit_receptor || "") +
            "</div></td>" +
            '<td class="py-3 px-4 text-sm">' +
            esc(r.fecha_vto || r.fecha || "—") +
            "</td>" +
            '<td class="py-3 px-4 text-right font-code-table font-bold text-sm">' +
            esc(money(saldo(r))) +
            "</td>" +
            '<td class="py-3 px-4 text-center"><span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ' +
            st.cls +
            '">' +
            esc(st.label) +
            "</span></td>" +
            '<td class="py-3 px-4 text-right"><div class="inline-flex items-center gap-1 justify-end">' +
            actionsHtml(r) +
            "</div></td></tr>"
          );
        })
        .join("");
    }
    // marcar more buttons explicitly
    tbody.querySelectorAll('button[title="Más opciones"], button[aria-label="Más opciones"]').forEach(function (b) {
      b.setAttribute("data-emp-fin-more", "1");
    });
    wireCheckboxes();
    applyFilters();
  }

  function renderConciliacion() {
    var tbody = document.querySelector("main table tbody");
    if (!tbody) return;
    var rows = cobros.length
      ? cobros
      : apiRows.slice(0, 8).map(function (f, i) {
          return {
            id: "demo-cobro-" + i,
            monto: Math.round(saldo(localOf(f)) * 0.4) || Number(f.monto || 0) || 1000,
            estado: i % 3 === 0 ? "pendiente" : "aplicado",
            factura_id: f.id,
            factura_numero: f.numero,
            external_ref: "DEMO-" + (1000 + i),
            cuit: f.cuit_emisor || f.cuit,
            created_at: f.fecha || f.updated_at || "",
            pasarela: i % 2 === 0 ? "Mercado Pago" : "Interbanking",
          };
        });
    tbody.innerHTML = rows
      .map(function (c) {
        var fac = c.factura_id ? findRow(c.factura_id) : null;
        var aplicado = c.estado === "aplicado";
        var label = aplicado ? "Conciliado" : "Pendiente";
        var stKey = aplicado ? "al_dia" : "pendientes";
        var cls = aplicado
          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
          : "bg-amber-50 text-amber-800 border-amber-200";
        return (
          '<tr class="hover:bg-slate-50/80" data-emp-fin-id="' +
          esc(fac ? fac.id : "") +
          '" data-emp-fin-cobro="' +
          esc(c.id) +
          '" data-emp-fin-status="' +
          stKey +
          '">' +
          '<td class="px-4 py-3 font-mono text-sm font-semibold text-indigo-700">' +
          esc(c.external_ref || c.id) +
          "</td>" +
          '<td class="px-4 py-3"><div class="font-medium text-slate-900">' +
          esc((fac && fac.razon_social) || c.cuit || "Pasarela demo") +
          '</div><div class="font-mono text-[11px] text-slate-500">' +
          esc((fac && (fac.cuit || fac.cuit_emisor)) || c.cuit || "") +
          "</div></td>" +
          '<td class="px-4 py-3"><div class="font-mono text-sm font-semibold text-indigo-700">' +
          esc(c.factura_numero || (fac && fac.numero) || "—") +
          '</div><div class="text-[11px] text-slate-400">Remito demo</div></td>' +
          '<td class="px-4 py-3"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 text-xs">' +
          esc(c.pasarela || c.origen || "Pasarela") +
          "</span></td>" +
          '<td class="px-4 py-3 font-mono text-xs text-slate-600">' +
          esc(fmtDate(c.settled_at || c.created_at || c.updated_at, true)) +
          "</td>" +
          '<td class="px-4 py-3 text-right font-mono font-bold text-slate-900">' +
          esc(money(c.monto)) +
          "</td>" +
          '<td class="px-4 py-3 text-center"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ' +
          cls +
          '"><span class="h-1.5 w-1.5 rounded-full ' +
          (aplicado ? "bg-emerald-500" : "bg-amber-500") +
          '"></span>' +
          label +
          "</span></td>" +
          '<td class="px-4 py-3 text-right"><div class="inline-flex gap-1 justify-end">' +
          (aplicado
            ? '<button type="button" class="px-2 py-1 rounded border border-slate-200 text-xs font-semibold">Ver Detalle</button>'
            : '<button type="button" class="px-2.5 py-1 rounded bg-slate-900 text-white text-xs font-semibold">Conciliar</button>') +
          '<button type="button" class="p-1 rounded text-slate-400" title="Más opciones"><span class="material-symbols-outlined text-[16px]">more_vert</span></button>' +
          "</div></td></tr>"
        );
      })
      .join("");
    wireCheckboxes();
    applyFilters();
  }

  function renderComunicacion() {
    var tbody = document.querySelector("main table tbody");
    if (!tbody) return;
    renderRows(apiRows.filter(function (r) {
      return saldo(localOf(r)) > 0;
    }));
    paintComunicacionTemplate();
  }

  var COM_TEMPLATES = {
    corto: {
      name: "Recordatorio corto (WhatsApp optimizado)",
      body: function (ctx) {
        return (
          "Hola <strong>" +
          esc(ctx.cliente) +
          "</strong>, te recordamos la factura <strong class=\"font-mono bg-slate-100 px-1 rounded\">" +
          esc(ctx.numero) +
          "</strong> por servicios de transporte."
        );
      },
      cta: "Confirmar fecha de pago",
    },
    preventivo: {
      name: "Aviso previo al vencimiento (Preventivo)",
      body: function (ctx) {
        return (
          "Hola <strong>" +
          esc(ctx.cliente) +
          "</strong>: la factura <strong class=\"font-mono bg-slate-100 px-1 rounded\">" +
          esc(ctx.numero) +
          "</strong> vence el <strong>" +
          esc(ctx.vto) +
          "</strong>. Te avisamos con anticipación para coordinar el pago."
        );
      },
      cta: "Agendar pago",
    },
    intimacion: {
      name: "Intimación formal de cobranza con link DEBIN",
      body: function (ctx) {
        return (
          "<strong>" +
          esc(ctx.cliente) +
          "</strong>, intimamos el pago de la factura <strong class=\"font-mono bg-slate-100 px-1 rounded\">" +
          esc(ctx.numero) +
          "</strong> con saldo <strong>" +
          esc(ctx.saldo) +
          "</strong>" +
          (ctx.mora ? " (" + esc(ctx.mora) + ")" : "") +
          ". Podés abonar con DEBIN/QR desde el botón."
        );
      },
      cta: "Pagar vía DEBIN / QR",
    },
    corte: {
      name: "Corte preventivo de servicio de carga",
      body: function (ctx) {
        return (
          "<strong>" +
          esc(ctx.cliente) +
          "</strong>: ante el saldo pendiente de <strong>" +
          esc(ctx.saldo) +
          "</strong> en factura <strong class=\"font-mono bg-slate-100 px-1 rounded\">" +
          esc(ctx.numero) +
          "</strong>, evaluamos restricción preventiva de nuevas cargas hasta regularizar."
        );
      },
      cta: "Regularizar ahora",
    },
    pod: {
      name: "Notificación con remito POD digital conformado",
      body: function (ctx) {
        return (
          "Hola <strong>" +
          esc(ctx.cliente) +
          "</strong>, adjuntamos el POD digital de la factura <strong class=\"font-mono bg-slate-100 px-1 rounded\">" +
          esc(ctx.numero) +
          "</strong>. El saldo pendiente es <strong>" +
          esc(ctx.saldo) +
          "</strong>."
        );
      },
      cta: "Ver POD y pagar",
    },
  };

  function comunicacionContext() {
    var row =
      (selectedId && findRow(selectedId)) ||
      waTargetRow() ||
      (apiRows || []).map(localOf).find(function (r) {
        return saldo(r) > 0;
      }) ||
      null;
    if (!row) {
      return {
        cliente: "Cliente",
        numero: "—",
        saldo: money(0),
        vto: "—",
        mora: "",
        montoNum: 0,
      };
    }
    row = localOf(row);
    var s = saldo(row);
    var today = new Date();
    var mora = "";
    if (row.fecha_vto) {
      var v = new Date(row.fecha_vto + "T12:00:00");
      var days = Math.floor((today - v) / 86400000);
      if (days > 0) mora = days + " día" + (days === 1 ? "" : "s") + " de atraso";
      else if (days === 0) mora = "vence hoy";
      else mora = "vence en " + Math.abs(days) + " día" + (Math.abs(days) === 1 ? "" : "s");
    }
    return {
      cliente: row.razon_social || "Cliente",
      numero: row.numero || row.id || "—",
      saldo: money(s),
      vto: fmtDate(row.fecha_vto) || row.fecha_vto || "—",
      mora: mora,
      montoNum: s,
      row: row,
    };
  }

  function paintComunicacionTemplate() {
    var sel = document.querySelector("[data-emp-fin-tpl-select]");
    var box = document.querySelector("[data-emp-fin-tpl-preview]");
    if (!box) return;
    var id = sel && sel.value ? sel.value : "corto";
    var tpl = COM_TEMPLATES[id] || COM_TEMPLATES.corto;
    var ctx = comunicacionContext();
    var ctaLabel = tpl.cta + (ctx.montoNum > 0 ? " (" + ctx.saldo + ")" : "");
    box.innerHTML =
      '<p class="font-medium">' +
      tpl.body(ctx) +
      "</p>" +
      '<div class="my-2 p-2.5 rounded bg-slate-50 border border-slate-200 text-xs space-y-1">' +
      '<div class="flex justify-between"><span class="text-slate-500">Saldo pendiente:</span><span class="font-mono font-bold text-slate-900">' +
      esc(ctx.saldo) +
      "</span></div>" +
      '<div class="flex justify-between"><span class="text-slate-500">Vencimiento:</span><span class="font-mono text-rose-600 font-bold">' +
      esc(ctx.vto) +
      "</span></div>" +
      (ctx.mora
        ? '<div class="flex justify-between"><span class="text-slate-500">Estado:</span><span class="text-rose-600 font-semibold">' +
          esc(ctx.mora) +
          "</span></div>"
        : "") +
      "</div>" +
      '<p class="text-[11px] text-slate-600 mb-2">Plantilla: <strong>' +
      esc(tpl.name) +
      "</strong></p>" +
      '<div class="pt-1 border-t border-slate-100">' +
      '<a class="block w-full py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-center text-xs transition shadow-2xs" href="#">' +
      esc(ctaLabel) +
      "</a></div>" +
      '<div class="mt-1 text-right"><span class="text-[9px] text-slate-400 font-mono">' +
      esc(
        new Date().toLocaleTimeString("es-AR", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "America/Argentina/Buenos_Aires",
        }),
      ) +
      " · ✓✓</span></div>";
  }

  function wireComunicacionTemplates() {
    if (pageKey() !== "comunicacion") return;
    if (document.documentElement.getAttribute("data-emp-fin-tpl-wired")) {
      paintComunicacionTemplate();
      return;
    }
    document.documentElement.setAttribute("data-emp-fin-tpl-wired", "1");
    var sel = document.querySelector("[data-emp-fin-tpl-select]");
    if (sel) {
      // Asegurar opciones si el HTML quedó vacío por algún render
      if (!sel.options.length) {
        Object.keys(COM_TEMPLATES).forEach(function (id) {
          var opt = document.createElement("option");
          opt.value = id;
          opt.textContent = COM_TEMPLATES[id].name;
          sel.appendChild(opt);
        });
      }
      sel.addEventListener("change", function () {
        paintComunicacionTemplate();
        toast("Plantilla: " + ((COM_TEMPLATES[sel.value] || {}).name || sel.value), "ok");
      });
      try {
        if (sessionStorage.getItem("emp-fin-open-templates") === "1") {
          sessionStorage.removeItem("emp-fin-open-templates");
          setTimeout(function () {
            sel.focus();
            try {
              sel.showPicker();
            } catch (_) {}
            toast("Elegí una plantilla — la vista previa se actualiza al instante.", "ok");
          }, 400);
        }
      } catch (_) {}
    }
    var edit = document.querySelector("[data-emp-fin-tpl-edit]");
    if (edit) {
      edit.addEventListener("click", function (e) {
        e.preventDefault();
        var id = sel && sel.value ? sel.value : "corto";
        var tpl = COM_TEMPLATES[id] || COM_TEMPLATES.corto;
        toast("Plantilla activa: «" + tpl.name + "». La vista previa ya usa esta plantilla con la factura seleccionada.", "ok");
        if (sel) {
          sel.focus();
          try {
            sel.showPicker();
          } catch (_) {}
        }
      });
    }
    document.querySelectorAll("[data-emp-fin-tpl-canal]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        document.querySelectorAll("[data-emp-fin-tpl-canal]").forEach(function (b) {
          var on = b === btn;
          b.setAttribute("aria-pressed", on ? "true" : "false");
          b.className = on
            ? "flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-bold bg-slate-900 text-white shadow-sm ring-1 ring-slate-900"
            : "flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50";
        });
        toast("Canal: " + (btn.getAttribute("data-emp-fin-tpl-canal") || "whatsapp"), "ok");
        paintComunicacionTemplate();
      });
    });
    // Al elegir fila, refrescar preview
    document.addEventListener(
      "click",
      function (e) {
        if (pageKey() !== "comunicacion") return;
        var tr = e.target.closest("tr[data-emp-fin-id]");
        if (!tr) return;
        selectedId = tr.getAttribute("data-emp-fin-id") || selectedId;
        setTimeout(paintComunicacionTemplate, 0);
      },
      true,
    );
    paintComunicacionTemplate();
  }

  function refreshTables() {
    var key = pageKey();
    if (key === "conciliacion") renderConciliacion();
    else if (key === "comunicacion") renderComunicacion();
    else renderRows(apiRows);
    if (selectedId) {
      var row = findRow(selectedId);
      if (row && drawerEl && !drawerEl.classList.contains("hidden")) openDrawer(row);
    }
  }

  function bannerDemo() {
    if (document.getElementById("emp-fin-demo-banner")) return;
    var b = document.createElement("div");
    b.id = "emp-fin-demo-banner";
    b.className =
      "mx-auto max-w-[1720px] px-4 sm:px-6 lg:px-8 pt-3";
    b.innerHTML =
      '<div class="rounded-xl border border-indigo-100 bg-indigo-50/70 text-indigo-800 text-[11px] font-semibold px-3 py-2">Modo demo Finanzas · datos de prueba. Menú ⋮, detalle, cobro/pago/comunicación y conciliación operan sobre esta cartera.</div>';
    var main = document.querySelector("main");
    if (main && main.parentNode) main.parentNode.insertBefore(b, main);
  }

  function reloadData() {
    var key = pageKey();
    var tipo = key === "facturas" ? "pagar" : "cobrar";
    var facturasUi = key === "facturas" || key === "facturas-cobro";
    return Promise.all([
      api("/api/finanzas/resumen").catch(function (e) {
        return { __err: e };
      }),
      api("/api/finanzas/facturas?tipo=" + encodeURIComponent(tipo) + "&limit=100").catch(function (e) {
        return { __err: e };
      }),
      api("/api/finanzas/cobros?limit=100").catch(function () {
        return [];
      }),
    ]).then(function (pair) {
      var resumen = pair[0];
      var facturas = pair[1];
      cobros = Array.isArray(pair[2]) ? pair[2] : [];
      if (resumen && !resumen.__err) {
        live = true;
        paintResumen(resumen);
      }
      if (Array.isArray(facturas)) {
        live = true;
        apiRows = facturas.length ? facturas : key === "facturas" ? demoPagarRows() : [];
      } else {
        apiRows = apiRows.length ? apiRows : key === "facturas" ? demoPagarRows() : [];
      }
      if (key === "cobranza" || key === "clientes" || key === "comunicacion" || key === "dashboard" || key === "conciliacion" || key === "facturas-cobro") {
        apiRows = enrichCobrarDemo(apiRows);
      }
      refreshTables();
      wireChips();
      wireWaActionPanel();
      wirePasarelaPanel();
      applyFilters();
      syncWaActionPanel();
      if (key === "conciliacion") fillPasarelaForm();
    });
  }

  function boot() {
    bannerDemo();
    paintHoyChip();
    if (pageKey() === "facturas" || pageKey() === "facturas-cobro" || pageKey() === "cobranza") filter = "todas";
    wireChips();
    wireSearch();
    wireCheckboxes();
    wireActions();
    wireWaActionPanel();
    wirePasarelaPanel();
    wireComunicacionTemplates();
    wireOcrDropZone();
    wireErpImportDropZone();
    applyFilters();
    reloadData();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
