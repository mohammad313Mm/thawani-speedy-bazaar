// Delivers one owner broadcast to registered customer phones through the
// existing FCM sender. broadcast_deliveries holds one row per device, claimed
// before sending, so a device never gets the same broadcast twice.
import type { FcmMessage } from "./fcm.server";

type SendResult = { token: string; ok: boolean; status: number; error?: string };
type Send = (tokens: string[], msg: FcmMessage) => Promise<SendResult[]>;
type Device = { device_id: string; token: string };
type Outcome = { device_id: string; token: string; code: string | null };

export type BroadcastPushReport = {
  sent: number;
  failed: number;
  /** Failure reason → number of devices. */
  reasons: Record<string, number>;
  /** Devices still waiting; call again to continue. */
  remaining: number;
  /** Firebase itself could not be reached; nothing was lost, retry later. */
  unavailable: boolean;
};

/** Devices handled per server call, so a large audience never hits request limits. */
export const BROADCAST_BATCH = 240;
/** The server runtime allows six outbound requests at a time. */
const CONCURRENCY = 6;

export function buildBroadcastMessage(b: { id: string; title: string; body: string }): FcmMessage {
  const chars = Array.from(b.body);
  return {
    title: b.title,
    // FCM rejects messages above 4 KB; the bell page shows the full text.
    body: chars.length > 500 ? `${chars.slice(0, 499).join("")}…` : b.body,
    tag: `broadcast-${b.id}`,
    data: {
      kind: "owner_broadcast",
      broadcast_id: b.id,
      route: `/notifications?n=${b.id}`,
    },
  };
}

/** null when accepted, otherwise a short reason code. */
export function failureCode(r: Omit<SendResult, "token">): string | null {
  if (r.ok) return null;
  const error = r.error ?? "";
  if (r.status === 404 || /UNREGISTERED/.test(error)) return "UNREGISTERED";
  // A 400 can also mean a bad message; only blame the token when FCM names it.
  if (r.status === 400 && /message\.token|registration token/i.test(error)) return "INVALID_TOKEN";
  return `HTTP_${r.status}`;
}

/**
 * The installed iPhone app registers Apple's own 64-digit token, which Firebase
 * cannot send to. Such a phone is reported, never contacted and never removed.
 */
export const isAppleToken = (token: string) => /^[0-9a-f]{64}$/i.test(token);

export const isDeadToken = (code: string | null) =>
  code === "UNREGISTERED" || code === "INVALID_TOKEN";

export async function sendToDevices(
  targets: Device[],
  msg: FcmMessage,
  send: Send,
  retryDelayMs = 1500,
): Promise<{ outcomes: Outcome[]; unsent: Device[] }> {
  const outcomes: Outcome[] = targets
    .filter((d) => isAppleToken(d.token))
    .map((d) => ({ ...d, code: "IPHONE_NOT_LINKED" }));
  const devices = targets.filter((d) => !isAppleToken(d.token));
  const attempt = async (d: Device): Promise<Outcome> => {
    for (let tryNo = 0; ; tryNo++) {
      const [r] = await send([d.token], msg);
      const code = r ? failureCode(r) : "NO_RESULT";
      const retryable = r && (r.status === 429 || r.status >= 500);
      if (!retryable || tryNo > 0) return { ...d, code };
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  };

  const [first, ...rest] = devices;
  if (!first) return { outcomes, unsent: [] };
  // The first send also signs in to Firebase. If that throws, nothing went out
  // and every device can safely be tried again later.
  try {
    outcomes.push(await attempt(first));
  } catch (e) {
    console.error("[broadcast push] sender unavailable", e);
    return { outcomes, unsent: devices };
  }
  for (let i = 0; i < rest.length; i += CONCURRENCY) {
    outcomes.push(
      ...(await Promise.all(
        rest.slice(i, i + CONCURRENCY).map((d) =>
          // Unknown whether it arrived, so record it and do not resend.
          attempt(d).catch(() => ({ ...d, code: "NETWORK" })),
        ),
      )),
    );
  }
  return { outcomes, unsent: [] };
}

export async function deliverBroadcast(broadcastId: string): Promise<BroadcastPushReport> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { sendFcmDetailed } = await import("./fcm.server");
  const must = <T>(res: { data: T; error: { message: string } | null }): T => {
    if (res.error) throw new Error(res.error.message);
    return res.data;
  };

  const broadcast = must(
    await supabaseAdmin
      .from("broadcast_notifications")
      .select("id,title,body")
      .eq("id", broadcastId)
      .maybeSingle(),
  );
  if (!broadcast) throw new Error("الإشعار غير موجود");

  const devices = (must(
    await supabaseAdmin.rpc("claim_broadcast_deliveries", {
      _broadcast_id: broadcastId,
      _limit: BROADCAST_BATCH,
    }),
  ) ?? []) as Device[];
  const { outcomes, unsent } = await sendToDevices(
    devices,
    buildBroadcastMessage(broadcast),
    sendFcmDetailed,
  );

  const setStatus = async (ids: string[], status: string, code: string | null) => {
    for (let i = 0; i < ids.length; i += 100) {
      must(
        await supabaseAdmin
          .from("broadcast_deliveries")
          .update({ status, error_code: code, updated_at: new Date().toISOString() })
          .eq("broadcast_id", broadcastId)
          .in("device_id", ids.slice(i, i + 100)),
      );
    }
  };
  const byCode = new Map<string | null, string[]>();
  for (const o of outcomes) byCode.set(o.code, [...(byCode.get(o.code) ?? []), o.device_id]);
  for (const [code, ids] of byCode) await setStatus(ids, code === null ? "sent" : "failed", code);
  if (unsent.length) await setStatus(unsent.map((d) => d.device_id), "pending", null);

  const dead = outcomes.filter((o) => isDeadToken(o.code)).map((o) => o.device_id);
  for (let i = 0; i < dead.length; i += 100) {
    await supabaseAdmin.from("device_tokens").delete().in("id", dead.slice(i, i + 100));
  }

  const { count, error } = await supabaseAdmin
    .from("broadcast_deliveries")
    .select("device_id", { count: "exact", head: true })
    .eq("broadcast_id", broadcastId)
    .eq("status", "pending");
  if (error) throw new Error(error.message);

  const reasons: Record<string, number> = {};
  for (const [code, ids] of byCode) if (code !== null) reasons[code] = ids.length;
  const sent = byCode.get(null)?.length ?? 0;
  const report = {
    sent,
    failed: outcomes.length - sent,
    reasons,
    remaining: count ?? 0,
    unavailable: unsent.length > 0,
  };
  // Counts only: never log tokens or message text.
  console.info("[broadcast push] result", { broadcast_id: broadcastId, ...report });
  return report;
}
