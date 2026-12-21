/**
 * Pack Marketing — consultas read-only del módulo de marketing de TransitOne.
 * Cada pantalla tiene su agentId. El Hub ve el módulo completo.
 */
import {
  getCatalog,
  getContenidos,
  getDifusion,
  getOverview,
  getResultados,
  getVisibilidad,
} from "../../marketing.mjs";
import { registerCapability } from "../capability-registry.mjs";

function take(rows, n = 8) {
  return (Array.isArray(rows) ? rows : []).slice(0, n);
}

function camp(c) {
  return {
    id: c.id,
    title: c.title || null,
    status: c.status || null,
    audience: c.audience || null,
    objective: c.objective || null,
    sourceLabel: c.sourceLabel || null,
    channel: c.channel || null,
    updatedAt: c.updatedAt || c.createdAt || null,
  };
}

function emailRow(e) {
  return {
    id: e.id,
    subject: e.subject || e.title || null,
    status: e.status || null,
    kind: e.kind || e.source || null,
    contactName: e.contactName || null,
    campaignId: e.campaignId || null,
    updatedAt: e.updatedAt || e.createdAt || null,
  };
}

function offerRow(o) {
  return {
    id: o.id,
    title: o.title || o.name || null,
    status: o.status || o.derivedStatus || null,
    channel: o.channel || null,
    endsAt: o.endsAt || null,
    updatedAt: o.updatedAt || o.createdAt || null,
  };
}

function pieceRow(p) {
  return {
    id: p.id,
    title: p.title || null,
    status: p.status || null,
    type: p.type || null,
    tone: p.tone || null,
    updatedAt: p.updatedAt || p.createdAt || null,
  };
}

function oppRow(o) {
  return {
    id: o.id,
    keyword: o.keyword || o.title || o.name || null,
    status: o.status || o.editorialStatus || null,
    score: o.opportunityScore ?? o.score ?? null,
    cluster: o.cluster || null,
  };
}

function catalogRow(item) {
  return {
    id: item.id,
    name: item.name || null,
    kind: item.kind || null,
    description: item.description || null,
  };
}

function cleexsBrief(cleexs) {
  if (!cleexs) return { configured: false };
  const snap = cleexs.snapshot || {};
  return {
    configured: Boolean(cleexs.configured),
    reason: cleexs.reason || null,
    score: snap.cleexsScore ?? null,
    brand: snap.brand?.name || null,
    domain: snap.brand?.domain || null,
  };
}

function cap(agentId, name, description, execute) {
  registerCapability({
    name,
    agentId,
    domain: "marketing",
    description,
    argsSchema: { type: "object", properties: {}, additionalProperties: false },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 10000,
    readOnly: true,
    execute,
  });
}

async function overviewPack() {
  const ov = await getOverview();
  return {
    workspaceName: ov.workspaceName,
    tagline: ov.tagline,
    sendingEnabled: ov.sendingEnabled,
    sendingNote: ov.sendingNote,
    summary: ov.summary,
    cleexs: cleexsBrief(ov.cleexs),
    campaigns: take(ov.campaigns, 8).map(camp),
    emails: take(ov.emails, 8).map(emailRow),
    offers: take(ov.offers, 8).map(offerRow),
    opportunities: take(ov.opportunities, 8).map(oppRow),
    agents: (ov.agents || []).map((a) => ({ key: a.key, name: a.name, route: a.route })),
    dataSource: "marketing",
  };
}

export function registerMarketingCapabilities() {
  cap("marketing", "marketing.resumen", "Resumen del Hub: campañas, emails, ofertas, contenidos, oportunidades y Cleexs.", async () => {
    const pack = await overviewPack();
    return {
      ...pack,
      entityType: "marketing",
      entityIds: pack.campaigns.map((c) => c.id),
    };
  });
  cap("marketing", "marketing.campanas", "Últimas campañas del planificador con estado, público y objetivo.", async () => {
    const ov = await getOverview();
    const rows = take(ov.campaigns, 12).map(camp);
    return { count: rows.length, items: rows, entityType: "campaigns", entityIds: rows.map((r) => r.id) };
  });
  cap("marketing", "marketing.emails", "Emails de Marketing: respuestas a clientes y piezas de campaña.", async () => {
    const ov = await getOverview();
    const rows = take(ov.emails, 12).map(emailRow);
    return { count: (ov.emails || []).length, items: rows, summary: ov.summary, entityType: "emails", entityIds: rows.map((r) => r.id) };
  });
  cap("marketing", "marketing.ofertas", "Promociones y ofertas comerciales de Marketing.", async () => {
    const ov = await getOverview();
    const rows = take(ov.offers, 12).map(offerRow);
    return { count: (ov.offers || []).length, items: rows, summary: ov.summary, entityType: "offers", entityIds: rows.map((r) => r.id) };
  });
  cap("marketing", "marketing.oportunidades", "Oportunidades de visibilidad detectadas para campañas y contenidos.", async () => {
    const ov = await getOverview();
    const rows = take(ov.opportunities, 12).map(oppRow);
    return { count: rows.length, items: rows, entityType: "opportunities", entityIds: rows.map((r) => r.id) };
  });
  cap("marketing", "marketing.catalogo", "Servicios y productos de logística que Marketing comunica.", async () => {
    const data = getCatalog();
    const rows = take(data.items || data.catalog || data, 20).map(catalogRow);
    return { count: rows.length, items: rows, entityType: "catalog", entityIds: rows.map((r) => r.id) };
  });

  cap("marketing-estrategia", "marketing-estrategia.resumen", "Estado del Planificador: campañas, catálogo de servicios logísticos y oportunidades.", async () => {
    const [ov, catalog] = await Promise.all([getOverview(), Promise.resolve(getCatalog())]);
    const camps = take(ov.campaigns, 10).map(camp);
    return {
      campaigns: camps,
      catalog: take(catalog.items || catalog.catalog || catalog, 12).map(catalogRow),
      opportunities: take(ov.opportunities, 8).map(oppRow),
      summary: ov.summary,
      entityType: "campaigns",
      entityIds: camps.map((c) => c.id),
    };
  });
  cap("marketing-estrategia", "marketing-estrategia.campanas", "Lista campañas del Planificador.", async () => {
    const ov = await getOverview();
    const rows = take(ov.campaigns, 16).map(camp);
    return { count: (ov.campaigns || []).length, items: rows, entityType: "campaigns", entityIds: rows.map((r) => r.id) };
  });

  cap("marketing-email", "marketing-email.resumen", "Estado de Email: respuestas a clientes que pidieron contacto y correos de campaña.", async () => {
    const ov = await getOverview();
    const rows = take(ov.emails, 12).map(emailRow);
    const replies = rows.filter((e) => e.kind === "reply");
    return {
      count: (ov.emails || []).length,
      drafts: ov.summary?.emailsDraft ?? null,
      approved: ov.summary?.emailsApproved ?? null,
      sendingEnabled: ov.sendingEnabled,
      sendingNote: ov.sendingNote,
      replies: replies.length,
      items: rows,
      entityType: "emails",
      entityIds: rows.map((r) => r.id),
    };
  });

  cap("marketing-contenidos", "marketing-contenidos.resumen", "Piezas de contenido, estados y servicios del catálogo.", async () => {
    const data = getContenidos();
    const rows = take(data.pieces, 12).map(pieceRow);
    return {
      count: (data.pieces || []).length,
      byStatus: data.byStatus,
      publications: data.publications,
      items: rows,
      catalog: take(data.catalog, 10).map(catalogRow),
      opportunities: take(data.opportunities, 6).map(oppRow),
      publishingNote: data.publishingNote,
      entityType: "pieces",
      entityIds: rows.map((r) => r.id),
    };
  });

  cap("marketing-ofertas", "marketing-ofertas.resumen", "Promociones vigentes, vencidas y canales.", async () => {
    const ov = await getOverview();
    const rows = take(ov.offers, 12).map(offerRow);
    return {
      count: (ov.offers || []).length,
      active: ov.summary?.offersActive ?? null,
      expired: ov.summary?.offersExpired ?? null,
      items: rows,
      entityType: "offers",
      entityIds: rows.map((r) => r.id),
    };
  });

  cap("marketing-visibilidad", "marketing-visibilidad.resumen", "Rankear: score, oportunidades SEO/IA y preguntas débiles.", async () => {
    const data = await getVisibilidad();
    const rows = take(data.opportunities, 12).map(oppRow);
    return {
      cleexs: cleexsBrief(data.cleexs),
      google: data.google || null,
      opportunities: rows,
      questions: take(data.questions, 8).map((q) => ({
        id: q.id,
        text: q.text || q.question || q.prompt || null,
        priority: q.priority ?? null,
      })),
      runs: take(data.runs, 4).map((r) => ({
        id: r.id,
        concept: r.concept || null,
        createdAt: r.createdAt || null,
      })),
      entityType: "opportunities",
      entityIds: rows.map((r) => r.id),
    };
  });

  cap("marketing-difusion", "marketing-difusion.resumen", "Menciones: medios, blogs y directorios para posicionar la marca logística.", async () => {
    const data = getDifusion();
    const rows = take(data.opportunities, 12).map(oppRow);
    return {
      count: (data.opportunities || []).length,
      items: rows,
      runs: take(data.runs, 4).map((r) => ({
        id: r.id,
        concept: r.concept || null,
        createdAt: r.createdAt || null,
      })),
      entityType: "mentions",
      entityIds: rows.map((r) => r.id),
    };
  });

  cap("marketing-resultados", "marketing-resultados.resumen", "Analítica de Marketing: conteos del módulo y señales de la operación logística usadas para medir resultados.", async () => {
    const data = await getResultados();
    const ops = data.operations || {};
    return {
      counts: data.counts,
      recommendations: take(data.recommendations, 8),
      cleexsLive: data.cleexsLive,
      cleexs: cleexsBrief(data.cleexs),
      operations: {
        viajes: ops.viajes
          ? { total: ops.viajes.total, enCurso: ops.viajes.enCurso, byStatus: ops.viajes.byStatus }
          : null,
        remitos: ops.remitos
          ? { total: ops.remitos.total, confirmados: ops.remitos.confirmados, seed: ops.remitos.seed, live: ops.remitos.live }
          : null,
        reclamos: ops.reclamos || null,
        incidencias: ops.incidencias || null,
        eta: ops.eta || null,
      },
      runs: take(data.runs, 4).map((r) => ({
        id: r.id,
        concept: r.concept || null,
        createdAt: r.createdAt || null,
      })),
      entityType: "resultados",
      entityIds: take(data.runs, 4).map((r) => r.id),
    };
  });
}
