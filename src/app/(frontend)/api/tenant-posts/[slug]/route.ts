import config from '@payload-config'
import { getPayload } from 'payload'
import { publishedContentForHost } from '@/tenancy/publicPages'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config })
  const post = await publishedContentForHost(payload, request.headers.get('host'), slug, 'posts')
  return Response.json(post ?? { error: 'Not found' }, {
    status: post ? 200 : 404,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
