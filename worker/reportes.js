// Worker de Cloudflare "hsn-reportes": recibe los reportes de respuestas imprecisas del asistente
// y los guarda de forma PRIVADA en un KV (no en el repo, que es público).
//
// Configuración en Cloudflare (ver worker/LEEME.md):
//   - Binding KV:   REPORTES        (un namespace de KV)
//   - Secreto:      REPORTES_CLAVE  (código para leer los reportes; NUNCA va en el repo ni en el chat)
//   - Secreto (opcional): NTFY_TOPIC  (nombre secreto del canal de ntfy.sh para avisar al celular cuando
//                         llega un reporte; el aviso NO incluye la pregunta ni la respuesta, solo el número)
//
// Rutas:
//   POST /reporte            guarda un reporte (lo llama el botón "Reportar" de la página)
//   GET  /?clave=XXXX        lista los reportes (HTML)
//   GET  /?clave=XXXX&formato=json   lo mismo en JSON (para bajarlo)

const ORIGENES = ["https://prosecretaria-parlamentaria-hsn.github.io"];
const MAX_REPORTES = 500;          // se guardan los últimos 500
const MAX_POR_IP_DIA = 10;         // límite por persona por día
const MAX_POR_DIA = 200;           // límite general por día (corta inundaciones)
const LIM = { pregunta: 1000, respuesta: 8000, comentario: 1500, pagina: 300 };
const VERSION = "2026-12-16 c (aviso con límite de 5 s)";   // se muestra al pie de la lista

function cors(origen) {
  return {
    "Access-Control-Allow-Origin": origen,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function json(obj, status, extra) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, extra || {}),
  });
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function recortar(v, n) {
  return String(v == null ? "" : v).replace(/\u0000/g, "").trim().slice(0, n);
}

async function hashIp(ip) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hsn-reportes|" + ip));
  return Array.from(new Uint8Array(buf)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function iguales(a, b) {
  // comparación de texto sin cortar al primer carácter distinto
  a = String(a || ""); b = String(b || "");
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

// Aviso al celular (app ntfy). Solo viaja "Nuevo reporte #N": nunca el contenido.
// Reintenta hasta 3 veces y deja anotado en el reporte si el aviso salió o falló (campo "aviso").
// Si el aviso falla, el reporte igual queda guardado.
async function avisar(env, id) {
  let estado = "";
  for (let i = 0; i < 3; i++) {
    const ac = new AbortController();
    const corte = setTimeout(() => ac.abort(), 5000);   // si ntfy no responde en 5 s, se corta ese intento
    try {
      const r = await fetch("https://ntfy.sh/" + encodeURIComponent(env.NTFY_TOPIC), {
        method: "POST",
        headers: { "Title": "Asistente HSN", "Tags": "triangular_flag_on_post" },
        body: "Nuevo reporte #" + id + " del asistente. Abrí tu lista de reportes para verlo.",
        signal: ac.signal,
      });
      if (r.ok) { estado = "enviado"; break; }
      estado = "falló (HTTP " + r.status + ")";
    } catch (e) {
      estado = (e && e.name === "AbortError") ? "falló (ntfy no respondió en 5 segundos)" : "falló (" + ((e && e.message) || e) + ")";
    } finally {
      clearTimeout(corte);
    }
    if (i < 2) await new Promise((res) => setTimeout(res, 1500));
  }
  try {
    const lista = await leerLista(env);
    const x = lista.find((r) => r.id === id);
    if (x) { x.aviso = estado; await env.REPORTES.put("lista", JSON.stringify(lista)); }
  } catch (e) { /* sin anotar */ }
}

async function leerLista(env) {
  try {
    const t = await env.REPORTES.get("lista");
    const l = t ? JSON.parse(t) : [];
    return Array.isArray(l) ? l : [];
  } catch (e) {
    return [];
  }
}

function paginaHtml(lista) {
  const filas = lista.map((r) => `
    <article>
      <div class="meta">#${esc(r.id)} · ${esc(r.fecha)} · ${esc(r.pagina)}${r.aviso ? " · aviso al celular: " + esc(r.aviso) : ""}</div>
      <h3>Pregunta</h3><p>${esc(r.pregunta)}</p>
      <h3>Respuesta del asistente</h3><p class="resp">${esc(r.respuesta)}</p>
      <h3>Comentario de quien reportó</h3><p class="com">${esc(r.comentario) || "<i>(sin comentario)</i>"}</p>
    </article>`).join("");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Reportes del asistente</title>
<style>body{font-family:system-ui,Arial,sans-serif;max-width:860px;margin:0 auto;padding:16px;background:#F4F7FB;color:#14233A}
h1{font-size:22px;color:#0A3F7E}article{background:#fff;border:1px solid #DCE4EF;border-radius:12px;padding:14px 16px;margin:14px 0}
h3{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#5B6B80;margin:12px 0 2px}p{margin:0;white-space:pre-wrap;line-height:1.5}
.meta{font-size:12px;color:#5B6B80}.resp{background:#EEF2F8;padding:8px 10px;border-radius:8px}.com{background:#FFF7E0;padding:8px 10px;border-radius:8px}</style></head>
<body><h1>Reportes del asistente (${lista.length})</h1>${filas || "<p>Todavía no hay reportes.</p>"}<p class="meta">Versión del Worker: ${esc(VERSION)}</p></body></html>`;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const origen = req.headers.get("Origin") || "";
    const permitido = ORIGENES.includes(origen);

    // ---- Lectura (con código) ----
    if (req.method === "GET") {
      if (!env.REPORTES_CLAVE || !iguales(url.searchParams.get("clave"), env.REPORTES_CLAVE)) {
        return new Response("No autorizado", { status: 401, headers: { "Cache-Control": "no-store" } });
      }
      const lista = await leerLista(env);
      if (url.searchParams.get("formato") === "json") return json(lista, 200, { "Cache-Control": "no-store" });
      return new Response(paginaHtml(lista), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
      });
    }

    // ---- Escritura (desde la página) ----
    if (req.method === "OPTIONS") {
      return permitido ? new Response(null, { status: 204, headers: cors(origen) }) : new Response(null, { status: 403 });
    }
    if (req.method !== "POST" || url.pathname !== "/reporte") return json({ error: "No encontrado" }, 404);
    if (!permitido) return json({ error: "Origen no permitido" }, 403);
    const h = cors(origen);

    let datos;
    try { datos = await req.json(); } catch (e) { return json({ error: "Pedido inválido" }, 400, h); }

    const rep = {
      pregunta: recortar(datos.pregunta, LIM.pregunta),
      respuesta: recortar(datos.respuesta, LIM.respuesta),
      comentario: recortar(datos.comentario, LIM.comentario),
      pagina: recortar(datos.pagina, LIM.pagina),
    };
    if (!rep.pregunta || !rep.respuesta) return json({ error: "Falta la pregunta o la respuesta" }, 400, h);

    const hoy = new Date().toISOString().slice(0, 10);
    const ip = await hashIp(req.headers.get("CF-Connecting-IP") || "sin-ip");
    const kIp = `rl:${hoy}:${ip}`;
    const usados = parseInt((await env.REPORTES.get(kIp)) || "0", 10);
    if (usados >= MAX_POR_IP_DIA) return json({ error: "Ya enviaste varios reportes hoy. Probá mañana." }, 429, h);

    const lista = await leerLista(env);
    if (lista.filter((r) => String(r.fecha).startsWith(hoy)).length >= MAX_POR_DIA) {
      return json({ error: "Se alcanzó el límite de reportes de hoy." }, 429, h);
    }

    const ahora = new Date();
    rep.id = (lista.length ? Math.max.apply(null, lista.map((r) => r.id || 0)) : 0) + 1;
    rep.fecha = ahora.toISOString().replace("T", " ").slice(0, 16) + " UTC";
    lista.unshift(rep);
    await env.REPORTES.put("lista", JSON.stringify(lista.slice(0, MAX_REPORTES)));
    await env.REPORTES.put(kIp, String(usados + 1), { expirationTtl: 172800 });
    if (env.NTFY_TOPIC && ctx && ctx.waitUntil) ctx.waitUntil(avisar(env, rep.id));
    return json({ ok: true, id: rep.id }, 200, h);
  },
};
