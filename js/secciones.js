// Secciones del súper para agrupar la lista de la compra. Es un diccionario de palabras, no una base de
// datos: lo que no reconoce va a «Otros». Basta con añadir palabras aquí; nada se guarda en los datos.

import { claveIngrediente } from './ingredientes.js';

/** En el orden en que se muestran (más o menos el recorrido de un súper). Da igual tildes y plurales. */
const PALABRAS = {
  'Frutas y verduras': `acelga, aguacate, ajo, albahaca, alcachofa, apio, arándano, berenjena, boniato, brócoli,
    calabacín, calabaza, canónigos, cebolla, cebolleta, cebollino, cereza, chalota, champiñón, cilantro, ciruela, col,
    coliflor, endibia, escarola, espárrago, espinaca, fresa, frambuesa, granada, guisante, haba, higo,
    hierbabuena, jengibre, judía verde, kiwi, laurel, lechuga, lima, limón, mandarina, mango, manzana,
    melocotón, melón, menta, naranja, nabo, ñora, patata, pepino, pera, perejil, pimiento, piña, plátano, puerro,
    rábano, remolacha, romero, rúcula, seta, tomate, tomillo, uva, zanahoria`,
  'Carne': `albóndiga, bacon, beicon, buey, carne, cerdo, chorizo, chuleta, codorniz, conejo, contramuslo,
    cordero, costilla, fiambre, hamburguesa, hígado, jamón, lomo, morcilla, muslo, panceta, pato, pavo,
    pechuga, pollo, salchicha, secreto, solomillo, ternera`,
  'Pescado y marisco': `almeja, anchoa, atún, bacalao, berberecho, bonito, boquerón, caballa, calamar,
    chipirón, dorada, emperador, gamba, langostino, lenguado, lubina, mejillón, merluza, navaja, pescado,
    pez espada, pulpo, rape, salmón, sardina, sepia, surimi, trucha, vieira`,
  'Lácteos y huevos': `cuajada, huevo, kéfir, leche, mantequilla, margarina, mozzarella, nata, parmesano,
    queso, requesón, tofu, yogur`,
  'Panadería': `baguette, bizcocho, croissant, hojaldre, magdalena, masa de hojaldre, pan, picos, regaña, tortita, wrap`,
  'Despensa': `aceite, aceituna, alcaparra, almendra, alubia, arroz, avellana, avena, azafrán, azúcar, cacao, café,
    caldo, canela, cereales, chocolate, comino, curry, cuscús, dátil, especias, espagueti, fideo, galleta,
    garbanzo, guindilla, harina, judión, ketchup, lasaña, lenteja, levadura, macarrón, maicena, maíz, mayonesa,
    mermelada, miel, mostaza, nuez, orégano, pan rallado, pasas, pasta, pastilla de caldo, pimentón,
    pimienta, piñón, quinoa, sal, salsa, sésamo, soja, tallarín, té, infusión, tomate frito,
    tomate triturado, vinagre`,
  'Congelados': `congelado, helado`,
  'Bebidas': `agua, cava, cerveza, gaseosa, refresco, sidra, vino, zumo`,
  'Limpieza y hogar': `bolsas de basura, champú, desodorante, detergente, estropajo, film, fregona, gel,
    jabón, lavavajillas, lejía, papel, papel de aluminio, pasta de dientes, pilas, servilleta, suavizante`,
};

/** [{ clave, seccion }] con la clave de comparación de cada palabra o expresión. */
const DICCIONARIO = Object.entries(PALABRAS).flatMap(([seccion, texto]) =>
  texto.split(',').map((p) => ({ clave: claveIngrediente(p), seccion })).filter((e) => e.clave));

export const SECCIONES = [...Object.keys(PALABRAS), 'Otros'];

/**
 * Sección del súper de un ingrediente. Manda la palabra que aparece antes en el nombre
 * («caldo de pollo» → Despensa; «pechuga de pollo» → Carne) y, a igualdad, la más larga
 * («tomate frito» → Despensa; «tomate» → Frutas y verduras).
 */
export function seccionDe(nombre) {
  const clave = ` ${claveIngrediente(nombre)} `;
  let mejor = null;
  for (const e of DICCIONARIO) {
    const pos = clave.indexOf(` ${e.clave} `);
    if (pos < 0) continue;
    if (!mejor || pos < mejor.pos || (pos === mejor.pos && e.clave.length > mejor.clave.length)) mejor = { ...e, pos };
  }
  return mejor?.seccion ?? 'Otros';
}
