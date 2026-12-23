// Vista de la lista de la compra: generarla a partir del menú, añadir cosas a mano, quitar líneas,
// marcar lo que se va comprando (lo ve toda la familia) y compartirla como texto.

import {
  generarLista, anadirALista, quitarDeLista, marcarEnLista, quitarMarcadas, textoCantidades, entradasEntre, rangoPeriodo, periodoPorDefecto,
  porSecciones, separarComprobar, textoParaCompartir, FICHERO_LISTA,
} from './compra.js';
import { leerFecha, anadirASiempreHay } from './menus.js';
import { basicosDe, siempreHayDe } from './casa.js';
import { cubre } from './ingredientes.js';
import { hoyISO } from './vista-menu.js';
import { $, el, icono, aviso, ocupado } from './dom.js';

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

/** Marcas tocadas que aún no se han guardado («comprado:<id>» → sí/no): se ven al instante. */
const pendientes = new Map();
/** Las marcas se guardan de una en una, para que tocar varias seguidas no choque consigo mismo. */
let cola = Promise.resolve();
/** Sube con cada marca tocada: un refresco que empezó antes trae datos viejos y se descarta. */
let marcasTocadas = 0;

const MARCAS = ['comprado', 'acabado'];
const conPendientes = (items) => items.map((l) => {
  const cambios = MARCAS.filter((m) => pendientes.has(`${m}:${l.id}`)).map((m) => [m, pendientes.get(`${m}:${l.id}`)]);
  return cambios.length ? { ...l, ...Object.fromEntries(cambios) } : l;
});

/** Cambia una marca de la línea (`comprado` o `acabado`) al instante y la guarda en cola. */
function marcar(l, marca = 'comprado') {
  const valor = !l[marca];
  const clave = `${marca}:${l.id}`;
  pendientes.set(clave, valor);
  marcasTocadas++;
  pintarCompra();
  cola = cola.then(async () => {
    try {
      app.almacen.fijar('lista', await marcarEnLista(app.cliente, l, valor, app.config.nombre, marca));
    } catch (e) {
      aviso(`No se ha guardado lo de ${l.nombre}. ${e.message}`);
    } finally {
      if (pendientes.get(clave) === valor) pendientes.delete(clave);
      alCambiar();
    }
  });
}

/** Pasa una línea a «Siempre hay en casa». Lo añadido a mano y los básicos, además, salen de la lista. */
async function pasarASiempreHay(boton, l) {
  const listo = ocupado(boton);
  try {
    app.almacen.fijar('ajustes', await anadirASiempreHay(app.cliente, l.nombre, app.config.nombre));
    if (l.manual || l.basico) app.almacen.fijar('lista', await cola.then(() => quitarDeLista(app.cliente, l, app.config.nombre)));
    aviso(l.manual || l.basico ? `«${l.nombre}» pasa a «Siempre hay en casa».` : `«${l.nombre}» pasa a «Comprueba que tienes».`);
  } catch (e) {
    aviso(`No se ha guardado. ${e.message}`);
  } finally {
    listo();
    alCambiar();
  }
}

function linea(l, siempreHay) {
  const cantidad = textoCantidades(l);
  const para = l.manual ? 'Añadido a mano' : l.recetas.length ? `Para ${l.recetas.join(', ')}` : '';
  const yaEsSiempreHay = siempreHay.some((n) => cubre(n, l.nombre));
  return el(
    'li',
    { class: `linea-compra${l.comprado ? ' comprado' : ''}` },
    el('button', {
      type: 'button', class: 'marca', role: 'checkbox', 'aria-checked': String(Boolean(l.comprado)),
      'aria-label': `${l.nombre}${cantidad ? `, ${cantidad}` : ''}`, onclick: () => marcar(l),
    }, el('span', { class: 'casilla', 'aria-hidden': 'true' }, l.comprado && icono('check')), el('span', { class: 'nombre' }, l.nombre)),
    el('span', { class: 'cantidad' }, cantidad || (l.manual || l.basico ? '' : 'a ojo')),
    el('span', { class: 'acciones' },
      !yaEsSiempreHay && el('button', {
        type: 'button', class: 'icono', title: 'Siempre hay en casa', 'aria-label': `${l.nombre}: siempre hay en casa`,
        onclick: (e) => pasarASiempreHay(e.currentTarget, l),
      }, icono('casa')),
      el('button', {
        type: 'button', class: 'icono', title: 'Quitar de la lista', 'aria-label': `Quitar ${l.nombre} de la lista`,
        onclick: (e) => guardar(e.currentTarget, () => quitarDeLista(app.cliente, l, app.config.nombre)),
      }, icono('cerrar'))),
    (para || l.acabado) && el('span', { class: 'para' },
      l.acabado && 'Se ha acabado',
      l.acabado && para && ' · ',
      para,
      l.acabado && el('button', { type: 'button', class: 'enlace', onclick: () => marcar(l, 'acabado') }, 'Sí hay')),
  );
}

/** Línea de «Comprueba que tienes»: lo que siempre hay y pide el menú. */
function lineaComprobar(l) {
  const cantidad = textoCantidades(l);
  return el('li', { class: 'linea-comprobar' },
    el('span', { class: 'nombre' }, l.nombre),
    el('span', { class: 'cantidad' }, cantidad),
    el('button', { type: 'button', class: 'secundario', onclick: () => marcar(l, 'acabado') }, 'Se ha acabado'),
    l.recetas.length > 0 && el('span', { class: 'para' }, `Para ${l.recetas.join(', ')}`));
}

/** «Comprueba que tienes» abierto o cerrado: se mantiene al repintar. */
let comprobarAbierto = false;

export function pintarCompra() {
  const datos = app.almacen.datos('lista');
  const siempreHay = siempreHayDe(app.almacen.datos('ajustes'));
  const { aComprar: items, comprobar } = separarComprobar(conPendientes(datos?.items ?? []), siempreHay);
  const faltan = items.filter((l) => !l.comprado).length;
  const marcadas = items.length - faltan;
  const cosas = (n) => (n === 1 ? '1 cosa' : `${n} cosas`);
  $('#compra-rango').textContent = [
    datos?.desde && `Menú del ${fechaCorta(datos.desde)} al ${fechaCorta(datos.hasta)}`,
    items.length && (marcadas ? `quedan ${faltan} de ${items.length}` : cosas(items.length)),
  ].filter(Boolean).join(' · ');
  $('#compra-progreso').hidden = !items.length;
  $('#compra-progreso').max = items.length || 1;
  $('#compra-progreso').value = marcadas;
  $('#compra-compartir').hidden = !faltan;
  $('#compra-quitar-marcadas').hidden = !marcadas;
  $('#compra-quitar-marcadas').textContent = `Quitar lo marcado (${marcadas})`;
  const grupos = porSecciones(items);
  const conTitulos = grupos.length > 1;
  $('#compra-lista').replaceChildren(...grupos.map(({ seccion, lineas }) => el(
    'section',
    { class: 'seccion-compra', 'aria-label': seccion },
    conTitulos && el('h3', {}, seccion),
    el('ul', { class: 'lista-compra' }, ...lineas.map((l) => linea(l, siempreHay))),
  )));
  $('#compra-comprobar').replaceChildren(...(comprobar.length ? [el(
    'details',
    { class: 'comprobar', open: comprobarAbierto, ontoggle: (e) => { comprobarAbierto = e.currentTarget.open; } },
    el('summary', {}, `Comprueba que tienes (${comprobar.length})`),
    el('p', { class: 'ayuda' }, 'Lo pide el menú, pero siempre hay en casa. Si algo se ha acabado, márcalo y pasa a la lista.'),
    el('ul', { class: 'lista-compra' }, ...comprobar.map(lineaComprobar)),
  )] : []));
  if (!items.length && !comprobar.length) {
    $('#compra-rango').replaceChildren(el('span', { class: 'compra-vacia' }, datos?.desde ? 'La lista está vacía.' : 'Aún no hay lista. Genérala a partir del menú.'));
  }
}

async function compartir() {
  const texto = textoParaCompartir(conPendientes(app.almacen.items('lista')), siempreHayDe(app.almacen.datos('ajustes')));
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
const PERIODO_EN_TEXTO = { semana: 'esta semana', proxima: 'la semana que viene', '2semanas': 'estas dos semanas', mes: 'este mes' };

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
  $('#form-compra').periodo.value = periodoPorDefecto(hoyISO());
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
