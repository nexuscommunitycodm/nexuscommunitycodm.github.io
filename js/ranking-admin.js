document.addEventListener('DOMContentLoaded', initRankingAdmin);

function initRankingAdmin() {
    const supabase = window.nexusSupabase;
    const form = document.getElementById('rankingBulkForm');
    const message = document.getElementById('rankingAdminMessage');
    if (!form || !message) return;
    if (!supabase) {
        message.textContent = 'No se pudo conectar con Supabase.';
        message.dataset.error = 'true';
        return;
    }

    const rosterInput = document.getElementById('rankingRosterInput');
    const rosterTable = document.getElementById('rankingRosterTable');
    const weeklyRows = document.getElementById('weeklyAdminRows');
    const saveButton = document.getElementById('saveRankingRoster');
    const scoringNote = document.getElementById('rankingScoringNote');
    let roster = [];
    let existingRows = [];
    let defaultWeek = currentMonday();

    function currentMonday() {
        const today = new Date();
        const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
        return [
            monday.getFullYear(),
            String(monday.getMonth() + 1).padStart(2, '0'),
            String(monday.getDate()).padStart(2, '0'),
        ].join('-');
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        })[character]);
    }

    function setMessage(text, isError) {
        message.textContent = text;
        if (isError === undefined) delete message.dataset.error;
        else message.dataset.error = String(isError);
    }

    function values() {
        return {
            room: form.elements.namedItem('room').value,
            weekStart: form.elements.namedItem('week_start').value,
            weekday: Number(form.elements.namedItem('weekday').value),
        };
    }

    function placementPoints(room, position) {
        if (!position) return 0;
        if (room === 'dynasty') {
            if (position === 1) return 20;
            if (position === 2) return 15;
            if (position === 3) return 10;
            if (position <= 5) return 6;
            if (position <= 10) return 3;
            return 0;
        }
        if (position === 1) return 25;
        if (position === 2) return 20;
        if (position === 3) return 18;
        if (position === 4) return 16;
        if (position === 5) return 14;
        if (position <= 10) return 10;
        if (position <= 15) return 8;
        if (position <= 20) return 6;
        if (position <= 23) return 2;
        return 0;
    }

    function rowTotal(row, room) {
        return placementPoints(room, Number(row.p1)) + Number(row.k1 || 0)
            + placementPoints(room, Number(row.p2)) + Number(row.k2 || 0);
    }

    function updateScoringNote() {
        if (!scoringNote) return;
        const room = values().room;
        scoringNote.textContent = room === 'dynasty'
            ? 'Dynasty: puestos 1–3 = 20/15/10; 4–5 = 6; 6–10 = 3. Cada kill suma 1 punto.'
            : 'Limited, Vixen y Empire: puestos 1–5 = 25/20/18/16/14; 6–10 = 10; 11–15 = 8; 16–20 = 6; 21–23 = 2. Cada kill suma 1 punto.';
    }

    function parseClanNames(text) {
        const names = text.split(/\r?\n/)
            .map(line => line
                .replace(/^\s*(?:(?:[>▶▷►•▪*-]\s*)|(?:\d{1,3}(?:[.)\-:]\s*|\s+)))+/, '')
                .replace(/[🔒🔐🔓]/g, '')
                .trim())
            .filter(Boolean);
        const seen = new Set();
        const duplicates = [];
        for (const name of names) {
            const key = name.toLocaleLowerCase('es');
            if (seen.has(key)) duplicates.push(name);
            seen.add(key);
        }
        if (duplicates.length) {
            throw new Error(`Hay nombres repetidos en la lista: ${duplicates.join(', ')}.`);
        }
        return names;
    }

    function renderRoster() {
        const room = values().room;
        if (!roster.length) {
            rosterTable.innerHTML = '';
            saveButton.disabled = true;
            return;
        }
        rosterTable.innerHTML = `
            <table class="admin-table">
                <thead><tr>
                    <th>Clan</th><th>P1 posición</th><th>K1</th><th>Puntos P1</th>
                    <th>P2 posición</th><th>K2</th><th>Puntos P2</th><th>Total</th>
                </tr></thead>
                <tbody>${roster.map((row, index) => `
                    <tr data-roster-row="${index}">
                        <td>${escapeHtml(row.name)}</td>
                        <td><input aria-label="Posición P1 de ${escapeHtml(row.name)}" type="number" min="1" max="24" step="1" data-index="${index}" data-field="p1" value="${escapeHtml(row.p1)}"></td>
                        <td><input aria-label="Kills K1 de ${escapeHtml(row.name)}" type="number" min="0" max="999" step="1" data-index="${index}" data-field="k1" value="${escapeHtml(row.k1)}"></td>
                        <td data-score="p1">${placementPoints(room, Number(row.p1)) + Number(row.k1 || 0)}</td>
                        <td><input aria-label="Posición P2 de ${escapeHtml(row.name)}" type="number" min="1" max="24" step="1" data-index="${index}" data-field="p2" value="${escapeHtml(row.p2)}"></td>
                        <td><input aria-label="Kills K2 de ${escapeHtml(row.name)}" type="number" min="0" max="999" step="1" data-index="${index}" data-field="k2" value="${escapeHtml(row.k2)}"></td>
                        <td data-score="p2">${placementPoints(room, Number(row.p2)) + Number(row.k2 || 0)}</td>
                        <td data-score="total">${rowTotal(row, room)}</td>
                    </tr>`).join('')}</tbody>
            </table>`;
        saveButton.disabled = false;
    }

    function updateRowScore(index) {
        const row = roster[index];
        const element = rosterTable.querySelector(`[data-roster-row="${index}"]`);
        if (!row || !element) return;
        const room = values().room;
        element.querySelector('[data-score="p1"]').textContent =
            String(placementPoints(room, Number(row.p1)) + Number(row.k1 || 0));
        element.querySelector('[data-score="p2"]').textContent =
            String(placementPoints(room, Number(row.p2)) + Number(row.k2 || 0));
        element.querySelector('[data-score="total"]').textContent = String(rowTotal(row, room));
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

    async function loadWeeklyRecords() {
        const filter = values();
        if (!filter.weekStart) return;
        weeklyRows.innerHTML = '<p class="mensaje-cargando">Cargando ranking semanal…</p>';
        const { data, error } = await supabase
            .from('weekly_rankings')
            .select('clan_name,points,kills')
            .eq('room', filter.room)
            .eq('week_start', filter.weekStart)
            .order('points', { ascending: false })
            .order('clan_name', { ascending: true });
        if (error) throw error;
        const records = data || [];
        if (!records.length) {
            weeklyRows.innerHTML = '<p class="mensaje-cargando">Todavía no hay resultados para esta sala y semana.</p>';
            return;
        }
        weeklyRows.innerHTML = `
            <table class="admin-table">
                <thead><tr><th>#</th><th>Clan</th><th>Puntos</th><th>Kills</th></tr></thead>
                <tbody>${records.map((record, index) => `
                    <tr><td>${index + 1}</td><td>${escapeHtml(record.clan_name)}</td>
                    <td>${escapeHtml(record.points)}</td><td>${escapeHtml(record.kills)}</td></tr>
                `).join('')}</tbody>
            </table>`;
    }

    async function prepareRoster() {
        const filter = values();
        let names;
        try {
            names = parseClanNames(rosterInput.value);
        } catch (error) {
            setMessage(error.message, true);
            return;
        }
        if (!names.length) {
            setMessage('Pega primero la lista de clanes, con un clan por línea.', true);
            return;
        }
        if (!filter.weekStart) {
            setMessage('Selecciona el lunes de inicio de semana.', true);
            return;
        }
        setMessage('Buscando resultados guardados para ese día…');
        const { data, error } = await supabase
            .from('daily_rankings')
            .select('id,clan_name,room_1_position,room_1_points,room_1_kills,room_2_position,room_2_points,room_2_kills')
            .eq('room', filter.room)
            .eq('week_start', filter.weekStart)
            .eq('weekday', filter.weekday);
        if (error) throw error;
        existingRows = data || [];
        const existingByName = new Map(existingRows.map(row => [row.clan_name.toLocaleLowerCase('es'), row]));
        roster = names.map(name => {
            const existing = existingByName.get(name.toLocaleLowerCase('es'));
            return {
                name: existing ? existing.clan_name : name,
                p1: existing && existing.room_1_position != null ? String(existing.room_1_position) : '',
                k1: existing ? String(existing.room_1_kills || 0) : '0',
                p2: existing && existing.room_2_position != null ? String(existing.room_2_position) : '',
                k2: existing ? String(existing.room_2_kills || 0) : '0',
            };
        });
        renderRoster();
        const matched = roster.filter(row => existingByName.has(row.name.toLocaleLowerCase('es'))).length;
        setMessage(`${roster.length} clanes listos; ${matched} ya tenían resultados guardados.`, false);
    }

    function validateRoster() {
        const usedPositions = { p1: new Map(), p2: new Map() };
        for (const [index, row] of roster.entries()) {
            for (const field of ['p1', 'p2']) {
                if (row[field] === '') continue;
                const position = Number(row[field]);
                if (!Number.isInteger(position) || position < 1 || position > 24) {
                    throw new Error(`La posición ${field.toUpperCase()} del clan "${row.name}" debe ser un número entero entre 1 y 24.`);
                }
                if (usedPositions[field].has(position)) {
                    throw new Error(`La posición ${position} de ${field.toUpperCase()} está repetida entre "${usedPositions[field].get(position)}" y "${row.name}".`);
                }
                usedPositions[field].set(position, row.name);
            }
            for (const field of ['k1', 'k2']) {
                const kills = Number(row[field]);
                if (!Number.isInteger(kills) || kills < 0 || kills > 999) {
                    throw new Error(`Las kills ${field.toUpperCase()} del clan "${row.name}" deben ser un entero entre 0 y 999.`);
                }
            }
        }
    }

    async function saveRoster() {
        const saveButton = document.getElementById('saveRankingRoster');
        if (!roster.length) {
            setMessage('Prepara una lista antes de guardar.', true);
            return;
        }
        saveButton.disabled = true;
        setMessage('Validando resultados…');
        let mutationStarted = false;
        let weeklyUpdated = false;
        const filter = values();
        try {
            const monday = new Date(`${filter.weekStart}T00:00:00`);
            if (Number.isNaN(monday.getTime()) || monday.getDay() !== 1) {
                throw new Error('La fecha de inicio de semana debe ser un lunes.');
            }
            if (filter.weekday < 1 || filter.weekday > 5) {
                throw new Error('Selecciona un día válido entre lunes y viernes.');
            }
            validateRoster();
            const names = new Set(roster.map(row => row.name.toLocaleLowerCase('es')));
            const removedRows = existingRows.filter(row => !names.has(row.clan_name.toLocaleLowerCase('es')));
            if (removedRows.length && !window.confirm(
                `La lista pegada no incluye ${removedRows.length} clan(es) que ya tenían resultados ese día. ¿Quieres reemplazar la lista y eliminarlos?`
            )) {
                setMessage('Guardado cancelado; no se modificaron resultados.', false);
                return;
            }

            const records = roster.map(row => {
                const position1 = row.p1 === '' ? null : Number(row.p1);
                const position2 = row.p2 === '' ? null : Number(row.p2);
                const kills1 = Number(row.k1);
                const kills2 = Number(row.k2);
                const room1Points = placementPoints(filter.room, position1);
                const room2Points = placementPoints(filter.room, position2);
                return {
                    room: filter.room,
                    week_start: filter.weekStart,
                    weekday: filter.weekday,
                    clan_name: row.name,
                    room_1_position: position1,
                    room_1_points: room1Points,
                    room_1_kills: kills1,
                    room_2_position: position2,
                    room_2_points: room2Points,
                    room_2_kills: kills2,
                    total_points: room1Points + kills1 + room2Points + kills2,
                    total_kills: kills1 + kills2,
                };
            });
            setMessage('Guardando resultados diarios…');
            const { error: saveError } = await supabase
                .from('daily_rankings')
                .upsert(records, { onConflict: 'room,week_start,weekday,clan_name' });
            if (saveError) throw saveError;
            mutationStarted = true;

            if (removedRows.length) {
                const { error: deleteError } = await supabase
                    .from('daily_rankings')
                    .delete()
                    .in('id', removedRows.map(row => row.id));
                if (deleteError) throw deleteError;
            }
            setMessage('Actualizando ranking semanal…');
            const { error: weeklyError } = await supabase.rpc('refresh_weekly_rankings', {
                p_room: filter.room,
                p_week_start: filter.weekStart,
            });
            if (weeklyError) throw weeklyError;
            weeklyUpdated = true;
            await Promise.all([loadWeeklyRecords(), prepareRoster()]);
            setMessage('Resultados guardados y ranking semanal actualizado.', false);
        } catch (error) {
            console.error('Error al guardar el ranking diario:', error);
            if (mutationStarted && !weeklyUpdated) {
                const { error: refreshError } = await supabase.rpc('refresh_weekly_rankings', {
                    p_room: filter.room,
                    p_week_start: filter.weekStart,
                });
                if (refreshError) console.error('No se pudo sincronizar el ranking semanal después de un error:', refreshError);
            }
            setMessage(error && error.message
                ? `No se pudo guardar: ${error.message}`
                : 'No se pudo guardar el ranking diario.', true);
        } finally {
            saveButton.disabled = roster.length === 0;
        }
    }

    form.elements.namedItem('week_start').value = defaultWeek;
    updateScoringNote();

    document.getElementById('parseRankingRoster').addEventListener('click', () => {
        prepareRoster().catch(error => {
            console.error('Error al preparar la lista de clanes:', error);
            setMessage(`No se pudo preparar la lista: ${error.message || 'error de base de datos'}`, true);
        });
    });
    document.getElementById('clearRankingRoster').addEventListener('click', () => {
        rosterInput.value = '';
        roster = [];
        existingRows = [];
        renderRoster();
        setMessage('Lista limpiada.', false);
    });
    rosterInput.addEventListener('input', () => {
        if (!roster.length) return;
        roster = [];
        existingRows = [];
        renderRoster();
        setMessage('La lista cambió. Pulsa «Preparar lista» antes de guardar.', false);
    });
    rosterTable.addEventListener('input', event => {
        const input = event.target.closest('[data-index][data-field]');
        if (!input) return;
        const row = roster[Number(input.dataset.index)];
        if (!row) return;
        row[input.dataset.field] = input.value;
        updateRowScore(Number(input.dataset.index));
    });
    form.elements.namedItem('room').addEventListener('change', () => {
        roster = [];
        existingRows = [];
        updateScoringNote();
        renderRoster();
        loadWeeklyRecords().catch(error => {
            console.error('Error al cargar el ranking semanal:', error);
            setMessage(`No se pudo cargar el semanal: ${error.message || 'error de base de datos'}`, true);
        });
    });
    form.elements.namedItem('week_start').addEventListener('change', () => {
        roster = [];
        existingRows = [];
        renderRoster();
        loadWeeklyRecords().catch(error => {
            console.error('Error al cargar el ranking semanal:', error);
            setMessage(`No se pudo cargar el semanal: ${error.message || 'error de base de datos'}`, true);
        });
    });
    form.elements.namedItem('weekday').addEventListener('change', () => {
        roster = [];
        existingRows = [];
        renderRoster();
        setMessage('Cambió el día. Pulsa «Preparar lista» para cargar los resultados de esa fecha.', false);
    });
    saveButton.addEventListener('click', saveRoster);

    checkAdminAccess().then(isAdmin => {
        if (!isAdmin) {
            setMessage('Inicia sesión con una cuenta autorizada para guardar rankings.', true);
            saveButton.disabled = true;
            document.getElementById('parseRankingRoster').disabled = true;
            return;
        }
        return loadWeeklyRecords();
    }).catch(error => {
        console.error('Error al comprobar permisos del ranking:', error);
        setMessage(`No se pudo verificar el acceso: ${error.message || 'error de sesión'}`, true);
        saveButton.disabled = true;
    });
}
