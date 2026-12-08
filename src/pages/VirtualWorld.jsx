import React, { useState, useEffect } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { fetchPageData } from '../services/adminService';
import VideoPlayer from '../components/VideoTools';

const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

function extractYoutubeVideoId(source) {
  const value = String(source || '').trim();
  if (YOUTUBE_VIDEO_ID.test(value)) return value;
  try {
    const parsed = new URL(value);
    const hostname = parsed.hostname.toLowerCase();
    const isYoutubeHost = hostname === 'youtu.be'
      || hostname.endsWith('.youtu.be')
      || hostname === 'youtube.com'
      || hostname.endsWith('.youtube.com')
      || hostname === 'youtube-nocookie.com'
      || hostname.endsWith('.youtube-nocookie.com');
    if (!isYoutubeHost) return '';
    const segments = parsed.pathname.split('/').filter(Boolean);
    const isShortLink = hostname === 'youtu.be' || hostname.endsWith('.youtu.be');
    let videoId = parsed.searchParams.get('v') || (isShortLink ? segments[0] : '');
    if (!videoId) {
      const markerIndex = segments.findIndex((segment) => ['embed', 'shorts', 'live', 'v'].includes(segment));
      videoId = markerIndex >= 0 ? segments[markerIndex + 1] : '';
    }
    return YOUTUBE_VIDEO_ID.test(videoId || '') ? videoId : '';
  } catch {
    return '';
  }
}

const VirtualWorld = () => {
  const [vrCategories, setVrCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState(null);
  const [isVRMode, setIsVRMode] = useState(true);
  const [failedThumbnails, setFailedThumbnails] = useState({});
  const [isFullscreen, setIsFullscreen] = useState(false);

  const PAGE_NAME = 'مملكة الاسترخاء';

  useEffect(() => {
    let cancelled = false;
    const fetchVideosFromServer = async () => {
      try {
        const result = await fetchPageData(PAGE_NAME);
        if (cancelled) return;
        const rawItems = Array.isArray(result) ? result : result && typeof result === 'object' ? [result] : [];
        const formattedCategories = rawItems.map((item, index) => {
          const embedded = item.article?.embeddedMedia || {};
          const videoUrl = item.media?.videoUrl || (embedded.type === 'video' ? embedded.url : '');
          const videoId = extractYoutubeVideoId(videoUrl);
          const uploadedImage = item.media?.imageUrl || (embedded.type === 'image' ? embedded.url : '');
          const thumbnailUrl = uploadedImage || (videoId ? `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg` : '');

          return {
            id: item.id || `world_${index}`,
            title: item.article?.title || 'جولة افتراضية',
            description: item.article?.body || '',
            color: item.design?.backgroundColor || '#F5F5F5',
            trips: videoUrl ? [{
              id: item.id || `trip_${index}`,
              name: item.article?.title || 'اضغطي لبدء العرض',
              sourceUrl: videoUrl,
              videoId,
              thumbnailUrl,
              thumbnailFallbackUrl: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '',
            }] : [],
          };
        });
        setVrCategories(formattedCategories);
      } catch (error) {
        console.error('Error fetching Raqqa world content:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void fetchVideosFromServer();
    return () => { cancelled = true; };
  }, []);

  const getYoutubeUrl = (id) => {
    const parameters = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1' });
    if (isVRMode) parameters.set('vr', '1');
    return `https://www.youtube.com/embed/${id}?${parameters.toString()}`;
  };

  const handleThumbnailError = (trip, event) => {
    const image = event.currentTarget;
    const fallback = trip.thumbnailFallbackUrl;
    if (fallback && image.dataset.fallbackAttempted !== 'true') {
      image.dataset.fallbackAttempted = 'true';
      image.src = fallback;
      return;
    }
    setFailedThumbnails((current) => ({ ...current, [trip.id]: true }));
  };

  const closeVideo = () => {
    setActiveVideo(null);
    setIsFullscreen(false);
  };

  useEffect(() => {
    if (!activeVideo) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (isFullscreen) setIsFullscreen(false);
      else {
        setActiveVideo(null);
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeVideo, isFullscreen]);

  if (loading) {
    return (
      <div style={{ ...styles.container, display: 'flex', justifyContent: 'center', alignItems: 'center' }} role="status">
        <p style={{ color: '#888', fontSize: '1rem' }}>جاري تجهيز عالم رقة... ✨</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>عالم رقة 🌸</h1>
        <p style={styles.intro}>اختاري الفيديو لمشاهدته داخل التطبيق</p>
        <div style={styles.switchContainer}>
          <span style={styles.switchLabel}>{isVRMode ? 'وضع الواقع الافتراضي' : 'وضع العرض العادي'}</span>
          <button
            type="button"
            onClick={() => setIsVRMode((current) => !current)}
            style={{ ...styles.toggleBtn, backgroundColor: isVRMode ? '#C8E6C9' : '#FFD1DC' }}
          >
            تبديل الوضع
          </button>
        </div>
      </header>

      {activeVideo && (
        <div style={{ ...styles.overlay, ...(isFullscreen ? styles.fullscreenOverlay : {}) }} role="dialog" aria-modal="true" aria-label={activeVideo.name}>
          <div style={{ ...styles.modalHeader, ...(isFullscreen ? styles.fullscreenHeader : {}) }}>
            <span style={styles.modalTitle}>{activeVideo.name}</span>
            <div style={styles.modalActions}>
              <button
                type="button"
                onClick={() => setIsFullscreen((current) => !current)}
                style={styles.fullscreenBtn}
                aria-label={isFullscreen ? 'تصغير الفيديو' : 'توسيع الفيديو إلى ملء الشاشة'}
                aria-pressed={isFullscreen}
              >
                {isFullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
                <span>{isFullscreen ? 'تصغير' : 'توسيع الشاشة'}</span>
              </button>
              <button type="button" onClick={closeVideo} style={styles.closeBtn}>رجوع للقائمة ×</button>
            </div>
          </div>
          <div style={{ ...styles.modalPlayer, ...(isFullscreen ? styles.fullscreenPlayer : {}) }}>
            <VideoPlayer
              url={activeVideo.videoId ? getYoutubeUrl(activeVideo.videoId) : activeVideo.sourceUrl}
              title={activeVideo.name || 'فيديو من عالم رقة'}
              className={isFullscreen ? 'virtual-world-fullscreen-player' : ''}
              showYoutubeOpen={false}
            />
          </div>
        </div>
      )}

      <div style={styles.scrollArea}>
        {vrCategories.length === 0 && <div style={styles.emptyState}>لا يوجد محتوى منشور في عالم رقة حاليًا.</div>}
        {vrCategories.map((category) => (
          <section key={category.id} style={{ ...styles.section, backgroundColor: category.color }}>
            <h2 style={styles.sectionTitle}>{category.title}</h2>
            {category.description && <p style={styles.sectionDesc}>{category.description}</p>}
            <div style={styles.grid}>
              {category.trips.map((trip) => (
                <button key={trip.id} type="button" onClick={() => { setIsFullscreen(false); setActiveVideo(trip); }} style={styles.card} aria-label={`تشغيل ${trip.name}`}>
                  <span style={styles.thumbnail}>
                    {trip.thumbnailUrl && !failedThumbnails[trip.id]
                      ? <img
                          src={trip.thumbnailUrl}
                          alt={`صورة فيديو ${trip.name}`}
                          loading="lazy"
                          decoding="async"
                          onError={(event) => handleThumbnailError(trip, event)}
                          style={styles.thumbnailImage}
                        />
                      : <span style={styles.thumbnailFallback}>🎬<small>فيديو من عالم رقة</small></span>}
                    <span style={styles.playBadge} aria-hidden="true">▶</span>
                  </span>
                  <span style={styles.tripName}>{trip.name}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <style>{`
        .virtual-world-fullscreen-player { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
        .virtual-world-fullscreen-player .video-player-frame { width: 100%; height: 100%; aspect-ratio: auto; border-radius: 0; }
        .virtual-world-fullscreen-player .video-player-frame iframe { width: 100%; height: 100%; border-radius: 0; }
        .virtual-world-fullscreen-player video { width: 100%; height: 100%; max-height: 100%; object-fit: contain; border-radius: 0 !important; }
        .virtual-world-fullscreen-player .video-actions, .virtual-world-fullscreen-player .video-ad-slot, .virtual-world-fullscreen-player .video-action-status { display: none !important; }
      `}</style>
    </div>
  );
};

const styles = {
  container: { padding: '20px 16px', direction: 'rtl', backgroundColor: '#fffafc', minHeight: '100vh', boxSizing: 'border-box', fontFamily: 'Tajawal, sans-serif' },
  header: { textAlign: 'center', marginBottom: '22px' },
  title: { color: '#5b3c51', fontWeight: 800, margin: '4px 0 6px', fontSize: '1.55rem' },
  intro: { color: '#8b7182', fontSize: '.9rem', margin: '0 0 12px' },
  switchContainer: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '10px' },
  switchLabel: { fontSize: '0.8rem', color: '#776578' },
  toggleBtn: { border: '1px solid rgba(100,70,90,.12)', padding: '7px 15px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', color: '#51404c' },
  scrollArea: { display: 'flex', flexDirection: 'column', gap: '18px', paddingBottom: '28px' },
  section: { padding: '16px', borderRadius: '24px', boxShadow: '0 8px 24px rgba(70,40,60,.07)', border: '1px solid rgba(90,50,80,.06)' },
  sectionTitle: { fontSize: '1.1rem', lineHeight: 1.5, color: '#3f3440', margin: '0' },
  sectionDesc: { fontSize: '0.85rem', lineHeight: 1.7, color: '#746875', margin: '6px 0 14px', whiteSpace: 'pre-wrap' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 190px), 1fr))', gap: '13px' },
  card: { display: 'block', width: '100%', minWidth: 0, padding: 0, overflow: 'hidden', border: '1px solid rgba(90,50,80,.12)', borderRadius: '17px', background: 'rgba(255,255,255,.96)', boxShadow: '0 6px 18px rgba(70,40,60,.09)', textAlign: 'right', cursor: 'pointer', font: 'inherit', color: 'inherit' },
  thumbnail: { position: 'relative', display: 'block', width: '100%', aspectRatio: '16 / 9', overflow: 'hidden', background: 'linear-gradient(135deg,#5b3c51,#b786a5)' },
  thumbnailImage: { display: 'block', width: '100%', height: '100%', objectFit: 'cover', transition: 'transform .25s ease' },
  thumbnailFallback: { width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '7px', color: '#fff', fontSize: '2rem' },
  playBadge: { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', display: 'grid', placeItems: 'center', width: '46px', height: '46px', paddingLeft: '3px', borderRadius: '50%', background: 'rgba(30,18,28,.72)', border: '1px solid rgba(255,255,255,.85)', color: '#fff', fontSize: '1.1rem', boxShadow: '0 3px 12px rgba(0,0,0,.25)' },
  tripName: { display: 'block', minHeight: '48px', padding: '10px 12px 12px', boxSizing: 'border-box', color: '#4d3b4b', fontSize: '.88rem', lineHeight: 1.65, fontWeight: 800 },
  emptyState: { padding: '25px 15px', borderRadius: '17px', background: '#fff', border: '1px dashed #dfc7d5', color: '#806a7a', textAlign: 'center' },
  overlay: { position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', flexDirection: 'column', gap: '14px', overflowY: 'auto', boxSizing: 'border-box', padding: 'calc(env(safe-area-inset-top) + 12px) 16px calc(env(safe-area-inset-bottom) + 16px)', backgroundColor: '#130f13' },
  modalHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', minHeight: '48px' },
  modalActions: { display: 'flex', alignItems: 'center', gap: '8px', flex: 'none' },
  modalTitle: { color: '#fff', fontSize: '.9rem', lineHeight: 1.5, fontWeight: 700 },
  modalPlayer: { width: '100%', maxWidth: '900px', margin: '0 auto' },
  fullscreenOverlay: { gap: 0, padding: 0, overflow: 'hidden' },
  fullscreenHeader: { position: 'absolute', top: 'calc(env(safe-area-inset-top) + 8px)', left: '8px', right: '8px', zIndex: 1, minHeight: 'auto', padding: '8px', borderRadius: '14px', background: 'rgba(19,15,19,.72)' },
  fullscreenPlayer: { flex: '1 1 auto', width: '100%', height: '100%', minHeight: 0, maxWidth: 'none', margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  fullscreenBtn: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', flex: 'none', padding: '9px 12px', border: '1px solid rgba(255,255,255,.25)', borderRadius: '50px', background: 'rgba(255,255,255,.12)', color: '#fff', font: 'inherit', fontSize: '.8rem', fontWeight: 700, cursor: 'pointer' },
  closeBtn: { flex: 'none', padding: '9px 14px', borderRadius: '50px', border: 'none', backgroundColor: '#FFD1DC', color: '#533744', fontWeight: 'bold', cursor: 'pointer' },
};

export default VirtualWorld;
