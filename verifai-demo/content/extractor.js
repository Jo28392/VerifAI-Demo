
export function extractArticle() {
  const contenedor = document.querySelector('article') || document.body;
  const title = document.querySelector('h1')?.innerText?.trim() || document.title;

  const text = [...contenedor.querySelectorAll('p')]
    .map(p => p.innerText.trim())
    .filter(t => t.length > 40)
    .join('\n')
    .slice(0, 30000);

  const images = [...new Set(
    [...contenedor.querySelectorAll('img')]
      .filter(i => i.naturalWidth >= 300 && i.naturalHeight >= 150)
      .map(i => i.currentSrc || i.src)
      .filter(src => src.startsWith('http'))
  )].slice(0, 8);

  return { title, text, images, hostname: location.hostname };
}