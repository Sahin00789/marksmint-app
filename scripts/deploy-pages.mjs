import { spawnSync } from 'node:child_process';

/**
 * Deploy the built Vite app to an existing Cloudflare Pages project.
 *
 * The project name is required because guessing it would silently create a
 * brand-new Pages project instead of updating the one you already use.
 */
const projectName = process.env.CLOUDFLARE_PAGES_PROJECT;

if (!projectName) {
  console.error('CLOUDFLARE_PAGES_PROJECT is not set. Example:');
  console.error('  $env:CLOUDFLARE_PAGES_PROJECT="marksmint-app"; npm run deploy:pages');
  process.exit(1);
}

const npmCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const result = spawnSync(
  npmCommand,
  [
    'wrangler',
    'pages',
    'deploy',
    'dist',
    '--project-name',
    projectName,
    '--branch',
    'main',
  ],
  { stdio: 'inherit', shell: process.platform === 'win32' },
);

process.exit(result.status ?? 1);
