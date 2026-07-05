import type { GlobalAnnouncementView } from "@/lib/data/admin-alerts";

export const GLOBAL_ANNOUNCEMENT_DISMISS_STORAGE_PREFIX =
  "labolita:global-announcement:";
export const GLOBAL_ANNOUNCEMENT_DISMISS_COOKIE =
  "labolita_global_announcements";
export const GLOBAL_ANNOUNCEMENT_DISMISS_COOKIE_MAX_AGE =
  60 * 60 * 24 * 45;

const MAX_COOKIE_KEYS = 32;
const DISMISS_KEY_PATTERN = /^[a-zA-Z0-9:_-]{1,96}$/;

export function globalAnnouncementDismissKey(
  announcement: Pick<GlobalAnnouncementView, "id">,
) {
  return announcement.id;
}

export function parseGlobalAnnouncementDismissCookie(value?: string | null) {
  if (!value) return new Set<string>();

  let decodedValue = value;
  try {
    decodedValue = decodeURIComponent(value);
  } catch {
    decodedValue = value;
  }

  return new Set(
    decodedValue
      .split(",")
      .map((key) => key.trim())
      .filter(isDismissKey),
  );
}

export function serializeGlobalAnnouncementDismissCookie(
  keys: Iterable<string>,
) {
  return Array.from(new Set(keys))
    .filter(isDismissKey)
    .slice(-MAX_COOKIE_KEYS)
    .join(",");
}

export function filterDismissedGlobalAnnouncements(
  announcements: GlobalAnnouncementView[],
  dismissedKeys: ReadonlySet<string>,
) {
  return announcements.filter(
    (announcement) =>
      !dismissedKeys.has(globalAnnouncementDismissKey(announcement)),
  );
}

function isDismissKey(key: string) {
  return DISMISS_KEY_PATTERN.test(key);
}
