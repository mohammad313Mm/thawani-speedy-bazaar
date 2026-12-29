-- Run against PostgreSQL through the database query tool.
-- Every fixture is rolled back in the exception subtransaction, so no customer
-- sees a notice and no phone is contacted. No error = passed.
DO $test$
DECLARE
  a uuid; b uuid; base integer; n integer; m integer; ids uuid[] := '{}'; id_ uuid; customers integer;
BEGIN
  SELECT id INTO a FROM public.profiles ORDER BY id LIMIT 1;
  SELECT id INTO b FROM public.profiles WHERE id <> a ORDER BY id LIMIT 1;
  BEGIN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    base := public.unread_broadcast_count();
    FOR n IN 1..3 LOOP
      INSERT INTO public.broadcast_notifications (title, body) VALUES ('t', n::text) RETURNING id INTO id_;
      ids := ids || id_;
    END LOOP;

    -- Sending: every customer phone once, no other role, never claimed twice.
    SET LOCAL ROLE service_role;
    PERFORM public.queue_broadcast_deliveries(ids[1]);
    PERFORM public.queue_broadcast_deliveries(ids[1]);
    SELECT count(*) INTO customers FROM public.device_tokens WHERE role = 'customer';
    SELECT count(*) INTO n FROM public.broadcast_deliveries WHERE broadcast_id = ids[1];
    ASSERT n = customers, 'queued ' || n || ' of ' || customers;
    SELECT count(*) INTO n FROM public.broadcast_deliveries x JOIN public.device_tokens d ON d.id = x.device_id
      WHERE x.broadcast_id = ids[1] AND d.role <> 'customer';
    ASSERT n = 0, 'non-customer device queued';
    SELECT count(*) INTO n FROM public.claim_broadcast_deliveries(ids[1], 5);
    SELECT count(*) INTO m FROM public.claim_broadcast_deliveries(ids[1], 100000);
    ASSERT n + m = customers, 'claimed total';
    SELECT count(*) INTO n FROM public.claim_broadcast_deliveries(ids[1], 100000);
    ASSERT n = 0, 'device claimed twice';
    UPDATE public.broadcast_deliveries SET status = 'sent' WHERE broadcast_id = ids[1];
    RESET ROLE;

    SET LOCAL ROLE authenticated;
    ASSERT public.unread_broadcast_count() = base + 3, '3 unread';
    INSERT INTO public.broadcast_reads (user_id, broadcast_id) VALUES (a, ids[1]);
    INSERT INTO public.broadcast_reads (user_id, broadcast_id) VALUES (a, ids[1]) ON CONFLICT DO NOTHING;
    ASSERT public.unread_broadcast_count() = base + 2, '2 after one read';
    INSERT INTO public.broadcast_reads (user_id, broadcast_id) VALUES (a, ids[2]), (a, ids[3]);
    ASSERT public.unread_broadcast_count() = base, 'none after all read';
    BEGIN
      INSERT INTO public.broadcast_reads (user_id, broadcast_id) VALUES (b, ids[1]);
      ASSERT false, 'wrote another customer''s read state';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM 1 FROM public.broadcast_deliveries;
      ASSERT false, 'customer read the send log';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    PERFORM set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
    SELECT count(*) INTO n FROM public.broadcast_reads WHERE user_id = a;
    ASSERT n = 0, 'saw another customer''s reads';
    ASSERT public.unread_broadcast_count() >= 3, 'other customer keeps an independent count';
    RESET ROLE;

    INSERT INTO public.broadcast_notifications (title, body) VALUES ('t', '4');
    PERFORM set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    ASSERT public.unread_broadcast_count() = base + 1, '1 after a new notice';
    RAISE EXCEPTION 'rollback fixtures' USING ERRCODE = 'P0099';
  EXCEPTION WHEN SQLSTATE 'P0099' THEN NULL;
  END;
END $test$;
