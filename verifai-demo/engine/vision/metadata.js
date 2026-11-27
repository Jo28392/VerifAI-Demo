
function texto(v, pos, largo) {
  const fin = Math.min(pos + largo, v.byteLength);
  let s = '';
  for (let i = pos; i < fin; i++) s += String.fromCharCode(v.getUint8(i));
  return s;
}

function leerSoftware(v, tiff) {
  try {
    const little = v.getUint16(tiff) === 0x4949;          
    const u16 = (p) => v.getUint16(p, little);
    const u32 = (p) => v.getUint32(p, little);
    if (u16(tiff + 2) !== 42) return null;                 

    const ifd = tiff + u32(tiff + 4);
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      const tag = u16(e), tipo = u16(e + 2), cuenta = u32(e + 4);
      if (tag === 0x0131 && tipo === 2) {                  
        const pos = cuenta <= 4 ? e + 8 : tiff + u32(e + 8);
        return texto(v, pos, Math.min(cuenta, 64)).replace(/\0+$/, '').trim() || null;
      }
    }
  } catch {
    
  }
  return null;
}

export function readJpegMetadata(buffer) {
  const v = new DataView(buffer);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return { software: null };

  let o = 2;
  while (o + 4 < v.byteLength) {
    if (v.getUint8(o) !== 0xFF) break;
    const marcador = v.getUint8(o + 1);
    if (marcador === 0xDA || marcador === 0xD9) break;     
    const largo = v.getUint16(o + 2);
    if (largo < 2) break;
    if (marcador === 0xE1 && texto(v, o + 4, 4) === 'Exif') {
      return { software: leerSoftware(v, o + 10) };        
    }
    o += 2 + largo;
  }
  return { software: null };
}