import config from '@payload-config'
import { getPayload } from 'payload'
import { navigationForHost } from '@/tenancy/publicPages'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const payload = await getPayload({ config })
  const navigation = await navigationForHost(payload, request.headers.get('host'))
  return Response.json(navigation ?? { error: 'Not found' }, {
    status: navigation ? 200 : 404,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
