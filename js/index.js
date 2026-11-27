/**
 * INDEX.JS — Página principal Nexus Community
 */

document.addEventListener('DOMContentLoaded', () => {
    initIndex();
});

async function initIndex() {
    loadTorneosHome();
    loadStreamersHome();

    const container = document.getElementById('clanesDestacados');
    const statClanes = document.getElementById('statClanes');
    const statJugadores = document.getElementById('statJugadores');
    const statSalas = document.getElementById('statSalas');
    const contador = document.getElementById('contadorClanes');

    try {
        const { data: allClans, error } = await window.nexusSupabase
            .from('clans')
            .select('source_id,name,tag,logo_url,gold_medals,silver_medals,bronze_medals');
        if (error) throw error;

        if (!allClans || !allClans.length) {
            if (container) {
                container.innerHTML = '<p class="mensaje-cargando">Aún no hay clanes activos registrados.</p>';
            }
            return;
        }

        const processed = processAndSort(allClans);
        const byMedallero = [...processed].sort((a, b) =>
            b.medallas - a.medallas || a.nombre.localeCompare(b.nombre)
        );

        if (statClanes) statClanes.textContent = processed.length + '+';
        if (statJugadores) statJugadores.textContent = (processed.length * 4) + '+';
        if (statSalas) statSalas.textContent = '4';
        if (contador) {
            contador.textContent = `${processed.length} clanes compitiendo — estos lideran en el medallero`;
        }

        renderDestacados(byMedallero.slice(0, 6));
    } catch (err) {
        console.error('Error en index:', err);
        if (container) {
            container.innerHTML = '<p class="error-message">No se pudieron cargar los datos.</p>';
        }
    }
}

function processAndSort(clans) {
    return clans.map(row => {
        const oro    = Number(row.gold_medals) || 0;
        const plata  = Number(row.silver_medals) || 0;
        const bronce = Number(row.bronze_medals) || 0;
        return {
            nombre: row.name || 'Sin nombre',
            tag:    row.tag || '',
            logo:   getLogoUrl(row.source_id || '', row.logo_url),
            id:     row.source_id,
            oro, plata, bronce,
            medallas: oro + plata + bronce,
        };
    }).sort((a, b) => b.medallas - a.medallas);
}

function renderDestacados(clans) {
    const container = document.getElementById('clanesDestacados');
    if (!container) return;

    if (!clans.length) {
        container.innerHTML = '<p class="mensaje-cargando">Sin clanes para mostrar.</p>';
        return;
    }

    let html = '';
    clans.forEach((clan, i) => {
        const rank = i + 1;
        const rankClass = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : '';
        const isLeader = rank === 1;

        html += `
        <div class="clan-card${isLeader ? ' leader' : ''}">
            <div class="clan-rank ${rankClass}">#${rank}</div>
            <img src="${escapeHome(clan.logo)}" alt="${escapeHome(clan.nombre)}" class="clan-logo"
                 onerror="this.src='${escapeHome(CONFIG.LOGO_DEFAULT)}'">
            <div class="clan-name">${escapeHome(clan.nombre)}</div>
            <div class="clan-tag">${escapeHome(clan.tag)}</div>
            <div class="clan-stats">
                <div>
                    <div class="clan-stat-value">🏅 ${clan.medallas}</div>
                    <div class="clan-stat-label">Medallas</div>
                </div>
                <div>
                    <div class="clan-stat-value">🥇${clan.oro} 🥈${clan.plata} 🥉${clan.bronce}</div>
                    <div class="clan-stat-label">Desglose</div>
                </div>
            </div>
        </div>`;
    });

    container.innerHTML = html;
}


async function loadTorneosHome() {
    const el = document.getElementById('torneosHome');
    if (!el) return;
    try {
        if (typeof obtenerTorneosRecientes !== 'function') {
            el.innerHTML = '<div class="mensaje-cargando">Torneos no disponibles</div>';
            return;
        }
        const data = await obtenerTorneosRecientes(4);
        if (!data.length) {
            el.innerHTML = '<div class="mensaje-cargando">Aún no hay torneos publicados</div>';
            return;
        }
        // reutilizar renderer si existe tbrGrid pattern
        el.innerHTML = '';
        const hoy = new Date();
        data.forEach((t, i) => {
            let fechaFormato = 'Sin fecha';
            let pasado = false;
            if (t.fecha) {
                const ft = new Date(t.fecha + 'T23:59:59');
                if (!isNaN(ft.getTime())) {
                    fechaFormato = ft.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
                    pasado = ft < hoy;
                }
            }
            const tags = [t.tag1, t.tag2, t.tag3, t.tag4, t.tag5].filter(Boolean)
                .map(tag => `<span class="torneo-tag">${escapeHome(tag)}</span>`).join('');
            const card = document.createElement('article');
            card.className = `tbr-card${pasado ? '' : ' es-proximo'}`;
            card.innerHTML = `
                <img class="tbr-img" src="${escapeHome(t.imagen)}" alt="Torneo"
                     onerror="this.style.display='none'">
                <div class="tbr-body">
                    <div class="tbr-num">TORNEO BR</div>
                    <div class="tbr-fecha"><span>📅</span><span>${escapeHome(fechaFormato)}${t.hora ? ' · 🕗 ' + escapeHome(t.hora) : ''}</span></div>
                    ${tags ? `<div class="tbr-tags">${tags}</div>` : ''}
                    <div class="tbr-badge ${pasado ? 'finalizado' : 'proximo'}">
                        <span class="tbr-dot"></span>
                        <span>${pasado ? 'FINALIZADO' : 'PRÓXIMO'}</span>
                    </div>
                </div>`;
            el.appendChild(card);
        });
    } catch (e) {
        console.error(e);
        el.innerHTML = '<div class="error-message">No se pudieron cargar los torneos</div>';
    }
}

function escapeHome(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    })[character]);
}

function loadStreamersHome() {
    const el = document.getElementById('streamersHome');
    if (!el || !CONFIG.STREAMERS) return;
    if (!CONFIG.STREAMERS.length) {
        el.innerHTML = '';
        return;
    }
    el.innerHTML = CONFIG.STREAMERS.map(s => `
        <a class="streamer-card" href="${s.url}" target="_blank" rel="noopener" style="--room-color:${s.color || '#fff'}">
            ${s.img ? `<img src="${s.img}" alt="${s.nombre}" style="width:72px;height:72px;object-fit:cover;border-radius:12px;margin:0 auto 0.5rem;display:block" onerror="this.style.display='none'">` : ''}
            <div class="streamer-sala">${s.sala || s.nombre}</div>
            <div class="streamer-name">${s.nombre}</div>
            <div class="streamer-handle">${s.handle}</div>
            <span class="streamer-cta">Ver en TikTok →</span>
        </a>
    `).join('');
}
