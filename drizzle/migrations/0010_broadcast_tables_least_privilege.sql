REVOKE ALL ON public.broadcast_deliveries FROM anon, authenticated;
REVOKE ALL ON public.broadcast_reads FROM anon, authenticated;
GRANT SELECT, INSERT ON public.broadcast_reads TO authenticated;