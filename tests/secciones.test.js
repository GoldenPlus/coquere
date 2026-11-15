import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seccionDe, SECCIONES } from '../js/secciones.js';

test('secciones: sin tildes ni plurales; la palabra que va antes manda; lo concreto gana', () => {
  assert.equal(seccionDe('Tomates'), 'Frutas y verduras');
  assert.equal(seccionDe('tomate frito'), 'Despensa');
  assert.equal(seccionDe('pechuga de pollo'), 'Carne');
  assert.equal(seccionDe('caldo de pollo'), 'Despensa');
  assert.equal(seccionDe('limones'), 'Frutas y verduras');
  assert.equal(seccionDe('salmón'), 'Pescado y marisco');
  assert.equal(seccionDe('huevos'), 'Lácteos y huevos');
  assert.equal(seccionDe('aceite de oliva'), 'Despensa');
  assert.equal(seccionDe('pilas'), 'Limpieza y hogar');
  assert.equal(seccionDe('salsa de soja'), 'Despensa');
  assert.equal(seccionDe('aguacate'), 'Frutas y verduras'); // no confunde con «agua»
  assert.equal(seccionDe('cosa rara'), 'Otros');
  assert.equal(SECCIONES.at(-1), 'Otros');
});
