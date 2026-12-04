// Shared by the push client (creates the Android channel) and the FCM sender
// (names it in every message), so the two can never drift apart.
//
// The channel deliberately has NO custom sound: it rings with the phone's own
// notification tone. A custom sound is looked up by name inside the installed
// APK, and an APK that does not contain that file yields a channel that shows
// the notification in complete silence — which is what `orders_ring_v2` did.
// Android freezes a channel's sound at creation, so a silent channel can only
// be replaced by a new id, never repaired.
export const PUSH_CHANNEL_ID = "orders_alert_v3";

/** Earlier channels (silent on some installs); removed from the device. */
export const LEGACY_PUSH_CHANNEL_IDS = ["orders_high_priority", "orders_ring_v2"];
