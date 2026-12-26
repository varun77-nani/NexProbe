import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  return {
    plugins: [react()],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('@firebase') || id.includes('firebase')) return 'firebase';
            if (id.includes('react') || id.includes('scheduler')) return 'react';
          },
        },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: (env.VITE_API_PROXY_TARGET || 'http://localhost:5000').replace('://localhost:', '://127.0.0.1:'),
          changeOrigin: true,
        },
      },
    },
  };
});
