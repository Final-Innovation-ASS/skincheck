// Builds the no-install preview: /preview/index.html, style.css and script.js.
import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  plugins: [
    react(),
    // The logo is inlined so the page needs no other files.
    { name: 'inline-logo', enforce: 'pre', transform: (code, id) => (id.endsWith('Layout.jsx') ? code.replace('src="/favicon.svg"', 'src={logo}').replace(/^/, "import logo from '../../public/favicon.svg?inline';\n") : null) },
    { name: 'copy-html', closeBundle: () => copyFileSync(path('./preview-src/index.html'), path('../preview/index.html')) },
  ],
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: path('../preview'), emptyOutDir: true, assetsInlineLimit: 1e7,
    // One classic script: browsers block module scripts on pages opened from a file.
    lib: { entry: path('./preview-src/main.jsx'), formats: ['iife'], name: 'SkinCheck', fileName: () => 'script.js', cssFileName: 'style' },
  },
});
