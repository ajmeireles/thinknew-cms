export type PreviewSearchParams = { path: string; previewSecret: string }

// Preview authorization needs its own tenant/host gate. No draft cookies in this candidate.
export async function GET() {
  return new Response('Preview is not qualified', { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
}
