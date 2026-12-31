import { TenantWebsite } from '@/components/TenantWebsite'

export const dynamic = 'force-dynamic'

export default function Home() {
  return <TenantWebsite collection="pages" slug="home" />
}
