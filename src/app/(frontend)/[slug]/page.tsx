import { TenantWebsite } from '@/components/TenantWebsite'

export const dynamic = 'force-dynamic'

export default async function Page({ params }: { params: Promise<{ slug?: string }> }) {
  const { slug = 'home' } = await params
  return <TenantWebsite collection="pages" slug={slug} />
}
