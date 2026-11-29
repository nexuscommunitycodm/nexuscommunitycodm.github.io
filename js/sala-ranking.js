/**
 * Ranking en página de cada sala
 * 1) Ranking de PUNTOS (semanal / TOTAL) — tabla completa
 * 2) Diario: día + Posición (top 3) / Kills (todos)
 */
(function () {
    const SALAS = {
        dynasty: {
            label: 'Dynasty Room',
            color: '#E61C8A',
        },
        limited: {
            label: 'Limited Room',
            color: '#3DDB6A',
        },
        vixen: {
            label: 'Vixen Room',
            color: '#A60201',
        },
        empire: {
            label: 'Empire Room',
            color: '#6A20A6',
        },
    };

    let _cfg = null;
    let _byDay = {};
    let _puntos = [];
    let _dia = 'LUNES';
    let _modo = 'posicion';

    function escapeHtml(text) {
        const d = document.createElement('div');
        d.textContent = text == null ? '' : String(text);
        return d.innerHTML;
    }

    function formatNumber(n) {
        n = Number(n) || 0;
        if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
        return Math.round(n).toString();
    }

    function topP(items, keyP, keyK, limit) {
        return [...items]
            .filter(x => x[keyP] > 0)
            .sort((a, b) => a[keyP] - b[keyP] || b[keyK] - a[keyK])
            .slice(0, limit);
    }

    function allK(items) {
        return [...items]
            .filter(x => x.k > 0 || x.k1 > 0 || x.k2 > 0)
            .sort((a, b) => b.k - a.k || b.total - a.total);
    }

    function rowPuntos(clan, i) {
        const medals = ['🥇', '🥈', '🥉'];
        return `
        <article class="rank-row${i < 3 ? ' top-' + (i + 1) : ''}">
            <div class="rank-pos">${i < 3 ? medals[i] : i + 1}</div>
            <div class="rank-info">
                <div class="rank-name">${escapeHtml(clan.nombre)}</div>
                <div class="rank-meta">${escapeHtml(_cfg.label)} · Semana</div>
            </div>
            <div class="rank-score">
                <div class="rank-score-num">${formatNumber(clan.puntos)}</div>
                <div class="rank-score-label">puntos</div>
            </div>
        </article>`;
    }

    function rowP(clan, i, keyP, keyK) {
        const medals = ['🥇', '🥈', '🥉'];
        return `
        <article class="rank-row top-${i + 1}">
            <div class="rank-pos">${medals[i] || i + 1}</div>
            <div class="rank-info">
                <div class="rank-name">${escapeHtml(clan.nombre)}</div>
                <div class="rank-meta">${clan[keyK]} kills</div>
            </div>
            <div class="rank-score">
                <div class="rank-score-num">#${clan[keyP]}</div>
                <div class="rank-score-label">puesto</div>
            </div>
        </article>`;
    }

    function rowK(clan, i) {
        const medals = ['🥇', '🥈', '🥉'];
        return `
        <article class="rank-row${i < 3 ? ' top-' + (i + 1) : ''}">
            <div class="rank-pos">${i < 3 ? medals[i] : i + 1}</div>
            <div class="rank-info">
                <div class="rank-name">${escapeHtml(clan.nombre)}</div>
                <div class="rank-meta">K1 ${clan.k1} · K2 ${clan.k2}</div>
            </div>
            <div class="rank-score">
                <div class="rank-score-num">${clan.k}</div>
                <div class="rank-score-label">kills</div>
            </div>
        </article>`;
    }

    function renderDiarioBody() {
        const items = _byDay[_dia] || [];
        if (!items.length) return '<div class="mensaje-cargando">Sin datos para este día</div>';

        if (_modo === 'posicion') {
            const s1 = topP(items, 'p1', 'k1', 3);
            const s2 = topP(items, 'p2', 'k2', 3);
            return `
            <div class="sala-rank-block">
                <h3 class="sala-rank-heading">Sala 1 — Top 3</h3>
                <div class="ranking-list">${s1.length ? s1.map((c, i) => rowP(c, i, 'p1', 'k1')).join('') : '<div class="mensaje-cargando">Sin datos</div>'}</div>
            </div>
            <div class="sala-rank-block">
                <h3 class="sala-rank-heading">Sala 2 — Top 3</h3>
                <div class="ranking-list">${s2.length ? s2.map((c, i) => rowP(c, i, 'p2', 'k2')).join('') : '<div class="mensaje-cargando">Sin datos</div>'}</div>
            </div>`;
        }

        const kills = allK(items);
        return `
        <div class="sala-rank-block">
            <h3 class="sala-rank-heading">Kills — todos</h3>
            <div class="ranking-list">${kills.length ? kills.map((c, i) => rowK(c, i)).join('') : '<div class="mensaje-cargando">Sin kills</div>'}</div>
        </div>`;
    }

    function render() {
        const el = document.getElementById('salaRanking');
        if (!el || !_cfg) return;

        const labels = { LUNES: 'Lun', MARTES: 'Mar', MIERCOLES: 'Mié', JUEVES: 'Jue' };
        const diasUI = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'];

        const puntosHtml = _puntos.length
            ? _puntos.map((c, i) => rowPuntos(c, i)).join('')
            : '<div class="mensaje-cargando">Sin puntos esta semana</div>';

        el.innerHTML = `
            <div class="sala-rank-block">
                <h3 class="sala-rank-heading">Ranking de puntos (semana)</h3>
                <div class="ranking-list">${puntosHtml}</div>
            </div>

            <div class="sala-rank-block">
                <h3 class="sala-rank-heading">Resultados del día</h3>
                <div class="sala-rank-controls">
                    <div class="filtros" id="diaFiltros">
                        ${diasUI.map(d => `
                            <button type="button" class="filtro-btn${_dia === d ? ' active' : ''}" data-dia="${d}">${labels[d]}</button>
                        `).join('')}
                    </div>
                    <div class="filtros" id="modoFiltros" style="margin-top:0.65rem">
                        <button type="button" class="filtro-btn${_modo === 'posicion' ? ' active' : ''}" data-modo="posicion">Posición</button>
                        <button type="button" class="filtro-btn${_modo === 'kills' ? ' active' : ''}" data-modo="kills">Kills</button>
                    </div>
                </div>
                <div class="sala-rank-content">${renderDiarioBody()}</div>
            </div>
        `;

        el.querySelectorAll('#diaFiltros .filtro-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                _dia = btn.getAttribute('data-dia');
                render();
            });
        });
        el.querySelectorAll('#modoFiltros .filtro-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                _modo = btn.getAttribute('data-modo');
                render();
            });
        });
    }

    async function load() {
        const el = document.getElementById('salaRanking');
        if (!el) return;
        const salaId = (el.getAttribute('data-sala') || '').toLowerCase();
        _cfg = SALAS[salaId];
        if (!_cfg) {
            el.innerHTML = '<div class="error-message">Sala no configurada</div>';
            return;
        }
        el.style.setProperty('--sala-accent', _cfg.color);
        el.innerHTML = `<div class="mensaje-cargando">Cargando ranking...</div>`;

        try {
            const { data: latestWeekly, error: weeklyDateError } = await window.nexusSupabase
                .from('weekly_rankings')
                .select('week_start')
                .eq('room', salaId)
                .order('week_start', { ascending: false })
                .limit(1);
            if (weeklyDateError) throw weeklyDateError;

            _puntos = [];
            if (latestWeekly && latestWeekly.length) {
                const { data, error } = await window.nexusSupabase
                    .from('weekly_rankings')
                    .select('clan_name,points')
                    .eq('room', salaId)
                    .eq('week_start', latestWeekly[0].week_start)
                    .order('points', { ascending: false })
                    .order('clan_name', { ascending: true });
                if (error) throw error;
                _puntos = (data || []).map(row => ({
                    nombre: row.clan_name,
                    puntos: Number(row.points) || 0,
                }));
            }

            const { data: latestDaily, error: dailyDateError } = await window.nexusSupabase
                .from('daily_rankings')
                .select('week_start')
                .eq('room', salaId)
                .order('week_start', { ascending: false })
                .limit(1);
            if (dailyDateError) throw dailyDateError;

            _byDay = {};
            if (latestDaily && latestDaily.length) {
                const { data, error } = await window.nexusSupabase
                    .from('daily_rankings')
                    .select('weekday,clan_name,room_1_position,room_1_points,room_1_kills,room_2_position,room_2_points,room_2_kills,total_points,total_kills')
                    .eq('room', salaId)
                    .eq('week_start', latestDaily[0].week_start)
                    .order('weekday', { ascending: true })
                    .order('clan_name', { ascending: true });
                if (error) throw error;

                const days = ['', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'];
                (data || []).forEach(row => {
                    const day = days[row.weekday];
                    if (!day) return;
                    if (!_byDay[day]) _byDay[day] = [];
                    _byDay[day].push({
                        nombre: row.clan_name,
                        p1: Number(row.room_1_position) || 0,
                        k1: Number(row.room_1_kills) || 0,
                        p2: Number(row.room_2_position) || 0,
                        k2: Number(row.room_2_kills) || 0,
                        total: Number(row.total_points) || 0,
                        k: Number(row.total_kills) || 0,
                    });
                });

                const order = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'];
                const withData = order.find(d => (_byDay[d] || []).some(x => x.p1 || x.p2 || x.k));
                if (withData) _dia = withData;
            }

            render();
        } catch (e) {
            console.error(e);
            el.innerHTML = '<div class="error-message">Error al cargar ranking</div>';
        }
    }

    document.addEventListener('DOMContentLoaded', load);
})();
