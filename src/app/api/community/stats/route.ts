import { NextResponse } from "next/server";
import { db } from "@/db";
import { communityPosts } from "@/db/schema";
import { and, count, eq, isNotNull, sql } from "drizzle-orm";
import { INITIAL_COMMUNITY_POSTS } from "@/lib/community-data";
import { consumeRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let rateLimit;
  try {
    rateLimit = await consumeRateLimit("community-stats", request, 60, 60 * 1000);
  } catch {
    return NextResponse.json({ error: "Serviço temporariamente indisponível." }, { status: 503 });
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Demasiados pedidos. Tente novamente mais tarde." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  const approvedFilter = eq(communityPosts.status, "APPROVED");
  try {
    const databaseUrl = process.env.DATABASE_URL;
    const usesLocalSqlite = process.env.NODE_ENV !== "production" &&
      (!databaseUrl || databaseUrl.startsWith("file:"));

    const totalPostsResult = await db
      .select({ count: count() })
      .from(communityPosts)
      .where(approvedFilter);
    const approvedPosts = totalPostsResult[0]?.count || 0;

    const verifiedFilter = usesLocalSqlite
      ? sql`${communityPosts.verified} = 1`
      : eq(communityPosts.verified, true);
    const verifiedPostsResult = await db
      .select({ count: count() })
      .from(communityPosts)
      .where(and(approvedFilter, verifiedFilter));
    const verifiedPosts = verifiedPostsResult[0]?.count || 0;

    const postsByPlatformResult = await db
      .select({ platform: communityPosts.platform, count: count() })
      .from(communityPosts)
      .where(approvedFilter)
      .groupBy(communityPosts.platform);
    const postsByPlatform = postsByPlatformResult.reduce(
      (acc, item) => ({ ...acc, [item.platform]: item.count }),
      {} as Record<string, number>
    );

    const postsByCategoryResult = await db
      .select({ category: communityPosts.category, count: count() })
      .from(communityPosts)
      .where(and(approvedFilter, isNotNull(communityPosts.category)))
      .groupBy(communityPosts.category);
    const postsByCategory = postsByCategoryResult.reduce(
      (acc, item) => ({ ...acc, [item.category || "unknown"]: item.count }),
      {} as Record<string, number>
    );

    if (approvedPosts > 0) {
      return NextResponse.json({
        totalPosts: approvedPosts,
        approvedPosts,
        verifiedPosts,
        postsByPlatform,
        postsByCategory,
        lastUpdated: new Date().toISOString(),
      });
    }
  } catch (error) {
    console.warn(
      "[Community Stats] Aviso ao consultar a base de dados, a recorrer a métricas consolidadas:",
      error
    );
  }

  const approvedPostsList = INITIAL_COMMUNITY_POSTS.filter((post) => post.status === "ENTREGUE");
  const totalPosts = approvedPostsList.length;
  const verifiedPosts = approvedPostsList.filter((post) => post.verified).length;
  const postsByPlatform = approvedPostsList.reduce<Record<string, number>>((acc, item) => {
    acc[item.platform] = (acc[item.platform] || 0) + 1;
    return acc;
  }, {});
  const postsByCategory = approvedPostsList.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {});

  return NextResponse.json({
    totalPosts,
    approvedPosts: totalPosts,
    verifiedPosts,
    postsByPlatform,
    postsByCategory,
    lastUpdated: new Date().toISOString(),
  });
}
