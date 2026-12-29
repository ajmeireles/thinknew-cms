import assert from 'node:assert/strict'

const worker = 'thinknew-cms-dev'
const baseline = '2ca62399-7962-4b6b-b159-79540366f6b6'
const deployment = '17d401f2-ee02-4594-8c46-c325f7d47f50'

function verify({service, deployments, versions, settings, subdomain}) {
  const script = service?.default_environment?.script
  assert.ok(service?.id === worker && script?.id === worker && script?.last_deployed_from === 'api' && script?.has_assets === false, 'Unexpected API-created DEV service')
  const active = deployments?.deployments
  assert.ok(active?.length === 1 && active[0].id === deployment && active[0].versions?.length === 1 && active[0].versions[0].version_id === baseline && active[0].versions[0].percentage === 100, 'Unexpected active DEV deployment')
  assert.ok(versions?.items?.length === 1 && versions.items[0].id === baseline, 'Unexpected DEV version history')
  assert.ok(Array.isArray(settings?.bindings) && settings.bindings.length === 0, 'Unexpected existing DEV bindings')
  assert.ok(subdomain?.enabled === false && subdomain?.previews_enabled === false, 'DEV public exposure must remain disabled')
}

function fixture() {
  return {
    service: {id: worker, default_environment: {script: {id: worker, last_deployed_from: 'api', has_assets: false}}},
    deployments: {deployments: [{id: deployment, versions: [{version_id: baseline, percentage: 100}]}]},
    versions: {items: [{id: baseline}]},
    settings: {bindings: []},
    subdomain: {enabled: false, previews_enabled: false},
  }
}
function selfTest() {
  verify(fixture())
  for (const change of [
    f => { f.service.id = 'other-worker' },
    f => { f.service.default_environment.script.last_deployed_from = 'wrangler' },
    f => { f.service.default_environment.script.has_assets = true },
    f => { f.deployments.deployments[0].id = 'different' },
    f => { f.deployments.deployments[0].versions[0].percentage = 50 },
    f => { f.versions.items.push({id: 'unexpected'}) },
    f => { f.settings.bindings.push({type: 'secret_text'}) },
    f => { f.subdomain.enabled = true },
    f => { f.subdomain.previews_enabled = true },
    f => { delete f.settings },
  ]) {
    const f = fixture()
    change(f)
    assert.throws(() => verify(f))
  }
  console.log('DEV baseline guard: positive and 10 negative fixtures PASS')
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
  console.log('DEV baseline guard PASS: expected placeholder, zero bindings, 100% current version, public previews disabled')
}

if (process.argv[2] === '--self-test') selfTest()
else if (process.argv[2] === '--hosted') {
  try { await hosted() } catch {
    // Never print provider bodies, request details, secret values or stack traces.
    console.error('DEV baseline guard failed; stop and inspect provider state read-only.')
    process.exitCode = 1
  }
} else { console.error('Explicit baseline guard mode required'); process.exitCode = 1 }
