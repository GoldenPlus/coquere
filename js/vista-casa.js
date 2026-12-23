// Ajustes de la familia para la compra: básicos de cada semana y lo que siempre hay en casa.
// Cada lista se edita con fichas; se guarda con el resto de ajustes al pulsar «Guardar».

import { conBasico, textoBasico, conSiempreHay } from './casa.js';
import { indiceIngredientes, sugerirIngredientes } from './ingredientes.js';
import { $, el, icono } from './dom.js';

/**
 * Fichas que se quitan con un toque y un campo para añadir. `anadir(lista, texto)` devuelve la lista
 * nueva o lanza un error con el mensaje para la persona. Intro en el campo añade (no envía el formulario).
 */
function editorFichas({ fichas, campo, boton, error, anadir, texto, sugerencias = null, sugerir = null }) {
  let lista = [];
  /** Sugerencias para lo último que se está escribiendo (tras la última coma). */
  const pintarSugerencias = () => {
    if (!sugerencias) return;
    const partes = campo.value.split(',');
    const nombres = sugerir(partes.at(-1)).filter((n) => !lista.some((x) => texto(x) === n));
    sugerencias.replaceChildren(...(nombres.length ? [
      el('span', { class: 'ayuda' }, 'En tus recetas:'),
      ...nombres.map((n) => el('button', {
        type: 'button', class: 'sugerencia',
        onpointerdown: (e) => e.preventDefault(),
        onclick: () => { campo.value = [...partes.slice(0, -1), n].join(','); tomar(); campo.focus(); },
      }, n)),
    ] : []));
  };
  const pintar = () => fichas.replaceChildren(...lista.map((x, i) => el('button', {
    type: 'button', class: 'ficha-filtro activa', title: 'Quitar', 'aria-label': `Quitar ${texto(x)}`,
    onclick: () => { lista = lista.filter((_, j) => j !== i); pintar(); },
  }, texto(x), icono('cerrar'))));
  /** Añade lo escrito (varias cosas separadas por comas). Devuelve false si algo no vale. */
  const tomar = () => {
    error.textContent = '';
    try {
      for (const t of campo.value.split(',')) if (t.trim()) lista = anadir(lista, t);
      campo.value = '';
      pintar();
      pintarSugerencias();
      return true;
    } catch (e) {
      error.textContent = e.message;
      return false;
    }
  };
  boton.addEventListener('click', () => { tomar(); campo.focus(); });
  campo.addEventListener('input', pintarSugerencias);
  campo.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    tomar();
  });
  return {
    poner(nueva) { lista = [...nueva]; campo.value = ''; error.textContent = ''; pintar(); pintarSugerencias(); },
    /** La lista con lo que se haya quedado escrito sin pulsar «Añadir», o null si eso no vale. */
    leer() { return tomar() ? [...lista] : null; },
  };
}

let basicos = null;
let siempreHay = null;

/** `app` para sugerir los ingredientes de las recetas. */
export function prepararCasa(app) {
  basicos = editorFichas({
    fichas: $('#ajustes-basicos'), campo: $('#ajustes-basico'), boton: $('#ajustes-basico-anadir'), error: $('#ajustes-basicos-error'),
    anadir: conBasico, texto: textoBasico,
  });
  siempreHay = editorFichas({
    fichas: $('#ajustes-siempre'), campo: $('#ajustes-siempre-campo'), boton: $('#ajustes-siempre-anadir'), error: $('#ajustes-siempre-error'),
    anadir: conSiempreHay, texto: (n) => n, sugerencias: $('#ajustes-siempre-sugerencias'),
    sugerir: (escrito) => sugerirIngredientes(indiceIngredientes(app.almacen.items('recetas')), escrito, 5).map((s) => s.nombre),
  });
}

export function ponerCasa({ basicos: b, siempreHay: s }) {
  basicos.poner(b);
  siempreHay.poner(s);
}

/** Lo editado, o null si hay algo escrito que no vale (el error ya se ve junto al campo). */
export function leerCasa() {
  const b = basicos.leer();
  const s = siempreHay.leer();
  return b && s && { basicos: b, siempreHay: s };
}
