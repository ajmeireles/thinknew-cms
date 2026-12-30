import assert from 'node:assert/strict'

const worker = 'thinknew-cms-dev'
const candidate = '4eeb6228-8f20-47a4-97ca-04442d8954f4'
const placeholder = '2ca62399-7962-4b6b-b159-79540366f6b6'
const revision = '36585c3889f34544d8fbb5437e3f6a9f64500289'
const deployment = '208fd0e6-a1c8-4697-802e-1a18971472a9'
const expectedBindings = [
  'ASSETS:assets',
  'CRON_SECRET:secret_text',
  'DATABASE_URL:secret_text',
  'NEXT_PUBLIC_SERVER_URL:plain_text',
  'PAYLOAD_SECRET:secret_text',
  'PREVIEW_SECRET:secret_text',
  'R2:r2_bucket',
  'THINKNEW_ALLOW_DEMO_SEED:plain_text',
]

function verify({service, deployments, versions, settings, subdomain}) {
  const script = service?.default_environment?.script
  assert.ok(service?.id === worker && script?.id === worker && script?.last_deployed_from === 'wrangler' && script?.has_assets === true, 'Unexpected DEV service')
  const active = deployments?.deployments?.[0]
  assert.ok(active?.id === deployment && active.versions?.length === 1 && active.versions[0].version_id === candidate && active.versions[0].percentage === 100, 'Unexpected active DEV deployment')
  const items = versions?.items
  assert.ok(items?.length === 2 && items[0].id === candidate && items[0].annotations?.['workers/message'] === revision && items[1].id === placeholder, 'Unexpected DEV version history')
  assert.ok(Array.isArray(settings?.bindings), 'Missing DEV bindings')
  assert.deepEqual(settings.bindings.map(b => b.name + ':' + b.type).sort(), expectedBindings, 'Unexpected DEV bindings')
  assert.ok(subdomain?.enabled === false && subdomain?.previews_enabled === false, 'DEV public exposure must remain disabled')
}

function fixture() {
  return {
    "service": {
      "id": "thinknew-cms-dev",
      "default_environment": {
        "script": {
          "id": "thinknew-cms-dev",
          "last_deployed_from": "wrangler",
          "has_assets": true
        }
      }
    },
    "deployments": {
      "deployments": [
        {
          "id": "208fd0e6-a1c8-4697-802e-1a18971472a9",
          "versions": [
            {
              "version_id": "4eeb6228-8f20-47a4-97ca-04442d8954f4",
              "percentage": 100
            }
          ]
        },
        {
          "id": "1d995e73-c085-419d-a1d3-3b72ed6b6640",
          "versions": [
            {
              "version_id": "2ca62399-7962-4b6b-b159-79540366f6b6",
              "percentage": 100
            }
          ]
        },
        {
          "id": "01326c8d-5f08-4dad-b35f-3833303fe553",
          "versions": [
            {
              "version_id": "4eeb6228-8f20-47a4-97ca-04442d8954f4",
              "percentage": 100
            }
          ]
        },
        {
          "id": "17d401f2-ee02-4594-8c46-c325f7d47f50",
          "versions": [
            {
              "version_id": "2ca62399-7962-4b6b-b159-79540366f6b6",
              "percentage": 100
            }
          ]
        }
      ]
    },
    "versions": {
      "items": [
        {
          "id": "4eeb6228-8f20-47a4-97ca-04442d8954f4",
          "number": 2,
          "annotations": {
            "workers/message": "36585c3889f34544d8fbb5437e3f6a9f64500289",
            "workers/triggered_by": "version_upload"
          }
        },
        {
          "id": "2ca62399-7962-4b6b-b159-79540366f6b6",
          "number": 1,
          "annotations": {
            "workers/triggered_by": "upload"
          }
        }
      ]
    },
    "settings": {
      "bindings": [
        {
          "name": "ASSETS",
          "type": "assets"
        },
        {
          "name": "CRON_SECRET",
          "type": "secret_text"
        },
        {
          "name": "DATABASE_URL",
          "type": "secret_text"
        },
        {
          "name": "NEXT_PUBLIC_SERVER_URL",
          "type": "plain_text"
        },
        {
          "name": "PAYLOAD_SECRET",
          "type": "secret_text"
        },
        {
          "name": "PREVIEW_SECRET",
          "type": "secret_text"
        },
        {
          "name": "R2",
          "type": "r2_bucket"
        },
        {
          "name": "THINKNEW_ALLOW_DEMO_SEED",
          "type": "plain_text"
        }
      ]
    },
    "subdomain": {
      "enabled": false,
      "previews_enabled": false
    }
  }
}
function selfTest() {
  verify(fixture())
  for (const change of [
    f => { f.service.id = 'other-worker' },
    f => { f.service.default_environment.script.last_deployed_from = 'api' },
    f => { f.service.default_environment.script.has_assets = false },
    f => { f.deployments.deployments[0].id = 'different' },
    f => { f.deployments.deployments[0].versions[0].percentage = 50 },
    f => { f.deployments.deployments[0].versions[0].version_id = placeholder },
    f => { f.versions.items.push({id: 'unexpected'}) },
    f => { f.versions.items[0].annotations['workers/message'] = 'unexpected' },
    f => { f.settings.bindings.push({name: 'UNEXPECTED',type: 'secret_text'}) },
    f => { f.settings.bindings[0].type = 'plain_text' },
    f => { f.subdomain.enabled = true },
    f => { f.subdomain.previews_enabled = true },
    f => { delete f.settings },
  ]) {
    const f = fixture()
    change(f)
    assert.throws(() => verify(f))
  }
  console.log('DEV baseline guard: positive and 13 negative fixtures PASS')
}

async function hosted() {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID
  const token = process.env.CLOUDFLARE_API_TOKEN
  if (!account || !/^[a-f0-9]{32}$/i.test(account) || !token) throw new Error('Missing or invalid Cloudflare credential configuration')
  const base = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/workers/'
  const path = 'scripts/' + worker + '/'
  async function get(suffix) {
    const response = await fetch(base + suffix, {headers: {Authorization: 'Bearer ' + token}, redirect: 'error', signal: AbortSignal.timeout(15000)})
    if (!response.ok) throw new Error('DEV baseline read failed: HTTP ' + response.status)
    const body = await response.json()
    if (body.success !== true || !body.result) throw new Error('DEV baseline response invalid')
    return body.result
  }
  const [service, deployments, versions, settings, subdomain] = await Promise.all([
    get('services/' + worker), get(path + 'deployments'), get(path + 'versions'), get(path + 'settings'), get(path + 'subdomain'),
  ])
  verify({service, deployments, versions, settings, subdomain})
  console.log('DEV baseline guard PASS: expected CI #57 candidate, exact version history/binding names and types, 100% current version, public previews disabled')
}

if (process.argv[2] === '--self-test') selfTest()
else if (process.argv[2] === '--hosted') {
  try { await hosted() } catch {
    // Never print provider bodies, request details, secret values or stack traces.
    console.error('DEV baseline guard failed; stop and inspect provider state read-only.')
    process.exitCode = 1
  }
} else { console.error('Explicit baseline guard mode required'); process.exitCode = 1 }
