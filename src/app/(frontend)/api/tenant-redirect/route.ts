import config from '@payload-config'
import { getPayload } from 'payload'
import { redirectForHost } from '@/tenancy/publicPages'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const payload = await getPayload({ config })
  const target = await redirectForHost(payload, request.headers.get('host'), new URL(request.url).searchParams.get('from'))
  const headers = { 'Cache-Control': 'private, no-store' }
  return target ? new Response(null, { status: 307, headers: { ...headers, Location: target } }) :
    Response.json({ error: 'Not found' }, { status: 404, headers })
}
