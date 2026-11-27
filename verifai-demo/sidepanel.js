
import { IMAGE_HISTORY_KEY } from './shared/contract.js';
const $ = (id) => document.getElementById(id);

const COLORES = { bajo: '#2f9e44', medio: '#f59f00', alto: '#e03131' };
const FRASES = {
  bajo:  'Lenguaje mayormente neutral.',
  medio: 'Hay señales de lenguaje cargado.',
  alto:  'Muchas señales de sensacionalismo o carga emotiva.'
};

$('analizar').addEventListener('click', onAnalizar);

const reiniciar = () => {
  $('resultado').hidden = true;
  $('estado').hidden = false;
  $('estado').textContent = 'La página cambió. Pulsa «Analizar» para revisarla.';
};
chrome.tabs.onActivated.addListener(reiniciar);
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (tab.active && info.status === 'loading') reiniciar();
});

async function onAnalizar() {
  const boton = $('analizar');
  boton.disabled = true;
  boton.textContent = 'Analizando…';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No hay pestaña activa.');
    const resultado = await chrome.runtime.sendMessage({ type: 'ANALYZE_TAB', tabId: tab.id });
    render(resultado);
  } catch (e) {
    render({ status: 'error', message: 'Ocurrió un error inesperado. Inténtalo de nuevo.' });
  } finally {
    boton.disabled = false;
    boton.textContent = 'Analizar esta página';
  }
}

function render(r) {  
  if (r.status !== 'ok') {
    $('resultado').hidden = true;
    $('estado').hidden = false;
    $('estado').textContent = r.message;
    return;
  }

  $('estado').hidden = true;
  $('resultado').hidden = false;
  $('pagina').textContent = `${r.page.hostname} · analizado en ${r.meta.durationMs} ms`;

  
  $('nivel').textContent = `Nivel de alerta: ${r.text.level.toUpperCase()} (${r.text.score}/100)`;
  $('relleno').style.width = r.text.score + '%';
  $('relleno').style.background = COLORES[r.text.level];
  $('frase').textContent = FRASES[r.text.level];

  const senales = $('senales');
  senales.replaceChildren();
  if (r.text.signals.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No se detectaron señales relevantes.';
    senales.appendChild(li);
  }
  for (const s of r.text.signals) {
    const li = document.createElement('li');
    const negrita = document.createElement('strong');
    negrita.textContent = `${s.label} (${s.points > 0 ? '+' : ''}${s.points}): `;
    //negrita.textContent = s.label + ': ';
    li.append(negrita, document.createTextNode(s.detail));
    senales.appendChild(li);
  }
    //nuevooo
    renderOraciones(r.text);


    renderImagenes(r.images);
  
  
  const enlaces = $('enlaces');
  enlaces.replaceChildren();
  for (const l of r.contrastLinks) {
    if (!l.url.startsWith('https://')) continue;
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = l.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = l.label;
    li.appendChild(a);
    enlaces.appendChild(li);
  }

 
  function renderOraciones(t) {
  const cont = $('lista-oraciones');
  cont.replaceChildren();

  const todas = t.sentences ?? [];
  const marcadas = todas
    .map((s, i) => ({ ...s, i }))               
    .filter((s) => s.mark)
    .sort((a, b) =>
      (b.mark === 'alta') - (a.mark === 'alta') || (b.negative ?? 0) - (a.negative ?? 0))
    .slice(0, 5);

  if (t.ml) {
    $('oraciones-info').textContent =
      `El modelo revisó ${t.ml.analyzed} de ${t.ml.total} oraciones (${t.ml.ms} ms). ` +
      (marcadas.length ? 'Pulsa una oración para ubicarla en la página:' : 'Ninguna destaca.');
  } else {
    $('oraciones-info').textContent = marcadas.length
      ? 'Pulsa una oración para ubicarla en la página:'
      : 'El modelo no estuvo disponible; solo se aplicaron las reglas.';
  }

  for (const s of marcadas) {
    const div = document.createElement('div');
    div.className = 'oracion clic ' + s.mark;
    div.title = 'Clic para ubicarla en la página';
    div.textContent = (s.isTitle ? '[Titular] ' : '') + s.text;

    const motivos = [];
    if (s.negative !== null && s.negative >= 0.75) {
      motivos.push(`tono negativo ${Math.round(s.negative * 100)} %`);
    }
    motivos.push(...s.rules);
    const small = document.createElement('small');
    small.textContent = motivos.join(' · ');
    div.appendChild(small);

    div.addEventListener('click', async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) {
        chrome.runtime.sendMessage({ type: 'HIGHLIGHT_FOCUS', tabId: tab.id, index: s.i });
      }
    });

    cont.appendChild(div);
  }
}
  function renderImagenes(imagenes) {
  const cont = $('lista-imagenes');
  cont.replaceChildren();

  const conIndicios = imagenes.filter((i) => i.flags.length).length;
  $('imagenes').textContent = imagenes.length
    ? `${imagenes.length} imagen(es) revisada(s), ${conIndicios} con indicios para revisar. Son indicios preliminares, no una prueba de manipulación.`
    : 'No se detectaron imágenes relevantes.';

  for (const img of imagenes) {
    const item = document.createElement('div');
    item.className = 'img-item';

    const miniatura = document.createElement('img');
    miniatura.src = img.src;
    miniatura.alt = '';
    miniatura.loading = 'lazy';
    miniatura.referrerPolicy = 'no-referrer';
    miniatura.onerror = () => miniatura.remove();

    const info = document.createElement('div');
    const linea = (texto, clase) => {
      const p = document.createElement('p');
      p.textContent = texto;
      if (clase) p.className = clase;
      info.appendChild(p);
    };

    img.flags.forEach((f) => linea('⚠ ' + f, 'alerta'));
    img.notes.forEach((n) => linea(n, 'nota-item'));
    if (img.status === 'analizada' && !img.flags.length && !img.notes.length) {
      linea('Sin indicios detectados.', 'nota-item');
    }

    for (const l of img.links) {
      if (!l.url.startsWith('https://')) continue;
      const p = document.createElement('p');
      const a = document.createElement('a');
      a.href = l.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = l.label;
      p.appendChild(a);
      info.appendChild(p);
    }

    item.append(miniatura, info);
    cont.appendChild(item);
  }
}

$('borrar-historial').addEventListener('click', async () => {
  const boton = $('borrar-historial');
  await chrome.storage.local.remove(IMAGE_HISTORY_KEY);
  boton.textContent = 'Historial borrado ✓';
  setTimeout(() => { boton.textContent = 'Borrar historial de imágenes'; }, 2000);
});

$('quitar-resaltado').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) await chrome.runtime.sendMessage({ type: 'HIGHLIGHT_CLEAR', tabId: tab.id });
});

  
} 