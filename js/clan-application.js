document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('clanApplicationForm');
    const status = document.getElementById('clanApplicationStatus');
    const accessStatus = document.getElementById('clanApplicationAccessStatus');
    const loginPanel = document.getElementById('clanApplicationLogin');
    const supabase = window.nexusSupabase;
    if (!form || !status || !accessStatus || !loginPanel) return;
    if (!supabase) {
        accessStatus.textContent = 'No se pudo cargar la autenticación. Recarga la página e inténtalo de nuevo.';
        return;
    }

    const imageBucket = 'clan-application-images';
    const maxImageBytes = 5 * 1024 * 1024;
    const imageExtensions = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
    };

    async function showFormForSignedInUser() {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (data.session) {
            form.hidden = false;
            accessStatus.hidden = true;
            return true;
        }

        accessStatus.hidden = true;
        loginPanel.hidden = false;
        form.hidden = true;
        return false;
    }

    showFormForSignedInUser().catch(error => {
        console.error('Error al comprobar acceso para registrar clan:', error);
        accessStatus.textContent = 'No se pudo verificar tu sesión. Recarga la página e inténtalo de nuevo.';
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        status.textContent = 'Enviando solicitud...';
        let uploadedPath = '';

        try {
            const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
            if (sessionError) throw sessionError;
            const user = sessionData.session && sessionData.session.user;
            if (!user) {
                form.hidden = true;
                loginPanel.hidden = false;
                accessStatus.hidden = false;
                accessStatus.textContent = 'Tu sesión expiró. Inicia sesión de nuevo para continuar.';
                throw new Error('auth_required');
            }

            const logoFile = form.elements.namedItem('logo_file').files[0];
            if (logoFile) {
                const extension = imageExtensions[logoFile.type];
                if (!extension || logoFile.size > maxImageBytes) {
                    throw new Error('invalid_logo_file');
                }

                const objectPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
                const { data, error } = await supabase.storage
                    .from(imageBucket)
                    .upload(objectPath, logoFile, {
                        cacheControl: '3600',
                        contentType: logoFile.type,
                        upsert: false,
                    });
                if (error) throw error;
                uploadedPath = data.path;
            }

            const value = name => form.elements.namedItem(name).value.trim();
            const { error } = await supabase.functions.invoke('submit-clan-application', {
                body: {
                    clan_name: value('clan_name'),
                    clan_tag: value('clan_tag'),
                    logo_object_path: uploadedPath,
                    leader_name: value('leader_name'),
                    leader_phone: value('leader_phone'),
                    co_leader_1_name: value('co_leader_1_name'),
                    co_leader_1_phone: value('co_leader_1_phone'),
                    co_leader_2_name: value('co_leader_2_name'),
                    co_leader_2_phone: value('co_leader_2_phone'),
                    website: value('website'),
                },
            });
            if (error) throw error;

            uploadedPath = '';
            form.reset();
            status.textContent = 'Solicitud recibida. El equipo revisará el clan y su logo.';
        } catch (error) {
            console.error('Error al enviar solicitud de clan:', error);
            if (uploadedPath) {
                const { error: cleanupError } = await supabase.storage
                    .from(imageBucket)
                    .remove([uploadedPath]);
                if (cleanupError) {
                    console.error('No se pudo limpiar el logo de una solicitud fallida:', cleanupError);
                }
            }

            const responseStatus = error && error.context && error.context.status;
            status.textContent = error.message === 'invalid_logo_file'
                ? 'El logo debe ser PNG, JPG o WEBP y no superar 5 MB.'
                : error.message === 'auth_required'
                    ? 'Inicia sesión para enviar la solicitud.'
                    : responseStatus === 429
                        ? 'Se alcanzó el límite de solicitudes. Inténtalo más tarde.'
                        : responseStatus === 401
                            ? 'Tu sesión expiró. Inicia sesión de nuevo para enviar la solicitud.'
                            : 'No se pudo enviar la solicitud. Inténtalo de nuevo más tarde.';
        } finally {
            submit.disabled = false;
        }
    });
});
