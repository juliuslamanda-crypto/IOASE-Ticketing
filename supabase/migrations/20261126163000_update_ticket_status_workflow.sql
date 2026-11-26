
CREATE OR REPLACE FUNCTION public.update_ticket_status(
    p_ticket_id uuid,
    p_new_status ticket_status
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_actor_id UUID;
    v_actor_role TEXT;
    v_actor_division UUID;
    v_technical_division UUID;
    v_current_handler UUID;
    v_current_status public.ticket_status;
BEGIN
    v_actor_id := auth.uid();

    IF v_actor_id IS NULL THEN
        RAISE EXCEPTION 'Pengguna belum login.';
    END IF;

    SELECT id
    INTO v_technical_division
    FROM public.divisions
    WHERE division_name = 'Teknik Pemeliharaan Sistem Aplikasi & Jaringan'
      AND is_active = TRUE;

    SELECT role::TEXT, division_id
    INTO v_actor_role, v_actor_division
    FROM public.profiles
    WHERE id = v_actor_id
      AND is_active = TRUE;

    IF NOT FOUND
       OR v_actor_role NOT IN ('manager', 'staff')
       OR v_actor_division IS DISTINCT FROM v_technical_division
       OR v_technical_division IS NULL THEN
        RAISE EXCEPTION 'Hanya Manager dan Staff aktif Divisi Teknik yang dapat mengubah status tiket.';
    END IF;

    SELECT status, current_helpdesk_id
    INTO v_current_status, v_current_handler
    FROM public.tickets
    WHERE id = p_ticket_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Tiket tidak ditemukan.';
    END IF;

    IF v_current_handler IS DISTINCT FROM v_actor_id THEN
        RAISE EXCEPTION 'Anda bukan petugas yang sedang menangani tiket ini.';
    END IF;

    IF NOT (
        (v_current_status = 'assigned' AND p_new_status = 'in_progress')
        OR
        (v_current_status = 'in_progress' AND p_new_status = 'resolved')
    ) THEN
        RAISE EXCEPTION 'Perubahan status tiket tidak diizinkan.';
    END IF;

    UPDATE public.tickets
    SET status = p_new_status
    WHERE id = p_ticket_id;
END;
$function$;
