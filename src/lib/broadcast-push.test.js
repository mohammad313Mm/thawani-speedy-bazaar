import { describe, expect, it } from "bun:test";
import { buildBroadcastMessage, failureCode, isDeadToken, sendToDevices } from "./broadcast-push.server";
import { buildFcmPayload } from "./fcm.server";

const msg = buildBroadcastMessage({ id: "b1", title: "خصم اليوم", body: "توصيل مجاني" });
const devices = (n) => Array.from({ length: n }, (_, i) => ({ device_id: `d${i}`, token: `t${i}` }));
const ok = (token) => ({ token, ok: true, status: 200 });

describe("owner broadcast push", () => {
  it("opens the bell page on that notice, with the phone's audible default tone", () => {
    const { message } = buildFcmPayload("t", msg, true);
    expect(message.data.route).toBe("/notifications?n=b1");
    expect(message.android.notification.default_sound).toBe(true);
    expect(message.android.notification.channel_id).toBe("orders_alert_v3");
  });

  it("sends once to every device, six at a time at most", async () => {
    const got = [];
    let open = 0;
    let peak = 0;
    const { outcomes } = await sendToDevices(devices(20), msg, async ([t]) => {
      peak = Math.max(peak, ++open);
      await Promise.resolve();
      open--;
      got.push(t);
      return [ok(t)];
    });
    expect(got.sort()).toEqual(devices(20).map((d) => d.token).sort());
    expect(outcomes.every((o) => o.code === null)).toBe(true);
    expect(peak).toBeLessThanOrEqual(6);
  });

  it("removes a token only when Firebase blames the token itself", () => {
    expect(isDeadToken(failureCode({ ok: false, status: 404, error: "NotRegistered" }))).toBe(true);
    expect(isDeadToken(failureCode({ ok: false, status: 400, error: '"field": "message.token"' }))).toBe(true);
    expect(isDeadToken(failureCode({ ok: false, status: 400, error: "INVALID_ARGUMENT message too big" }))).toBe(false);
    expect(isDeadToken(failureCode({ ok: false, status: 503, error: "" }))).toBe(false);
  });

  it("reports an iPhone Apple token without contacting or removing it", async () => {
    const apple = { device_id: "iphone", token: "a1".repeat(32) };
    const got = [];
    const { outcomes } = await sendToDevices([apple, ...devices(1)], msg, async ([t]) => {
      got.push(t);
      return [ok(t)];
    });
    expect(got).toEqual(["t0"]);
    expect(outcomes[0].code).toBe("IPHONE_NOT_LINKED");
    expect(isDeadToken(outcomes[0].code)).toBe(false);
  });

  it("keeps every device for a retry when Firebase cannot be reached", async () => {
    const { outcomes, unsent } = await sendToDevices(devices(3), msg, async () => {
      throw new Error("no sign-in");
    });
    expect(outcomes).toHaveLength(0);
    expect(unsent).toHaveLength(3);
  });

  it("retries a temporary refusal once and one bad device does not stop the rest", async () => {
    const tries = {};
    const { outcomes } = await sendToDevices(devices(3), msg, async ([t]) => {
      tries[t] = (tries[t] ?? 0) + 1;
      if (t === "t1") throw new Error("dropped");
      return [t === "t2" && tries[t] === 1 ? { token: t, ok: false, status: 503 } : ok(t)];
    }, 0);
    expect(outcomes.map((o) => o.code)).toEqual([null, "NETWORK", null]);
    expect(tries.t2).toBe(2);
  });
});
