/**
 * Videos estilo TikTok — reproducción en página (embed Drive preview)
 * No hace falta abrir Drive para verlos.
 */
document.addEventListener('DOMContentLoaded', () => initVideos());

function driveId(url) {
    if (!url) return '';
    let m = String(url).match(/\/file\/d\/([a-zA-Z0-9_\-]+)/);
    if (m) return m[1];
    m = String(url).match(/[?&]id=([a-zA-Z0-9_\-]+)/);
    return m ? m[1] : '';
}

async function initVideos() {
    const feed = document.getElementById('videosFeed');
    const grid = document.getElementById('videosGrid');
    const container = feed || grid;
    if (!container) return;

    try {
        let query = window.nexusSupabase
            .from('tournament_videos')
            .select('event_date,video_url')
            .order('event_date', { ascending: false });
        const eventDate = new URLSearchParams(window.location.search).get('fecha');
        if (eventDate && /^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
            query = query.eq('event_date', eventDate);
        }

        const { data, error } = await query;
        if (error) throw error;
        const videos = (data || [])
            .map(row => ({ id: driveId(row.video_url) }))
            .filter(video => video.id);

        if (!videos.length) {
            container.innerHTML = '<div class="mensaje-cargando">Sin videos</div>';
            return;
        }

        // Feed vertical estilo TikTok
        container.className = 'tiktok-feed';
        container.innerHTML = videos
            .map(
                (v, i) => `
            <section class="tiktok-slide" data-index="${i}">
                <div class="tiktok-player">
                    <iframe
                        src="https://drive.google.com/file/d/${v.id}/preview"
                        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                        allowfullscreen
                        loading="${i === 0 ? 'eager' : 'lazy'}"
                        title="Video ${i + 1}"
                    ></iframe>
                </div>
                <div class="tiktok-ui">
                    <div class="tiktok-info">
                        <span class="tiktok-num">Video ${i + 1} / ${videos.length}</span>
                        <span class="tiktok-hint">Desliza ↑↓ para más</span>
                    </div>
                </div>
            </section>`
            )
            .join('');

        // Snap scroll + optional keyboard
        container.focus?.();
    } catch (e) {
        console.error(e);
        container.innerHTML = '<div class="error-message">Error al cargar videos</div>';
    }
}
