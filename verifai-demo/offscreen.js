
import { pipeline, env } from './vendor/transformers/transformers.js';

const MODELO = 'Xenova/distilbert-base-multilingual-cased-sentiments-student';

env.allowRemoteModels = false;              
env.allowLocalModels = true;
env.localModelPath = chrome.runtime.getURL('models/');
env.useBrowserCache = false;                 
if ('useWasmCache' in env) env.useWasmCache = false;
if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.wasmPaths = chrome.runtime.getURL('vendor/transformers/');
  env.backends.onnx.wasm.numThreads = 1;     
}

let cargando = null;
function cargarModelo() {
  cargando ??= pipeline('text-classification', MODELO, { dtype: 'q8', device: 'wasm' })
    .catch((e) => { cargando = null; throw e; });
  return cargando;
}

async function clasificar(textos) {
  const clf = await cargarModelo();
  const t0 = performance.now();
  const salida = await clf(textos, { top_k: 3 });
  const filas = Array.isArray(salida[0]) ? salida : salida.map((x) => [x]);   
  return {
    resultados: filas.map((fila) =>
      Object.fromEntries(fila.map((s) => [String(s.label).toLowerCase(), Number(s.score.toFixed(4))]))
    ),
    ms: Math.round(performance.now() - t0)
  };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.target !== 'offscreen' || sender.id !== chrome.runtime.id) return;

  const responder = (promesa) => {
    promesa.then(
      (datos) => sendResponse({ ok: true, ...datos }),
      (e) => {
        console.error('[VerifAI ML]', e);
        sendResponse({ ok: false, error: String(e?.message ?? e) });
      }
    );
    return true;                             
  };

  if (msg.type === 'ML_WARMUP') {
    const t0 = performance.now();
    return responder(cargarModelo().then(() => ({ ms: Math.round(performance.now() - t0) })));
  }
  if (msg.type === 'ML_CLASSIFY') {
    return responder(clasificar(msg.textos));
  }
});

console.log('[VerifAI offscreen] listo y escuchando');  