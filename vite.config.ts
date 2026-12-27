import path from 'path';
import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig(({ mode }) => {
  // Vite keeps .env values out of process.env. Copy the server-only OpenRouter key over so
  // `pnpm dev` picks it up from a local .env file. Hosts like Vercel set it directly.
  const env = loadEnv(mode, process.cwd(), '');
  if (env.OPENROUTER_API_KEY && !process.env.OPENROUTER_API_KEY) {
    process.env.OPENROUTER_API_KEY = env.OPENROUTER_API_KEY;
  }

  return {
    base: '/',
    plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
    // Pre-bundle these up front. Otherwise Vite finds them during the first page load,
    // re-optimizes, and that first load on a fresh clone fails with "Invalid hook call".
    optimizeDeps: {
      include: ['lucide-react', 'pdf-lib'],
    },
    server: {
      cors: true,
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
      fs: {
        allow: [
          // Allow serving from the worktree itself
          '.',
          // Allow serving from the main repo's node_modules
          path.resolve(__dirname, '../../../'),
        ],
      },
    },
  };
});
