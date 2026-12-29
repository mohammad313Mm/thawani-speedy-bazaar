import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { OfferFields, OfferPrice } from "../components/OfferFields";
import { validateOffer } from "../lib/offers";
import { useEffect, useRef, useState, useCallback } from "react";
import AreaPolygonEditor from "@/components/AreaPolygonEditor";
import { parseBoundary, type BoundaryPoint } from "@/lib/areas";
import {
  ArrowRight,
  Check,
  X,
  Store,
  Bike,
  ShieldCheck,
  Bell,
  FileText,
  Trash2,
  Power,
  Percent,
  Image as ImageIcon,
  MapPin,
  Plus,
  Pencil,
  Package,
  Upload,
  ShoppingBag,
  LifeBuoy,
  Car,
  LayoutGrid,
  Globe,
} from "lucide-react";
import { supabase } from "../integrations/supabase/client";
import { useAuth } from "../lib/auth";
import { taxiVehicleLabel } from "../lib/taxi-vehicle";
import { Button } from "@/components/ui/button";
import { isFinishedOrder } from "../lib/order-deletion";
import { groupOrdersByStore } from "../lib/admin-order-groups";
import {
  adminActOnApplication,
  adminSaveAd,
  adminDeleteAd,
  adminSaveArea,
  adminDeleteArea,
  adminSaveStore,
  adminDeleteStore,
  adminSaveProduct,
  adminDeleteProduct,
  adminListOrders,
  adminUpdateOrderStatus,
  adminDeleteFinishedOrder,
  adminSendBroadcast,
  adminContinueBroadcast,
  adminDeleteBroadcast,
  adminSaveAppCategory,
  adminDeleteAppCategory,
  adminListAppCategories,
  adminListCategoryProducts,
  adminSaveCategoryProduct,
  adminTestMerchantPush,
  adminListGeneralStores,
  adminSaveGeneralStore,
  adminDeleteGeneralStore,
  type MerchantPushResult,
} from "../lib/admin.functions";
import { compressAndUploadImage } from "../lib/image-compress";
import { useAppCategoryOptions } from "../lib/app-category-options";
import { AdminSupportChat } from "../components/AdminSupportChat";
import {
  adminAreaApplications,
  adminAreaStores,
  adminAreaDrivers,
  adminAreaAds,
  adminAreaNotifications,
  adminAreaMarkNotificationsRead,
  adminListAreasForPicker,
} from "../lib/admin-area.functions";
import {
  adminListTaxi,
  adminCreateTaxiDriver,
  adminSetTaxiDriverActive,
  adminDeleteTaxiDriver,
} from "../lib/taxi.functions";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "لوحة الإدارة — ثواني" },
      { name: "description", content: "إدارة طلبات وخدمات ثواني." },
      { property: "og:title", content: "لوحة الإدارة — ثواني" },
      { property: "og:description", content: "إدارة طلبات وخدمات ثواني." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

type Section = "apps" | "orders" | "stores" | "general" | "drivers" | "taxi" | "categories" | "ads" | "areas" | "notifs" | "support";
type AppKind = "merchant" | "driver";

type Application = {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email?: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  created_at: string;
  store_name?: string | null;
  vehicle_type?: string | null;
};

type StoreRow = {
  id: string;
  owner_id: string;
  name: string;
  category: string | null;
  phone: string | null;
  is_open: boolean;
  working_hours: string | null;
  commission_rate: number;
  status: "active" | "suspended";
  created_at: string;
};

type DriverProfile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  status: "active" | "suspended";
  created_at: string;
};

type AdminNotif = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  ref_table: string | null;
  ref_id: string | null;
  read_at: string | null;
  created_at: string;
};

function AdminPage() {
  const { loading } = useAuth();
  const navigate = useNavigate();
  const [passOk, setPassOk] = useState(false);
  const [section, setSection] = useState<Section>("apps");
  const [area, setArea] = useState<PickedArea | null>(null);
  const [unread, setUnread] = useState(0);

  // Every area-isolated section starts from the area list again.
  const goSection = (next: Section) => {
    setSection(next);
    setArea(null);
  };

  useEffect(() => {
    try {
      const ok =
        localStorage.getItem("thawani_admin_pass_ok") === "1" ||
        sessionStorage.getItem("thawani_admin_pass_ok") === "1";
      if (!ok) navigate({ to: "/admin-login" });
      else {
        // mirror to sessionStorage so downstream reads (admin actions) work
        try {
          const pass = localStorage.getItem("thawani_admin_pass");
          if (pass) sessionStorage.setItem("thawani_admin_pass", pass);
          sessionStorage.setItem("thawani_admin_pass_ok", "1");
        } catch {
          // ignore
        }
        setPassOk(true);
      }
    } catch {
      navigate({ to: "/admin-login" });
    }
  }, [navigate]);

  const isAdmin = passOk;


  // realtime unread count for the bell
  useEffect(() => {
    if (!isAdmin) return;
    const load = async () => {
      const { count } = await supabase
        .from("admin_notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);
      setUnread(count ?? 0);
    };
    load();
    const ch = supabase
      .channel("admin_notifs_badge")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "admin_notifications" },
        load,
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [isAdmin]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-10 text-center">
        <ShieldCheck className="mx-auto h-12 w-12 text-muted-foreground" />
        <h1 className="text-xl font-black">لوحة الإدارة</h1>
        <p className="text-sm text-muted-foreground">هذه الصفحة مخصصة للمشرفين فقط.</p>
        <Link
          to="/profile"
          className="inline-block rounded-full bg-primary px-5 py-2.5 text-sm font-black text-primary-foreground"
        >
          العودة
        </Link>
      </main>
    );
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border/40 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <Link to="/profile" className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
            <ArrowRight className="h-5 w-5" />
          </Link>
          <h1 className="text-base font-black">لوحة الإدارة</h1>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 py-4">
        <nav className="no-scrollbar flex gap-2 overflow-x-auto rounded-2xl bg-muted p-1">
          <SectionBtn active={section === "apps"} onClick={() => goSection("apps")} icon={<FileText className="h-4 w-4" />}>
            الطلبات
          </SectionBtn>
          <SectionBtn active={section === "orders"} onClick={() => goSection("orders")} icon={<ShoppingBag className="h-4 w-4" />}>
            طلبات الزبائن
          </SectionBtn>
          <SectionBtn active={section === "stores"} onClick={() => goSection("stores")} icon={<Store className="h-4 w-4" />}>
            المتاجر
          </SectionBtn>
          <SectionBtn active={section === "general"} onClick={() => goSection("general")} icon={<Globe className="h-4 w-4" />}>
            العامة
          </SectionBtn>
          <SectionBtn active={section === "drivers"} onClick={() => goSection("drivers")} icon={<Bike className="h-4 w-4" />}>
            المندوبين
          </SectionBtn>
          <SectionBtn active={section === "taxi"} onClick={() => goSection("taxi")} icon={<Car className="h-4 w-4" />}>
            تكسي
          </SectionBtn>
          <SectionBtn active={section === "categories"} onClick={() => goSection("categories")} icon={<LayoutGrid className="h-4 w-4" />}>
            الأقسام
          </SectionBtn>
          <SectionBtn active={section === "ads"} onClick={() => goSection("ads")} icon={<ImageIcon className="h-4 w-4" />}>
            الإعلانات
          </SectionBtn>
          <SectionBtn active={section === "areas"} onClick={() => goSection("areas")} icon={<MapPin className="h-4 w-4" />}>
            اداره المناطق
          </SectionBtn>
          <SectionBtn
            active={section === "notifs"}
            onClick={() => goSection("notifs")}
            icon={
              <span className="relative">
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full bg-destructive text-[8px] font-black text-destructive-foreground">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </span>
            }
          >
            الإشعارات
          </SectionBtn>
          <SectionBtn active={section === "support"} onClick={() => goSection("support")} icon={<LifeBuoy className="h-4 w-4" />}>
            دردشة الدعم
          </SectionBtn>
        </nav>

        {section === "areas" ? (
          <AreasPanel />
        ) : section === "support" ? (
          <AdminSupportChat />
        ) : section === "general" ? (
          <GeneralStoresPanel />
        ) : !area ? (
          <AreaSelector title={SECTION_LABELS[section]} onPick={setArea} />
        ) : (
          <>
            <AreaScopeBar area={area} onChange={() => setArea(null)} />
            {section === "apps" && <ApplicationsPanel areaId={area.id} />}
            {section === "orders" && <OrdersPanel areaId={area.id} />}
            {section === "stores" && <StoresPanel areaId={area.id} />}
            {section === "drivers" && <DriversPanel areaId={area.id} />}
            {section === "taxi" && <TaxiPanel areaId={area.id} />}
            {section === "categories" && <AppCategoriesPanel areaId={area.id} />}
            {section === "ads" && <AdsPanel areaId={area.id} />}
            {section === "notifs" && <NotificationsPanel areaId={area.id} />}
          </>
        )}
      </main>
    </>
  );
}

/* ---------------- Area scoping (إدارة المناطق) ---------------- */

const SECTION_LABELS: Record<Section, string> = {
  apps: "الطلبات",
  orders: "طلبات الزبائن",
  stores: "المتاجر",
  general: "العامة",
  drivers: "المندوبين",
  taxi: "تكسي",
  categories: "الأقسام",
  ads: "الإعلانات",
  areas: "اداره المناطق",
  notifs: "الإشعارات",
  support: "دردشة الدعم",
};

type PickedArea = { id: string; name_ar: string; city: string | null; is_active: boolean };

/** The single source of areas — exactly the ones added in «اداره المناطق». */
function AreaSelector({ title, onPick }: { title: string; onPick: (a: PickedArea) => void }) {
  const [areas, setAreas] = useState<PickedArea[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await adminListAreasForPicker();
      setAreas(res.areas as PickedArea[]);
    } catch (e) {
      window.alert((e as Error).message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const ch = supabase
      .channel("admin_area_picker")
      .on("postgres_changes", { event: "*", schema: "public", table: "delivery_areas" }, () => {
        void load();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  return (
    <section className="space-y-3">
      <div className="rounded-2xl bg-card p-4 shadow-soft">
        <p className="text-sm font-black">{title} — اختر المنطقة</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          تُعرض البيانات الخاصة بالمنطقة المختارة فقط.
        </p>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : areas.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">
          لا توجد مناطق. أضف المناطق من «اداره المناطق».
        </p>
      ) : (
        <div className="space-y-2">
          {areas.map((a) => (
            <button
              key={a.id}
              onClick={() => onPick(a)}
              className="flex w-full items-center gap-3 rounded-2xl bg-card p-4 text-right shadow-soft"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <MapPin className="h-5 w-5 text-primary" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-black">{a.name_ar}</span>
                {a.city && (
                  <span className="block truncate text-[11px] text-muted-foreground">{a.city}</span>
                )}
              </span>
              <Badge tone={a.is_active ? "success" : "muted"}>{a.is_active ? "نشطة" : "متوقفة"}</Badge>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function AreaScopeBar({ area, onChange }: { area: PickedArea; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-primary/10 px-4 py-2.5">
      <p className="flex items-center gap-2 text-xs font-black text-primary">
        <MapPin className="h-4 w-4" /> المنطقة: {area.name_ar}
      </p>
      <button onClick={onChange} className="rounded-full bg-background px-3 py-1.5 text-[11px] font-black">
        تغيير المنطقة
      </button>
    </div>
  );
}

/* ---------------- Applications ---------------- */

function ApplicationsPanel({ areaId }: { areaId: string }) {
  const [tab, setTab] = useState<AppKind>("merchant");
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [rows, setRows] = useState<Application[]>([]);
  const [fetching, setFetching] = useState(false);

  const table = tab === "merchant" ? "merchant_applications" : "driver_applications";

  const load = useCallback(async () => {
    setFetching(true);
    try {
      const res = await adminAreaApplications({ data: { area_id: areaId, kind: tab, status } });
      setRows((res.rows ?? []) as unknown as Application[]);
    } catch {
      setRows([]);
    }
    setFetching(false);
  }, [areaId, tab, status]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`admin_apps_${table}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        load,
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load, table]);

  const act = async (id: string, next: "approved" | "rejected") => {
    const note = next === "rejected" ? window.prompt("سبب الرفض (اختياري)") : null;
    let password = "";
    try {
      password = sessionStorage.getItem("thawani_admin_pass") ?? "";
    } catch {
      // ignore
    }
    if (!password) {
      password = window.prompt("أعد إدخال كلمة مرور الإدارة") ?? "";
      if (!password) return;
    }
    try {
      await adminActOnApplication({
        data: { password, kind: tab, id, decision: next, note: note || null },
      });
      load();
    } catch (e) {
      window.alert((e as Error).message || "تعذّر تنفيذ الإجراء");
    }
  };

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-2 gap-2 rounded-full bg-muted p-1">
        <TabBtn active={tab === "merchant"} onClick={() => setTab("merchant")} icon={<Store className="h-4 w-4" />}>
          أصحاب المتاجر
        </TabBtn>
        <TabBtn active={tab === "driver"} onClick={() => setTab("driver")} icon={<Bike className="h-4 w-4" />}>
          المندوبين
        </TabBtn>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {(["pending", "approved", "rejected"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold ${
              status === s ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
            }`}
          >
            {s === "pending" ? "قيد المراجعة" : s === "approved" ? "المقبولة" : "المرفوضة"}
          </button>
        ))}
      </div>

      {fetching ? (
        <p className="text-center text-sm text-muted-foreground">جارٍ التحميل...</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">
          لا توجد طلبات في هذه القائمة.
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <article key={r.id} className="rounded-2xl bg-card p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-black">{r.full_name}</p>
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    {r.phone}
                  </p>
                  {r.email && (
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      {r.email}
                    </p>
                  )}
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    تاريخ التسجيل: {new Date(r.created_at).toLocaleDateString("ar-IQ")}
                  </p>
                  {tab === "merchant" && r.store_name && (
                    <p className="mt-1 text-xs text-foreground">المتجر: {r.store_name}</p>
                  )}
                  {tab === "driver" && r.vehicle_type && (
                    <p className="mt-1 text-xs text-foreground">المركبة: {r.vehicle_type}</p>
                  )}
                  {r.admin_note && <p className="mt-1 text-xs text-muted-foreground">ملاحظة: {r.admin_note}</p>}
                </div>
                {status === "pending" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => act(r.id, "approved")}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-success text-success-foreground"
                      title="قبول"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => act(r.id, "rejected")}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
                      title="رفض"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------------- Helpers ---------------- */

function getAdminPass(): string {
  try {
    return (
      sessionStorage.getItem("thawani_admin_pass") ||
      localStorage.getItem("thawani_admin_pass") ||
      ""
    );
  } catch {
    return "";
  }
}

/* ---------------- Stores ---------------- */

type StoreFull = StoreRow & {
  logo_url?: string | null;
  cover_url?: string | null;
  description?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  delivery_available?: boolean;
  commission_type?: string;
  commission_amount?: number;
};

const STORE_CATEGORIES: { value: string; label: string }[] = [
  { value: "restaurants", label: "مطعم" },
  { value: "cosmetics", label: "كوزمتك" },
  { value: "grocery", label: "بقالة" },
  { value: "sweets", label: "حلويات" },
  { value: "drinks", label: "مشروبات" },
];

/** Built-in store categories + the sections the admin created for the home screen. */
function useStoreCategories(): { value: string; label: string }[] {
  const { categories } = useAppCategoryOptions();
  const extra = categories.filter((c) => !STORE_CATEGORIES.some((b) => b.value === c.value));
  return [...STORE_CATEGORIES, ...extra];
}

function StoresPanel({ areaId }: { areaId: string }) {
  const [rows, setRows] = useState<StoreFull[]>([]);
  const [fetching, setFetching] = useState(false);
  const [editing, setEditing] = useState<StoreFull | null>(null);
  const [creating, setCreating] = useState(false);
  const [managingProducts, setManagingProducts] = useState<StoreRow | null>(null);
  const storeCategories = useStoreCategories();

  const load = useCallback(async () => {
    setFetching(true);
    try {
      const res = await adminAreaStores({ data: { area_id: areaId } });
      setRows((res.rows ?? []) as unknown as StoreFull[]);
    } catch {
      setRows([]);
    }
    setFetching(false);
  }, [areaId]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin_stores")
      .on("postgres_changes", { event: "*", schema: "public", table: "stores" }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  const password = getAdminPass();

  const toggleOpen = async (r: StoreFull) => {
    await adminSaveStore({
      data: {
        password, id: r.id, name: r.name, category: r.category, phone: r.phone,
        address: r.address ?? null, description: r.description ?? null,
        working_hours: r.working_hours, logo_url: r.logo_url ?? null, cover_url: r.cover_url ?? null,
        latitude: r.latitude ?? null, longitude: r.longitude ?? null,
        commission_rate: Number(r.commission_rate),
        commission_type: (r.commission_type as "percent" | "fixed") ?? "percent",
        commission_amount: Number(r.commission_amount ?? 0),
        delivery_available: r.delivery_available ?? true,
        is_open: !r.is_open,
        area_id: (r as { area_id?: string | null }).area_id ?? areaId,
      },
    });
  };
  const toggleStatus = async (r: StoreFull) => {
    await supabase
      .from("stores")
      .update({ status: r.status === "active" ? "suspended" : "active" })
      .eq("id", r.id);
  };
  const remove = async (r: StoreFull) => {
    if (!window.confirm(`حذف المتجر "${r.name}"؟`)) return;
    try {
      await adminDeleteStore({ data: { password, id: r.id } });
    } catch (e) { window.alert((e as Error).message); }
  };

  if (managingProducts) {
    return <ProductsPanel store={managingProducts} onBack={() => setManagingProducts(null)} />;
  }

  return (
    <section className="space-y-3">
      <button
        onClick={() => setCreating(true)}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground shadow-soft"
      >
        <Plus className="h-4 w-4" /> إضافة متجر
      </button>

      {fetching && rows.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">جارٍ التحميل...</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">
          لا توجد متاجر مسجّلة بعد. اضغط على "إضافة متجر" لبدء الإضافة.
        </p>
      ) : (
        rows.map((r) => (
          <article key={r.id} className="overflow-hidden rounded-2xl bg-card shadow-soft">
            {r.cover_url && (
              <img src={r.cover_url} alt="" className="h-24 w-full object-cover" />
            )}
            <div className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  {r.logo_url ? (
                    <img src={r.logo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <Store className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-black">{r.name}</p>
                    {r.category && (
                      <p className="text-xs text-muted-foreground">
                        {storeCategories.find((c) => c.value === r.category)?.label ?? r.category}
                      </p>
                    )}
                    {r.phone && <p className="text-xs text-muted-foreground" dir="ltr">{r.phone}</p>}
                    <p className="mt-1 text-xs font-bold text-primary">
                      <Percent className="inline h-3 w-3" /> {r.commission_type === "fixed"
                        ? `${Number(r.commission_amount ?? 0).toLocaleString("ar-IQ")} د.ع`
                        : `${r.commission_rate}%`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 text-[10px] font-black">
                  <Badge tone={r.is_open ? "success" : "muted"}>{r.is_open ? "متاح" : "مغلق"}</Badge>
                  <Badge tone={r.status === "active" ? "success" : "danger"}>
                    {r.status === "active" ? "نشط" : "موقوف"}
                  </Badge>
                  {r.delivery_available === false && <Badge tone="muted">بدون توصيل</Badge>}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <IconBtn onClick={() => setManagingProducts(r)} label="المنتجات">
                  <Package className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn onClick={() => setEditing(r)} label="تعديل">
                  <Pencil className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn onClick={() => toggleOpen(r)} label={r.is_open ? "إغلاق" : "فتح"}>
                  <Power className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn onClick={() => toggleStatus(r)} label={r.status === "active" ? "إيقاف" : "تفعيل"}>
                  <ShieldCheck className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn onClick={() => remove(r)} label="حذف" tone="danger">
                  <Trash2 className="h-3.5 w-3.5" />
                </IconBtn>
              </div>
            </div>
          </article>
        ))
      )}

      {(creating || editing) && (
        <StoreEditor
          areaId={areaId}
          store={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </section>
  );
}

function StoreEditor({
  store, areaId, onClose, onSaved,
}: { store: StoreFull | null; areaId: string; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(store?.name ?? "");
  const [category, setCategory] = useState(store?.category ?? "restaurants");
  const [phone, setPhone] = useState(store?.phone ?? "");
  const [address, setAddress] = useState(store?.address ?? "");
  const [description, setDescription] = useState(store?.description ?? "");
  const [hours, setHours] = useState(store?.working_hours ?? "");
  const [commissionType, setCommissionType] = useState<"percent" | "fixed">(
    (store?.commission_type as "percent" | "fixed") ?? "percent",
  );
  const [commissionRate, setCommissionRate] = useState(String(store?.commission_rate ?? 15));
  const [commissionAmount, setCommissionAmount] = useState(String(store?.commission_amount ?? 0));
  const [logoUrl, setLogoUrl] = useState<string>(store?.logo_url ?? "");
  const [coverUrl, setCoverUrl] = useState<string>(store?.cover_url ?? "");
  const [latitude, setLatitude] = useState<string>(store?.latitude != null ? String(store.latitude) : "");
  const [longitude, setLongitude] = useState<string>(store?.longitude != null ? String(store.longitude) : "");
  const [isOpen, setIsOpen] = useState<boolean>(store?.is_open ?? true);
  const [deliveryAvailable, setDeliveryAvailable] = useState<boolean>(store?.delivery_available ?? true);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const storeCategories = useStoreCategories();

  const pickLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    setLogoUrl(await compressAndUploadImage(f, "stores", { maxWidth: 400, quality: 0.75 }));
  };
  const pickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    setCoverUrl(await compressAndUploadImage(f, "stores", { maxWidth: 1400, quality: 0.75 }));
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) { window.alert("الموقع الجغرافي غير مدعوم"); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setLocating(false);
      },
      () => { setLocating(false); window.alert("تعذّر تحديد الموقع"); },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const save = async () => {
    if (!name.trim()) { window.alert("اسم المتجر مطلوب"); return; }
    setSaving(true);
    try {
      await adminSaveStore({
        data: {
          password: getAdminPass(),
          id: store?.id,
          name: name.trim(),
          category: category || null,
          phone: phone || null,
          address: address || null,
          description: description || null,
          working_hours: hours || null,
          logo_url: logoUrl || null,
          cover_url: coverUrl || null,
          latitude: latitude ? Number(latitude) : null,
          longitude: longitude ? Number(longitude) : null,
          commission_rate: Number(commissionRate) || 0,
          commission_type: commissionType,
          commission_amount: Number(commissionAmount) || 0,
          delivery_available: deliveryAvailable,
          is_open: isOpen,
          area_id: areaId,
        },
      });
      onSaved();
    } catch (e) { window.alert((e as Error).message); } finally { setSaving(false); }
  };

  return (
    <Modal title={store ? "تعديل المتجر" : "متجر جديد"} onClose={onClose}>
      <ImagePicker url={coverUrl} onPick={pickCover} label="صورة الغلاف" />
      <ImagePicker url={logoUrl} onPick={pickLogo} label="شعار المتجر" />
      <Field label="اسم المتجر" value={name} onChange={setName} />

      <div>
        <label className="mb-1 block text-xs font-bold text-muted-foreground">التصنيف</label>
        <select value={category} onChange={(e) => setCategory(e.target.value)}
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm">
          {storeCategories.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>

      <Field label="الوصف" value={description} onChange={setDescription} multiline />
      <Field label="الهاتف" value={phone} onChange={setPhone} dir="ltr" />
      <Field label="العنوان" value={address} onChange={setAddress} />

      <div className="space-y-2">
        <label className="block text-xs font-bold text-muted-foreground">الموقع على الخريطة</label>
        <div className="grid grid-cols-2 gap-2">
          <input value={latitude} onChange={(e) => setLatitude(e.target.value)}
            placeholder="خط العرض" dir="ltr"
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <input value={longitude} onChange={(e) => setLongitude(e.target.value)}
            placeholder="خط الطول" dir="ltr"
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
        </div>
        <button type="button" onClick={useMyLocation}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-muted py-2 text-xs font-black">
          <MapPin className="h-3.5 w-3.5" />
          {locating ? "جارٍ التحديد..." : "استخدام موقعي الحالي"}
        </button>
        {latitude && longitude && (
          <a href={`https://www.google.com/maps?q=${latitude},${longitude}`} target="_blank" rel="noreferrer"
            className="block text-center text-[11px] font-bold text-primary underline">
            عرض على خرائط جوجل
          </a>
        )}
      </div>

      <Field label="أوقات الدوام" value={hours} onChange={setHours} />

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setIsOpen(true)}
          className={`rounded-xl py-2 text-xs font-black ${isOpen ? "bg-success text-success-foreground" : "bg-muted"}`}>
          متاح
        </button>
        <button type="button" onClick={() => setIsOpen(false)}
          className={`rounded-xl py-2 text-xs font-black ${!isOpen ? "bg-destructive text-destructive-foreground" : "bg-muted"}`}>
          غير متاح
        </button>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2">
        <span className="text-xs font-bold">التوصيل متاح</span>
        <button type="button" onClick={() => setDeliveryAvailable((v) => !v)}
          className={`h-6 w-11 rounded-full transition-colors ${deliveryAvailable ? "bg-primary" : "bg-border"}`}>
          <span className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            deliveryAvailable ? "translate-x-0.5" : "translate-x-[22px]"}`} />
        </button>
      </div>

      <div className="space-y-2">
        <label className="block text-xs font-bold text-muted-foreground">العمولة</label>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setCommissionType("percent")}
            className={`rounded-xl py-2 text-xs font-black ${commissionType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
            نسبة مئوية %
          </button>
          <button type="button" onClick={() => setCommissionType("fixed")}
            className={`rounded-xl py-2 text-xs font-black ${commissionType === "fixed" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
            مبلغ ثابت
          </button>
        </div>
        {commissionType === "percent" ? (
          <Field label="نسبة العمولة %" value={commissionRate} onChange={setCommissionRate} type="number" />
        ) : (
          <Field label="مبلغ العمولة (د.ع)" value={commissionAmount} onChange={setCommissionAmount} type="number" />
        )}
      </div>

      <SaveBtn onClick={save} loading={saving} />
    </Modal>
  );
}

/* ---------------- Products ---------------- */

type ProductRow = {
  id: string;
  store_id: string;
  name_ar: string;
  description: string | null;
  price_iqd: number;
  discount_price_iqd?: number | null;
  discount_active?: boolean | null;
  image_url: string | null;
  category: string | null;
  is_available: boolean;
  sort_order: number;
};

function ProductsPanel({ store, onBack }: { store: StoreRow; onBack: () => void }) {
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [creating, setCreating] = useState(false);
  const password = getAdminPass();

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("products").select("*").eq("store_id", store.id)
      .order("sort_order").order("created_at", { ascending: false });
    setRows((data ?? []) as ProductRow[]);
  }, [store.id]);

  useEffect(() => { load(); }, [load]);

  const del = async (p: ProductRow) => {
    if (!window.confirm(`حذف "${p.name_ar}"؟`)) return;
    try {
      await adminDeleteProduct({ data: { password, id: p.id } });
      load();
    } catch (e) { window.alert((e as Error).message); }
  };
  const toggle = async (p: ProductRow) => {
    try {
      await adminSaveProduct({
        data: {
          password, id: p.id, store_id: p.store_id, name_ar: p.name_ar,
          description: p.description, price_iqd: p.price_iqd, image_url: p.image_url,
          category: p.category, is_available: !p.is_available, sort_order: p.sort_order,
        },
      });
      load();
    } catch (e) { window.alert((e as Error).message); }
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-black">
          <ArrowRight className="h-4 w-4" /> رجوع
        </button>
        <div className="min-w-0 text-right">
          <p className="text-xs text-muted-foreground">منتجات</p>
          <p className="truncate text-sm font-black">{store.name}</p>
        </div>
      </div>
      <button onClick={() => setCreating(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground">
        <Plus className="h-4 w-4" /> إضافة منتج جديد
      </button>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">
          لا توجد منتجات بعد.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {rows.map((p) => (
            <article key={p.id} className="overflow-hidden rounded-2xl bg-card shadow-soft">
              {p.image_url ? (
                <img src={p.image_url} alt="" className="h-28 w-full object-cover" />
              ) : (
                <div className="flex h-28 w-full items-center justify-center bg-muted">
                  <Package className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
              <div className="space-y-1 p-3">
                <p className="truncate text-sm font-black">{p.name_ar}</p>
                <p><OfferPrice price={p.price_iqd} discount={p.discount_active ? p.discount_price_iqd : null} /></p>
                <Badge tone={p.is_available ? "success" : "muted"}>{p.is_available ? "متوفر" : "غير متوفر"}</Badge>
                <div className="flex gap-1 pt-1">
                  <IconBtn onClick={() => setEditing(p)} label="تعديل"><Pencil className="h-3 w-3" /></IconBtn>
                  <IconBtn onClick={() => toggle(p)} label={p.is_available ? "إخفاء" : "إظهار"}><Power className="h-3 w-3" /></IconBtn>
                  <IconBtn onClick={() => del(p)} label="حذف" tone="danger"><Trash2 className="h-3 w-3" /></IconBtn>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {(creating || editing) && (
        <ProductEditor
          storeId={store.id}
          product={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </section>
  );
}

function ProductEditor({
  storeId, product, onClose, onSaved,
}: { storeId: string; product: ProductRow | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(product?.name_ar ?? "");
  const [desc, setDesc] = useState(product?.description ?? "");
  const [price, setPrice] = useState(String(product?.price_iqd ?? ""));
  const [discount, setDiscount] = useState(product?.discount_price_iqd != null ? String(product.discount_price_iqd) : "");
  const [offerActive, setOfferActive] = useState(!!product?.discount_active);
  const [offerErr, setOfferErr] = useState<string | null>(null);
  const [category, setCategory] = useState(product?.category ?? "");
  const [image, setImage] = useState<string>(product?.image_url ?? "");
  const [saving, setSaving] = useState(false);

  const pickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = await compressAndUploadImage(f, "products", { maxWidth: 900, quality: 0.75 });
    setImage(url);
  };

  const save = async () => {
    if (!name.trim() || !price) { window.alert("الاسم والسعر مطلوبان"); return; }
    const priceNum = Math.round(Number(price) || 0);
    const discountNum = discount.trim() ? Number(discount) : null;
    const oErr = validateOffer(priceNum, discountNum, offerActive);
    setOfferErr(oErr);
    if (oErr) return;
    setSaving(true);
    try {
      await adminSaveProduct({
        data: {
          password: getAdminPass(),
          id: product?.id,
          store_id: storeId,
          name_ar: name.trim(),
          description: desc || null,
          price_iqd: Math.round(Number(price) || 0),
          discount_price_iqd: discount.trim() ? Number(discount) : null,
          discount_active: offerActive && !!discount.trim(),
          image_url: image || null,
          category: category || null,
          is_available: product?.is_available ?? true,
          sort_order: product?.sort_order ?? 0,
        },
      });
      onSaved();
    } catch (e) { window.alert((e as Error).message); } finally { setSaving(false); }
  };

  return (
    <Modal title={product ? "تعديل منتج" : "منتج جديد"} onClose={onClose}>
      <ImagePicker url={image} onPick={pickImage} label="صورة المنتج" />
      <Field label="اسم المنتج" value={name} onChange={setName} />
      <Field label="السعر (د.ع)" value={price} onChange={setPrice} type="number" />
      <OfferFields discount={discount} onDiscount={setDiscount} active={offerActive} onActive={setOfferActive} error={offerErr} />
      <Field label="التصنيف" value={category} onChange={setCategory} />
      <Field label="الوصف" value={desc} onChange={setDesc} multiline />
      <SaveBtn onClick={save} loading={saving} />
    </Modal>
  );
}


/* ---------------- Drivers ---------------- */

function DriversPanel({ areaId }: { areaId: string }) {
  const [rows, setRows] = useState<DriverProfile[]>([]);
  const [fetching, setFetching] = useState(false);

  const load = useCallback(async () => {
    setFetching(true);
    try {
      const res = await adminAreaDrivers({ data: { area_id: areaId } });
      setRows((res.rows ?? []) as unknown as DriverProfile[]);
    } catch {
      setRows([]);
    }
    setFetching(false);
  }, [areaId]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async (r: DriverProfile) => {
    await supabase
      .from("profiles")
      .update({ status: r.status === "active" ? "suspended" : "active" })
      .eq("id", r.id);
    load();
  };

  const removeDriverRole = async (r: DriverProfile) => {
    if (!window.confirm(`إزالة صلاحية مندوب عن "${r.full_name ?? ""}"؟`)) return;
    await supabase.from("user_roles").delete().eq("user_id", r.id).eq("role", "driver");
    load();
  };

  if (fetching) return <p className="text-center text-sm text-muted-foreground">جارٍ التحميل...</p>;
  if (rows.length === 0)
    return (
      <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">
        لا يوجد مندوبون بعد.
      </p>
    );

  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <article key={r.id} className="rounded-2xl bg-card p-4 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-black">{r.full_name ?? "—"}</p>
              <p className="text-xs text-muted-foreground" dir="ltr">
                {r.phone ?? "—"}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                مسجّل منذ {new Date(r.created_at).toLocaleDateString("ar-IQ")}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                إحصائيات الطلبات والأرباح تظهر عند تفعيل نظام الطلبات.
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Badge tone={r.status === "active" ? "success" : "danger"}>
                {r.status === "active" ? "نشط" : "موقوف"}
              </Badge>
              <div className="flex gap-2">
                <IconBtn onClick={() => toggleStatus(r)} label={r.status === "active" ? "إيقاف" : "تفعيل"}>
                  <ShieldCheck className="h-3.5 w-3.5" />
                </IconBtn>
                <IconBtn onClick={() => removeDriverRole(r)} label="إزالة" tone="danger">
                  <Trash2 className="h-3.5 w-3.5" />
                </IconBtn>
              </div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

/* ---------------- Notifications ---------------- */

function BroadcastComposer({ areaId }: { areaId: string }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  // Same id while the text is unchanged, so a retry never sends a duplicate.
  const draft = useRef<{ id: string; text: string } | null>(null);
  const [sent, setSent] = useState<
    { id: string; title: string; body: string; created_at: string }[]
  >([]);

  const loadSent = useCallback(async () => {
    try {
      const res = await adminAreaNotifications({ data: { area_id: areaId } });
      setSent((res.broadcasts ?? []) as unknown as typeof sent);
    } catch {
      setSent([]);
    }
  }, [areaId]);

  useEffect(() => {
    loadSent();
  }, [loadSent]);

  const send = async () => {
    if (!body.trim()) return;
    setSending(true);
    setMsg(null);
    try {
      const text = JSON.stringify([areaId, title.trim(), body.trim()]);
      if (draft.current?.text !== text) draft.current = { id: crypto.randomUUID(), text };
      const { id } = draft.current;
      let push = await adminSendBroadcast({
        data: { id, title: title.trim() || undefined, body: body.trim(), area_id: areaId },
      });
      let accepted = push.sent;
      let failed = push.failed;
      let iphones = push.reasons["IPHONE_NOT_LINKED"] ?? 0;
      while (push.remaining > 0 && !push.unavailable) {
        push = await adminContinueBroadcast({ data: { id } });
        accepted += push.sent;
        failed += push.failed;
        iphones += push.reasons["IPHONE_NOT_LINKED"] ?? 0;
      }
      loadSent();
      if (push.unavailable) {
        setMsg("ظهر الإشعار في الجرس، لكن تعذّر إرساله للهواتف. اضغط إرسال مرة أخرى للمحاولة.");
      } else {
        draft.current = null;
        setTitle("");
        setBody("");
        setMsg(
          `ظهر الإشعار في الجرس وأُرسل إلى ${accepted} هاتف` +
            (failed > 0 ? `، وتعذّر إرساله إلى ${failed}` : "") +
            (iphones > 0 ? ` (منها ${iphones} آيفون غير مربوط بالإشعارات)` : ""),
        );
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "تعذر الإرسال");
    }
    setSending(false);
  };

  const remove = async (id: string) => {
    try {
      await adminDeleteBroadcast({ data: { id } });
      loadSent();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3 rounded-2xl bg-card p-4 shadow-soft">
      <p className="text-sm font-black">إرسال إشعار جديد</p>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="عنوان الإشعار (اختياري)"
        className="w-full rounded-xl bg-muted px-3 py-2.5 text-sm outline-none"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="اكتب نص الإشعار هنا..."
        rows={4}
        className="w-full resize-none rounded-xl bg-muted px-3 py-2.5 text-sm outline-none"
      />
      <button
        onClick={send}
        disabled={sending || !body.trim()}
        className="w-full rounded-full bg-primary py-2.5 text-sm font-black text-primary-foreground disabled:opacity-50"
      >
        {sending ? "جارٍ الإرسال..." : "إرسال الإشعار"}
      </button>
      {msg && <p className="text-center text-xs font-bold text-muted-foreground">{msg}</p>}

      {sent.length > 0 && (
        <div className="space-y-2 border-t border-border/40 pt-3">
          <p className="text-[11px] font-black text-muted-foreground">الإشعارات المرسلة</p>
          {sent.map((n) => (
            <div key={n.id} className="flex items-start gap-2 rounded-xl bg-muted/60 p-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black">{n.title}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{n.body}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {new Date(n.created_at).toLocaleString("ar-IQ")}
                </p>
              </div>
              <button
                onClick={() => remove(n.id)}
                className="rounded-lg p-1.5 text-destructive"
                aria-label="حذف"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}



function MerchantPushTester() {
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<{
    total: number;
    accepted: number;
    failed: number;
    no_token: number;
    results: MerchantPushResult[];
  } | null>(null);

  const run = async () => {
    setConfirming(false);
    setRunning(true);
    setError(null);
    setReport(null);
    try {
      const res = await adminTestMerchantPush();
      setReport(res as typeof report);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تنفيذ الاختبار");
    }
    setRunning(false);
  };

  const ok = (report?.results ?? []).filter((r) => r.status === "accepted");
  const bad = (report?.results ?? []).filter((r) => r.status !== "accepted");
  const fmt = (t: string) => new Date(t).toLocaleString("ar-IQ");

  return (
    <div className="space-y-3 rounded-2xl bg-card p-4 shadow-soft">
      <p className="text-sm font-black">اختبار إشعارات أصحاب المتاجر</p>
      <button
        onClick={() => setConfirming(true)}
        disabled={running}
        className="w-full rounded-full bg-muted py-2.5 text-sm font-black disabled:opacity-50"
      >
        {running ? "جاري إرسال الإشعارات..." : "🧪 إرسال إشعار تجريبي لأصحاب المتاجر"}
      </button>

      {confirming && (
        <div className="space-y-3 rounded-xl border border-border/60 bg-muted/50 p-3">
          <p className="text-xs font-bold">
            سيتم إرسال إشعار تجريبي إلى جميع أصحاب المتاجر المسجلين حاليًا. هل تريد المتابعة؟
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setConfirming(false)}
              className="flex-1 rounded-full bg-card py-2 text-xs font-black"
            >
              إلغاء
            </button>
            <button
              onClick={run}
              className="flex-1 rounded-full bg-primary py-2 text-xs font-black text-primary-foreground"
            >
              إرسال الاختبار
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-center text-xs font-bold text-destructive">{error}</p>}

      {report && (
        <div className="space-y-3 border-t border-border/40 pt-3">
          <div className="grid grid-cols-2 gap-2 text-[11px] font-black">
            <div className="rounded-xl bg-muted/60 p-2">إجمالي أصحاب المتاجر: {report.total}</div>
            <div className="rounded-xl bg-muted/60 p-2">قبِلها FCM: {report.accepted}</div>
            <div className="rounded-xl bg-muted/60 p-2">فشل الإرسال: {report.failed}</div>
            <div className="rounded-xl bg-muted/60 p-2">بدون FCM Token: {report.no_token}</div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-black text-muted-foreground">✅ الإشعارات الناجحة</p>
            {ok.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">لا يوجد</p>
            ) : (
              ok.map((r) => (
                <div key={r.user_id} className="rounded-xl bg-muted/60 p-2.5">
                  <p className="text-xs font-black">{r.merchant_name}</p>
                  <p className="text-[11px] text-muted-foreground">المتجر: {r.store_name}</p>
                  {r.phone && <p className="text-[11px] text-muted-foreground">الهاتف: {r.phone}</p>}
                  <p className="text-[11px] text-muted-foreground">الحالة: تم قبول الإرسال من FCM</p>
                  <p className="text-[10px] text-muted-foreground">{fmt(r.attempted_at)}</p>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-black text-muted-foreground">❌ الإشعارات الفاشلة</p>
            {bad.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">لا يوجد</p>
            ) : (
              bad.map((r) => (
                <div key={r.user_id} className="rounded-xl bg-destructive/10 p-2.5">
                  <p className="text-xs font-black">{r.merchant_name}</p>
                  <p className="text-[11px] text-muted-foreground">المتجر: {r.store_name}</p>
                  {r.phone && <p className="text-[11px] text-muted-foreground">الهاتف: {r.phone}</p>}
                  <p className="text-[11px] text-muted-foreground">
                    FCM Token: {r.has_token ? "موجود" : "غير موجود"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    الحالة: {r.status === "no_token" ? "⚠️ لا يوجد FCM Token" : "❌ فشل الإرسال"}
                  </p>
                  {r.detail && (
                    <p className="break-all text-[11px] text-muted-foreground">السبب: {r.detail}</p>
                  )}
                  <p className="text-[10px] text-muted-foreground">{fmt(r.attempted_at)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationsPanel({ areaId }: { areaId: string }) {
  const [rows, setRows] = useState<AdminNotif[]>([]);
  const [fetching, setFetching] = useState(false);

  const load = useCallback(async () => {
    setFetching(true);
    try {
      const res = await adminAreaNotifications({ data: { area_id: areaId } });
      setRows((res.rows ?? []) as unknown as AdminNotif[]);
    } catch {
      setRows([]);
    }
    setFetching(false);
  }, [areaId]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin_notifs_list")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "admin_notifications" },
        load,
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  const markAllRead = async () => {
    try {
      await adminAreaMarkNotificationsRead({ data: { area_id: areaId } });
    } catch (e) {
      window.alert((e as Error).message);
    }
    load();
  };

  return (
    <section className="space-y-4">
      <BroadcastComposer areaId={areaId} />
      <MerchantPushTester />

      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">إشعارات إدارية فورية</p>
        <button onClick={markAllRead} className="rounded-full bg-muted px-3 py-1.5 text-[11px] font-black">
          تعليم الكل كمقروء
        </button>
      </div>
      {fetching ? (
        <p className="text-center text-sm text-muted-foreground">جارٍ التحميل...</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">
          لا توجد إشعارات.
        </p>
      ) : (
        <div className="space-y-2">
          {rows.map((n) => (
            <article
              key={n.id}
              className={`rounded-2xl p-3 shadow-soft ${n.read_at ? "bg-card" : "bg-primary/5 ring-1 ring-primary/20"}`}
            >
              <p className="text-sm font-black">{n.title}</p>
              {n.body && <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>}
              <p className="mt-1 text-[10px] text-muted-foreground">
                {new Date(n.created_at).toLocaleString("ar-IQ")}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------------- Small UI helpers ---------------- */

function SectionBtn({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-black transition-colors ${
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function TabBtn({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-full py-2 text-xs font-black transition-colors ${
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function Badge({ tone, children }: { tone: "success" | "danger" | "muted"; children: React.ReactNode }) {
  const cls =
    tone === "success"
      ? "bg-success/15 text-success"
      : tone === "danger"
      ? "bg-destructive/15 text-destructive"
      : "bg-muted text-muted-foreground";
  return <span className={`rounded-full px-2 py-0.5 ${cls}`}>{children}</span>;
}

function IconBtn({
  onClick,
  label,
  children,
  tone,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  tone?: "danger";
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-black ${
        tone === "danger" ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground"
      }`}
    >
      {children}
      {label}
    </button>
  );
}

/* ---------------- App categories (home sections) ---------------- */

type AppCategoryRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  image_url: string | null;
  icon_url: string | null;
  is_active: boolean;
  sort_order: number;
};

function AppCategoriesPanel({ areaId }: { areaId: string }) {
  const [rows, setRows] = useState<AppCategoryRow[]>([]);
  const [editing, setEditing] = useState<AppCategoryRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [managingProducts, setManagingProducts] = useState<AppCategoryRow | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await adminListAppCategories({ data: { area_id: areaId } });
      setRows((res.rows ?? []) as AppCategoryRow[]);
    } catch (e) {
      window.alert((e as Error).message);
    }
  }, [areaId]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (r: AppCategoryRow) => {
    try {
      await adminSaveAppCategory({
        data: { id: r.id, key: r.key, name: r.name, description: r.description,
                image_url: r.image_url, icon_url: r.icon_url, is_active: !r.is_active,
                sort_order: r.sort_order, area_id: areaId },
      });
      load();
    } catch (e) { window.alert((e as Error).message); }
  };
  const del = async (r: AppCategoryRow) => {
    if (!window.confirm(`حذف القسم "${r.name}"؟`)) return;
    try { await adminDeleteAppCategory({ data: { id: r.id } }); load(); }
    catch (e) { window.alert((e as Error).message); }
  };

  if (managingProducts) {
    return <CategoryProductsPanel category={managingProducts} onBack={() => setManagingProducts(null)} />;
  }

  return (
    <section className="space-y-3">
      <button onClick={() => setCreating(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground">
        <Plus className="h-4 w-4" /> قسم جديد
      </button>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground">لا توجد أقسام مضافة.</p>
      ) : rows.map((r) => (
        <article key={r.id} className="overflow-hidden rounded-2xl bg-card shadow-soft">
          {r.image_url && <img src={r.image_url} alt="" className="h-28 w-full object-cover" />}
          <div className="space-y-2 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {r.icon_url && <img src={r.icon_url} alt="" className="h-9 w-9 rounded-xl object-cover" />}
                <div className="min-w-0">
                  <p className="truncate text-sm font-black">{r.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground" dir="ltr">{r.key}</p>
                </div>
              </div>
              <Badge tone={r.is_active ? "success" : "muted"}>{r.is_active ? "ظاهر" : "مخفي"}</Badge>
            </div>
            {r.description && <p className="line-clamp-2 text-xs text-muted-foreground">{r.description}</p>}
            <div className="flex flex-wrap gap-2">
              <IconBtn onClick={() => setManagingProducts(r)} label="إضافة منتج"><Package className="h-3.5 w-3.5" /></IconBtn>
              <IconBtn onClick={() => setEditing(r)} label="تعديل"><Pencil className="h-3.5 w-3.5" /></IconBtn>
              <IconBtn onClick={() => toggle(r)} label={r.is_active ? "إخفاء" : "إظهار"}><Power className="h-3.5 w-3.5" /></IconBtn>
              <IconBtn onClick={() => del(r)} label="حذف" tone="danger"><Trash2 className="h-3.5 w-3.5" /></IconBtn>
            </div>
          </div>
        </article>
      ))}
      {(creating || editing) && (
        <AppCategoryEditor
          row={editing}
          areaId={areaId}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </section>
  );
}

function slugify(v: string) {
  return v.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function AppCategoryEditor({ row, areaId, onClose, onSaved }: { row: AppCategoryRow | null; areaId: string; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(row?.name ?? "");
  const [key, setKey] = useState(row?.key ?? "");
  const [description, setDescription] = useState(row?.description ?? "");
  const [image, setImage] = useState(row?.image_url ?? "");
  const [icon, setIcon] = useState(row?.icon_url ?? "");
  const [sortOrder, setSortOrder] = useState(String(row?.sort_order ?? 0));
  const [saving, setSaving] = useState(false);

  const pickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    setImage(await compressAndUploadImage(f, "categories", { maxWidth: 1200, quality: 0.8 }));
  };
  const pickIcon = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    setIcon(await compressAndUploadImage(f, "categories", { maxWidth: 256, quality: 0.85 }));
  };

  const save = async () => {
    const finalKey = slugify(key || name) || `cat-${Date.now()}`;
    if (!name.trim()) { window.alert("اسم القسم مطلوب"); return; }
    if (!icon) { window.alert("الصورة المصغرة (الأيقونة) مطلوبة"); return; }
    setSaving(true);
    try {
      await adminSaveAppCategory({
        data: {
          id: row?.id, key: finalKey, name: name.trim(),
          description: description.trim() || null,
          image_url: image || null, icon_url: icon,
          is_active: row?.is_active ?? true, sort_order: Number(sortOrder) || 0,
          area_id: areaId,
        },
      });
      onSaved();
    } catch (e) { window.alert((e as Error).message); } finally { setSaving(false); }
  };

  return (
    <Modal title={row ? "تعديل قسم" : "قسم جديد"} onClose={onClose}>
      <ImagePicker url={icon} onPick={pickIcon} label="الصورة المصغرة (أيقونة القسم)" />
      <Field label="اسم القسم" value={name} onChange={setName} />
      <div>
        <label className="mb-1 block text-xs font-bold text-muted-foreground">الوصف</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="w-full rounded-xl border border-border bg-background p-3 text-sm"
          placeholder="وصف القسم كما يظهر للزبون"
        />
      </div>
      <ImagePicker url={image} onPick={pickImage} label="صورة كبيرة تظهر مع الوصف (اختياري)" />
      <Field label="المعرف (إنجليزي، يُنشأ تلقائياً)" value={key} onChange={setKey} dir="ltr" />
      <Field label="ترتيب العرض" value={sortOrder} onChange={setSortOrder} type="number" />
      <SaveBtn onClick={save} loading={saving} />
    </Modal>
  );
}

function CategoryProductsPanel({ category, onBack }: { category: AppCategoryRow; onBack: () => void }) {
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await adminListCategoryProducts({ data: { category_key: category.key } });
      setRows((res.rows ?? []) as ProductRow[]);
    } catch (e) { window.alert((e as Error).message); }
  }, [category.key]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (p: ProductRow) => {
    try {
      await adminSaveCategoryProduct({
        data: {
          id: p.id, category_key: category.key, category_name: category.name,
          name_ar: p.name_ar, description: p.description, image_url: p.image_url,
          price_iqd: p.price_iqd, is_available: !p.is_available, sort_order: p.sort_order,
        },
      });
      load();
    } catch (e) { window.alert((e as Error).message); }
  };
  const del = async (p: ProductRow) => {
    if (!window.confirm(`حذف "${p.name_ar}"؟`)) return;
    try { await adminDeleteProduct({ data: { id: p.id } }); load(); }
    catch (e) { window.alert((e as Error).message); }
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-black">
          <ArrowRight className="h-4 w-4" /> رجوع
        </button>
        <div className="min-w-0 text-right">
          <p className="text-xs text-muted-foreground">منتجات القسم</p>
          <p className="truncate text-sm font-black">{category.name}</p>
        </div>
      </div>
      <button onClick={() => setCreating(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground">
        <Plus className="h-4 w-4" /> إضافة منتج
      </button>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">لا توجد منتجات في هذا القسم بعد.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {rows.map((p) => (
            <article key={p.id} className="overflow-hidden rounded-2xl bg-card shadow-soft">
              {p.image_url ? (
                <img src={p.image_url} alt="" className="h-28 w-full object-cover" />
              ) : (
                <div className="flex h-28 w-full items-center justify-center bg-muted">
                  <Package className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
              <div className="space-y-1 p-3">
                <p className="truncate text-sm font-black">{p.name_ar}</p>
                {p.description && <p className="line-clamp-2 text-[11px] text-muted-foreground">{p.description}</p>}
                <p><OfferPrice price={p.price_iqd} discount={p.discount_active ? p.discount_price_iqd : null} /></p>
                <Badge tone={p.is_available ? "success" : "muted"}>{p.is_available ? "متوفر" : "غير متوفر"}</Badge>
                <div className="flex gap-1 pt-1">
                  <IconBtn onClick={() => setEditing(p)} label="تعديل"><Pencil className="h-3 w-3" /></IconBtn>
                  <IconBtn onClick={() => toggle(p)} label={p.is_available ? "إخفاء" : "إظهار"}><Power className="h-3 w-3" /></IconBtn>
                  <IconBtn onClick={() => del(p)} label="حذف" tone="danger"><Trash2 className="h-3 w-3" /></IconBtn>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {(creating || editing) && (
        <CategoryProductEditor
          category={category}
          product={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </section>
  );
}

function CategoryProductEditor({
  category, product, onClose, onSaved,
}: { category: AppCategoryRow; product: ProductRow | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(product?.name_ar ?? "");
  const [desc, setDesc] = useState(product?.description ?? "");
  const [price, setPrice] = useState(String(product?.price_iqd ?? ""));
  const [discount, setDiscount] = useState(product?.discount_price_iqd != null ? String(product.discount_price_iqd) : "");
  const [offerActive, setOfferActive] = useState(!!product?.discount_active);
  const [offerErr, setOfferErr] = useState<string | null>(null);
  const [image, setImage] = useState(product?.image_url ?? "");
  const [saving, setSaving] = useState(false);

  const pickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    setImage(await compressAndUploadImage(f, "products", { maxWidth: 900, quality: 0.75 }));
  };

  const save = async () => {
    if (!name.trim()) { window.alert("اسم المنتج مطلوب"); return; }
    const priceNum = Math.round(Number(price) || 0);
    const discountNum = discount.trim() ? Number(discount) : null;
    const oErr = validateOffer(priceNum, discountNum, offerActive);
    setOfferErr(oErr);
    if (oErr) return;
    setSaving(true);
    try {
      await adminSaveCategoryProduct({
        data: {
          id: product?.id,
          category_key: category.key,
          category_name: category.name,
          name_ar: name.trim(),
          description: desc.trim() || null,
          image_url: image || null,
          price_iqd: Math.round(Number(price) || 0),
          discount_price_iqd: discount.trim() ? Number(discount) : null,
          discount_active: offerActive && !!discount.trim(),
          is_available: product?.is_available ?? true,
          sort_order: product?.sort_order ?? 0,
        },
      });
      onSaved();
    } catch (e) { window.alert((e as Error).message); } finally { setSaving(false); }
  };

  return (
    <Modal title={product ? "تعديل منتج" : "إضافة منتج"} onClose={onClose}>
      <ImagePicker url={image} onPick={pickImage} label="صورة المنتج" />
      <Field label="اسم المنتج" value={name} onChange={setName} />
      <Field label="الوصف" value={desc} onChange={setDesc} multiline />
      <Field label="السعر (د.ع)" value={price} onChange={setPrice} type="number" />
      <OfferFields discount={discount} onDiscount={setDiscount} active={offerActive} onActive={setOfferActive} error={offerErr} />
      <SaveBtn onClick={save} loading={saving} />
    </Modal>
  );
}

/* ---------------- Ads ---------------- */

type AdRow = {
  id: string;
  title: string;
  image_url: string;
  link_url: string | null;
  position: string;
  category: string | null;
  is_active: boolean;
  sort_order: number;
  store_id?: string | null;
};


function AdsPanel({ areaId }: { areaId: string }) {
  const [rows, setRows] = useState<AdRow[]>([]);
  const [editing, setEditing] = useState<AdRow | null>(null);
  const [creating, setCreating] = useState(false);
  const password = getAdminPass();

  const load = useCallback(async () => {
    try {
      const res = await adminAreaAds({ data: { area_id: areaId } });
      setRows((res.rows ?? []) as unknown as AdRow[]);
    } catch {
      setRows([]);
    }
  }, [areaId]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (r: AdRow) => {
    try {
      await adminSaveAd({
        data: { password, id: r.id, title: r.title, image_url: r.image_url, link_url: r.link_url,
                position: r.position, category: r.category, is_active: !r.is_active,
                sort_order: r.sort_order, area_id: areaId, store_id: r.store_id ?? null },
      });
      load();
    } catch (e) { window.alert((e as Error).message); }
  };

  const del = async (r: AdRow) => {
    if (!window.confirm(`حذف الإعلان "${r.title}"؟`)) return;
    try { await adminDeleteAd({ data: { password, id: r.id } }); load(); }
    catch (e) { window.alert((e as Error).message); }
  };

  return (
    <section className="space-y-3">
      <button onClick={() => setCreating(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground">
        <Plus className="h-4 w-4" /> إعلان جديد
      </button>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">لا توجد إعلانات.</p>
      ) : rows.map((r) => (
        <article key={r.id} className="overflow-hidden rounded-2xl bg-card shadow-soft">
          <img src={r.image_url} alt="" className="h-32 w-full object-cover" />
          <div className="space-y-2 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-black">{r.title}</p>
                <p className="text-xs text-muted-foreground">{r.position}{r.category ? ` · ${r.category}` : ""}</p>
              </div>
              <Badge tone={r.is_active ? "success" : "muted"}>{r.is_active ? "نشط" : "متوقف"}</Badge>
            </div>
            <div className="flex gap-2">
              <IconBtn onClick={() => setEditing(r)} label="تعديل"><Pencil className="h-3.5 w-3.5" /></IconBtn>
              <IconBtn onClick={() => toggle(r)} label={r.is_active ? "إيقاف" : "تفعيل"}><Power className="h-3.5 w-3.5" /></IconBtn>
              <IconBtn onClick={() => del(r)} label="حذف" tone="danger"><Trash2 className="h-3.5 w-3.5" /></IconBtn>
            </div>
          </div>
        </article>
      ))}
      {(creating || editing) && (
        <AdEditor
          ad={editing}
          areaId={areaId}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); load(); }}
        />
      )}
    </section>
  );
}

function AdEditor({ ad, areaId, onClose, onSaved }: { ad: AdRow | null; areaId: string; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(ad?.title ?? "");
  const [link, setLink] = useState(ad?.link_url ?? "");
  const [pos, setPos] = useState(ad?.position ?? "home_top");
  const [category, setCategory] = useState(ad?.category ?? "");
  const [image, setImage] = useState(ad?.image_url ?? "");
  const [sortOrder, setSortOrder] = useState(String(ad?.sort_order ?? 0));
  const [storeId, setStoreId] = useState(ad?.store_id ?? "");
  const [storeOptions, setStoreOptions] = useState<{ id: string; name: string; category: string | null }[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await adminAreaStores({ data: { area_id: areaId } });
        if (!alive) return;
        setStoreOptions(
          ((res.rows ?? []) as { id: string; name: string; category: string | null }[]).map((s) => ({
            id: s.id, name: s.name, category: s.category,
          })),
        );
      } catch { if (alive) setStoreOptions([]); }
    })();
    return () => { alive = false; };
  }, [areaId]);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    setImage(await compressAndUploadImage(f, "advertisements", { maxWidth: 1200, quality: 0.8 }));
  };
  const save = async () => {
    if (!title.trim() || !image) { window.alert("العنوان والصورة مطلوبان"); return; }
    setSaving(true);
    try {
      await adminSaveAd({
        data: {
          password: getAdminPass(), id: ad?.id, title: title.trim(), image_url: image,
          link_url: link || null, position: pos, category: category || null,
          is_active: ad?.is_active ?? true, sort_order: Number(sortOrder) || 0,
          area_id: areaId, store_id: storeId || null,
        },
      });
      onSaved();
    } catch (e) { window.alert((e as Error).message); } finally { setSaving(false); }
  };

  return (
    <Modal title={ad ? "تعديل إعلان" : "إعلان جديد"} onClose={onClose}>
      <ImagePicker url={image} onPick={pick} label="صورة الإعلان" />
      <Field label="العنوان" value={title} onChange={setTitle} />
      <Field label="الرابط (اختياري)" value={link} onChange={setLink} dir="ltr" />
      <div>
        <label className="mb-1 block text-xs font-bold text-muted-foreground">ربط الإعلان بمتجر (اختياري)</label>
        <select value={storeId} onChange={(e) => setStoreId(e.target.value)}
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm">
          <option value="">بدون ربط</option>
          {storeOptions.map((s) => (
            <option key={s.id} value={s.id}>{s.name}{s.category ? ` — ${s.category}` : ""}</option>
          ))}
        </select>
        <p className="mt-1 text-[11px] text-muted-foreground">
          عند الربط يفتح الإعلان صفحة المتجر مباشرة، ويظهر فقط لمستخدمي منطقة المتجر.
        </p>
      </div>
      <div>
        <label className="mb-1 block text-xs font-bold text-muted-foreground">الموقع</label>
        <select value={pos} onChange={(e) => setPos(e.target.value)}
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm">
          <option value="home_top">الرئيسية - أعلى</option>
          <option value="home_middle">الرئيسية - وسط</option>
          <option value="category">داخل التصنيف</option>
        </select>
      </div>
      <Field label="التصنيف (لموقع category)" value={category} onChange={setCategory} />
      <Field label="ترتيب العرض" value={sortOrder} onChange={setSortOrder} type="number" />
      <SaveBtn onClick={save} loading={saving} />
    </Modal>
  );
}



/* ---------------- Area Management ---------------- */

type AreaRow = {
  id: string;
  name_ar: string;
  name_en: string | null;
  city: string | null;
  fee_iqd: number;
  min_order_iqd: number;
  is_active: boolean;
  boundary_points?: unknown;
  created_at?: string;
  updated_at?: string;
};

function AreasPanel() {
  const [rows, setRows] = useState<AreaRow[]>([]);
  const [editing, setEditing] = useState<AreaRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);
  const password = getAdminPass();

  const load = useCallback(async () => {
    setFetching(true);
    const { data } = await supabase
      .from("delivery_areas")
      .select("*")
      .order("name_ar");
    setRows((data ?? []) as AreaRow[]);
    setFetching(false);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin_areas")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "delivery_areas" },
        load,
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  const toggle = async (r: AreaRow) => {
    try {
      await adminSaveArea({
        data: {
          password,
          id: r.id,
          name_ar: r.name_ar,
          name_en: r.name_en,
          city: r.city,
          fee_iqd: 0,
          min_order_iqd: 0,
          is_active: !r.is_active,
          boundary_points: parseBoundary(r.boundary_points),
        },
      });
      load();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };

  const del = async (r: AreaRow) => {
    if (
      !window.confirm(
        `تأكيد الحذف: سيتم حذف منطقة "${r.name_ar}" وحدودها نهائياً. هل أنت متأكد؟`,
      )
    )
      return;
    if (!window.confirm("لا يمكن التراجع بعد الحذف. متابعة؟")) return;
    try {
      await adminDeleteArea({ data: { password, id: r.id } });
      load();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };

  return (
    <section className="space-y-4">
      <div className="rounded-2xl bg-card p-4 shadow-soft">
        <p className="mb-1 text-sm font-black">إدارة مناطق التوصيل</p>
        <p className="text-[11px] text-muted-foreground">
          حدد المناطق التي يغطيها التطبيق باستخدام الخريطة التفاعلية. يتم التحقق
          تلقائياً من وقوع موقع الزبون داخل حدود إحدى المناطق.
        </p>
      </div>

      <button
        onClick={() => setCreating(true)}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground shadow-soft"
      >
        <Plus className="h-4 w-4" /> إضافة منطقة جديدة
      </button>

      {fetching && rows.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">جارٍ التحميل...</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">
          لا توجد مناطق مسجّلة. اضغط على "إضافة منطقة جديدة" لبدء التغطية.
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => {
            const pts = parseBoundary(r.boundary_points);
            const open = previewId === r.id;
            const hasBoundary = pts.length >= 3;
            return (
              <article key={r.id} className="rounded-2xl bg-card p-4 shadow-soft">
                <button
                  type="button"
                  onClick={() => setPreviewId(open ? null : r.id)}
                  className="flex w-full items-start justify-between gap-3 text-right"
                >
                  <div className="min-w-0 text-right">
                    <p className="text-sm font-black">{r.name_ar}</p>
                    {r.city && (
                      <p className="text-xs text-muted-foreground">{r.city}</p>
                    )}
                    <p className="mt-1 text-[11px] font-bold text-muted-foreground">
                      {hasBoundary
                        ? `حدود محددة (${pts.length} نقاط)`
                        : "لم يتم تحديد الحدود بعد"}
                    </p>
                    {r.updated_at && (
                      <p className="text-[10px] text-muted-foreground">
                        آخر تحديث: {new Date(r.updated_at).toLocaleDateString("ar-IQ")}
                      </p>
                    )}
                  </div>
                  <Badge tone={r.is_active ? "success" : "muted"}>
                    {r.is_active ? "نشطة" : "متوقفة"}
                  </Badge>
                </button>

                {open && (
                  <div className="mt-3 overflow-hidden rounded-2xl border border-border">
                    {pts.length >= 2 ? (
                      <AreaPolygonEditor points={pts} readOnly height={240} />
                    ) : (
                      <div className="flex h-40 items-center justify-center bg-muted text-sm text-muted-foreground">
                        لا توجد حدود محددة لهذه المنطقة
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <IconBtn onClick={() => setEditing(r)} label="تعديل">
                    <Pencil className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn onClick={() => toggle(r)} label={r.is_active ? "إيقاف" : "تفعيل"}>
                    <Power className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn onClick={() => del(r)} label="حذف" tone="danger">
                    <Trash2 className="h-3.5 w-3.5" />
                  </IconBtn>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {(creating || editing) && (
        <AreaEditor
          area={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            load();
          }}
        />
      )}
    </section>
  );
}

function AreaEditor({
  area,
  onClose,
  onSaved,
}: {
  area: AreaRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [nameAr, setNameAr] = useState(area?.name_ar ?? "");
  const [city, setCity] = useState(area?.city ?? "");
  const [isActive, setIsActive] = useState(area?.is_active ?? true);
  const [points, setPoints] = useState<BoundaryPoint[]>(parseBoundary(area?.boundary_points));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!nameAr.trim()) {
      window.alert("اسم المنطقة مطلوب");
      return;
    }
    if (points.length > 0 && points.length < 3) {
      window.alert("حدود المنطقة تحتاج 3 نقاط على الأقل");
      return;
    }
    setSaving(true);
    try {
      await adminSaveArea({
        data: {
          password: getAdminPass(),
          id: area?.id,
          name_ar: nameAr.trim(),
          name_en: null,
          city: city || null,
          fee_iqd: 0,
          min_order_iqd: 0,
          is_active: isActive,
          boundary_points: points,
        },
      });
      onSaved();
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={area ? "تعديل منطقة" : "إضافة منطقة جديدة"} onClose={onClose}>
      <Field label="اسم المنطقة" value={nameAr} onChange={setNameAr} />
      <Field label="المدينة / المنطقة الفرعية" value={city} onChange={setCity} />

      <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2">
        <span className="text-xs font-bold">المنطقة نشطة</span>
        <button
          type="button"
          onClick={() => setIsActive((v) => !v)}
          className={`h-6 w-11 rounded-full transition-colors ${
            isActive ? "bg-primary" : "bg-border"
          }`}
        >
          <span
            className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
              isActive ? "translate-x-0.5" : "translate-x-[22px]"
            }`}
          />
        </button>
      </div>

      <div className="space-y-2 rounded-2xl bg-card p-3 shadow-soft">
        <p className="text-xs font-black text-foreground">حدود المنطقة على الخريطة</p>
        <p className="text-[11px] text-muted-foreground">
          اضغط على الخريطة لإضافة نقطة، اسحب النقطة لتحريكها، واضغط عليها لحذفها.
          يلزم 3 نقاط على الأقل لإغلاق الحدود.
        </p>
        <AreaPolygonEditor points={points} onChange={setPoints} />
      </div>

      <SaveBtn onClick={save} loading={saving} />
    </Modal>
  );
}

/* ---------------- Shared UI ---------------- */

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-background p-4 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black">{title}</h3>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({
  label, value, onChange, type = "text", dir, multiline,
}: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; dir?: "ltr" | "rtl"; multiline?: boolean;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-bold text-muted-foreground">{label}</label>
      {multiline ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} dir={dir}
          rows={3}
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
      ) : (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} dir={dir}
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm" />
      )}
    </div>
  );
}

function ImagePicker({ url, onPick, label }: {
  url: string; onPick: (e: React.ChangeEvent<HTMLInputElement>) => void; label: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-bold text-muted-foreground">{label}</label>
      <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-3 hover:border-primary">
        {url ? (
          <img src={url} alt="" className="h-16 w-16 rounded-xl object-cover" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-muted">
            <Upload className="h-6 w-6 text-muted-foreground" />
          </div>
        )}
        <span className="text-xs text-muted-foreground">
          {url ? "تغيير الصورة" : "اختر صورة (يتم ضغطها تلقائياً)"}
        </span>
        <input type="file" accept="image/*" onChange={onPick} className="hidden" />
      </label>
    </div>
  );
}

function SaveBtn({ onClick, loading, disabled }: { onClick: () => void; loading: boolean; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={loading || disabled}
      className="mt-2 w-full rounded-full bg-primary py-3 text-sm font-black text-primary-foreground disabled:opacity-60">
      {loading ? "جارٍ الحفظ..." : "حفظ"}
    </button>
  );
}


/* ---------------- Customer Orders (Admin) ---------------- */

type AdminOrderRow = {
  id: string;
  local_order_id: string | null;
  store_id: string;
  customer_name: string | null;
  customer_phone: string;
  address: string;
  notes: string | null;
  items: Array<{ name: string; qty: number; price: number }>;
  subtotal: number;
  delivery_fee: number;
  total: number;
  payment_method: string;
  status: string;
  driver_id: string | null;
  created_at: string;
};

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "قيد مراجعة المتجر",
  accepted: "مقبول من الإدارة",
  preparing: "قيد التحضير",
  ready: "جاهز للاستلام",
  driver_assigned: "تم تعيين المندوب",
  delivered: "تم التوصيل",
  rejected: "مرفوض",
  cancelled: "ملغي",
};

function OrderCard({
  order: o,
  storeName,
  showDelete,
  deleting,
  onDelete,
  onAct,
}: {
  order: AdminOrderRow;
  storeName: string;
  showDelete: boolean;
  deleting: boolean;
  onDelete: (order: AdminOrderRow) => void;
  onAct: (id: string, status: string) => void;
}) {
  return (
    <article className="rounded-2xl bg-card p-4 shadow-soft">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <p className="text-xs font-black text-foreground" dir="ltr">
            #{(o.local_order_id ?? o.id).slice(-6).toUpperCase()}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {new Date(o.created_at).toLocaleString("ar-IQ")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-black text-primary">
            {ORDER_STATUS_LABEL[o.status] ?? o.status}
          </span>
          {showDelete && (
            <Button variant="ghost" size="icon" className="text-destructive"
              title="حذف الطلب نهائياً" aria-label="حذف الطلب نهائياً"
              disabled={deleting} onClick={() => onDelete(o)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-1 border-t border-border/60 pt-2 text-xs text-muted-foreground">
        <p><span className="font-bold text-foreground">المتجر:</span> {storeName}</p>
        <p><span className="font-bold text-foreground">الزبون:</span> {o.customer_name ?? "—"}</p>
        <p dir="ltr"><span className="font-bold text-foreground">الهاتف:</span> {o.customer_phone}</p>
        <p><span className="font-bold text-foreground">العنوان:</span> {o.address}</p>
        {o.notes && <p><span className="font-bold text-foreground">ملاحظات:</span> {o.notes}</p>}
        <p><span className="font-bold text-foreground">الدفع:</span> {o.payment_method === "cod" ? "عند الاستلام" : o.payment_method}</p>
      </div>

      <div className="mt-2 space-y-1 border-t border-border/60 pt-2 text-xs">
        {(o.items ?? []).map((it, i) => (
          <div key={i} className="flex justify-between">
            <span>{it.name} × {it.qty}</span>
            <span className="text-muted-foreground">{(it.price * it.qty).toLocaleString("ar-IQ")} د.ع</span>
          </div>
        ))}
        <div className="flex justify-between pt-1"><span>التوصيل</span><span>{o.delivery_fee.toLocaleString("ar-IQ")} د.ع</span></div>
        <div className="flex justify-between border-t border-border/60 pt-1 font-black">
          <span>الإجمالي</span>
          <span className="text-primary">{o.total.toLocaleString("ar-IQ")} د.ع</span>
        </div>
      </div>

      {o.status === "pending" && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => onAct(o.id, "rejected")}
            className="flex items-center justify-center gap-1 rounded-xl bg-destructive/10 py-2.5 text-xs font-black text-destructive"
          >
            <X className="h-4 w-4" /> رفض
          </button>
          <button
            onClick={() => onAct(o.id, "accepted")}
            className="flex items-center justify-center gap-1 rounded-xl bg-primary py-2.5 text-xs font-black text-primary-foreground"
          >
            <Check className="h-4 w-4" /> موافقة
          </button>
        </div>
      )}
    </article>
  );
}

function OrdersPanel({ areaId }: { areaId: string }) {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [stores, setStores] = useState<Record<string, { id: string; name: string }>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "active" | "done">("pending");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await adminListOrders({ data: { area_id: areaId } });

      setOrders(res.orders as unknown as AdminOrderRow[]);
      setStores(res.stores);
    } catch {
      /* ignore */
    }
    setLoading(false);
  }, [areaId]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin_customer_orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "customer_orders" }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  const act = async (id: string, status: string) => {
    const password = sessionStorage.getItem("thawani_admin_pass") ?? "";
    await adminUpdateOrderStatus({ data: { password, id, status: status as "accepted" } });
    await load();
  };

  const filtered = orders.filter((o) => {
    if (filter === "all") return true;
    if (filter === "pending") return o.status === "pending";
    if (filter === "active") return ["accepted", "preparing", "ready", "driver_assigned"].includes(o.status);
    return isFinishedOrder(o.status);
  });

  const deleteFinished = async (order: AdminOrderRow) => {
    if (deletingId || filter !== "done" || !isFinishedOrder(order.status)) return;
    if (!window.confirm("هل أنت متأكد من حذف هذا الطلب نهائياً؟")) return;
    setDeletingId(order.id);
    setDeleteError("");
    try {
      await adminDeleteFinishedOrder({ data: { id: order.id } });
      setOrders((current) => current.filter((row) => row.id !== order.id));
      await load();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "تعذر حذف الطلب، حاول مجدداً.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2 overflow-x-auto rounded-2xl bg-muted p-1">
        {(["pending", "active", "done", "all"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-black ${
              filter === f ? "bg-primary text-primary-foreground" : "text-foreground"
            }`}
          >
            {f === "pending" ? "بانتظار الموافقة" : f === "active" ? "نشطة" : f === "done" ? "منتهية" : "الكل"}
          </button>
        ))}
      </div>

      {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
      {loading ? (
        <div className="py-8 text-center text-xs text-muted-foreground">جاري التحميل...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          لا توجد طلبات في هذا القسم.
        </div>
      ) : filter === "done" ? (
        <div className="space-y-4">
          {groupOrdersByStore(filtered).map((group) => (
            <section key={group.storeId} className="space-y-2">
              <div className="flex items-center gap-2 px-1">
                <h3 className="text-sm font-black text-foreground">
                  {stores[group.storeId]?.name ?? "متجر غير محدد"}
                </h3>
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-black text-primary">
                  {group.orders.length} طلب
                </span>
              </div>
              <div className="space-y-3">
                {group.orders.map((o) => (
                  <OrderCard
                    key={o.id}
                    order={o}
                    storeName={stores[group.storeId]?.name ?? "—"}
                    showDelete={isFinishedOrder(o.status)}
                    deleting={deletingId !== null}
                    onDelete={deleteFinished}
                    onAct={act}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        filtered.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            storeName={stores[o.store_id]?.name ?? "—"}
            showDelete={false}
            deleting={deletingId !== null}
            onDelete={deleteFinished}
            onAct={act}
          />
        ))
      )}
    </div>
  );
}

/* ---------------- Taxi ---------------- */

type TaxiDriverRow = {
  user_id: string | null;
  phone: string;
  full_name: string | null;
  is_active: boolean;
  created_at: string;
};

type TaxiRequestAdminRow = {
  id: string;
  local_ref: string | null;
  customer_name: string | null;
  customer_phone: string;
  address: string;
  notes: string | null;
  status: string;
  driver_phone: string | null;
  vehicle_type?: string | null;
  created_at: string;
  customer_lat: number | null;
  customer_lng: number | null;
};

const TAXI_STATUS_AR: Record<string, string> = {
  pending: "بانتظار القبول",
  accepted: "تم القبول",
  delivered: "تم التسليم",
  rejected: "مرفوض",
};

function TaxiPanel({ areaId }: { areaId: string }) {
  const [drivers, setDrivers] = useState<TaxiDriverRow[]>([]);
  const [requests, setRequests] = useState<TaxiRequestAdminRow[]>([]);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await adminListTaxi({ data: { area_id: areaId } });
      setDrivers(res.drivers as TaxiDriverRow[]);
      setRequests(res.requests as unknown as TaxiRequestAdminRow[]);
    } catch {
      /* ignore */
    }
  }, [areaId]);

  useEffect(() => {
    void load();
    const ch = supabase
      .channel("admin-taxi")
      .on("postgres_changes", { event: "*", schema: "public", table: "taxi_requests" }, () => {
        void load();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [load]);

  const create = async () => {
    setMsg(null);
    if (phone.trim().length < 6) {
      setMsg("أدخل رقم هاتف صحيح");
      return;
    }
    setBusy(true);
    try {
      await adminCreateTaxiDriver({ data: { phone: phone.trim(), area_id: areaId } });
      setMsg("تم تخويل الرقم كسائق تكسي");
      setPhone("");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "تعذر تخويل الرقم");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-card p-4 shadow-soft">
        <p className="mb-1 text-sm font-black text-foreground">تخويل رقم سائق تكسي</p>
        <p className="mb-3 text-[11px] text-muted-foreground">
          أدخل رقم الهاتف فقط. عند تسجيل دخول صاحب الرقم كزبون تُفعّل له لوحة «طلباتي» للتكسي تلقائياً.
        </p>
        <div className="grid gap-2">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            dir="ltr"
            inputMode="numeric"
            placeholder="رقم الهاتف"
            className="h-11 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
          />
        </div>
        {msg && <p className="mt-2 text-xs font-bold text-muted-foreground">{msg}</p>}
        <button
          onClick={() => void create()}
          disabled={busy}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-black text-primary-foreground disabled:opacity-60"
        >
          <Plus className="h-4 w-4" /> تخويل الرقم
        </button>
      </section>

      <section className="rounded-2xl bg-card p-4 shadow-soft">
        <p className="mb-3 text-sm font-black text-foreground">الأرقام المخوّلة ({drivers.length})</p>
        <div className="space-y-2">
          {drivers.length === 0 && (
            <p className="text-xs text-muted-foreground">لا يوجد أرقام مخوّلة بعد</p>
          )}
          {drivers.map((d) => (
            <div key={d.phone} className="flex items-center gap-2 rounded-xl bg-muted/60 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-black text-foreground" dir="ltr">
                  {d.phone}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {d.user_id ? "مرتبط بحساب زبون" : "بانتظار تسجيل دخول صاحب الرقم"}
                </p>
              </div>
              <button
                onClick={async () => {
                  await adminSetTaxiDriverActive({
                    data: { phone: d.phone, is_active: !d.is_active },
                  });
                  await load();
                }}
                className={`rounded-full px-3 py-1.5 text-[11px] font-black ${
                  d.is_active
                    ? "bg-success/15 text-success"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {d.is_active ? "مفعّل" : "موقوف"}
              </button>
              <button
                onClick={async () => {
                  await adminDeleteTaxiDriver({ data: { phone: d.phone } });
                  await load();
                }}
                className="rounded-full bg-destructive/10 p-2 text-destructive"
                aria-label="حذف"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-card p-4 shadow-soft">
        <p className="mb-3 text-sm font-black text-foreground">طلبات التكسي ({requests.length})</p>
        <div className="space-y-2">
          {requests.length === 0 && <p className="text-xs text-muted-foreground">لا توجد طلبات</p>}
          {requests.map((r) => (
            <div key={r.id} className="rounded-xl bg-muted/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-black text-foreground">
                  {r.customer_name || "زبون"}{" "}
                  <span className="text-xs font-bold text-muted-foreground" dir="ltr">
                    {r.customer_phone}
                  </span>
                </p>
                <span className="rounded-full bg-background px-2.5 py-1 text-[11px] font-black text-muted-foreground">
                  {TAXI_STATUS_AR[r.status] ?? r.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{r.address}</p>
              <p className="mt-1 text-xs font-bold text-foreground">نوع المركبة: {taxiVehicleLabel(r.vehicle_type)}</p>
              {r.notes && <p className="text-xs text-muted-foreground">ملاحظات: {r.notes}</p>}
              <p className="mt-1 text-[11px] text-muted-foreground">
                السائق: {r.driver_phone ?? "—"} · {new Date(r.created_at).toLocaleString("ar-IQ")}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ---------------- "العامة" — general store icons ---------------- */

type GeneralRow = {
  id: string;
  name: string;
  logo_url: string | null;
  description: string | null;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  is_open: boolean;
  status: "active" | "suspended";
  owner_id: string | null;
  area_ids: string[];
};

function GeneralStoresPanel() {
  const [rows, setRows] = useState<GeneralRow[]>([]);
  const [areas, setAreas] = useState<{ id: string; name_ar: string }[]>([]);
  const [editing, setEditing] = useState<GeneralRow | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminListGeneralStores();
      setRows(res.rows as unknown as GeneralRow[]);
      setAreas(res.areas);
    } catch (e) {
      window.alert((e as Error).message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async (r: GeneralRow, patch: Partial<{ is_active: boolean; is_available: boolean }>) => {
    try {
      await adminSaveGeneralStore({
        data: {
          id: r.id, name: r.name, logo_url: r.logo_url, description: r.description,
          phone: r.phone,
          is_active: patch.is_active ?? r.status === "active",
          is_available: patch.is_available ?? r.is_open,
          area_ids: r.area_ids,
        },
      });
      void load();
    } catch (e) { window.alert((e as Error).message); }
  };

  const del = async (r: GeneralRow) => {
    if (!window.confirm(`حذف "${r.name}" نهائياً؟`)) return;
    try { await adminDeleteGeneralStore({ data: { id: r.id } }); void load(); }
    catch (e) { window.alert((e as Error).message); }
  };

  return (
    <section className="space-y-3">
      <button onClick={() => setCreating(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground">
        <Plus className="h-4 w-4" /> أيقونة جديدة
      </button>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground shadow-soft">لا توجد أيقونات في "العامة" بعد.</p>
      ) : rows.map((r) => (
        <article key={r.id} className="overflow-hidden rounded-2xl bg-card shadow-soft">
          <div className="flex items-start gap-3 p-3">
            {r.logo_url ? (
              <img src={r.logo_url} alt="" className="h-14 w-14 rounded-xl object-cover" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-muted"><Globe className="h-6 w-6 text-muted-foreground" /></div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-sm font-black">{r.name}</p>
              <div className="flex flex-wrap gap-1 text-[10px]">
                <Badge tone={r.status === "active" ? "success" : "muted"}>{r.status === "active" ? "مفعّلة" : "معطّلة"}</Badge>
                <Badge tone={r.is_open ? "success" : "danger"}>{r.is_open ? "متوفر" : "غير متوفر"}</Badge>
                <Badge tone={r.owner_id ? "success" : "muted"}>{r.owner_id ? "لها صاحب متجر" : "بدون صاحب"}</Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                المناطق:{" "}
                {r.area_ids.length === 0
                  ? "لا توجد"
                  : r.area_ids.map((id) => areas.find((a) => a.id === id)?.name_ar ?? "—").join("، ")}
              </p>
              {!(r.latitude && r.longitude) && (
                <p className="text-[11px] font-bold text-destructive">لم يحدد صاحب المتجر موقع المتجر بعد (أجور التوصيل لن تُحتسب)</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 px-3 pb-3">
            <IconBtn onClick={() => setEditing(r)} label="تعديل"><Pencil className="h-3.5 w-3.5" /></IconBtn>
            <IconBtn onClick={() => save(r, { is_active: r.status !== "active" })} label={r.status === "active" ? "تعطيل" : "تفعيل"}><Power className="h-3.5 w-3.5" /></IconBtn>
            <IconBtn onClick={() => save(r, { is_available: !r.is_open })} label={r.is_open ? "جعله غير متوفر" : "جعله متوفر"}><Store className="h-3.5 w-3.5" /></IconBtn>
            <IconBtn onClick={() => del(r)} label="حذف" tone="danger"><Trash2 className="h-3.5 w-3.5" /></IconBtn>
          </div>
        </article>
      ))}
      {(creating || editing) && (
        <GeneralStoreEditor
          row={editing}
          areas={areas}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); void load(); }}
        />
      )}
    </section>
  );
}

function GeneralStoreEditor({
  row, areas, onClose, onSaved,
}: {
  row: GeneralRow | null;
  areas: { id: string; name_ar: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(row?.name ?? "");
  const [logo, setLogo] = useState(row?.logo_url ?? "");
  const [description, setDescription] = useState(row?.description ?? "");
  const [phone, setPhone] = useState(row?.phone ?? "");
  const [areaIds, setAreaIds] = useState<string[]>(row?.area_ids ?? []);
  const [saving, setSaving] = useState(false);

  const pickLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    setLogo(await compressAndUploadImage(f, "stores", { maxWidth: 600, quality: 0.85 }));
  };


  const toggleArea = (id: string) =>
    setAreaIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const save = async () => {
    if (!name.trim()) { window.alert("الاسم مطلوب"); return; }
    if (areaIds.length === 0) { window.alert("اختر منطقة واحدة على الأقل"); return; }
    setSaving(true);
    try {
      await adminSaveGeneralStore({
        data: {
          id: row?.id,
          name: name.trim(),
          logo_url: logo || null,
          description: description.trim() || null,
          phone: phone.trim() || null,
          is_active: row ? row.status === "active" : true,
          is_available: row ? row.is_open : true,
          area_ids: areaIds,
        },
      });
      onSaved();
    } catch (e) { window.alert((e as Error).message); } finally { setSaving(false); }
  };

  return (
    <Modal title={row ? "تعديل أيقونة" : "أيقونة جديدة"} onClose={onClose}>
      <ImagePicker url={logo} onPick={pickLogo} label="صورة الأيقونة" />
      <Field label="الاسم" value={name} onChange={setName} />
      <Field label="الوصف (اختياري)" value={description} onChange={setDescription} multiline />
      <Field label="رقم الهاتف (اختياري)" value={phone} onChange={setPhone} dir="ltr" />
      <div>
        <label className="mb-1 block text-xs font-bold text-muted-foreground">مناطق الظهور</label>
        <div className="flex flex-wrap gap-2">
          {areas.map((a) => (
            <button
              key={a.id}
              onClick={() => toggleArea(a.id)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-black ${
                areaIds.includes(a.id) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              {a.name_ar}
            </button>
          ))}
        </div>
      </div>
      {/* Location is owner-managed (merchant dashboard → "تحديد موقعي"); read-only here. */}
      <div className="rounded-2xl bg-muted/50 p-3 text-[11px] font-bold text-muted-foreground">
        <MapPin className="ml-1 inline h-3.5 w-3.5" />
        {row?.latitude != null && row?.longitude != null ? (
          <>
            موقع المتجر (يحدده صاحب المتجر):{" "}
            <a
              href={`https://www.google.com/maps?q=${row.latitude},${row.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline"
              dir="ltr"
            >
              {row.latitude.toFixed(5)}, {row.longitude.toFixed(5)}
            </a>
          </>
        ) : (
          "لم يحدد صاحب المتجر موقع المتجر بعد — يحدده من لوحة تحكم المتجر عبر زر «تحديد موقعي»."
        )}
      </div>
      <SaveBtn onClick={save} loading={saving} />
    </Modal>
  );
}
