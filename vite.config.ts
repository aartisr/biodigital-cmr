import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import { emidecLocalDatasetPlugin } from './vitePlugins/emidecLocalDatasetPlugin';
import { discovery } from './scripts/discoverability.config.mjs';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'discovery-origin',
        transformIndexHtml(html: string) {
          return html.replaceAll('https://bdcmr.ai-aarti.com/', `${new URL(discovery.origin).origin}/`);
        },
      },
      emidecLocalDatasetPlugin(path.resolve(__dirname, 'examples/mi-research/emidec-dataset-1.0.1')),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      sourcemap: false,
      rollupOptions: {
        input: {
          app: path.resolve(__dirname, 'index.html'),
          research: path.resolve(__dirname, 'research.html'),
          researchImaging: path.resolve(__dirname, 'research-imaging.html'),
        },
        output: {
          manualChunks(id) {
            if (id.includes('/node_modules/react/')
              || id.includes('/node_modules/react-dom/')
              || id.includes('/node_modules/scheduler/')) return 'react-vendor';
            if (id.includes('/node_modules/recharts/')) return 'recharts';
            if (id.includes('/node_modules/d3-')) return 'd3';
            if (id.includes('/node_modules/katex/')) return 'math';
          },
        },
      },
    },
    server: {
      // Optional switch for constrained development environments.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when HMR is explicitly disabled.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
