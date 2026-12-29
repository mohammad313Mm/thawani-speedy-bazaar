import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { ArrowRight, Bell } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { useBroadcasts } from "../lib/broadcasts";
import { requestPushPermission } from "../lib/push-notifications";
import { useIsTaxiDriver } from "../lib/use-taxi-driver";

export const Route = createFileRoute("/notifications")({
  // ?n=<id>: the notice whose phone notification was tapped.
  validateSearch: (search: Record<string, unknown>): { n?: string } =>
    typeof search["n"] === "string" ? { n: search["n"] } : {},
  component: NotificationsPage,
  head: () => ({
    meta: [
      { title: "الإشعارات | ثواني" },
      { name: "description", content: "تابع آخر الإشعارات والعروض من تطبيق ثواني." },
      { property: "og:title", content: "الإشعارات | ثواني" },
      { property: "og:description", content: "تابع آخر الإشعارات والعروض من تطبيق ثواني." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "الآن";
  if (m < 60) return `قبل ${m} دقيقة`;
  const h = Math.floor(m / 60);
  if (h < 24) return `قبل ${h} ساعة`;
  const d = Math.floor(h / 24);
  return `قبل ${d} يوم`;
}

function sentAt(iso: string) {
  return new Date(iso).toLocaleString("ar-IQ", { dateStyle: "medium", timeStyle: "short" });
}

function NotificationsPage() {
  const { n: openedId } = Route.useSearch();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, roles } = useAuth();
  const { isTaxiDriver, checking } = useIsTaxiDriver();
  const { rows, loading, readsReady, isUnread, markRead } = useBroadcasts();
  const userId = user?.id;

  // Opening the bell is when notifications make sense to a customer who has not
  // allowed them yet. No-op in a browser or when already granted.
  useEffect(() => {
    if (!userId || checking || roles.length === 0) return;
    void requestPushPermission(userId, roles, isTaxiDriver, (path) => router.history.push(path));
  }, [userId, roles, isTaxiDriver, checking, router]);

  // A tapped phone notification may be newer than the list already loaded.
  useEffect(() => {
    if (openedId) void queryClient.invalidateQueries({ queryKey: ["broadcasts"] });
  }, [openedId, queryClient]);

  const openedLoaded = !!openedId && rows.some((r) => r.id === openedId);
  useEffect(() => {
    if (!openedId || !openedLoaded) return;
    document.getElementById(`notice-${openedId}`)?.scrollIntoView({ block: "center" });
  }, [openedId, openedLoaded]);
  useEffect(() => {
    if (openedId && openedLoaded && readsReady) void markRead(openedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opened notice
  }, [openedId, openedLoaded, readsReady]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border/40 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            to="/"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-muted"
          >
            <ArrowRight className="h-5 w-5" />
          </Link>
          <h1 className="text-lg font-black">الإشعارات</h1>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-3 px-4 py-4">
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="mt-16 flex flex-col items-center text-center">
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-muted">
              <Bell className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="mt-6 text-lg font-black">لا توجد إشعارات</h2>
            <p className="mt-2 text-xs text-muted-foreground">
              ستظهر هنا الإشعارات الجديدة فور وصولها.
            </p>
          </div>
        ) : (
          rows.map((n) => {
            const unread = isUnread(n.id);
            return (
              <button
                key={n.id}
                id={`notice-${n.id}`}
                type="button"
                onClick={() => void markRead(n.id)}
                className={`flex w-full items-start gap-3 rounded-2xl p-4 text-start shadow-soft ${
                  unread ? "bg-primary/5" : "bg-card"
                } ${n.id === openedId ? "ring-2 ring-primary/40" : ""}`}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                  <Bell className="h-5 w-5 text-primary" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="min-w-0 text-sm font-black text-foreground">{n.title}</span>
                    {unread && (
                      <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-black text-primary-foreground">
                        جديد
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block whitespace-pre-line break-words text-xs leading-relaxed text-muted-foreground">
                    {n.body}
                  </span>
                  <span className="mt-1.5 block text-[10px] font-bold text-muted-foreground">
                    {timeAgo(n.created_at)} · {sentAt(n.created_at)}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </main>
    </>
  );
}
