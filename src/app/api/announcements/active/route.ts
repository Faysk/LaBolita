import { NextResponse } from "next/server";
import { getGlobalAnnouncements } from "@/lib/data/admin-alerts";

export const dynamic = "force-dynamic";

export async function GET() {
  const announcements = await getGlobalAnnouncements();
  return NextResponse.json(
    { announcements },
    { headers: { "Cache-Control": "no-store" } },
  );
}
