import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { canAccessRoute, normalizeErpRole } from '@/lib/rbac';

const PUBLIC_PATHS = ['/login', '/unauthorized'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Static files aur API routes ko allow karein
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const roleCookie = req.cookies.get('erp_role')?.value;

  // 1. Agar user logged in nahi hai -> seedha /login par bhejein (No Direct Dashboard!)
  if (!roleCookie) {
    if (PUBLIC_PATHS.includes(pathname)) {
      return NextResponse.next();
    }
    const loginUrl = new URL('/login', req.url);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Agar logged-in user /login khole -> uske department home par bhejein
  if (pathname === '/login') {
    return NextResponse.redirect(new URL('/', req.url));
  }

  // 3. Department Role Check: Kya is role ko is page ki permission hai?
  const userRole = normalizeErpRole(roleCookie);
  if (!PUBLIC_PATHS.includes(pathname) && !canAccessRoute(userRole, pathname)) {
    return NextResponse.redirect(new URL('/unauthorized', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
