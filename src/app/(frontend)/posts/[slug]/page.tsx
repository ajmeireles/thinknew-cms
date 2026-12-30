import { TenantWebsite } from '@/components/TenantWebsite'

export const dynamic = 'force-dynamic'

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <TenantWebsite collection="posts" slug={slug} />
}
