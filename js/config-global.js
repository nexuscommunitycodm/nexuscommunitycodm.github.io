/**
 * CONFIGURACIÓN GLOBAL — NEXUS COMMUNITY
 * =====================================================
 * LOGOS: carpeta "logos/" → nombre = ID del clan + .jpg
 * Si no hay logo → logos/default.jpg
 * =====================================================
 * PUNTOS: solo de las hojas de cada sala
 * TROFEOS (oro/plata/bronce): decorativos, no suman puntos
 * =====================================================
 * La sección de baneos requiere una cuenta de administrador.
 */

const CONFIG = {
    // Clave pública para el cliente web; los permisos se aplican con RLS.
    SUPABASE_URL: 'https://uljnvqhodhijfzpsbzxd.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_g53y5LAGdcTaEVubVz4Q3w_66clhCTh',

    // Los datos públicos se consultan desde las tablas de Supabase.
    // Fecha del torneo YYYY-MM-DD para el video destacado.
    TORNEO_VIDEOS_FECHA: '2026-04-11', // torneo 11/4/2026

    LOGO_FOLDER:    'logos',
    LOGO_EXTENSION: 'jpg',
    LOGO_DEFAULT:   'logos/default.jpg',

    CACHE_DURATION: 5 * 60 * 1000, // 5 minutos

    // Columnas de la hoja de CLANES
    // Marca temporal | Nombre | Tag | Logo | Líder | Tel | Colider1 | Tel1 | Colider2 | Tel2 | ID | Oro | Plata | Bronce | ...
    CLANES_COLUMNS: {
        TIMESTAMP:      0,
        NOMBRE_DE_CLAN: 1,
        TAG_DEL_CLAN:   2,
        LOGO:           3,
        NOMBRE_LIDER:   4,
        TELEFONO_LIDER: 5,
        NOMBRE_COLIDER1: 6,
        TELEFONO_COLIDER1: 7,
        NOMBRE_COLIDER2: 8,
        TELEFONO_COLIDER2: 9,
        ID:             10,
        ORO:            11,  // 1er lugar
        PLATA:          12,  // 2º lugar
        BRONCE:         13,  // 3er lugar
    },

    // Streamers (personas / hosts)
    STREAMERS: [
        {
            nombre: 'TL.Inexperto',
            handle: '@tl.inexperto',
            url: 'https://www.tiktok.com/@tl.inexperto',
            sala: 'Dynasty Room',
            color: '#E61C8A',
            img: 'streamers-assets/tl-inexperto.jpeg',
        },
        {
            nombre: 'La Tóxica',
            handle: '@toxii',
            url: 'https://www.tiktok.com/@toxii',
            sala: 'Vixen Room',
            color: '#A60201',
            img: 'streamers-assets/la-toxica.jpeg',
        },
        {
            nombre: 'Empire',
            handle: '@andy_q93',
            url: 'https://www.tiktok.com/@andy_q93',
            sala: 'Empire Room',
            color: '#6A20A6',
            img: 'logos/EMPIRE.jpeg',
        },
    ],

    // TikTok oficial de cada sala (aparte de streamers)
    SALA_TIKTOK: {
        dynasty: { nombre: 'Dynasty Room', handle: '@nexuscommunity_dy', url: 'https://www.tiktok.com/@nexuscommunity_dy', color: '#E61C8A' },
        limited: { nombre: 'Limited Room', handle: '@nexuscommunity_lr', url: 'https://www.tiktok.com/@nexuscommunity_lr', color: '#183A15' },
        vixen:   { nombre: 'Vixen Room',   handle: '@nexuscommunity_vr', url: 'https://www.tiktok.com/@nexuscommunity_vr', color: '#A60201' },
        empire:  { nombre: 'Empire Room',  handle: '@nexuscommunity_er', url: 'https://www.tiktok.com/@nexuscommunity_er', color: '#6A20A6' },
    },

};

/* ── Logo: URL de la hoja o carpeta local por ID ── */
function getLogoUrl(clanId, logoUrl) {
    if (logoUrl && String(logoUrl).trim() !== '' && String(logoUrl).trim() !== '—') {
        const url = String(logoUrl).trim();
        if (url.includes('drive.google.com')) {
            const matchFile = url.match(/\/file\/d\/([a-zA-Z0-9_\-]+)/);
            const matchOpen = url.match(/[?&]id=([a-zA-Z0-9_\-]+)/);
            const fileId = (matchFile && matchFile[1]) || (matchOpen && matchOpen[1]);
            if (fileId) return `https://drive.google.com/thumbnail?id=${fileId}&sz=w200`;
        }
        if (url.startsWith('http')) return url;
    }
    if (!clanId || String(clanId).trim() === '' || String(clanId).trim() === '—') {
        return CONFIG.LOGO_DEFAULT;
    }
    const cleanId = String(clanId).trim().replace(/[^a-zA-Z0-9_\-]/g, '');
    if (!cleanId) return CONFIG.LOGO_DEFAULT;
    return `${CONFIG.LOGO_FOLDER}/${cleanId}.${CONFIG.LOGO_EXTENSION}`;
}

/* ── CSV Parser ── */
function parseCSV(text) {
    const lines = text.split('\n');
    const result = [];
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const values = [];
        let current = '';
        let inQuotes = false;
        for (let c = 0; c < line.length; c++) {
            if (line[c] === '"') {
                inQuotes = !inQuotes;
            } else if (line[c] === ',' && !inQuotes) {
                values.push(current.trim());
                current = '';
            } else {
                current += line[c];
            }
        }
        values.push(current.trim());
        if (values.length > 1) result.push(values);
    }
    return result;
}

/* ── Fetch con caché ── */
function getSheetCacheKeyId(url) {
    const s = String(url || '');
    let hash = 2166136261;
    for (let i = 0; i < s.length; i++) {
        hash ^= s.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
}

function getSheetCacheKeys(url) {
    const id = getSheetCacheKeyId(url);
    return {
        data: 'nexus_data_' + id,
        time: 'nexus_time_' + id,
    };
}

async function fetchSheetData(url) {
    if (typeof url !== 'string' || !url.trim()) {
        throw new Error('Se requiere una URL de hoja de cálculo.');
    }
    url = url.trim();
    const keys = getSheetCacheKeys(url);
    const cached = localStorage.getItem(keys.data);
    const ts = localStorage.getItem(keys.time);
    if (cached && ts && (Date.now() - parseInt(ts)) < CONFIG.CACHE_DURATION) {
        return JSON.parse(cached);
    }
    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = parseCSV(await res.text());
        localStorage.setItem(keys.data, JSON.stringify(data));
        localStorage.setItem(keys.time, Date.now().toString());
        return data;
    } catch (err) {
        if (cached) return JSON.parse(cached);
        throw err;
    }
}

function filterActiveClans(data) {
    return data || [];
}

function clearCache() {
    Object.keys(localStorage)
        .filter(k => k.startsWith('nexus_'))
        .forEach(k => localStorage.removeItem(k));
}

function calcularPuntos(/* row */) {
    return 0; // Se calculará desde las hojas de salas
}

/* ── Exportar al scope global ── */
window.CONFIG            = CONFIG;
window.fetchSheetData    = fetchSheetData;
window.getLogoUrl        = getLogoUrl;
window.filterActiveClans = filterActiveClans;
window.calcularPuntos    = calcularPuntos;
window.clearCache        = clearCache;
window.parseCSV          = parseCSV;
