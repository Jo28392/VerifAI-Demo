import { analyzeText } from './text-rules.js';
import { analyzeImages } from './vision/index.js';
import { analizarTextoCombinado, soloReglas } from './text-combined.js';
import { createResult } from '../shared/contract.js';

const VERIFICADORES = ['maldita.es', 'newtral.es', 'chequeado.com'];

function buildContrastLinks(title) {
  const q = title.trim().slice(0, 120);
  if (!q) return [];
  const sitios = VERIFICADORES.map((d) => `site:${d}`).join(' OR ');
  return [
    {
      label: 'Buscar este tema en Google Noticias',
      url: 'https://news.google.com/search?q=' + encodeURIComponent(q)
    },
    {
      label: 'Buscar en verificadores de datos',
      url: 'https://www.google.com/search?q=' + encodeURIComponent(`${q} (${sitios})`)
    }
  ];
}

/** @returns {Promise<import('../shared/contract.js').AnalysisResult>} */
export async function analyze(page, startedAt = performance.now()) {
  const reglas = analyzeText({ title: page.title, text: page.text });

  const base = {
    page: { title: page.title, hostname: page.hostname },
    contrastLinks: buildContrastLinks(page.title)
  };
  const meta = () => ({
    analyzedAt: new Date().toISOString(),
    durationMs: Math.round(performance.now() - startedAt)
  });

  if (reglas.insuficiente) {
    return createResult({
      ...base, images: [], status: 'insuficiente', meta: meta(),
      message: 'No encontré suficiente texto para analizar. Abre un artículo de noticias e inténtalo de nuevo.'
    });
  }

  const [imgRes, textRes] = await Promise.allSettled([
    analyzeImages(page.images, page.hostname),
    analizarTextoCombinado({ title: page.title, text: page.text }, reglas)
  ]);

  const images = imgRes.status === 'fulfilled' ? imgRes.value : [];
  if (imgRes.status === 'rejected') console.error('VerifAI imágenes:', imgRes.reason);

  const text = textRes.status === 'fulfilled' ? textRes.value : soloReglas(reglas);
  if (textRes.status === 'rejected') console.error('VerifAI texto:', textRes.reason);

  return createResult({ ...base, images, meta: meta(), text });
}
