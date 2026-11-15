// Lo que la familia compra cada semana («básicos») y lo que siempre hay en casa: listas de ajustes.json.

import { claveIngrediente } from './ingredientes.js';
import { limpiar } from './texto.js';

export const MAX_ELEMENTOS = 100;
const MAX_NOMBRE = 80;
const MAX_CANTIDAD = 20;

/**
 * «yogures 12» → { nombre: 'yogures', cantidad: '12' }; «leche 6 l» → cantidad «6 l»; «pan» → cantidad ''.
 * La cantidad es lo que va detrás del nombre empezando por un número; es texto libre, no se suma.
 */
export function leerBasico(texto) {
  const limpio = limpiar(texto);
  const partes = limpio.match(/^(.*?\S)\s+(\d[\d.,/]*(?:\s+\S+)?)$/);
  const [nombre, cantidad] = partes && !/\d/.test(partes[1]) ? [partes[1], partes[2]] : [limpio, ''];
  if (!nombre) throw new Error('Escribe qué se compra cada semana.');
  if (nombre.length > MAX_NOMBRE) throw new Error(`Como mucho ${MAX_NOMBRE} caracteres.`);
  if (cantidad.length > MAX_CANTIDAD) throw new Error(`La cantidad, como mucho ${MAX_CANTIDAD} caracteres.`);
  return { nombre, cantidad };
}

export const textoBasico = (b) => (b.cantidad ? `${b.nombre} ${b.cantidad}` : b.nombre);

/** Añade un básico; si ya estaba (mismo ingrediente), le pone la cantidad nueva en su sitio. */
export function conBasico(basicos, texto) {
  const nuevo = leerBasico(texto);
  const clave = claveIngrediente(nuevo.nombre);
  if (basicos.some((b) => claveIngrediente(b.nombre) === clave)) return basicos.map((b) => (claveIngrediente(b.nombre) === clave ? nuevo : b));
  if (basicos.length >= MAX_ELEMENTOS) throw new Error(`Como mucho ${MAX_ELEMENTOS}.`);
  return [...basicos, nuevo];
}

/** Básicos guardados, ignorando lo que no tenga forma válida. */
export function basicosDe(ajustes) {
  const lista = Array.isArray(ajustes?.basicos) ? ajustes.basicos : [];
  return lista.filter((b) => typeof b?.nombre === 'string' && b.nombre.trim()).map((b) => ({ nombre: b.nombre, cantidad: typeof b.cantidad === 'string' ? b.cantidad : '' }));
}

/** Comprueba la lista antes de guardarla en ajustes.json. */
export function validarBasicos(basicos) {
  if (!Array.isArray(basicos) || basicos.length > MAX_ELEMENTOS) throw new Error(`Como mucho ${MAX_ELEMENTOS} básicos.`);
  for (const b of basicos) leerBasico(textoBasico(b));
}

// ---------- Siempre hay en casa

/** Añade algo a «Siempre hay» (sin repetir el mismo ingrediente). */
export function conSiempreHay(lista, texto) {
  const nombre = limpiar(texto);
  if (!nombre) throw new Error('Escribe qué hay siempre en casa.');
  if (nombre.length > MAX_NOMBRE) throw new Error(`Como mucho ${MAX_NOMBRE} caracteres.`);
  if (lista.some((n) => claveIngrediente(n) === claveIngrediente(nombre))) return lista;
  if (lista.length >= MAX_ELEMENTOS) throw new Error(`Como mucho ${MAX_ELEMENTOS}.`);
  return [...lista, nombre];
}

export function siempreHayDe(ajustes) {
  const lista = Array.isArray(ajustes?.siempreHay) ? ajustes.siempreHay : [];
  return lista.filter((n) => typeof n === 'string' && n.trim());
}

export function validarSiempreHay(lista) {
  if (!Array.isArray(lista) || lista.length > MAX_ELEMENTOS) throw new Error(`Como mucho ${MAX_ELEMENTOS} cosas en «Siempre hay».`);
  if (lista.some((n) => typeof n !== 'string' || !limpiar(n) || n.length > MAX_NOMBRE)) throw new Error('Hay algo vacío o demasiado largo en «Siempre hay».');
}
