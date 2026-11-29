document.addEventListener('DOMContentLoaded', initPasswordRecovery);

async function initPasswordRecovery() {
    const supabase = window.nexusSupabase;
    const requestForm = document.getElementById('passwordRequestForm');
    const updateForm = document.getElementById('passwordUpdateForm');
    const message = document.getElementById('passwordMessage');
    if (!supabase || !requestForm || !updateForm || !message) return;

    const urlParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const authError = urlParams.get('error_description') || hashParams.get('error_description');
    if (authError) {
        message.textContent = 'El enlace expiró o no es válido. Solicita uno nuevo.';
    }

    try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (data.session) {
            requestForm.hidden = true;
            updateForm.hidden = false;
            message.textContent = 'Define una contraseña nueva para tu cuenta.';
        }
    } catch (error) {
        console.error('Error al comprobar la sesión de recuperación:', error);
        message.textContent = 'No se pudo validar el enlace. Solicita uno nuevo.';
    }

    requestForm.addEventListener('submit', async event => {
        event.preventDefault();
        message.textContent = '';
        const submit = requestForm.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
            const email = document.getElementById('recoveryEmail').value.trim();
            const redirectTo = new URL('restablecer-contrasena.html', window.location.href).href;
            const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
            if (error) throw error;
            message.textContent = 'Si el correo corresponde a una cuenta, recibirás un enlace para restablecer la contraseña.';
            requestForm.reset();
        } catch (error) {
            console.error('Error al solicitar recuperación de contraseña:', error);
            message.textContent = 'No se pudo enviar el enlace. Revisa el correo e inténtalo de nuevo.';
        } finally {
            submit.disabled = false;
        }
    });

    updateForm.addEventListener('submit', async event => {
        event.preventDefault();
        message.textContent = '';
        const submit = updateForm.querySelector('button[type="submit"]');
        const password = document.getElementById('newPassword').value;
        const confirmation = document.getElementById('confirmPassword').value;
        if (password !== confirmation) {
            message.textContent = 'Las contraseñas no coinciden.';
            return;
        }

        submit.disabled = true;
        try {
            const { error } = await supabase.auth.updateUser({ password });
            if (error) throw error;
            updateForm.reset();
            updateForm.hidden = true;
            message.textContent = 'Contraseña guardada. Ya puedes iniciar sesión en el panel de baneos.';
        } catch (error) {
            console.error('Error al actualizar la contraseña:', error);
            message.textContent = 'No se pudo guardar la contraseña. Comprueba el enlace e inténtalo de nuevo.';
        } finally {
            submit.disabled = false;
        }
    });
}
