/**
 * Chat desk de Marketing — respaldo local si el agente API no responde.
 * Contexto: marketing de TransitOne y la logística que esa marca comunica.
 */
(function (global) {
  function fold(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function api(path) {
    return fetch("/backend" + path, { credentials: "include" })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (data) {
          if (!r.ok) return null;
          return data;
        });
      })
      .catch(function () { return null; });
  }

  var FINANCE =
    /(factura|cobranza|finanzas|conciliacion|cuenta corriente|sueldo|nomina|rrhh)/;
  var OPS_DESK =
    /(asignar viaje|chofer|despacho|hoja de ruta|pod pendiente|incidencia abierta|donde esta el camion)/;

  function refuse(label) {
    return (
      "Solo atiendo " +
      label +
      " de marketing de logística. Para operación o finanzas usá el chat de ese módulo."
    );
  }

  function asArr(data, key) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data[key])) return data[key];
    if (data && Array.isArray(data.items)) return data.items;
    return [];
  }

  function overview() {
    return api("/api/marketing/overview");
  }

  function greet(label) {
    return (
      "Hola. Soy el asistente de " +
      label +
      ". Hablo solo de marketing de logística de TransitOne. ¿Qué querés revisar?"
    );
  }

  function handler(agentId, label, answerFn) {
    return function (q) {
      var text = fold(q);
      if (/^(hola|buenas|buen dia|hey|que tal)\b/.test(text)) {
        return Promise.resolve(greet(label));
      }
      if (FINANCE.test(text) || (OPS_DESK.test(text) && agentId !== "marketing-resultados")) {
        return Promise.resolve(refuse(label));
      }
      return Promise.resolve(answerFn(q)).then(function (reply) {
        return reply || "Todavía no tengo datos de " + label + ".";
      });
    };
  }

  function campaignLines(camps) {
    return camps.slice(0, 5).map(function (c) {
      return "· " + (c.title || "Campaña") + " · " + (c.status || "sin estado");
    }).join("\n");
  }

  global.EmpliadosDeskChatLocal = global.EmpliadosDeskChatLocal || {};

  global.EmpliadosDeskChatLocal.marketing = handler("marketing", "el Hub de Marketing", function (q) {
    return overview().then(function (ov) {
      if (!ov) return "No pude leer el overview de Marketing.";
      var s = ov.summary || {};
      var camps = asArr(ov.campaigns, "campaigns");
      var text = fold(q);
      if (/prioriz|semana|que hago|recomend/.test(text)) {
        var bits = [];
        if (camps[0]) bits.push("revisar la campaña «" + camps[0].title + "»");
        if (s.offersExpired) bits.push("actualizar " + s.offersExpired + " ofertas vencidas");
        if (!ov.sendingEnabled) bits.push("dejar listos los emails hasta conectar el dominio");
        if (s.opportunitiesOpen) bits.push("tomar " + s.opportunitiesOpen + " oportunidades de Rankear");
        return "Esta semana priorizaría " + (bits.join("; ") || "armar la próxima campaña desde el Planificador") + ".";
      }
      if (/email|correo|respuesta/.test(text)) {
        return "Email: " + (s.emailsDraft || 0) + " borradores y " + (s.emailsApproved || 0) + " aprobados. El envío sigue pendiente de dominio.";
      }
      if (/oferta|promo/.test(text)) {
        return "Promociones: " + (s.offersActive || 0) + " activas y " + (s.offersExpired || 0) + " vencidas.";
      }
      if (/campan/.test(text)) {
        return "Hay " + (s.campaigns || camps.length) + " campañas.\n" + campaignLines(camps);
      }
      return (
        "Marketing de logística — resumen:\n" +
        "· Campañas: " + (s.campaigns || camps.length) +
        "\n· Emails en borrador: " + (s.emailsDraft || 0) +
        "\n· Ofertas activas: " + (s.offersActive || 0) +
        "\n· Oportunidades: " + (s.opportunitiesOpen || 0) +
        "\nPuedo hablar de campañas, emails, contenidos, promociones, Rankear, menciones y resultados de marketing de logística."
      );
    });
  });

  global.EmpliadosDeskChatLocal["marketing-estrategia"] = handler(
    "marketing-estrategia",
    "el Planificador de campañas",
    function (q) {
      return overview().then(function (ov) {
        var camps = asArr(ov && ov.campaigns, "campaigns");
        if (/propon|nueva|armar/.test(fold(q))) {
          return "Para proponer una campaña usá el Planificador: elegí un servicio de logística, el objetivo y el público. El chat no crea la campaña.";
        }
        return "Planificador: " + camps.length + " campañas.\n" + campaignLines(camps);
      });
    }
  );

  global.EmpliadosDeskChatLocal["marketing-email"] = handler("marketing-email", "Email marketing", function (q) {
    return overview().then(function (ov) {
      var emails = asArr(ov && ov.emails, "emails");
      var replies = emails.filter(function (e) {
        return e.kind === "reply" || e.source === "reply";
      });
      if (/respuesta|contacto|cliente/.test(fold(q))) {
        return "Email arma respuestas para clientes que pidieron contacto. Hay " + replies.length + " respuestas en el listado reciente. El envío espera el dominio.";
      }
      return "Email: " + emails.length + " piezas, " + ((ov && ov.summary && ov.summary.emailsDraft) || 0) + " en borrador.";
    });
  });

  global.EmpliadosDeskChatLocal["marketing-contenidos"] = handler(
    "marketing-contenidos",
    "Contenidos",
    function () {
      return api("/api/marketing/contenidos").then(function (data) {
        var rows = asArr(data, "pieces");
        return "Contenidos: " + rows.length + " piezas sobre los servicios de TransitOne. Para generar una, pedí concepto y criterio en la pantalla.";
      });
    }
  );

  global.EmpliadosDeskChatLocal["marketing-ofertas"] = handler("marketing-ofertas", "Promociones / ofertas", function () {
    return overview().then(function (ov) {
      var offers = asArr(ov && ov.offers, "offers");
      var s = (ov && ov.summary) || {};
      return "Promociones: " + offers.length + " ofertas, " + (s.offersActive || 0) + " activas y " + (s.offersExpired || 0) + " vencidas.";
    });
  });

  global.EmpliadosDeskChatLocal["marketing-visibilidad"] = handler(
    "marketing-visibilidad",
    "Rankear / visibilidad",
    function () {
      return api("/api/marketing/visibilidad").then(function (data) {
        if (!data) return "No pude leer Rankear todavía.";
        var opps = asArr(data.opportunities || data.oportunidades, "opportunities");
        var score = data.cleexs && data.cleexs.snapshot ? data.cleexs.snapshot.cleexsScore : data.score;
        return "Rankear: " + (score != null ? "score " + Math.round(score) + " · " : "") + opps.length + " oportunidades de visibilidad.";
      });
    }
  );

  global.EmpliadosDeskChatLocal["marketing-difusion"] = handler("marketing-difusion", "Menciones / difusión", function () {
    return api("/api/marketing/difusion").then(function (data) {
      var rows = asArr(data, "opportunities");
      return "Menciones: " + rows.length + " medios o directorios para posicionar a TransitOne.";
    });
  });

  global.EmpliadosDeskChatLocal["marketing-resultados"] = handler(
    "marketing-resultados",
    "Analítica de Marketing",
    function () {
      return api("/api/marketing/resultados").then(function (data) {
        if (!data) return "Sin resultados de marketing todavía.";
        var ops = data.operations || {};
        var viajes = ops.viajes || {};
        var counts = data.counts || {};
        return (
          "Analítica: " +
          (counts.campaigns || 0) +
          " campañas, " +
          (viajes.total || 0) +
          " viajes en la operación y " +
          ((ops.reclamos && ops.reclamos.abiertos) || 0) +
          " reclamos abiertos. Esas señales se usan para medir resultados, no para despachar."
        );
      });
    }
  );
})(window);
