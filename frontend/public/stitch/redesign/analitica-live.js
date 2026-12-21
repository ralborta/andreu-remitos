(function () {
  var viajes = [];
  var incidencias = [];
  var resumenInc = null;
  var serie = "viajes";
  var sesion = false;

  function $(id) { return document.getElementById(id); }
  function setText(id, value) {
    var el = $(id);
    if (el) el.textContent = value;
  }
  function textoBoton(btn) {
    var clone = btn.cloneNode(true);
    clone.querySelectorAll(".material-symbols-outlined, svg, i").forEach(function (n) { n.remove(); });
    return String(clone.textContent || "").replace(/\s+/g, " ").trim();
  }
  function fold(s) {
    return String(s || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }
  function n(value) {
    return new Intl.NumberFormat("es-AR").format(value || 0);
  }
  function cuando(row) {
    var d = new Date(row && (row.createdAt || row.fecha));
    return isNaN(d.getTime()) ? null : d;
  }
  function enDias(row, dias) {
    var d = cuando(row);
    if (!d) return false;
    var corte = new Date();
    corte.setHours(0, 0, 0, 0);
    corte.setDate(corte.getDate() - (dias - 1));
    return d >= corte;
  }

  function api(path) {
    return fetch("/backend" + path, { credentials: "include" }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || data.message || "No pude leer analítica");
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function tiposOrdenados() {
    var map = {};
    incidencias.forEach(function (row) {
      var label = row.tipoLabel && row.tipoLabel !== "—" ? row.tipoLabel : "Otro";
      map[label] = (map[label] || 0) + 1;
    });
    return Object.keys(map).map(function (label) {
      return { label: label, n: map[label] };
    }).sort(function (a, b) { return b.n - a.n; });
  }

  function pintarDonut() {
    var orden = tiposOrdenados();
    var total = incidencias.length;
    var top = orden.slice(0, 5);
    var resto = orden.slice(5).reduce(function (sum, item) { return sum + item.n; }, 0);
    var filas = top.slice();
    if (orden.length > 5) filas.push({ label: "Otros", n: resto });
    while (filas.length < 6) filas.push({ label: "—", n: 0 });
    setText("emp-an-donut-total", n(total));
    setText("emp-an-donut-sub", total
      ? "Distribución de las " + n(total) + " incidencias cargadas"
      : "No hay incidencias cargadas");
    setText("emp-an-donut-nota", "Sin comparación contra el mes anterior.");
    var arcs = document.querySelectorAll("svg circle[stroke-width='14']");
    var circ = 238.76;
    var offset = 0;
    filas.forEach(function (fila, i) {
      setText("emp-an-tipo-label-" + i, fila.label);
      setText("emp-an-tipo-n-" + i, n(fila.n));
      setText("emp-an-tipo-p-" + i, total ? (Math.round((fila.n / total) * 1000) / 10).toLocaleString("es-AR") + "%" : "—");
      var arc = arcs[i + 1];
      if (!arc) return;
      var len = total ? (fila.n / total) * circ : 0;
      arc.setAttribute("stroke-dasharray", len + " " + circ);
      arc.setAttribute("stroke-dashoffset", String(-offset));
      offset += len;
    });
  }

  function pintarSerie() {
    var semana = viajes.filter(function (row) { return enDias(row, 7); });
    var desvios = incidencias.filter(function (row) {
      return enDias(row, 7) && (row.tipo === "desvio_ruta" || fold(row.tipoLabel).indexOf("desvio") >= 0);
    });
    if (serie === "tiempo") {
      setText("emp-an-semana", "—");
      setText("emp-an-prom", "—");
      setText("emp-an-sla-pond", "sin medición");
      setText("emp-an-actualizado", "No hay medición de entregas en ventana. La curva del dibujo no es una serie real.");
      return;
    }
    if (serie === "desvios") {
      setText("emp-an-semana", n(desvios.length) + " desvíos");
      setText("emp-an-prom", semana.length ? n(Math.round((desvios.length / 7) * 10) / 10) + " /día" : "—");
      setText("emp-an-sla-pond", "sin medición");
      setText("emp-an-actualizado", "Desvíos de los últimos 7 días. La curva del dibujo no es la serie medida.");
      return;
    }
    setText("emp-an-semana", n(semana.length) + " viajes");
    setText("emp-an-prom", n(Math.round((semana.length / 7) * 10) / 10) + " viajes/día");
    setText("emp-an-sla-pond", "sin medición");
    setText("emp-an-actualizado", "Conteo real de los últimos 7 días. La curva del dibujo no es la serie medida.");
  }

  function pintarZonas() {
    for (var i = 0; i < 6; i++) {
      setText("emp-an-zona-" + i, "—");
      var bar = $("emp-an-zona-bar-" + i);
      if (bar) bar.style.width = "0%";
    }
  }

  function pintar() {
    var recientes = viajes.filter(function (row) { return enDias(row, 30); });
    var base = recientes.length ? recientes : viajes;
    setText("emp-an-viajes", n(base.length));
    setText("emp-an-viajes-delta", "—");
    setText("emp-an-sla", "—");
    setText("emp-an-alertas", n(resumenInc ? resumenInc.abiertas : incidencias.length));
    setText("emp-an-alertas-crit", (resumenInc ? resumenInc.alta : 0) + " críticas abiertas");
    setText("emp-an-ciclo", "—");
    pintarSerie();
    pintarDonut();
    pintarZonas();
  }

  function sesionOff(mensaje) {
    sesion = true;
    ["emp-an-viajes", "emp-an-sla", "emp-an-alertas", "emp-an-ciclo", "emp-an-semana", "emp-an-prom", "emp-an-sla-pond", "emp-an-donut-total"].forEach(function (id) {
      setText(id, "—");
    });
    setText("emp-an-viajes-delta", "—");
    setText("emp-an-alertas-crit", "—");
    setText("emp-an-chat", mensaje || "Hace falta una sesión para consultar la cola.");
    pintarZonas();
  }

  function topClientes(limite) {
    var map = {};
    viajes.forEach(function (row) {
      var nombre = String(row.cliente || "").trim();
      if (!nombre || nombre === "—") return;
      map[nombre] = (map[nombre] || 0) + 1;
    });
    return Object.keys(map).map(function (nombre) {
      return { nombre: nombre, n: map[nombre] };
    }).sort(function (a, b) { return b.n - a.n; }).slice(0, limite);
  }

  function responder(text) {
    var q = fold(text);
    if (!q) return "";
    if (sesion) return "Hace falta una sesión para consultar la cola.";
    if (q.indexOf("zona") >= 0 || q.indexOf("sla") >= 0) {
      return "No hay medición de SLA por zona ni de entregas en ventana. Los viajes cargados son " + n(viajes.length) + ".";
    }
    if (q.indexOf("alerta") >= 0 || q.indexOf("critic") >= 0) {
      var abiertas = resumenInc ? resumenInc.abiertas : incidencias.length;
      var altas = resumenInc ? resumenInc.alta : 0;
      var hoy = incidencias.filter(function (row) { return enDias(row, 1); }).length;
      return "Hay " + n(abiertas) + " incidencias abiertas, " + n(altas) + " de criticidad alta. Hoy entraron " + n(hoy) + ".";
    }
    if (q.indexOf("cliente") >= 0 || q.indexOf("viajes") >= 0) {
      var top = topClientes(5);
      var en30 = viajes.filter(function (row) { return enDias(row, 30); }).length;
      if (!top.length) return "Los viajes cargados no tienen cliente para armar ese ranking. Hay " + n(viajes.length) + " viajes en cola.";
      return "La tarjeta de arriba cuenta " + n(en30) + " viaje" + (en30 === 1 ? "" : "s") + " de los últimos 30 días. En la cola completa: " + top.map(function (item, i) {
        return (i + 1) + ". " + item.nombre + " (" + n(item.n) + ")";
      }).join(" · ");
    }
    if (q.indexOf("incidencia") >= 0 || q.indexOf("tendencia") >= 0 || q.indexOf("carga") >= 0) {
      var tipos = tiposOrdenados().slice(0, 4);
      if (!tipos.length) return "No hay incidencias cargadas.";
      return "Incidencias cargadas: " + tipos.map(function (item) {
        return item.label + " " + n(item.n);
      }).join(", ") + ". No hay serie histórica para hablar de tendencia.";
    }
    return "Hay " + n(viajes.length) + " viajes y " + n(incidencias.length) + " incidencias en la cola. SLA, ciclo y variación porcentual no están medidos.";
  }

  function marcarSerie(btn) {
    document.querySelectorAll("[data-serie]").forEach(function (el) {
      el.className = "px-2.5 py-1 rounded-md hover:text-slate-900 transition-colors";
    });
    btn.className = "px-2.5 py-1 rounded-md bg-white text-slate-900 font-semibold shadow-2xs";
    serie = btn.getAttribute("data-serie") || "viajes";
    pintarSerie();
  }

  document.addEventListener("click", function (e) {
    var serieBtn = e.target.closest("[data-serie]");
    if (serieBtn) {
      e.preventDefault();
      e.stopPropagation();
      marcarSerie(serieBtn);
      return;
    }
    var btn = e.target.closest("button");
    if (!btn) return;
    var visible = textoBoton(btn);
    var label = fold(visible);
    if (label.indexOf("exportar reporte") >= 0 || label.indexOf("configurar alerta") >= 0 || label.indexOf("ver detalle") >= 0 || label.indexOf("ver historial") >= 0) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  Promise.all([
    api("/api/viajes?limit=500"),
    api("/api/incidencias?limit=500"),
    api("/api/incidencias/resumen"),
  ]).then(function (res) {
    viajes = Array.isArray(res[0]) ? res[0] : [];
    incidencias = Array.isArray(res[1]) ? res[1] : [];
    resumenInc = res[2] || null;
    pintar();
  }).catch(function (err) {
    if (err.status === 401) sesionOff("Hace falta una sesión para consultar la cola.");
  });

  window.EmpliadosDeskChatLocal = window.EmpliadosDeskChatLocal || {};
  window.EmpliadosDeskChatLocal.analitica = function (q) { return responder(q); };
})();
