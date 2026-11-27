/**
 * TORNEOS BR — Nexus Community
 * La información pública se lee de Supabase.
 */

async function initTorneosBR() {
    const grid = document.getElementById('tbrGrid');
    if (!grid) return;
    try {
        const data = await fetchTorneoData();
        if (!data.length) {
            grid.innerHTML = '<div class="mensaje-cargando">No hay torneos disponibles</div>';
            return;
        }
        renderTorneosFromData(data, grid);
    } catch (err) {
        console.error(err);
        grid.innerHTML = '<div class="error-message">Error al cargar los torneos</div>';
    }
}

async function fetchTorneoData() {
    const { data, error } = await window.nexusSupabase
        .from('tournaments')
        .select('image_url,tags,event_date,event_time')
        .order('event_date', { ascending: false });
    if (error) throw error;

    return (data || []).map(row => {
        const tags = Array.isArray(row.tags) ? row.tags : [];
        return {
            imagen: limpiarYConvertirURL(row.image_url),
            tag1: tags[0] || '',
            tag2: tags[1] || '',
            tag3: tags[2] || '',
            tag4: tags[3] || '',
            tag5: tags[4] || '',
            fecha: row.event_date,
            hora: row.event_time || '',
        };
    });
}

function limpiarYConvertirURL(url) {
    if (!url) return '';
    url = url.replace(/^"|"$/g, '').trim();
    if (!url) return '';
    if (url.includes('drive.google.com')) {
        let match = url.match(/\/file\/d\/([a-zA-Z0-9_\-]+)/);
        if (match && match[1]) return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w600`;
        match = url.match(/[?&]id=([a-zA-Z0-9_\-]+)/);
        if (match && match[1]) return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w600`;
    }
    return url;
}

function renderTorneosFromData(data, grid) {
    const hoy = new Date();
    grid.innerHTML = '';
    data.forEach((t, i) => {
        let fechaTorneo = null;
        let fechaFormato = 'Sin fecha';
        if (t.fecha) {
            fechaTorneo = new Date(t.fecha + 'T23:59:59');
            if (!isNaN(fechaTorneo.getTime())) {
                fechaFormato = fechaTorneo.toLocaleDateString('es-MX', {
                    day: 'numeric', month: 'long', year: 'numeric',
                });
            }
        }
        const pasado = fechaTorneo && !isNaN(fechaTorneo.getTime()) ? fechaTorneo < hoy : false;
        const estado = pasado ? 'finalizado' : 'proximo';
        const estadoTxt = pasado ? 'FINALIZADO' : 'PRÓXIMO';
        const tags = [t.tag1, t.tag2, t.tag3, t.tag4, t.tag5].filter(Boolean);
        const tagsHTML = tags.map(tag => `<span class="torneo-tag">${escapeHtml(tag)}</span>`).join('');
        const videosFecha = (typeof CONFIG !== 'undefined' && CONFIG.TORNEO_VIDEOS_FECHA) ? CONFIG.TORNEO_VIDEOS_FECHA : '';
        const hasVideos = videosFecha && t.fecha === videosFecha;
        const videosBtn = hasVideos
            ? `<a class="tbr-videos-btn" href="torneo-videos.html?fecha=${encodeURIComponent(t.fecha)}">🎬 Ver videos</a>`
            : '';
        const numTorneo = data.length - i;

        const card = document.createElement('article');
        card.className = `tbr-card${pasado ? '' : ' es-proximo'}`;
        card.innerHTML = `
            <img class="tbr-img" src="${escapeHtml(t.imagen)}" alt="Torneo BR #${numTorneo}"
                 onerror="this.style.display='none'">
            <div class="tbr-body">
                <div class="tbr-num">TORNEO BR · #${numTorneo}</div>
                <div class="tbr-fecha">
                    <span>📅</span>
                    <span>${escapeHtml(fechaFormato)}${t.hora ? ' · 🕗 ' + escapeHtml(t.hora) : ''}</span>
                </div>
                ${tagsHTML ? `<div class="tbr-tags">${tagsHTML}</div>` : ''}
                ${videosBtn}
                <div class="tbr-badge ${estado}">
                    <span class="tbr-dot"></span>
                    <span>${estadoTxt}</span>
                </div>
            </div>`;
        grid.appendChild(card);
    });
}

function escapeHtml(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    })[character]);
}

async function obtenerTorneosRecientes(cantidad = 4) {
    const data = await fetchTorneoData();
    return data.slice(0, cantidad);
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('tbrGrid')) initTorneosBR();
});

window.obtenerTorneosRecientes = obtenerTorneosRecientes;
window.fetchTorneoData = fetchTorneoData;
