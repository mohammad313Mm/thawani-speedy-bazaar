GRANT EXECUTE ON FUNCTION public.current_area_id() TO authenticated;

ALTER POLICY "Anyone can read active broadcasts" ON public.broadcast_notifications
  TO anon USING (is_active AND area_id IS NULL);
CREATE POLICY "Customers read active broadcasts of their area" ON public.broadcast_notifications
  FOR SELECT TO authenticated
  USING (is_active AND (area_id IS NULL OR area_id = (SELECT public.current_area_id())));

CREATE OR REPLACE FUNCTION public.queue_broadcast_deliveries(_broadcast_id uuid) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  INSERT INTO public.broadcast_deliveries (broadcast_id, device_id, user_id)
  SELECT b.id, d.id, d.user_id
  FROM public.broadcast_notifications b
  JOIN public.device_tokens d ON d.role = 'customer'
  LEFT JOIN public.profiles p ON p.id = d.user_id
  WHERE b.id = _broadcast_id AND (b.area_id IS NULL OR p.area_id = b.area_id)
  ON CONFLICT (broadcast_id, device_id) DO NOTHING
$$;