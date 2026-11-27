
const DEBUG = false;                       
export const RULES_VERSION = 'reglas-v0.2';

export function levelFromScore(score) {
  return score < 25 ? 'bajo' : score < 55 ? 'medio' : 'alto';
}

const CONFIG = {
  minPalabras: 50,                         
  baseDensidad: 150,                       
  umbralMedio: 25,                         
  umbralAlto: 55,                          
  pesoFuerte: 1,                           
  pesoModerado: 0.4,                       
  ventanaNegacion: 3,                      
  topes: {                                 
    emotivas: 30, titular: 20, mayusculas: 10, exclamaciones: 10,
    opinion: 15, generalizaciones: 5, fuentesVagas: 10, sinFuentes: 10, mitigante: 8
  }
};

const EMOTIVAS_FUERTES = [
  'escandal', 'indign', 'vergonz', 'verguenz', 'terribl', 'brutal', 'devastador', 'desgarrador',
  'aterrador', 'espeluznant', 'escalofriant', 'impactant', 'alarmant', 'increibl', 'bombazo',
  'espectacular', 'demoledor', 'furios', 'repudi', 'infame', 'atroz', 'monstruos', 
  'humillant', 'destroz', 'farsa', 'burla'
];
const EMOTIVAS_MODERADAS = [
  'polemic', 'crisis', 'caos', 'desastr', 'traged', 'corrupt', 'crimin', 'mentir', 'mentiros',
  'traicion', 'fraude', 'amenaz', 'colaps', 'panic', 'angusti', 'estall', 'siniestr'
];
const NEGADORES = new Set(['no', 'ni', 'nunca', 'jamas', 'sin', 'tampoco', 'ningun', 'ninguna', 'ninguno']);

const FRASES_TITULAR = [
  'no vas a creer', 'no creeras', 'lo que nadie te cuenta', 'lo que no te dicen', 'te sorprendera',
  'nadie esperaba', 'mira lo que', 'asi reacciono', 'sin palabras', 'de locura', 'final inesperado',
  'urgente', 'ultima hora', 'bombazo', 'escandalo', 'increible', 'impactante', 'filtran', 'se filtra',
  'explota', 'revelan lo que'
];

const MARCAS_OPINION = [
  'lamentablemente', 'desafortunadamente', 'afortunadamente', 'obviamente', 'evidentemente',
  'claramente', 'sin duda', 'por supuesto', 'es evidente', 'no cabe duda', 'vergonzosamente',
  'desgraciadamente', 'indudablemente', 'innegable', 'por fortuna', 'por desgracia', 'sorprendentemente'
];
const GENERALIZACIONES = ['nadie', 'jamas', 'siempre', 'nunca', 'absolutamente', 'totalmente', 'completamente'];

const FUENTES_VAGAS = [
  'fuentes cercanas', 'segun fuentes', 'se dice que', 'se rumora', 'trascendio', 'circula que',
  'dicen que', 'algunos expertos', 'varios expertos', 'muchos creen', 'se especula', 'versiones indican'
];
const ATRIBUCIONES = [
  'segun', 'afirmo', 'afirma', 'afirman', 'declaro', 'declara', 'informo', 'informa', 'explico', 'explica',
  'senalo', 'senala', 'indico', 'indica', 'aseguro', 'asegura', 'sostuvo', 'manifesto', 'comunico',
  'de acuerdo con'
];
const SIGLAS = new Set([
  'UNICEF', 'UNESCO', 'COVID', 'NASA', 'FIFA', 'OTAN', 'MORENA', 'PEMEX', 'INEGI', 'BANXICO', 'CONAGUA',
  'CONACYT', 'SEDENA', 'SEMAR', 'CONCACAF', 'OPEP', 'ONU', 'UNAM', 'IPN', 'SHCP', 'CDMX', 'EEUU', 'TEPJF', 'INE'
]);

const normalizar = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const regexFrases = (lista) => new RegExp('\\b(' + lista.map(escapar).join('|') + ')\\b', 'g');

export function senalesDeOracion(oracion, esTitular = false) {
  const etiquetas = [];
  const norm = normalizar(oracion);
  const palabras = norm.match(/[a-z]+/g) || [];

  const coincidencias = (raices) =>
    palabras.filter((p, i) => {
      if (!raices.some((r) => p.startsWith(r))) return false;
      const previas = palabras.slice(Math.max(0, i - 2), i);
      return !previas.some((w) => NEGADORES.has(w));
    });

  const textoPlano = ` ${norm.replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ')} `;
  const contieneFrase = (lista) => lista.some((f) => textoPlano.includes(` ${f} `));

  const fuertes = coincidencias(EMOTIVAS_FUERTES);
  const moderadas = coincidencias(EMOTIVAS_MODERADAS);
  if (fuertes.length) etiquetas.push('palabras emotivas fuertes');
  if (moderadas.length >= 2) etiquetas.push('palabras emotivas');

  if (contieneFrase(MARCAS_OPINION)) etiquetas.push('marca de opinión');
  if (palabras.some((p) => GENERALIZACIONES.includes(p))) etiquetas.push('generalización');
  if (contieneFrase(FUENTES_VAGAS)) etiquetas.push('fuente vaga');

  if (oracion.includes('!')) etiquetas.push('exclamación');

  const mayus = oracion.split(/\s+/)
    .map((w) => w.replace(/[^\p{L}]/gu, ''))
    .filter((w) => w.length >= 4 && w === w.toUpperCase() && w !== w.toLowerCase()
                && !SIGLAS.has(w));
  if (mayus.length) etiquetas.push('mayúsculas');

  if (esTitular && contieneFrase(FRASES_TITULAR)) etiquetas.push('fórmula de titular llamativo');

  return etiquetas;
}



const RE_OPINION = regexFrases(MARCAS_OPINION);
const RE_GENERAL = regexFrases(GENERALIZACIONES);
const RE_VAGAS = regexFrases(FUENTES_VAGAS);
const RE_ATRIB = regexFrases(ATRIBUCIONES);
const RE_CITAS = /«[^»]{1,500}»|“[^”]{1,500}”|"[^"\n]{3,400}"/g;

function siglasProbables(texto) {
  const siglas = new Set(SIGLAS);
  for (const m of texto.matchAll(/\(\s*(\p{Lu}{2,10})\s*\)/gu)) siglas.add(m[1]);
  const veces = {};
  for (const m of texto.matchAll(/\p{L}+/gu)) {
    const w = m[0];
    if (w.length >= 2 && w.length <= 8 && w === w.toUpperCase() && w !== w.toLowerCase()) veces[w] = (veces[w] || 0) + 1;
  }
  for (const [w, n] of Object.entries(veces)) if (n >= 2) siglas.add(w);
  return siglas;
}
const esGrito = (w, siglas) => w.length >= 5 && w === w.toUpperCase() && w !== w.toLowerCase() && !siglas.has(w);


const cuenta = (re, texto) => (texto.match(re) || []).length;
const topar = (valor, tope) => Math.min(tope, Math.max(0, Math.round(valor)));
const unicos = (lista) => [...new Set(lista)];

export function analyzeText({ title = '', text = '' }) {
  const citas = text.match(RE_CITAS) || [];
  const sinCitas = text.replace(RE_CITAS, ' ');      
  const limpio = normalizar(text);
  const limpioAutor = normalizar(sinCitas);

  const tokens = [...sinCitas.matchAll(/\p{L}+/gu)].map((m) => m[0]);
  const tokensNorm = tokens.map(normalizar);
  const total = [...text.matchAll(/\p{L}+/gu)].length;

  if (total < CONFIG.minPalabras) return { insuficiente: true };
  const siglas = siglasProbables(title + ' ' + text);

  const T = CONFIG.topes;
  const senales = [];
  const agregar = (id, label, detail, points) => {
    if (points !== 0) senales.push({ id, label, detail, points });
  };

  let ponderadas = 0, negadas = 0;
  const encontradas = [];
  tokensNorm.forEach((t, i) => {
    const fuerte = EMOTIVAS_FUERTES.some((r) => t.startsWith(r));
    const moderada = !fuerte && EMOTIVAS_MODERADAS.some((r) => t.startsWith(r));
    if (!fuerte && !moderada) return;
    const previas = tokensNorm.slice(Math.max(0, i - CONFIG.ventanaNegacion), i);
    if (previas.some((p) => NEGADORES.has(p))) { negadas++; return; }
    ponderadas += fuerte ? CONFIG.pesoFuerte : CONFIG.pesoModerado;
    encontradas.push(tokens[i].toLowerCase());
  });
  const base = Math.max(total, CONFIG.baseDensidad);
  const densidad = (ponderadas / base) * 100;
  const conteo = {};
  encontradas.forEach((w) => { conteo[w] = (conteo[w] || 0) + 1; });
  const lista = Object.entries(conteo).sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([w, n]) => (n > 1 ? `${w} ×${n}` : w)).join(', ');
  const pEmo = topar(densidad * 18, T.emotivas);
  agregar('palabras_emotivas', 'Palabras de carga emotiva',
    (lista || '—') + (negadas ? ` (se ignoraron ${negadas} con negación)` : ''), pEmo);

  const t = normalizar(title);
  const frases = FRASES_TITULAR.filter((f) => t.includes(f));
  const mayusTitulo = [...title.matchAll(/\p{L}+/gu)].map((m) => m[0]).filter((w) => esGrito(w, siglas));
  let pTit = Math.min(2, frases.length) * 8;
  if (/[!¡]/.test(title)) pTit += 4;
  if (mayusTitulo.length >= 2) pTit += 4;
  pTit = topar(pTit, T.titular);
  const piezas = [];
  if (frases.length) piezas.push('frases: ' + frases.slice(0, 3).join(', '));
  if (/[!¡]/.test(title)) piezas.push('exclamaciones');
  if (mayusTitulo.length >= 2) piezas.push('mayúsculas');
  agregar('titular_sensacionalista', 'Titular sensacionalista',
    piezas.join(' · ') + ` — «${title.slice(0, 70)}${title.length > 70 ? '…' : ''}»`, pTit);

  const excl = cuenta(/!/g, sinCitas);
  agregar('exclamaciones', 'Uso de exclamaciones', `${excl} encontradas`, topar(excl * 3, T.exclamaciones));

  const mayus = tokens.filter((w) => esGrito(w, siglas));
  agregar('mayusculas', 'Palabras en mayúsculas', unicos(mayus).slice(0, 5).join(', '),
    topar(mayus.length * 2.5, T.mayusculas));

  const opin = limpioAutor.match(RE_OPINION) || [];
  agregar('opinion_del_autor', 'Opinión o valoración del autor',
    unicos(opin).slice(0, 5).join(', '), topar((opin.length / base) * 100 * 8, T.opinion));

  const gen = limpioAutor.match(RE_GENERAL) || [];
  agregar('generalizaciones', 'Generalizaciones y absolutos',
    unicos(gen).slice(0, 5).join(', '), topar((gen.length / base) * 100 * 3, T.generalizaciones));

  const vagas = limpio.match(RE_VAGAS) || [];
  agregar('fuentes_vagas', 'Fuentes vagas o anónimas',
    unicos(vagas).slice(0, 4).join(', '), topar(vagas.length * 4, T.fuentesVagas));

  const atrib = cuenta(RE_ATRIB, limpio);
  if (total > 150 && atrib + citas.length === 0) {
    agregar('pocas_fuentes', 'Pocas fuentes citadas',
      'No se detectaron atribuciones («según…», «declaró…») ni citas textuales', T.sinFuentes);
  } else if (atrib + citas.length > 0) {
    const resta = topar(atrib * 2 + citas.length * 2, T.mitigante);
    agregar('atribuye_fuentes', 'Atribuye fuentes o cita textualmente',
      `${atrib} atribuciones, ${citas.length} citas`, -resta);
  }
  

  const score = Math.min(100, Math.max(0, senales.reduce((s, x) => s + x.points, 0)));
  const level = score < CONFIG.umbralMedio ? 'bajo' : score < CONFIG.umbralAlto ? 'medio' : 'alto';

  if (DEBUG) {
    console.log('[VerifAI texto]', title.slice(0, 60),
      JSON.stringify({ score, level, palabras: total, componentes: Object.fromEntries(senales.map((s) => [s.id, s.points])) }));
  }
  
  return { insuficiente: false, score, level, signals: senales };

  
}
export function lexicalHits(oracion, siglas = SIGLAS, esTitulo = false) {
  const propia = oracion.replace(RE_CITAS, ' ');
  const tokens = [...propia.matchAll(/\p{L}+/gu)].map((m) => m[0]);
  const norm = tokens.map(normalizar);
  const evidencias = [];
  const vistas = new Set();
  let peso = 0;

  norm.forEach((t, i) => {
    const fuerte = EMOTIVAS_FUERTES.some((r) => t.startsWith(r));
    const moderada = !fuerte && EMOTIVAS_MODERADAS.some((r) => t.startsWith(r));
    if (!fuerte && !moderada) return;
    if (norm.slice(Math.max(0, i - CONFIG.ventanaNegacion), i).some((p) => NEGADORES.has(p))) return;
    const w = tokens[i].toLowerCase();
    if (vistas.has(w)) return;
    vistas.add(w);
    peso += fuerte ? CONFIG.pesoFuerte : CONFIG.pesoModerado;
    evidencias.push(w);
  });
  for (const m of unicos(normalizar(propia).match(RE_OPINION) || [])) { peso += 1; evidencias.push(m); }
  if (/!/.test(propia)) { peso += 1; evidencias.push('exclamación'); }
  for (const w of unicos(tokens.filter((t) => esGrito(t, siglas)))) { peso += 1; evidencias.push(`${w} (en mayúsculas)`); }
    if (esTitulo) {                                           
    const t = normalizar(propia);
    for (const f of FRASES_TITULAR) if (t.includes(f)) { peso += 1; evidencias.push(`titular: «${f}»`); }
  }
  return { peso: Math.round(peso * 10) / 10, evidencias };
}

export { siglasProbables };

