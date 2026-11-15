// Vista de la lista de la compra: generarla a partir del menú, añadir cosas a mano, quitar líneas,
// marcar lo que se va comprando (lo ve toda la familia) y compartirla como texto.

import {
  generarLista, anadirALista, quitarDeLista, marcarEnLista, quitarMarcadas, textoCantidades, entradasEntre, rangoPeriodo,
  porSecciones, textoParaCompartir, FICHERO_LISTA,
} from './compra.js';
import { leerFecha } from './menus.js';
import { basicosDe } from './casa.js';
import { hoyISO } from './vista-menu.js';
import { $, el, aviso, ocupado } from './dom.js';

let app = null;
let alCambiar = () => {};

const fechaCorta = (iso) => leerFecha(iso).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

async function guardar(boton, accion, textoOk) {
  const listo = boton ? ocupado(boton) : () => {};
  try {
    app.almacen.fijar('lista', await accion());
    alCambiar();
    if (textoOk) aviso(textoOk);
    return true;
  } catch (e) {
    aviso(`No se ha guardado. ${e.message}`);
    return false;
  } finally {
    listo();
  }
}

// ---------- Marcar

/** Marcas tocadas que aún no se han guardado (id → comprado): se ven al instante. */
const pendientes = new Map();
/** Las marcas se guardan de una en una, para que tocar varias seguidas no choque consigo mismo. */
let cola = Promise.resolve();
/** Sube con cada marca tocada: un refresco que empezó antes trae datos viejos y se descarta. */
let marcasTocadas = 0;

const conPendientes = (items) => items.map((l) => (pendientes.has(l.id) ? { ...l, comprado: pendientes.get(l.id) } : l));

function marcar(l) {
  const comprado = !l.comprado;
  pendientes.set(l.id, comprado);
  marcasTocadas++;
  pintarCompra();
  cola = cola.then(async () => {
    try {
      app.almacen.fijar('lista', await marcarEnLista(app.cliente, l, comprado, app.config.nombre));
    } catch (e) {
      aviso(`No se ha guardado la marca de ${l.nombre}. ${e.message}`);
    } finally {
      if (pendientes.get(l.id) === comprado) pendientes.delete(l.id);
      alCambiar();
    }
  });
}

function linea(l) {
  const cantidad = textoCantidades(l);
  return el(
    'li',
    { class: `linea-compra${l.comprado ? ' comprado' : ''}` },
    el('button', {
      type: 'button', class: 'marca', role: 'checkbox', 'aria-checked': String(Boolean(l.comprado)),
      'aria-label': `${l.nombre}${cantidad ? `, ${cantidad}` : ''}`, onclick: () => marcar(l),
    }, el('span', { class: 'casilla', 'aria-hidden': 'true' }, l.comprado ? '✓' : ''), el('span', { class: 'nombre' }, l.nombre)),
    el('span', { class: 'cantidad' }, cantidad || (l.manual || l.basico ? '' : 'a ojo')),
    el('button', {
      type: 'button', class: 'icono', title: 'Quitar de la lista', 'aria-label': `Quitar ${l.nombre} de la lista`,
      onclick: (e) => guardar(e.currentTarget, () => quitarDeLista(app.cliente, l, app.config.nombre)),
    }, '✕'),
    (l.recetas.length > 0 || l.manual) && el('span', { class: 'para' }, l.manual ? 'Añadido a mano' : `Para ${l.recetas.join(', ')}`),
  );
}

export function pintarCompra() {
  const datos = app.almacen.datos('lista');
  const items = conPendientes(datos?.items ?? []);
  const faltan = items.filter((l) => !l.comprado).length;
  const marcadas = items.length - faltan;
  const cosas = (n) => (n === 1 ? '1 cosa' : `${n} cosas`);
  $('#compra-rango').textContent = [
    datos?.desde && `Menú del ${fechaCorta(datos.desde)} al ${fechaCorta(datos.hasta)}`,
    items.length && (marcadas ? `quedan ${faltan} de ${items.length}` : cosas(items.length)),
  ].filter(Boolean).join(' · ');
  $('#compra-compartir').hidden = !faltan;
  $('#compra-quitar-marcadas').hidden = !marcadas;
  $('#compra-quitar-marcadas').textContent = `Quitar lo marcado (${marcadas})`;
  const grupos = porSecciones(items);
  const conTitulos = grupos.length > 1;
  $('#compra-lista').replaceChildren(...grupos.map(({ seccion, lineas }) => el(
    'section',
    { class: 'seccion-compra', 'aria-label': seccion },
    conTitulos && el('h3', {}, seccion),
    el('ul', { class: 'lista-compra' }, ...lineas.map(linea)),
  )));
  if (!items.length) {
    $('#compra-rango').replaceChildren(el('span', { class: 'compra-vacia' }, datos?.desde ? 'La lista está vacía.' : 'Aún no hay lista. Genérala a partir del menú.'));
  }
}

async function compartir() {
  const texto = textoParaCompartir(conPendientes(app.almacen.items('lista')));
  if (!texto) return;
  if (navigator.share) {
    try {
      await navigator.share({ text: texto });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // Cerró el menú de compartir.
    }
  }
  try {
    await navigator.clipboard.writeText(texto);
    aviso('Lista copiada: pégala en WhatsApp o donde quieras.');
  } catch {
    aviso('No se ha podido compartir ni copiar la lista.');
  }
}

// ---------- Ver lo que marcan los demás

const REFRESCO_MS = 20_000;

/** Mientras la lista está a la vista, la relee cada poco para ver lo que marca quien está en el súper. */
export async function refrescarCompra() {
  if ($('#vista-compra').hidden || document.visibilityState !== 'visible' || !navigator.onLine || pendientes.size || !app.cliente) return;
  const antes = marcasTocadas;
  try {
    const { datos } = await app.cliente.leer(FICHERO_LISTA);
    if (pendientes.size || antes !== marcasTocadas || JSON.stringify(datos) === JSON.stringify(app.almacen.datos('lista'))) return;
    app.almacen.fijar('lista', datos);
    if (!$('#vista-compra').hidden) alCambiar();
  } catch {
    // Sin conexión o GitHub no responde: se reintenta en el siguiente turno.
  }
}

// ---------- Generar

/** Cómo se nombra cada opción del selector en el texto de debajo. */
const PERIODO_EN_TEXTO = { semana: 'esta semana', '2semanas': 'estas dos semanas', mes: 'este mes' };

const rangoElegido = () => rangoPeriodo(hoyISO(), $('#form-compra').periodo.value);

function contarRecetas() {
  const { desde, hasta } = rangoElegido();
  const n = entradasEntre(app.almacen.items('menus'), desde, hasta).length;
  const periodo = PERIODO_EN_TEXTO[$('#form-compra').periodo.value];
  const b = basicosDe(app.almacen.datos('ajustes')).length;
  const basicos = b ? ` Y ${b === 1 ? 'el básico' : `los ${b} básicos`} de cada semana (en Ajustes).` : '';
  $('#compra-cuantas').textContent = (n ? `${n === 1 ? '1 receta' : `${n} recetas`} en el menú ${periodo}.` : `No hay recetas en el menú ${periodo}.`) + basicos;
}

function abrirGenerar() {
  $('#form-compra').periodo.value = 'semana';
  $('#compra-error').textContent = '';
  contarRecetas();
  $('#dlg-compra').showModal();
}

async function generar(evento) {
  evento.preventDefault();
  const { desde, hasta } = rangoElegido();
  const basicos = basicosDe(app.almacen.datos('ajustes'));
  const ok = await guardar($('#compra-ok'), () => generarLista(app.cliente, { recetas: app.almacen.items('recetas'), menus: app.almacen.items('menus'), desde, hasta, basicos }, app.config.nombre));
  if (!ok) return;
  $('#dlg-compra').close();
  const n = app.almacen.items('lista').filter((l) => !l.manual && !l.basico).length;
  const ingredientes = n ? `${n === 1 ? '1 ingrediente' : `${n} ingredientes`} del menú` : 'nada del menú (no hay recetas en esas fechas)';
  aviso(`Lista generada: ${ingredientes}${basicos.length ? ` y ${basicos.length === 1 ? '1 básico' : `${basicos.length} básicos`}` : ''}.`);
}

async function anadir(evento) {
  evento.preventDefault();
  const campo = evento.target.texto;
  const texto = campo.value;
  if (!texto.trim()) return campo.focus();
  const antes = app.almacen.items('lista').length;
  const ok = await guardar(evento.target.querySelector('button'), () => anadirALista(app.cliente, texto, app.config.nombre));
  if (!ok) return;
  if (app.almacen.items('lista').length === antes) aviso(`«${texto.trim()}» ya está en la lista.`);
  campo.value = '';
  campo.focus();
}

/** Conecta la vista una vez. `onCambio()` se llama tras cada guardado para repintar. */
export function prepararCompra(estadoApp, onCambio) {
  app = estadoApp;
  alCambiar = onCambio;
  $('#compra-generar').addEventListener('click', abrirGenerar);
  $('#form-compra').addEventListener('submit', generar);
  $('#form-compra').addEventListener('change', contarRecetas);
  $('#compra-cancelar').addEventListener('click', () => $('#dlg-compra').close());
  $('#compra-anadir').addEventListener('submit', anadir);
  $('#compra-compartir').addEventListener('click', compartir);
  $('#compra-quitar-marcadas').addEventListener('click', (e) => guardar(e.currentTarget, () => cola.then(() => quitarMarcadas(app.cliente, app.config.nombre))));
  setInterval(refrescarCompra, REFRESCO_MS);
  document.addEventListener('visibilitychange', refrescarCompra);
}
