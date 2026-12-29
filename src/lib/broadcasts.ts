import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";
import { fetchAllPages } from "./fetch-all";

export type Broadcast = { id: string; title: string; body: string; created_at: string };

const listKey = ["broadcasts", "list"];
const readsKey = (uid: string | null) => ["broadcasts", "reads", uid];
const unreadKey = (uid: string | null) => ["broadcasts", "unread", uid];

/** Refetch owner notices as soon as one is sent or removed. */
function useBroadcastRefresh() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const refresh = () => void queryClient.invalidateQueries({ queryKey: ["broadcasts"] });
    const channel = supabase
      .channel(`broadcasts-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "broadcast_notifications" },
        refresh,
      )
      .subscribe();
    // The phone suspends the connection in the background; catch up on return.
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);
}

/** Unread owner notices of the signed-in account; 0 for guests. */
export function useUnreadBroadcasts(): number {
  const uid = useAuth().user?.id ?? null;
  useBroadcastRefresh();
  const { data } = useQuery({
    queryKey: unreadKey(uid),
    enabled: !!uid,
    queryFn: async () => {
      const { data: count, error } = await supabase.rpc("unread_broadcast_count");
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  });
  return uid ? (data ?? 0) : 0;
}

export function useBroadcasts() {
  const uid = useAuth().user?.id ?? null;
  const queryClient = useQueryClient();
  useBroadcastRefresh();

  const list = useQuery({
    queryKey: listKey,
    queryFn: () =>
      fetchAllPages<Broadcast>((from, to) =>
        supabase
          .from("broadcast_notifications")
          .select("id, title, body, created_at")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to),
      ),
  });
  const reads = useQuery({
    queryKey: readsKey(uid),
    enabled: !!uid,
    queryFn: () =>
      fetchAllPages<{ broadcast_id: string }>((from, to) =>
        supabase.from("broadcast_reads").select("broadcast_id").order("broadcast_id").range(from, to),
      ).then((rows) => rows.map((r) => r.broadcast_id)),
  });

  const markRead = async (id: string) => {
    if (!uid || !reads.data || reads.data.includes(id)) return;
    queryClient.setQueryData<string[]>(readsKey(uid), (old) => [...(old ?? []), id]);
    const { error } = await supabase
      .from("broadcast_reads")
      .upsert(
        { user_id: uid, broadcast_id: id },
        { onConflict: "user_id,broadcast_id", ignoreDuplicates: true },
      );
    if (error) console.error("[broadcasts] mark read failed", error.message);
    await queryClient.invalidateQueries({ queryKey: readsKey(uid) });
    await queryClient.invalidateQueries({ queryKey: unreadKey(uid) });
  };

  return {
    rows: list.data ?? [],
    loading: list.isPending,
    /** False until read state is known, and always for guests. */
    readsReady: !!uid && !!reads.data,
    isUnread: (id: string) => !!uid && !!reads.data && !reads.data.includes(id),
    markRead,
  };
}
