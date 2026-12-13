import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  AUTH_UNAVAILABLE_MESSAGE,
  isProduction,
  isSupabaseConfigured,
} from '@/lib/supabase/config';
import { hardenCookieOptions } from '@/lib/supabase/cookie-options';

// Public pages stay public in every configuration.
const PUBLIC_PAGES = [
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/pricing',
  '/privacy',
  '/terms',
  '/about',
  '/return-policy',
  '/developers',
];

function unavailableJson() {
  return new NextResponse(
    JSON.stringify({ success: false, data: null, error: AUTH_UNAVAILABLE_MESSAGE }),
    { status: 503, headers: { 'Content-Type': 'application/json' } }
  );
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isApiRoute = pathname.startsWith('/api');
  const isStaticFile = pathname.includes('.') || pathname.startsWith('/_next');
  const isPublicPage = PUBLIC_PAGES.includes(pathname);

  // ------------------------------------------------------------------
  // Backend not configured.
  //
  // Local development keeps the demo posture (mock data, local stores).
  // Production FAILS CLOSED: protected pages go to the sign-in page and
  // API routes refuse plainly. An unconfigured production deployment
  // must never silently serve the app as if accounts worked.
  // ------------------------------------------------------------------
  if (!isSupabaseConfigured()) {
    if (!isProduction()) {
      return NextResponse.next();
    }

    if (isApiRoute) {
      // The OAuth callback only exchanges a code and redirects; let it
      // through so it can land on the sign-in page with an error state.
      if (pathname === '/api/auth/callback') {
        return NextResponse.next();
      }
      return unavailableJson();
    }

    if (!isStaticFile && !isPublicPage) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  }

  // ------------------------------------------------------------------
  // Backend configured: real session handling.
  // ------------------------------------------------------------------
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: any[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, hardenCookieOptions(options))
          );
        },
      },
    }
  );

  // Check user session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 1. CSRF Protection for mutating API requests. The public developer
  // API (/api/v1) is exempt: it authenticates with a bearer API key,
  // never cookies, so cross-origin calls are its whole point.
  if (isApiRoute && !pathname.startsWith('/api/v1') && request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'OPTIONS') {
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (origin) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return new NextResponse(
            JSON.stringify({ success: false, error: 'CSRF Shield: Request blocked due to origin mismatch.' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
          );
        }
      } catch (err) {
        return new NextResponse(
          JSON.stringify({ success: false, error: 'CSRF Shield: Invalid request origin.' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }
  }

  // 2. Developer/internal APIs always require a verified session — in
  // every configuration. They carry internal routing and key metadata
  // that must never be readable by anonymous callers.
  if (isApiRoute && pathname.startsWith('/api/developer') && !user) {
    return new NextResponse(
      JSON.stringify({ success: false, data: null, error: 'Unauthorized' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // 3. Protect non-public pages (Default Deny)
  if (!isApiRoute && !isStaticFile && !isPublicPage && !user) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  // 4. Redirect authenticated users away from auth pages
  if ((pathname === '/login' || pathname === '/register') && user) {
    const url = request.nextUrl.clone();
    url.pathname = '/overview';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - Images / svg files
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
