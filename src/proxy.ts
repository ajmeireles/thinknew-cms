import { NextResponse, type NextRequest } from 'next/server'

// Disposable candidate: explicitly bound the public Website route surface.
// Do not allow old sitemap/search/seed/preview endpoints to bypass tenant resolution.
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname
  if (path === '/admin' || path.startsWith('/admin/') || path.startsWith('/api/') ||
      path.startsWith('/_next/') || path === '/favicon.ico' || path === '/favicon.svg') return NextResponse.next()
  const headers = { 'Cache-Control': 'private, no-store' }
  if (path === '/next/preview') return new NextResponse('Preview is not qualified', { status: 403, headers })
  if (path === '/search' || path === '/posts') return new NextResponse('Not found', { status: 404, headers })
  if (path === '/next/seed') return new NextResponse('Not found', { status: 404, headers })
  if (path === '/' || /^\/(?:posts\/)?[A-Za-z0-9_-]+$/.test(path)) {
    const response = NextResponse.next()
    response.headers.set('Cache-Control', headers['Cache-Control'])
    return response
  }
  return new NextResponse('Not found', { status: 404, headers })
}
