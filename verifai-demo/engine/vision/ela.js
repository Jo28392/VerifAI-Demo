const LADO_MAX = 1536;      
const CALIDAD = 0.9;        
const BLOQUE = 32;          
const FACTOR = 2.5;         
const SUMA_MIN = 1;         
const MIN_GRUPO = 6;        
const MAX_FRACCION = 0.4;   

function mayorGrupo(calientes, cols, filas) {
  const visto = new Uint8Array(calientes.length);
  let mejor = 0;
  for (let s = 0; s < calientes.length; s++) {
    if (!calientes[s] || visto[s]) continue;
    let tam = 0;
    const pila = [s];
    visto[s] = 1;
    while (pila.length) {
      const p = pila.pop();
      tam++;
      const x = p % cols, y = (p / cols) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= filas) continue;
        const q = ny * cols + nx;
        if (calientes[q] && !visto[q]) { visto[q] = 1; pila.push(q); }
      }
    }
    mejor = Math.max(mejor, tam);
  }
  return mejor;
}

export async function runELA(bitmap) {
  const cw = Math.min(bitmap.width, LADO_MAX) & ~15;
  const ch = Math.min(bitmap.height, LADO_MAX) & ~15;
  if (cw < 128 || ch < 128) return null;                   
  const sx = ((bitmap.width - cw) >> 1) & ~15;
  const sy = ((bitmap.height - ch) >> 1) & ~15;
  const cobertura = (cw * ch) / (bitmap.width * bitmap.height);   

  const c1 = new OffscreenCanvas(cw, ch);
  const x1 = c1.getContext('2d', { willReadFrequently: true });
  x1.drawImage(bitmap, sx, sy, cw, ch, 0, 0, cw, ch);
  const a = x1.getImageData(0, 0, cw, ch).data;

  const blob = await c1.convertToBlob({ type: 'image/jpeg', quality: CALIDAD });
  const bmp2 = await createImageBitmap(blob, { imageOrientation: 'none' });
  const x2 = new OffscreenCanvas(cw, ch).getContext('2d', { willReadFrequently: true });
  x2.drawImage(bmp2, 0, 0);
  bmp2.close();
  const b = x2.getImageData(0, 0, cw, ch).data;

  const cols = Math.floor(cw / BLOQUE);
  const filas = Math.floor(ch / BLOQUE);
  const medias = new Float32Array(cols * filas);
  for (let ty = 0; ty < filas; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      let suma = 0;
      for (let y = ty * BLOQUE; y < (ty + 1) * BLOQUE; y++) {
        let i = (y * cw + tx * BLOQUE) * 4;
        for (let x = 0; x < BLOQUE; x++, i += 4) {
          suma += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
        }
      }
      medias[ty * cols + tx] = suma / (BLOQUE * BLOQUE * 3);
    }
  }

  const orden = Float32Array.from(medias).sort();
  const mediana = orden[orden.length >> 1];
  const umbral = Math.max(mediana * FACTOR, mediana + SUMA_MIN);
  const calientes = Uint8Array.from(medias, (m) => (m > umbral ? 1 : 0));
  const grupo = mayorGrupo(calientes, cols, filas);
  const total = cols * filas;
  const minimo = Math.max(MIN_GRUPO, Math.round(total * 0.01));

    return {
   
    cobertura: Number(cobertura.toFixed(2)),
    suspicious: grupo >= minimo && grupo / total <= MAX_FRACCION,
    grupo, minimo, total,
    umbral: Number(umbral.toFixed(2)),
    maximo: Number(Math.max(...medias).toFixed(2)),
    mediana: Number(mediana.toFixed(2)),
    recortada: bitmap.width > LADO_MAX || bitmap.height > LADO_MAX,
    fraccion: Number((grupo / total).toFixed(3))
  };
}