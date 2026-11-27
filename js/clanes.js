/**
 * CLANES.JS — Nexus Community
 * Lista pública de clanes (sin datos de líderes)
 * Oro / Plata / Bronce = 1º / 2º / 3º lugar
 */

document.addEventListener('DOMContentLoaded', () => {
    initClanes();
});

let _todosLosClanes = [];
let _filtroTrofeo = 'todos';

async function initClanes() {
    const container = document.getElementById('clanesContainer');
    if (!container) return;

    try {
        const { data: active, error } = await window.nexusSupabase
            .from('clans')
            .select('source_id,name,tag,logo_url,gold_medals,silver_medals,bronze_medals');
        if (error) throw error;

        if (!active || !active.length) {
            container.innerHTML = '<div class="mensaje-cargando">No hay clanes registrados aún</div>';
            return;
        }

        _todosLosClanes = processClansData(active);
        aplicarFiltros(container);

        const countEl = document.getElementById('clanesCount');
        if (countEl) {
            countEl.textContent = `${_todosLosClanes.length} clanes registrados y compitiendo`;
        }

        const searchInput = document.getElementById('clanSearch');
        if (searchInput) {
            searchInput.addEventListener('input', () => aplicarFiltros(container));
        }

        document.querySelectorAll('.filtros .filtro-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.filtros .filtro-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                _filtroTrofeo = btn.getAttribute('data-trofeo');
                aplicarFiltros(container);
            });
        });
    } catch (err) {
        console.error(err);
        container.innerHTML = '<div class="error-message">Error al cargar los datos</div>';
    }
}

function processClansData(data) {
    return data.map(row => {
        const oro    = Number(row.gold_medals) || 0;
        const plata  = Number(row.silver_medals) || 0;
        const bronce = Number(row.bronze_medals) || 0;
        return {
            nombre: row.name || 'Sin nombre',
            tag:    row.tag || '',
            logo:   getLogoUrl(row.source_id || '', row.logo_url),
            id:     row.source_id || '—',
            oro, plata, bronce,
            medallas: oro + plata + bronce,
        };
    }).sort((a, b) => (parseInt(a.id) || 0) - (parseInt(b.id) || 0));
}

function aplicarFiltros(container) {
    const q = (document.getElementById('clanSearch')?.value || '').trim().toLowerCase();
    const resultado = document.getElementById('clanesResultado');
    const hayBusqueda = q.length > 0;

    let lista = _todosLosClanes.filter(c => {
        if (_filtroTrofeo === 'oro')    return c.oro > 0;
        if (_filtroTrofeo === 'plata')  return c.plata > 0;
        if (_filtroTrofeo === 'bronce') return c.bronce > 0;
        return true;
    });

    if (_filtroTrofeo === 'oro') {
        lista = lista.sort((a, b) => b.oro - a.oro || (parseInt(a.id) || 0) - (parseInt(b.id) || 0));
    } else if (_filtroTrofeo === 'plata') {
        lista = lista.sort((a, b) => b.plata - a.plata || (parseInt(a.id) || 0) - (parseInt(b.id) || 0));
    } else if (_filtroTrofeo === 'bronce') {
        lista = lista.sort((a, b) => b.bronce - a.bronce || (parseInt(a.id) || 0) - (parseInt(b.id) || 0));
    } else {
        lista = lista.sort((a, b) => (parseInt(a.id) || 0) - (parseInt(b.id) || 0));
    }

    if (hayBusqueda) {
        lista = lista.filter(c =>
            c.nombre.toLowerCase().includes(q) ||
            c.tag.toLowerCase().includes(q) ||
            String(c.id).toLowerCase().includes(q)
        );
    }

    displayClanes(lista, container, hayBusqueda || _filtroTrofeo !== 'todos');

    if (resultado) {
        const esFiltrado = hayBusqueda || _filtroTrofeo !== 'todos';
        if (!esFiltrado) {
            resultado.textContent = '';
            return;
        }
        resultado.textContent = lista.length
            ? `${lista.length} clan${lista.length !== 1 ? 'es' : ''} encontrado${lista.length !== 1 ? 's' : ''}`
            : 'No se encontró ningún clan';
    }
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

function displayClanes(clans, container, filtrado = false) {
    if (!clans.length) {
        container.innerHTML = '<div class="mensaje-cargando">No se encontró ningún clan con ese criterio</div>';
        return;
    }

    let html = '';
    clans.forEach((clan, i) => {
        const rank = filtrado ? '—' : (i + 1);
        html += `
        <article class="clan-row">
            <div class="clan-row-main">
                <span class="clan-row-rank">#${rank}</span>
                <img src="${escapeHtml(clan.logo)}" alt="${escapeHtml(clan.nombre)}" class="clan-row-logo"
                     onerror="this.src='${escapeHtml(CONFIG.LOGO_DEFAULT)}'">
                <div class="clan-row-info">
                    <h3 class="clan-row-name">${escapeHtml(clan.nombre)}</h3>
                    <p class="clan-row-meta">${escapeHtml(clan.tag || '—')} · ID ${escapeHtml(clan.id)}</p>
                </div>
            </div>
            <div class="clan-row-medals">
                <span class="medal" title="1er lugar">🥇 ${clan.oro}</span>
                <span class="medal" title="2º lugar">🥈 ${clan.plata}</span>
                <span class="medal" title="3er lugar">🥉 ${clan.bronce}</span>
            </div>
        </article>`;
    });
    container.innerHTML = html;
}
