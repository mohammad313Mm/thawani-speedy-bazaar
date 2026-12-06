import { createServerFn } from "@tanstack/react-start";
import { effectivePrice } from "./offers";
import { z } from "zod";
import {
  feeForDistance,
  haversineKm,
  isValidCoord,
  STORE_NO_LOCATION_MSG,
} from "./delivery-fee";

// Server-authoritative order placement. Prices, distance, delivery fee, and
// totals are recomputed from the database — the client cannot dictate them.

const inputSchema = z.object({
  local_order_id: z.string().min(1),
  store_id: z.string().uuid(),
  customer_id: z.string().uuid().nullable().optional(),
  customer_name: z.string().min(1).max(200),
  customer_phone: z.string().min(6).max(30),
  address: z.string().min(1).max(500),
  notes: z.string().max(1000).nullable().optional(),
  items: z
    .array(z.object({ product_id: z.string().uuid(), qty: z.number().int().min(1).max(999) }))
    .min(1)
    .max(200),
  payment_method: z.enum(["cod", "wallet"]),
  customer_lat: z.number().nullable().optional(),
  customer_lng: z.number().nullable().optional(),
});


export const placeOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const productIds = data.items.map((it) => it.product_id);
    const { data: products, error: prodErr } = await supabaseAdmin
      .from("products")
      .select("id, store_id, name_ar, price_iqd, discount_price_iqd, discount_active, is_available")
      .in("id", productIds);
    if (prodErr) throw new Error(prodErr.message);

    const priceMap = new Map<string, { name: string; price: number; store_id: string; available: boolean }>();
    for (const p of products ?? []) {
      priceMap.set(p.id as string, {
        name: (p as { name_ar: string }).name_ar,
        price: effectivePrice(p as { price_iqd: number; discount_price_iqd: number | null; discount_active: boolean }),
        store_id: (p as { store_id: string }).store_id,
        available: (p as { is_available: boolean }).is_available,
      });
    }

    let subtotal = 0;
    const items: Array<{ name: string; qty: number; price: number }> = [];
    for (const it of data.items) {
      const p = priceMap.get(it.product_id);
      if (!p) throw new Error("Invalid product in cart");
      if (!p.available)
        throw new Error(`المنتج "${p.name}" أصبح غير متوفر حاليًا ولا يمكن إتمام الطلب به.`);
      if (p.store_id !== data.store_id) throw new Error("Product does not belong to this store");
      subtotal += p.price * it.qty;
      items.push({ name: p.name, qty: it.qty, price: p.price });
    }

    // --- Area isolation: order must stay inside one admin-defined area ---
    const { data: storeArea, error: storeAreaErr } = await supabaseAdmin
      .from("stores")
      .select("area_id, is_open, status, latitude, longitude")
      .eq("id", data.store_id)
      .maybeSingle();
    if (storeAreaErr) throw new Error(storeAreaErr.message);
    const storeRow = storeArea as {
      area_id: string | null;
      is_open: boolean;
      status: string;
      latitude: number | null;
      longitude: number | null;
    } | null;
    if (!storeRow?.is_open || storeRow.status !== "active") {
      throw new Error("المتجر غير متاح حاليًا ولا يمكن استقبال الطلبات.");
    }
    const areaId = storeRow.area_id ?? null;
    if (!areaId) throw new Error("عذراً، الخدمة غير متوفرة في موقعك حالياً.");

    if (data.customer_lat != null && data.customer_lng != null) {
      const { data: custArea } = await supabaseAdmin.rpc("area_for_point" as never, {
        _lat: data.customer_lat,
        _lng: data.customer_lng,
      } as never);
      if ((custArea as string | null) !== areaId) {
        throw new Error("عذراً، هذا المتجر لا يخدم منطقتك.");
      }
    }

    // --- Delivery fee: distance is recomputed here from the real coordinates ---
    if (!isValidCoord(data.customer_lat, data.customer_lng)) {
      throw new Error("يرجى تحديد موقعك أولاً لاحتساب أجور التوصيل.");
    }
    if (!isValidCoord(storeRow.latitude, storeRow.longitude)) {
      throw new Error(STORE_NO_LOCATION_MSG);
    }
    const distance_km = haversineKm(
      { lat: data.customer_lat as number, lng: data.customer_lng as number },
      { lat: storeRow.latitude as number, lng: storeRow.longitude as number },
    );
    const delivery_fee = feeForDistance(distance_km);
    const total = subtotal + delivery_fee;


    const { data: inserted, error: insErr } = await supabaseAdmin
      .from("customer_orders")
      .insert({
        local_order_id: data.local_order_id,
        store_id: data.store_id,
        customer_id: data.customer_id ?? null,
        customer_name: data.customer_name,
        customer_phone: data.customer_phone,
        address: data.address,
        notes: data.notes ?? null,
        items,
        subtotal,
        delivery_fee,
        total,
        payment_method: data.payment_method,
        status: "pending",
        area_id: areaId,
        customer_lat: data.customer_lat ?? null,
        customer_lng: data.customer_lng ?? null,
      })
      .select("id, local_order_id")
      .single();
    if (insErr) throw new Error(insErr.message);

    // Push notification to the store owner (fire and forget; do not fail the
    // order if FCM has an issue).
    try {
      const { data: store, error: storeErr } = await supabaseAdmin
        .from("stores")
        .select("owner_id, name")
        .eq("id", data.store_id)
        .maybeSingle();
      if (storeErr) console.error("[placeOrder] store lookup failed", storeErr.message);
      const ownerId = (store as { owner_id: string | null } | null)?.owner_id;
      if (!ownerId) console.error("[placeOrder] no store owner for store", data.store_id);
      if (ownerId) {
        const { data: tokens, error: tokErr } = await supabaseAdmin
          .from("device_tokens")
          .select("token")
          .eq("user_id", ownerId);
        if (tokErr) console.error("[placeOrder] token lookup failed", tokErr.message);
        const list = (tokens ?? []).map((t) => t.token as string);
        if (!list.length) console.error("[placeOrder] owner has no device tokens", ownerId);
        if (list.length) {
          const { sendFcmToTokens } = await import("./fcm.server");
          const orderNum = (inserted.local_order_id ?? inserted.id).slice(-6).toUpperCase();
          const result = await sendFcmToTokens(list, {
            title: "طلب جديد",
            body: "لديك طلب جديد. يرجى المراجعة والقبول أو الرفض.",
            ring: true,
            tag: `order-${inserted.id}`,
            data: {
              order_id: inserted.id,
              order_num: orderNum,
              route: "/merchant/dashboard",
              kind: "store_order",
            },
          });
          if (result.invalidTokens.length) {
            await supabaseAdmin
              .from("device_tokens")
              .delete()
              .in("token", result.invalidTokens);
          }
          if (result.sent > 0) {
            // Start the 5-minute owner-escalation window from the real send time.
            const sentAt = new Date();
            await supabaseAdmin
              .from("customer_orders")
              .update({
                notified_at: sentAt.toISOString(),
                escalation_due_at: new Date(sentAt.getTime() + 5 * 60 * 1000).toISOString(),
              })
              .eq("id", inserted.id);
          }
        }
      }
    } catch (e) {
      console.error("[placeOrder] push notify failed", e);
    }

    // Simultaneous fan-out at creation time: qualified drivers in the same
    // area + admins get the new-order push at the same moment as the owner.
    // The notification tag (`order-<id>`) makes Android replace any earlier
    // notification for this order, so the later merchant-accept fan-out
    // (notifyDriversForOrder) never produces a duplicate on screen.
    try {
      const { sendFcmToTokens } = await import("./fcm.server");
      const orderNum = (inserted.local_order_id ?? inserted.id).slice(-6).toUpperCase();
      const totalFmt = `${Math.round(total).toLocaleString("ar-IQ")} د.ع`;
      const address = data.address.trim() || "بدون عنوان";

      // Qualified drivers: same rule as notifyDriversForOrder — drivers whose
      // profile belongs to the order's area, holding a driver-role token.
      const { data: areaDrivers } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("area_id", areaId);
      const driverIds = (areaDrivers ?? []).map((p) => p.id as string);
      const { data: driverTokens } = driverIds.length
        ? await supabaseAdmin
            .from("device_tokens")
            .select("token")
            .eq("role", "driver")
            .in("user_id", driverIds)
        : { data: [] as { token: string }[] };
      const driverList = (driverTokens ?? []).map((t) => t.token as string);
      if (driverList.length) {
        const { data: storeRow2 } = await supabaseAdmin
          .from("stores")
          .select("name")
          .eq("id", data.store_id)
          .maybeSingle();
        const storeName = (storeRow2 as { name: string | null } | null)?.name || "متجر";
        const driverResult = await sendFcmToTokens(driverList, {
          title: "طلب توصيل جديد",
          body: [
            `المتجر: ${storeName}`,
            `العنوان: ${address}`,
            `الإجمالي: ${totalFmt}`,
          ].join("\n"),
          ring: true,
          tag: `order-${inserted.id}`,
          data: {
            order_id: inserted.id,
            order_num: orderNum,
            store_name: storeName,
            address,
            total: String(total),
            route: "/driver/dashboard",
            kind: "driver_order",
          },
        });
        if (driverResult.invalidTokens.length) {
          await supabaseAdmin.from("device_tokens").delete().in("token", driverResult.invalidTokens);
        }
      }

      // Admins: any device registered with the admin role.
      const { data: adminTokens } = await supabaseAdmin
        .from("device_tokens")
        .select("token")
        .eq("role", "admin");
      const adminList = (adminTokens ?? []).map((t) => t.token as string);
      if (adminList.length) {
        const adminResult = await sendFcmToTokens(adminList, {
          title: "طلب جديد",
          body: [`العنوان: ${address}`, `الإجمالي: ${totalFmt}`].join("\n"),
          ring: true,
          tag: `order-${inserted.id}`,
          data: {
            order_id: inserted.id,
            order_num: orderNum,
            route: "/admin",
            kind: "store_order",
          },
        });
        if (adminResult.invalidTokens.length) {
          await supabaseAdmin.from("device_tokens").delete().in("token", adminResult.invalidTokens);
        }
      }
    } catch (e) {
      console.error("[placeOrder] driver/admin fan-out failed", e);
    }

    return { ok: true, subtotal, delivery_fee, total };
  });

