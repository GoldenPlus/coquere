import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { sumarCantidades, lineasDeMenu, textoCantidades, conListaGenerada, conManual, sinLinea, generarLista, anadirALista } from '../js/compra.js';

globalThis.crypto ??= webcrypto;

const I = (cantidad, unidad, nombre) => ({ cantidad, unidad, nombre, detalle: '' });
const R = (id, titulo, raciones, ingredientes) => ({ id, titulo, raciones, ingredientes, categorias: [], etiquetas: [] });
const E = (fecha, hueco, receta, raciones) => ({ fecha, hueco, receta, raciones, origen: 'manual' });

const recetas = [
  R('t', 'Tortilla', 4, [I(6, 'unidad', 'huevo'), I(750, 'g', 'patata'), I(null, 'al gusto', 'sal'), I(50, 'ml', 'aceite de oliva')]),
  R('l', 'Lentejas', 4, [I(300, 'g', 'lentejas'), I(2, 'unidad', 'patatas'), I(1, 'diente', 'ajo'), I(1, 'pizca', 'sal'), I(2, 'cda', 'aceite de oliva')]),
  R('p', 'Puré', 2, [I(0.5, 'kg', 'patata'), I(1, 'lata', 'tomate'), I(200, 'g', 'tomates')]),
];

test('sumar: misma unidad se queda; masa y volumen se convierten; recuento solo consigo mismo', () => {
  assert.deepEqual(sumarCantidades([{ cantidad: 200, unidad: 'g' }, { cantidad: 300, unidad: 'g' }]), [{ cantidad: 500, unidad: 'g' }]);
  assert.deepEqual(sumarCantidades([{ cantidad: 750, unidad: 'g' }, { cantidad: 0.5, unidad: 'kg' }]), [{ cantidad: 1.25, unidad: 'kg' }]);
  assert.deepEqual(sumarCantidades([{ cantidad: 2, unidad: 'cda' }, { cantidad: 100, unidad: 'ml' }]), [{ cantidad: 130, unidad: 'ml' }]);
  assert.deepEqual(sumarCantidades([{ cantidad: 2, unidad: 'cda' }, { cantidad: 1, unidad: 'cda' }]), [{ cantidad: 3, unidad: 'cda' }]);
  assert.deepEqual(sumarCantidades([{ cantidad: 880, unidad: 'g' }, { cantidad: 750, unidad: 'g' }]), [{ cantidad: 1.63, unidad: 'kg' }]);
  assert.deepEqual(sumarCantidades([{ cantidad: 1.5, unidad: 'l' }, { cantidad: 1, unidad: 'l' }]), [{ cantidad: 2.5, unidad: 'l' }]);
  assert.deepEqual(sumarCantidades([{ cantidad: 200, unidad: 'g' }, { cantidad: 1, unidad: 'lata' }]), [{ cantidad: 200, unidad: 'g' }, { cantidad: 1, unidad: 'lata' }]);
});

test('lista de una semana: escalada a las raciones de cada comida, sumada y sin duplicados', () => {
  const menus = [
    E('2026-11-09', 'comida', 't', 2),  // media tortilla: 3 huevos, 375 → 380 g patata, 25 ml aceite
    E('2026-11-09', 'cena', 'p', 4),    // puré doble: 1 kg patata, 2 latas, 400 g tomates
    E('2026-11-10', 'comida', 'l', 4),
    E('2026-11-10', 'comida', 't', 4),  // dos platos en el mismo hueco
    { fecha: '2026-11-11', hueco: 'comida', especial: 'fuera', nota: '', origen: 'manual' },
    E('2026-11-20', 'comida', 'l', 4),  // fuera del rango
  ];
  const lineas = lineasDeMenu({ recetas, menus, desde: '2026-11-09', hasta: '2026-11-15' });
  const ver = Object.fromEntries(lineas.map((l) => [l.nombre, textoCantidades(l) || (l.sinCantidad ? 'a ojo' : '')]));
  assert.deepEqual(ver, {
    'aceite de oliva': '105 ml', // 25 + 30 (2 cda) + 50
    ajo: '1 diente',
    huevo: '9',
    lentejas: '300 g',
    patata: '2,13 kg + 2', // 380 + 1000 + 750 g, y 2 «patatas» en unidades
    sal: 'a ojo',
    tomate: '2 latas + 400 g', // en el orden en que aparecen
  });
  assert.deepEqual(lineas.find((l) => l.nombre === 'patata').recetas, ['Tortilla', 'Puré', 'Lentejas']);
  assert.deepEqual(lineas.map((l) => l.nombre), ['aceite de oliva', 'ajo', 'huevo', 'lentejas', 'patata', 'sal', 'tomate']);
});

test('una receta borrada del recetario se ignora', () => {
  assert.deepEqual(lineasDeMenu({ recetas, menus: [E('2026-11-09', 'cena', 'nada', 4)], desde: '2026-11-09', hasta: '2026-11-09' }), []);
});

test('generar sustituye la lista pero conserva lo añadido a mano; añadir no repite', () => {
  let d = conListaGenerada(null, { recetas, menus: [E('2026-11-09', 'comida', 'l', 4)], desde: '2026-11-09', hasta: '2026-11-09' }, new Date('2026-11-09T10:00:00Z'));
  assert.equal(d.generada, '2026-11-09T10:00:00.000Z');
  d = conManual(d, ' pilas ', 'm:1');
  assert.equal(conManual(d, 'Pilas', 'm:2'), null);
  assert.equal(conManual(d, 'lenteja', 'm:3'), null); // ya viene del menú
  assert.throws(() => conManual(d, '   '), /Escribe/);
  d = conListaGenerada(d, { recetas, menus: [E('2026-11-09', 'comida', 't', 4)], desde: '2026-11-09', hasta: '2026-11-09' });
  assert.deepEqual(d.items.map((l) => l.nombre), ['aceite de oliva', 'huevo', 'patata', 'sal', 'pilas']);
  assert.deepEqual(sinLinea(d, 'm:1').items.map((l) => l.nombre), ['aceite de oliva', 'huevo', 'patata', 'sal']);
  assert.equal(sinLinea(d, 'nada'), null);
});

test('generar y añadir guardan en lista.json', async () => {
  let fichero = { version: 1, items: [] };
  const mensajes = [];
  const cliente = { async actualizar(nombre, mutar, mensaje) { assert.equal(nombre, 'lista.json'); const n = mutar(fichero); if (n) { fichero = n; mensajes.push(mensaje); } return { datos: fichero }; } };
  await generarLista(cliente, { recetas, menus: [E('2026-11-09', 'comida', 'l', 4)], desde: '2026-11-09', hasta: '2026-11-15' }, 'Ana');
  const datos = await anadirALista(cliente, 'papel de cocina', 'Ana');
  assert.equal(datos.items.at(-1).nombre, 'papel de cocina');
  assert.deepEqual(mensajes, ['Compra: lista del 2026-11-09 al 2026-11-15 (por Ana)', 'Compra: añade papel de cocina (por Ana)']);
});

test('periodos: desde hoy hasta el domingo, el domingo siguiente o fin de mes', async () => {
  const { rangoPeriodo } = await import('../js/compra.js');
  // 2026-11-10 es martes.
  assert.deepEqual(rangoPeriodo('2026-11-10', 'semana'), { desde: '2026-11-10', hasta: '2026-11-15' });
  assert.deepEqual(rangoPeriodo('2026-11-10', '2semanas'), { desde: '2026-11-10', hasta: '2026-11-22' });
  assert.deepEqual(rangoPeriodo('2026-11-10', 'mes'), { desde: '2026-11-10', hasta: '2026-11-30' });
  assert.deepEqual(rangoPeriodo('2026-11-15', 'semana'), { desde: '2026-11-15', hasta: '2026-11-15' });
  assert.deepEqual(rangoPeriodo('2026-02-03', 'mes'), { desde: '2026-02-03', hasta: '2026-02-28' });
  assert.deepEqual(rangoPeriodo('2026-12-29', '2semanas'), { desde: '2026-12-29', hasta: '2027-01-10' });
});

test('marcar: guarda comprado, desmarcar lo quita; sin cambios devuelve null', async () => {
  const { conMarca, sinMarcadas } = await import('../js/compra.js');
  const d = { version: 1, items: [{ id: 'r:sal', nombre: 'sal', cantidades: [], sinCantidad: true, recetas: [], manual: false }] };
  const marcada = conMarca(d, 'r:sal', true);
  assert.equal(marcada.items[0].comprado, true);
  assert.equal(conMarca(marcada, 'r:sal', true), null);
  assert.equal(conMarca(d, 'r:nada', true), null);
  assert.ok(!('comprado' in conMarca(marcada, 'r:sal', false).items[0]));
  assert.deepEqual(sinMarcadas(marcada).items, []);
  assert.equal(sinMarcadas(d), null);
});

test('regenerar las mismas fechas conserva lo marcado; otras fechas lo olvidan', async () => {
  const { conMarca } = await import('../js/compra.js');
  const opciones = { recetas, menus: [E('2026-11-09', 'comida', 'l', 4)], desde: '2026-11-09', hasta: '2026-11-09' };
  let d = conListaGenerada(null, opciones);
  d = conMarca(d, 'r:ajo', true);
  d = conManual(d, 'pilas', 'm:1');
  d = conMarca(d, 'm:1', true);
  const misma = conListaGenerada(d, opciones);
  assert.deepEqual(misma.items.filter((l) => l.comprado).map((l) => l.id), ['r:ajo', 'm:1']);
  const otra = conListaGenerada(d, { ...opciones, hasta: '2026-11-10' });
  assert.deepEqual(otra.items.filter((l) => l.comprado).map((l) => l.id), ['m:1']);
});

test('por secciones: en orden del súper, lo marcado al final; compartir solo lo que falta', async () => {
  const { porSecciones, textoParaCompartir } = await import('../js/compra.js');
  const L = (nombre, extra = {}) => ({ id: nombre, nombre, cantidades: [], sinCantidad: true, recetas: [], manual: false, ...extra });
  const items = [L('sal'), L('pollo', { cantidades: [{ cantidad: 500, unidad: 'g' }], sinCantidad: false }), L('ajo', { comprado: true }), L('cebolla'), L('pilas')];
  assert.deepEqual(porSecciones(items).map((g) => [g.seccion, g.lineas.map((l) => l.nombre)]), [
    ['Frutas y verduras', ['cebolla', 'ajo']],
    ['Carne', ['pollo']],
    ['Despensa', ['sal']],
    ['Limpieza y hogar', ['pilas']],
  ]);
  assert.equal(textoParaCompartir(items), 'Lista de la compra\n\n*Frutas y verduras*\n- cebolla\n\n*Carne*\n- pollo: 500 g\n\n*Despensa*\n- sal\n\n*Limpieza y hogar*\n- pilas');
  assert.equal(textoParaCompartir([L('sal')]), 'Lista de la compra\n\n- sal');
  assert.equal(textoParaCompartir([L('sal', { comprado: true })]), '');
});

test('básicos: entran en su sección, arriba, con la cantidad tal cual', async () => {
  const { porSecciones, textoCantidades } = await import('../js/compra.js');
  const d = conListaGenerada(null, { recetas, menus: [E('2026-11-09', 'comida', 'l', 4)], desde: '2026-11-09', hasta: '2026-11-09', basicos: [{ nombre: 'pan', cantidad: '' }, { nombre: 'yogures', cantidad: '12' }] });
  const grupos = porSecciones(d.items);
  assert.equal(grupos[0].seccion, 'Básicos');
  assert.deepEqual(grupos[0].lineas.map((l) => [l.id, textoCantidades(l)]), [['b:pan', ''], ['b:yogur', '12']]);
  assert.ok(!grupos.slice(1).some((g) => g.lineas.some((l) => l.basico)));
});

test('siempre hay: lo del menú va a «Comprueba que tienes» salvo si se ha acabado; a mano y básicos, no', async () => {
  const { separarComprobar, conMarca, textoParaCompartir } = await import('../js/compra.js');
  const L = (id, nombre, extra = {}) => ({ id, nombre, cantidades: [], sinCantidad: true, recetas: [], manual: false, ...extra });
  const items = [L('r:aceite de oliva', 'aceite de oliva'), L('r:sal', 'sal'), L('r:ajo', 'ajo'), L('m:1', 'sal gorda', { manual: true }), L('b:sal', 'sal', { basico: true })];
  const { aComprar, comprobar } = separarComprobar(items, ['aceite', 'Sal']);
  assert.deepEqual(comprobar.map((l) => l.id), ['r:aceite de oliva', 'r:sal']);
  assert.deepEqual(aComprar.map((l) => l.id), ['r:ajo', 'm:1', 'b:sal']);
  const d = conMarca({ version: 1, items }, 'r:sal', true, 'acabado');
  assert.deepEqual(separarComprobar(d.items, ['sal']).comprobar.map((l) => l.id), []);
  // Compartir deja fuera lo que solo hay que comprobar.
  assert.equal(textoParaCompartir(items, ['aceite', 'sal', 'ajo']), 'Lista de la compra\n\n*Básicos*\n- sal\n\n*Despensa*\n- sal gorda');
});

test('regenerar las mismas fechas conserva «se ha acabado»', async () => {
  const { conMarca } = await import('../js/compra.js');
  const opciones = { recetas, menus: [E('2026-11-09', 'comida', 'l', 4)], desde: '2026-11-09', hasta: '2026-11-09' };
  const d = conMarca(conListaGenerada(null, opciones), 'r:sal', true, 'acabado');
  assert.equal(conListaGenerada(d, opciones).items.find((l) => l.id === 'r:sal').acabado, true);
  assert.equal(conListaGenerada(d, { ...opciones, desde: '2026-11-08' }).items.find((l) => l.id === 'r:sal').acabado, undefined);
});

test('regenerar la semana días después conserva lo marcado; otra semana lo olvida', async () => {
  const { conMarca } = await import('../js/compra.js');
  const opciones = { recetas, menus: [E('2026-11-13', 'comida', 'l', 4), E('2026-11-17', 'comida', 'l', 4)], desde: '2026-11-09', hasta: '2026-11-15' };
  const d = conMarca(conListaGenerada(null, opciones), 'r:ajo', true);
  const marcadas = (o) => conListaGenerada(d, { ...opciones, ...o }).items.filter((l) => l.comprado).map((l) => l.id);
  assert.deepEqual(marcadas({ desde: '2026-11-11' }), ['r:ajo']);
  assert.deepEqual(marcadas({ desde: '2026-11-16', hasta: '2026-11-22' }), []);
  assert.deepEqual(marcadas({ hasta: '2026-11-22' }), []); // más días: puede hacer falta más cantidad
});

test('semana que viene: de lunes a domingo, y por defecto en fin de semana', async () => {
  const { rangoPeriodo, periodoPorDefecto } = await import('../js/compra.js');
  const semana = { desde: '2026-11-16', hasta: '2026-11-22' };
  for (const hoy of ['2026-11-09', '2026-11-14', '2026-11-15']) assert.deepEqual(rangoPeriodo(hoy, 'proxima'), semana);
  assert.deepEqual(['2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16'].map(periodoPorDefecto), ['semana', 'proxima', 'proxima', 'semana']);
});

test('se redondea el total, no cada comida', () => {
  const media = [R('m', 'Media', 4, [I(1, 'unidad', 'huevo'), I(1, 'cda', 'miel'), I(250, 'g', 'arroz')])];
  const lista = (n, raciones) => lineasDeMenu({ recetas: media, menus: ['09', '10', '11'].slice(0, n).map((d) => E(`2026-11-${d}`, 'cena', 'm', raciones)), desde: '2026-11-09', hasta: '2026-11-15' });
  const ver = (l) => Object.fromEntries(l.map((x) => [x.nombre, textoCantidades(x)]));
  assert.deepEqual(ver(lista(3, 2)), { arroz: '375 g', huevo: '2', miel: '1 ½ cda' }); // 1,5 huevos → 2
  assert.equal(ver(lista(2, 2)).huevo, '1');
  assert.equal(ver(lista(1, 1)).huevo, '1'); // nunca 0
  assert.deepEqual(sumarCantidades([{ cantidad: 1 / 3, unidad: 'unidad' }, { cantidad: 2 / 3, unidad: 'unidad' }]), [{ cantidad: 1, unidad: 'unidad' }]);
});

test('siempre hay aceite no esconde el atún en aceite', async () => {
  const { separarComprobar } = await import('../js/compra.js');
  const items = ['aceite de oliva', 'atún en aceite', 'Sales', 'pan de ajo'].map((nombre) => ({ id: nombre, nombre }));
  assert.deepEqual(separarComprobar(items, ['aceite', 'sal', 'ajo']).aComprar.map((l) => l.id), ['atún en aceite', 'pan de ajo']);
});
