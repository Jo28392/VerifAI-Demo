
function reducir(origen, ancho, alto) {
  const canvas = new OffscreenCanvas(ancho, alto);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(origen, 0, 0, ancho, alto);
  return { canvas, ctx };
}

export function computeDHash(bitmap) {
  const intermedia = reducir(bitmap, 64, 64);
  const { ctx } = reducir(intermedia.canvas, 9, 8);
  const px = ctx.getImageData(0, 0, 9, 8).data;
  const gris = (i) => 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];

  let bits = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      bits += gris(y * 9 + x) > gris(y * 9 + x + 1) ? '1' : '0';
    }
  }
  let hex = '';
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;                                              
}

export function hammingDistance(a, b) {
  let x = BigInt('0x' + a) ^ BigInt('0x' + b);
  let n = 0;
  while (x) { n += Number(x & 1n); x >>= 1n; }
  return n;
}