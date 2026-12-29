CREATE TABLE public.broadcast_reads (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  broadcast_id uuid NOT NULL REFERENCES public.broadcast_notifications(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, broadcast_id)
);
CREATE INDEX broadcast_reads_broadcast_idx ON public.broadcast_reads (broadcast_id);
GRANT SELECT, INSERT ON public.broadcast_reads TO authenticated;
GRANT ALL ON public.broadcast_reads TO service_role;
ALTER TABLE public.broadcast_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see their own broadcast reads" ON public.broadcast_reads
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users record their own broadcast reads" ON public.broadcast_reads
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- One row per broadcast and device: the send log and the once-per-device guard.
-- device_id is not a foreign key so the result survives removal of a dead token.
CREATE TABLE public.broadcast_deliveries (
  broadcast_id uuid NOT NULL REFERENCES public.broadcast_notifications(id) ON DELETE CASCADE,
  device_id uuid NOT NULL,
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed')),
  error_code text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (broadcast_id, device_id)
);
CREATE INDEX broadcast_deliveries_status_idx ON public.broadcast_deliveries (broadcast_id, status);
GRANT ALL ON public.broadcast_deliveries TO service_role;
ALTER TABLE public.broadcast_deliveries ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.unread_broadcast_count() RETURNS integer
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN 0 ELSE (
    SELECT count(*)::integer FROM public.broadcast_notifications b
    WHERE b.is_active AND NOT EXISTS (
      SELECT 1 FROM public.broadcast_reads r
      WHERE r.broadcast_id = b.id AND r.user_id = auth.uid()
    )
  ) END
$$;
REVOKE ALL ON FUNCTION public.unread_broadcast_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unread_broadcast_count() TO authenticated, service_role;

-- Target every registered customer device once.
CREATE FUNCTION public.queue_broadcast_deliveries(_broadcast_id uuid) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  INSERT INTO public.broadcast_deliveries (broadcast_id, device_id, user_id)
  SELECT _broadcast_id, d.id, d.user_id FROM public.device_tokens d WHERE d.role = 'customer'
  ON CONFLICT (broadcast_id, device_id) DO NOTHING
$$;
REVOKE ALL ON FUNCTION public.queue_broadcast_deliveries(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_broadcast_deliveries(uuid) TO service_role;

-- Atomically take the next devices to send to; two callers never get the same one.
CREATE FUNCTION public.claim_broadcast_deliveries(_broadcast_id uuid, _limit integer)
RETURNS TABLE (device_id uuid, token text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  UPDATE public.broadcast_deliveries x
  SET status = 'failed', error_code = 'DEVICE_REMOVED', updated_at = now()
  WHERE x.broadcast_id = _broadcast_id AND x.status = 'pending'
    AND NOT EXISTS (SELECT 1 FROM public.device_tokens d WHERE d.id = x.device_id);

  RETURN QUERY
  WITH next AS (
    SELECT x.device_id AS id FROM public.broadcast_deliveries x
    WHERE x.broadcast_id = _broadcast_id AND x.status = 'pending'
    ORDER BY x.device_id LIMIT _limit FOR UPDATE SKIP LOCKED
  ), taken AS (
    UPDATE public.broadcast_deliveries x SET status = 'sending', updated_at = now()
    FROM next WHERE x.broadcast_id = _broadcast_id AND x.device_id = next.id
    RETURNING x.device_id AS id
  )
  SELECT d.id, d.token FROM taken JOIN public.device_tokens d ON d.id = taken.id;
END
$$;
REVOKE ALL ON FUNCTION public.claim_broadcast_deliveries(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_broadcast_deliveries(uuid, integer) TO service_role;