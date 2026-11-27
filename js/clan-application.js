document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('clanApplicationForm');
    const status = document.getElementById('clanApplicationStatus');
    if (!form || !status) return;

    form.addEventListener('submit', async event => {
        event.preventDefault();
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        status.textContent = 'Enviando solicitud...';

        const values = Object.fromEntries(new FormData(form).entries());
        try {
            const { error } = await window.nexusSupabase.functions.invoke(
                'submit-clan-application',
                { body: values }
            );
            if (error) throw error;

            form.reset();
            status.textContent = 'Solicitud recibida. El equipo la revisará.';
        } catch (error) {
            console.error('Error al enviar solicitud de clan:', error);
            const responseStatus = error && error.context && error.context.status;
            status.textContent = responseStatus === 429
                ? 'Se alcanzó el límite de solicitudes. Inténtalo más tarde.'
                : 'No se pudo enviar la solicitud. Inténtalo de nuevo más tarde.';
        } finally {
            submit.disabled = false;
        }
    });
});
