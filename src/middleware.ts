import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const isDev = process.env.NODE_ENV === "development";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Allow static and internal Next.js assets
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const isAuthRoute = pathname === "/login" || pathname === "/signup";

  // 2. Demo role cookie ONLY allowed in local development (never in production)
  if (isDev) {
    const demoRole = request.cookies.get("demo_role")?.value;

    if (demoRole === "admin") {
      if (isAuthRoute || pathname.startsWith("/dashboard")) {
        return NextResponse.redirect(new URL("/admin", request.url));
      }
      return NextResponse.next();
    }

    if (demoRole === "student") {
      if (isAuthRoute || pathname.startsWith("/admin")) {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
      return NextResponse.next();
    }
  }

  const isProtectedAdmin = pathname.startsWith("/admin");
  const isProtectedStudent = pathname.startsWith("/dashboard");

  // Fast-check: Does request have an active Supabase session cookie?
  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.value);

  // Fast-path 1: Unauthenticated request to protected route -> instant redirect, 0ms latency
  if ((isProtectedAdmin || isProtectedStudent) && !hasSupabaseCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Fast-path 2: Public route (e.g. landing page "/") without session cookie -> instant response, 0ms latency
  if (!isAuthRoute && !isProtectedAdmin && !isProtectedStudent && !hasSupabaseCookie) {
    return NextResponse.next();
  }

  // 3. Update Supabase session only when session cookies actually exist
  const { response, user } = await updateSession(request);

  // Read role strictly from server-controlled app_metadata (never user-editable user_metadata)
  const verifiedRole =
    (user?.app_metadata?.role as string | undefined) || "student";

  // If public auth routes like /login or /signup, handle authenticated redirects
  if (isAuthRoute) {
    if (user) {
      const redirectUrl = verifiedRole === "admin" ? "/admin" : "/dashboard";
      return NextResponse.redirect(new URL(redirectUrl, request.url));
    }
    return response;
  }

  // If user is accessing protected routes: /admin or /dashboard
  if (isProtectedAdmin || isProtectedStudent) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (isProtectedAdmin && verifiedRole !== "admin") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    if (isProtectedStudent && verifiedRole !== "student") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
