const { spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const cert = process.env.BIDLIFY_HTTPS_CERT;
const key = process.env.BIDLIFY_HTTPS_KEY;
if (!cert || !key || !existsSync(cert) || !existsSync(key)) {
  console.error('Set BIDLIFY_HTTPS_CERT and BIDLIFY_HTTPS_KEY to existing localhost PEM files outside the repository. See docs/frontend-backend-integration.md.');
  process.exit(1);
}
const cli = require.resolve('@angular/cli/bin/ng.js');
const result = spawnSync(process.execPath, [cli, 'serve', '--host', 'localhost', '--port', '4200', '--ssl', '--ssl-cert', cert, '--ssl-key', key], { stdio: 'inherit' });
process.exit(result.status ?? 1);
