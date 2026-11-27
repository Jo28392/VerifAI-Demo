import { readJpegMetadata } from './metadata.js';
import { computeDHash, hammingDistance } from './phash.js';
import { runELA } from './ela.js';
import { IMAGE_HISTORY_KEY } from '../../shared/contract.js';

const MAX_BYTES = 8 * 1024 * 1024;     
const TIMEOUT_MS = 8000;
const CONCURRENCIA = 3;                
const MAX_HISTORIAL = 300;
const DISTANCIA_PARECIDA = 6;          
const DEBUG = true;
const EDITORES = /photoshop|gimp|lightroom|affinity|pixelmator|snapseed|canva|picsart|facetune/i;

function esJpeg(buf) {
  if (buf.byteLength < 4) return false;
  const b = new Uint8Array(buf, 0, 3);
  return b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF;
}

function enlacesImagen(src) {
  const u = encodeURIComponent(src);
  return [
    { label: 'Buscar origen en Google Lens', url: 'https://lens.google.com/uploadbyurl?url=' + u },
    { label: 'Buscar en TinEye', url: 'https://tineye.com/search?url=' + u }
  ];
}
function explicarFallo(e) {
  if (e?.name === 'AbortError') return 'La descarga tardó demasiado.';
  if (String(e?.message).startsWith('HTTP')) return `El servidor respondió con error (${e.message}).`;
  if (e instanceof TypeError) return 'No se pudo descargar la imagen (el servidor no responde o la bloquea).';
  return 'La imagen se descargó, pero no se pudo procesar.';
}

async function analizarImagen(src) {
  const r = { src, status: 'analizada', hash: null, flags: [], notes: [], links: enlacesImagen(src) };
  const omitida = (nota) => ({ ...r, status: 'omitida', notes: [nota] });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(src, { signal: ctrl.signal, credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    if (Number(res.headers.get('content-length')) > MAX_BYTES) {
      return omitida('Imagen demasiado grande para el análisis ligero.');
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return omitida('Imagen demasiado grande para el análisis ligero.');

    const jpeg = esJpeg(buf);
    const bitmap = await createImageBitmap(new Blob([buf]), { imageOrientation: 'none' });
    try {
      r.hash = computeDHash(bitmap);

      if (jpeg) {
        const { software } = readJpegMetadata(buf);
        if (software && EDITORES.test(software)) {
          r.notes.push(`Los metadatos mencionan edición con «${software}». Es habitual en fotografía periodística; solo informativo.`);
        }
        const ela = await runELA(bitmap);
        if (DEBUG) console.log('[VerifAI ELA]', src.split('?')[0].split('/').pop(), res.headers.get('content-type'), JSON.stringify(ela));
        if (ela?.suspicious) {
          r.flags.push('Zona con nivel de error de compresión distinto al resto (indicio débil: revisar a mano).');
        }
        if (ela?.recortada) {
          r.notes.push(`Imagen grande: el análisis de compresión cubrió solo el ${Math.round(ela.cobertura * 100)} % central de la imagen.`);
        }
        
      } else {
        r.notes.push('Formato sin análisis de compresión (solo se hace en JPEG).');
      }
    } finally {
      bitmap.close();
    }
    return r;
  } catch (e) {
   console.warn('[VerifAI] No se pudo analizar la imagen:', src, e);
    return { ...r, status: 'error', notes: [explicarFallo(e)] };
  } finally {
    clearTimeout(timer);
  }
}

async function mapLimit(items, limite, fn) {
  const salida = new Array(items.length);
  let siguiente = 0;
  const trabajadores = Array.from({ length: Math.min(limite, items.length) }, async () => {
    while (siguiente < items.length) {
      const i = siguiente++;
      salida[i] = await fn(items[i]);
    }
  });
  await Promise.all(trabajadores);
  return salida;
}

async function cargarHistorial() {
  try {
    const datos = await chrome.storage.local.get(IMAGE_HISTORY_KEY);
    return Array.isArray(datos[IMAGE_HISTORY_KEY]) ? datos[IMAGE_HISTORY_KEY] : [];
  } catch {
    return [];
  }
}

/** @returns {Promise<import('../../shared/contract.js').ImageAnalysis[]>} */
export async function analyzeImages(srcs, hostname) {
  if (!srcs.length) return [];
  const historial = await cargarHistorial();
  const resultados = await mapLimit(srcs, CONCURRENCIA, analizarImagen);

  for (const r of resultados) {
    if (!r.hash) continue;
    const previa = historial.find((h) => {
  if (h.host === hostname) return false;
  const d = hammingDistance(h.hash, r.hash);
  if (DEBUG && d <= 20) console.log('[VerifAI dHash] distancia', d, '|', r.src.split('?')[0].split('/').pop(), 'frente a', h.host);
  return d <= DISTANCIA_PARECIDA;
});
    
    if (previa) {
      r.notes.push(`Imagen igual o muy parecida a una vista antes en ${previa.host}. Puede ser una foto de agencia o una imagen reutilizada: conviene contrastar.`);
    }
  }

  const nuevas = resultados
    .filter((r) => r.hash && !historial.some((h) => h.host === hostname && h.hash === r.hash))
    .map((r) => ({ hash: r.hash, host: hostname, t: Date.now() }));
  try {
    await chrome.storage.local.set({
      [IMAGE_HISTORY_KEY]: [...historial, ...nuevas].slice(-MAX_HISTORIAL)
    });
  } catch { }

  return resultados;
}