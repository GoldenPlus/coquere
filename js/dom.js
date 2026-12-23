// Ayudantes de interfaz compartidos.

export const $ = (selector, raiz = document) => raiz.querySelector(selector);

export function el(etiqueta, props = {}, ...hijos) {
  const nodo = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(props)) {
    if (valor == null || valor === false) continue;
    if (clave === 'class') nodo.className = valor;
    else if (clave.startsWith('on')) nodo.addEventListener(clave.slice(2), valor);
    else nodo.setAttribute(clave, valor === true ? '' : valor);
  }
  nodo.append(...hijos.flat().filter((h) => h != null && h !== false && h !== ''));
  return nodo;
}

const SVG = 'http://www.w3.org/2000/svg';
/** Icono del catálogo de index.html (`<symbol id="i-…">`). Decorativo: el nombre accesible lo pone el botón. */
export function icono(nombre, clase = '') {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', `i ${clase}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  const uso = document.createElementNS(SVG, 'use');
  uso.setAttribute('href', `#i-${nombre}`);
  svg.append(uso);
  return svg;
}

let temporizadorAviso;
export function aviso(texto) {
  const nodo = $('#aviso');
  nodo.textContent = texto;
  nodo.classList.add('visible');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => nodo.classList.remove('visible'), 3000);
}

export function fechaLegible(iso) {
  return iso ? new Date(iso).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '';
}

/**
 * Marca un botón como ocupado mientras dura una acción lenta: desactivado, con una ruedita y, si se da, otro texto.
 * Devuelve la función que lo deja como estaba.
 */
export function ocupado(boton, texto) {
  const antes = [...boton.childNodes]; // Con sus iconos, no solo el texto.
  boton.disabled = true;
  boton.classList.add('cargando');
  boton.setAttribute('aria-busy', 'true');
  if (texto) boton.textContent = texto;
  return () => {
    boton.disabled = false;
    boton.classList.remove('cargando');
    boton.removeAttribute('aria-busy');
    boton.replaceChildren(...antes);
  };
}
