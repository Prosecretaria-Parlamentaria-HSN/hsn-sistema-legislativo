#!/usr/bin/env python3
"""Scraper de votaciones del Senado -> data/votaciones.json

Para cada sanción de data/sanciones.json (menos las mociones de preferencia) busca la
votación "en general" de esa misma sesión en https://www.senado.gob.ar/votaciones/actas,
y guarda los totales y el voto de cada senador.

- Es incremental: una votación ya descargada no se vuelve a pedir (no cambia nunca).
- Si algo falla (red, página cambiada) conserva lo que ya había y termina sin error,
  para no frenar la actualización de la web.
- Solo usa la biblioteca estándar.

Uso:
  python scripts/scraper_votaciones.py                 # en línea
  python scripts/scraper_votaciones.py --offline DIR   # prueba con páginas guardadas
        (DIR/listado.html y DIR/detalle_<id>.html)
"""
import html as _html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = "https://www.senado.gob.ar"
URL_LISTADO = BASE + "/votaciones/actas"
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(RAIZ, "data")
SALIDA = os.path.join(DATA, "votaciones.json")
UA = "Mozilla/5.0 (compatible; HSN-Sistema-Legislativo/1.0)"
PAUSA = 0.6  # segundos entre pedidos, para no cargar el servidor

CODIGO = {"AFIRMATIVO": "A", "NEGATIVO": "N", "ABSTENCION": "B", "AUSENTE": "U"}


def _norm(t):
    t = (t or "").upper()
    for a, b in (("Á", "A"), ("É", "E"), ("Í", "I"), ("Ó", "O"), ("Ú", "U")):
        t = t.replace(a, b)
    return t.strip()


def _texto(frag):
    return re.sub(r"\s+", " ", _html.unescape(re.sub(r"<[^>]+>", " ", frag or ""))).strip()


# ── Descarga ──────────────────────────────────────────────────────────────
def _get(url, datos=None):
    """GET/POST con 3 intentos (el Senado a veces rechaza pedidos sueltos)."""
    ultimo = None
    for intento in range(3):
        try:
            req = urllib.request.Request(url, data=datos, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read().decode("utf-8", errors="replace")
        except Exception as e:
            ultimo = e
            time.sleep(3 * (intento + 1))
    raise ultimo


def bajar_listado(offline=None, anio=None):
    if offline:
        with open(os.path.join(offline, "listado.html"), encoding="utf-8", errors="replace") as f:
            return f.read()
    htm = _get(URL_LISTADO)
    if "detalleActa/" not in htm:  # por si la página sin filtro no trae filas, se pide el año
        post = urllib.parse.urlencode({"busqueda_actas[anio]": str(anio or datetime.now().year)}).encode()
        htm = _get(URL_LISTADO, post)
    return htm


def bajar_detalle(id_, offline=None):
    if offline:
        ruta = os.path.join(offline, "detalle_%s.html" % id_)
        if not os.path.exists(ruta):
            return None
        with open(ruta, encoding="utf-8", errors="replace") as f:
            return f.read()
    time.sleep(PAUSA)
    return _get("%s/votaciones/detalleActa/%s" % (BASE, id_))


# ── Interpretación de las páginas ─────────────────────────────────────────
def parsear_listado(htm):
    i = htm.find("<tbody")
    filas = re.findall(r"<tr[\s>].*?</tr>", htm[i:] if i >= 0 else htm, re.S)
    out = []
    for r in filas:
        m = re.search(r"detalleActa/(\d+)", r)
        f = re.search(r"(\d{2})/(\d{2})/(\d{4})", r)
        if not m or not f:
            continue
        celdas = re.findall(r'<td class="ocultar"[^>]*>(.*?)</td>', r, re.S)
        if len(celdas) < 5:
            continue
        titulo = _texto(celdas[1].split("<a onclick")[0])
        exps = []
        for x in re.findall(r'verExp/[^"]*"[^>]*>\s*([^<]+?)\s*</a>', r):
            exps.append(re.sub(r"-(PL|PD|PR|PC|PE|CA)$", "", re.sub(r"\s+", "", _html.unescape(x))))
        ods = [(a, b) for a, b in re.findall(r"ordenDelDiaResultadoLink/(\d+)/(\d+)", r)]
        res = re.search(r'<div style="color:[^"]*">\s*([^<]*?)\s*</div>', celdas[3] if len(celdas) > 3 else r)
        out.append({
            "id": int(m.group(1)),
            "fecha": "%s-%s-%s" % (f.group(3), f.group(2), f.group(1)),
            "acta": _texto(celdas[0]),
            "titulo": titulo,
            "tipo": _texto(celdas[2]),
            "resultado": _norm(res.group(1)) if res else "",
            "mayoria": _texto(celdas[5]) if len(celdas) > 5 else "",
            "exps": exps,
            "ods": ods,  # [(año, número)]
        })
    return out


def parsear_detalle(htm):
    tot = []
    for etiqueta in ("AFIRMATIVOS", "NEGATIVOS", "ABSTENCIONES", "AUSENTES"):
        m = re.search(r"<h3[^>]*>\s*(\d+)\s*</h3>\s*<h4[^>]*>\s*" + etiqueta, htm)
        tot.append(int(m.group(1)) if m else None)
    hora = re.search(r"\d{2}/\d{2}/\d{4}\s*-\s*(\d{2}:\d{2})", htm)
    j = htm.find("<tbody")
    votos = []
    for r in re.findall(r"<tr[\s>].*?</tr>", htm[j:] if j >= 0 else "", re.S):
        sid = re.search(r"/senadores/senador/(\d+)", r)
        tds = re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)
        v = re.search(r'<div style="color:[^"]*;?">\s*([^<]+?)\s*</div>', r)
        if len(tds) < 5 or not v:
            continue
        votos.append({
            "sid": int(sid.group(1)) if sid else None,  # sin foto, la fila no trae enlace al senador
            "nombre": _texto(tds[1]),
            "bloque": _texto(tds[2]),
            "prov": _texto(tds[3]),
            "voto": CODIGO.get(_norm(v.group(1)), "?"),
        })
    return {"tot": tot, "hora": hora.group(1) if hora else "", "votos": votos}


# ── Elegir la votación de cada sanción ────────────────────────────────────
def elegir(sancion, por_fecha):
    """Devuelve la votación 'en general' de esa sanción (misma sesión) o None."""
    fecha = sancion.get("fecha_sesion") or ""
    exp = (sancion.get("expediente") or "").strip()
    od = str(sancion.get("od_nro") or "").strip()
    cands = []
    for v in por_fecha.get(fecha, []):
        if v["tipo"] not in ("EN GENERAL", "EN GENERAL Y EN PARTICULAR"):
            continue
        coincide = exp in v["exps"] or (od and any(n == od for _a, n in v["ods"]))
        if coincide:
            cands.append(v)
    if not cands:
        return None
    cands.sort(key=lambda v: (0 if v["tipo"] == "EN GENERAL" else 1, v["id"]))
    return cands[0]


def main(argv):
    offline = None
    if "--offline" in argv:
        offline = argv[argv.index("--offline") + 1]
    previo = {}
    if os.path.exists(SALIDA):
        try:
            with open(SALIDA, encoding="utf-8") as f:
                previo = json.load(f)
        except Exception:
            previo = {}
    try:
        with open(os.path.join(DATA, "sanciones.json"), encoding="utf-8") as f:
            sanciones = json.load(f)
    except Exception as e:
        print("votaciones: no se pudo leer sanciones.json (%s); se conserva lo anterior" % e)
        return 0
    try:
        listado = parsear_listado(bajar_listado(offline))
    except Exception as e:
        print("votaciones: no se pudo leer el listado del Senado (%s); se conserva lo anterior" % e)
        return 0
    if not listado:
        print("votaciones: el listado vino vacío; se conserva lo anterior")
        return 0

    por_fecha = {}
    for v in listado:
        por_fecha.setdefault(v["fecha"], []).append(v)

    detalle = dict(previo.get("detalle") or {})
    por_sancion = {}
    pedir = []
    for s in sanciones:
        if s.get("seccion") == "preferencia":
            continue
        if not str(s.get("resultado") or "").upper().startswith("APROB"):
            continue
        v = elegir(s, por_fecha)
        if not v:
            continue
        por_sancion["%s|%s" % (s["expediente"], s["fecha_sesion"])] = v["id"]
        if str(v["id"]) not in detalle and v not in pedir:
            pedir.append(v)

    nuevos = fallos = 0
    for v in pedir:
        try:
            htm = bajar_detalle(v["id"], offline)
            if htm is None:
                continue
            d = parsear_detalle(htm)
            if not d["votos"] or d["tot"][0] is None:
                raise ValueError("página sin totales o sin senadores")
            detalle[str(v["id"])] = {
                "acta": v["acta"], "fecha": v["fecha"], "hora": d["hora"], "tipo": v["tipo"],
                "resultado": v["resultado"], "mayoria": v["mayoria"], "titulo": v["titulo"],
                "tot": d["tot"], "votos": d["votos"],
            }
            nuevos += 1
        except Exception as e:
            fallos += 1
            print("  votación %s: no se pudo leer (%s)" % (v["id"], e))

    # Solo se guardan los detalles que alguna sanción usa
    usados = {str(i) for i in por_sancion.values()}
    detalle = {k: val for k, val in detalle.items() if k in usados}
    por_sancion = {k: i for k, i in por_sancion.items() if str(i) in detalle}

    ahora = datetime.now(timezone(timedelta(hours=-3))).strftime("%Y-%m-%d %H:%M")
    anios = sorted({int(v["fecha"][:4]) for v in listado})  # años que cubre el listado leído
    salida = {"actualizado": ahora, "anios": anios, "detalle": detalle, "por_sancion": por_sancion}
    with open(SALIDA, "w", encoding="utf-8") as f:
        json.dump(salida, f, ensure_ascii=False, separators=(",", ":"))
    print("votaciones: %d en el listado, %d sanciones con votación, %d descargadas ahora, %d con error"
          % (len(listado), len(por_sancion), nuevos, fallos))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv))
    except Exception as e:  # nunca frenar la actualización de la web
        print("votaciones: error inesperado (%s); se conserva lo anterior" % e)
        sys.exit(0)
