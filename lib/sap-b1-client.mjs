/**
 * Service Layer SAP B1 — solo CompanyDB TEST_*.
 * Nunca postea producción.
 */
import https from "node:https";
import { URL } from "node:url";
import { isTestCompanyDb } from "./sap-b1-rendicion.mjs";

function baseUrl() {
  return (process.env.SAP_B1_BASE_URL || "https://slhanad1.transporteandreu.com.ar").replace(
    /\/$/,
    "",
  );
}

export function sapPostHabilitado() {
  const v = String(process.env.SAP_B1_POST_ENABLED || "test").toLowerCase();
  return v !== "off" && v !== "false" && v !== "0";
}

export function sapCredencialesOk() {
  return Boolean(process.env.SAP_B1_USER?.trim() && process.env.SAP_B1_PASSWORD);
}

function parseCookies(setCookie) {
  const parts = [];
  for (const c of [].concat(setCookie || [])) {
    const pair = String(c).split(";")[0].trim();
    if (pair) parts.push(pair);
  }
  return parts.join("; ");
}

function requestJson({ method, url, body, cookie, timeoutMs = 25000 }) {
  const u = new URL(url);
  const payload = body == null ? null : JSON.stringify(body);
  const headers = { Accept: "application/json" };
  if (payload) {
    headers["Content-Type"] = "application/json";
    headers["Content-Length"] = Buffer.byteLength(payload);
  }
  if (cookie) headers.Cookie = cookie;
  const insecure = process.env.SAP_B1_TLS_INSECURE !== "false";
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || (u.protocol === "https:" ? 443 : 80),
        path: `${u.pathname}${u.search}`,
        method,
        headers,
        rejectUnauthorized: !insecure,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch {
            json = null;
          }
          resolve({
            status: res.statusCode,
            json,
            text,
            cookie: parseCookies(res.headers["set-cookie"]),
          });
        });
      },
    );
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("SAP timeout"));
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

export async function sapLogin(companyDb) {
  if (!isTestCompanyDb(companyDb)) {
    throw Object.assign(new Error("Solo se postea a CompanyDB TEST_*."), { statusCode: 400 });
  }
  if (!sapPostHabilitado()) {
    throw Object.assign(new Error("SAP_B1_POST_ENABLED=off"), { statusCode: 400 });
  }
  const user = process.env.SAP_B1_USER?.trim();
  const password = process.env.SAP_B1_PASSWORD;
  if (!user || !password) {
    throw Object.assign(new Error("Faltan SAP_B1_USER / SAP_B1_PASSWORD en el servidor."), {
      statusCode: 400,
    });
  }
  const base = baseUrl();
  const res = await requestJson({
    method: "POST",
    url: `${base}/b1s/v1/Login`,
    body: { CompanyDB: companyDb, UserName: user, Password: password },
  });
  if (res.status !== 200 || !res.json?.SessionId) {
    const msg =
      res.json?.error?.message?.value || res.text?.slice(0, 200) || `Login SAP ${res.status}`;
    throw Object.assign(new Error(msg), { statusCode: 502 });
  }
  const cookie = res.cookie || `B1SESSION=${res.json.SessionId}`;
  return { cookie, sessionId: res.json.SessionId, base, companyDb };
}

export async function postPurchaseInvoice({ companyDb, invoice }) {
  if (!isTestCompanyDb(companyDb)) {
    throw Object.assign(new Error("Solo se postea a CompanyDB TEST_*."), { statusCode: 400 });
  }
  const { cookie, base } = await sapLogin(companyDb);
  const tryPost = (payload) =>
    requestJson({
      method: "POST",
      url: `${base}/b1s/v1/PurchaseInvoices`,
      body: payload,
      cookie,
    });

  let doc = { ...invoice };
  let res = await tryPost(doc);
  let errMsg = String(res.json?.error?.message?.value || res.text || "");
  const fallback = String(process.env.SAP_B1_DOC_DATE_FALLBACK || "").trim();
  if (res.status >= 400 && fallback && /period|periodo|date/i.test(errMsg)) {
    doc = { ...doc, DocDate: fallback, DocDueDate: fallback, TaxDate: fallback };
    res = await tryPost(doc);
    errMsg = String(res.json?.error?.message?.value || res.text || "");
  }
  if (res.status >= 400 && /POI code is missing/i.test(errMsg)) {
    doc = { ...doc, PointOfIssueCode: doc.PointOfIssueCode || "1" };
    res = await tryPost(doc);
  }
  if (res.status !== 201 && res.status !== 200) {
    const msg =
      res.json?.error?.message?.value || res.text?.slice(0, 300) || `SAP ${res.status}`;
    throw Object.assign(new Error(msg), { statusCode: 502, sapStatus: res.status });
  }
  return {
    DocEntry: res.json?.DocEntry,
    DocNum: res.json?.DocNum,
    DocTotal: res.json?.DocTotal,
  };
}
