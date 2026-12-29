import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { hardenCookieOptions } from '@/lib/supabase/cookie-options';
import {
  PASSWORD_RESET_GUIDANCE,
  PASSWORD_RESET_REQUIRED_CODE,
  isPasswordResetRequired,
} from '@/lib/security/password-reset';

// Public pages list
const PUBLIC_PAGES = ['/', '/login', '/register', '/privacy', '/terms', '/about', '/return-policy', '/forgot-password', '/reset-password'];
// Auth endpoints stay reachable when the account backend is
// unconfigured so they can return their own neutral 503 (and so a
// MySQL-only deployment can still verify credentials). Every other
// API fails closed in production.
const PUBLIC_API_ROUTES = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/callback',
  '/api/auth/logout',
  '/api/auth/forgot-password',
];

const isSupabaseConfigured = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return Boolean(url && url.trim() !== '' && !url.includes('your-project'));
};

// Content-Security-Policy with a per-request nonce (audit 2026-12-29:
// remove 'unsafe-inline' where feasible).
//
// - script-src: nonce + 'strict-dynamic', no 'unsafe-inline'. Next
//   stamps the nonce on its framework/bundle/inline scripts during
//   server rendering; the root layout forces dynamic rendering so
//   every page can carry one. 'unsafe-eval' is development-only
//   (React debug stack reconstruction); production never gets it.
// - style-src / style-src-elem: nonce + the Google Fonts stylesheet
//   host, no 'unsafe-inline'. The one inline <style> block the app
//   had (invoice print rules) moved to globals.css.
// - style-src-attr keeps 'unsafe-inline': React style props and
//   framer-motion write style="" attributes, and CSP nonces/hashes
//   cannot cover attributes. This is the one remaining
//   'unsafe-inline', narrowed to attributes only; it cannot execute
//   script. Removing it would require rewriting every inline style
//   in the app to classes.
// - script-src-attr 'none': no inline event-handler attributes.
// - Everything else host-scoped to what main actually loads:
//   Unsplash images (image page), Mixkit preview video (viral-reels
//   page), Google Fonts, and the account backend (https + wss).
function buildContentSecurityPolicy(nonce: string): string {
  const isDev = process.env.NODE_ENV === 'development';
  const supabaseOrigin = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '').origin;
    } catch {
      return '';
    }
  })();
  const supabaseWs = supabaseOrigin.replace(/^https:/, 'wss:');
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    "script-src-attr 'none'",
    `style-src 'self' 'nonce-${nonce}' https://fonts.googleapis.com${isDev ? " 'unsafe-inline'" : ''}`,
    `style-src-elem 'self' 'nonce-${nonce}' https://fonts.googleapis.com${isDev ? " 'unsafe-inline'" : ''}`,
    "style-src-attr 'unsafe-inline'",
    `img-src 'self' data: blob: https://images.unsplash.com ${supabaseOrigin}`.trim(),
    `media-src 'self' blob: https://assets.mixkit.co ${supabaseOrigin}`.trim(),
    `connect-src 'self' ${supabaseOrigin} ${supabaseWs}`.trim(),
    "font-src 'self' data: https://fonts.gstatic.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

// API responses are JSON, never documents: lock them right down.
const API_CONTENT_SECURITY_POLICY =
  "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

function csrfBlocked(request: NextRequest): NextResponse | null {
  const pathname = request.nextUrl.pathname;
  const isApiRoute = pathname.startsWith('/api');
  if (
    isApiRoute &&
    request.method !== 'GET' &&
    request.method !== 'HEAD' &&
    request.method !== 'OPTIONS'
  ) {
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (origin) {
      try {
        if (new URL(origin).host !== host) {
          return new NextResponse(
            JSON.stringify({ success: false, error: 'Request blocked due to origin mismatch.' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
          );
        }
      } catch {
        return new NextResponse(
          JSON.stringify({ success: false, error: 'Invalid request origin.' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }
  }
  return null;
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isApiRoute = pathname.startsWith('/api');
  const isStaticFile = pathname.includes('.') || pathname.startsWith('/_next');
  const isPublicPage = PUBLIC_PAGES.includes(pathname);

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const contentSecurityPolicy = isApiRoute
    ? API_CONTENT_SECURITY_POLICY
    : buildContentSecurityPolicy(nonce);

  const withCsp = (response: NextResponse): NextResponse => {
    response.headers.set('Content-Security-Policy', contentSecurityPolicy);
    return response;
  };
  // Next reads the nonce from the request CSP header during rendering.
  const makeNext = (): NextResponse => {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('Content-Security-Policy', contentSecurityPolicy);
    return withCsp(NextResponse.next({ request: { headers: requestHeaders } }));
  };

  // 1. CSRF protection for mutating API requests (always, configured or not)
  const blocked = csrfBlocked(request);
  if (blocked) return withCsp(blocked);

  if (!isSupabaseConfigured()) {
    // Fail closed in production: without a session backend there is
    // no verified user, so protected pages go to /login and APIs
    // return 503. Public pages stay public. Development keeps the
    // old pass-through so local work without env still runs.
    if (process.env.NODE_ENV === 'production' && !isStaticFile) {
      if (isApiRoute && !PUBLIC_API_ROUTES.includes(pathname)) {
        return withCsp(
          new NextResponse(
            JSON.stringify({
              success: false,
              data: null,
              error: 'This service is temporarily unavailable.',
            }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (!isApiRoute && !isPublicPage) {
        const url = request.nextUrl.clone();
        url.pathname = '/login';
        url.search = '';
        return withCsp(NextResponse.redirect(url));
      }
    }
    return makeNext();
  }

  let supabaseResponse = makeNext();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = makeNext();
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

  // 1b. A flagged account must set a new password before anything
  // else, however its session was obtained (existing session, OAuth
  // callback or recovery link). Only the reset pages and the reset
  // endpoints stay reachable; other APIs refuse and protected or
  // auth pages go to /reset-password. Public pages stay public.
  if (user && isPasswordResetRequired(user.app_metadata) && !isStaticFile) {
    const allowedApis = [
      '/api/auth/complete-password-reset',
      '/api/auth/forgot-password',
      '/api/auth/callback',
      '/api/auth/logout',
    ];
    if (isApiRoute && !allowedApis.includes(pathname)) {
      return withCsp(
        new NextResponse(
          JSON.stringify({
            success: false,
            data: null,
            code: PASSWORD_RESET_REQUIRED_CODE,
            error: PASSWORD_RESET_GUIDANCE,
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        )
      );
    }
    if (
      !isApiRoute &&
      pathname !== '/reset-password' &&
      pathname !== '/forgot-password' &&
      (!isPublicPage || pathname === '/login' || pathname === '/register')
    ) {
      const url = request.nextUrl.clone();
      url.pathname = '/reset-password';
      url.search = '';
      return withCsp(NextResponse.redirect(url));
    }
  }

  // 2. Protect non-public pages (Default Deny)
  if (!isApiRoute && !isStaticFile && !isPublicPage && !user) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return withCsp(NextResponse.redirect(url));
  }

  // 3. Redirect authenticated users away from auth pages
  if ((pathname === '/login' || pathname === '/register') && user) {
    const url = request.nextUrl.clone();
    url.pathname = '/overview';
    return withCsp(NextResponse.redirect(url));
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
