(function () {
  var POLL = 12000;
  var TONE_HEX = { green: "#16a34a", amber: "#d97706", red: "#dc2626", gray: "#6b7280", blue: "#0284c7" };
  var TONE_LABEL = {
    green: "Reciente",
    amber: "Antigua / baja prec.",
    red: "Perdido",
    gray: "No iniciado",
    blue: "Llegado",
  };
  var TONE_PILL = {
    green: "bg-emerald-50 text-emerald-700 border border-emerald-200/60",
    amber: "bg-amber-50 text-amber-700 border border-amber-200",
    red: "bg-rose-50 text-rose-700 border border-rose-200",
    gray: "bg-slate-100 text-slate-600 border border-slate-200",
    blue: "bg-blue-50 text-blue-700 border border-blue-200/60",
  };
  var TONE_DOT = { green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-rose-500", gray: "bg-slate-400", blue: "bg-blue-500" };
  var ORDER = { red: 0, amber: 1, green: 2, blue: 3, gray: 4 };

  var frame = document.getElementById("tracking-map");
  var rows = [];
  var selectedId = null;
  var sessionError = false;
  var loaded = false;
  var fitted = false;
  var busy = false;
  var linkId = null;

  function $(id) { return document.getElementById(id); }

  function send(payload) {
    var target = document.getElementById("tracking-map") || frame;
    if (target && target.contentWindow) target.contentWindow.postMessage(payload, "*");
  }

  function focusMap() {
    var html = document.documentElement;
    if (html) {
      html.style.overflowY = "auto";
      html.style.height = "auto";
      html.style.minHeight = "100%";
    }
    var section = document.querySelector("[data-purpose='tracking-torre-map']");
    var header = document.querySelector("header");
    var scroller = document.scrollingElement || html;
    if (section) {
      if (section.scrollIntoView) section.scrollIntoView({ behavior: "smooth", block: "start" });
      var top = section.getBoundingClientRect().top + (scroller && scroller.scrollTop ? scroller.scrollTop : (window.scrollY || 0));
      var offset = header ? header.offsetHeight + 8 : 0;
      var dest = Math.max(0, top - offset);
      if (scroller && scroller.scrollTo) scroller.scrollTo({ top: dest, behavior: "smooth" });
      else window.scrollTo({ top: dest, behavior: "smooth" });
    }
    window.setTimeout(function () {
      send({ type: "emp-tracking", action: "resize" });
    }, 380);
  }

  function pulseOverlay() {
    var overlay = $("emp-trk-overlay");
    if (!overlay) return;
    overlay.style.boxShadow = "0 0 0 2px #818cf8, 0 10px 15px -3px rgb(15 23 42 / 0.12)";
    window.setTimeout(function () {
      overlay.style.boxShadow = "";
    }, 1600);
  }

  function centerVehicle(row, tripId) {
    if (!tienePosicion(row)) return;
    var pos = row.state.last_position;
    send({ type: "emp-tracking", action: "center", lat: pos.latitude, lng: pos.longitude, zoom: 13 });
    send({ type: "emp-tracking", action: "select", id: tripId || row.tripId });
  }

  function showOnMap(tripId) {
    selectedId = tripId;
    var row = selected();
    paintOverlay(row);
    render();
    focusMap();
    pulseOverlay();
    centerVehicle(row, tripId);
    api("/api/tracking/trips/" + encodeURIComponent(tripId) + "/live").then(function (live) {
      var tracking = live && live.tracking;
      var pos = tracking && tracking.last_position;
      if (!pos || !isFinite(pos.latitude) || !isFinite(pos.longitude)) return;
      if (row && row.state) {
        row.state.last_position = pos;
        row.state.status = tracking.status || row.state.status;
        row.ageSec = tracking.position_age_seconds != null ? tracking.position_age_seconds : ageFromIso(tracking.last_position_at);
        paintOverlay(row);
      }
      centerVehicle(row, tripId);
    }).catch(function () {});
  }

  function api(path, opts) {
    opts = opts || {};
    return fetch("/backend" + path, {
      method: opts.method || "GET",
      credentials: "include",
      headers: opts.body ? { "Content-Type": "application/json" } : {},
      body: opts.body || undefined,
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var err = new Error(data.message || data.error || ("HTTP " + r.status));
          err.code = data.error;
          err.status = r.status;
          throw err;
        }
        return data;
      });
    });
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function text(id, value) {
    var el = $(id);
    if (el) el.textContent = value == null || value === "" ? "—" : String(value);
  }

  function trackingTone(status, ageSec, accuracy) {
    var s = String(status || "NOT_STARTED");
    if (s === "COMPLETED" || s === "ARRIVED") return "blue";
    if (s === "CANCELLED" || s === "STOPPED_BY_DRIVER") return "gray";
    if (s === "NOT_STARTED" || s === "AWAITING_PERMISSION") return "gray";
    if (s === "PERMISSION_DENIED") return "red";
    if (ageSec != null && ageSec > 300) return "red";
    if (s === "STALE" || s === "BACKGROUND_SUSPECTED" || s === "OFFLINE") return "amber";
    if (s === "LOW_ACCURACY" || (accuracy != null && accuracy > 100)) return "amber";
    if (ageSec != null && ageSec > 120) return "amber";
    if (s === "ACTIVE" && (ageSec == null || ageSec <= 90)) return "green";
    return "amber";
  }

  function ageFromIso(iso) {
    if (!iso) return null;
    var t = new Date(iso).getTime();
    if (!isFinite(t)) return null;
    return Math.max(0, Math.round((Date.now() - t) / 1000));
  }

  function formatAge(sec) {
    if (sec == null) return "sin datos";
    if (sec < 60) return "hace " + sec + " segundos";
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return s ? "hace " + m + " min " + s + " s" : "hace " + m + " min";
  }

  function buildAlerts(state, ageSec) {
    var alerts = [];
    var status = state && state.status;
    if (!state || !status || status === "NOT_STARTED") {
      alerts.push("Tracking no iniciado");
      return alerts;
    }
    if (status === "PERMISSION_DENIED") alerts.push("Permiso de ubicación denegado");
    if (ageSec != null && ageSec > 300) alerts.push("Sin posición > 5 min (crítico)");
    else if (ageSec != null && ageSec > 120) alerts.push("Posición antigua (stale)");
    if (status === "BACKGROUND_SUSPECTED") alerts.push("Posible suspensión del navegador");
    if (status === "OFFLINE") alerts.push("Chofer offline / pendientes");
    if (status === "LOW_ACCURACY" || (state.accuracy != null && state.accuracy > 100)) {
      alerts.push("Baja precisión GPS");
    }
    return alerts;
  }

  function canTrack(estado) {
    return estado === "asignado" || estado === "en_curso" || estado === "confirmado";
  }

  function fechaTxt(v) {
    if (!v || !v.fecha) return "—";
    var m = String(v.fecha).match(/^(\d{4})-(\d{2})-(\d{2})/);
    var d = m ? m[3] + "/" + m[2] + "/" + m[1] : v.fecha;
    return v.hora ? d + " - " + String(v.hora).slice(0, 5) : d;
  }

  function fold(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function selected() {
    for (var i = 0; i < rows.length; i++) if (rows[i].tripId === selectedId) return rows[i];
    return null;
  }

  function pushMap(fit) {
    var vehicles = [];
    rows.forEach(function (row) {
      var pos = row.state && row.state.last_position;
      if (!pos || !isFinite(pos.latitude) || !isFinite(pos.longitude)) return;
      var codigo = (row.viaje && row.viaje.codigo) || row.tripId;
      vehicles.push({
        id: row.tripId,
        lat: pos.latitude,
        lng: pos.longitude,
        color: TONE_HEX[row.tone],
        pulse: row.tone === "green",
        label: codigo,
        popup: "<div style=\"font:12px/1.4 system-ui;max-width:220px\"><strong>" + esc(codigo) + "</strong><br/>" +
          esc((row.viaje && row.viaje.chofer) || "—") + " · " + esc((row.viaje && row.viaje.tractor) || "—") + "<br/>" +
          "Estado: " + esc((row.state && row.state.status) || "NOT_STARTED") + "<br/>" +
          "Última ubicación: " + esc(formatAge(row.ageSec)) + "<br/>Fuente: navegador del chofer</div>",
      });
    });
    send({ type: "emp-tracking", action: "vehicles", vehicles: vehicles, fit: Boolean(fit) });
    if (fit && vehicles.length) fitted = true;
  }

  function paintOverlay(row) {
    var dot = $("emp-trk-overlay-dot");
    var nota = $("emp-trk-overlay-nota");
    if (!row) {
      text("emp-trk-overlay-nombre", "Sin viaje seleccionado");
      text("emp-trk-overlay-codigo", "—");
      text("emp-trk-overlay-unidad", "—");
      text("emp-trk-overlay-estado", "—");
      text("emp-trk-overlay-prec", "—");
      text("emp-trk-overlay-edad", "sin datos");
      text("emp-trk-overlay-ruta", "Elegí un viaje de la torre");
      if (dot) dot.className = "w-2 h-2 rounded-full bg-slate-400";
      if (nota) nota.classList.add("hidden");
      return;
    }
    var v = row.viaje || {};
    text("emp-trk-overlay-nombre", v.chofer || "Sin chofer");
    text("emp-trk-overlay-codigo", v.codigo || row.tripId);
    text("emp-trk-overlay-unidad", v.tractor || "—");
    text("emp-trk-overlay-estado", (row.state && row.state.status) || "NOT_STARTED");
    text("emp-trk-overlay-prec", row.state && row.state.accuracy != null ? "±" + Math.round(row.state.accuracy) + " m" : "—");
    text("emp-trk-overlay-edad", formatAge(row.ageSec));
    text("emp-trk-overlay-ruta", (v.origen || "—") + " → " + (v.destino || "—"));
    if (dot) dot.className = "w-2 h-2 rounded-full " + (TONE_DOT[row.tone] || "bg-slate-400") + (row.tone === "green" ? " animate-pulse" : "");
    if (nota) {
      if (tienePosicion(row)) {
        nota.classList.add("hidden");
      } else {
        nota.textContent = "Todavía no hay GPS: el chofer no inició el seguimiento.";
        nota.classList.remove("hidden");
      }
    }
  }

  function visibleRows() {
    var q = fold($("emp-trk-buscar") ? $("emp-trk-buscar").value : "");
    var tone = $("emp-trk-estado") ? $("emp-trk-estado").value : "todos";
    return rows.filter(function (row) {
      if (tone !== "todos" && row.tone !== tone) return false;
      if (!q) return true;
      var v = row.viaje || {};
      var blob = fold([v.codigo, v.chofer, v.tractor, v.origen, v.destino, v.cliente, row.state && row.state.status].join(" "));
      return blob.indexOf(q) >= 0;
    });
  }

  function card(row) {
    var v = row.viaje || {};
    var wrap = document.createElement("div");
    wrap.className = "p-3 rounded-lg border border-slate-200/90 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs" + (row.tripId === selectedId ? " ring-1 ring-indigo-200" : "");
    wrap.setAttribute("data-trip", row.tripId);
    var acc = row.state && row.state.accuracy != null ? "±" + Math.round(row.state.accuracy) + " m" : "—";
    wrap.innerHTML =
      '<div class="space-y-1">' +
      '<div class="flex items-center gap-2 flex-wrap">' +
      '<span class="w-2 h-2 rounded-full ' + (TONE_DOT[row.tone] || "bg-slate-400") + (row.tone === "green" ? " animate-pulse" : "") + '"></span>' +
      '<span class="font-bold text-slate-900">' + esc(v.chofer || "Sin chofer") + "</span>" +
      '<span class="font-mono text-indigo-600 text-[11px]">' + esc(v.codigo || row.tripId) + "</span>" +
      '<span class="px-2 py-0.5 rounded text-[10px] font-semibold ' + (TONE_PILL[row.tone] || "") + '">' + esc((row.state && row.state.status) || "NOT_STARTED") + "</span>" +
      "</div>" +
      '<p class="text-slate-600 text-[11px]">' + esc((v.origen || "—") + " → " + (v.destino || "—") + (v.tractor ? " · " + v.tractor : "")) + "</p>" +
      '<div class="flex items-center gap-3 text-slate-500 text-[10px]">' +
      "<span>Señal: <b>" + esc(formatAge(row.ageSec)) + "</b></span>" +
      "<span>Precisión: <b>" + esc(acc) + "</b></span>" +
      (row.alerts[0] ? '<span class="text-amber-700">' + esc(row.alerts[0]) + "</span>" : "") +
      "</div></div>" +
      '<div class="flex items-center gap-1.5 shrink-0">' +
      '<button type="button" data-act="mapa" class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-medium text-[11px] transition-colors">Ver en mapa</button>' +
      '<button type="button" data-act="wa" class="px-2.5 py-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded font-medium text-[11px] transition-colors">WhatsApp</button>' +
      "</div>";
    return wrap;
  }

  function tableRow(row) {
    var v = row.viaje || {};
    var tr = document.createElement("tr");
    tr.className = "hover:bg-slate-50/80 transition-colors cursor-pointer";
    tr.setAttribute("data-trip", row.tripId);
    var pos = row.state && row.state.last_position;
    var ubi = pos ? pos.latitude.toFixed(5) + ", " + pos.longitude.toFixed(5) : "sin posición";
    var acc = row.state && row.state.accuracy != null ? "±" + Math.round(row.state.accuracy) + " m" : "—";
    tr.innerHTML =
      '<td class="py-3 px-4 font-mono font-semibold text-indigo-600">' + esc(v.codigo || row.tripId) + "</td>" +
      '<td class="py-3 px-4 text-slate-500 whitespace-nowrap">' + esc(fechaTxt(v)) + "</td>" +
      '<td class="py-3 px-4 font-semibold text-slate-900">' + esc(v.chofer || "Sin chofer") + "</td>" +
      '<td class="py-3 px-4 font-mono text-slate-600">' + esc(v.telefonoChofer || "—") + "</td>" +
      '<td class="py-3 px-4 whitespace-nowrap">' + esc(formatAge(row.ageSec)) + "</td>" +
      '<td class="py-3 px-4 text-slate-600">' + esc(ubi) + "</td>" +
      '<td class="py-3 px-4 font-semibold text-slate-800">' + esc(acc) + "</td>" +
      '<td class="py-3 px-4"><span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ' + (TONE_PILL[row.tone] || "") + '"><span class="w-1.5 h-1.5 rounded-full ' + (TONE_DOT[row.tone] || "") + ' mr-1.5"></span>' + esc((row.state && row.state.status) || "NOT_STARTED") + "</span></td>" +
      '<td class="py-3 px-4 text-center whitespace-nowrap"><button type="button" data-act="detalle" class="px-2.5 py-1 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded font-medium text-[11px]">Detalle</button></td>';
    return tr;
  }

  function render() {
    var list = $("emp-trk-lista");
    var body = $("emp-trk-body");
    var shown = visibleRows();
    if (list) {
      list.innerHTML = "";
      if (!shown.length) {
        var empty = document.createElement("p");
        empty.className = "text-xs text-slate-400";
        empty.textContent = rows.length ? "No hay viajes con esos filtros." : "No hay viajes con tracking ni asignados en curso.";
        list.appendChild(empty);
      } else {
        shown.forEach(function (row) { list.appendChild(card(row)); });
      }
    }
    if (body) {
      body.innerHTML = "";
      if (!shown.length) {
        var tr = document.createElement("tr");
        tr.innerHTML = '<td colspan="9" class="py-8 text-center text-slate-400">No hay viajes con esos filtros.</td>';
        body.appendChild(tr);
      } else {
        shown.forEach(function (row) { body.appendChild(tableRow(row)); });
      }
    }
    var counts = { green: 0, amber: 0, red: 0, gray: 0, blue: 0 };
    rows.forEach(function (row) { counts[row.tone] += 1; });
    document.querySelectorAll("#emp-trk-tones [data-tone]").forEach(function (btn) {
      var tone = btn.getAttribute("data-tone");
      var label = btn.textContent.replace(/^\s*\d+\s*/, "");
      btn.lastChild.textContent = " " + counts[tone] + " " + (TONE_LABEL[tone] || label);
    });
    var live = rows.filter(function (row) { return row.state && row.state.last_position; }).length;
    text("emp-trk-kpi-vivos", String(live));
    text("emp-trk-kpi-vivos-hint", "de " + rows.length + " en torre");
    var transmitting = rows.filter(function (row) { return row.tone === "green" || row.tone === "amber" || row.tone === "blue"; }).length;
    text("emp-trk-transmitiendo", transmitting + (transmitting === 1 ? " chofer en torre" : " choferes en torre"));
    var accs = rows.map(function (row) { return row.state && row.state.accuracy; }).filter(function (n) { return n != null && isFinite(n); });
    text("emp-trk-kpi-prec", accs.length ? (accs.reduce(function (a, b) { return a + b; }, 0) / accs.length).toFixed(1) + " m" : "—");
    text("emp-trk-kpi-prec-hint", accs.length ? "precisión media" : "sin posiciones");
    paintOverlay(selected());
  }

  function fillSelect() {
    var sel = $("emp-trk-viaje");
    if (!sel) return;
    var current = sel.value;
    sel.innerHTML = "";
    var opt0 = document.createElement("option");
    opt0.value = "";
    opt0.textContent = "Elegí un viaje asignado, confirmado o en curso";
    sel.appendChild(opt0);
    rows.forEach(function (row) {
      var v = row.viaje;
      if (!v || !canTrack(v.estado)) return;
      var opt = document.createElement("option");
      opt.value = row.tripId;
      opt.textContent = (v.codigo || row.tripId) + " — " + (v.chofer || "Sin chofer") + (v.cliente ? " (" + v.cliente + ")" : "");
      opt.setAttribute("data-tel", v.telefonoChofer || "");
      sel.appendChild(opt);
    });
    if (current) sel.value = current;
  }

  function showError(msg) {
    var list = $("emp-trk-lista");
    if (!list) return;
    list.innerHTML = "";
    var p = document.createElement("p");
    p.className = "text-xs text-rose-600";
    p.textContent = msg;
    list.appendChild(p);
  }

  function load() {
    return Promise.all([
      api("/api/tracking/trips/active"),
      api("/api/viajes?limit=100"),
      api("/api/tracking/pilot/metrics").catch(function () { return null; }),
    ]).then(function (res) {
      var active = res[0];
      var viajes = Array.isArray(res[1]) ? res[1] : [];
      var metrics = res[2];
      var byId = {};
      viajes.forEach(function (v) { byId[v.id] = v; });
      var activeIds = {};
      var merged = (active.trips || []).map(function (state) {
        activeIds[state.trip_id] = true;
        var ageSec = state.position_age_seconds != null ? state.position_age_seconds : ageFromIso(state.last_position_at);
        return {
          tripId: state.trip_id,
          viaje: byId[state.trip_id] || null,
          state: state,
          ageSec: ageSec,
          tone: trackingTone(state.status, ageSec, state.accuracy),
          alerts: buildAlerts(state, ageSec),
        };
      });
      viajes.forEach(function (v) {
        if ((v.estado === "asignado" || v.estado === "en_curso") && !activeIds[v.id]) {
          merged.push({
            tripId: v.id,
            viaje: v,
            state: null,
            ageSec: null,
            tone: "gray",
            alerts: ["Tracking no iniciado"],
          });
        }
      });
      merged.sort(function (a, b) { return ORDER[a.tone] - ORDER[b.tone]; });
      rows = merged;
      sessionError = false;
      loaded = true;
      if (metrics && metrics.last24h) text("emp-trk-kpi-pos", metrics.last24h.positions);
      if (metrics && metrics.gate) {
        var g = metrics.gate;
        text("emp-trk-modo", (g.pilot || g.gated) ? "Modo: Piloto" : "Modo: abierto");
      }
      fillSelect();
      render();
      pushMap(!fitted);
      if (selectedId) return openDetail(selectedId, true);
    }).catch(function (err) {
      var msg = err && err.message ? err.message : "No se pudo cargar la torre";
      sessionError = err && err.status === 401;
      loaded = true;
      if (sessionError) decir("Hace falta una sesión para consultar la operación.");
      if (/feature_disabled|no habilitado|404/i.test(msg) || (err && err.code === "feature_disabled")) {
        showError("El módulo está desactivado. Activá EMPLIADOS_TRACKING_EXPRESS_ENABLED=true en el API para ver la torre.");
        decir("El módulo de tracking está desactivado en el servidor.");
      } else if (!sessionError) {
        showError(msg);
        decir(msg);
      } else {
        showError(msg);
      }
    });
  }

  function openDetail(tripId, silent) {
    selectedId = tripId;
    var row = selected();
    paintOverlay(row);
    var box = $("emp-trk-detalle");
    if (box) box.classList.remove("hidden");
    text("emp-trk-detalle-titulo", "Detalle · " + ((row && row.viaje && row.viaje.codigo) || tripId));
    var sel = $("emp-trk-viaje");
    if (sel && row && row.viaje && canTrack(row.viaje.estado)) {
      sel.value = tripId;
      if ($("emp-trk-tel")) $("emp-trk-tel").value = row.viaje.telefonoChofer || "";
    }
    if (!silent) render();
    return Promise.all([
      api("/api/tracking/trips/" + encodeURIComponent(tripId) + "/live"),
      api("/api/tracking/trips/" + encodeURIComponent(tripId) + "/history"),
    ]).then(function (pair) {
      var live = pair[0];
      var history = pair[1];
      var tracking = (live && live.tracking) || (row && row.state) || null;
      var age = tracking ? (tracking.position_age_seconds != null ? tracking.position_age_seconds : ageFromIso(tracking.last_position_at)) : (row && row.ageSec);
      text("emp-trk-detalle-estado", (tracking && tracking.status) || "NOT_STARTED");
      text("emp-trk-detalle-edad", formatAge(age));
      text("emp-trk-detalle-prec", tracking && tracking.accuracy != null ? "±" + Math.round(tracking.accuracy) + " metros" : "—");
      var alerts = buildAlerts(tracking, age);
      text("emp-trk-detalle-alerta", alerts[0] || "");
      var nota = $("emp-trk-detalle-nota");
      var status = (tracking && tracking.status) || "NOT_STARTED";
      var hasPos = tracking && tracking.last_position;
      if (nota) {
        if (!hasPos && (status === "NOT_STARTED" || status === "AWAITING_PERMISSION")) {
          nota.textContent = "Sin posiciones en el mapa: el chofer aceptó consentimiento pero aún no tocó «Iniciar seguimiento» (o el inicio no llegó al servidor).";
          nota.classList.remove("hidden");
        } else {
          nota.classList.add("hidden");
        }
      }
      var posList = $("emp-trk-detalle-pos");
      var evList = $("emp-trk-detalle-ev");
      if (posList) {
        posList.innerHTML = "";
        var positions = (history && history.positions) || [];
        if (!positions.length) {
          posList.innerHTML = "<li>Sin posiciones todavía.</li>";
        } else {
          positions.slice(-30).reverse().forEach(function (p) {
            var li = document.createElement("li");
            li.className = "font-mono";
            li.textContent = "#" + p.sequence + " · " + Number(p.latitude).toFixed(5) + ", " + Number(p.longitude).toFixed(5) +
              (p.accuracy != null ? " · ±" + Math.round(p.accuracy) + "m" : "") + " · " +
              new Date(p.recorded_at).toLocaleTimeString("es-AR");
            posList.appendChild(li);
          });
        }
        var pts = positions.filter(function (p) { return isFinite(p.latitude) && isFinite(p.longitude); }).map(function (p) { return [p.latitude, p.longitude]; });
        send({ type: "emp-tracking", action: "trail", points: pts });
      }
      if (evList) {
        evList.innerHTML = "";
        var events = (history && history.events) || [];
        if (!events.length) {
          evList.innerHTML = "<li>Sin eventos.</li>";
        } else {
          events.slice(-25).reverse().forEach(function (e) {
            var li = document.createElement("li");
            li.textContent = e.type + " · " + new Date(e.occurred_at).toLocaleString("es-AR");
            evList.appendChild(li);
          });
        }
      }
      var pos = tracking && tracking.last_position;
      if (pos) send({ type: "emp-tracking", action: "center", lat: pos.latitude, lng: pos.longitude, zoom: 13 });
    }).catch(function (err) {
      text("emp-trk-detalle-alerta", err.message || "No se pudo cargar el detalle");
    });
  }

  function generar(tripId, sendWa) {
    var row = null;
    for (var i = 0; i < rows.length; i++) if (rows[i].tripId === tripId) row = rows[i];
    var msg = $("emp-trk-link-msg");
    if (!row || !row.viaje || !canTrack(row.viaje.estado)) {
      if (msg) msg.textContent = "El enlace se genera solo en viajes confirmados, asignados o en curso.";
      return;
    }
    if (busy) return;
    busy = true;
    api("/api/tracking/links", {
      method: "POST",
      body: JSON.stringify({ tripId: tripId, sendWhatsApp: Boolean(sendWa) }),
    }).then(function (res) {
      linkId = res.link && res.link.id;
      if ($("emp-trk-url")) $("emp-trk-url").textContent = res.trackingUrl || "—";
      var note = res.reused ? "Enlace activo listo." : "Enlace generado.";
      if (sendWa) {
        note = res.whatsapp && res.whatsapp.ok
          ? (res.reused ? "Enlace activo reenviado por WhatsApp al chofer." : "Enlace generado y enviado por WhatsApp al chofer.")
          : note + " WhatsApp: " + ((res.whatsapp && res.whatsapp.error) || "no enviado (revisá teléfono / bot).");
      }
      if (msg) msg.textContent = note;
    }).catch(function (err) {
      if (msg) msg.textContent = err.message || "No pude crear el enlace";
    }).finally(function () { busy = false; });
  }

  var refreshBusy = false;
  var refreshToast = null;
  var refreshToastTimer = null;

  function showRefreshToast(text, ok) {
    if (!refreshToast) {
      refreshToast = document.createElement("div");
      refreshToast.id = "emp-trk-refresh-toast";
      refreshToast.className =
        "fixed top-20 left-1/2 -translate-x-1/2 z-[10040] max-w-[min(92%,420px)] px-3.5 py-2 rounded-xl border text-xs font-semibold shadow-lg pointer-events-none";
      document.body.appendChild(refreshToast);
    }
    refreshToast.className =
      "fixed top-20 left-1/2 -translate-x-1/2 z-[10040] max-w-[min(92%,420px)] px-3.5 py-2 rounded-xl border text-xs font-semibold shadow-lg pointer-events-none " +
      (ok
        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
        : "bg-rose-50 border-rose-200 text-rose-700");
    refreshToast.textContent = text;
    refreshToast.classList.remove("hidden");
    if (refreshToastTimer) clearTimeout(refreshToastTimer);
    refreshToastTimer = setTimeout(function () {
      refreshToast.classList.add("hidden");
    }, 2800);
  }

  function refreshPositions() {
    if (refreshBusy) return;
    refreshBusy = true;
    fitted = false;
    var buttons = document.querySelectorAll("[data-emp-trk-refresh]");
    buttons.forEach(function (b) {
      b.disabled = true;
      var icon = b.querySelector("[data-emp-trk-refresh-icon]") || b.querySelector("svg");
      var label = b.querySelector("[data-emp-trk-refresh-label]");
      if (icon) icon.classList.add("animate-spin");
      if (label) {
        if (!label.getAttribute("data-orig")) label.setAttribute("data-orig", label.textContent || "");
        label.textContent = label.getAttribute("data-orig") === "Actualizar" ? "Actualizando…" : "Actualizando posiciones…";
      }
    });
    Promise.resolve(load())
      .then(function () {
        var vivos = rows.filter(tienePosicion).length;
        showRefreshToast(
          sessionError
            ? "Hace falta sesión para actualizar posiciones."
            : "Posiciones actualizadas · " + vivos + " con GPS en torre",
          !sessionError,
        );
      })
      .catch(function () {
        showRefreshToast("No se pudieron actualizar las posiciones.", false);
      })
      .then(function () {
        buttons.forEach(function (b) {
          b.disabled = false;
          var icon = b.querySelector("[data-emp-trk-refresh-icon]") || b.querySelector("svg");
          var label = b.querySelector("[data-emp-trk-refresh-label]");
          if (icon) icon.classList.remove("animate-spin");
          if (label) label.textContent = label.getAttribute("data-orig") || "Actualizar posiciones";
        });
        refreshBusy = false;
      });
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-act], [data-trip] button, [data-tracking-center], [data-tracking-zoom], [data-emp-trk-refresh], #emp-trk-generar, #emp-trk-copiar, #emp-trk-enlace-rapido, #emp-trk-tones [data-tone]");
    if (!btn) {
      var rowEl = e.target.closest("[data-trip]");
      if (rowEl && rowEl.getAttribute("data-trip")) openDetail(rowEl.getAttribute("data-trip"));
      return;
    }
    if (btn.id === "emp-trk-enlace-rapido") {
      var sel = $("emp-trk-viaje");
      if (sel) sel.focus();
      return;
    }
    if (btn.hasAttribute("data-emp-trk-refresh")) {
      e.preventDefault();
      e.stopPropagation();
      refreshPositions();
      return;
    }
    if (btn.hasAttribute("data-tracking-zoom")) {
      e.preventDefault();
      send({ type: "emp-tracking", action: "zoom", dir: Number(btn.getAttribute("data-tracking-zoom")) });
      return;
    }
    if (btn.hasAttribute("data-tracking-center")) {
      e.preventDefault();
      if (selectedId) showOnMap(selectedId);
      else focusMap();
      return;
    }
    if (btn.id === "emp-trk-copiar") {
      var url = ($("emp-trk-url") && $("emp-trk-url").textContent || "").trim();
      if (url.indexOf("http") === 0 && navigator.clipboard) navigator.clipboard.writeText(url);
      return;
    }
    if (btn.id === "emp-trk-generar") {
      var id = $("emp-trk-viaje") && $("emp-trk-viaje").value;
      if (id) generar(id, true);
      else if ($("emp-trk-link-msg")) $("emp-trk-link-msg").textContent = "Elegí un viaje confirmado, asignado o en curso.";
      return;
    }
    var toneBtn = btn.closest("#emp-trk-tones [data-tone]");
    if (toneBtn && $("emp-trk-estado")) {
      $("emp-trk-estado").value = toneBtn.getAttribute("data-tone");
      render();
      return;
    }
    var host = btn.closest("[data-trip]");
    if (!host) return;
    e.preventDefault();
    e.stopPropagation();
    var tripId = host.getAttribute("data-trip");
    var act = btn.getAttribute("data-act");
    if (act === "wa") generar(tripId, true);
    else if (act === "mapa") showOnMap(tripId);
    else openDetail(tripId);
  });

  var buscar = $("emp-trk-buscar");
  if (buscar) buscar.addEventListener("input", render);
  var estado = $("emp-trk-estado");
  if (estado) estado.addEventListener("change", render);
  var viajeSel = $("emp-trk-viaje");
  if (viajeSel) viajeSel.addEventListener("change", function () {
    var opt = viajeSel.options[viajeSel.selectedIndex];
    if ($("emp-trk-tel")) $("emp-trk-tel").value = opt ? (opt.getAttribute("data-tel") || "") : "";
    if (viajeSel.value) openDetail(viajeSel.value);
  });

  window.addEventListener("message", function (ev) {
    var data = ev.data;
    if (!data || data.type !== "emp-tracking" || data.action !== "ready") return;
    pushMap(!fitted);
  });

  function decir(texto) {
    var p = $("emp-trk-chat");
    if (p) p.textContent = texto;
  }

  function tienePosicion(row) {
    var pos = row && row.state && row.state.last_position;
    return Boolean(pos && isFinite(pos.latitude) && isFinite(pos.longitude));
  }

  function linea(row) {
    var v = row.viaje || {};
    var pos = row.state && row.state.last_position;
    var ubi = tienePosicion(row) ? pos.latitude.toFixed(5) + ", " + pos.longitude.toFixed(5) : "sin posición";
    return (v.codigo || row.tripId) + " · " + (v.chofer || "Sin chofer") + " · " + (v.origen || "—") + " → " + (v.destino || "—") + " · " + ((row.state && row.state.status) || "NOT_STARTED") + " · " + formatAge(row.ageSec) + " · " + ubi;
  }

  function listar(lista, vacio) {
    if (!lista.length) return vacio;
    return lista.slice(0, 8).map(function (row) {
      var v = row.viaje || {};
      var gps = tienePosicion(row) ? formatAge(row.ageSec) : "sin GPS";
      return "• " + (v.chofer || "Sin chofer") + " · " + (v.codigo || row.tripId) + " · " +
        (v.origen || "—") + " → " + (v.destino || "—") + " · " + gps;
    }).join("\n");
  }

  function ayuda() {
    return [
      "Soy Tracking Express. Te ayudo a mirar la torre: quién está transmitiendo GPS y quién todavía no arrancó.",
      "",
      "Preguntame, por ejemplo:",
      "• resumen de la torre",
      "• quiénes no tienen GPS",
      "• un chofer o un código (Gómez, VJ-20260909-002)",
      "• si hay alerta de GPS",
      "",
      "Para que un chofer aparezca en el mapa: elegí el viaje a la izquierda, generá el enlace y mandalo por WhatsApp. El chofer abre el link y toca «Iniciar seguimiento». Después, «Ver en mapa» centra esa unidad.",
      "",
      "Desde este chat no mando WhatsApp ni apruebo nada: eso se hace con los botones de la pantalla.",
    ].join("\n");
  }

  function resumenTorre() {
    var vivos = rows.filter(tienePosicion);
    var sin = rows.filter(function (row) { return !tienePosicion(row); });
    var alerta = rows.filter(function (row) { return row.tone === "red"; });
    var ruta = rows.filter(function (row) { return row.tone === "green"; });
    var lines = [
      "Torre ahora: " + rows.length + " viajes. " + vivos.length + " con GPS y " + sin.length + " sin señal.",
    ];
    if (alerta.length) lines.push("Alerta GPS: " + alerta.length + ".");
    if (ruta.length) lines.push("Señal reciente: " + ruta.length + ".");
    if (!vivos.length && rows.length) {
      lines.push("Nadie está transmitiendo todavía. Generá el enlace a la izquierda y mandáselo al chofer para que inicie el seguimiento.");
    }
    return lines.join("\n");
  }

  function STOP(f) {
    return /^(el|la|los|las|un|una|de|del|en|me|te|se|que|como|donde|quien|quienes|por|para|con|sin|hay|esta|estan|hoy|ahora|podes|puede|puedo|hacer|ver|dame|mostrame|decime|buscar)$/.test(f);
  }

  function preguntar(q) {
    q = String(q || "").replace(/\s+/g, " ").trim();
    if (!q) return "";
    if (sessionError) return "Hace falta una sesión para consultar la operación.";
    if (!loaded) return "Todavía estoy cargando la torre.";
    var f = fold(q);
    var vivos = rows.filter(tienePosicion);
    var sin = rows.filter(function (row) { return !tienePosicion(row); });
    var alerta = rows.filter(function (row) { return row.tone === "red"; });
    var ruta = rows.filter(function (row) { return row.tone === "green"; });

    if (/^(hola|buenas|buen dia|buenos dias|hey|que tal|como estas|como va|hi|hello)[\s!?.]*$/.test(f)) {
      return "Hola. " + ayuda();
    }
    if (/(ayud|que podes|en que me|para que serv|que haces|quien sos|que sos|como funciona|que puedo pregunt|que ofrec)/.test(f)) {
      return ayuda();
    }
    if (/(gracias|perfecto|dale|ok|listo)[\s!?.]*$/.test(f)) {
      return "Cuando quieras. Si necesitás un chofer, un código o el resumen de la torre, pedímelo.";
    }
    if (/(sin posicion|sin gps|no tienen|no inicio|no iniciado|quienes no)/.test(f)) {
      return sin.length
        ? sin.length + " sin GPS todavía:\n" + listar(sin, "")
        : "Todos los de la torre tienen una posición.";
    }
    if (/(alerta|perdid|stale|vieja)/.test(f) || (f.indexOf("gps") >= 0 && f.indexOf("alerta") >= 0)) {
      return alerta.length
        ? alerta.length + " con alerta de GPS:\n" + listar(alerta, "")
        : "No hay alertas de GPS en la torre.";
    }
    if (/(en ruta|reciente|transmit)/.test(f)) {
      return ruta.length
        ? ruta.length + " con señal reciente:\n" + listar(ruta, "")
        : "No hay choferes en ruta con señal reciente. " + resumenTorre();
    }
    if (/(cuantos|resumen|torre|situacion|como viene|panorama)/.test(f)) {
      return resumenTorre();
    }
    if (/(enlace|whatsapp|mandar|enviar al chofer|generar)/.test(f)) {
      return "Elegí el viaje en «Generar Enlace de Tracking Chofer», controlá el teléfono y tocá «Generar y enviar enlace por WhatsApp». El chofer abre el link, acepta el GPS y toca iniciar. Recién ahí aparece en el mapa.";
    }
    if (/(mapa|ver en mapa|donde esta|ubicacion)/.test(f)) {
      var halladosMapa = rows.filter(function (row) {
        var v = row.viaje || {};
        var blob = fold([v.codigo, v.chofer, v.tractor, v.cliente, row.tripId].join(" "));
        return f.split(/\s+/).some(function (t) { return t.length >= 4 && !STOP(t) && blob.indexOf(t) >= 0; });
      });
      if (halladosMapa.length === 1) {
        var uno = halladosMapa[0];
        if (tienePosicion(uno)) return (uno.viaje && uno.viaje.chofer ? uno.viaje.chofer : uno.tripId) + " tiene GPS. Tocá «Ver en mapa» en su tarjeta para centrarlo.";
        return (uno.viaje && uno.viaje.chofer ? uno.viaje.chofer : uno.tripId) + " todavía no tiene GPS. Mandale el enlace para que inicie el seguimiento.";
      }
      return vivos.length
        ? "Hay " + vivos.length + " con GPS. Tocá «Ver en mapa» en la tarjeta del chofer.\n" + listar(vivos, "")
        : "Nadie tiene GPS todavía, así que el mapa no tiene unidades para centrar. " + resumenTorre();
    }

    var tokens = f.split(/\s+/).filter(function (t) { return t.length >= 3 && !STOP(t); });
    var hallados = [];
    if (tokens.length) {
      hallados = rows.filter(function (row) {
        var v = row.viaje || {};
        var blob = fold([v.codigo, v.chofer, v.tractor, v.cliente, v.origen, v.destino, row.tripId].join(" "));
        return tokens.some(function (t) { return blob.indexOf(t) >= 0; });
      });
    }
    if (hallados.length) {
      return "Encontré " + hallados.length + ":\n" + listar(hallados, "");
    }
    return ayuda() + "\n\n" + resumenTorre();
  }

  window.EmpliadosDeskChatLocal = window.EmpliadosDeskChatLocal || {};
  window.EmpliadosDeskChatLocal.tracking = function (q) { return preguntar(q); };

  load();
  setInterval(load, POLL);
})();
