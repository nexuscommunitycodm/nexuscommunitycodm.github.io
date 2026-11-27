(function () {
    if (!window.CONFIG || !window.CONFIG.SUPABASE_URL || !window.CONFIG.SUPABASE_PUBLISHABLE_KEY) {
        throw new Error('Falta la configuración pública de Supabase.');
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        throw new Error('No se pudo cargar Supabase JS.');
    }

    window.nexusSupabase = window.supabase.createClient(
        window.CONFIG.SUPABASE_URL,
        window.CONFIG.SUPABASE_PUBLISHABLE_KEY
    );
})();
