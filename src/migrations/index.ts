import * as migration_20261228_154501_initial_cloudflare from './20261228_154501_initial_cloudflare';
import * as migration_20261230_224052_tenant_website_candidate from './20261230_224052_tenant_website_candidate';

export const migrations = [
  {
    up: migration_20261228_154501_initial_cloudflare.up,
    down: migration_20261228_154501_initial_cloudflare.down,
    name: '20261228_154501_initial_cloudflare'
  },
  {
    up: migration_20261230_224052_tenant_website_candidate.up,
    down: migration_20261230_224052_tenant_website_candidate.down,
    name: '20261230_224052_tenant_website_candidate'
  },
];
