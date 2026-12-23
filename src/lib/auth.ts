import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "student";
  rollNumber: string | null;
  batchId: string | null;
}

/**
 * Get current authenticated user, supporting Supabase SSR Auth
 * and local demo session cookies for seamless testing.
 * Wrapped in React cache() so it runs at most ONCE per server request.
 */
export const getCurrentUser = cache(async (): Promise<AuthenticatedUser | null> => {
  // Local demo session ONLY allowed in development (never in production)
  if (process.env.NODE_ENV === "development") {
    const cookieStore = cookies();
    const demoRole = cookieStore.get("demo_role")?.value;

    if (demoRole === "admin") {
      return {
        id: "00000000-0000-0000-0000-000000000001",
        email: "admin@synapsemed.edu",
        fullName: "Faculty Administrator",
        role: "admin",
        rollNumber: null,
        batchId: null,
      };
    } else if (demoRole === "student") {
      return {
        id: "00000000-0000-0000-0000-000000000002",
        email: "student@synapsemed.edu",
        fullName: "Student User",
        role: "student",
        rollNumber: "MED-001",
        batchId: null,
      };
    }
  }

  try {
    const supabase = createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser || !authUser.email) {
      return null;
    }

    // Read role strictly from server-controlled app_metadata if present,
    // otherwise look up the authoritative users table in PostgreSQL.
    const appRole = authUser.app_metadata?.role as "admin" | "student" | undefined;

    if (appRole === "admin" || appRole === "student") {
      return {
        id: authUser.id,
        email: authUser.email,
        fullName:
          authUser.user_metadata?.full_name ||
          (appRole === "admin"
            ? "Faculty Administrator"
            : authUser.email.split("@")[0]),
        role: appRole,
        rollNumber: authUser.user_metadata?.roll_number || null,
        batchId: authUser.user_metadata?.batch_id || null,
      };
    }

    // Authoritative fallback: Fetch user details and role from PostgreSQL
    const [dbUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, authUser.email))
      .limit(1);

    if (dbUser) {
      return {
        id: dbUser.id,
        email: dbUser.email,
        fullName: dbUser.fullName,
        role: dbUser.role as "admin" | "student",
        rollNumber: dbUser.rollNumber,
        batchId: dbUser.batchId,
      };
    }

    return {
      id: authUser.id,
      email: authUser.email,
      fullName: authUser.user_metadata?.full_name || authUser.email.split("@")[0],
      role: "student",
      rollNumber: authUser.user_metadata?.roll_number || null,
      batchId: null,
    };
  } catch {
    return null;
  }
});

/**
 * Require an authenticated admin user.
 * Redirects to /login if unauthenticated, or throws/redirects if unauthorized.
 */
export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?error=unauthenticated");
  }
  if (user.role !== "admin") {
    redirect("/dashboard?error=unauthorized");
  }
  return user;
}

/**
 * Require an authenticated student user.
 * Redirects to /login if unauthenticated, or redirects if unauthorized.
 */
export async function requireStudent(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?error=unauthenticated");
  }
  if (user.role !== "student") {
    redirect("/admin?error=unauthorized");
  }
  return user;
}
