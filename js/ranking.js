/**
 * RANKING.JS — Nexus Community
 * Formato hoja:
 * S | NOMBRE EQUIPO / CLAN | L | M | X | J | TOTAL | K.S
 * Se muestra: nombre + TOTAL
 */

document.addEventListener('DOMContentLoaded', () => {
    initRanking();
});

const SALAS = {
    dynasty: {
        label: 'Dynasty Room',
        color: '#E61C8A',
    },
    limited: {
        label: 'Limited Room',
        color: '#183A15',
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

function escapeHtml(text) {
    const d = document.createElement('div');
    d.textContent = text == null ? '' : String(text);
    return d.innerHTML;
}

function formatNumber(num) {
    const n = Number(num) || 0;
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return Math.round(n).toString();
}

async function initRanking() {
    const container = document.getElementById('rankingContainer');
    const filterBtns = document.querySelectorAll('#rankingFiltros .filtro-btn');
    if (!container) return;

    const first = filterBtns[0];
    const firstSala = first ? first.getAttribute('data-sala') : 'dynasty';
    await loadSalaRanking(firstSala, container);

    filterBtns.forEach(btn => {
        btn.addEventListener('click', async () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            await loadSalaRanking(btn.getAttribute('data-sala'), container);
        });
    });
}

async function loadSalaRanking(salaId, container) {
    const cfg = SALAS[salaId];
    if (!cfg) {
        container.innerHTML = '<div class="error-message">Sala no encontrada</div>';
        return;
    }

    container.style.setProperty('--sala-accent', cfg.color);
    container.innerHTML = `<div class="mensaje-cargando">Cargando ${escapeHtml(cfg.label)}...</div>`;

    try {
        const { data: latestWeeks, error: weekError } = await window.nexusSupabase
            .from('weekly_rankings')
            .select('week_start')
            .eq('room', salaId)
            .order('week_start', { ascending: false })
            .limit(1);
        if (weekError) throw weekError;
        if (!latestWeeks || !latestWeeks.length) {
            displaySala([], cfg, container, null);
            return;
        }

        const { data, error } = await window.nexusSupabase
            .from('weekly_rankings')
            .select('clan_name,points')
            .eq('room', salaId)
            .eq('week_start', latestWeeks[0].week_start)
            .order('points', { ascending: false })
            .order('clan_name', { ascending: true });
        if (error) throw error;
        const items = (data || []).map(row => ({
            nombre: row.clan_name,
            puntos: Number(row.points) || 0,
        }));
        displaySala(items, cfg, container, latestWeeks[0].week_start);
    } catch (e) {
        console.error(e);
        container.innerHTML = `<div class="error-message">Error al cargar ${escapeHtml(cfg.label)}</div>`;
    }
}

function displaySala(items, cfg, container, weekStart) {
    if (!items.length) {
        container.innerHTML = `<div class="mensaje-cargando">Sin datos para ${escapeHtml(cfg.label)} esta semana</div>`;
        return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    let html = '';

    items.forEach((clan, i) => {
        const pos = i + 1;
        const posLabel = medals[i] || String(pos);
        const topClass = pos <= 3 ? ` top-${pos}` : '';

        html += `
        <article class="rank-row${topClass}" style="--sala-accent:${cfg.color}">
            <div class="rank-pos">${posLabel}</div>
            <div class="rank-info">
                <div class="rank-name">${escapeHtml(clan.nombre)}</div>
                <div class="rank-meta">${escapeHtml(cfg.label)} · Semana del ${escapeHtml(weekStart)}</div>
            </div>
            <div class="rank-score">
                <div class="rank-score-num">${formatNumber(clan.puntos)}</div>
                <div class="rank-score-label">total</div>
            </div>
        </article>`;
    });

    container.innerHTML = html;
}
