import { classify } from './ml/ml-client.js';
import { splitSentences } from './ml/sentences.js';
import { lexicalHits, siglasProbables, levelFromScore, RULES_VERSION } from './text-rules.js';

const ML_MAX_PUNTOS = 15;    
const UMBRAL_ORACION = 0.75;  
const PESO_MIN_REGLAS = 1;    
const FRACCION_TOPE = 0.4;    
const MIN_CARGADAS = 2;       
const TIMEOUT_MS = 10000;     
const NOMBRE_MODELO = 'distilbert-multilingual-sentiments';

const conTimeout = (promesa, ms) => {
  let t;
  const limite = new Promise((_, rej) => {
    t = setTimeout(() => rej(new Error('timeout del modelo')), ms);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(t));
};


export function soloReglas(reglas) {
  return {
    engine: RULES_VERSION,
    score: reglas.score,
    level: reglas.level,
    signals: reglas.signals,
    sentences: [],
    ml: null,
    mlError: null
  };
}

export async function analizarTextoCombinado({ title, text }, reglas) {
  const { oraciones, total } = splitSentences(title, text);
  const siglas = siglasProbables(`${title} ${text}`);

  const sentences = oraciones.map((o) => {
    const { peso, evidencias } = lexicalHits(o.text, siglas, o.isTitle);
    return {
      text: o.text,
      isTitle: o.isTitle,
      negative: null,
      rules: peso >= PESO_MIN_REGLAS ? evidencias : [],   
      mark: null
    };
  });

  let ml = null;
  let mlError = null;
  try {
    const t0 = performance.now();
    const probs = await conTimeout(classify(sentences.map((s) => s.text)), TIMEOUT_MS);
    sentences.forEach((s, i) => {
      const n = probs[i]?.negative;
      s.negative = typeof n === 'number' ? Number(n.toFixed(3)) : null;
    });
    ml = {
      model: NOMBRE_MODELO,
      analyzed: sentences.length,
      total,
      intense: 0,     
      flagged: 0,    
      ms: Math.round(performance.now() - t0)
    };
  } catch (e) {
    mlError = String(e?.message ?? e);
    console.warn('VerifAI: modelo no disponible, solo reglas:', e);
  }

  for (const s of sentences) {
    const intensa = s.negative !== null && s.negative >= UMBRAL_ORACION;
    s.mark = s.rules.length === 0 ? null : (intensa ? 'alta' : 'media');
    if (ml && intensa) ml.intense++;
    if (ml && s.mark === 'alta') ml.flagged++;
  }

  const signals = [...reglas.signals];
  let pts = 0;
  if (ml && ml.flagged >= MIN_CARGADAS) {
    const fraccion = ml.flagged / ml.analyzed;
    pts = Math.round(Math.min(1, fraccion / FRACCION_TOPE) * ML_MAX_PUNTOS);
    signals.push({
      id: 'tono_negativo_modelo',
      label: 'Tono muy negativo con lenguaje cargado (modelo de lenguaje)',
      detail: `${ml.flagged} de ${ml.analyzed} oraciones: tono muy negativo y, además, palabras o recursos cargados`,
      points: pts
    });
  } else if (ml && ml.intense >= MIN_CARGADAS) {
    signals.push({
      id: 'tono_negativo_modelo',
      label: 'Tono negativo (modelo de lenguaje)',
      detail: `${ml.intense} de ${ml.analyzed} oraciones con tono muy negativo, pero sin palabras ni recursos cargados: puede deberse al tema y no al lenguaje. No suma.`,
      points: 0
    });
  }

  const score = Math.min(100, reglas.score + pts);
  return {
    engine: ml ? `${RULES_VERSION}+ml` : RULES_VERSION,
    score,
    level: levelFromScore(score),
    signals,
    sentences,
    ml,
    mlError
  };
}
