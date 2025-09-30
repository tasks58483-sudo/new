import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const ADMIN_API_KEY = process.env.ADMIN_API_KEY;
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

// Public routes that don't need auth
const publicRoutes = ['/login', '/register', '/display', '/api/health'];

// API routes that need API key (for ESP32)
const apiKeyRoutes = ['/api/rfid-scan', '/api/health'];

// Dashboard routes that need JWT auth
const protectedRoutes = ['/dashboard', '/members', '/devices', '/logs', '/analytics', '/settings'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public routes
  if (publicRoutes.some(route => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Check API key for ESP32 endpoints
  if (apiKeyRoutes.some(route => pathname === route)) {
    const apiKey = request.headers.get('x-api-key');
    
    if (!apiKey || apiKey !== ADMIN_API_KEY) {
      return NextResponse.json(
        { error: 'Unauthorized - Invalid API key' },
        { status: 401 }
      );
    }
    
    return NextResponse.next();
  }

  // Check JWT for dashboard routes
  if (protectedRoutes.some(route => pathname.startsWith(route))) {
    const token = request.cookies.get('auth_token')?.value;

    if (!token) {
      return NextResponse.redirect(new URL('/login', request.url));
    }

    try {
      const verified = await jwtVerify(token, JWT_SECRET);
      
      // Add user info to headers for API routes
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set('x-user-id', String(verified.payload.userId));
      requestHeaders.set('x-user-role', String(verified.payload.role));

      return NextResponse.next({
        request: {
          headers: requestHeaders,
        },
      });
    } catch (error) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  // Check API key for device control
  if (pathname.startsWith('/api/device-control')) {
    const apiKey = request.headers.get('x-api-key');
    const token = request.cookies.get('auth_token')?.value;

    // Allow either API key or valid JWT
    if (apiKey && apiKey === ADMIN_API_KEY) {
      return NextResponse.next();
    }

    if (token) {
      try {
        await jwtVerify(token, JWT_SECRET);
        return NextResponse.next();
      } catch (error) {
        // Invalid token, continue to return 401
      }
    }

    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico (favicon file)
     * - public files (public folder)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\..*|public).*)',
  ],
};