document.addEventListener('DOMContentLoaded', initRankingAdmin);

function initRankingAdmin() {
    const supabase = window.nexusSupabase;
    const adminPanel = document.getElementById('rankingAdmin');
    const message = document.getElementById('rankingAdminMessage');
    const weeklyForm = document.getElementById('weeklyAdminForm');
    const dailyForm = document.getElementById('dailyAdminForm');
    if (!adminPanel || !message || !weeklyForm || !dailyForm) return;
    if (!supabase) {
        console.error('Supabase no está disponible para el panel de ranking.');
        return;
    }

    const weeklyRows = document.getElementById('weeklyAdminRows');
    const dailyRows = document.getElementById('dailyAdminRows');
    const weeklyPanel = document.getElementById('weeklyAdminPanel');
    const dailyPanel = document.getElementById('dailyAdminPanel');
    let weeklyRecords = [];
    let dailyRecords = [];

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        })[character]);
    }

    function currentMonday() {
        const date = new Date();
        date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
        const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
        return localDate.toISOString().slice(0, 10);
    }

    const defaultWeek = currentMonday();
    weeklyForm.elements.namedItem('week_start').value = defaultWeek;
    dailyForm.elements.namedItem('week_start').value = defaultWeek;

    function setMessage(text, isError) {
        message.textContent = text;
        message.style.color = isError ? 'var(--danger)' : 'var(--success)';
    }

    async function checkAdminAccess() {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session) return false;

        const { data, error } = await supabase
            .from('admin_users')
            .select('user_id')
            .eq('user_id', sessionData.session.user.id)
            .maybeSingle();
        if (error) throw error;
        return Boolean(data);
    }

    function weeklyFilters() {
        return {
            room: weeklyForm.elements.namedItem('room').value,
            week_start: weeklyForm.elements.namedItem('week_start').value,
        };
    }

    function dailyFilters() {
        return {
            room: dailyForm.elements.namedItem('room').value,
            week_start: dailyForm.elements.namedItem('week_start').value,
        };
    }

    async function loadWeeklyRecords() {
        const filters = weeklyFilters();
        if (!filters.week_start) return;
        weeklyRows.innerHTML = '<p class="mensaje-cargando">Cargando resultados...</p>';
        const { data, error } = await supabase
            .from('weekly_rankings')
            .select('id,room,week_start,clan_name,points,kills')
            .eq('room', filters.room)
            .eq('week_start', filters.week_start)
            .order('points', { ascending: false })
            .order('clan_name', { ascending: true });
        if (error) throw error;
        weeklyRecords = data || [];
        if (!weeklyRecords.length) {
            weeklyRows.innerHTML = '<p class="mensaje-cargando">Todavía no hay resultados para esta sala y semana.</p>';
            return;
        }

        weeklyRows.innerHTML = `
            <table class="ranking-admin-table">
                <thead><tr><th>Clan</th><th>Puntos</th><th>Kills</th><th>Acciones</th></tr></thead>
                <tbody>${weeklyRecords.map(row => `
                    <tr>
                        <td>${escapeHtml(row.clan_name)}</td>
                        <td>${escapeHtml(row.points)}</td>
                        <td>${row.kills == null ? '—' : escapeHtml(row.kills)}</td>
                        <td>
                            <button class="btn btn-secondary" type="button" data-edit-weekly="${escapeHtml(row.id)}">Editar</button>
                            <button class="btn btn-secondary" type="button" data-delete-weekly="${escapeHtml(row.id)}">Eliminar</button>
                        </td>
                    </tr>`).join('')}
                </tbody>
            </table>`;
    }

    async function loadDailyRecords() {
        const filters = dailyFilters();
        if (!filters.week_start) return;
        dailyRows.innerHTML = '<p class="mensaje-cargando">Cargando resultados...</p>';
        const { data, error } = await supabase
            .from('daily_rankings')
            .select('id,room,week_start,weekday,clan_name,room_1_points,room_1_kills,room_2_points,room_2_kills,total_points,total_kills')
            .eq('room', filters.room)
            .eq('week_start', filters.week_start)
            .order('weekday', { ascending: true })
            .order('clan_name', { ascending: true });
        if (error) throw error;
        dailyRecords = data || [];
        if (!dailyRecords.length) {
            dailyRows.innerHTML = '<p class="mensaje-cargando">Todavía no hay resultados para esta sala y semana.</p>';
            return;
        }

        const dayNames = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
        dailyRows.innerHTML = `
            <table class="ranking-admin-table">
                <thead><tr><th>Día</th><th>Clan</th><th>Sala 1 (pts/kills)</th><th>Sala 2 (pts/kills)</th><th>Acciones</th></tr></thead>
                <tbody>${dailyRecords.map(row => `
                    <tr>
                        <td>${dayNames[row.weekday] || row.weekday}</td>
                        <td>${escapeHtml(row.clan_name)}</td>
                        <td>${escapeHtml(row.room_1_points)} / ${escapeHtml(row.room_1_kills)}</td>
                        <td>${escapeHtml(row.room_2_points)} / ${escapeHtml(row.room_2_kills)}</td>
                        <td>
                            <button class="btn btn-secondary" type="button" data-edit-daily="${escapeHtml(row.id)}">Editar</button>
                            <button class="btn btn-secondary" type="button" data-delete-daily="${escapeHtml(row.id)}">Eliminar</button>
                        </td>
                    </tr>`).join('')}
                </tbody>
            </table>`;
    }

    async function refreshPublicRanking() {
        const activeRoom = document.querySelector('#rankingFiltros .filtro-btn.active');
        if (activeRoom) activeRoom.click();
    }

    async function saveWeekly(event) {
        event.preventDefault();
        const submit = weeklyForm.querySelector('button[type="submit"]');
        submit.disabled = true;
        setMessage('Guardando ranking semanal...', false);
        try {
            const values = Object.fromEntries(new FormData(weeklyForm).entries());
            const row = {
                room: values.room,
                week_start: values.week_start,
                clan_name: values.clan_name.trim(),
                points: Number(values.points),
                kills: values.kills === '' ? null : Number(values.kills),
            };
            const editingId = values.id;
            const result = editingId
                ? await supabase.from('weekly_rankings').update(row).eq('id', editingId)
                : await supabase.from('weekly_rankings').upsert(row, {
                    onConflict: 'room,week_start,clan_name',
                });
            if (result.error) throw result.error;
            weeklyForm.reset();
            weeklyForm.elements.namedItem('week_start').value = defaultWeek;
            await loadWeeklyRecords();
            await refreshPublicRanking();
            setMessage('Ranking semanal guardado.', false);
        } catch (error) {
            console.error('Error al guardar el ranking semanal:', error);
            setMessage('No se pudo guardar. Revisa los datos y que tu cuenta tenga permisos de administrador.', true);
        } finally {
            submit.disabled = false;
        }
    }

    async function saveDaily(event) {
        event.preventDefault();
        const submit = dailyForm.querySelector('button[type="submit"]');
        submit.disabled = true;
        setMessage('Guardando resultado diario...', false);
        try {
            const values = Object.fromEntries(new FormData(dailyForm).entries());
            const room1Points = Number(values.room_1_points);
            const room1Kills = Number(values.room_1_kills);
            const room2Points = Number(values.room_2_points);
            const room2Kills = Number(values.room_2_kills);
            const row = {
                room: values.room,
                week_start: values.week_start,
                weekday: Number(values.weekday),
                clan_name: values.clan_name.trim(),
                room_1_points: room1Points,
                room_1_kills: room1Kills,
                room_2_points: room2Points,
                room_2_kills: room2Kills,
                total_points: room1Points + room2Points,
                total_kills: room1Kills + room2Kills,
            };
            const editingId = values.id;
            const result = editingId
                ? await supabase.from('daily_rankings').update(row).eq('id', editingId)
                : await supabase.from('daily_rankings').upsert(row, {
                    onConflict: 'room,week_start,weekday,clan_name',
                });
            if (result.error) throw result.error;
            dailyForm.reset();
            dailyForm.elements.namedItem('week_start').value = defaultWeek;
            await loadDailyRecords();
            await refreshPublicRanking();
            setMessage('Resultado diario guardado.', false);
        } catch (error) {
            console.error('Error al guardar el resultado diario:', error);
            setMessage('No se pudo guardar. Revisa los datos y que tu cuenta tenga permisos de administrador.', true);
        } finally {
            submit.disabled = false;
        }
    }

    async function deleteRecord(table, id, reload) {
        if (!window.confirm('¿Eliminar este resultado del ranking?')) return;
        setMessage('Eliminando resultado...', false);
        try {
            const { error } = await supabase.from(table).delete().eq('id', id);
            if (error) throw error;
            await reload();
            await refreshPublicRanking();
            setMessage('Resultado eliminado.', false);
        } catch (error) {
            console.error('Error al eliminar resultado del ranking:', error);
            setMessage('No se pudo eliminar. Comprueba los permisos de administrador.', true);
        }
    }

    weeklyForm.addEventListener('submit', saveWeekly);
    dailyForm.addEventListener('submit', saveDaily);
    weeklyForm.addEventListener('change', () => loadWeeklyRecords().catch(error => {
        console.error('Error al cargar resultados semanales:', error);
        setMessage('No se pudieron cargar los resultados semanales.', true);
    }));
    dailyForm.addEventListener('change', () => loadDailyRecords().catch(error => {
        console.error('Error al cargar resultados diarios:', error);
        setMessage('No se pudieron cargar los resultados diarios.', true);
    }));

    weeklyForm.addEventListener('reset', () => {
        window.setTimeout(() => {
            weeklyForm.elements.namedItem('week_start').value = defaultWeek;
            loadWeeklyRecords().catch(error => {
                console.error('Error al cargar resultados semanales:', error);
                setMessage('No se pudieron cargar los resultados semanales.', true);
            });
        }, 0);
    });
    dailyForm.addEventListener('reset', () => {
        window.setTimeout(() => {
            dailyForm.elements.namedItem('week_start').value = defaultWeek;
            loadDailyRecords().catch(error => {
                console.error('Error al cargar resultados diarios:', error);
                setMessage('No se pudieron cargar los resultados diarios.', true);
            });
        }, 0);
    });

    weeklyRows.addEventListener('click', event => {
        const editButton = event.target.closest('[data-edit-weekly]');
        const deleteButton = event.target.closest('[data-delete-weekly]');
        if (editButton) {
            const row = weeklyRecords.find(item => item.id === editButton.dataset.editWeekly);
            if (!row) return;
            weeklyForm.elements.namedItem('id').value = row.id;
            weeklyForm.elements.namedItem('room').value = row.room;
            weeklyForm.elements.namedItem('week_start').value = row.week_start;
            weeklyForm.elements.namedItem('clan_name').value = row.clan_name;
            weeklyForm.elements.namedItem('points').value = row.points;
            weeklyForm.elements.namedItem('kills').value = row.kills == null ? '' : row.kills;
            setMessage('Editando resultado semanal.', false);
        } else if (deleteButton) {
            deleteRecord('weekly_rankings', deleteButton.dataset.deleteWeekly, loadWeeklyRecords);
        }
    });

    dailyRows.addEventListener('click', event => {
        const editButton = event.target.closest('[data-edit-daily]');
        const deleteButton = event.target.closest('[data-delete-daily]');
        if (editButton) {
            const row = dailyRecords.find(item => item.id === editButton.dataset.editDaily);
            if (!row) return;
            dailyForm.elements.namedItem('id').value = row.id;
            dailyForm.elements.namedItem('room').value = row.room;
            dailyForm.elements.namedItem('week_start').value = row.week_start;
            dailyForm.elements.namedItem('weekday').value = String(row.weekday);
            dailyForm.elements.namedItem('clan_name').value = row.clan_name;
            dailyForm.elements.namedItem('room_1_points').value = row.room_1_points;
            dailyForm.elements.namedItem('room_1_kills').value = row.room_1_kills;
            dailyForm.elements.namedItem('room_2_points').value = row.room_2_points;
            dailyForm.elements.namedItem('room_2_kills').value = row.room_2_kills;
            setMessage('Editando resultado diario.', false);
        } else if (deleteButton) {
            deleteRecord('daily_rankings', deleteButton.dataset.deleteDaily, loadDailyRecords);
        }
    });

    document.getElementById('rankingAdminModes').addEventListener('click', event => {
        const button = event.target.closest('[data-mode]');
        if (!button) return;
        document.querySelectorAll('#rankingAdminModes .filtro-btn').forEach(item => {
            item.classList.toggle('active', item === button);
        });
        const isWeekly = button.dataset.mode === 'weekly';
        weeklyPanel.hidden = !isWeekly;
        dailyPanel.hidden = isWeekly;
    });

    checkAdminAccess().then(isAdmin => {
        if (!isAdmin) return;
        adminPanel.hidden = false;
        return Promise.all([loadWeeklyRecords(), loadDailyRecords()]);
    }).catch(error => {
        console.error('Error al comprobar permisos del panel de ranking:', error);
        setMessage('No se pudo verificar el acceso administrativo.', true);
    });
}
