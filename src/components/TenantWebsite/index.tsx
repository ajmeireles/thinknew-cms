import config from '@payload-config'
import { getPayload } from 'payload'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import RichText from '@/components/RichText'
import { publishedWebsiteForHost, redirectForHost } from '@/tenancy/publicPages'

export async function TenantWebsite({ slug, collection }: { slug: string; collection: 'pages' | 'posts' }) {
  const host = (await headers()).get('host')
  const payload = await getPayload({ config })
  const from = collection === 'posts' ? '/posts/' + slug : '/' + slug
  const destination = await redirectForHost(payload, host, from)
  if (destination) redirect(destination)
  const doc = await publishedWebsiteForHost(payload, host, slug, collection)
  if (!doc) notFound()
  return (
    <article className="container pt-16 pb-24">
      <h1 className="text-4xl font-semibold mb-8">{doc.title}</h1>
      {doc.body.map((data, index) => <RichText key={index} data={data} enableGutter={false} />)}
    </article>
  )
}
