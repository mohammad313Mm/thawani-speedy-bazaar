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
