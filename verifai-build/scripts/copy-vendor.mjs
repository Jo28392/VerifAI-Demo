import { readdir, mkdir, copyFile, stat } from 'node:fs/promises';
import path from 'node:path';

const extension = path.resolve(process.argv[2] ?? '../verifai-demo');
const destino = path.join(extension, 'vendor', 'transformers');
const modulos = path.resolve('node_modules');


const origenes = [
  path.join(modulos, '@huggingface', 'transformers', 'dist'),
  path.join(modulos, '@huggingface', 'transformers', 'node_modules', 'onnxruntime-web', 'dist'),
  path.join(modulos, 'onnxruntime-web', 'dist')
];

const PRINCIPAL = 'transformers.web.js';
const esNecesario = (nombre) => nombre === PRINCIPAL || /^ort-wasm.*\.(wasm|mjs)$/.test(nombre);

async function listar(dir) {
  try { return await readdir(dir); } catch { return null; }
}

await mkdir(destino, { recursive: true });
const copiados = new Map();                       
for (const dir of origenes) {
  const nombres = await listar(dir);
  if (!nombres) continue;
  for (const nombre of nombres) {
    if (!esNecesario(nombre) || copiados.has(nombre)) continue;
    await copyFile(path.join(dir, nombre), path.join(destino, nombre));
    copiados.set(nombre, { bytes: (await stat(path.join(destino, nombre))).size, de: path.relative(modulos, dir) });
  }
}

if (!copiados.size) {
  console.error('✗ No encontré ningún archivo. ¿Ejecutaste "npm install --ignore-scripts" en esta carpeta?');
  process.exit(1);
}

console.log(`Copiados ${copiados.size} archivos a ${destino}:\n`);
let totalMB = 0;
for (const [nombre, { bytes, de }] of [...copiados].sort()) {
  totalMB += bytes / 1024 / 1024;
  console.log(`  ${(bytes / 1024 / 1024).toFixed(2).padStart(7)} MB  ${nombre.padEnd(42)} (de ${de})`);
}
console.log(`\n  Total: ${totalMB.toFixed(1)} MB`);

const hayPrincipal = copiados.has(PRINCIPAL);
const hayWasm = [...copiados.keys()].some((n) => n.endsWith('.wasm'));
const hayMjs = [...copiados.keys()].some((n) => n.startsWith('ort-wasm') && n.endsWith('.mjs'));
if (!hayPrincipal) console.warn(`\n⚠ No encontré "${PRINCIPAL}". Mándame esta lista para ajustar la ruta de importación.`);
if (!hayMjs) console.warn('\n⚠ No encontré ningún "ort-wasm*.mjs".');
if (!hayWasm) {
  console.warn('\n⚠ No encontré ningún "ort-wasm*.wasm" en las carpetas habituales.');
  console.warn('  Ejecuta esto en la terminal y mándame el resultado (lista dónde hay archivos .wasm):');
  console.warn('    dir /s /b node_modules\\*.wasm');
}
if (hayPrincipal && hayWasm && hayMjs) console.log('\n✓ Listo.');