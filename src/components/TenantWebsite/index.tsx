import config from '@payload-config'
import { getPayload } from 'payload'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import RichText from '@/components/RichText'
import { CMSLink } from '@/components/Link'
import { CallToActionBlock } from '@/blocks/CallToAction/Component'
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
      {doc.body.map((item, index) => {
        if (item.kind === 'richText') {
          // The projection has already validated this native Lexical shape.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          return <RichText key={index} data={item.data as any} enableGutter={false} />
        }
        if (item.kind === 'link') return <CMSLink key={index} type="custom" label={item.data.label} url={item.data.href} newTab={item.data.newTab} />
        // The projection has already validated the native CTA block shape.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return <CallToActionBlock key={index} {...item.data as any} />
      })}
    </article>
  )
}
