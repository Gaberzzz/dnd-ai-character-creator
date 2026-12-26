import type { Config } from '@react-router/dev/config';
import { vercelPreset } from '@vercel/react-router/vite';

export default {
  // Server-side render by default, to enable SPA mode set this to `false`
  ssr: true,
  // On Vercel, let the preset lay out the server build as Vercel functions. Elsewhere keep the
  // plain build/server/index.js that `pnpm start` serves.
  presets: process.env.VERCEL ? [vercelPreset()] : [],
} satisfies Config;
