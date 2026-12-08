import React, { useState, useEffect, useRef } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { fetchPageData } from '../services/adminService';
import VideoPlayer from '../components/VideoTools';

const PAGE_SIZE = 200;

const appendUniqueVideos = (current, incoming) => {
  const seen = new Set(current.map((video) => String(video.id)));
  const uniqueIncoming = incoming.filter((video) => {
    const key = String(video.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [...current, ...uniqueIncoming];
};

const VideoLibrary = () => {
  const [videos, setVideos] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [expandedVideoId, setExpandedVideoId] = useState(null);
  const requestSequence = useRef(0);

  const categories = [
    { id: 'all', label: '🏠 الكل' },
    { id: 'health', label: '🍎 جسدك أمانة' },
    { id: 'religion', label: '📖 نور وبصيرة' },
    { id: 'mental', label: '🌱 ملاذ الروح' },
    { id: 'intimacy', label: '🕯️ أسرار الفراش' },
  ];

  const PAGE_NAME = 'مكتبة رقة';

  const fetchVideosFromServer = async ({ categoryId = activeTab, offset = 0, append = false } = {}) => {
    const currentRequest = ++requestSequence.current;
    setLoadError('');
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setLoadingMore(false);
    }

    try {
      const result = await fetchPageData(PAGE_NAME, {
        pagination: true,
        limit: PAGE_SIZE,
        offset,
        category: categoryId === 'all' ? '' : categoryId,
      });
      if (currentRequest !== requestSequence.current) return;

      const page = Array.isArray(result)
        ? { items: result, hasMore: result.length >= PAGE_SIZE, nextOffset: offset + result.length }
        : result && typeof result === 'object' ? result : {};
      const rawItems = Array.isArray(page.items) ? page.items : [];
      const incomingVideos = rawItems.map((item, index) => ({
        id: item.id || `vid_${offset + index}`,
        title: typeof item.article?.title === 'string' ? item.article.title.trim() : '',
        body: item.article?.body || '',
        url: item.media?.videoUrl || (item.article?.embeddedMedia?.type === 'video' ? item.article.embeddedMedia.url : ''),
        imageUrl: item.media?.imageUrl || (item.article?.embeddedMedia?.type === 'image' ? item.article.embeddedMedia.url : ''),
        category: item.article?.category || item.category || 'all',
      }));

      const newVideoCount = incomingVideos.filter((video) => !videos.some((loaded) => String(loaded.id) === String(video.id))).length;
      setVideos((current) => append ? appendUniqueVideos(current, incomingVideos) : incomingVideos);
      const reportedHasMore = typeof page.hasMore === 'boolean' ? page.hasMore : rawItems.length >= PAGE_SIZE;
      setHasMore(reportedHasMore && rawItems.length > 0 && (!append || newVideoCount > 0));
      setNextOffset(Number.isSafeInteger(page.nextOffset) ? page.nextOffset : offset + rawItems.length);
    } catch (error) {
      if (currentRequest === requestSequence.current) {
        console.error('تعذر جلب بيانات مكتبة الفيديوهات:', error);
        setLoadError('تعذر تحميل الفيديوهات الآن.');
      }
    } finally {
      if (currentRequest === requestSequence.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  };

  useEffect(() => {
    void fetchVideosFromServer({ categoryId: 'all', offset: 0 });
  }, []);

  useEffect(() => {
    if (!expandedVideoId) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setExpandedVideoId(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expandedVideoId]);

  const filterVideos = (categoryId) => {
    setExpandedVideoId(null);
    setActiveTab(categoryId);
    setVideos([]);
    setNextOffset(0);
    setHasMore(false);
    void fetchVideosFromServer({ categoryId, offset: 0 });
  };

  const loadMore = () => {
    if (loadingMore || !hasMore) return;
    void fetchVideosFromServer({ categoryId: activeTab, offset: nextOffset, append: true });
  };

  const retryLoading = () => {
    const append = nextOffset > 0 && videos.length > 0;
    void fetchVideosFromServer({ categoryId: activeTab, offset: nextOffset, append });
  };

  const focusVideo = (index) => {
    const target = videos[index];
    if (target) document.getElementById(`video-card-${target.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  if (loading && videos.length === 0) return (
    <div style={fullScreenLoaderStyle} role="status" aria-live="polite">
      جاري تهيئة مكتبة رقة... 🌸
    </div>
  );

  return (
    <div style={fullScreenContainerStyle}>
      <style>{`
        :root {
          --female-pink: #ff4d7d;
          --female-pink-light: rgba(255, 77, 125, 0.15);
          --soft-bg: #fff5f7;
        }
        .video-card-elegant {
          background: white;
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 10px 20px rgba(255, 77, 125, 0.08);
          border: 1px solid var(--female-pink-light);
          margin-bottom: 20px;
        }
        .active-tab {
          background-color: var(--female-pink) !important;
          color: white !important;
        }
        .top-card {
          display: flex;
          align-items: center;
          background: white;
          padding: 6px 12px;
          border-radius: 30px;
          border: 1px solid var(--female-pink-light);
          cursor: pointer;
          white-space: nowrap;
          font-weight: bold;
          color: var(--female-pink);
          margin-left: 8px;
          font-size: 0.9rem;
        }
        .video-library-error {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-wrap: wrap;
          gap: 10px;
          margin: 12px 0;
          padding: 12px;
          border-radius: 14px;
          background: #fff0f2;
          color: #9e3455;
          font-size: 0.85rem;
          text-align: center;
        }
        .video-library-error button, .video-load-more {
          border: 0;
          border-radius: 14px;
          padding: 11px 18px;
          background: #ff4d7d;
          color: white;
          font: inherit;
          font-weight: 800;
          cursor: pointer;
        }
        .video-load-more:disabled { opacity: .65; cursor: wait; }
        .video-fullscreen-shell { position: relative; width: 100%; }
        .video-fullscreen-shell.is-expanded { position: fixed; inset: 0; z-index: 10001; width: 100vw; height: 100dvh; background: #000; display: flex; align-items: center; justify-content: center; overflow: hidden; }
        .video-fullscreen-shell.is-expanded .video-library-player { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
        .video-fullscreen-shell.is-expanded .video-player-frame { width: 100%; height: 100%; aspect-ratio: auto; border-radius: 0; }
        .video-fullscreen-shell.is-expanded .video-player-frame iframe { width: 100%; height: 100%; border-radius: 0; }
        .video-fullscreen-shell.is-expanded .video-library-player video { width: 100%; height: 100%; max-height: 100%; object-fit: contain; border-radius: 0 !important; }
        .video-fullscreen-shell.is-expanded .video-actions, .video-fullscreen-shell.is-expanded .video-ad-slot, .video-fullscreen-shell.is-expanded .video-action-status { display: none !important; }
        .video-fullscreen-toggle { position: absolute; top: 8px; right: 8px; z-index: 2; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 9px 12px; border: 1px solid rgba(255,255,255,.25); border-radius: 50px; background: rgba(19,15,19,.72); color: #fff; font: inherit; font-size: .8rem; font-weight: 800; cursor: pointer; }
        .video-fullscreen-shell.is-expanded .video-fullscreen-toggle { top: calc(env(safe-area-inset-top) + 10px); right: 10px; }
        .video-library-empty {
          padding: 25px 16px;
          border: 1px dashed rgba(255,77,125,.35);
          border-radius: 16px;
          background: rgba(255,255,255,.75);
          color: #856477;
          text-align: center;
        }
        ::-webkit-scrollbar { display: none; }
      `}</style>

      <header style={headerStyle}>
        <h2 style={titleStyle}>مكتبة رقة 🌸</h2>
        <div style={tabsContainerStyle} role="tablist" aria-label="تصنيفات مكتبة رقة">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={activeTab === category.id}
              onClick={() => filterVideos(category.id)}
              className={`top-card ${activeTab === category.id ? 'active-tab' : ''}`}
            >
              {category.label}
            </button>
          ))}
        </div>
      </header>

      <main style={scrollContentStyle}>
        {videos.length === 0 && !loading && !loadError && <div className="video-library-empty">لا توجد فيديوهات في هذا التصنيف حاليًا.</div>}
        <div style={videoGridStyle}>
          {videos.map((video, index) => {
            const categoryLabel = categories.find((category) => category.id === video.category)?.label.split(' ').slice(1).join(' ');
            return (
              <div key={video.id || index} id={`video-card-${video.id || index}`} className="video-card-elegant">
              {video.url ? (
                <div className={`video-fullscreen-shell ${expandedVideoId === String(video.id) ? 'is-expanded' : ''}`}>
                  <VideoPlayer
                    url={video.url}
                    title={video.title}
                    className="video-library-player"
                    showAd={false}
                    showYoutubeOpen={false}
                    previousUrl={videos[index - 1]?.url}
                    nextUrl={videos[index + 1]?.url}
                    onPrevious={() => focusVideo(index - 1)}
                    onNext={() => focusVideo(index + 1)}
                    showYoutubeStatus={false}
                    showNavigationLabel={false}
                  />
                  <button
                    type="button"
                    className="video-fullscreen-toggle"
                    onClick={() => setExpandedVideoId((current) => current === String(video.id) ? null : String(video.id))}
                    aria-label={expandedVideoId === String(video.id) ? 'تصغير الفيديو' : 'توسيع الفيديو إلى ملء الشاشة'}
                    aria-pressed={expandedVideoId === String(video.id)}
                  >
                    {expandedVideoId === String(video.id) ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
                    <span>{expandedVideoId === String(video.id) ? 'تصغير' : 'توسيع الشاشة'}</span>
                  </button>
                </div>
              ) : (
                video.imageUrl ? <div style={videoFrameWrapper}><img src={video.imageUrl} alt={video.title} loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /></div> : null
              )}
              <div style={videoInfoStyle}>
                {categoryLabel && <span style={badgeStyle}>{categoryLabel}</span>}
                {video.title && <h3 style={videoTitleStyle}>{video.title}</h3>}
                {video.body && <p style={{ margin: '8px 0 0', color: '#66545f', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{video.body}</p>}
              </div>
              </div>
            );
          })}
        </div>

        {loadError && <div className="video-library-error" role="alert">{loadError}<button type="button" onClick={retryLoading}>إعادة المحاولة</button></div>}
        {hasMore && !loadError && (
          <div style={{ display: 'grid', justifyItems: 'center', gap: 8, padding: '8px 0 24px' }}>
            <button type="button" className="video-load-more" onClick={loadMore} disabled={loadingMore || loading}>
              {loadingMore ? 'جاري تحميل الدفعة التالية…' : 'عرض المزيد'}
            </button>
          </div>
        )}
      </main>
    </div>
  );
};

const fullScreenContainerStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: '50px',
  backgroundColor: '#fff5f7',
  zIndex: 9999,
  direction: 'rtl',
  fontFamily: 'Tajawal, sans-serif',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
};

const fullScreenLoaderStyle = {
  position: 'fixed',
  inset: 0,
  backgroundColor: '#fff5f7',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  color: '#ff4d7d',
  zIndex: 10000,
  fontFamily: 'Tajawal, sans-serif',
};

const headerStyle = {
  backgroundColor: 'rgba(255, 255, 255, 0.95)',
  backdropFilter: 'blur(10px)',
  padding: '25px 5px 10px',
  borderBottom: '2px solid rgba(255, 77, 125, 0.15)',
};

const titleStyle = {
  textAlign: 'center',
  color: '#ff4d7d',
  marginBottom: '10px',
  fontSize: '1.4rem',
};

const scrollContentStyle = {
  flex: 1,
  overflowY: 'auto',
  padding: '10px 15px',
  WebkitOverflowScrolling: 'touch',
};

const tabsContainerStyle = {
  display: 'flex',
  overflowX: 'auto',
  padding: '5px 0',
  gap: '0px',
};

const videoGridStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr',
  gap: '15px',
};

const videoFrameWrapper = {
  position: 'relative',
  paddingBottom: '56.25%',
  height: 0,
};

const videoInfoStyle = { padding: '12px' };

const badgeStyle = {
  backgroundColor: 'rgba(255, 77, 125, 0.1)',
  color: '#ff4d7d',
  padding: '3px 10px',
  borderRadius: '10px',
  fontSize: '0.75rem',
  fontWeight: 'bold',
};

const videoTitleStyle = {
  fontSize: '0.9rem',
  marginTop: '8px',
  color: '#444',
  textAlign: 'right',
  fontWeight: '500',
  lineHeight: '1.4',
};

export default VideoLibrary;
