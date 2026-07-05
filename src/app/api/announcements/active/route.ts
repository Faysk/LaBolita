import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getGlobalAnnouncements } from "@/lib/data/admin-alerts";
import {
  filterDismissedGlobalAnnouncements,
  GLOBAL_ANNOUNCEMENT_DISMISS_COOKIE,
  parseGlobalAnnouncementDismissCookie,
} from "@/lib/global-announcement-dismiss";

export const dynamic = "force-dynamic";

export async function GET() {
  const [announcements, cookieStore] = await Promise.all([
    getGlobalAnnouncements(),
    cookies(),
  ]);
  const dismissedAnnouncementKeys = parseGlobalAnnouncementDismissCookie(
    cookieStore.get(GLOBAL_ANNOUNCEMENT_DISMISS_COOKIE)?.value,
  );

  return NextResponse.json(
    {
      announcements: filterDismissedGlobalAnnouncements(
        announcements,
        dismissedAnnouncementKeys,
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
