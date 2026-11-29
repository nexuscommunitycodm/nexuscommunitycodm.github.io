document.addEventListener('DOMContentLoaded', initAccess);

async function initAccess() {
    const supabase = window.nexusSupabase;
    const form = document.getElementById('accessForm');
    const sessionPanel = document.getElementById('accessSession');
    const status = document.getElementById('accessStatus');
    const sessionStatus = document.getElementById('sessionStatus');
    if (!form || !sessionPanel || !status || !sessionStatus) return;
    if (!supabase) {
        status.textContent = 'No se pudo cargar el inicio de sesión. Recarga la página e inténtalo de nuevo.';
        return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    if (urlParams.has('error') || hashParams.has('error')) {
        status.textContent = 'No se pudo completar el acceso. Inténtalo otra vez.';
    }

    const emailInput = document.getElementById('accessEmail');
    const passwordInput = document.getElementById('accessPassword');
    const signUpButton = document.getElementById('emailSignUp');
    const signOutButton = document.getElementById('accessSignOut');
    const signInButton = document.getElementById('emailSignIn');
    const userEmail = document.getElementById('accessUserEmail');
    const continueLink = document.getElementById('accessContinueLink');
    const redirectTo = new URL('acceso.html?next=registro-clan.html', window.location.href).href;

    function setBusy(busy) {
        signUpButton.disabled = busy;
        signInButton.disabled = busy;
    }

    function continueToRegistration() {
        window.location.replace('registro-clan.html');
    }

    function continueToRequestedPage() {
        const next = new URLSearchParams(window.location.search).get('next');
        if (next === 'admin.html') {
            window.location.replace('admin.html');
            return;
        }
        continueToRegistration();
    }

    function showSession(email) {
        form.hidden = true;
        sessionPanel.hidden = false;
        userEmail.textContent = email || 'tu cuenta';
        const next = new URLSearchParams(window.location.search).get('next');
        if (next === 'admin.html') {
            continueLink.href = 'admin.html';
            continueLink.textContent = 'Abrir panel de administración';
        } else {
            continueLink.href = 'registro-clan.html';
            continueLink.textContent = 'Continuar al registro del clan';
        }
    }

    async function showCurrentSession() {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!data.session) return false;

        const next = new URLSearchParams(window.location.search).get('next');
        if (next === 'admin.html') {
            window.location.replace('admin.html');
        } else if (!next || next === 'registro-clan.html') {
            continueToRegistration();
        } else {
            showSession(data.session.user.email);
        }
        return true;
    }

    try {
        if (await showCurrentSession()) return;
    } catch (error) {
        console.error('Error al comprobar la sesión:', error);
        status.textContent = 'No se pudo validar la sesión. Recarga la página e inténtalo de nuevo.';
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        status.textContent = '';
        setBusy(true);
        try {
            const { error } = await supabase.auth.signInWithPassword({
                email: emailInput.value.trim(),
                password: passwordInput.value,
            });
            if (error) throw error;
            continueToRequestedPage();
        } catch (error) {
            console.error('Error al iniciar sesión con correo:', error);
            status.textContent = 'No se pudo iniciar sesión. Revisa tus datos o crea una cuenta.';
            setBusy(false);
        }
    });

    signUpButton.addEventListener('click', async () => {
        status.textContent = '';
        if (!form.reportValidity()) return;
        setBusy(true);
        try {
            const { data, error } = await supabase.auth.signUp({
                email: emailInput.value.trim(),
                password: passwordInput.value,
                options: { emailRedirectTo: redirectTo },
            });
            if (error) throw error;
            if (data.session) {
                continueToRegistration();
                return;
            }
            status.textContent = 'Cuenta creada. Revisa tu correo para confirmar la dirección y luego inicia sesión.';
        } catch (error) {
            console.error('Error al crear la cuenta:', error);
            status.textContent = 'No se pudo crear la cuenta. Revisa el correo y la contraseña e inténtalo de nuevo.';
        } finally {
            setBusy(false);
        }
    });

    signOutButton.addEventListener('click', async () => {
        signOutButton.disabled = true;
        sessionStatus.textContent = '';
        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
            sessionPanel.hidden = true;
            form.hidden = false;
            status.textContent = 'Sesión cerrada.';
        } catch (error) {
            console.error('Error al cerrar sesión:', error);
            sessionStatus.textContent = 'No se pudo cerrar la sesión. Inténtalo de nuevo.';
        } finally {
            signOutButton.disabled = false;
        }
    });
}
