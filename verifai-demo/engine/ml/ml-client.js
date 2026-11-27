
const PAGINA = 'offscreen.html';
let creando = null;

async function asegurarOffscreen() {
  const url = chrome.runtime.getURL(PAGINA);
  const abiertos = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [url]
  });
  if (abiertos.length) return;

  creando ??= chrome.offscreen.createDocument({
    url: PAGINA,
    reasons: ['WORKERS'],
    justification: 'Ejecutar localmente el modelo de lenguaje (Transformers.js) que analiza el tono del texto'
  }).finally(() => { creando = null; });
  await creando;
}

async function pedir(mensaje) {
  await asegurarOffscreen();
  let ultimoError = null;
  for (let intento = 0; intento < 5; intento++) {
    try {
      const r = await chrome.runtime.sendMessage({ target: 'offscreen', ...mensaje });
      if (r) {
        if (!r.ok) throw Object.assign(new Error(r.error || 'El modelo devolvió un error'), { delModelo: true });
        return r;
      }
      ultimoError = new Error('el mensaje llegó pero nadie respondió');
    } catch (e) {
      if (e.delModelo) throw e;               
      ultimoError = e;                        
    }
    await new Promise((ok) => setTimeout(ok, 300));
  }
  console.warn('[VerifAI ML] Sin respuesta del documento offscreen. Último error:', ultimoError);
  throw new Error(
    `El documento offscreen no respondió (${ultimoError?.message ?? 'sin detalle'}). ` +
    'Abre chrome://inspect/#other, pulsa "inspect" en offscreen.html y revisa su consola.'
  );
}

export const warmup = () => pedir({ type: 'ML_WARMUP' });

export async function classify(textos) {
  const r = await pedir({ type: 'ML_CLASSIFY', textos });
  return r.resultados;
}