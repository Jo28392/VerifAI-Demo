
export function resaltarOraciones(items) {
  if (typeof CSS === 'undefined' || !('highlights' in CSS) || typeof Highlight === 'undefined') {
    return { ok: false, motivo: 'El navegador no soporta la API de resaltado' };
  }

  for (const n of ['verifai-alta', 'verifai-media', 'verifai-foco']) CSS.highlights.delete(n);
  globalThis.__vfRangos = new Map();


  const EXCLUIR = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'SVG', 'IFRAME']);
  const visible = new Map();
  const esVisible = (el) => {
    if (!visible.has(el)) {
      visible.set(el, typeof el.checkVisibility === 'function' ? el.checkVisibility() : true);
    }
    return visible.get(el);
  };

  const caminante = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || EXCLUIR.has(p.tagName.toUpperCase())) return NodeFilter.FILTER_REJECT;
      return esVisible(p) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }
  });

  const segmentos = [];   
  const partes = [];
  let total = 0;
  while (caminante.nextNode()) {
    const nodo = caminante.currentNode;
    const t = nodo.nodeValue;
    const idx = [];
    let s = '';
    for (let k = 0; k < t.length; k++) {
      if (/\s/.test(t[k])) continue;
      idx.push(k);
      s += t[k];
    }
    if (!s) continue;
    segmentos.push({ nodo, ini: total, idx });
    partes.push(s);
    total += s.length;
  }
  const compacto = partes.join('');

  const segmentoDe = (pos) => {
    let a = 0, b = segmentos.length - 1;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (segmentos[m].ini <= pos) a = m; else b = m - 1;
    }
    return segmentos[a];
  };
  const punto = (pos) => {
    const s = segmentoDe(pos);
    return { nodo: s.nodo, off: s.idx[pos - s.ini] };
  };

 
  const grupos = { alta: [], media: [] };
  let cursor = 0;
  let encontradas = 0;

  for (const it of items) {
    const aguja = it.text.replace(/\s+/g, '');
    if (aguja.length < 12) continue;

    let pos = compacto.indexOf(aguja, cursor);
    if (pos === -1) pos = compacto.indexOf(aguja);
    if (pos === -1) continue;
    cursor = pos + aguja.length;

    let fin = pos + aguja.length;
    if (it.text.length >= 300) {
      const re = /[.!?…]/g;
      re.lastIndex = fin;
      const m = re.exec(compacto);
      if (m && m.index - fin < 600) fin = m.index + 1;
    }

    const ini = punto(pos);
    const ult = punto(fin - 1);
    const rango = document.createRange();
    rango.setStart(ini.nodo, ini.off);
    rango.setEnd(ult.nodo, ult.off + 1);

    (grupos[it.mark] ?? grupos.media).push(rango);
    globalThis.__vfRangos.set(it.i, rango);
    encontradas++;
  }

  if (grupos.media.length) {
    const h = new Highlight(...grupos.media);
    h.priority = 1;
    CSS.highlights.set('verifai-media', h);
  }
  if (grupos.alta.length) {
    const h = new Highlight(...grupos.alta);
    h.priority = 2;
    CSS.highlights.set('verifai-alta', h);
  }

  return { ok: true, buscadas: items.length, encontradas };
}

export function enfocarOracion(i) {
  const rango = globalThis.__vfRangos?.get(i);
  if (!rango) return { ok: false };

  rango.startContainer.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  const h = new Highlight(rango);
  h.priority = 10;
  CSS.highlights.set('verifai-foco', h);
  clearTimeout(globalThis.__vfTemporizador);
  globalThis.__vfTemporizador = setTimeout(() => CSS.highlights.delete('verifai-foco'), 2500);
  return { ok: true };
}

export function limpiarResaltado() {
  for (const n of ['verifai-alta', 'verifai-media', 'verifai-foco']) {
    if (typeof CSS !== 'undefined' && CSS.highlights) CSS.highlights.delete(n);
  }
  globalThis.__vfRangos = new Map();
  return { ok: true };
}