<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep taxi vehicle validation and label resolution in `src/lib/taxi-vehicle.ts`; a shared definition enforces the two allowed new-request values while safely displaying legacy rows without a selection.
- Keep offer (discount) price rules in `src/lib/offers.ts`; orders, customer product mapping and admin/merchant validation share it so the charged price never diverges from the shown one.
- Delete finished orders through the admin-verified server function and atomic service-only database function; shared deletion refresh and cache reconciliation prevent stale copies without changing order workflows.
- Dispatch general-order admin push independently of merchant notifications through the existing FCM sender and registered admin devices, awaiting it before responding so merchant errors or Worker termination cannot suppress it.
- Send support-chat pushes only through `notifySupportMessage` (`src/lib/support.functions.ts`) after the chat row is inserted, claiming `push_sent_at` atomically; customers register as device role `customer` without a startup permission prompt (the support page asks), so one message rings the other party exactly once.
- Keep the store owner's order labels and allowed status transitions in `src/lib/merchant-order-status.ts`, backed by the `customer_orders_guard_status_regression` trigger; a stale incoming-order card must never pull an approved order out of the active lists.
- The daily cleanup function deletes orders (store and taxi) by `created_at` age alone, never by status or `updated_at`; a status filter leaves stale rows visible in every account.
- Keep order and join-application cutoffs separate inside the existing daily cleanup function; order-retention changes must not alter unrelated application retention or the cleanup schedule.
- Keep the customer «طلباتي» window (`ORDER_RETENTION_MS` in `src/lib/orders.tsx`) equal to the order cutoff in the daily cleanup function; a shorter client window hides orders the database still keeps.
- Keep the Android push channel id in `src/lib/push-channel.ts`, shared by the client and the FCM sender, with the phone's default tone; a custom channel sound is silent on any installed APK that lacks the file, and a silent channel can only be replaced by a new id.
- Send the one-minute ring only via `ring: true` on an FCM message; the sender switches to the ring channel solely for tokens stored with the ring platform value, which the client sets only when the APK's user-agent marker proves the ringtone file is bundled, so an older install never lands on a silent channel.
- Send owner broadcasts only through `src/lib/broadcast-push.server.ts`: one `broadcast_deliveries` row per device is claimed before sending, so retries and batches never ring a phone twice; 64-hex tokens are raw Apple tokens from the iPhone app, which FCM cannot reach, so report them and never delete them.
- Order and taxi-request lists (admin, driver, taxi driver) load every stored row through `fetchAllPages` in `src/lib/fetch-all.ts`, never a fixed row cap; a cap hides older orders the database still keeps and reads as an early deletion.
