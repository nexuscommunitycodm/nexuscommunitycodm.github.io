document.addEventListener('DOMContentLoaded', initAdmin);

async function initAdmin() {
    const supabase = window.nexusSupabase;
    const dashboard = document.getElementById('adminDashboard');
    const accessStatus = document.getElementById('adminAccessStatus');
    if (!dashboard || !accessStatus) return;
    if (!supabase) {
        accessStatus.textContent = 'No se pudo conectar con Supabase. Recarga la página e inténtalo de nuevo.';
        return;
    }

    const loaded = new Set();
    let clans = [];
    let contactsByClan = new Map();
    let applications = [];
    let sanctions = [];
    const clanForm = document.getElementById('clanAdminForm');
    const sanctionForm = document.getElementById('sanctionAdminForm');

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        })[character]);
    }

    function errorMessage(error) {
        const detail = error && error.message ? ` (${error.message})` : '';
        return `No se pudo completar la operación${detail}`;
    }

    function setStatus(id, text, isError) {
        const element = document.getElementById(id);
        if (!element) return;
        element.textContent = text;
        if (isError === undefined) {
            delete element.dataset.error;
        } else {
            element.dataset.error = String(isError);
        }
    }

    async function checkAdminAccess() {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session) return { authorized: false, signedIn: false };

        const { data, error } = await supabase
            .from('admin_users')
            .select('user_id')
            .eq('user_id', sessionData.session.user.id)
            .maybeSingle();
        if (error) throw error;
        return {
            authorized: Boolean(data),
            signedIn: true,
            email: sessionData.session.user.email,
        };
    }

    function showTab(tabName) {
        document.querySelectorAll('[data-admin-tab]').forEach(button => {
            const active = button.dataset.adminTab === tabName;
            button.classList.toggle('active', active);
            button.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('[data-admin-panel]').forEach(panel => {
            panel.hidden = panel.dataset.adminPanel !== tabName;
        });
        if (!loaded.has(tabName)) {
            const load = {
                clans: loadClans,
                applications: loadApplications,
                sanctions: loadSanctions,
            }[tabName];
            if (load) load().catch(error => {
                console.error(`Error al cargar ${tabName}:`, error);
                setStatus(`${tabName === 'clans' ? 'clan' : tabName === 'applications' ? 'application' : 'sanction'}AdminMessage`, errorMessage(error), true);
            });
        }
    }

    async function loadClans() {
        setStatus('clanAdminMessage', 'Cargando clanes…');
        const { data, error } = await supabase
            .from('clans')
            .select('id,source_id,name,tag,logo_url,gold_medals,silver_medals,bronze_medals')
            .order('name', { ascending: true });
        if (error) throw error;
        clans = data || [];
        contactsByClan = new Map();
        if (clans.length) {
            const { data: contacts, error: contactsError } = await supabase
                .from('clan_contacts')
                .select('clan_id,leader_name,leader_phone,co_leader_1_name,co_leader_1_phone,co_leader_2_name,co_leader_2_phone')
                .in('clan_id', clans.map(clan => clan.id));
            if (contactsError) throw contactsError;
            (contacts || []).forEach(contact => contactsByClan.set(contact.clan_id, contact));
        }

        const container = document.getElementById('clanAdminRows');
        if (!clans.length) {
            container.innerHTML = '<p class="mensaje-cargando">No hay clanes registrados.</p>';
        } else {
            container.innerHTML = `
                <table class="admin-table">
                    <thead><tr><th>Clan</th><th>ID de origen</th><th>Contactos privados</th><th>Medallas O/P/B</th><th>Acciones</th></tr></thead>
                    <tbody>${clans.map(clan => {
                        const contact = contactsByClan.get(clan.id) || {};
                        const privateNames = [contact.leader_name, contact.leader_phone].filter(Boolean).join(' · ');
                        return `<tr>
                            <td>${escapeHtml(clan.name)}${clan.tag ? ` (${escapeHtml(clan.tag)})` : ''}</td>
                            <td>${escapeHtml(clan.source_id || '—')}</td>
                            <td>${escapeHtml(privateNames || '—')}</td>
                            <td>${escapeHtml(clan.gold_medals)} / ${escapeHtml(clan.silver_medals)} / ${escapeHtml(clan.bronze_medals)}</td>
                            <td>
                                <button class="btn btn-secondary" type="button" data-edit-clan="${escapeHtml(clan.id)}">Editar</button>
                                <button class="btn btn-secondary" type="button" data-delete-clan="${escapeHtml(clan.id)}">Eliminar</button>
                            </td>
                        </tr>`;
                    }).join('')}</tbody>
                </table>`;
        }
        loaded.add('clans');
        setStatus('clanAdminMessage', `${clans.length} clanes cargados.`, false);
    }

    function resetClanForm() {
        clanForm.reset();
        clanForm.elements.namedItem('id').value = '';
        clanForm.elements.namedItem('gold_medals').value = '0';
        clanForm.elements.namedItem('silver_medals').value = '0';
        clanForm.elements.namedItem('bronze_medals').value = '0';
        clanForm.hidden = true;
    }

    async function saveClan(event) {
        event.preventDefault();
        const submit = clanForm.querySelector('button[type="submit"]');
        submit.disabled = true;
        setStatus('clanAdminMessage', 'Guardando clan…');
        try {
            const values = Object.fromEntries(new FormData(clanForm).entries());
            const clanRow = {
                name: values.name.trim(),
                tag: values.tag.trim(),
                source_id: values.source_id.trim() || null,
                logo_url: values.logo_url.trim(),
                gold_medals: Number(values.gold_medals),
                silver_medals: Number(values.silver_medals),
                bronze_medals: Number(values.bronze_medals),
            };
            const result = values.id
                ? await supabase.from('clans').update(clanRow).eq('id', values.id).select('id').single()
                : await supabase.from('clans').insert(clanRow).select('id').single();
            if (result.error) throw result.error;
            const contact = {
                clan_id: result.data.id,
                leader_name: values.leader_name.trim(),
                leader_phone: values.leader_phone.trim(),
                co_leader_1_name: values.co_leader_1_name.trim(),
                co_leader_1_phone: values.co_leader_1_phone.trim(),
                co_leader_2_name: values.co_leader_2_name.trim(),
                co_leader_2_phone: values.co_leader_2_phone.trim(),
            };
            const { error: contactError } = await supabase
                .from('clan_contacts')
                .upsert(contact, { onConflict: 'clan_id' });
            if (contactError) {
                throw new Error(`El clan se guardó, pero no se pudieron guardar sus contactos: ${contactError.message}`);
            }
            resetClanForm();
            await loadClans();
            setStatus('clanAdminMessage', 'Clan y contactos guardados.', false);
        } catch (error) {
            console.error('Error al guardar el clan:', error);
            setStatus('clanAdminMessage', errorMessage(error), true);
        } finally {
            submit.disabled = false;
        }
    }

    async function deleteClan(id) {
        const clan = clans.find(item => item.id === id);
        if (!clan || !window.confirm(`¿Eliminar el clan "${clan.name}" y sus contactos?`)) return;
        setStatus('clanAdminMessage', 'Eliminando clan…');
        try {
            const { error } = await supabase.from('clans').delete().eq('id', id);
            if (error) throw error;
            await loadClans();
            setStatus('clanAdminMessage', 'Clan eliminado.', false);
        } catch (error) {
            console.error('Error al eliminar el clan:', error);
            setStatus('clanAdminMessage', errorMessage(error), true);
        }
    }

    async function loadApplications() {
        setStatus('applicationAdminMessage', 'Cargando solicitudes…');
        const { data, error } = await supabase
            .from('clan_applications')
            .select('id,clan_name,clan_tag,logo_url,logo_object_path,leader_name,leader_phone,co_leader_1_name,co_leader_1_phone,co_leader_2_name,co_leader_2_phone,status,submitted_at')
            .order('submitted_at', { ascending: false });
        if (error) throw error;
        applications = data || [];
        const container = document.getElementById('applicationAdminRows');
        if (!applications.length) {
            container.innerHTML = '<p class="mensaje-cargando">No hay solicitudes.</p>';
        } else {
            container.innerHTML = `
                <table class="admin-table">
                    <thead><tr><th>Clan / estado</th><th>Enviado</th><th>Líder</th><th>Colíderes</th><th>Logo</th><th>Acciones</th></tr></thead>
                    <tbody>${applications.map(application => `<tr>
                        <td>${escapeHtml(application.clan_name)}${application.clan_tag ? ` (${escapeHtml(application.clan_tag)})` : ''}<br>${escapeHtml(application.status)}</td>
                        <td>${escapeHtml(new Date(application.submitted_at).toLocaleString('es'))}</td>
                        <td>${escapeHtml(application.leader_name)}<br>${escapeHtml(application.leader_phone)}</td>
                        <td>${escapeHtml([application.co_leader_1_name, application.co_leader_1_phone, application.co_leader_2_name, application.co_leader_2_phone].filter(Boolean).join(' · ') || '—')}</td>
                        <td>${application.logo_object_path ? 'Archivo privado' : application.logo_url ? 'Logo con URL externa' : '—'}</td>
                        <td>${application.status === 'pending' ? `
                            <button class="btn btn-primary" type="button" data-approve-application="${escapeHtml(application.id)}">Aprobar</button>
                            <button class="btn btn-secondary" type="button" data-reject-application="${escapeHtml(application.id)}">Rechazar</button>
                        ` : '—'}</td>
                    </tr>`).join('')}</tbody>
                </table>`;
        }
        loaded.add('applications');
        setStatus('applicationAdminMessage', `${applications.length} solicitudes cargadas.`, false);
    }

    async function uploadApprovedLogo(application) {
        if (!application.logo_object_path) return { url: application.logo_url || '', path: '' };
        const { data: file, error: downloadError } = await supabase.storage
            .from('clan-application-images')
            .download(application.logo_object_path);
        if (downloadError) throw downloadError;

        const extension = (application.logo_object_path.split('.').pop() || 'png').toLowerCase();
        const attemptId = typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const publicPath = `applications/${application.id}-${attemptId}.${extension}`;
        const { error: uploadError } = await supabase.storage
            .from('clan-logos')
            .upload(publicPath, file, {
                upsert: true,
                contentType: file.type || `image/${extension}`,
            });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from('clan-logos').getPublicUrl(publicPath);
        return { url: data.publicUrl, path: publicPath };
    }

    async function approveApplication(id) {
        const application = applications.find(item => item.id === id);
        if (!application || application.status !== 'pending') return;
        if (!window.confirm(`¿Aprobar la solicitud de "${application.clan_name}" y crear el clan?`)) return;
        setStatus('applicationAdminMessage', 'Aprobando solicitud…');
        let publicLogoPath = '';
        try {
            const logo = await uploadApprovedLogo(application);
            publicLogoPath = logo.path;
            const { error } = await supabase.rpc('approve_clan_application', {
                p_application_id: id,
                p_logo_url: logo.url,
            });
            if (error) throw error;
        } catch (error) {
            if (publicLogoPath) {
                const { error: cleanupError } = await supabase.storage.from('clan-logos').remove([publicLogoPath]);
                if (cleanupError) console.error('No se pudo limpiar el logo público tras fallar la aprobación:', cleanupError);
            }
            console.error('Error al aprobar la solicitud:', error);
            setStatus('applicationAdminMessage', errorMessage(error), true);
            return;
        }
        loaded.delete('clans');
        try {
            await loadApplications();
            setStatus('applicationAdminMessage', 'Solicitud aprobada y clan creado.', false);
        } catch (error) {
            console.error('La solicitud se aprobó, pero no se pudo actualizar la lista:', error);
            setStatus('applicationAdminMessage', 'Solicitud aprobada; no se pudo actualizar la lista. Recarga la página.', true);
        }
    }

    async function rejectApplication(id) {
        const application = applications.find(item => item.id === id);
        if (!application || application.status !== 'pending') return;
        if (!window.confirm(`¿Rechazar la solicitud de "${application.clan_name}"?`)) return;
        setStatus('applicationAdminMessage', 'Rechazando solicitud…');
        try {
            const { error } = await supabase
                .from('clan_applications')
                .update({ status: 'rejected', reviewed_at: new Date().toISOString() })
                .eq('id', id)
                .eq('status', 'pending');
            if (error) throw error;
            await loadApplications();
            setStatus('applicationAdminMessage', 'Solicitud rechazada.', false);
        } catch (error) {
            console.error('Error al rechazar la solicitud:', error);
            setStatus('applicationAdminMessage', errorMessage(error), true);
        }
    }

    async function loadSanctions() {
        setStatus('sanctionAdminMessage', 'Cargando sanciones…');
        const { data, error } = await supabase
            .from('ban_records')
            .select('id,record_type,clan_name,leader_phone,player_name,player_uid,reason,evidence_urls,community,notes,submitted_at,created_at')
            .order('created_at', { ascending: false });
        if (error) throw error;
        sanctions = data || [];
        const container = document.getElementById('sanctionAdminRows');
        if (!sanctions.length) {
            container.innerHTML = '<p class="mensaje-cargando">No hay sanciones registradas.</p>';
        } else {
            container.innerHTML = `
                <table class="admin-table">
                    <thead><tr><th>Tipo</th><th>Clan / jugador</th><th>Motivo</th><th>Comunidad</th><th>Creado</th><th>Acciones</th></tr></thead>
                    <tbody>${sanctions.map(record => `<tr>
                        <td>${record.record_type === 'clan' ? 'Clan' : 'Jugador'}</td>
                        <td>${escapeHtml([record.clan_name, record.player_name, record.player_uid].filter(Boolean).join(' · ') || '—')}</td>
                        <td>${escapeHtml(record.reason || '—')}</td>
                        <td>${escapeHtml(record.community || '—')}</td>
                        <td>${escapeHtml(new Date(record.created_at).toLocaleDateString('es'))}</td>
                        <td>
                            <button class="btn btn-secondary" type="button" data-edit-sanction="${escapeHtml(record.id)}">Editar</button>
                            <button class="btn btn-secondary" type="button" data-delete-sanction="${escapeHtml(record.id)}">Eliminar</button>
                        </td>
                    </tr>`).join('')}</tbody>
                </table>`;
        }
        loaded.add('sanctions');
        setStatus('sanctionAdminMessage', `${sanctions.length} sanciones cargadas.`, false);
    }

    function resetSanctionForm() {
        sanctionForm.reset();
        sanctionForm.elements.namedItem('id').value = '';
        sanctionForm.hidden = true;
    }

    async function saveSanction(event) {
        event.preventDefault();
        const submit = sanctionForm.querySelector('button[type="submit"]');
        submit.disabled = true;
        setStatus('sanctionAdminMessage', 'Guardando sanción…');
        try {
            const values = Object.fromEntries(new FormData(sanctionForm).entries());
            const evidenceUrls = values.evidence_urls
                .split(/\r?\n/)
                .map(url => url.trim())
                .filter(Boolean);
            for (const url of evidenceUrls) {
                const parsed = new URL(url);
                if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
                    throw new Error('Los enlaces de evidencia deben comenzar con http:// o https://.');
                }
            }
            const record = {
                record_type: values.record_type,
                clan_name: values.clan_name.trim(),
                leader_phone: values.leader_phone.trim(),
                player_name: values.player_name.trim(),
                player_uid: values.player_uid.trim(),
                community: values.community.trim(),
                reason: values.reason.trim(),
                evidence_urls: evidenceUrls,
                notes: values.notes.trim(),
            };
            if (!record.reason) {
                throw new Error('Escribe el motivo de la sanción.');
            }
            if (record.record_type === 'clan' && !record.clan_name) {
                throw new Error('Escribe el nombre del clan sancionado.');
            }
            if (record.record_type === 'player' && !record.player_name && !record.player_uid) {
                throw new Error('Escribe el nombre o UID del jugador sancionado.');
            }
            const result = values.id
                ? await supabase.from('ban_records').update(record).eq('id', values.id)
                : await supabase.from('ban_records').insert(record);
            if (result.error) throw result.error;
            resetSanctionForm();
            await loadSanctions();
            setStatus('sanctionAdminMessage', 'Sanción guardada.', false);
        } catch (error) {
            console.error('Error al guardar la sanción:', error);
            setStatus('sanctionAdminMessage', errorMessage(error), true);
        } finally {
            submit.disabled = false;
        }
    }

    async function deleteSanction(id) {
        const record = sanctions.find(item => item.id === id);
        if (!record || !window.confirm('¿Eliminar esta sanción?')) return;
        setStatus('sanctionAdminMessage', 'Eliminando sanción…');
        try {
            const { error } = await supabase.from('ban_records').delete().eq('id', id);
            if (error) throw error;
            await loadSanctions();
            setStatus('sanctionAdminMessage', 'Sanción eliminada.', false);
        } catch (error) {
            console.error('Error al eliminar la sanción:', error);
            setStatus('sanctionAdminMessage', errorMessage(error), true);
        }
    }

    try {
        const access = await checkAdminAccess();
        if (!access.authorized) {
            accessStatus.innerHTML = access.signedIn
                ? 'Tu cuenta no tiene permisos administrativos. <a href="acceso.html?next=admin.html">Cambiar de cuenta</a>.'
                : 'Inicia sesión con tu cuenta de administrador. <a href="acceso.html?next=admin.html">Iniciar sesión</a>.';
            return;
        }
        accessStatus.textContent = 'Acceso administrativo confirmado.';
        accessStatus.dataset.error = 'false';
        document.getElementById('adminUserLabel').textContent = `Sesión: ${access.email || 'administrador'}`;
        dashboard.hidden = false;
        showTab('ranking');
    } catch (error) {
        console.error('Error al verificar el acceso administrativo:', error);
        accessStatus.textContent = errorMessage(error);
        accessStatus.dataset.error = 'true';
        return;
    }

    document.querySelector('.admin-tabs').addEventListener('click', event => {
        const button = event.target.closest('[data-admin-tab]');
        if (button) showTab(button.dataset.adminTab);
    });

    document.getElementById('adminSignOut').addEventListener('click', async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
            window.location.replace('acceso.html?next=admin.html');
        } catch (error) {
            console.error('Error al cerrar sesión de administración:', error);
            accessStatus.textContent = errorMessage(error);
            accessStatus.dataset.error = 'true';
            button.disabled = false;
        }
    });

    document.getElementById('newClanButton').addEventListener('click', () => {
        resetClanForm();
        clanForm.hidden = false;
        clanForm.elements.namedItem('name').focus();
    });
    document.getElementById('cancelClanEdit').addEventListener('click', resetClanForm);
    clanForm.addEventListener('submit', saveClan);
    document.getElementById('clanAdminRows').addEventListener('click', event => {
        const editButton = event.target.closest('[data-edit-clan]');
        const deleteButton = event.target.closest('[data-delete-clan]');
        if (editButton) {
            const clan = clans.find(item => item.id === editButton.dataset.editClan);
            if (!clan) return;
            const contact = contactsByClan.get(clan.id) || {};
            for (const [key, value] of Object.entries({ ...clan, ...contact })) {
                const field = clanForm.elements.namedItem(key);
                if (field) field.value = value == null ? '' : String(value);
            }
            clanForm.hidden = false;
            clanForm.elements.namedItem('name').focus();
            setStatus('clanAdminMessage', `Editando ${clan.name}.`);
        } else if (deleteButton) {
            deleteClan(deleteButton.dataset.deleteClan);
        }
    });

    document.getElementById('applicationAdminRows').addEventListener('click', event => {
        const approveButton = event.target.closest('[data-approve-application]');
        const rejectButton = event.target.closest('[data-reject-application]');
        if (approveButton) approveApplication(approveButton.dataset.approveApplication);
        else if (rejectButton) rejectApplication(rejectButton.dataset.rejectApplication);
    });

    document.getElementById('newSanctionButton').addEventListener('click', () => {
        resetSanctionForm();
        sanctionForm.hidden = false;
        sanctionForm.elements.namedItem('record_type').focus();
    });
    document.getElementById('cancelSanctionEdit').addEventListener('click', resetSanctionForm);
    sanctionForm.addEventListener('submit', saveSanction);
    document.getElementById('sanctionAdminRows').addEventListener('click', event => {
        const editButton = event.target.closest('[data-edit-sanction]');
        const deleteButton = event.target.closest('[data-delete-sanction]');
        if (editButton) {
            const record = sanctions.find(item => item.id === editButton.dataset.editSanction);
            if (!record) return;
            for (const [key, value] of Object.entries(record)) {
                const field = sanctionForm.elements.namedItem(key);
                if (!field) continue;
                field.value = key === 'evidence_urls'
                    ? (value || []).join('\n')
                    : value == null ? '' : String(value);
            }
            sanctionForm.hidden = false;
            sanctionForm.elements.namedItem('record_type').focus();
            setStatus('sanctionAdminMessage', 'Editando sanción.');
        } else if (deleteButton) {
            deleteSanction(deleteButton.dataset.deleteSanction);
        }
    });
}
