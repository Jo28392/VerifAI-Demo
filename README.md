# VerifAI Demo

Extensión para navegadores basados en Chromium (Chrome, Edge, Brave) que ayuda a leer noticias en español con criterio. No dice si una noticia es verdadera o falsa: detecta **señales de alerta** en la redacción del texto y en las imágenes, y muestra la evidencia de cada una.

> Prototipo académico. Los resultados son orientativos, no un veredicto de veracidad.

## Qué hace

- **Texto:** reglas lingüísticas (palabras emotivas, exclamaciones, mayúsculas, titulares llamativos, marcas de opinión, generalizaciones, fuentes vagas y atribución de fuentes) más un modelo de lenguaje local que mide el tono de cada oración. Da un puntaje de 0 a 100 y un nivel de alerta bajo, medio o alto.
- **Imágenes:** análisis de nivel de error (ELA), huella perceptual para detectar reutilización, metadatos y enlaces de búsqueda inversa (Google Lens y TinEye).
- **Panel de Transparencia:** panel lateral con las señales y los puntos que aportan, oraciones destacadas (también resaltadas en la página), resultados por imagen y enlaces para contrastar en Google Noticias y en verificadores de datos.
- **Privacidad:** todo se analiza en el navegador. El modelo va incluido en la extensión y no se envía el contenido de las páginas a ningún servidor.

## Instalación (recomendada)

1. Descarga el archivo `.zip` de la extensión desde la sección [Releases](../../releases) y descomprímelo. Dentro encontrarás la carpeta `verifai-demo`.
2. Abre `chrome://extensions` (en Edge, `edge://extensions`; en Brave, `brave://extensions`).
3. Activa el **Modo desarrollador**.
4. Pulsa **Cargar descomprimida** y selecciona la carpeta `verifai-demo`.
5. Fija el icono de VerifAI en la barra del navegador (icono de puzzle → alfiler).

## Uso

1. Abre una noticia en español.
2. Pulsa el icono de VerifAI para abrir el panel lateral.
3. Pulsa **Analizar esta página**. La primera vez puede tardar unos segundos, porque se carga el modelo.
4. Revisa el nivel de alerta, las señales, las oraciones destacadas, las imágenes y los enlaces para contrastar.

El icono muestra el puntaje sobre un color (verde, naranja o rojo) según el nivel. Pulsar una oración del panel la ubica en la página.

La extensión no funciona en páginas internas del navegador ni en archivos locales, salvo que actives «Permitir acceso a URLs de archivos» en los detalles de la extensión.

## Instalación desde el código fuente

El modelo de lenguaje pesa más de 100 MB y no se guarda en el repositorio, así que hay que obtenerlo con los scripts de `verifai-build`. Necesitas [Node.js](https://nodejs.org) (versión LTS).

```bash
cd verifai-build
npm install
node scripts/copy-vendor.mjs
node scripts/download-model.mjs
```

Después carga la carpeta `verifai-demo` con **Cargar descomprimida**, como en la instalación recomendada. Si prefieres no usar los scripts, también puedes descargar `model_quantized.onnx` desde Releases y colocarlo en `verifai-demo/models/Xenova/distilbert-base-multilingual-cased-sentiments-student/onnx/`, junto con los archivos de configuración del modelo.

## Estructura del repositorio

```
verifai-build/        Scripts para preparar las librerías y el modelo
verifai-demo/         Extensión lista para cargar en el navegador
  background.js       Proceso en segundo plano: orquesta el análisis
  content/            Extracción del artículo de la página
  engine/             Reglas de texto, modelo de lenguaje e imágenes
  shared/             Contrato de datos compartido entre módulos
  sidepanel.*         Panel de Transparencia
  offscreen.*         Documento donde se ejecuta el modelo
  manifest.json       Configuración de la extensión (Manifest V3)
```

## Limitaciones

- No verifica hechos: ofrece enlaces para contrastar con verificadores.
- El modelo mide el tono emocional del texto, no su veracidad.
- Los indicios en imágenes son preliminares y pueden dar falsos positivos, por ejemplo en fotos recomprimidas.
- Solo funciona con noticias en español.
- Las reglas y los umbrales están en fase de calibración con un número reducido de pruebas.

## Créditos

Usa [Transformers.js](https://github.com/huggingface/transformers.js), [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) y un modelo DistilBERT multilingüe de análisis de sentimiento (`Xenova/distilbert-base-multilingual-cased-sentiments-student`). Consulta la licencia de cada proyecto en su página.
