"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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

const DISMISS_PREFIX = "labolita:global-announcement:";
const REFRESH_INTERVAL_MS = 45_000;

export function GlobalAnnouncementCenter({
  initialAnnouncements,
}: {
  initialAnnouncements: GlobalAnnouncementView[];
}) {
  const [announcements, setAnnouncements] = useState(initialAnnouncements);
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(() =>
    readDismissedKeys(initialAnnouncements),
  );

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
        setAnnouncements(nextAnnouncements);
        setDismissedKeys(readDismissedKeys(nextAnnouncements));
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
    () =>
      announcements.filter(
        (announcement) => !dismissedKeys.has(dismissKey(announcement)),
      ),
    [announcements, dismissedKeys],
  );
  const announcement = visibleAnnouncements[0];
  if (!announcement) return null;

  function dismiss() {
    const key = dismissKey(announcement);
    try {
      window.localStorage.setItem(`${DISMISS_PREFIX}${key}`, "1");
    } catch {
      // Alguns navegadores bloqueiam storage privado; manter o dismiss em memória.
    }
    setDismissedKeys((current) => new Set(current).add(key));
  }

  const extraCount = visibleAnnouncements.length - 1;
  const tone = announcementTone(announcement.severity);

  return (
    <aside
      aria-live={announcement.severity === "critical" ? "assertive" : "polite"}
      className="fixed inset-x-3 bottom-[6.4rem] z-[60] md:inset-x-auto md:bottom-5 md:right-5 md:w-[27rem]"
    >
      <article
        className={`overflow-hidden rounded-2xl border shadow-2xl shadow-brand/20 backdrop-blur-xl ${tone.shell}`}
      >
        <div className="relative">
          <span className={`absolute inset-x-0 top-0 h-1 ${tone.bar}`} />
          <div className="flex gap-3 p-4 pr-3">
            <span
              className={`relative mt-0.5 inline-flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-surface shadow-sm ${tone.iconRing}`}
              aria-hidden="true"
            >
              {announcement.flagCode ? (
                <span
                  className={`fi fi-${safeFlagCode(announcement.flagCode)} size-full bg-cover bg-center`}
                />
              ) : (
                <AnnouncementIcon severity={announcement.severity} />
              )}
              {announcement.severity === "critical" && (
                <span className="absolute inset-0 rounded-2xl border-2 border-danger-fg/45 animate-ping" />
              )}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`text-[10px] font-black uppercase tracking-wider ${tone.eyebrow}`}>
                    Comunicado
                  </p>
                  <h2 className="mt-1 text-base font-black leading-tight text-foreground">
                    {announcement.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={dismiss}
                  aria-label={`Dispensar comunicado ${announcement.title}`}
                  className="interactive inline-flex size-8 shrink-0 items-center justify-center rounded-full border bg-surface/80 text-muted hover:bg-surface hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <p className="mt-2 text-sm font-semibold leading-5 text-muted">
                {announcement.message}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {announcement.linkHref && (
                  <Link
                    href={announcement.linkHref}
                    className={`interactive inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-black shadow-sm ${tone.action}`}
                  >
                    {announcement.linkLabel ?? "Abrir"}
                    <ArrowRight className="size-3.5" />
                  </Link>
                )}
                {extraCount > 0 && (
                  <span className="rounded-full border bg-surface/70 px-2.5 py-1 text-[10px] font-black text-muted">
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

function readDismissedKeys(announcements: GlobalAnnouncementView[]) {
  if (typeof window === "undefined") return new Set<string>();
  return new Set(
    announcements
      .map((announcement) => dismissKey(announcement))
      .filter((key) => {
        try {
          return window.localStorage.getItem(`${DISMISS_PREFIX}${key}`) === "1";
        } catch {
          return false;
        }
      }),
  );
}

function dismissKey(announcement: GlobalAnnouncementView) {
  return `${announcement.id}:${announcement.updatedAt}`;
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
      action: "bg-danger-fg text-white",
    };
  }
  if (severity === "warning") {
    return {
      shell: "border-warning-line bg-warning-bg/95",
      bar: "bg-warning-fg",
      iconRing: "border-warning-line",
      eyebrow: "text-warning-fg",
      action: "bg-warning-fg text-white",
    };
  }
  if (severity === "success") {
    return {
      shell: "border-success-line bg-success-bg/95",
      bar: "bg-success-fg",
      iconRing: "border-success-line",
      eyebrow: "text-success-fg",
      action: "bg-success-fg text-brand-contrast",
    };
  }
  return {
    shell: "border-info-line bg-info-bg/95",
    bar: "bg-info-fg",
    iconRing: "border-info-line",
    eyebrow: "text-info-fg",
    action: "bg-info-fg text-white",
  };
}
