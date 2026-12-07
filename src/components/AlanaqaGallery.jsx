import { useCallback, useEffect, useState } from 'react';
import { translateTexts } from '../services/translationService';
import SwingContentIndex, { getSwingMaterialId } from './SwingContentIndex';

const API = 'https://api.openverse.org/v1/images/';
const TIMEOUT_MS = 15000;
const PAGE_SIZE = 20;
const CACHE_KEY = 'raqqa_alanaqa_openverse_cache_v1';
const DEFAULT_QUERIES = ['hijab fashion', 'modest fashion', 'hijab style'];
const AR_LICENSE = {
  cc0: 'CC0 — ملك عام',
  pdm: 'علامة الملك العام',
  by: 'CC BY — مع النسبة',
  'by-sa': 'CC BY-SA — مع النسبة والمشاركة بالمثل',
};

function readOpenverseCache() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    return Array.isArray(cached?.items) ? cached.items : [];
  } catch {
    return [];
  }
}

function writeOpenverseCache(items) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), items: items.slice(0, 60) }));
    }
  } catch {
    // Keep showing API results even when storage is unavailable or full.
  }
}

function normalizeApiItem(item) {
  return {
    id: `ov-${item.id}`,
    image: item.thumbnail || item.url,
    title: (item.title || '').trim() || 'إطلالة محتشمة',
    description: '',
    tags: [item.source, item.license && (AR_LICENSE[item.license] || item.license.toUpperCase())].filter(Boolean),
    category: 'أيقونة الأناقة',
    source: {
      provider: item.source,
      page_url: item.foreign_landing_url,
      creator: item.creator,
      license: AR_LICENSE[item.license] || item.license,
    },
  };
}

async function fetchOpenverse(query, page, signal) {
  const url = new URL(API);
  url.searchParams.set('q', query);
  url.searchParams.set('page', String(page));
  url.searchParams.set('page_size', String(PAGE_SIZE));
  url.searchParams.set('license_type', 'commercial');
  url.searchParams.set('aspect_ratio', 'tall');
  url.searchParams.set('mature', 'false');
  const response = await fetch(url.toString(), { signal });
  if (!response.ok) throw new Error(`Openverse ${response.status}`);
  const data = await response.json();
  return (data.results || []).map(normalizeApiItem);
}

async function translateGalleryItems(items) {
  const fields = [];
  for (const item of items) {
    fields.push({ id: item.id, field: 'title', index: null, text: item.title });
    if (item.description) fields.push({ id: item.id, field: 'description', index: null, text: item.description });
    (item.tags || []).forEach((text, index) => fields.push({ id: item.id, field: 'tags', index, text }));
  }
  const translated = await translateTexts(fields.map((field) => field.text));
  const patches = new Map();
  fields.forEach((field, index) => {
    if (translated[index] === field.text) return;
    const patch = patches.get(field.id) || {};
    if (field.field === 'tags') {
      patch.tags = [...(patch.tags || [])];
      patch.tags[field.index] = translated[index];
    } else {
      patch[field.field] = translated[index];
    }
    patches.set(field.id, patch);
  });
  return items.map((item) => {
    const patch = patches.get(item.id);
    if (!patch) return item;
    const tags = item.tags ? [...item.tags] : [];
    patch.tags?.forEach((value, index) => { if (value !== undefined) tags[index] = value; });
    return { ...item, ...patch, ...(patch.tags ? { tags } : {}) };
  });
}

export default function AlanaqaGallery({
  fallbackItems = [],
  queries = DEFAULT_QUERIES,
  title = 'أيقونة الأناقة',
  subtitle = 'إطلالات محتشمة وأفكار أنيقة للحجاب',
}) {
  const [items, setItems] = useState(readOpenverseCache);
  const [mode, setMode] = useState('loading');
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (nextPage = 1) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const responses = await Promise.allSettled(queries.map((query) => fetchOpenverse(query, nextPage, controller.signal)));
      clearTimeout(timer);
      const failedCount = responses.filter((response) => response.status === 'rejected').length;
      const fresh = responses
        .filter((response) => response.status === 'fulfilled')
        .flatMap((response) => response.value);
      if (!fresh.length) {
        const failure = responses.find((response) => response.status === 'rejected');
        throw failure?.reason || new Error('empty');
      }
      const seen = new Set();
      const previousItems = nextPage === 1 ? [] : readOpenverseCache();
      const combined = [...previousItems, ...fresh].filter((item) => {
        const key = item.source.page_url || item.image;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      setItems(combined);
      writeOpenverseCache(combined);
      setMode('live');
      setError(failedCount ? 'partial' : null);
      void translateGalleryItems(combined).then((translatedItems) => setItems((current) => {
        const byId = new Map(translatedItems.map((item) => [item.id, item]));
        return current.map((item) => byId.get(item.id) || item);
      }));
    } catch (requestError) {
      clearTimeout(timer);
      setError(requestError?.name === 'AbortError' ? 'timeout' : requestError?.message || 'network');
      if (nextPage > 1) {
        setMode('live');
      } else if (readOpenverseCache().length) {
        setItems(readOpenverseCache());
        setMode('cached');
      } else if (fallbackItems.length) {
        const savedItems = fallbackItems.map((item) => ({ ...item }));
        setItems(savedItems);
        setMode('saved');
        void translateGalleryItems(savedItems).then((translatedItems) => setItems((current) => {
          const byId = new Map(translatedItems.map((item) => [item.id, item]));
          return current.map((item) => byId.get(item.id) || item);
        }));
      } else {
        setItems([]);
        setMode('empty');
      }
    }
  }, [queries, fallbackItems]);

  useEffect(() => {
    void load(1);
  }, [load]);

  async function loadMore() {
    if (mode !== 'live' || loadingMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      await load(nextPage);
      setPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section className="alanaqa" dir="rtl" aria-label="معرض أيقونة الأناقة">
      <style>{CSS}</style>
      <header className="alanaqa__head">
        <div className="alanaqa__eyebrow">إلهام يومي بإطلالة رقيقة</div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
        {mode === 'saved' && <p className="alanaqa__note">تعذر جلب صور جديدة من API الآن؛ نعرض النسخة المضمنة مؤقتًا ويمكنكِ إعادة المحاولة.</p>}
        {mode === 'cached' && <p className="alanaqa__note">تعذر تحديث المصدر الآن؛ نعرض آخر صور تم جلبها من API.</p>}
        {mode === 'live' && error === 'partial' && <p className="alanaqa__note">تم جلب الصور من API، لكن بعض استعلامات البحث لم تستجب.</p>}
        {mode === 'empty' && <p className="alanaqa__note">لا توجد صور متاحة الآن. يمكنكِ المحاولة مرة أخرى.</p>}
      </header>
      <SwingContentIndex
        items={items}
        scope="elegance-gallery"
        getTitle={(item, index) => item.title || `إطلالة ${index + 1}`}
        getSearchText={(item, title) => [title, item.description, item.category, ...(item.tags || [])].join(' ')}
        loading={mode === 'loading'}
      />
      {mode === 'loading' && items.length === 0 && (
        <div className="alanaqa__grid" aria-busy="true" aria-label="جاري تحميل الصور">
          {Array.from({ length: 6 }).map((_, index) => <div className="alanaqa__card alanaqa__skeleton" key={index} />)}
        </div>
      )}
      {items.length > 0 && (
        <div className="alanaqa__grid">
          {items.map((item, index) => (
            <article className="alanaqa__card swing-index-target" id={getSwingMaterialId('elegance-gallery', item, index)} tabIndex={-1} key={item.id}>
              <div className="alanaqa__media" style={{ height: 'clamp(112px, 27vw, 132px)', maxHeight: '132px' }}>
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  style={{ width: '100%', height: '100%', maxHeight: '132px', objectFit: 'cover', display: 'block' }}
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
                    {item.tags.slice(0, 4).map((tag, index) => <li key={`${item.id}-tag-${index}`}>{tag}</li>)}
                  </ul>
                )}
                {item.source?.page_url && (
                  <a className="alanaqa__credit" href={item.source.page_url} target="_blank" rel="noopener noreferrer">
                    {item.source.creator ? `الصورة: ${item.source.creator}` : 'عرض المصدر'}
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {mode === 'live' && (
        <div className="alanaqa__more">
          <button type="button" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'جارٍ تحميل الصور…' : 'اكتشفي صورًا أكثر'}
          </button>
        </div>
      )}
      {mode === 'saved' && (
        <div className="alanaqa__more">
          <button type="button" onClick={() => { setMode('loading'); setPage(1); void load(1); }}>تحديث الصور</button>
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
.alanaqa__note{margin-top:8px!important;color:#8a6d3b!important;background:#fdf6e3;padding:8px 12px;border-radius:8px;font-size:.9rem}
.alanaqa__grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--gap);margin-top:16px;align-items:start}
@media(min-width:700px){.alanaqa__grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
.alanaqa__card{min-width:0;background:#fff;border:1px solid #f0e6e0;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 4px 14px rgba(77,43,54,.07)}
.alanaqa__media{height:clamp(112px,24vw,176px);min-height:0;max-height:176px;flex:none;background:#f4f0ed;overflow:hidden}
.alanaqa__media img{width:100%;height:100%;object-fit:cover;display:block}
.alanaqa__body{padding:10px 11px 13px;display:flex;flex-direction:column;gap:6px}
.alanaqa__body h3{margin:0;color:#59444b;font-size:.95rem;line-height:1.55}
.alanaqa__body p{margin:0;color:#6f6664;font-size:.82rem;line-height:1.65}
.alanaqa__tags{list-style:none;display:flex;flex-wrap:wrap;gap:5px;padding:0;margin:2px 0 0}
.alanaqa__tags li{font-size:.69rem;background:#f7f1ee;color:#76645c;border-radius:999px;padding:3px 8px}
.alanaqa__credit{margin-top:4px;font-size:.72rem;color:#9a7c83;text-decoration:none}
.alanaqa__credit:hover{text-decoration:underline}
.alanaqa__skeleton{height:270px;background:linear-gradient(90deg,#f4f0ed,#e9e2de,#f4f0ed);background-size:200% 100%;animation:alanaqa-sh 1.2s infinite}
@keyframes alanaqa-sh{0%{background-position:200% 0}100%{background-position:-200% 0}}
.alanaqa__more{display:flex;justify-content:center;margin:18px 0 8px}
.alanaqa__more button{background:#9d536c;color:#fff;border:0;border-radius:999px;padding:10px 20px;font:inherit;font-size:.9rem;cursor:pointer}
.alanaqa__more button:disabled{opacity:.6;cursor:default}
@media(max-width:520px){.alanaqa{--gap:10px}.alanaqa__media{height:clamp(112px,27vw,132px);max-height:132px}.alanaqa__body{padding:8px 9px 10px;gap:4px}.alanaqa__body h3{font-size:.86rem}.alanaqa__body p{font-size:.76rem}.alanaqa__tags{gap:3px}.alanaqa__tags li{font-size:.64rem;padding:2px 6px}.alanaqa__credit{font-size:.66rem}}
@media(prefers-reduced-motion:reduce){.alanaqa__skeleton{animation:none}}
`;
