import { defineConfig } from 'vite';

// Entrega un único index.html: código, tipografía y modelo van dentro del archivo.
const enUnArchivo = () => ({
  name: 'en-un-archivo',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    for (const [nombre, f] of Object.entries(bundle)) {
      if (nombre.endsWith('.css')) {
        html.source = html.source.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${f.source}</style>`);
        delete bundle[nombre];
      } else if (f.type === 'chunk') {
        html.source = html.source
          .replace(/<script type="module"[^>]*src[^>]*><\/script>/, '')
          .replace('</body>', () => `<script type="module">${f.code.replaceAll('</script', '<\\/script')}</script></body>`);
        delete bundle[nombre];
      }
    }
  },
});

export default defineConfig({
  base: './',
  assetsInclude: ['**/*.glb'],
  build: { assetsInlineLimit: 40_000_000, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 20_000 },
  plugins: [enUnArchivo()],
});
