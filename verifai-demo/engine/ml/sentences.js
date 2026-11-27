const MAX_ORACIONES = 16;   
const MAX_CHARS = 300;      
const MIN_PALABRAS = 4;     

const ABREVIATURAS = ['sr', 'sra', 'srta', 'dr', 'dra', 'lic', 'ing', 'prof', 'gral', 'arq', 'mtro', 'mtra',
  'col', 'av', 'núm', 'num', 'etc', 'vs', 'art', 'pág', 'pag', 'tel', 'dep', 'aprox', 'ud', 'uds'];
const RE_ABREV = new RegExp('(?<![\\p{L}])(' + ABREVIATURAS.join('|') + ')\\.', 'giu');

const proteger = (t) => t
  .replace(/EE\. ?UU\./g, (m) => m.replace(/\./g, '§'))
  .replace(/\b([ap])\. ?m\./gi, (m) => m.replace(/\./g, '§'))
  .replace(RE_ABREV, '$1§')
  .replace(/(?<![\p{L}])(\p{Lu})\.(?=\s?\p{Lu})/gu, '$1§');         
const restaurar = (t) => t.replace(/§/g, '.');

function recortar(texto, max = MAX_CHARS) {
  if (texto.length <= max) return texto;
  const corte = texto.lastIndexOf(' ', max);
  return texto.slice(0, corte > 0 ? corte : max).trimEnd() + '…';
}

export function splitSentences(title = '', text = '') {
  const crudo = proteger(text.replace(/\s+/g, ' ').trim());

  const partes = ((typeof Intl !== 'undefined' && Intl.Segmenter)
    ? [...new Intl.Segmenter('es', { granularity: 'sentence' }).segment(crudo)].map((s) => s.segment.trim())
    : crudo.split(/(?<=[.!?…])\s+(?=[¿¡"“A-ZÁÉÍÓÚÑ0-9])/)
  ).map(restaurar);

  const contarPalabras = (s) => (s.match(/\p{L}+/gu) || []).length;

  let oraciones = partes
    .filter((s) => contarPalabras(s) >= MIN_PALABRAS)
    .map((s) => ({ text: recortar(s), isTitle: false }));

  const total = oraciones.length;

  const cupo = MAX_ORACIONES - 1; 
  if (total > cupo) {
    const paso = total / cupo;
    oraciones = Array.from({ length: cupo }, (_, i) => oraciones[Math.floor(i * paso)]);
  }

  if (contarPalabras(title) >= 3) {
    oraciones.unshift({ text: recortar(title.trim()), isTitle: true });
  }

  return { oraciones, total: total + (contarPalabras(title) >= 3 ? 1 : 0) };
}
