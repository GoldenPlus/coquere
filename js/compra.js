// Lista de la compra (lista.json): ingredientes del menú de unas fechas, escalados y sumados, más lo añadido a mano.
//
// lista.json: { version: 1, desde: '2026-11-09', hasta: '2026-11-15', generada: ISO, items: [
//   { id: 'r:patata', nombre: 'patata', cantidades: [{ cantidad: 1.5, unidad: 'kg' }], sinCantidad: false, recetas: ['Tortilla'], manual: false },
//   { id: 'm:…', nombre: 'pilas', cantidades: [], sinCantidad: true, recetas: [], manual: true, comprado: true },
//   { id: 'b:yogur', nombre: 'yogures', cantidades: [], cantidadTexto: '12', sinCantidad: false, recetas: [], manual: false, basico: true } ] }

import { UNIDADES } from './receta.js';
import { HUECOS, esEspecial, sumarDias, inicioSemana, leerFecha, fechaISO } from './menus.js';
import { escalarReceta } from './escalado.js';
import { claveIngrediente, indiceIngredientes, cubre } from './ingredientes.js';
import { textoIngrediente } from './ficha.js';
import { limpiar } from './texto.js';
import { SECCIONES, seccionDe } from './secciones.js';

export const FICHERO_LISTA = 'lista.json';
/** Sin cantidad en la lista: se compran «a ojo». */
export const SIN_CANTIDAD = new Set(['al gusto', 'pizca', 'chorro']);
/** Se muestran con decimales, no con fracciones. */
const METRICAS = new Set(['g', 'kg', 'ml', 'cl', 'l']);

/** Entradas del menú con receta entre dos fechas (los huecos especiales no cuentan). */
export const entradasEntre = (menus, desde, hasta) =>
  menus.filter((e) => !esEspecial(e) && e.receta && e.fecha >= desde && e.fecha <= hasta)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || HUECOS.indexOf(a.hueco) - HUECOS.indexOf(b.hueco));

/** Periodos para generar la lista: desde hoy, salvo la semana que viene (de lunes a domingo). */
export const PERIODOS = { semana: 'Semana actual', proxima: 'Semana que viene', '2semanas': '2 semanas', mes: 'Mes completo' };

/** En fin de semana se suele comprar para la semana siguiente. */
export const periodoPorDefecto = (hoy) => ([0, 6].includes(leerFecha(hoy).getDay()) ? 'proxima' : 'semana');

/** Fechas de un periodo: desde `hoy` hasta el domingo, el domingo siguiente o fin de mes; o la semana que viene entera. */
export function rangoPeriodo(hoy, periodo) {
  if (periodo === 'mes') {
    const d = leerFecha(hoy);
    return { desde: hoy, hasta: fechaISO(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)) };
  }
  const domingo = sumarDias(inicioSemana(hoy), 6);
  if (periodo === 'proxima') return { desde: sumarDias(domingo, 1), hasta: sumarDias(domingo, 7) };
  return { desde: hoy, hasta: periodo === '2semanas' ? sumarDias(domingo, 7) : domingo };
}

const redondo = (n) => Math.round(n * 100) / 100;
/** Hacia arriba al múltiplo de `paso`, con un margen para no comprar una pieza más por una diferencia mínima. */
const haciaArriba = (n, paso, margen) => Math.max(paso, Math.ceil(redondo(n - margen) / paso) * paso);

/** Redondeo de compra de un total: piezas enteras, cucharas y vasos a cuartos, g y ml de 5 en 5 desde 10. */
function redondeoCompra(total, unidad) {
  const tipo = UNIDADES[unidad]?.tipo;
  if (tipo !== 'masa' && tipo !== 'volumen') return haciaArriba(total, 1, 0.1);
  if (unidad === 'g' || unidad === 'ml') return haciaArriba(total, total < 10 ? 1 : 5, 0.01);
  return METRICAS.has(unidad) ? redondo(total) : haciaArriba(total, 0.25, 0.01);
}

/**
 * Suma cantidades de un mismo ingrediente. Si todas usan la misma unidad, se queda en ella (3 cda);
 * si no, masa y volumen se convierten (200 g + 1 kg → 1,2 kg; 2 cda + 100 ml → 130 ml) y las
 * unidades de recuento solo se suman consigo mismas. Se redondea solo el total, para no comprar de más
 * (tres cenas con medio huevo son 2 huevos, no 3). Devuelve [{ cantidad, unidad }] en orden estable.
 */
export function sumarCantidades(cantidades) {
  const porTipo = new Map();
  for (const c of cantidades) {
    const tipo = UNIDADES[c.unidad]?.tipo ?? c.unidad;
    if (!porTipo.has(tipo)) porTipo.set(tipo, []);
    porTipo.get(tipo).push(c);
  }
  const salida = [];
  for (const [tipo, lista] of porTipo) {
    const unidades = new Set(lista.map((c) => c.unidad));
    const unidad = lista[0].unidad;
    if (unidades.size === 1 && !(unidad === 'g' || unidad === 'ml')) {
      salida.push({ cantidad: redondeoCompra(lista.reduce((s, c) => s + c.cantidad, 0), unidad), unidad });
      continue;
    }
    // Varias unidades del mismo tipo, o g/ml: a la base (g o ml) y, desde 1000, a kg o l.
    const base = lista.reduce((s, c) => s + c.cantidad * UNIDADES[c.unidad].factor, 0);
    const [pequena, grande] = tipo === 'masa' ? ['g', 'kg'] : ['ml', 'l'];
    salida.push(base >= 1000 ? { cantidad: redondo(base / 1000), unidad: grande } : { cantidad: redondeoCompra(base, pequena), unidad: pequena });
  }
  return salida;
}

/**
 * Líneas de la lista para las entradas del menú de unas fechas. Ingredientes juntados por
 * `claveIngrediente` (tomate/tomates) con el nombre más usado en las recetas, por orden alfabético.
 */
export function lineasDeMenu({ recetas, menus, desde, hasta }) {
  const porId = new Map(recetas.map((r) => [r.id, r]));
  const nombres = new Map(indiceIngredientes(recetas).map((e) => [e.clave, e.nombre]));
  const lineas = new Map();
  for (const entrada of entradasEntre(menus, desde, hasta)) {
    const receta = porId.get(entrada.receta);
    if (!receta) continue;
    for (const i of escalarReceta(receta, entrada.raciones)) {
      const clave = claveIngrediente(i.nombre);
      if (!clave) continue;
      const linea = lineas.get(clave) ?? { id: `r:${clave}`, nombre: nombres.get(clave) ?? i.nombre, cantidades: [], sinCantidad: false, recetas: [], manual: false };
      if (i.cantidad === null || SIN_CANTIDAD.has(i.unidad) || UNIDADES[i.unidad]?.sinCantidad) linea.sinCantidad = true;
      else linea.cantidades.push({ cantidad: i.exacta, unidad: i.unidad });
      if (!linea.recetas.includes(receta.titulo)) linea.recetas.push(receta.titulo);
      lineas.set(clave, linea);
    }
  }
  return [...lineas.values()]
    .map((l) => ({ ...l, cantidades: sumarCantidades(l.cantidades), sinCantidad: l.sinCantidad && !l.cantidades.length }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
}

/** Líneas de los básicos de cada semana (de Ajustes), con su cantidad tal cual se escribió. */
export const lineasDeBasicos = (basicos) => basicos.map((b) => ({
  id: `b:${claveIngrediente(b.nombre)}`, nombre: b.nombre, cantidades: [], cantidadTexto: b.cantidad, sinCantidad: !b.cantidad, recetas: [], manual: false, basico: true,
}));

/** «1,5 kg», «3 dientes», «400 g + 2 latas», «6» (piezas), lo escrito en un básico («12») o '' (sin cantidad). */
export function textoCantidades(linea) {
  if (linea.cantidadTexto) return linea.cantidadTexto;
  return linea.cantidades
    .map((c) => (METRICAS.has(c.unidad)
      ? `${c.cantidad.toLocaleString('es-ES', { maximumFractionDigits: 2 })} ${c.unidad}` // 2,13 kg mejor que 2 ⅛ kg
      : textoIngrediente({ cantidad: c.cantidad, unidad: c.unidad, nombre: '', detalle: '' }).cantidad.replace(/ de$/, '')))
    .join(' + ');
}

// ---------- Cambios (puros)

/** Marcas de una línea que se guardan en lista.json (faltan si no están puestas). */
const MARCAS = ['comprado', 'acabado'];

/**
 * Lista nueva para unas fechas, con los básicos de cada semana; conserva lo añadido a mano. Si es la
 * misma compra, lo marcado (comprado, se ha acabado) sigue igual: mismas fechas, o el mismo final con
 * días ya pasados (la «semana actual» generada el lunes y regenerada el miércoles).
 */
export function conListaGenerada(datos, { recetas, menus, desde, hasta, basicos = [] }, ahora = new Date()) {
  const antes = datos?.items ?? [];
  const mismas = Boolean(datos?.desde) && datos.hasta === hasta && datos.desde <= desde && desde <= hasta;
  const marcas = new Map(antes.map((l) => [l.id, Object.fromEntries(MARCAS.filter((m) => l[m]).map((m) => [m, true]))]));
  const lineas = [...lineasDeBasicos(basicos), ...lineasDeMenu({ recetas, menus, desde, hasta })].map((l) => (mismas ? { ...l, ...marcas.get(l.id) } : l));
  return { version: 1, desde, hasta, generada: ahora.toISOString(), items: [...lineas, ...antes.filter((l) => l.manual)] };
}

/**
 * Pone o quita una marca de una línea: `comprado` (marcada en el súper) o `acabado` (de lo que
 * siempre hay, se ha acabado y hay que comprarlo). null si no cambia nada.
 */
export function conMarca(datos, id, valor, marca = 'comprado') {
  const linea = datos.items.find((l) => l.id === id);
  if (!linea || Boolean(linea[marca]) === valor) return null;
  const { [marca]: _, ...resto } = linea;
  return { ...datos, items: datos.items.map((l) => (l.id === id ? (valor ? { ...resto, [marca]: true } : resto) : l)) };
}

/**
 * Separa lo que hay que comprar de lo que «siempre hay» en casa y solo hay que comprobar: líneas
 * del menú cuyo ingrediente está en `siempreHay` («aceite» cubre «aceite de oliva») y no se han
 * marcado como acabadas. Lo añadido a mano y los básicos siempre son para comprar.
 */
export function separarComprobar(items, siempreHay = []) {
  const comprobar = (l) => !l.manual && !l.basico && !l.acabado && siempreHay.some((n) => cubre(n, l.nombre));
  return {
    aComprar: items.filter((l) => !comprobar(l)),
    comprobar: items.filter(comprobar).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })),
  };
}

/** Quita las líneas marcadas. null si no hay ninguna. */
export function sinMarcadas(datos) {
  if (!datos.items.some((l) => l.comprado)) return null;
  return { ...datos, items: datos.items.filter((l) => !l.comprado) };
}

// ---------- Mostrar y compartir

export const BASICOS = 'Básicos';

/**
 * Líneas por sección: primero los básicos de cada semana y luego las del súper, en el orden de
 * `SECCIONES`; dentro de cada una, lo que falta por comprar primero y lo marcado al final, cada
 * parte por orden alfabético.
 */
export function porSecciones(items) {
  const grupos = new Map([BASICOS, ...SECCIONES].map((s) => [s, []]));
  for (const l of items) grupos.get(l.basico ? BASICOS : seccionDe(l.nombre)).push(l);
  const orden = (a, b) => Number(Boolean(a.comprado)) - Number(Boolean(b.comprado)) || a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
  return [...grupos].filter(([, lineas]) => lineas.length).map(([seccion, lineas]) => ({ seccion, lineas: lineas.sort(orden) }));
}

/** Texto para mandar por WhatsApp o similar: solo lo que falta por comprar, por secciones. */
export function textoParaCompartir(items, siempreHay = []) {
  const grupos = porSecciones(separarComprobar(items, siempreHay).aComprar.filter((l) => !l.comprado));
  if (!grupos.length) return '';
  const varias = grupos.length > 1;
  const bloques = grupos.map(({ seccion, lineas }) => [
    ...(varias ? [`*${seccion}*`] : []),
    ...lineas.map((l) => `- ${l.nombre}${textoCantidades(l) ? `: ${textoCantidades(l)}` : ''}`),
  ].join('\n'));
  return `Lista de la compra\n\n${bloques.join('\n\n')}`;
}

const nuevoIdManual = () => `m:${globalThis.crypto.randomUUID().slice(0, 8)}`;

/** Añade algo a mano. Si ya está en la lista (mismo ingrediente), no lo repite y devuelve null. */
export function conManual(datos, texto, id = nuevoIdManual()) {
  const nombre = limpiar(texto);
  if (!nombre) throw new Error('Escribe qué quieres añadir.');
  if (nombre.length > 80) throw new Error('Como mucho 80 caracteres.');
  if (datos.items.some((l) => claveIngrediente(l.nombre) === claveIngrediente(nombre))) return null;
  return { ...datos, items: [...datos.items, { id, nombre, cantidades: [], sinCantidad: true, recetas: [], manual: true }] };
}

export function sinLinea(datos, id) {
  if (!datos.items.some((l) => l.id === id)) return null;
  return { ...datos, items: datos.items.filter((l) => l.id !== id) };
}

// ---------- Guardar en GitHub

export async function generarLista(cliente, opciones, autor) {
  const { datos } = await cliente.actualizar(FICHERO_LISTA, (d) => conListaGenerada(d, opciones), `Compra: lista del ${opciones.desde} al ${opciones.hasta} (por ${autor})`);
  return datos;
}

export async function anadirALista(cliente, texto, autor) {
  const id = nuevoIdManual(); // El mismo en los reintentos.
  const { datos } = await cliente.actualizar(FICHERO_LISTA, (d) => conManual(d, texto, id), `Compra: añade ${limpiar(texto)} (por ${autor})`);
  return datos;
}

export async function quitarDeLista(cliente, linea, autor) {
  const { datos } = await cliente.actualizar(FICHERO_LISTA, (d) => sinLinea(d, linea.id), `Compra: quita ${linea.nombre} (por ${autor})`);
  return datos;
}

const MENSAJES_MARCA = { comprado: ['marca', 'desmarca'], acabado: ['se ha acabado', 'sí hay'] };

export async function marcarEnLista(cliente, linea, valor, autor, marca = 'comprado') {
  const que = MENSAJES_MARCA[marca][valor ? 0 : 1];
  const { datos } = await cliente.actualizar(FICHERO_LISTA, (d) => conMarca(d, linea.id, valor, marca), `Compra: ${que} ${linea.nombre} (por ${autor})`);
  return datos;
}

export async function quitarMarcadas(cliente, autor) {
  const { datos } = await cliente.actualizar(FICHERO_LISTA, sinMarcadas, `Compra: quita lo marcado (por ${autor})`);
  return datos;
}
