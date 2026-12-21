/** Los 7 agentes de Cleexs Marketing (producto standalone), portados a Andreu. */
export const MKT_AGENTS = [
  {
    key: "estrategia",
    slug: "marketing",
    name: "Planificador de campañas",
    origin: "Agente de Estrategia de Marketing",
    route: "/marketing/estrategia",
    description:
      "Propone campañas en base a tus servicios y productos: te pide objetivo y público, y obtiene solo las oportunidades, la demanda y el contenido que ya tenés.",
  },
  {
    key: "email",
    slug: "marketing-email",
    name: "Email Marketing",
    origin: "Agente de Email Marketing",
    route: "/marketing/email",
    description:
      "Crea campañas personalizadas de novedades, ofertas, seguimiento y reactivación. Deja borradores aprobables; el envío se habilita con el dominio del cliente.",
  },
  {
    key: "contenidos",
    slug: "teo",
    name: "Contenidos",
    origin: "Agente de Noticias y Contenidos",
    route: "/marketing/contenidos",
    description:
      "Genera y publica noticias, artículos y contenidos para la web y redes sociales a partir de novedades reales.",
  },
  {
    key: "ofertas",
    slug: "marketing-offers",
    name: "Promociones",
    origin: "Agente de Ofertas y Promociones",
    route: "/marketing/ofertas",
    description:
      "Crea y publica promociones adaptadas a cada canal, controlando precio, condiciones y vigencia.",
  },
  {
    key: "visibilidad",
    slug: "rankear",
    name: "Rankear",
    origin: "Agente de Posicionamiento y Visibilidad",
    route: "/marketing/visibilidad",
    description:
      "Monitorea la presencia de la marca en IA y Google, compara competidores y propone mejoras. Es el radar que alimenta a los demás agentes.",
  },
  {
    key: "difusion",
    slug: "growth",
    name: "Menciones",
    origin: "Agente de Difusión y Alianzas",
    route: "/marketing/difusion",
    description:
      "Identifica medios, blogs y directorios donde posicionar la marca y prepara propuestas de contacto.",
  },
  {
    key: "resultados",
    slug: "marketing-analytics",
    name: "Analítica",
    origin: "Agente de Análisis de Resultados",
    route: "/marketing/resultados",
    description:
      "Mide el desempeño de las acciones de marketing y recomienda ajustes para mejorar los resultados.",
  },
];

export function offerDerivedStatus(offer, now = new Date()) {
  const endsAt = offer.endsAt ? new Date(offer.endsAt) : null;
  if (
    (offer.status === "approved" || offer.status === "active") &&
    endsAt &&
    endsAt < now
  ) {
    return "expired";
  }
  return offer.status;
}

export function buildEmailDraft(input) {
  const offer = input.offer;
  const offerLines = offer
    ? [
        "",
        `Oferta vigente: ${offer.title}`,
        offer.description,
        offer.priceText ? `Precio: ${offer.priceText}` : "",
        offer.discountText ? `Beneficio: ${offer.discountText}` : "",
        offer.endsAt
          ? `Vigente hasta el ${new Date(offer.endsAt).toLocaleDateString("es-AR", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}.`
          : "",
        offer.terms ? `Condiciones: ${offer.terms}` : "",
      ].filter(Boolean)
    : [];
  return {
    segment: input.audience?.trim() || "Clientes y contactos interesados",
    subject: offer
      ? `${input.campaignTitle} — ${offer.discountText ?? offer.title}`
      : input.campaignTitle,
    preheader: input.objective.slice(0, 120),
    body: [
      "Hola,",
      "",
      `Desde ${input.workspaceName} queremos compartirte: ${input.campaignTitle}.`,
      "",
      input.objective,
      ...offerLines,
      "",
      "Si te interesa, respondé este correo y te ayudamos personalmente.",
      "",
      `— Equipo de ${input.workspaceName}`,
    ].join("\n"),
    ctaText: offer ? "Quiero aprovecharlo" : "Ver más",
    ctaUrl: null,
    source: "template",
  };
}

export function buildReplyDraft(input) {
  const workspaceName = input.workspaceName || "el equipo";
  const contactName = String(input.contactName || "").trim();
  const requestText = String(input.requestText || "").trim();
  const hello = contactName ? `Hola ${contactName},` : "Hola,";
  return {
    kind: "reply",
    segment: contactName || "Cliente que pidió contacto",
    subject: requestText
      ? `Respuesta: ${requestText.slice(0, 72)}`
      : "Seguimos con tu consulta",
    preheader: "Recibimos tu consulta y te respondemos para coordinar el contacto.",
    body: [
      hello,
      "",
      `Gracias por escribir a ${workspaceName}. Recibimos tu pedido de contacto.`,
      "",
      requestText ? `Sobre lo que nos consultaste: ${requestText}` : "",
      requestText ? "" : null,
      "Si te parece, respondé este correo con el mejor horario y te contactamos.",
      "",
      `— Equipo de ${workspaceName}`,
    ]
      .filter((line) => line != null)
      .join("\n"),
    ctaText: "Quiero que me contacten",
    ctaUrl: null,
    source: "reply",
    contactName: contactName || null,
    requestText: requestText || null,
    channel: input.channel || "email",
  };
}

export function campaignFromOpportunity(opp) {
  const stageLabel =
    opp.stage === "bofu"
      ? "decisión de compra"
      : opp.stage === "mofu"
        ? "evaluación"
        : "descubrimiento";
  return {
    title: `Campaña: ${opp.keyword}`,
    objective:
      `Mejorar la visibilidad de la marca en consultas de ${stageLabel} sobre "${opp.keyword}" (cluster ${opp.cluster}).` +
      (opp.intentLabel ? ` Intención detectada: ${opp.intentLabel}.` : "") +
      (opp.scoreReason ? ` Motivo: ${opp.scoreReason}` : ""),
    audience: `Personas en etapa de ${stageLabel} interesadas en ${opp.cluster}`,
  };
}

/** Objetivos que el Planificador le pide a la empresa. */
export const CAMPAIGN_GOALS = [
  { key: "visibilidad", label: "Ser más visible en IA y Google" },
  { key: "consultas", label: "Conseguir más consultas" },
  { key: "ventas", label: "Vender más" },
  { key: "lanzamiento", label: "Lanzar un servicio o producto" },
  { key: "reactivacion", label: "Reactivar clientes dormidos" },
  { key: "autoridad", label: "Posicionarme como referente" },
];

/**
 * Arma la propuesta del Planificador:
 * - base: el servicio/producto elegido
 * - datos que pide: objetivo, público (si no viene, sale del producto)
 * - datos que obtiene: oportunidades de Rankear, preguntas reales y contenido existente
 */
export function buildCampaignProposal(input) {
  const top = input.obtained.opportunities[0];
  const audience =
    input.askedAudience?.trim() ||
    input.product?.audience ||
    "Clientes actuales y potenciales interesados";
  const obtainedSummary = [
    top
      ? `Rankear detectó demanda en "${top.keyword}"${
          top.monthlySearches
            ? ` (${Number(top.monthlySearches).toLocaleString("es-AR")} búsquedas/mes)`
            : ""
        }`
      : "Rankear todavía no detectó una oportunidad dominante para este tema",
    input.obtained.questions.length > 0
      ? `${input.obtained.questions.length} preguntas reales de usuarios para responder`
      : null,
    `Ya existen ${input.obtained.piecesCount} piezas de contenido (${input.obtained.publicationsCount} publicadas) para apoyarse`,
  ]
    .filter(Boolean)
    .join(". ");

  const title = top
    ? `${input.product.name}: ${top.keyword}`
    : `Campaña de ${input.product.name}`;

  const objective = [
    `${input.goalLabel} con ${input.product.name} (${input.product.kind === "producto" ? "producto" : "servicio"}).`,
    input.product.description,
    `Público: ${audience}.`,
    `Datos que el sistema ya obtuvo: ${obtainedSummary}.`,
    input.askedNotes?.trim()
      ? `Indicaciones de la empresa: ${input.askedNotes.trim()}`
      : null,
    top
      ? `Acción sugerida: Contenidos crea la pieza sobre "${top.keyword}"${
          input.product.priceText
            ? `, Promociones suma la oferta vigente (${input.product.priceText})`
            : ""
        } y Email Marketing la adapta al segmento.`
      : "Acción sugerida: Contenidos crea la primera pieza y Email Marketing prepara la secuencia.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    title,
    objective,
    audience,
    brief: {
      product: input.product,
      goal: { key: input.goalKey, label: input.goalLabel },
      asked: {
        audience: input.askedAudience ?? null,
        notes: input.askedNotes ?? null,
      },
      obtained: {
        opportunities: input.obtained.opportunities.slice(0, 5),
        questions: input.obtained.questions.slice(0, 5),
        piecesCount: input.obtained.piecesCount,
        publicationsCount: input.obtained.publicationsCount,
      },
    },
  };
}

export const CONTENT_TYPES = [
  { key: "article", label: "Artículo para la web" },
  { key: "landing", label: "Landing de servicio" },
  { key: "case_study", label: "Caso de cliente" },
  { key: "news", label: "Nota o novedad" },
  { key: "social", label: "Post para redes" },
];

export const CONTENT_TONES = [
  { key: "claro", label: "Claro y directo" },
  { key: "cercano", label: "Cercano" },
  { key: "experto", label: "Experto, como referente" },
];

function slugifyContent(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * El agente de Contenidos pide concepto y criterio.
 * Con eso, el catálogo y las señales de Rankear, arma una pieza aprobable.
 */
export function buildContentDraft(input) {
  const type = CONTENT_TYPES.find((t) => t.key === input.type) ?? CONTENT_TYPES[0];
  const goal =
    CAMPAIGN_GOALS.find((g) => g.key === input.goal) ??
    CAMPAIGN_GOALS.find((g) => g.key === "consultas");
  const tone = CONTENT_TONES.find((t) => t.key === input.tone) ?? CONTENT_TONES[0];
  const concept = String(input.concept || "").trim();
  const audience =
    String(input.audience || "").trim() ||
    input.product?.audience ||
    "Clientes y prospectos interesados";
  const keyword = String(input.keyword || input.opportunity?.keyword || "").trim();
  const criteriaNotes = String(input.criteria || "").trim();
  const product = input.product || null;
  const question = input.question || null;
  const opportunity = input.opportunity || null;
  const workspaceName = input.workspaceName || "el equipo";

  const title = concept.length <= 90 ? concept : `${concept.slice(0, 87)}…`;
  const criterionSummary = [
    `Público: ${audience}`,
    `Formato: ${type.label}`,
    `Objetivo: ${goal.label}`,
    `Tono: ${tone.label}`,
    keyword ? `Tema: ${keyword}` : null,
    product ? `Servicio: ${product.name}` : null,
    criteriaNotes ? `Criterio: ${criteriaNotes}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const obtained = [
    product ? `Usó el servicio ${product.name} del catálogo.` : null,
    question ? `Respondió la consulta real: ${question}` : null,
    opportunity
      ? `Se apoyó en la oportunidad de Rankear "${opportunity.keyword}".`
      : null,
  ].filter(Boolean);

  const body = [
    concept,
    "",
    `Esta pieza está pensada para ${audience}.`,
    "",
    product
      ? `${product.name}: ${product.description}`
      : "La pieza se apoya en lo que la marca ya ofrece y en las consultas reales.",
    product?.priceText ? `Referencia comercial: ${product.priceText}.` : "",
    "",
    question ? `Una consulta frecuente es: ${question}` : "",
    question
      ? "La respuesta tiene que ser concreta, usable y sin inventar datos."
      : "",
    "",
    criteriaNotes ? `Criterio a respetar: ${criteriaNotes}` : "",
    "",
    goal.key === "consultas" || goal.key === "ventas"
      ? "Si te sirve, escribinos y vemos si encaja con tu operación."
      : "Si querés profundizar, el equipo puede contarte cómo lo resolvemos en la práctica.",
    "",
    `— ${workspaceName}`,
  ]
    .filter((line) => line !== "")
    .join("\n");

  return {
    title,
    type: type.key,
    slug: slugifyContent(title) || "pieza-contenido",
    keyword: keyword || null,
    cluster: opportunity?.cluster
      ? { name: opportunity.cluster }
      : keyword
        ? { name: keyword }
        : null,
    concept,
    criteria: {
      audience,
      goal: goal.key,
      goalLabel: goal.label,
      tone: tone.key,
      toneLabel: tone.label,
      channel: type.key,
      channelLabel: type.label,
      notes: criteriaNotes || null,
    },
    criterionSummary,
    rationale:
      obtained.join(" ") ||
      "El agente armó la pieza con el concepto y el criterio pedidos.",
    body,
    excerpt: body.replace(/\s+/g, " ").slice(0, 180),
    kicker: "Logística para tu negocio",
    headline: title.length <= 72 ? title : `${title.slice(0, 69)}…`,
    subtitle: concept.replace(/\s+/g, " ").slice(0, 90) || body.replace(/\s+/g, " ").slice(0, 90),
    cta: "Hablemos de tus envíos",
    source: "agent",
    publication: null,
  };
}

export const OFFER_CHANNELS = [
  { key: "email", label: "Email" },
  { key: "web", label: "Web" },
  { key: "whatsapp", label: "WhatsApp" },
];

/**
 * El agente de Promociones pide concepto y criterio.
 * Arma título, beneficio, condiciones y vigencia sin inventar precios.
 */
export function buildOfferDraft(input) {
  const concept = String(input.concept || "").trim();
  const criteriaNotes = String(input.criteria || "").trim();
  const audience =
    String(input.audience || "").trim() ||
    input.product?.audience ||
    input.campaign?.audience ||
    "Clientes y prospectos interesados";
  const product = input.product || null;
  const campaign = input.campaign || null;
  const channels = Array.isArray(input.channels) && input.channels.length
    ? input.channels
    : ["email", "web"];
  const channelLabels = channels
    .map((ch) => OFFER_CHANNELS.find((c) => c.key === ch)?.label || ch)
    .join(", ");
  const priceText = String(input.priceText || "").trim() || null;
  const discountText =
    String(input.discountText || "").trim() ||
    (concept.length <= 48 ? concept : `${concept.slice(0, 45)}…`);
  const title = concept.length <= 90 ? concept : `${concept.slice(0, 87)}…`;
  const terms = [
    criteriaNotes || null,
    `Válido para ${audience}.`,
    product ? `Aplica a ${product.name}.` : null,
    "Cupos y condiciones se confirman al contactar al equipo.",
  ]
    .filter(Boolean)
    .join(" ");

  const description = [
    concept,
    product ? `${product.name}: ${product.description}` : null,
    campaign ? `Pensada para la campaña: ${campaign.title}.` : null,
    `Canales: ${channelLabels}.`,
    priceText ? `Precio de referencia: ${priceText}.` : product?.priceText
      ? `Referencia del catálogo: ${product.priceText}.`
      : null,
  ]
    .filter(Boolean)
    .join(" ");

  const criterionSummary = [
    `Público: ${audience}`,
    `Canales: ${channelLabels}`,
    product ? `Servicio: ${product.name}` : null,
    campaign ? `Campaña: ${campaign.title}` : null,
    criteriaNotes ? `Criterio: ${criteriaNotes}` : null,
    priceText ? `Precio: ${priceText}` : "Sin precio inventado",
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    title,
    description,
    priceText,
    discountText,
    terms,
    channels,
    concept,
    criteria: {
      audience,
      notes: criteriaNotes || null,
      channels,
      catalogItemId: product?.id ?? null,
      campaignId: campaign?.id ?? null,
    },
    criterionSummary,
    rationale: [
      product ? `Usó el servicio ${product.name} del catálogo.` : null,
      campaign ? `Se apoyó en la campaña ${campaign.title}.` : null,
      "El agente armó la promoción con el concepto y el criterio pedidos.",
    ]
      .filter(Boolean)
      .join(" "),
    source: "agent",
  };
}

/**
 * Rankear pide concepto y criterio.
 * Con Cleexs, oportunidades y preguntas reales, arma el diagnóstico y el pase a los otros agentes.
 */
export function buildVisibilityBrief(input) {
  const concept = String(input.concept || "").trim();
  const criteriaNotes = String(input.criteria || "").trim();
  const audience =
    String(input.audience || "").trim() ||
    "Personas que buscan un operador o software logístico";
  const goal =
    CAMPAIGN_GOALS.find((g) => g.key === input.goal) ??
    CAMPAIGN_GOALS.find((g) => g.key === "visibilidad");
  const cleexs = input.cleexs || {};
  const snapshot = cleexs.snapshot || {};
  const weak = snapshot.latest?.weakPrompts || [];
  const opportunities = input.opportunities || [];
  const questions = input.questions || [];
  const hay = `${concept} ${criteriaNotes} ${audience}`.toLowerCase();
  const relatedOpps = opportunities
    .filter((o) =>
      hay
        .split(/\s+/)
        .filter((w) => w.length > 4)
        .some((w) => `${o.keyword} ${o.cluster}`.toLowerCase().includes(w)),
    )
    .slice(0, 3);
  const relatedQuestions = questions
    .filter((q) =>
      hay
        .split(/\s+/)
        .filter((w) => w.length > 4)
        .some((w) => String(q.question || "").toLowerCase().includes(w)),
    )
    .slice(0, 3);
  const topWeak = weak[0] || null;
  const topOpp = relatedOpps[0] || opportunities[0] || null;
  const score =
    snapshot.cleexsScore != null ? Math.round(snapshot.cleexsScore) : null;
  const competitors = (snapshot.brand?.competitors || []).map((c) => c.name);

  const diagnosis = [
    score != null
      ? `Cleexs Score ${score} para ${snapshot.brand?.name || "la marca"}.`
      : "Cleexs todavía no tiene un score usable.",
    topWeak
      ? `La marca no aparece bien en "${topWeak.prompt}". Ganan: ${(topWeak.top || []).join(", ") || "otros"}.`
      : "No hay un prompt débil dominante en esta corrida.",
    topOpp
      ? `La oportunidad más cercana al brief es "${topOpp.keyword}" (${topOpp.cluster || "sin cluster"}).`
      : "No hay una oportunidad clara para este concepto.",
    relatedQuestions.length
      ? `Hay ${relatedQuestions.length} pregunta(s) reales para responder.`
      : "No apareció una pregunta real pegada a este concepto.",
  ].join(" ");

  const recommendations = [
    topWeak
      ? {
          agent: "campañas",
          action: "Crear campaña",
          reason: `Atacar el prompt débil: ${topWeak.prompt}`,
        }
      : null,
    topOpp
      ? {
          agent: "contenidos",
          action: "Generar contenido",
          reason: `Cubrir la búsqueda "${topOpp.keyword}" con una pieza alineada al criterio.`,
        }
      : null,
    relatedQuestions[0]
      ? {
          agent: "email",
          action: "Generar respuesta",
          reason: `Responder la consulta: ${relatedQuestions[0].question}`,
        }
      : null,
  ].filter(Boolean);

  const criterionSummary = [
    `Público: ${audience}`,
    `Objetivo: ${goal.label}`,
    criteriaNotes ? `Criterio: ${criteriaNotes}` : null,
    competitors.length ? `Competidores: ${competitors.join(", ")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    title: concept.length <= 90 ? concept : `${concept.slice(0, 87)}…`,
    concept,
    criteria: {
      audience,
      goal: goal.key,
      goalLabel: goal.label,
      notes: criteriaNotes || null,
    },
    criterionSummary,
    diagnosis,
    recommendations,
    relatedOpportunities: relatedOpps.map((o) => ({
      id: o.id,
      keyword: o.keyword,
      cluster: o.cluster,
      score: o.opportunityScore ?? o.priority,
    })),
    relatedQuestions: relatedQuestions.map((q) => ({
      id: q.id,
      question: q.question,
      cluster: q.cluster,
    })),
    weakPrompts: weak.slice(0, 3),
    score,
    source: "agent",
  };
}

/**
 * Menciones pide concepto y criterio.
 * Arma la propuesta de contacto para un medio, blog o directorio.
 */
export function buildMentionPitch(input) {
  const concept = String(input.concept || "").trim();
  const criteriaNotes = String(input.criteria || "").trim();
  const audience =
    String(input.audience || "").trim() ||
    "Editores, partners y directorios del sector";
  const opportunity = input.opportunity || {};
  const conv = opportunity.conversation || {};
  const outlet = conv.title || opportunity.title || conv.domain || "el medio";
  const topic = conv.topic || opportunity.topic || "logística";
  const workspaceName = input.workspaceName || "el equipo";
  const product = input.product || null;

  const criterionSummary = [
    `Público: ${audience}`,
    `Medio: ${outlet}`,
    `Tema: ${topic}`,
    product ? `Servicio: ${product.name}` : null,
    criteriaNotes ? `Criterio: ${criteriaNotes}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const body = [
    `Hola, equipo de ${outlet}:`,
    "",
    `Les escribimos desde ${workspaceName} con esta propuesta: ${concept}.`,
    "",
    product
      ? `${product.name}: ${product.description}`
      : "Trabajamos distribución urbana, tracking y torre de control para operaciones logísticas.",
    "",
    `Creemos que puede servirles para una nota o ficha sobre ${topic}.`,
    criteriaNotes ? `Criterio de esta propuesta: ${criteriaNotes}` : "",
    "",
    "Si les interesa, respondan este mensaje y les mandamos datos concretos, sin cifras inventadas.",
    "",
    `— ${workspaceName}`,
  ]
    .filter((line) => line !== "")
    .join("\n");

  return {
    subject: `Propuesta para ${outlet}: ${concept.slice(0, 72)}`,
    body,
    concept,
    criteria: {
      audience,
      notes: criteriaNotes || null,
      outlet,
      topic,
    },
    criterionSummary,
    rationale: `El agente armó la propuesta para ${outlet} con el concepto y el criterio pedidos.`,
    source: "agent",
    status: "draft",
  };
}

export function buildResultsBrief(input) {
  const concept = String(input.concept || "").trim();
  const criteriaNotes = String(input.criteria || "").trim();
  const audience = String(input.audience || "").trim() || "Operación y marketing";
  const goalKey = String(input.goal || "visibilidad");
  const goal = CAMPAIGN_GOALS.find((g) => g.key === goalKey) || CAMPAIGN_GOALS[0];
  const ops = input.operations || {};
  const mkt = input.marketing || {};
  const viajes = ops.viajes || {};
  const remitos = ops.remitos || {};
  const reclamos = ops.reclamos || {};
  const incidencias = ops.incidencias || {};
  const eta = ops.eta || {};
  const evidence = ops.evidence || {};

  const criterionSummary = [
    `Público: ${audience}`,
    `Objetivo: ${goal.label}`,
    criteriaNotes ? `Criterio: ${criteriaNotes}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const diagnosis = [
    `Hay ${viajes.total ?? 0} viajes en Empliados: ${viajes.enCurso ?? 0} en curso, ${viajes.solicitados ?? 0} solicitados y ${viajes.cancelados ?? 0} cancelados.`,
    `Remitos: ${remitos.total ?? 0} cargados, ${remitos.confirmados ?? 0} confirmados y ${remitos.pendientes ?? 0} pendientes de revisión.`,
    `Reclamos abiertos: ${reclamos.abiertos ?? 0} de ${reclamos.total ?? 0}. Incidencias abiertas: ${incidencias.abiertas ?? 0} de ${incidencias.total ?? 0}.`,
    `ETA: ${eta.enCola ?? 0} en cola, ${eta.conEta ?? 0} con estimado y ${eta.demorasAbiertas ?? 0} demoras abiertas.`,
    `Evidencias POD: ${evidence.ok ?? 0} ok, ${evidence.pendientes ?? 0} pendientes y ${evidence.observados ?? 0} observadas.`,
    `Marketing tiene ${mkt.campaigns ?? 0} campañas, ${mkt.pieces ?? 0} piezas y ${mkt.publications ?? 0} publicadas.`,
    input.cleexsLive
      ? "Cleexs está conectado y el score entra en el diagnóstico."
      : "Cleexs no está conectado en vivo, así que este diagnóstico no usa el score de muestra.",
  ].join(" ");

  const recommendations = [];
  if ((incidencias.abiertas || 0) > 0) {
    recommendations.push({
      agent: "operación",
      action: "Revisar incidencias",
      reason: `Hay ${incidencias.abiertas} incidencias abiertas. Conviene cerrar las de criticidad alta antes de comunicar plazos.`,
      route: "/agentes/incidencias",
    });
  }
  if ((reclamos.abiertos || 0) > 0) {
    recommendations.push({
      agent: "operación",
      action: "Revisar reclamos",
      reason: `Hay ${reclamos.abiertos} reclamos abiertos. El mensaje comercial tiene que alinearse con esa carga.`,
      route: "/agentes/reclamos",
    });
  }
  if ((eta.demorasAbiertas || 0) > 0) {
    recommendations.push({
      agent: "operación",
      action: "Mirar demoras",
      reason: `Hay ${eta.demorasAbiertas} demoras abiertas en la cola de ETA.`,
      route: "/agentes/eta",
    });
  }
  if ((mkt.offersExpired || 0) > 0) {
    recommendations.push({
      agent: "promociones",
      action: "Revisar ofertas",
      reason: `Hay ${mkt.offersExpired} ofertas vencidas. No conviene comunicar precios viejos.`,
      route: "/marketing/ofertas",
    });
  }
  if ((mkt.pieces || 0) > (mkt.publications || 0)) {
    recommendations.push({
      agent: "contenidos",
      action: "Publicar piezas",
      reason: `Hay ${mkt.pieces} piezas y ${mkt.publications} publicadas. Falta sacar contenido aprobado.`,
      route: "/marketing/contenidos",
    });
  }
  if (!recommendations.length) {
    recommendations.push({
      agent: "analítica",
      action: "Seguir midiendo",
      reason: "La operación no muestra un desvío dominante para este concepto.",
      route: "/marketing/resultados",
    });
  }

  return {
    title: concept,
    concept,
    criteria: {
      audience,
      goal: goal.key,
      goalLabel: goal.label,
      notes: criteriaNotes || null,
    },
    criterionSummary,
    diagnosis,
    recommendations: recommendations.slice(0, 4),
    source: "agent",
  };
}
