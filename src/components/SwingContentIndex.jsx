import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

const stripMarkup = (value) => String(value ?? '')
  .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&quot;/gi, '"')
  .replace(/&#39;|&apos;/gi, "'")
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/\s+/g, ' ')
  .trim();

const normalizeSearchText = (value) => stripMarkup(value)
  .normalize('NFKC')
  .toLocaleLowerCase('ar')
  .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
  .replace(/[أإآ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ')
  .trim();

const getItemTitle = (item, index) => {
  const rawTitle = item?.title?.rendered
    || item?.article?.title?.rendered
    || item?.article?.title
    || item?.strMeal
    || item?.alt_description
    || item?.description
    || item?.name
    || (typeof item?.title === 'string' ? item.title : '');
  const title = stripMarkup(rawTitle);
  if (title) return title;

  const fallbackText = stripMarkup(item?.content?.rendered || item?.content || item?.article?.body || item?.body || '');
  if (fallbackText) return fallbackText.slice(0, 58);
  return `مادة ${index + 1}`;
};

const getItemSearchText = (item, title) => [
  title,
  item?.content?.rendered,
  item?.content,
  item?.article?.body,
  item?.article?.title,
  item?.body,
  item?.description,
  item?.strMeal,
  item?.strCategory,
  item?.strArea,
  item?.alt_description,
  item?.user?.name,
  ...(Array.isArray(item?.tags) ? item.tags.map((tag) => tag?.title || tag?.name || tag) : []),
].map(stripMarkup).filter(Boolean).join(' ');

const safeSegment = (value) => String(value ?? '')
  .normalize('NFKC')
  .replace(/[^a-zA-Z0-9_-]+/g, '-')
  .replace(/-+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 56) || 'item';

export const getSwingMaterialId = (scope, item, index) => {
  const identity = item?.id ?? item?.idMeal ?? item?.uuid ?? item?.lastUpdated ?? item?.slug ?? index;
  return `swing-material-${safeSegment(scope)}-${safeSegment(identity)}-${index}`;
};

export default function SwingContentIndex({
  items = [],
  scope = 'page',
  getTargetId,
  getTitle = getItemTitle,
  getSearchText = getItemSearchText,
  loading = false,
}) {
  const [query, setQuery] = useState('');
  const materials = useMemo(() => (Array.isArray(items) ? items : []).map((item, index) => {
    const title = stripMarkup(getTitle(item, index)) || `مادة ${index + 1}`;
    return {
      item,
      index,
      title,
      targetId: getTargetId ? getTargetId(item, index) : getSwingMaterialId(scope, item, index),
      searchText: normalizeSearchText(getSearchText(item, title, index)),
    };
  }), [getSearchText, getTargetId, getTitle, items, scope]);
  const normalizedQuery = normalizeSearchText(query);
  const visibleMaterials = normalizedQuery
    ? materials.filter((material) => material.searchText.includes(normalizedQuery))
    : materials;

  const jumpToMaterial = (targetId) => {
    const target = document.getElementById(targetId);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target.focus?.({ preventScroll: true });
  };

  return (
    <section className="swing-content-index" dir="rtl" aria-label="فهرس موضوعات الصفحة" aria-busy={loading && !materials.length}>
      <div className="swing-content-index-head">
        <div className="swing-content-index-title">
          <strong>فهرس الموضوعات</strong>
          <span aria-live="polite">{materials.length ? `${visibleMaterials.length} من ${materials.length}` : loading ? 'جارٍ التحميل…' : '0 موضوع'}</span>
        </div>
        <div className="swing-content-index-controls">
          <label className="swing-content-index-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحثي في الموضوعات"
              aria-label="ابحثي في موضوعات هذه الصفحة"
              disabled={!materials.length}
            />
          </label>
          <nav className="swing-content-index-items" aria-label="الوصول السريع إلى موضوعات الصفحة">
            {!materials.length ? (
              <span className="swing-content-index-empty">{loading ? 'جارٍ تحميل موضوعات هذا القسم…' : 'لا توجد موضوعات متاحة في هذا القسم الآن.'}</span>
            ) : visibleMaterials.length ? visibleMaterials.map((material) => (
              <button
                key={material.targetId}
                type="button"
                className="swing-content-index-item"
                title={material.title}
                onClick={() => jumpToMaterial(material.targetId)}
              >
                {material.title}
              </button>
            )) : (
              <span className="swing-content-index-empty">لا يوجد موضوع يطابق البحث.</span>
            )}
          </nav>
        </div>
      </div>
    </section>
  );
}
