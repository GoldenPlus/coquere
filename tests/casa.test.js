import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerBasico, conBasico, basicosDe, validarBasicos } from '../js/casa.js';

test('básico: la cantidad va detrás y empieza por número', () => {
  assert.deepEqual(leerBasico(' pan '), { nombre: 'pan', cantidad: '' });
  assert.deepEqual(leerBasico('yogures 12'), { nombre: 'yogures', cantidad: '12' });
  assert.deepEqual(leerBasico('leche 6 l'), { nombre: 'leche', cantidad: '6 l' });
  assert.deepEqual(leerBasico('pan 2 barras'), { nombre: 'pan', cantidad: '2 barras' });
  assert.throws(() => leerBasico('  '), /Escribe/);
});

test('añadir un básico que ya está cambia su cantidad en su sitio', () => {
  let l = conBasico([], 'pan');
  l = conBasico(l, 'yogures 12');
  l = conBasico(l, 'yogur 8');
  assert.deepEqual(l, [{ nombre: 'pan', cantidad: '' }, { nombre: 'yogur', cantidad: '8' }]);
});

test('lo guardado con mala forma se ignora; validar rechaza nombres vacíos', () => {
  assert.deepEqual(basicosDe({ basicos: [{ nombre: 'pan' }, { nombre: '' }, null, 'x'] }), [{ nombre: 'pan', cantidad: '' }]);
  assert.deepEqual(basicosDe(null), []);
  assert.throws(() => validarBasicos([{ nombre: '', cantidad: '' }]));
  assert.doesNotThrow(() => validarBasicos([{ nombre: 'pan', cantidad: '2' }]));
});

test('siempre hay: sin repetir el mismo ingrediente; lo mal guardado se ignora', async () => {
  const { conSiempreHay, siempreHayDe, validarSiempreHay } = await import('../js/casa.js');
  let l = conSiempreHay([], ' aceite ');
  l = conSiempreHay(l, 'Aceites');
  l = conSiempreHay(l, 'sal');
  assert.deepEqual(l, ['aceite', 'sal']);
  assert.throws(() => conSiempreHay(l, '  '));
  assert.deepEqual(siempreHayDe({ siempreHay: ['sal', '', 3] }), ['sal']);
  assert.throws(() => validarSiempreHay(['']));
});
