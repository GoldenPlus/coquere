// Ajustes de la familia para la compra: básicos de cada semana (y lo que siempre hay en casa).
// Cada lista se edita con fichas; se guarda con el resto de ajustes al pulsar «Guardar».

import { conBasico, textoBasico } from './casa.js';
import { $, el } from './dom.js';

/**
 * Fichas que se quitan con un toque y un campo para añadir. `anadir(lista, texto)` devuelve la lista
 * nueva o lanza un error con el mensaje para la persona. Intro en el campo añade (no envía el formulario).
 */
function editorFichas({ fichas, campo, boton, error, anadir, texto }) {
  let lista = [];
  const pintar = () => fichas.replaceChildren(...lista.map((x, i) => el('button', {
    type: 'button', class: 'ficha-filtro activa', title: 'Quitar', 'aria-label': `Quitar ${texto(x)}`,
    onclick: () => { lista = lista.filter((_, j) => j !== i); pintar(); },
  }, `${texto(x)} ✕`)));
  /** Añade lo escrito (varias cosas separadas por comas). Devuelve false si algo no vale. */
  const tomar = () => {
    error.textContent = '';
    try {
      for (const t of campo.value.split(',')) if (t.trim()) lista = anadir(lista, t);
      campo.value = '';
      pintar();
      return true;
    } catch (e) {
      error.textContent = e.message;
      return false;
    }
  };
  boton.addEventListener('click', () => { tomar(); campo.focus(); });
  campo.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    tomar();
  });
  return {
    poner(nueva) { lista = [...nueva]; campo.value = ''; error.textContent = ''; pintar(); },
    /** La lista con lo que se haya quedado escrito sin pulsar «Añadir», o null si eso no vale. */
    leer() { return tomar() ? [...lista] : null; },
  };
}

let basicos = null;

export function prepararCasa() {
  basicos = editorFichas({
    fichas: $('#ajustes-basicos'), campo: $('#ajustes-basico'), boton: $('#ajustes-basico-anadir'), error: $('#ajustes-basicos-error'),
    anadir: conBasico, texto: textoBasico,
  });
}

export function ponerCasa({ basicos: b }) {
  basicos.poner(b);
}

/** Lo editado, o null si hay algo escrito que no vale (el error ya se ve junto al campo). */
export function leerCasa() {
  const b = basicos.leer();
  return b && { basicos: b };
}
