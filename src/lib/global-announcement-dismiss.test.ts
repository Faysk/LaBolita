import { describe, expect, it } from "vitest";
import {
  filterDismissedGlobalAnnouncements,
  globalAnnouncementDismissKey,
  parseGlobalAnnouncementDismissCookie,
  serializeGlobalAnnouncementDismissCookie,
} from "@/lib/global-announcement-dismiss";
import type { GlobalAnnouncementView } from "@/lib/data/admin-alerts";

describe("global announcement dismiss helpers", () => {
  it("round-trips safe dismissed announcement keys through the cookie value", () => {
    const serialized = serializeGlobalAnnouncementDismissCookie([
      "681bae82-fe4b-41f6-bfb5-9b241d624d41",
      "bad key with spaces",
      "game-start-br",
    ]);

    expect(parseGlobalAnnouncementDismissCookie(serialized)).toEqual(
      new Set([
        "681bae82-fe4b-41f6-bfb5-9b241d624d41",
        "game-start-br",
      ]),
    );
  });

  it("filters announcements dismissed by id", () => {
    const announcement = makeAnnouncement("ann-1");
    const visibleAnnouncement = makeAnnouncement("ann-2");

    expect(globalAnnouncementDismissKey(announcement)).toBe("ann-1");
    expect(
      filterDismissedGlobalAnnouncements(
        [announcement, visibleAnnouncement],
        new Set(["ann-1"]),
      ),
    ).toEqual([visibleAnnouncement]);
  });
});

function makeAnnouncement(id: string): GlobalAnnouncementView {
  return {
    id,
    title: "Domingou",
    message: "Brasil em campo",
    severity: "info",
    linkHref: "/palpites",
    linkLabel: "Bora palpitar",
    flagCode: "br",
    createdAt: "2026-07-05T00:00:00.000Z",
    startsAt: "2026-07-05T00:00:00.000Z",
    expiresAt: null,
    updatedAt: "2026-07-05T00:00:00.000Z",
  };
}
