import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { canAccessRoute } from '@/lib/rbac';
import { SESSION_COOKIE_NAME, clearCookieHeaders, verifySession } from '@/lib/session';

// Pages anyone can open without logging in
const PUBLIC_PATHS = ['/login', '/unauthorized'];
const PUBLIC_PREFIXES = ['/verify/'];
// APIs anyone can call (they do their own checks)
const PUBLIC_API_PREFIXES = ['/api/auth/', '/api/public/'];

function clearAndRedirect(req: NextRequest, to: string) {
  const res = NextResponse.redirect(new URL(to, req.url));
  clearCookieHeaders().forEach((c) => res.headers.append('Set-Cookie', c));
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith('/_next') || (pathname.includes('.') && !pathname.startsWith('/api'))) {
    return NextResponse.next();
  }

  // ---------- API routes ----------
  if (pathname.startsWith('/api')) {
    if (PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p))) return NextResponse.next();
    const session = await verifySession(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Login required. Please sign in again.' }, { status: 401 });
    }
    return NextResponse.next(); // each API checks its own allowed roles
  }

  // ---------- Pages ----------
  const isPublic =
    PUBLIC_PATHS.includes(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));

  // Only the server-signed cookie counts. The plain `erp_role` cookie is for menus only.
  const session = await verifySession(req.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    if (isPublic) return NextResponse.next();
    return clearAndRedirect(req, '/login');
  }

  if (pathname === '/login') {
    return NextResponse.redirect(new URL('/', req.url));
  }

  if (!isPublic && !canAccessRoute(session.role, pathname)) {
    return NextResponse.redirect(new URL('/unauthorized', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
