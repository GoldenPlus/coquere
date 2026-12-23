// Listado de recetas de la pantalla principal.

import { compararTitulos } from './texto.js';
import { el, icono } from './dom.js';

export const NOMBRES_DIFICULTAD = { 1: 'Muy fácil', 2: 'Fácil', 3: 'Media', 4: 'Difícil', 5: 'Muy difícil' };

/** 40 → «40 min», 75 → «1 h 15 min», 120 → «2 h». */
export function formatearTiempo(minutos) {
  if (!Number.isInteger(minutos) || minutos <= 0) return '';
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** 4 → «★★★★☆»; sin puntuar, ''. */
export function estrellas(puntuacion) {
  if (!Number.isInteger(puntuacion) || puntuacion < 1 || puntuacion > 5) return '';
  return '★'.repeat(puntuacion) + '☆'.repeat(5 - puntuacion);
}

/** Lo que se muestra de cada receta, ordenado por título (sin distinguir tildes ni mayúsculas). */
export function filasListado(recetas) {
  return [...recetas]
    .sort((a, b) => compararTitulos(a.titulo, b.titulo))
    .map((r) => ({
      id: r.id,
      titulo: r.titulo,
      categoria: (r.categorias ?? []).join(', '),
      tiempo: formatearTiempo(r.tiempo),
      dificultad: NOMBRES_DIFICULTAD[r.dificultad] ?? '',
      estrellas: estrellas(r.puntuacion),
      puntuacion: r.puntuacion,
      foto: r.foto ?? null,
    }));
}

/** Dibujo y color de una receta sin foto, según lo que lleva. */
export function ilustracion({ categorias = [], proteinas = [] } = {}) {
  const p = proteinas ?? [];
  if (categorias.some((c) => /postre|dulce|tarta/i.test(c))) return { dibujo: 'postre', tono: 'rosa' };
  if (p.some((x) => x.startsWith('pescado') || x === 'marisco')) return { dibujo: 'pescado', tono: 'azul' };
  if (p.some((x) => x.startsWith('carne'))) return { dibujo: 'olla', tono: 'tomate' };
  if (p.includes('huevo')) return { dibujo: 'huevo', tono: 'mantequilla' };
  return { dibujo: 'cuenco', tono: 'verde' };
}

/** Foto de la receta o, si no tiene, su dibujo. `perezosa`: se descarga al acercarse a la pantalla. */
export function imagenReceta(receta, verFoto, { clase = '', perezosa = false } = {}) {
  const { dibujo, tono } = ilustracion(receta);
  const caja = el('span', { class: `imagen tono-${tono} ${clase}`.trim(), 'aria-hidden': 'true' }, icono(`d-${dibujo}`, 'dibujo'));
  if (!receta?.foto || !verFoto) return caja;
  const img = el('img', { alt: '' });
  caja.append(img);
  if (perezosa) alAcercarse(img, () => verFoto(img, receta.foto));
  else verFoto(img, receta.foto);
  return caja;
}

let observador = null;
const pendientesDeVer = new WeakMap();
function alAcercarse(nodo, accion) {
  observador ??= new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      observador.unobserve(e.target);
      pendientesDeVer.get(e.target)?.();
    }
  }, { rootMargin: '300px' });
  pendientesDeVer.set(nodo, accion);
  observador.observe(nodo);
}

function tarjeta(f, receta, verFoto) {
  const datos = [f.tiempo && el('span', {}, icono('reloj'), f.tiempo), f.dificultad && el('span', {}, icono('gorro'), f.dificultad)].filter(Boolean);
  return el('li', { class: 'receta' }, el('a', { href: `#receta/${encodeURIComponent(f.id)}`, class: 'receta-enlace' },
    imagenReceta(receta, verFoto, { perezosa: true }),
    el('div', { class: 'receta-texto' },
      f.categoria && el('p', { class: 'categoria' }, f.categoria),
      el('h3', {}, f.titulo),
      el('p', { class: 'receta-datos' }, datos,
        f.puntuacion && el('span', { class: 'nota-media', title: `${f.puntuacion} de 5`, 'aria-label': `Puntuación: ${f.puntuacion} de 5` }, icono('estrella', 'llena'), String(f.puntuacion))))));
}

/** Pinta el listado en `contenedor`; sin recetas, una invitación a crear la primera. `verFoto(img, ruta)` carga las fotos. */
export function pintarListado(contenedor, recetas, verFoto) {
  const filas = filasListado(recetas);
  const porId = new Map(recetas.map((r) => [r.id, r]));
  contenedor.replaceChildren(
    filas.length
      ? el('ul', { class: 'lista-recetas' }, filas.map((f) => tarjeta(f, porId.get(f.id), verFoto)))
      : el('p', { class: 'vacio' }, 'Aún no hay recetas. Pulsa «Nueva receta» para crear la primera.'),
  );
}
