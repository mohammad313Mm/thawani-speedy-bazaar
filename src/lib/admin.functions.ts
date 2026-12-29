import { fetchAllPages } from "./fetch-all";
import { createServerFn } from "@tanstack/react-start";
import { validateOffer } from "./offers";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function assertAdminCaller(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden: admin role required");
}

/* ============== Application approve/reject ============== */

const inputSchema = z.object({
  kind: z.enum(["merchant", "driver"]),
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  note: z.string().nullable().optional(),
});

const APPROVE_MSG = "تم قبول طلبك من الإدارة، يمكنك الآن تسجيل الدخول واستخدام حسابك";
const REJECT_MSG = "تم رفض طلبك من الإدارة";

export const adminActOnApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const table = data.kind === "merchant" ? "merchant_applications" : "driver_applications";
    const baseNote = data.decision === "approved" ? APPROVE_MSG : REJECT_MSG;
    const admin_note = data.note ? `${baseNote} — ${data.note}` : baseNote;

    const { data: updated, error } = await supabaseAdmin
      .from(table)
      .update({ status: data.decision, admin_note })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (data.decision === "approved" && updated?.user_id) {
      const role = data.kind === "merchant" ? "merchant" : "driver";
      await supabaseAdmin.from("user_roles").insert({ user_id: updated.user_id, role }).select();
      await supabaseAdmin.from("profiles").update({ status: "active" }).eq("id", updated.user_id);

      if (data.kind === "merchant") {
        // A general ("العامة") icon chosen at registration takes ownership of
        // that existing store instead of creating a new one.
        const generalStoreId = (updated as { general_store_id?: string | null }).general_store_id;
        if (generalStoreId) {
          await supabaseAdmin
            .from("stores")
            .update({ owner_id: updated.user_id, status: "active" })
            .eq("id", generalStoreId);
        } else {
          const { data: existing } = await supabaseAdmin
            .from("stores")
            .select("id")
            .eq("owner_id", updated.user_id)
            .eq("is_general", false)
            .limit(1)
            .maybeSingle();
          if (!existing) {
            await supabaseAdmin.from("stores").insert({
              owner_id: updated.user_id,
              name: (updated as { store_name?: string | null }).store_name || "متجري",
              status: "active",
              is_open: true,
            });
          } else {
            await supabaseAdmin.from("stores").update({ status: "active" }).eq("id", existing.id);
          }
        }
      }
    }
    return { ok: true };
  });

/* ============== Advertisements ============== */

const adSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1),
  image_url: z.string().min(1),
  link_url: z.string().nullable().optional(),
  position: z.string().default("home_top"),
  category: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
  area_id: z.string().uuid().nullable().optional(),
  store_id: z.string().uuid().nullable().optional(),

});

export const adminSaveAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => adSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...row } = data;
    if (id) {
      const { error } = await supabaseAdmin.from("advertisements").update(row).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("advertisements").insert(row);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminDeleteAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("advertisements").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ============== Delivery areas ============== */

const areaSchema = z.object({
  id: z.string().uuid().optional(),
  name_ar: z.string().min(1),
  name_en: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  fee_iqd: z.number().int().min(0).default(0),
  min_order_iqd: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
  boundary_points: z
    .array(z.object({ lat: z.number(), lng: z.number() }))
    .max(500)
    .default([]),
});

export const adminSaveArea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => areaSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...row } = data;
    if (id) {
      const { error } = await supabaseAdmin.from("delivery_areas").update(row).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("delivery_areas").insert(row);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminDeleteArea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("delivery_areas").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ============== Stores ============== */

const storeSchema = z.object({
  id: z.string().uuid().optional(),
  owner_id: z.string().uuid().nullable().optional(),
  name: z.string().min(1),
  category: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  working_hours: z.string().nullable().optional(),
  logo_url: z.string().nullable().optional(),
  cover_url: z.string().nullable().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  commission_rate: z.number().min(0).max(100).default(15),
  commission_type: z.enum(["percent", "fixed"]).default("percent"),
  commission_amount: z.number().min(0).default(0),
  delivery_available: z.boolean().default(true),
  is_open: z.boolean().default(true),
  area_id: z.string().uuid().nullable().optional(),
});

export const adminSaveStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => storeSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...row } = data;
    if (id) {
      const { error } = await supabaseAdmin.from("stores").update(row).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("stores").insert(row);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminDeleteStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("stores").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ============== Products ============== */

const productSchema = z.object({
  id: z.string().uuid().optional(),
  store_id: z.string().uuid(),
  name_ar: z.string().min(1),
  description: z.string().nullable().optional(),
  price_iqd: z.number().int().min(0),
  discount_price_iqd: z.number().int().min(0).nullable().optional(),
  discount_active: z.boolean().optional(),
  image_url: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  is_available: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

export const adminSaveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => productSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const offerErr = data.discount_active !== undefined || data.discount_price_iqd !== undefined
      ? validateOffer(data.price_iqd, data.discount_price_iqd ?? null, !!data.discount_active) : null;
    if (offerErr) throw new Error(offerErr);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...row } = data;
    if (id) {
      const { error } = await supabaseAdmin.from("products").update(row).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("products").insert(row);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminDeleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("products").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ============== Driver areas ============== */

export const adminSetDriverAreas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      driver_id: z.string().uuid(),
      area_ids: z.array(z.string().uuid()),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("driver_delivery_areas").delete().eq("driver_id", data.driver_id);
    if (data.area_ids.length > 0) {
      const rows = data.area_ids.map((area_id) => ({ driver_id: data.driver_id, area_id }));
      const { error } = await supabaseAdmin.from("driver_delivery_areas").insert(rows);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

/* ============== Customer orders ============== */

export const adminListOrders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ area_id: z.string().uuid().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Every order the database still keeps; a row cap hides older ones.
    const orders = await fetchAllPages((from, to) => {
      let query = supabaseAdmin
        .from("customer_orders")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to);
      if (data.area_id) query = query.eq("area_id", data.area_id);
      return query;
    });
    const storeIds = Array.from(new Set((orders ?? []).map((o) => o.store_id)));
    let storeMap: Record<string, { id: string; name: string }> = {};
    if (storeIds.length) {
      const { data: stores } = await supabaseAdmin
        .from("stores")
        .select("id, name")
        .in("id", storeIds);
      storeMap = Object.fromEntries((stores ?? []).map((s) => [s.id, s as { id: string; name: string }]));
    }
    return { orders: orders ?? [], stores: storeMap };
  });

export const adminUpdateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum([
        "pending",
        "accepted",
        "preparing",
        "ready",
        "driver_assigned",
        "delivered",
        "rejected",
        "cancelled",
      ]),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Freelance ("مندوب حر") orders: owner approval releases them to the
    // drivers pool exactly as before (status + same driver push).
    const { isFreelanceOrder, notifyDriversFreelanceOrder } = await import("./freelance.server");
    const freelance = data.status === "accepted" ? await isFreelanceOrder(supabaseAdmin, data.id) : null;
    const nextStatus = freelance ? "searching_driver" : data.status;
    const { error } = await supabaseAdmin
      .from("customer_orders")
      .update({ status: nextStatus })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    if (freelance) {
      try {
        await notifyDriversFreelanceOrder(supabaseAdmin, freelance);
      } catch (e) {
        console.error("[adminUpdateOrderStatus] freelance driver push failed", e);
      }
    }
    return { ok: true };
  });

export const adminDeleteFinishedOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Status restriction and linked-notice deletion are one database transaction.
    const { data: deletedId, error } = await supabaseAdmin.rpc("delete_finished_customer_order", {
      _order_id: data.id,
    });
    if (error) throw new Error(error.message);
    if (deletedId !== data.id) throw new Error("تعذر حذف الطلب المحدد");
    return { ok: true };
  });

/* ============== Broadcast notifications ============== */

export const adminSendBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        // Chosen by the form, so pressing send again after a dropped
        // connection resumes the same broadcast instead of creating a second.
        id: z.string().uuid(),
        title: z.string().trim().max(120).optional(),
        body: z.string().trim().min(1).max(1000),
        area_id: z.string().uuid().nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("broadcast_notifications").upsert(
      {
        id: data.id,
        title: data.title && data.title.length > 0 ? data.title : "إشعار",
        body: data.body,
        area_id: data.area_id ?? null,
      },
      { onConflict: "id", ignoreDuplicates: true },
    );
    if (error) throw new Error(error.message);
    const { error: queueError } = await supabaseAdmin.rpc("queue_broadcast_deliveries", {
      _broadcast_id: data.id,
    });
    if (queueError) throw new Error(queueError.message);
    const { deliverBroadcast } = await import("./broadcast-push.server");
    return deliverBroadcast(data.id);
  });

/** Next batch of phones for a broadcast whose audience exceeds one server call. */
export const adminContinueBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { deliverBroadcast } = await import("./broadcast-push.server");
    return deliverBroadcast(data.id);
  });

export const adminDeleteBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("broadcast_notifications").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ============== App categories (home-screen sections) ============== */

const appCategorySchema = z.object({
  id: z.string().uuid().optional(),
  key: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/, "المعرف يجب أن يكون حروفاً إنجليزية صغيرة أو أرقاماً"),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(2000).nullable().optional(),
  image_url: z.string().nullable().optional(),
  icon_url: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
  area_id: z.string().uuid().nullable().optional(),
});

export const adminSaveAppCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => appCategorySchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...row } = data;
    if (id) {
      const { error } = await supabaseAdmin.from("app_categories").update(row).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("app_categories").insert(row);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminDeleteAppCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_categories").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminListAppCategories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ area_id: z.string().uuid().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data: input, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin
      .from("app_categories")
      .select("*")
      .order("sort_order")
      .order("created_at");
    if (input.area_id) query = query.eq("area_id", input.area_id);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return { rows: data ?? [] };
  });

/* ============== Products inside an admin-created app category ============== */

const categoryProductSchema = z.object({
  id: z.string().uuid().optional(),
  category_key: z.string().trim().min(1),
  category_name: z.string().trim().min(1),
  name_ar: z.string().trim().min(1),
  description: z.string().trim().nullable().optional(),
  image_url: z.string().nullable().optional(),
  price_iqd: z.number().int().min(0).default(0),
  discount_price_iqd: z.number().int().min(0).nullable().optional(),
  discount_active: z.boolean().optional(),
  is_available: z.boolean().default(true),
  sort_order: z.number().int().default(0),
});

// Every category needs a container store so the normal store/product/order
// pipeline (cart -> checkout -> merchant + admin) keeps working unchanged.
async function ensureCategoryStore(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: any,
  categoryKey: string,
  categoryName: string,
): Promise<string> {
  const { data: existing } = await admin
    .from("stores")
    .select("id")
    .eq("category", categoryKey)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (existing?.id) return existing.id as string;

  const { data: created, error } = await admin
    .from("stores")
    .insert({ name: categoryName, category: categoryKey, status: "active", is_open: true })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return created!.id as string;
}

export const adminListCategoryProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ category_key: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: stores } = await supabaseAdmin
      .from("stores")
      .select("id")
      .eq("category", data.category_key);
    const ids = (stores ?? []).map((s) => s.id);
    if (ids.length === 0) return { rows: [] };
    const { data: rows, error } = await supabaseAdmin
      .from("products")
      .select("*")
      .in("store_id", ids)
      .order("sort_order")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { rows: rows ?? [] };
  });

export const adminSaveCategoryProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => categoryProductSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const catOfferErr = data.discount_active !== undefined
      ? validateOffer(data.price_iqd, data.discount_price_iqd ?? null, data.discount_active) : null;
    if (catOfferErr) throw new Error(catOfferErr);
    const storeId = await ensureCategoryStore(supabaseAdmin, data.category_key, data.category_name);
    const row = {
      store_id: storeId,
      name_ar: data.name_ar,
      description: data.description ?? null,
      image_url: data.image_url ?? null,
      price_iqd: data.price_iqd,
      ...(data.discount_active !== undefined ? { discount_active: data.discount_active, discount_price_iqd: data.discount_price_iqd ?? null } : {}),
      category: data.category_key,
      is_available: data.is_available,
      sort_order: data.sort_order,
    };
    if (data.id) {
      const { error } = await supabaseAdmin.from("products").update(row).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("products").insert(row);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

/* ============== Test push to merchants (admin only) ============== */

export type MerchantPushResult = {
  user_id: string;
  merchant_name: string;
  phone: string | null;
  store_name: string;
  has_token: boolean;
  status: "accepted" | "failed" | "no_token";
  detail: string | null;
  attempted_at: string;
};

export const adminTestMerchantPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendFcmDetailed } = await import("./fcm.server");

    // Active store owners only.
    const { data: stores, error: storesErr } = await supabaseAdmin
      .from("stores")
      .select("owner_id, name, status")
      .not("owner_id", "is", null)
      .eq("status", "active");
    if (storesErr) throw new Error(storesErr.message);

    const byOwner = new Map<string, string[]>();
    for (const s of stores ?? []) {
      const id = s.owner_id as string;
      byOwner.set(id, [...(byOwner.get(id) ?? []), (s.name as string) || "متجر"]);
    }
    const ownerIds = [...byOwner.keys()];
    if (ownerIds.length === 0) {
      return { total: 0, accepted: 0, failed: 0, no_token: 0, results: [] as MerchantPushResult[] };
    }

    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, phone, status")
      .in("id", ownerIds);
    const profById = new Map((profiles ?? []).map((p) => [p.id as string, p]));

    const { data: tokenRows } = await supabaseAdmin
      .from("device_tokens")
      .select("user_id, token")
      .eq("role", "merchant")
      .in("user_id", ownerIds);
    const tokensByUser = new Map<string, string[]>();
    for (const t of tokenRows ?? []) {
      const uid = t.user_id as string;
      tokensByUser.set(uid, [...(tokensByUser.get(uid) ?? []), t.token as string]);
    }

    const allTokens = [...new Set((tokenRows ?? []).map((t) => t.token as string))];
    const sendResults = allTokens.length
      ? await sendFcmDetailed(allTokens, {
          title: "إشعار تجريبي - ثواني",
          body: "هذا إشعار تجريبي للتأكد من عمل إشعارات أصحاب المتاجر بشكل صحيح.",
          tag: "test-merchant-push",
          data: { kind: "test", route: "/merchant/dashboard" },
        })
      : [];
    const resByToken = new Map(sendResults.map((r) => [r.token, r]));

    const results: MerchantPushResult[] = [];
    for (const uid of ownerIds) {
      const prof = profById.get(uid) as
        | { full_name: string | null; phone: string | null; status: string }
        | undefined;
      if (prof && prof.status !== "active") continue; // skip suspended accounts
      const storeName = (byOwner.get(uid) ?? []).join("، ") || "متجر";
      const name = prof?.full_name?.trim() || "صاحب متجر";
      const phone = prof?.phone ?? null;
      const attempted_at = new Date().toISOString();
      const toks = tokensByUser.get(uid) ?? [];
      if (toks.length === 0) {
        results.push({
          user_id: uid,
          merchant_name: name,
          phone,
          store_name: storeName,
          has_token: false,
          status: "no_token",
          detail: "لا يوجد FCM Token مسجل لهذا الحساب",
          attempted_at,
        });
        continue;
      }
      const rs = toks.map((t) => resByToken.get(t)).filter(Boolean) as {
        ok: boolean;
        status: number;
        error?: string;
      }[];
      const okOne = rs.find((r) => r.ok);
      results.push({
        user_id: uid,
        merchant_name: name,
        phone,
        store_name: storeName,
        has_token: true,
        status: okOne ? "accepted" : "failed",
        detail: okOne
          ? `تم قبول الإرسال من FCM (${rs.length} جهاز)`
          : rs.map((r) => `HTTP ${r.status}: ${r.error ?? "خطأ غير معروف"}`).join(" | ") ||
            "لم يصل رد من FCM",
        attempted_at,
      });
    }

    return {
      total: results.length,
      accepted: results.filter((r) => r.status === "accepted").length,
      failed: results.filter((r) => r.status === "failed").length,
      no_token: results.filter((r) => r.status === "no_token").length,
      results,
    };
  });

/* ============== "العامة" — admin-managed general store icons ============== */

const generalStoreSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  logo_url: z.string().nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  // NOTE: the store location is NOT admin-managed. The store owner sets it from
  // the merchant dashboard ("تحديد موقعي"), exactly like ordinary stores.
  is_active: z.boolean().default(true),
  is_available: z.boolean().default(true),
  area_ids: z.array(z.string().uuid()).default([]),
});

export const adminListGeneralStores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("stores")
      .select("id, name, logo_url, description, phone, latitude, longitude, is_open, status, owner_id, created_at")
      .eq("is_general", true)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = (rows ?? []).map((r) => r.id as string);
    let links: { store_id: string; area_id: string }[] = [];
    if (ids.length) {
      const { data: l } = await supabaseAdmin
        .from("general_store_areas")
        .select("store_id, area_id")
        .in("store_id", ids);
      links = (l ?? []) as { store_id: string; area_id: string }[];
    }
    const areasByStore: Record<string, string[]> = {};
    for (const l of links) {
      areasByStore[l.store_id] = [...(areasByStore[l.store_id] ?? []), l.area_id];
    }
    const { data: areas } = await supabaseAdmin
      .from("delivery_areas")
      .select("id, name_ar")
      .order("name_ar");
    return {
      rows: (rows ?? []).map((r) => ({ ...r, area_ids: areasByStore[r.id as string] ?? [] })),
      areas: (areas ?? []) as { id: string; name_ar: string }[],
    };
  });

export const adminSaveGeneralStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => generalStoreSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = {
      name: data.name,
      logo_url: data.logo_url ?? null,
      description: data.description ?? null,
      phone: data.phone ?? null,
      is_general: true,
      status: data.is_active ? ("active" as const) : ("suspended" as const),
      is_open: data.is_available,
    };
    let storeId = data.id;
    if (storeId) {
      const { error } = await supabaseAdmin.from("stores").update(row).eq("id", storeId);
      if (error) throw new Error(error.message);
    } else {
      const { data: created, error } = await supabaseAdmin
        .from("stores")
        .insert(row)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      storeId = created!.id as string;
    }

    await supabaseAdmin.from("general_store_areas").delete().eq("store_id", storeId);
    if (data.area_ids.length) {
      const { error } = await supabaseAdmin
        .from("general_store_areas")
        .insert(data.area_ids.map((area_id) => ({ store_id: storeId!, area_id })));
      if (error) throw new Error(error.message);
    }
    return { ok: true, id: storeId };
  });

export const adminDeleteGeneralStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdminCaller(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("stores")
      .delete()
      .eq("id", data.id)
      .eq("is_general", true);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
