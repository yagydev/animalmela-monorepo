import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // The access cookie lives 15 min; the refresh cookie up to 30 days. Either one
  // means "has a session" here — the page's AuthProvider refreshes the access
  // token and APIs still verify every request.
  const token =
    request.cookies.get('km_access')?.value ||
    request.cookies.get('km_refresh')?.value ||
    request.cookies.get('token')?.value;
  const { pathname } = request.nextUrl;

  // Protected routes that require authentication
  const protectedRoutes = ['/profile', '/settings', '/dashboard', '/seller', '/admin', '/orders', '/listing/create', '/listing/edit', '/kisaan-ai'];
  
  // Match whole path segments: '/seller' protects '/seller' and '/seller/…', not public pages like '/seller-verification'.
  const isProtectedRoute = protectedRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));

  if (isProtectedRoute && !token) {
    // Redirect to login page if not authenticated
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // If user is authenticated and trying to access login/register, redirect to home
  // Only a live access cookie skips the login page; a refresh-only cookie could be revoked.
  const hasAccess = Boolean(request.cookies.get('km_access')?.value);
  if (hasAccess && (pathname === '/login' || pathname === '/register')) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Skip all Next internals and API so we never touch HMR, RSC, or static chunks.
     * (Previously only _next/static + _next/image; other /_next/* paths are also dev-critical.)
     */
    '/((?!api|_next/|favicon.ico).*)',
  ],
};

