import {
  CAMPAIGN_GOALS,
  MKT_AGENTS,
  CONTENT_TONES,
  CONTENT_TYPES,
  OFFER_CHANNELS,
  buildCampaignProposal,
  buildContentDraft,
  buildEmailDraft,
  buildOfferDraft,
  buildReplyDraft,
  buildVisibilityBrief,
  buildMentionPitch,
  buildResultsBrief,
  campaignFromOpportunity,
  offerDerivedStatus,
} from "../lib/marketing/agents.mjs";
import {
  countCollection,
  ensureSeed,
  getItem,
  getMeta,
  insertItem,
  listCollection,
  mktId,
  removeItem,
  updateItem,
} from "../db/marketing-store.mjs";
import { listViajes } from "../db/viajes-store.mjs";
import { listRemitos } from "../db/file-store.mjs";
import { resumenReclamos } from "../db/reclamos-store.mjs";
import { resumenIncidencias } from "../db/incidencias-store.mjs";
import { resumenEvidence } from "../db/evidence-store.mjs";
import { resumenEta } from "./eta-agent.mjs";
import {
  generateCampaignCopy,
  generateContentDraft,
  generateEmailDraft,
  generateMentionPitch,
  generateOfferDraft,
} from "./marketing-generate.mjs";

const WORKSPACE_SLUG = "sol";
const SENDING_NOTE =
  "El envío real de email se habilita cuando el cliente conecta su dominio (SPF/DKIM) y su lista con consentimiento. Por ahora, el agente deja borradores aprobables.";

export function serializeOffer(o) {
  return { ...o, derivedStatus: offerDerivedStatus(o) };
}

function workspaceName() {
  const meta = getMeta();
  return meta.workspaceName || "Empliados Logística";
}

/**
 * Cleexs: usa meta.cleexsSnapshot del store; si CLEEXS_API_URL + CLEEXS_MARKETING_SERVICE_KEY
 * existen, intenta fetch live (fallback a seed).
 */
export async function fetchCleexsSnapshot() {
  ensureSeed();
  const meta = getMeta();
  const seeded = meta.cleexsSnapshot;

  const base = (process.env.CLEEXS_API_URL || "").trim().replace(/\/$/, "");
  const key = (process.env.CLEEXS_MARKETING_SERVICE_KEY || "").trim();
  const domain =
    (process.env.CLEEXS_MARKETING_DOMAIN || "").trim() ||
    seeded?.snapshot?.brand?.domain ||
    "transitone.com.ar";

  if (base && key) {
    try {
      const res = await fetch(
        `${base}/api/marketing/snapshot?domain=${encodeURIComponent(domain)}`,
        {
          headers: { "x-cleexs-service-key": key },
          signal: AbortSignal.timeout(20_000),
        },
      );
      if (res.ok) {
        const snapshot = await res.json();
        return { configured: true, snapshot };
      }
    } catch {
      /* fallback a seed */
    }
  }

  if (seeded?.configured && seeded.snapshot) {
    return { configured: true, snapshot: seeded.snapshot };
  }
  if (seeded && seeded.configured === false) {
    return seeded;
  }
  return {
    configured: false,
    reason: "Falta configurar la conexión con Cleexs (CLEEXS_API_URL).",
  };
}

function enrichCampaigns(campaigns) {
  const offers = listCollection("offers");
  const emails = listCollection("emails");
  return campaigns.map((c) => ({
    ...c,
    _count: {
      offers: offers.filter((o) => o.campaignId === c.id).length,
      emails: emails.filter((e) => e.campaignId === c.id).length,
    },
  }));
}

export async function getOverview() {
  ensureSeed();
  const cleexs = await fetchCleexsSnapshot();
  const campaigns = enrichCampaigns(
    listCollection("campaigns", { take: 20, orderBy: "createdAt", order: "desc" }),
  );
  const offers = listCollection("offers", { take: 20, orderBy: "createdAt", order: "desc" });
  const emails = listCollection("emails", { take: 20, orderBy: "createdAt", order: "desc" });
  const opportunities = listCollection("opportunities", {
    take: 8,
    orderBy: "opportunityScore",
    order: "desc",
    filter: (o) => o.status === "idea" || o.status === "queued",
  });
  const pieces = countCollection("pieces");
  const publications = countCollection(
    "pieces",
    (p) => p.status === "published" || Boolean(p.publication?.url),
  );
  const growthOpps = countCollection("growthOpportunities");
  const now = new Date();

  const summary = {
    campaigns: campaigns.length,
    campaignsApprovedOrActive: campaigns.filter(
      (c) => c.status === "approved" || c.status === "active",
    ).length,
    offersActive: offers.filter((o) => {
      const d = offerDerivedStatus(o, now);
      return d === "active" || d === "approved";
    }).length,
    offersExpired: offers.filter((o) => offerDerivedStatus(o, now) === "expired").length,
    emailsDraft: emails.filter((e) => e.status === "draft").length,
    emailsApproved: emails.filter((e) => e.status === "approved").length,
    opportunitiesOpen: opportunities.length,
    pieces,
    publications,
    diffusionOpportunities: growthOpps,
  };

  return {
    workspace: WORKSPACE_SLUG,
    workspaceName: workspaceName(),
    product: "Cleexs Marketing",
    tagline:
      "Detectamos oportunidades, creamos campañas y medimos resultados.",
    sendingEnabled: false,
    sendingNote: SENDING_NOTE,
    agents: MKT_AGENTS,
    cleexs,
    summary,
    campaigns,
    offers: offers.map(serializeOffer),
    emails,
    opportunities,
  };
}

export function getCatalog() {
  ensureSeed();
  const items = listCollection("catalog", { orderBy: "createdAt", order: "desc" });
  return { workspace: WORKSPACE_SLUG, goals: CAMPAIGN_GOALS, items };
}

function normalizePriceText(value) {
  if (value == null || value === "") return null;
  const text = String(value).trim();
  if (!text) return null;
  if (!/\d/.test(text)) {
    const err = new Error("El precio debe incluir un número (ej: $ 18.500)");
    err.statusCode = 400;
    throw err;
  }
  return text.slice(0, 200);
}

export function createCatalogItem(body) {
  const name = String(body?.name || "").trim().slice(0, 200);
  const description = String(body?.description || "").trim().slice(0, 4000);
  if (name.length < 2) {
    const err = new Error("El nombre es obligatorio (mín. 2 caracteres)");
    err.statusCode = 400;
    throw err;
  }
  if (description.length < 5) {
    const err = new Error("La descripción es obligatoria (mín. 5 caracteres)");
    err.statusCode = 400;
    throw err;
  }
  const kind = body.kind === "producto" ? "producto" : "servicio";
  const item = insertItem("catalog", {
    id: mktId("cat"),
    kind,
    name,
    description,
    priceText: normalizePriceText(body.priceText),
    audience: body.audience != null && String(body.audience).trim()
      ? String(body.audience).trim().slice(0, 1000)
      : null,
    active: true,
  });
  return { ok: true, item };
}

export function patchCatalogItem(id, body) {
  const existing = getItem("catalog", id);
  if (!existing) {
    const err = new Error("Ítem no encontrado");
    err.statusCode = 404;
    throw err;
  }
  const patch = {};
  if (body.kind !== undefined) patch.kind = body.kind === "producto" ? "producto" : "servicio";
  if (body.name !== undefined) patch.name = String(body.name).trim();
  if (body.description !== undefined) patch.description = String(body.description).trim();
  if (body.priceText !== undefined) patch.priceText = body.priceText;
  if (body.audience !== undefined) patch.audience = body.audience;
  if (body.active !== undefined) patch.active = Boolean(body.active);
  const item = updateItem("catalog", id, patch);
  return { ok: true, item };
}

export function deleteCatalogItem(id) {
  const existing = getItem("catalog", id);
  if (!existing) {
    const err = new Error("Ítem no encontrado");
    err.statusCode = 404;
    throw err;
  }
  removeItem("catalog", id);
  return { ok: true };
}

export async function proposeCampaign(body) {
  const catalogItemId = body?.catalogItemId;
  const goalKey = String(body?.goal || "").trim();
  if (!catalogItemId) {
    const err = new Error("Falta catalogItemId");
    err.statusCode = 400;
    throw err;
  }
  if (!goalKey) {
    const err = new Error("Falta el objetivo (goal)");
    err.statusCode = 400;
    throw err;
  }

  const product = getItem("catalog", catalogItemId);
  if (!product) {
    const err = new Error("Servicio/producto no encontrado");
    err.statusCode = 404;
    throw err;
  }

  const goal = CAMPAIGN_GOALS.find((g) => g.key === goalKey) ?? {
    key: goalKey,
    label: goalKey,
  };
  const terms = `${product.name} ${product.description}`.toLowerCase();
  const opportunities = listCollection("opportunities", {
    take: 30,
    orderBy: "opportunityScore",
    order: "desc",
    filter: (o) => ["idea", "queued", "in_progress"].includes(o.status),
  });
  const questions = listCollection("questions", {
    take: 30,
    orderBy: "priority",
    order: "desc",
  });
  const piecesCount = countCollection("pieces");
  const publicationsCount = countCollection(
    "pieces",
    (p) => p.status === "published" || Boolean(p.publication?.url),
  );

  const related = opportunities
    .map((o) => {
      const hay = `${o.keyword} ${o.cluster}`.toLowerCase();
      const hits = terms.split(/\s+/).filter((w) => w.length > 4 && hay.includes(w)).length;
      return { o, hits };
    })
    .sort(
      (a, b) =>
        b.hits - a.hits ||
        (b.o.opportunityScore ?? b.o.priority) - (a.o.opportunityScore ?? a.o.priority),
    )
    .slice(0, 5)
    .map(({ o }) => ({
      keyword: o.keyword,
      cluster: o.cluster,
      stage: o.stage,
      monthlySearches: o.monthlySearches,
      opportunityScore: o.opportunityScore ?? o.priority,
    }));

  const relatedQuestions = questions
    .filter((q) => related.some((r) => r.cluster === q.cluster))
    .slice(0, 5)
    .map((q) => ({ question: q.question, cluster: q.cluster }));

  const proposal = buildCampaignProposal({
    product: {
      name: product.name,
      kind: product.kind,
      description: product.description,
      priceText: product.priceText,
      audience: product.audience,
    },
    goalLabel: goal.label,
    goalKey: goal.key,
    askedAudience: body.audience ?? null,
    askedNotes: body.notes ?? null,
    obtained: {
      opportunities: related,
      questions: relatedQuestions,
      piecesCount,
      publicationsCount,
    },
  });

  const cleexs = await fetchCleexsSnapshot();
  let objective = proposal.objective;
  let brief = { ...(proposal.brief || {}) };
  if (cleexs.configured) {
    const weak = cleexs.snapshot.latest?.weakPrompts?.slice(0, 3) ?? [];
    objective += ` Datos reales de Cleexs: Cleexs Score ${
      cleexs.snapshot.cleexsScore != null
        ? Math.round(cleexs.snapshot.cleexsScore)
        : "sin corrida"
    } para ${cleexs.snapshot.brand.name} (${cleexs.snapshot.brand.domain ?? "sin dominio"}), ${
      cleexs.snapshot.brand.competitors.length
    } competidores medidos${
      weak.length
        ? `; consultas donde la marca no aparece: ${weak
            .map((w) => `"${w.prompt.slice(0, 80)}"`)
            .join(", ")}`
        : ""
    }.`;
    brief = {
      ...brief,
      cleexs: {
        brand: cleexs.snapshot.brand.name,
        domain: cleexs.snapshot.brand.domain,
        cleexsScore: cleexs.snapshot.cleexsScore,
        competitors: cleexs.snapshot.brand.competitors.map((c) => c.name),
        weakPrompts: weak,
        scoreByIntention: cleexs.snapshot.latest?.scoreByIntention ?? [],
      },
    };
  } else {
    brief = { ...brief, cleexs: { configured: false, reason: cleexs.reason } };
  }

  const generated = await generateCampaignCopy(
    {
      workspaceName: workspaceName(),
      product: {
        name: product.name,
        description: product.description,
        priceText: product.priceText,
      },
      audience: proposal.audience,
      goalLabel: goal.label,
      notes: body.notes ?? null,
      obtained: proposal.brief?.obtained,
      concept: proposal.title,
    },
    {
      title: proposal.title,
      objective,
      audience: proposal.audience,
    },
  );

  const campaign = insertItem("campaigns", {
    id: mktId("cmp"),
    title: generated.title,
    objective: generated.objective,
    audience: generated.audience,
    sourceType: "catalog",
    sourceLabel: product.name,
    sourceRefId: product.id,
    status: "proposed",
    startsAt: null,
    endsAt: null,
    brief: { ...brief, source: generated.source || "template" },
  });

  return {
    ok: true,
    campaign,
    proposal: { ...proposal, title: generated.title, objective: generated.objective, audience: generated.audience },
  };
}

export async function getVisibilidad() {
  ensureSeed();
  const cleexs = await fetchCleexsSnapshot();
  const opportunities = listCollection("opportunities", {
    take: 60,
    orderBy: "opportunityScore",
    order: "desc",
  });
  const questions = listCollection("questions", {
    take: 30,
    orderBy: "priority",
    order: "desc",
  });
  const all = listCollection("opportunities");
  const google = {
    impressions: all.reduce((a, o) => a + (o.gscImpressions ?? 0), 0),
    clicks: all.reduce((a, o) => a + (o.gscClicks ?? 0), 0),
    searches: all.reduce((a, o) => a + (o.monthlySearches ?? 0), 0),
  };
  const campaigns = listCollection("campaigns", { take: 40, orderBy: "createdAt", order: "desc" });
  const runs = listCollection("visibilityRuns", {
    take: 8,
    orderBy: "createdAt",
    order: "desc",
  });
  return {
    workspace: WORKSPACE_SLUG,
    workspaceName: workspaceName(),
    agent: MKT_AGENTS.find((a) => a.key === "visibilidad"),
    cleexs,
    google,
    opportunities,
    questions,
    campaigns,
    runs,
    goals: CAMPAIGN_GOALS,
  };
}

export async function analyzeVisibility(body) {
  ensureSeed();
  const concept = String(body?.concept || "").trim();
  if (concept.length < 8) {
    const err = new Error("Contá el concepto del análisis (mínimo 8 caracteres)");
    err.statusCode = 400;
    throw err;
  }
  const goal = String(body?.goal || "visibilidad");
  if (!CAMPAIGN_GOALS.some((g) => g.key === goal)) {
    const err = new Error("Objetivo de Rankear inválido");
    err.statusCode = 400;
    throw err;
  }
  const vis = await getVisibilidad();
  const brief = buildVisibilityBrief({
    concept,
    criteria: body?.criteria,
    audience: body?.audience,
    goal,
    cleexs: vis.cleexs,
    opportunities: vis.opportunities,
    questions: vis.questions,
  });
  const run = insertItem("visibilityRuns", {
    id: mktId("vis"),
    ...brief,
    status: "ready",
  });
  return {
    ok: true,
    run,
    note: "Rankear armó el diagnóstico con el concepto y el criterio pedidos.",
  };
}

function serializePiece(p) {
  return {
    id: p.id,
    title: p.title,
    type: p.type,
    status: p.status,
    slug: p.slug ?? null,
    keyword: p.keyword ?? null,
    updatedAt: p.updatedAt,
    publication: p.publication ?? null,
    cluster: p.cluster ?? null,
    concept: p.concept ?? null,
    criteria: p.criteria ?? null,
    criterionSummary: p.criterionSummary ?? null,
    rationale: p.rationale ?? null,
    body: p.body ?? null,
    excerpt: p.excerpt ?? null,
    kicker: p.kicker ?? null,
    headline: p.headline ?? null,
    subtitle: p.subtitle ?? null,
    cta: p.cta ?? null,
    source: p.source ?? null,
    catalogItemId: p.catalogItemId ?? null,
    hashtags: p.hashtags ?? null,
    channel: p.channel ?? null,
  };
}

export function getContenidos() {
  ensureSeed();
  const pieces = listCollection("pieces", { take: 60, orderBy: "updatedAt", order: "desc" }).map(
    serializePiece,
  );
  const publications = countCollection(
    "pieces",
    (p) => p.status === "published" || Boolean(p.publication?.url),
  );
  const byStatus = pieces.reduce(
    (acc, p) => ({ ...acc, [p.status]: (acc[p.status] ?? 0) + 1 }),
    {},
  );
  const catalog = listCollection("catalog", { orderBy: "createdAt", order: "desc" });
  const campaigns = listCollection("campaigns", {
    take: 40,
    orderBy: "createdAt",
    order: "desc",
  }).map((c) => ({
    id: c.id,
    title: c.title,
    status: c.status,
  }));
  const questions = listCollection("questions", {
    take: 12,
    orderBy: "priority",
    order: "desc",
  });
  const opportunities = listCollection("opportunities", {
    take: 8,
    orderBy: "opportunityScore",
    order: "desc",
  });
  return {
    workspace: WORKSPACE_SLUG,
    workspaceName: workspaceName(),
    agent: MKT_AGENTS.find((a) => a.key === "contenidos"),
    pieces,
    byStatus,
    publications,
    catalog,
    campaigns,
    questions,
    opportunities,
    types: CONTENT_TYPES,
    tones: CONTENT_TONES,
    goals: CAMPAIGN_GOALS,
    publishingNote:
      "La publicación en la web se habilita cuando el sitio esté conectado. Por ahora el agente deja piezas aprobables.",
  };
}

function relatedContentSignals(keyword, concept) {
  const hay = `${keyword || ""} ${concept || ""}`.toLowerCase();
  const questions = listCollection("questions", {
    take: 30,
    orderBy: "priority",
    order: "desc",
  });
  const opportunities = listCollection("opportunities", {
    take: 30,
    orderBy: "opportunityScore",
    order: "desc",
  });
  const question =
    questions.find((q) => hay && String(q.question || "").toLowerCase().includes(hay.slice(0, 24))) ||
    questions.find((q) =>
      hay
        .split(/\s+/)
        .filter((w) => w.length > 4)
        .some((w) => String(q.question || "").toLowerCase().includes(w)),
    ) ||
    null;
  const opportunity =
    opportunities.find((o) => keyword && String(o.keyword || "").toLowerCase() === keyword.toLowerCase()) ||
    opportunities.find((o) =>
      hay
        .split(/\s+/)
        .filter((w) => w.length > 4)
        .some((w) => `${o.keyword} ${o.cluster}`.toLowerCase().includes(w)),
    ) ||
    null;
  return { question, opportunity };
}

export async function createPiece(body) {
  ensureSeed();
  const concept = String(body?.concept || body?.question || "").trim();
  if (concept.length < 8) {
    const err = new Error("Contá el concepto de la pieza (mínimo 8 caracteres)");
    err.statusCode = 400;
    throw err;
  }
  const type = String(body?.type || "article");
  if (!CONTENT_TYPES.some((t) => t.key === type)) {
    const err = new Error("Tipo de contenido inválido");
    err.statusCode = 400;
    throw err;
  }
  const goal = String(body?.goal || "consultas");
  if (!CAMPAIGN_GOALS.some((g) => g.key === goal)) {
    const err = new Error("Objetivo de contenido inválido");
    err.statusCode = 400;
    throw err;
  }
  const tone = String(body?.tone || "claro");
  if (!CONTENT_TONES.some((t) => t.key === tone)) {
    const err = new Error("Tono de contenido inválido");
    err.statusCode = 400;
    throw err;
  }

  let product = null;
  if (body?.catalogItemId) {
    product = getItem("catalog", body.catalogItemId);
    if (!product) {
      const err = new Error("Servicio/producto no encontrado");
      err.statusCode = 404;
      throw err;
    }
  }

  const keyword = String(body?.keyword || "").trim();
  const signals = relatedContentSignals(keyword, concept);
  const draftInput = {
    workspaceName: workspaceName(),
    concept,
    criteria: body?.criteria,
    audience: body?.audience,
    type,
    goal,
    tone,
    keyword,
    product,
    question: body?.questionText || signals.question?.question || null,
    opportunity: signals.opportunity,
  };
  const draft = await generateContentDraft(draftInput, buildContentDraft(draftInput));

  const piece = insertItem("pieces", {
    id: mktId("pce"),
    catalogItemId: product?.id ?? null,
    questionId: body?.questionId || signals.question?.id || null,
    ...draft,
    channel: body?.channel ? String(body.channel).trim().slice(0, 80) : null,
    status: "draft",
  });
  return {
    ok: true,
    piece: serializePiece(piece),
    published: false,
    note: "Pieza generada con el concepto y el criterio pedidos. Queda en borrador para revisar.",
  };
}

const PIECE_STATUSES = new Set(["draft", "approved", "discarded", "published"]);

export function patchPiece(id, body) {
  const existing = getItem("pieces", id);
  if (!existing) {
    const err = new Error("Pieza no encontrada");
    err.statusCode = 404;
    throw err;
  }
  if (body.status !== undefined && !PIECE_STATUSES.has(body.status)) {
    const err = new Error("Estado de pieza inválido");
    err.statusCode = 400;
    throw err;
  }
  if (body.status === "published") {
    const err = new Error(
      "La publicación en la web todavía no está conectada. Aprobá la pieza y queda lista.",
    );
    err.statusCode = 400;
    throw err;
  }
  const patch = {};
  for (const key of [
    "status",
    "title",
    "body",
    "headline",
    "subtitle",
    "kicker",
    "cta",
    "excerpt",
    "concept",
    "hashtags",
    "channel",
  ]) {
    if (body[key] !== undefined) patch[key] = body[key];
  }
  const piece = updateItem("pieces", id, patch);
  return { ok: true, piece: serializePiece(piece) };
}

export function deletePiece(id) {
  const existing = getItem("pieces", id);
  if (!existing) {
    const err = new Error("Pieza no encontrada");
    err.statusCode = 404;
    throw err;
  }
  removeItem("pieces", id);
  return { ok: true };
}

export function getDifusion() {
  ensureSeed();
  const opportunities = listCollection("growthOpportunities", {
    take: 40,
    orderBy: "opportunityScore",
    order: "desc",
  });
  const runs = listCollection("growthRuns", {
    take: 10,
    orderBy: "createdAt",
    order: "desc",
  });
  const catalog = listCollection("catalog", { orderBy: "createdAt", order: "desc" });
  return {
    workspace: WORKSPACE_SLUG,
    workspaceName: workspaceName(),
    agent: MKT_AGENTS.find((a) => a.key === "difusion"),
    opportunities,
    runs,
    catalog,
    goals: CAMPAIGN_GOALS,
  };
}

function applyMentionPitch(opportunity, pitch) {
  const drafts = Array.isArray(opportunity.drafts) ? [...opportunity.drafts] : [];
  const draft = {
    id: mktId("dft"),
    ...pitch,
  };
  drafts.unshift(draft);
  return updateItem("growthOpportunities", opportunity.id, {
    drafts,
    pitch: pitch.body,
    lastPitch: draft,
    editorialStatus: opportunity.editorialStatus === "new" ? "review" : opportunity.editorialStatus,
  });
}

export async function createMentionPitch(id, body) {
  ensureSeed();
  const opportunity = getItem("growthOpportunities", id);
  if (!opportunity) {
    const err = new Error("Medio no encontrado");
    err.statusCode = 404;
    throw err;
  }
  const concept = String(body?.concept || "").trim();
  if (concept.length < 8) {
    const err = new Error("Contá el concepto de la mención (mínimo 8 caracteres)");
    err.statusCode = 400;
    throw err;
  }
  let product = null;
  if (body?.catalogItemId) {
    product = getItem("catalog", body.catalogItemId);
    if (!product) {
      const err = new Error("Servicio/producto no encontrado");
      err.statusCode = 404;
      throw err;
    }
  }
  const pitchInput = {
    workspaceName: workspaceName(),
    concept,
    criteria: body?.criteria,
    audience: body?.audience,
    opportunity,
    product,
  };
  const pitch = await generateMentionPitch(pitchInput, buildMentionPitch(pitchInput));
  const saved = applyMentionPitch(opportunity, pitch);
  return { ok: true, opportunity: saved, pitch };
}

export async function analyzeDifusion(body) {
  ensureSeed();
  const concept = String(body?.concept || "").trim();
  if (concept.length < 8) {
    const err = new Error("Contá el concepto de la corrida (mínimo 8 caracteres)");
    err.statusCode = 400;
    throw err;
  }
  let product = null;
  if (body?.catalogItemId) {
    product = getItem("catalog", body.catalogItemId);
    if (!product) {
      const err = new Error("Servicio/producto no encontrado");
      err.statusCode = 404;
      throw err;
    }
  }
  const opportunities = listCollection("growthOpportunities", {
    take: 40,
    orderBy: "opportunityScore",
    order: "desc",
  });
  const generatedPitches = await Promise.all(
    opportunities.map(async (opportunity) => {
      const pitchInput = {
        workspaceName: workspaceName(),
        concept,
        criteria: body?.criteria,
        audience: body?.audience,
        opportunity,
        product,
      };
      const pitch = await generateMentionPitch(pitchInput, buildMentionPitch(pitchInput));
      return { opportunity, pitch };
    }),
  );
  const pitches = generatedPitches.map(({ opportunity, pitch }) => {
    applyMentionPitch(opportunity, pitch);
    return {
      opportunityId: opportunity.id,
      outlet: opportunity.conversation?.title || opportunity.conversation?.domain,
      subject: pitch.subject,
    };
  });
  const run = insertItem("growthRuns", {
    id: mktId("grn"),
    status: "completed",
    opportunityCount: pitches.length,
    concept,
    criteria: {
      audience: body?.audience || null,
      notes: body?.criteria || null,
      catalogItemId: product?.id ?? null,
    },
    criterionSummary: [
      body?.audience ? `Público: ${body.audience}` : null,
      product ? `Servicio: ${product.name}` : null,
      body?.criteria ? `Criterio: ${body.criteria}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    pitches,
    source: "agent",
  });
  return {
    ok: true,
    run,
    note: "Menciones armó las propuestas con el concepto y el criterio pedidos.",
  };
}

const MENTION_DRAFT_STATUSES = new Set(["draft", "approved", "discarded"]);

export function patchMentionDraft(opportunityId, draftId, body) {
  const opportunity = getItem("growthOpportunities", opportunityId);
  if (!opportunity) {
    const err = new Error("Medio no encontrado");
    err.statusCode = 404;
    throw err;
  }
  const drafts = Array.isArray(opportunity.drafts) ? [...opportunity.drafts] : [];
  const i = drafts.findIndex((d) => d.id === draftId);
  if (i < 0) {
    const err = new Error("Propuesta no encontrada");
    err.statusCode = 404;
    throw err;
  }
  if (body.status !== undefined && !MENTION_DRAFT_STATUSES.has(body.status)) {
    const err = new Error("Estado de propuesta inválido");
    err.statusCode = 400;
    throw err;
  }
  drafts[i] = { ...drafts[i], status: body.status ?? drafts[i].status };
  const editorialStatus =
    body.status === "approved"
      ? "ready"
      : body.status === "discarded"
        ? "review"
        : opportunity.editorialStatus;
  const lastPitch =
    opportunity.lastPitch && opportunity.lastPitch.id === draftId
      ? { ...opportunity.lastPitch, status: drafts[i].status }
      : drafts[0] || opportunity.lastPitch || null;
  const saved = updateItem("growthOpportunities", opportunityId, {
    drafts,
    lastPitch,
    editorialStatus,
  });
  return { ok: true, opportunity: saved, draft: drafts[i] };
}

function countBy(rows, key) {
  return rows.reduce((acc, row) => {
    const value = row?.[key] || "sin_dato";
    acc[value] = (acc[value] ?? 0) + 1;
    return acc;
  }, {});
}

function cleexsIsLive() {
  return Boolean(
    (process.env.CLEEXS_API_URL || "").trim() &&
      (process.env.CLEEXS_MARKETING_SERVICE_KEY || "").trim(),
  );
}

async function loadOperationsSnapshot() {
  const [viajes, remitos, reclamos, incidencias, eta] = await Promise.all([
    listViajes({ limit: 500 }),
    listRemitos({ limit: 500 }),
    resumenReclamos(),
    resumenIncidencias(),
    resumenEta(),
  ]);
  const evidence = resumenEvidence();
  const remitoSeed = remitos.filter((r) => r._seed_demo).length;
  return {
    source: "empliados",
    viajes: {
      total: viajes.length,
      byStatus: countBy(viajes, "estado"),
      enCurso: viajes.filter((v) => v.estado === "en_curso").length,
      solicitados: viajes.filter((v) => v.estado === "solicitado").length,
      asignados: viajes.filter((v) => v.estado === "asignado").length,
      cancelados: viajes.filter((v) => v.estado === "cancelado").length,
      clientes: [...new Set(viajes.map((v) => v.cliente).filter(Boolean))].slice(0, 8),
    },
    remitos: {
      total: remitos.length,
      byStatus: countBy(remitos, "estado"),
      confirmados: remitos.filter((r) => r.estado === "confirmado").length,
      pendientes: remitos.filter((r) => r.estado !== "confirmado").length,
      seed: remitoSeed,
      live: remitos.length - remitoSeed,
    },
    reclamos,
    incidencias,
    eta,
    evidence,
  };
}

export async function getResultados() {
  ensureSeed();
  const campaigns = listCollection("campaigns");
  const offers = listCollection("offers");
  const emails = listCollection("emails");
  const pieces = listCollection("pieces");
  const publications = countCollection(
    "pieces",
    (p) => p.status === "published" || Boolean(p.publication?.url),
  );
  const openOpps = countCollection(
    "opportunities",
    (o) => o.status === "idea" || o.status === "queued",
  );
  const growthOpps = countCollection("growthOpportunities");
  const cleexsLive = cleexsIsLive();
  const cleexs = cleexsLive ? await fetchCleexsSnapshot() : {
    configured: false,
    reason: "Cleexs no está conectado en vivo. El score de muestra no se usa como resultado.",
  };
  const operations = await loadOperationsSnapshot();
  const now = new Date();
  const expired = offers.filter((o) => offerDerivedStatus(o, now) === "expired").length;
  const runs = listCollection("resultadosRuns", {
    take: 8,
    orderBy: "createdAt",
    order: "desc",
  });

  const recommendations = [];
  if ((operations.incidencias.abiertas || 0) > 0) {
    recommendations.push({
      level: "alta",
      text: `Hay ${operations.incidencias.abiertas} incidencias abiertas en la operación.`,
      route: "/agentes/incidencias",
    });
  }
  if ((operations.reclamos.abiertos || 0) > 0) {
    recommendations.push({
      level: "alta",
      text: `Hay ${operations.reclamos.abiertos} reclamos abiertos.`,
      route: "/agentes/reclamos",
    });
  }
  if ((operations.eta.demorasAbiertas || 0) > 0) {
    recommendations.push({
      level: "media",
      text: `Hay ${operations.eta.demorasAbiertas} demoras abiertas en la cola de ETA.`,
      route: "/agentes/eta",
    });
  }
  if (expired > 0) {
    recommendations.push({
      level: "media",
      text: `${expired} oferta(s) vencida(s): renovalas o archivalas para no comunicar precios viejos.`,
      route: "/marketing/ofertas",
    });
  }
  if (pieces.filter((p) => p.status === "published").length === 0 && pieces.length > 0) {
    recommendations.push({
      level: "alta",
      text: "Hay contenido creado pero nada publicado: revisá aprobaciones y publicá la primera pieza.",
      route: "/marketing/contenidos",
    });
  }
  if (emails.filter((e) => e.status === "approved").length > 0) {
    recommendations.push({
      level: "baja",
      text: "Hay emails aprobados esperando: se enviarán cuando el cliente conecte su dominio.",
      route: "/marketing/email",
    });
  }
  if (!cleexsLive) {
    recommendations.push({
      level: "media",
      text: "Cleexs no está conectado en vivo. Analítica mide la operación de Empliados y el trabajo del módulo, sin el score de muestra.",
      route: "/marketing/visibilidad",
    });
  }
  if (recommendations.length === 0) {
    recommendations.push({
      level: "baja",
      text: "Sin alertas operativas. Pedile a Analítica un concepto y un criterio para el próximo movimiento.",
      route: "/marketing/resultados",
    });
  }

  const counts = {
    campaigns: campaigns.length,
    campaignsByStatus: campaigns.reduce(
      (a, c) => ({ ...a, [c.status]: (a[c.status] ?? 0) + 1 }),
      {},
    ),
    offers: offers.length,
    offersExpired: expired,
    emailsByStatus: emails.reduce(
      (a, e) => ({ ...a, [e.status]: (a[e.status] ?? 0) + 1 }),
      {},
    ),
    pieces: pieces.length,
    piecesByStatus: pieces.reduce(
      (a, p) => ({ ...a, [p.status]: (a[p.status] ?? 0) + 1 }),
      {},
    ),
    publications,
    diffusionOpportunities: growthOpps,
    openOpportunities: openOpps,
  };

  return {
    workspace: WORKSPACE_SLUG,
    workspaceName: workspaceName(),
    agent: MKT_AGENTS.find((a) => a.key === "resultados"),
    cleexs,
    cleexsLive,
    operations,
    counts,
    recommendations,
    runs,
    goals: CAMPAIGN_GOALS,
  };
}

export async function analyzeResultados(body) {
  ensureSeed();
  const concept = String(body?.concept || "").trim();
  if (concept.length < 8) {
    const err = new Error("Contá el concepto del análisis (mínimo 8 caracteres)");
    err.statusCode = 400;
    throw err;
  }
  const goal = String(body?.goal || "visibilidad");
  if (!CAMPAIGN_GOALS.some((g) => g.key === goal)) {
    const err = new Error("Objetivo de Analítica inválido");
    err.statusCode = 400;
    throw err;
  }
  const data = await getResultados();
  const brief = buildResultsBrief({
    concept,
    criteria: body?.criteria,
    audience: body?.audience,
    goal,
    operations: data.operations,
    marketing: data.counts,
    cleexsLive: data.cleexsLive,
  });
  const run = insertItem("resultadosRuns", {
    id: mktId("res"),
    ...brief,
    status: "ready",
  });
  return {
    ok: true,
    run,
    note: "Analítica armó el diagnóstico con el concepto, el criterio y los datos de la operación.",
  };
}

export async function createCampaign(body) {
  let title = body?.title;
  let objective = body?.objective;
  let audience = body?.audience;
  let sourceType = "manual";
  let sourceLabel = null;
  let sourceRefId = null;

  if (body?.opportunityId) {
    const opp = getItem("opportunities", body.opportunityId);
    if (!opp) {
      const err = new Error("Oportunidad no encontrada");
      err.statusCode = 404;
      throw err;
    }
    const existing = listCollection("campaigns").find(
      (c) => c.sourceType === "opportunity" && c.sourceRefId === opp.id,
    );
    if (existing) return { ok: true, campaign: existing, existed: true };
    const built = campaignFromOpportunity(opp);
    const generated = await generateCampaignCopy(
      {
        workspaceName: workspaceName(),
        concept: built.title,
        audience: built.audience,
        opportunity: { keyword: opp.keyword, cluster: opp.cluster },
        notes: built.objective,
      },
      built,
    );
    title = title ?? generated.title;
    objective = objective ?? generated.objective;
    audience = audience ?? generated.audience;
    sourceType = "opportunity";
    sourceLabel = opp.keyword;
    sourceRefId = opp.id;
  }

  if (!title || !objective) {
    const err = new Error("title y objective son requeridos (u opportunityId)");
    err.statusCode = 400;
    throw err;
  }

  const campaign = insertItem("campaigns", {
    id: mktId("cmp"),
    title,
    objective,
    audience: audience ?? null,
    sourceType,
    sourceLabel,
    sourceRefId,
    status: "proposed",
    startsAt: body.startsAt ?? null,
    endsAt: body.endsAt ?? null,
    brief: null,
  });
  return { ok: true, campaign };
}

const CAMPAIGN_STATUSES = new Set([
  "proposed",
  "approved",
  "active",
  "finished",
  "archived",
]);

export function patchCampaign(id, body) {
  const existing = getItem("campaigns", id);
  if (!existing) {
    const err = new Error("Campaña no encontrada");
    err.statusCode = 404;
    throw err;
  }
  if (body.status !== undefined && !CAMPAIGN_STATUSES.has(body.status)) {
    const err = new Error("Estado de campaña inválido");
    err.statusCode = 400;
    throw err;
  }
  const patch = {};
  if (body.title !== undefined) patch.title = body.title;
  if (body.objective !== undefined) patch.objective = body.objective;
  if (body.audience !== undefined) patch.audience = body.audience;
  if (body.status !== undefined) patch.status = body.status;
  if (body.startsAt !== undefined) patch.startsAt = body.startsAt;
  if (body.endsAt !== undefined) patch.endsAt = body.endsAt;
  const campaign = updateItem("campaigns", id, patch);
  return { ok: true, campaign };
}

export function deleteCampaign(id) {
  const existing = getItem("campaigns", id);
  if (!existing) {
    const err = new Error("Campaña no encontrada");
    err.statusCode = 404;
    throw err;
  }
  removeItem("campaigns", id);
  return { ok: true };
}

function defaultOfferWindow(startsAt, endsAt) {
  const start = startsAt ? new Date(startsAt) : new Date();
  const end = endsAt ? new Date(endsAt) : new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}

function normalizeOfferChannels(channels) {
  const raw = Array.isArray(channels)
    ? channels
    : String(channels || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
  const allowed = new Set(OFFER_CHANNELS.map((c) => c.key));
  const clean = raw.map((ch) => String(ch).toLowerCase()).filter((ch) => allowed.has(ch));
  return clean.length ? [...new Set(clean)] : ["email", "web"];
}

export async function createOffer(body) {
  ensureSeed();
  const concept = String(body?.concept || "").trim();
  let title = String(body?.title || "").trim().slice(0, 200);
  let description = String(body?.description || "").trim().slice(0, 4000);
  let product = null;
  let campaign = null;

  if (body?.catalogItemId) {
    product = getItem("catalog", body.catalogItemId);
    if (!product) {
      const err = new Error("Servicio/producto no encontrado");
      err.statusCode = 404;
      throw err;
    }
  }
  if (body?.campaignId) {
    campaign = getItem("campaigns", body.campaignId);
    if (!campaign) {
      const err = new Error("Campaña no encontrada");
      err.statusCode = 404;
      throw err;
    }
  }

  let draft = null;
  if (concept) {
    if (concept.length < 8) {
      const err = new Error("Contá el concepto de la promoción (mínimo 8 caracteres)");
      err.statusCode = 400;
      throw err;
    }
    const offerInput = {
      workspaceName: workspaceName(),
      concept,
      criteria: body?.criteria,
      audience: body?.audience,
      channels: normalizeOfferChannels(body?.channels),
      priceText: body?.priceText,
      discountText: body?.discountText,
      product,
      campaign,
    };
    draft = await generateOfferDraft(offerInput, buildOfferDraft(offerInput));
    title = draft.title;
    description = draft.description;
  }

  if (title.length < 3) {
    const err = new Error("El título es obligatorio (mín. 3 caracteres)");
    err.statusCode = 400;
    throw err;
  }
  if (description.length < 5) {
    const err = new Error("La descripción es obligatoria (mín. 5 caracteres)");
    err.statusCode = 400;
    throw err;
  }

  const window = defaultOfferWindow(body?.startsAt, body?.endsAt);
  if (new Date(window.endsAt) <= new Date(window.startsAt)) {
    const err = new Error('La vigencia "hasta" debe ser posterior a "desde"');
    err.statusCode = 400;
    throw err;
  }

  const offer = insertItem("offers", {
    id: mktId("ofr"),
    campaignId: campaign?.id ?? body.campaignId ?? null,
    catalogItemId: product?.id ?? null,
    title,
    description,
    priceText: normalizePriceText(draft?.priceText ?? body.priceText),
    discountText:
      (draft?.discountText || body.discountText) != null &&
      String(draft?.discountText || body.discountText).trim()
        ? String(draft?.discountText || body.discountText).trim().slice(0, 200)
        : null,
    terms:
      (draft?.terms || body.terms) != null && String(draft?.terms || body.terms).trim()
        ? String(draft?.terms || body.terms).trim().slice(0, 2000)
        : null,
    channels: draft?.channels ?? normalizeOfferChannels(body.channels),
    status: "draft",
    startsAt: window.startsAt,
    endsAt: window.endsAt,
    concept: draft?.concept ?? null,
    criteria: draft?.criteria ?? null,
    criterionSummary: draft?.criterionSummary ?? null,
    rationale: draft?.rationale ?? null,
    source: draft?.source ?? "manual",
  });
  return { ok: true, offer: serializeOffer(offer) };
}

const OFFER_STATUSES = new Set(["draft", "approved", "active", "archived"]);

export function patchOffer(id, body) {
  const existing = getItem("offers", id);
  if (!existing) {
    const err = new Error("Oferta no encontrada");
    err.statusCode = 404;
    throw err;
  }
  if (body.status !== undefined && !OFFER_STATUSES.has(body.status)) {
    const err = new Error("Estado de oferta inválido");
    err.statusCode = 400;
    throw err;
  }
  const patch = {};
  for (const key of [
    "title",
    "description",
    "priceText",
    "discountText",
    "terms",
    "channels",
    "status",
    "campaignId",
    "startsAt",
    "endsAt",
  ]) {
    if (body[key] !== undefined) patch[key] = body[key];
  }
  const offer = updateItem("offers", id, patch);
  return { ok: true, offer: serializeOffer(offer) };
}

export function deleteOffer(id) {
  const existing = getItem("offers", id);
  if (!existing) {
    const err = new Error("Oferta no encontrada");
    err.statusCode = 404;
    throw err;
  }
  removeItem("offers", id);
  return { ok: true };
}

export async function createEmail(body) {
  ensureSeed();
  const kind = body?.kind === "campaign" || body?.campaignId ? "campaign" : "reply";
  if (kind === "campaign") {
    if (!body?.campaignId) {
      const err = new Error("Falta campaignId");
      err.statusCode = 400;
      throw err;
    }
    return generateEmail(body.campaignId);
  }

  const requestText = String(body?.requestText || body?.question || "").trim();
  if (requestText.length < 5) {
    const err = new Error("Contá qué pidió el cliente (mínimo 5 caracteres)");
    err.statusCode = 400;
    throw err;
  }

  const replyInput = {
    kind: "reply",
    workspaceName: workspaceName(),
    contactName: body?.contactName,
    requestText,
    channel: body?.channel || "email",
  };
  const draft = await generateEmailDraft(replyInput, buildReplyDraft(replyInput));
  const email = insertItem("emails", {
    id: mktId("eml"),
    campaignId: null,
    offerId: null,
    questionId: body?.questionId || null,
    ...draft,
    status: "draft",
  });
  return {
    ok: true,
    email,
    sent: false,
    note: "Borrador de respuesta creado. El envío requiere el dominio del cliente conectado.",
  };
}

export async function generateEmail(campaignId) {
  const campaign = getItem("campaigns", campaignId);
  if (!campaign) {
    const err = new Error("Campaña no encontrada");
    err.statusCode = 404;
    throw err;
  }
  const offer =
    listCollection("offers", {
      orderBy: "createdAt",
      order: "desc",
      filter: (o) =>
        o.campaignId === campaign.id &&
        (o.status === "approved" || o.status === "active"),
    })[0] ?? null;

  const emailInput = {
    kind: "campaign",
    workspaceName: workspaceName(),
    campaignTitle: campaign.title,
    objective: campaign.objective,
    audience: campaign.audience,
    offer,
    campaign,
  };
  const draft = await generateEmailDraft(emailInput, buildEmailDraft(emailInput));
  const email = insertItem("emails", {
    id: mktId("eml"),
    campaignId: campaign.id,
    offerId: offer?.id ?? null,
    ...draft,
    status: "draft",
  });
  return {
    ok: true,
    email,
    sent: false,
    note: "Borrador creado. El envío requiere el dominio del cliente conectado.",
  };
}

const EMAIL_STATUSES = new Set(["draft", "approved", "discarded"]);

export function patchEmail(id, body) {
  const existing = getItem("emails", id);
  if (!existing) {
    const err = new Error("Email no encontrado");
    err.statusCode = 404;
    throw err;
  }
  if (body.status !== undefined && !EMAIL_STATUSES.has(body.status)) {
    const err = new Error("Estado de email inválido");
    err.statusCode = 400;
    throw err;
  }
  const patch = {};
  for (const key of [
    "segment",
    "subject",
    "preheader",
    "body",
    "ctaText",
    "ctaUrl",
    "status",
  ]) {
    if (body[key] !== undefined) patch[key] = body[key];
  }
  const email = updateItem("emails", id, patch);
  return { ok: true, email, sent: false };
}

export function deleteEmail(id) {
  const existing = getItem("emails", id);
  if (!existing) {
    const err = new Error("Email no encontrado");
    err.statusCode = 404;
    throw err;
  }
  removeItem("emails", id);
  return { ok: true };
}
