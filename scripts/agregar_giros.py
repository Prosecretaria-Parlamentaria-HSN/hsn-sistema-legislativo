#!/usr/bin/env python3
"""
agregar_giros.py — Agrega a data/proyectos.json el paso de cada expediente por las comisiones
=============================================================================================
Script ADITIVO e IDEMPOTENTE. Lee los CSV de trazabilidad (data/trazabilidad_*.csv) y, para cada
expediente que está en data/proyectos.json, guarda el campo `giros`:

    "giros": [["DE SALUD", "15/10/2026", "02/11/2026"], ["DE PRESUPUESTO Y HACIENDA", "02/11/2026", ""]]

Cada giro es [comisión, fecha de ingreso, fecha de egreso]; el egreso queda vacío mientras el
expediente sigue en esa comisión. No toca ningún otro campo. Si el CSV no trae giros de un
expediente, no se modifica.

Uso:  python scripts/agregar_giros.py [--dry-run]
"""
import argparse, csv, glob, json, os, re

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(REPO, "data")
PROY = os.environ.get("PROYECTOS_JSON", os.path.join(DATA, "proyectos.json"))
RE_FECHA = re.compile(r"^\d{2}/\d{2}/\d{4}$")


def fecha(v):
    v = (v or "").strip()
    return v if RE_FECHA.match(v) else ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    with open(PROY, encoding="utf-8") as f:
        proyectos = json.load(f)
    idx = {(p["nro"], p["anio"], p["tipo"], p["origen"]): p for p in proyectos}
    cambiados = sin_match = 0
    for path in sorted(glob.glob(os.path.join(DATA, "trazabilidad_*.csv"))):
        with open(path, encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                try:
                    clave = (int(row["NRO."]), int(row["AÑO"]), row["TIPO"].strip(), row["ORIGEN"].strip())
                except (ValueError, KeyError):
                    continue
                giros = []
                for i in range(1, 6):
                    com = (row.get(f"COMISION{i}") or "").strip()
                    if com:
                        giros.append([com, fecha(row.get(f"FECHA_INGRESO{i}")), fecha(row.get(f"FECHA_EGRESO{i}"))])
                if not giros:
                    continue
                p = idx.get(clave)
                if p is None:
                    sin_match += 1
                    continue
                if p.get("giros") != giros:
                    p["giros"] = giros
                    cambiados += 1
    print(f"Expedientes con giros agregados o actualizados: {cambiados} | filas sin expediente en proyectos.json: {sin_match}")
    if not args.dry_run:
        with open(PROY, "w", encoding="utf-8") as f:
            json.dump(proyectos, f, ensure_ascii=False, indent=2)
            f.write("\n")


if __name__ == "__main__":
    main()
