import { mkdir, stat, rename, open, rm } from 'node:fs/promises';
import path from 'node:path';

const REPO = 'Xenova/distilbert-base-multilingual-cased-sentiments-student';
const BASE = process.env.HF_BASE ?? 'https://huggingface.co';
const ARCHIVOS = [
  'config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'special_tokens_map.json',
  'vocab.txt',
  'onnx/model_quantized.onnx'
];

const extension = path.resolve(process.argv[2] ?? '../verifai-demo');
const carpeta = path.join(extension, 'models', ...REPO.split('/'));

async function descargar(url, destino, etiqueta) {
  const res = await fetch(url);
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`respuesta HTTP ${res.status}\n  ${url}`);
  }
  const total = Number(res.headers.get('content-length')) || 0;
  const temporal = destino + '.part';
  const archivo = await open(temporal, 'w');
  let recibidos = 0, ultimo = -1;
  try {
    const lector = res.body.getReader();
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      await archivo.write(value);
      recibidos += value.length;
      const pct = total ? Math.floor((recibidos / total) * 20) * 5 : -1;     
      if (total && pct !== ultimo) {
        ultimo = pct;
        process.stdout.write(`\r↓ ${etiqueta}  ${pct}%  (${(recibidos / 1024 / 1024).toFixed(1)} MB)   `);
      }
    }
  } catch (e) {
    await archivo.close();
    await rm(temporal, { force: true });
    throw e;
  }
  await archivo.close();
  if (total && recibidos !== total) {
    await rm(temporal, { force: true });
    throw new Error(`descarga incompleta (${recibidos} de ${total} bytes)`);
  }
  await rename(temporal, destino);
  return recibidos;
}

let fallos = 0;
for (const rel of ARCHIVOS) {
  const destino = path.join(carpeta, ...rel.split('/'));
  await mkdir(path.dirname(destino), { recursive: true });

  try {
    const s = await stat(destino);
    if (s.size > 0) { console.log(`= ya existe  ${rel}`); continue; }
  } catch {  }

  try {
    const bytes = await descargar(`${BASE}/${REPO}/resolve/main/${rel}`, destino, rel);
    console.log(`\r✓ ${rel}  ${(bytes / 1024 / 1024).toFixed(2)} MB                    `);
  } catch (e) {
    console.error(`\r✗ ${rel}: ${e.cause?.code ?? e.message}`);
    fallos++;
  }
}

if (fallos) {
  console.error(`\n${fallos} archivo(s) fallaron. Revisa tu conexión y vuelve a ejecutar: los ya descargados se conservan.`);
  process.exit(1);
}
console.log(`\n✓ Modelo listo en ${carpeta}`);