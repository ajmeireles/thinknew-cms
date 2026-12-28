import * as migration_20261228_154501_initial_cloudflare from './20261228_154501_initial_cloudflare';

export const migrations = [
  {
    up: migration_20261228_154501_initial_cloudflare.up,
    down: migration_20261228_154501_initial_cloudflare.down,
    name: '20261228_154501_initial_cloudflare'
  },
];
