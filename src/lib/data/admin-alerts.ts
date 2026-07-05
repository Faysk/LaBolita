import "server-only";
import { getOptionalUser } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type AdminAlertView = {
  id: string;
  title: string;
  message: string;
  severity: "info" | "success" | "warning" | "critical";
  audience: "all" | "admins" | "pool_owners" | "specific_user";
  linkHref: string | null;
  linkLabel: string | null;
  createdAt: string;
  expiresAt: string | null;
  readAt: string | null;
};

export type GlobalAnnouncementView = {
  id: string;
  title: string;
  message: string;
  severity: AdminAlertView["severity"];
  linkHref: string | null;
  linkLabel: string | null;
  flagCode: string | null;
  createdAt: string;
  startsAt: string;
  expiresAt: string | null;
  updatedAt: string;
};

type AdminAlertRow = {
  id: string;
  title: string;
  message: string;
  severity: AdminAlertView["severity"];
  audience: AdminAlertView["audience"];
  link_href: string | null;
  link_label: string | null;
  created_at: string;
  expires_at: string | null;
  read_at: string | null;
};

type GlobalAnnouncementRow = {
  id: string;
  title: string;
  message: string;
  severity: AdminAlertView["severity"];
  link_href: string | null;
  link_label: string | null;
  flag_code: string | null;
  created_at: string;
  starts_at: string;
  expires_at: string | null;
  updated_at: string;
};

export async function getAdminAlertsForCurrentUser(): Promise<AdminAlertView[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const user = await getOptionalUser(supabase);
  if (!user) return [];

  const { data, error } = await supabase.rpc("get_my_admin_alerts");
  if (error) {
    if (isMissingAlertsMigration(error)) return [];
    throw new Error("Não foi possível carregar os alertas administrativos.", {
      cause: error,
    });
  }

  return ((data ?? []) as AdminAlertRow[]).map((alert) => ({
    id: alert.id,
    title: alert.title,
    message: alert.message,
    severity: alert.severity,
    audience: alert.audience,
    linkHref: alert.link_href,
    linkLabel: alert.link_label,
    createdAt: alert.created_at,
    expiresAt: alert.expires_at,
    readAt: alert.read_at,
  }));
}

export async function getGlobalAnnouncements(): Promise<GlobalAnnouncementView[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase.rpc("get_global_announcements");
  if (error) {
    if (isMissingAlertsMigration(error)) return [];
    throw new Error("Não foi possível carregar os comunicados globais.", {
      cause: error,
    });
  }

  return ((data ?? []) as GlobalAnnouncementRow[]).map((announcement) => ({
    id: announcement.id,
    title: announcement.title,
    message: announcement.message,
    severity: announcement.severity,
    linkHref: announcement.link_href,
    linkLabel: announcement.link_label,
    flagCode: announcement.flag_code,
    createdAt: announcement.created_at,
    startsAt: announcement.starts_at,
    expiresAt: announcement.expires_at,
    updatedAt: announcement.updated_at,
  }));
}

function isMissingAlertsMigration(error: { code?: string; message?: string }) {
  return (
    error.code === "42883" ||
    error.code === "42P01" ||
    /get_my_admin_alerts|get_global_announcements|admin_alert/i.test(error.message ?? "")
  );
}
