import { describe, expect, it } from "bun:test";
import { buildFcmPayload } from "./fcm.server";
import { LEGACY_PUSH_CHANNEL_IDS, PUSH_CHANNEL_ID } from "./push-channel";

describe("push notification sound", () => {
  const android = buildFcmPayload("t", { title: "طلب جديد", body: "نص", tag: "x" }).message.android;

  it("rings with the phone's default tone, not a file that may be missing from the APK", () => {
    expect(android.notification.default_sound).toBe(true);
    expect(android.notification.sound).toBeUndefined();
  });

  it("targets the current channel, never one that was silent", () => {
    expect(android.notification.channel_id).toBe(PUSH_CHANNEL_ID);
    expect(LEGACY_PUSH_CHANNEL_IDS).not.toContain(PUSH_CHANNEL_ID);
    expect(LEGACY_PUSH_CHANNEL_IDS).toContain("orders_ring_v2");
  });

  it("keeps high priority so it arrives while the phone is locked", () => {
    expect(android.priority).toBe("HIGH");
    expect(android.notification.notification_priority).toBe("PRIORITY_MAX");
  });
});

describe("one-minute ring", () => {
  const msg = { title: "طلب جديد", body: "نص", tag: "x", ring: true };

  it("uses the long ringtone only on a device whose APK ships it", () => {
    const n = buildFcmPayload("t", msg, true).message.android.notification;
    expect(n.channel_id).toBe("orders_ring_60s_v1");
    expect(n.sound).toBe("order_ring");
    expect(n.default_sound).toBeUndefined();
  });

  it("keeps the default tone on a device without the ringtone", () => {
    const n = buildFcmPayload("t", msg, false).message.android.notification;
    expect(n.channel_id).toBe(PUSH_CHANNEL_ID);
    expect(n.default_sound).toBe(true);
    expect(n.sound).toBeUndefined();
  });

  it("leaves other notification kinds on the default tone even on a ring device", () => {
    const n = buildFcmPayload("t", { title: "دعم", body: "نص" }, true).message.android.notification;
    expect(n.channel_id).toBe(PUSH_CHANNEL_ID);
    expect(n.default_sound).toBe(true);
  });
});
