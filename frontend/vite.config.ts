import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';

function resolveBuildMetadata(mode: string) {
  let gitSha = process.env.RENDER_GIT_COMMIT?.slice(0, 7) || process.env.GITHUB_SHA?.slice(0, 7) || '';
  if (!gitSha) {
    try {
      gitSha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
        .toString()
        .trim();
    } catch {
      gitSha = 'local';
    }
  }
  return {
    sha: gitSha || 'local',
    builtAt: new Date().toISOString(),
    mode,
  };
}

function emitVersionManifestPlugin(meta: { sha: string; builtAt: string; mode: string }): Plugin {
  return {
    name: 'ctk-emit-version-manifest',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(meta, null, 2),
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isPullRequest = process.env.IS_PULL_REQUEST === 'true';
  const buildMeta = resolveBuildMetadata(mode);

  return {
    base: process.env.VITE_BASE_PATH || './',
    plugins: [react(), emitVersionManifestPlugin(buildMeta)],
    define: {
      __CTK_BUILD_SHA__: JSON.stringify(buildMeta.sha),
      __CTK_BUILD_TIME__: JSON.stringify(buildMeta.builtAt),
      ...(isPullRequest
        ? {
            'import.meta.env.VITE_DEMO_MODE': JSON.stringify('true'),
            'import.meta.env.VITE_API_URL': JSON.stringify(''),
          }
        : {}),
    },
    server: {
      port: 3000,
      strictPort: true,
      open: false,
      proxy: {
        '/api': {
          target: 'http://localhost:4001',
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-icons': ['lucide-react'],
            'theory-data': ['./src/data/officialTheoryQuestionBank.json'],
            'theory-data-common': ['./src/data/commonTheoryQuestionBank.json'],
          },
        },
      },
    },
  };
});
