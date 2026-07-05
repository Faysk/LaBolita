"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Info,
  Megaphone,
  ShieldAlert,
  X,
} from "lucide-react";
import type { GlobalAnnouncementView } from "@/lib/data/admin-alerts";
import {
  filterDismissedGlobalAnnouncements,
  GLOBAL_ANNOUNCEMENT_DISMISS_COOKIE,
  GLOBAL_ANNOUNCEMENT_DISMISS_COOKIE_MAX_AGE,
  GLOBAL_ANNOUNCEMENT_DISMISS_STORAGE_PREFIX,
  globalAnnouncementDismissKey,
  parseGlobalAnnouncementDismissCookie,
  serializeGlobalAnnouncementDismissCookie,
} from "@/lib/global-announcement-dismiss";

const REFRESH_INTERVAL_MS = 45_000;
const EMPTY_DISMISSED_KEYS = new Set<string>();

export function GlobalAnnouncementCenter({
  initialAnnouncements,
}: {
  initialAnnouncements: GlobalAnnouncementView[];
}) {
  const isMounted = useSyncExternalStore(
    subscribeToHydrationStore,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [announcements, setAnnouncements] = useState(initialAnnouncements);

  useEffect(() => {
    let active = true;

    async function refresh() {
      try {
        const response = await fetch("/api/announcements/active", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const payload = (await response.json()) as {
          announcements?: GlobalAnnouncementView[];
        };
        if (!active) return;
        const nextAnnouncements = payload.announcements ?? [];
        const nextDismissedKeys = readDismissedKeys(nextAnnouncements);
        setDismissedKeys(nextDismissedKeys);
        setAnnouncements(
          filterDismissedGlobalAnnouncements(
            nextAnnouncements,
            nextDismissedKeys,
          ),
        );
      } catch {
        // O aviso global é complementar; falhas de rede não devem afetar a navegação.
      }
    }

    const interval = window.setInterval(refresh, REFRESH_INTERVAL_MS);
    function refreshWhenVisible() {
      if (document.visibilityState === "visible") void refresh();
    }
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  const visibleAnnouncements = useMemo(
    () => {
      const storedDismissedKeys = isMounted
        ? readDismissedKeys(announcements)
        : EMPTY_DISMISSED_KEYS;
      return filterDismissedGlobalAnnouncements(
        announcements,
        new Set([...storedDismissedKeys, ...dismissedKeys]),
      );
    },
    [announcements, dismissedKeys, isMounted],
  );
  if (!isMounted) return null;

  const announcement = visibleAnnouncements[0];
  if (!announcement) return null;

  function dismiss() {
    const key = dismissKey(announcement);
    const nextDismissedKeys = new Set(dismissedKeys).add(key);
    persistDismissedKey(key, nextDismissedKeys);
    setDismissedKeys(nextDismissedKeys);
    setAnnouncements((current) =>
      current.filter((item) => dismissKey(item) !== key),
    );
  }

  function rememberDismissal() {
    const key = dismissKey(announcement);
    persistDismissedKey(key, new Set(dismissedKeys).add(key));
  }

  const extraCount = visibleAnnouncements.length - 1;
  const flagCode = announcement.flagCode ? safeFlagCode(announcement.flagCode) : null;
  const isBrazilAnnouncement = flagCode === "br";
  const tone = isBrazilAnnouncement
    ? brazilAnnouncementTone()
    : announcementTone(announcement.severity);
  const eyebrow = isBrazilAnnouncement ? "Alo, torcida" : "Comunicado";

  return (
    <aside
      aria-live={announcement.severity === "critical" ? "assertive" : "polite"}
      className="pointer-events-none fixed inset-x-3 top-[18svh] z-[60] md:inset-x-auto md:left-1/2 md:top-1/2 md:w-[30rem] md:-translate-x-1/2 md:-translate-y-1/2"
    >
      {isBrazilAnnouncement && <span className="global-announcement-orbit" />}
      <article
        className={`global-announcement-shell pointer-events-auto relative z-10 overflow-hidden rounded-2xl border shadow-2xl shadow-brand/20 backdrop-blur-xl ${tone.shell}`}
      >
        {isBrazilAnnouncement && <BrazilFlowSvg />}
        <div className="relative">
          <span className={`absolute inset-x-0 top-0 h-1 ${tone.bar}`} />
          <div className="flex gap-3 p-4 pr-3">
            <span
              className={`relative mt-0.5 inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-surface shadow-sm ${tone.iconRing}`}
              aria-hidden="true"
            >
              {flagCode ? (
                <span
                  className={`fi fi-${flagCode} size-full bg-cover bg-center`}
                />
              ) : (
                <AnnouncementIcon severity={announcement.severity} />
              )}
              {(announcement.severity === "critical" || isBrazilAnnouncement) && (
                <span className={`absolute inset-0 rounded-2xl border-2 ${tone.pulse}`} />
              )}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`text-[10px] font-black uppercase tracking-wider ${tone.eyebrow}`}>
                    {eyebrow}
                  </p>
                  <h2 className={`mt-1 text-base font-black leading-tight ${tone.title}`}>
                    {announcement.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onPointerDown={dismiss}
                  onClick={dismiss}
                  aria-label={`Dispensar comunicado ${announcement.title}`}
                  className={`interactive inline-flex size-8 shrink-0 items-center justify-center rounded-full border ${tone.dismiss}`}
                >
                  <X className="size-4" />
                </button>
              </div>

              <p className={`mt-2 text-sm font-semibold leading-5 ${tone.message}`}>
                {announcement.message}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {announcement.linkHref && (
                  <Link
                    href={announcement.linkHref}
                    onPointerDown={rememberDismissal}
                    onClick={dismiss}
                    className={`interactive inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-black shadow-sm ${tone.action}`}
                  >
                    {announcement.linkLabel ?? "Abrir"}
                    <ArrowRight className="size-3.5" />
                  </Link>
                )}
                {extraCount > 0 && (
                  <span className={`rounded-full border px-2.5 py-1 text-[10px] font-black ${tone.badge}`}>
                    +{extraCount}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </article>
    </aside>
  );
}

function BrazilFlowSvg() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full opacity-80"
      viewBox="0 0 480 220"
      preserveAspectRatio="none"
    >
      <path
        className="global-announcement-flow-path"
        d="M-40 62 C 64 14 128 110 238 66 S 394 24 526 82"
      />
      <path
        className="global-announcement-flow-path global-announcement-flow-path-alt"
        d="M-52 154 C 58 102 126 188 244 138 S 402 98 536 156"
      />
      <path
        className="global-announcement-flow-star"
        d="M362 34 l8 14 16 3 -11 12 2 17 -15 -7 -15 7 2 -17 -11 -12 16 -3z"
      />
    </svg>
  );
}

function subscribeToHydrationStore() {
  return () => {};
}

function getClientHydrationSnapshot() {
  return true;
}

function getServerHydrationSnapshot() {
  return false;
}

function readDismissedKeys(announcements: GlobalAnnouncementView[]) {
  if (typeof window === "undefined") return new Set<string>();
  const dismissedCookieKeys = parseGlobalAnnouncementDismissCookie(
    readDismissedCookieValue(),
  );

  return new Set(
    announcements
      .map((announcement) => dismissKey(announcement))
      .filter((key, index) => {
        const announcement = announcements[index];
        try {
          return (
            dismissedCookieKeys.has(key) ||
            window.localStorage.getItem(
              `${GLOBAL_ANNOUNCEMENT_DISMISS_STORAGE_PREFIX}${key}`,
            ) === "1" ||
            window.localStorage.getItem(
              `${GLOBAL_ANNOUNCEMENT_DISMISS_STORAGE_PREFIX}${announcement.id}:${announcement.updatedAt}`,
            ) === "1"
          );
        } catch {
          return dismissedCookieKeys.has(key);
        }
      }),
  );
}

function dismissKey(announcement: GlobalAnnouncementView) {
  return globalAnnouncementDismissKey(announcement);
}

function persistDismissedKey(key: string, dismissedKeys: ReadonlySet<string>) {
  try {
    window.localStorage.setItem(
      `${GLOBAL_ANNOUNCEMENT_DISMISS_STORAGE_PREFIX}${key}`,
      "1",
    );
  } catch {
    // Alguns navegadores bloqueiam storage privado; o cookie ainda cobre a navegação.
  }

  try {
    const serializedKeys = serializeGlobalAnnouncementDismissCookie(
      dismissedKeys,
    );
    const secureSuffix =
      window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${GLOBAL_ANNOUNCEMENT_DISMISS_COOKIE}=${encodeURIComponent(serializedKeys)}; Path=/; Max-Age=${GLOBAL_ANNOUNCEMENT_DISMISS_COOKIE_MAX_AGE}; SameSite=Lax${secureSuffix}`;
  } catch {
    // Se cookies também falharem, o estado em memória ainda remove o aviso da tela.
  }
}

function readDismissedCookieValue() {
  try {
    const cookiePrefix = `${GLOBAL_ANNOUNCEMENT_DISMISS_COOKIE}=`;
    return (
      document.cookie
        .split(";")
        .map((cookie) => cookie.trim())
        .find((cookie) => cookie.startsWith(cookiePrefix))
        ?.slice(cookiePrefix.length) ?? null
    );
  } catch {
    return null;
  }
}

function safeFlagCode(code: string) {
  return /^[a-z]{2}$/i.test(code) ? code.toLowerCase() : "br";
}

function AnnouncementIcon({
  severity,
}: {
  severity: GlobalAnnouncementView["severity"];
}) {
  if (severity === "critical") return <ShieldAlert className="size-5 text-danger-fg" />;
  if (severity === "warning") return <CircleAlert className="size-5 text-warning-fg" />;
  if (severity === "success") return <CheckCircle2 className="size-5 text-success-fg" />;
  if (severity === "info") return <Info className="size-5 text-info-fg" />;
  return <Megaphone className="size-5 text-brand" />;
}

function announcementTone(severity: GlobalAnnouncementView["severity"]) {
  if (severity === "critical") {
    return {
      shell: "border-danger-line bg-danger-bg/95",
      bar: "bg-danger-fg",
      iconRing: "border-danger-line",
      eyebrow: "text-danger-fg",
      title: "text-foreground",
      message: "text-muted",
      action: "bg-danger-fg text-white",
      dismiss: "bg-surface/80 text-muted hover:bg-surface hover:text-foreground",
      badge: "bg-surface/70 text-muted",
      pulse: "border-danger-fg/45 animate-ping",
    };
  }
  if (severity === "warning") {
    return {
      shell: "border-warning-line bg-warning-bg/95",
      bar: "bg-warning-fg",
      iconRing: "border-warning-line",
      eyebrow: "text-warning-fg",
      title: "text-foreground",
      message: "text-muted",
      action: "bg-warning-fg text-white",
      dismiss: "bg-surface/80 text-muted hover:bg-surface hover:text-foreground",
      badge: "bg-surface/70 text-muted",
      pulse: "border-warning-fg/45 animate-ping",
    };
  }
  if (severity === "success") {
    return {
      shell: "border-success-line bg-success-bg/95",
      bar: "bg-success-fg",
      iconRing: "border-success-line",
      eyebrow: "text-success-fg",
      title: "text-foreground",
      message: "text-muted",
      action: "bg-success-fg text-brand-contrast",
      dismiss: "bg-surface/80 text-muted hover:bg-surface hover:text-foreground",
      badge: "bg-surface/70 text-muted",
      pulse: "border-success-fg/45 animate-ping",
    };
  }
  return {
    shell: "border-info-line bg-info-bg/95",
    bar: "bg-info-fg",
    iconRing: "border-info-line",
    eyebrow: "text-info-fg",
    title: "text-foreground",
    message: "text-muted",
    action: "bg-info-fg text-white",
    dismiss: "bg-surface/80 text-muted hover:bg-surface hover:text-foreground",
    badge: "bg-surface/70 text-muted",
    pulse: "border-info-fg/45 animate-ping",
  };
}

function brazilAnnouncementTone() {
  return {
    shell: "global-announcement-brazil border-[#ffdf00]/80",
    bar: "global-announcement-brazil-bar",
    iconRing: "global-announcement-brazil-flag border-white/80",
    eyebrow: "text-[#ffdf00]",
    title: "text-white",
    message: "text-white/90",
    action:
      "bg-[#ffdf00] text-[#063f24] shadow-lg shadow-[#002776]/20 hover:bg-white",
    dismiss:
      "border-white/25 bg-white/15 text-white hover:bg-white hover:text-[#063f24]",
    badge: "border-white/25 bg-white/15 text-white/90",
    pulse: "global-announcement-brazil-pulse border-[#ffdf00]/75",
  };
}
