import { NextResponse, type NextRequest } from 'next/server';
import { canAccessRoute, ERP_ROLE_COOKIE, normalizeErpRole } from '@/lib/rbac';

const PUBLIC_PATHS = ['/login', '/unauthorized', '/verify', '/favicon.ico'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Next.js internal assets, API routes & public pages allow karein
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
  ) {
    return NextResponse.next();
  }

  // 2. Active ERP role cookie check karein
  const rawRoleCookie = request.cookies.get(ERP_ROLE_COOKIE)?.value;

  if (!rawRoleCookie || !rawRoleCookie.trim()) {
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/') {
      loginUrl.searchParams.set('redirectTo', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // 3. Role normalize karke route permission check karein
  const role = normalizeErpRole(rawRoleCookie);
  if (!canAccessRoute(role, pathname)) {
    return NextResponse.redirect(new URL('/unauthorized', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};