import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig, type Plugin } from 'vite'

/** Mete el código y los estilos dentro del HTML: el artefacto es una sola página. */
const singlePage = (): Plugin => ({
  name: 'una-sola-pagina',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html']
    if (page?.type !== 'asset') throw new Error('Falta index.html')
    let html = String(page.source)
      .replace(/\s*<script type="module"[^>]*><\/script>/g, '')
      .replace(/\s*<link rel="(manifest|icon|apple-touch-icon|modulepreload)"[^>]*>/g, '')
      .replace(/\s*<link rel="stylesheet"[^>]*href="\.\/assets[^>]*>/g, '')
    for (const [name, file] of Object.entries(bundle)) {
      if (name === 'index.html') continue
      if (file.type === 'chunk') {
        const code = file.code.replaceAll('</script', '<\\/script')
        html = html.replace('</body>', () => `<script type="module">\n${code}</script>\n  </body>`)
      } else if (name.endsWith('.css')) {
        html = html.replace('</head>', () => `<style>\n${file.source}</style>\n  </head>`)
      }
      delete bundle[name]
    }
    page.source = html
  },
})

export default defineConfig(({ mode }) =>
  mode === 'artifact'
    ? {
        base: './',
        publicDir: false,
        plugins: [singlePage()],
        build: { outDir: 'dist-artifact', minify: false, cssMinify: false, modulePreload: false },
      }
    : {
        base: './',
        // El micrófono solo funciona con HTTPS, también al abrir la página desde la
        // tablet en la red local. El certificado es autofirmado: el navegador avisa.
        plugins: [basicSsl()],
        build: { rollupOptions: { input: ['index.html', 'prueba-microfono.html'] } },
      },
)
