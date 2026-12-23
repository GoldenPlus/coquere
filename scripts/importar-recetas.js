// Pasa los borradores revisados (recetas_por_procesar/borradores/) a una carpeta con los datos de Coquere.
// Uso: node scripts/importar-recetas.js [carpeta de datos]   (por defecto datos_local/, la de la vista previa)
// Usa el mismo modelo que la app: si una receta no es válida, no se guarda ninguna. Las que ya están (mismo título) se saltan.

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { nuevaReceta, normalizarReceta, validarRecetas } from '../js/receta.js';
import { nuevaRutaFoto, rutaMini } from '../js/fotos.js';
import { normalizar } from '../js/texto.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const BORRADORES = `${RAIZ}recetas_por_procesar/borradores/`;
const destino = resolve(process.argv[2] ?? `${RAIZ}datos_local`);
const AUTOR = 'Importada de foto';

const fichero = `${destino}/recetas.json`;
const datos = JSON.parse(readFileSync(fichero, 'utf8'));
const titulos = new Set(datos.items.map((r) => normalizar(r.titulo)));
const nuevas = [];
const fotos = [];
for (const { plato, nota, ...borrador } of JSON.parse(readFileSync(`${BORRADORES}borradores.json`, 'utf8'))) {
  if (titulos.has(normalizar(borrador.titulo))) {
    console.log(`Ya estaba: ${borrador.titulo}`);
    continue;
  }
  const base = nuevaReceta();
  const foto = plato ? nuevaRutaFoto(base.id) : null;
  if (foto) fotos.push([`${plato}.jpg`, foto], [`${plato}.mini.jpg`, rutaMini(foto)]);
  nuevas.push(normalizarReceta({
    ...base, ...borrador, foto,
    pasos: borrador.pasos.map((p) => p.texto ?? p),
    notas: nota ? [{ fecha: base.creada, autor: AUTOR, texto: nota }] : [],
  }));
}
const resultado = { ...datos, items: [...datos.items, ...nuevas] };
const errores = validarRecetas({ items: nuevas });
if (errores.length) {
  console.error(`No se ha guardado nada:\n- ${errores.join('\n- ')}`);
  process.exit(1);
}
mkdirSync(`${destino}/fotos`, { recursive: true });
for (const [origen, ruta] of fotos) copyFileSync(`${BORRADORES}platos/${origen}`, `${destino}/${ruta}`);
writeFileSync(fichero, `${JSON.stringify(resultado, null, 2)}\n`);
console.log(`Guardadas ${nuevas.length} recetas en ${destino}`);
