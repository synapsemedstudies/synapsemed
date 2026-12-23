import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getChapterPYQs } from "@/actions/pyq";
import { z } from "zod";

export const dynamic = "force-dynamic";

const chapterIdSchema = z.string().uuid();

/**
 * Read-only GET endpoint for fetching chapter PYQs.
 * Uses GET instead of a Server Action POST so rapid chapter switching supports
 * AbortController cancellation and never stalls in Next.js 14's serial action queue.
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const chapterId = req.nextUrl.searchParams.get("chapterId") || "";
  if (!chapterIdSchema.safeParse(chapterId).success) {
    return NextResponse.json({ error: "Invalid chapterId" }, { status: 400 });
  }

  try {
    const questions = await getChapterPYQs(chapterId);
    return NextResponse.json(
      { questions },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/pyq failed:", err);
    return NextResponse.json(
      { error: "Failed to load chapter PYQs" },
      { status: 500 }
    );
  }
}
