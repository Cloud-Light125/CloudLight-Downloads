import { createHash } from 'node:crypto';
import { readIndex } from './runtime.mjs';
import { validateIndex } from './index-schema.mjs';

const index = await readIndex();
const errors = validateIndex(index);
if (errors.length) throw new Error(errors.join('; '));

const ids = (process.env.PROJECT_IDS ?? '').trim().split(/\s+/).filter(Boolean);
if (!ids.length) throw new Error('Specify PROJECT_IDS');

for (const id of new Set(ids)) {
  const release = Object.hasOwn(index.projects, id) ? index.projects[id].releases[0] : undefined;
  if (!release) throw new Error('No published version for ' + id);
  for (const asset of release.assets) {
    const response = await fetch(asset.downloadUrl, { credentials: 'omit', signal: AbortSignal.timeout(180000) });
    if (!response.ok || !response.body) throw new Error(asset.name + ': HTTP ' + response.status);
    const hash = createHash('sha256');
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > asset.size) throw new Error(asset.name + ': response exceeds expected size');
      hash.update(chunk);
    }
    const sha256 = hash.digest('hex');
    if (size !== asset.size || sha256 !== asset.sha256) throw new Error(asset.name + ': size or SHA-256 mismatch');
    console.log(JSON.stringify({ id, version: release.version, name: asset.name, size, sha256, anonymous: 'PASS' }));
  }
}
