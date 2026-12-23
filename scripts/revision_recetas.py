#!/usr/bin/env python3
"""Página de revisión de los borradores de recetas: cada receta junto a su foto y lo dudoso en ámbar.
Uso: python3 scripts/revision_recetas.py  (lee y escribe en recetas_por_procesar/borradores/)"""
import html
import json
from pathlib import Path

CARPETA = Path(__file__).resolve().parent.parent / 'recetas_por_procesar'
e = html.escape
DIFICULTAD = {None: '—', 1: 'Muy fácil', 2: 'Fácil', 3: 'Media', 4: 'Difícil', 5: 'Muy difícil'}
ESTILO = '''
:root{color-scheme:light dark;--f:#f7f4ec;--s:#fff;--t:#23261d;--g:#646957;--b:#ddd9cb;--a:#4d6b2f;--da:#fdf0d5;--db:#e9c27a;--dt:#7a4b00}
@media(prefers-color-scheme:dark){:root{--f:#171914;--s:#22251d;--t:#ecefe3;--g:#a9ae9a;--b:#393d31;--a:#a9c97f;--da:#3a2d14;--db:#6e5422;--dt:#f3c77a}}
*{box-sizing:border-box}body{margin:0;padding:1.5rem 1rem;font:16px/1.5 system-ui,sans-serif;background:var(--f);color:var(--t)}
main{max-width:75rem;margin:auto}h1{margin:0}article{display:grid;grid-template-columns:minmax(0,26rem) minmax(0,1fr);gap:1.5rem;background:var(--s);border:1px solid var(--b);border-radius:12px;padding:1.2rem;margin:1.5rem 0}
@media(max-width:55rem){article{grid-template-columns:minmax(0,1fr)}}h2{margin:0;color:var(--a)}h3{margin:1.2rem 0 .3rem;font-size:1rem}
img{width:100%;border-radius:8px;display:block;margin-bottom:.6rem}img.plato{width:12rem;max-width:100%}.g{color:var(--g)}ul,ol{margin:0;padding-left:1.4rem}li{margin:.25rem 0}
.duda{background:var(--da);border-radius:6px;padding:.1rem .4rem}.por{color:var(--dt);font-size:.88em;display:block}
.dudas{background:var(--da);border:1px solid var(--db);color:var(--dt);border-radius:8px;padding:.6rem .8rem .6rem 1.8rem;margin:.8rem 0}'''


def con_duda(texto, duda):
    return f'<li><span class="duda">{texto}</span><span class="por">{e(duda)}</span></li>' if duda else f'<li>{texto}</li>'


def ingrediente(i):
    cantidad = '' if i['cantidad'] is None else f"{i['cantidad']:g}".replace('.', ',')
    unidad = '' if i['unidad'] == 'unidad' else i['unidad']
    texto = f"<strong>{e(' '.join(x for x in (cantidad, unidad) if x))}</strong> {e(i['nombre'])}"
    if i['detalle']:
        texto += f' <span class="g">({e(i["detalle"])})</span>'
    return con_duda(texto, i.get('duda'))


def paso(p):
    return con_duda(e(p['texto']), p['duda']) if isinstance(p, dict) else con_duda(e(p), None)


def receta(n, r):
    fotos = ''.join(f'<a href="../pendientes/{e(f)}"><img src="../pendientes/{e(f)}" alt="Original" loading="lazy"></a>' for f in r['fotos'][:1])
    plato = f'<h3>Foto de la receta</h3><img class="plato" src="platos/{e(r["plato"])}.jpg" alt="Plato">' if r.get('plato') else ''
    tiempo = f"{r['tiempo']} min" if r['tiempo'] else 'sin tiempo'
    datos = ' · '.join([f"{r['raciones']} raciones", tiempo, DIFICULTAD[r['dificultad']], *r['categorias'], *r['proteinas'], *r['etiquetas']])
    dudas = f'<ul class="dudas">{"".join(f"<li>{e(d)}</li>" for d in r["dudas"])}</ul>' if r['dudas'] else ''
    nota = f'<h3>Nota</h3><p>{e(r["nota"])}</p>' if r.get('nota') else ''
    return (f'<article><div>{fotos}{plato}</div><div><h2>{n}. {e(r["titulo"])}</h2><div class="g">{e(datos)}</div>{dudas}'
            f'<h3>Ingredientes</h3><ul>{"".join(map(ingrediente, r["ingredientes"]))}</ul>'
            f'<h3>Pasos</h3><ol>{"".join(map(paso, r["pasos"]))}</ol>{nota}</div></article>')


recetas = json.loads((CARPETA / 'borradores/borradores.json').read_text())
pagina = (f'<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Revisar recetas</title><style>{ESTILO}</style>'
          f'<main><h1>Revisar {len(recetas)} recetas</h1><p class="g">En ámbar, lo que conviene mirar. Lo demás está claro en la foto.</p>'
          + ''.join(receta(n, r) for n, r in enumerate(recetas, 1)) + '</main></html>')
salida = CARPETA / 'borradores/revisar.html'
salida.write_text(pagina)
print(salida)
