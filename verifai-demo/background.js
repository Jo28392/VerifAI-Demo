
import { resaltarOraciones, enfocarOracion, limpiarResaltado } from './content/highlighter.js';

import { classify, warmup } from './engine/ml/ml-client.js';

globalThis.vfWarmup = warmup;
globalThis.vfClassify = classify;

import { extractArticle } from './content/extractor.js';
import { analyze } from './engine/index.js';
import { createErrorResult } from './shared/contract.js';

const COLOR_NIVEL = { bajo: '#2f9e44', medio: '#f59f00', alto: '#e03131' };

async function marcarIcono(tabId, text) {
  try {
    await chrome.action.setBadgeText({ tabId, text: String(text.score) });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: COLOR_NIVEL[text.level] });
    await chrome.action.setBadgeTextColor?.({ tabId, color: '#ffffff' });
    await chrome.action.setTitle({
      tabId,
      title: `VerifAI · alerta ${text.level} (${text.score}/100)`
    });
  } catch (e) { console.warn('VerifAI insignia:', e); }
}

async function limpiarIcono(tabId) {
  try {
    await chrome.action.setBadgeText({ tabId, text: '' });
    await chrome.action.setTitle({ tabId, title: 'Abrir VerifAI' });
  } catch {  }
}

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') limpiarIcono(tabId);
});

const CSS_RESALTADO = `
  ::highlight(verifai-alta)  { background-color: rgba(224, 49, 49, .28); }
  ::highlight(verifai-media) { background-color: rgba(245, 159, 0, .32); }
  ::highlight(verifai-foco)  { background-color: rgba(36, 87, 214, .38); text-decoration: underline; }
`;

async function inyectar(tabId, func, args = []) {
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
    return r?.result ?? null;
  } catch (e) {
    console.warn('VerifAI: no se pudo inyectar en la página', e);
    return null;
  }
}

async function resaltarPagina(tabId, sentences = []) {
  const items = sentences
    .map((s, i) => ({ i, text: s.text, mark: s.mark }))
    .filter((s) => s.mark);

  if (!items.length) { await inyectar(tabId, limpiarResaltado); return; }

  try {
    await chrome.scripting.insertCSS({ target: { tabId }, css: CSS_RESALTADO });
  } catch (e) { console.warn('VerifAI CSS:', e); }

  const r = await inyectar(tabId, resaltarOraciones, [items]);
  console.log('[VerifAI] resaltado en página:', r);
}

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(console.error);

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return;       
  switch (msg?.type) {
    case 'ANALYZE_TAB':
      runAnalysis(msg.tabId).then(sendResponse);
      return true;
    case 'HIGHLIGHT_FOCUS':
      inyectar(msg.tabId, enfocarOracion, [msg.index]).then(sendResponse);
      return true;
    case 'HIGHLIGHT_CLEAR':
      inyectar(msg.tabId, limpiarResaltado).then(sendResponse);
      return true;
  }
});
 

async function runAnalysis(tabId) {
  const startedAt = performance.now();
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId },
      func: extractArticle
    });
    if (!injection?.result) throw new Error('sin resultado');
    const resultado = await analyze(injection.result, startedAt);
    if (resultado.status === 'ok' && resultado.text) {
      await Promise.allSettled([
      marcarIcono(tabId, resultado.text),
      resaltarPagina(tabId, resultado.text.sentences ?? [])
      ]);
      } else {
      await limpiarIcono(tabId);
    }
      return resultado;
  } catch (e) {
    console.error('VerifAI:', e);
    const sinAcceso = /cannot access|extensions gallery|cannot be scripted/i.test(String(e?.message));
    return createErrorResult(
      sinAcceso
        ? 'No tengo acceso a esta pestaña. Comprueba que sea una página web normal (http o https) que haya cargado bien: no sirven las páginas internas del navegador, los archivos abiertos directamente ni las páginas con error de conexión.'
        : 'No pude analizar esta página. Revisa la consola del service worker para ver el motivo.'
    );
    console.error('VerifAI:', e);
    return createErrorResult(
      'No pude leer esta página. Las páginas internas del navegador y algunas tiendas de extensiones no se pueden analizar.'
    );
  }
}
