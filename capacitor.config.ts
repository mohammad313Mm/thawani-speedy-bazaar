import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.lovable.thawani313",
  appName: "ثواني",
  // This app is server-rendered: the build emits no static index.html, and the
  // 158 createServerFn calls must reach the same origin. So the native shell
  // loads the deployed site instead of bundled assets. webDir is still required
  // by `cap sync`, hence the (asset-only) build output.
  webDir: ".output/public",
  server: {
    url: "https://thawani-speedy-bazaar.lovable.app",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    // Tells the site this APK ships res/raw/order_ring (the one-minute
    // ringtone); must stay equal to RING_APK_UA_MARKER in src/lib/push-channel.ts.
    appendUserAgent: " ThawaniRing/1",
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
