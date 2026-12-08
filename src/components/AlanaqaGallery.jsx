import { useMemo } from 'react';
import SwingContentIndex, { getSwingMaterialId } from './SwingContentIndex';

function normalizeAdminItem(item, index) {
  const image = item?.media?.imageUrl
    || (item?.article?.embeddedMedia?.type === 'image' ? item.article.embeddedMedia.url : '')
    || item?.imageUrl
    || '';
  if (!String(image).trim()) return null;
  const title = String(item?.article?.title || item?.title || 'إطلالة محتشمة').trim() || 'إطلالة محتشمة';
  const description = String(item?.article?.body || item?.description || '').trim();
  const id = item?.id || item?.lastUpdated || `admin-elegance-${index}`;
  return {
    id: String(id),
    image: String(image).trim(),
    title,
    description,
    tags: [item?.article?.category || item?.category].filter(Boolean),
    source: null,
  };
}

export default function AlanaqaGallery({
  items = [],
  title = 'أيقونة الأناقة',
  subtitle = 'إطلالات محتشمة وأفكار أنيقة للحجاب',
  loading = false,
}) {
  const galleryItems = useMemo(
    () => (Array.isArray(items) ? items.map(normalizeAdminItem).filter(Boolean) : []),
    [items],
  );

  return (
    <section className="alanaqa" dir="rtl" aria-label="معرض أيقونة الأناقة">
      <style>{CSS}</style>
      <header className="alanaqa__head">
        <div className="alanaqa__eyebrow">إلهام يومي بإطلالة رقيقة</div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </header>
      <SwingContentIndex
        items={galleryItems}
        scope="elegance-gallery"
        getTitle={(item, index) => item.title || `إطلالة ${index + 1}`}
        getSearchText={(item, itemTitle) => [itemTitle, item.description, ...(item.tags || [])].join(' ')}
        loading={loading}
      />
      {loading && galleryItems.length === 0 && (
        <div className="alanaqa__grid" aria-busy="true" aria-label="جاري تحميل الصور">
          {Array.from({ length: 6 }).map((_, index) => <div className="alanaqa__card alanaqa__skeleton" key={index} />)}
        </div>
      )}
      {!loading && galleryItems.length === 0 && (
        <p className="alanaqa__empty">لا توجد صور مرفوعة من الإدارة حاليًا.</p>
      )}
      {galleryItems.length > 0 && (
        <div className="alanaqa__grid">
          {galleryItems.map((item, index) => (
            <article className="alanaqa__card swing-index-target" id={getSwingMaterialId('elegance-gallery', item, index)} tabIndex={-1} key={item.id}>
              <div className="alanaqa__media">
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  onError={(event) => {
                    const card = event.currentTarget.closest('.alanaqa__card');
                    if (card) card.style.display = 'none';
                  }}
                />
              </div>
              <div className="alanaqa__body">
                <h3>{item.title}</h3>
                {item.description && <p>{item.description}</p>}
                {item.tags?.length > 0 && (
                  <ul className="alanaqa__tags">
                    {item.tags.map((tag, tagIndex) => <li key={`${item.id}-tag-${tagIndex}`}>{tag}</li>)}
                  </ul>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

const CSS = `
.alanaqa{--gap:14px;font-family:inherit;padding:18px 0 8px;color:#493a35}
.alanaqa__head{padding:0 4px}
.alanaqa__eyebrow{display:inline-flex;padding:5px 11px;border-radius:999px;background:#f8e8ed;color:#9d536c;font-size:.76rem;font-weight:700}
.alanaqa__head h2{margin:9px 0 4px;font-size:1.5rem;color:#704652}
.alanaqa__head p{margin:0;color:#6b6262;font-size:.95rem;line-height:1.7}
.alanaqa__empty{margin-top:12px!important;color:#8a6d3b!important;background:#fdf6e3;padding:8px 12px;border-radius:8px;font-size:.9rem}
.alanaqa__grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--gap);margin-top:16px}
@media(min-width:700px){.alanaqa__grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
.alanaqa__card{min-width:0;background:#fff;border:1px solid #f0e6e0;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 4px 14px rgba(77,43,54,.07)}
.alanaqa__media{height:clamp(135px,24vh,200px);min-height:0;flex:none;background:#f4f0ed;overflow:hidden}
.alanaqa__media img{width:100%;height:100%;object-fit:cover;display:block}
.alanaqa__body{padding:10px 11px 13px;display:flex;flex-direction:column;gap:6px}
.alanaqa__body h3{margin:0;color:#59444b;font-size:.95rem;line-height:1.55}
.alanaqa__body p{margin:0;color:#6f6664;font-size:.82rem;line-height:1.65}
.alanaqa__tags{list-style:none;display:flex;flex-wrap:wrap;gap:5px;padding:0;margin:2px 0 0}
.alanaqa__tags li{font-size:.69rem;background:#f7f1ee;color:#76645c;border-radius:999px;padding:3px 8px}
.alanaqa__skeleton{height:270px;background:linear-gradient(90deg,#f4f0ed,#e9e2de,#f4f0ed);background-size:200% 100%;animation:alanaqa-sh 1.2s infinite}
@keyframes alanaqa-sh{0%{background-position:200% 0}100%{background-position:-200% 0}}
@media(max-width:520px){.alanaqa__media{height:150px}.alanaqa__body{padding:8px 9px 10px}.alanaqa__body h3{font-size:.86rem}.alanaqa__body p{font-size:.76rem}}
@media(prefers-reduced-motion:reduce){.alanaqa__skeleton{animation:none}}
`;
