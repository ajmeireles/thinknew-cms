import config from '@payload-config'
import { getPayload } from 'payload'
import { publishedPageForHost } from '@/tenancy/publicPages'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config })
  const page = await publishedPageForHost(payload, request.headers.get('host'), slug)
  return Response.json(page ?? { error: 'Not found' }, {
    status: page ? 200 : 404,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
