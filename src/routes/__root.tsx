import type { ErrorComponentProps } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import splashLogo from "@/assets/splash-logo.png.asset.json";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { BottomNav } from "../components/BottomNav";
import { ThemeProvider } from "../lib/theme";
import { CartProvider } from "../lib/cart";
import { OrdersProvider } from "../lib/orders";
import { AuthProvider, useAuth } from "../lib/auth";
import { useIsTaxiDriver } from "../lib/use-taxi-driver";
import { Toaster } from "../components/ui/sonner";
import { GlobalOrderListener } from "../components/GlobalOrderListener";
import { TaxiRequestListener } from "../components/TaxiRequestListener";
import { useNativeServices } from "../hooks/useNativeServices";
import { useAppPermissions } from "../hooks/useAppPermissions";
import { OfflineGuard } from "../components/OfflineGuard";
import { PushPermissionNotice } from "../components/PushPermissionNotice";


function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center animate-fade-in">
        <h1 className="text-7xl font-black text-primary">٤٠٤</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">الصفحة غير موجودة</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          الصفحة التي تبحث عنها غير موجودة أو تم نقلها.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-elegant transition-transform hover:scale-[1.02]"
          >
            العودة للرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-bold text-foreground">حدث خطأ ما</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          نعتذر عن الإزعاج. يمكنك المحاولة مرة أخرى أو العودة للرئيسية.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            حاول مرة أخرى
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-input bg-background px-5 py-2.5 text-sm font-semibold text-foreground"
          >
            الرئيسية
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover",
      },
      { name: "theme-color", content: "#D62828" },
      { title: "ثواني — تسوق وتوصيل سريع في العراق" },
      {
        name: "description",
        content:
          "ثواني — منصة التسوق والتوصيل الأولى في العراق. مطاعم، بقالة، كوزمتك، وحلويات ومشروبات. كل ما تحتاجه مع ثواني.",
      },
      { property: "og:title", content: "ثواني — تسوق وتوصيل سريع في العراق" },
      {
        property: "og:description",
        content: "ثواني — منصة التسوق والتوصيل الأولى في العراق. مطاعم، بقالة، كوزمتك، وحلويات ومشروبات. كل ما تحتاجه مع ثواني.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "ثواني — تسوق وتوصيل سريع في العراق" },
      { name: "twitter:description", content: "ثواني — منصة التسوق والتوصيل الأولى في العراق. مطاعم، بقالة، كوزمتك، وحلويات ومشروبات. كل ما تحتاجه مع ثواني." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/c5c45070-6d0d-43d1-8e63-020f669b07c5/id-preview-92625705--dc837d29-2bf5-4cb7-b71d-f3b3f79c280d.lovable.app-1783851116131.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/c5c45070-6d0d-43d1-8e63-020f669b07c5/id-preview-92625705--dc837d29-2bf5-4cb7-b71d-f3b3f79c280d.lovable.app-1783851116131.png" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&family=Tajawal:wght@400;500;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

const BOOT_STYLE = `html,body{background-color:#D62828}
#boot-splash{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#D62828;color:#fff;font-family:Tajawal,Cairo,system-ui,sans-serif;transition:opacity .35s ease}
#boot-splash .bs-logo{width:128px;height:128px;border-radius:28px;background:rgba(255,255,255,.15);display:flex;align-items:center;justify-content:center;overflow:hidden;animation:bs-pop .5s ease}
#boot-splash .bs-logo img{width:100%;height:100%;object-fit:contain;padding:8px}
#boot-splash .bs-title{font-size:30px;font-weight:900}
@keyframes bs-pop{from{transform:scale(.85);opacity:0}to{transform:scale(1);opacity:1}}`;

const BOOT_SCRIPT = `(function(){function h(){var e=document.getElementById('boot-splash');if(!e)return;e.style.opacity='0';setTimeout(function(){e&&e.remove()},350)}window.__hideBootSplash=h;setTimeout(h,4000);})();`;

function BootSplash() {
  return (
    <div
      id="boot-splash"
      dangerouslySetInnerHTML={{
        __html: `<div class="bs-logo"><img src="${splashLogo.url}" alt="شعار ثواني" /></div><div class="bs-title">ثواني</div>`,
      }}
      suppressHydrationWarning
    />
  );
}

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
        <style dangerouslySetInnerHTML={{ __html: BOOT_STYLE }} />
        <script defer dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}


function AppFrame() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const hideNav =
    pathname === "/welcome" ||
    pathname.startsWith("/checkout");

  useEffect(() => {
    const w = window as unknown as {
      __hideBootSplash?: () => void;
      Capacitor?: { isNativePlatform?: () => boolean };
    };
    w.__hideBootSplash?.();
    if (w.Capacitor?.isNativePlatform?.()) {
      document.documentElement.classList.add("native-shell");
    }
  }, []);



  return (
    <div className="min-h-screen bg-background text-foreground">
      <PushPermissionNotice />
      <div className={hideNav ? (pathname.startsWith("/checkout") ? "pb-bar" : "") : "pb-nav"}>
        <Outlet />
      </div>
      {!hideNav && <BottomNav />}
      <Toaster position="top-center" richColors />
      <PushBootstrap />
      <NativeServicesBootstrap />
      <GlobalOrderListener />
      <TaxiRequestListener />
    </div>


  );
}

function NativeServicesBootstrap() {
  useNativeServices();
  useAppPermissions();
  useEffect(() => {
    const unlock = () => {
      void import("../lib/alert-sound").then((m) => m.unlockAlertAudio());
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("touchstart", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("touchstart", unlock);
    };
  }, []);
  return null;
}

function PushBootstrap() {
  const router = useRouter();
  const { user, roles } = useAuth();
  // Taxi drivers have no app_role — the admin authorizes their phone, so this
  // is the only way to know they should receive taxi requests.
  const { isTaxiDriver, checking } = useIsTaxiDriver();
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mod = await import("../lib/push-notifications");
      if (cancelled) return;
      if (!user) {
        // Session gone: drop the local binding so the next sign-in on this
        // device re-registers its token under the new user.
        mod.resetPushState();
        return;
      }
      // Merchants and drivers must never wait on the taxi lookup: a slow or
      // failed is_taxi_driver RPC would otherwise block the permission prompt
      // for everyone. Only the taxi-only case (no app_role at all) needs it.
      const hasWorkRole =
        roles.includes("merchant") || roles.includes("driver") || roles.includes("admin");
      if (!hasWorkRole) {
        // Roles and the taxi check land a tick after the user; skipping here
        // (instead of resetting) avoids unregistering during that gap.
        // Plain customers register too, so support replies and owner
        // broadcasts can reach them.
        if (checking) return;
      }
      await mod.initPushNotifications(user.id, roles, isTaxiDriver, (path) => {
        // Not navigate({ to }): a pushed path may carry a query string.
        router.history.push(path);
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [user, roles, isTaxiDriver, checking, router]);
  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <>
      <BootSplash />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider>
            <CartProvider>
              <OrdersProvider>
                <OfflineGuard>
                  <AppFrame />
                </OfflineGuard>
              </OrdersProvider>
            </CartProvider>
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </>
  );
}
