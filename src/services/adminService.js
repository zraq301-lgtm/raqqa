import { CapacitorHttp } from '@capacitor/core';
import { cacheOfflineMedia, hydrateOfflineMedia } from './offlineMediaCache';
import { isCacheFresh, readPageCache, readRecentCache, writePageCache, writeRecentCache } from './contentCache';

const API_BASE = import.meta.env.VITE_RAQQA_API_BASE_URL || 'https://raqqa-backend.raqqa-api.workers.dev';
const FETCH_URL = `${API_BASE}/api/content`;
const TRAININGS_URL = `${API_BASE}/api/trainings`;

const parseResponseData = (data) => {
  const result = typeof data === 'string' ? JSON.parse(data) : data;
  if (result && typeof result === 'object' && !Array.isArray(result) && result.success === false) {
    throw new Error(result.error || 'content_api_error');
  }
  return result;
};

export const fetchTrainings = async (section) => {
  const cleanSection = String(section || '').replace(/['"]/g, '').trim();
  if (!cleanSection) return [];
  const cacheKey = `training:v2:${cleanSection}`;
  const cached = await readPageCache(cacheKey);
  if (isCacheFresh(cached)) return cached.items;
  try {
    const response = await CapacitorHttp.get({
      url: `${TRAININGS_URL}?section=${encodeURIComponent(cleanSection)}`,
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (response.status >= 400) throw new Error(`trainings_http_${response.status}`);
    const result = parseResponseData(response.data);
    const items = Array.isArray(result) ? result : Array.isArray(result?.items) ? result.items : [];
    await writePageCache(cacheKey, items);
    return items;
  } catch (error) {
    if (cached) return cached.items;
    throw error;
  }
};

export const fetchRecentContentFeed = async () => {
  const cached = await readRecentCache();
  if (cached?.items?.length && isCacheFresh(cached)) return cached.items;
  try {
    const response = await CapacitorHttp.get({
      url: `${FETCH_URL}/feed`,
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (response.status >= 400) throw new Error(`content_feed_http_${response.status}`);
    const result = parseResponseData(response.data);
    const items = Array.isArray(result?.items) ? result.items : [];
    if (items.length) await writeRecentCache(items);
    void cacheOfflineMedia('recent-feed', items).catch((error) => console.warn('[OfflineMediaCache] تعذر تجهيز الخلاصة دون إنترنت:', error?.message || error));
    return hydrateOfflineMedia(items);
  } catch (error) {
    if (cached?.items?.length) return cached.items;
    throw error;
  }
};

/**
 * دالة موحدة وجاهزة لجلب بيانات أي صفحة من السيرفر السحابي لـ رقة
 * @param {string} pageName - اسم الصفحة باللغة العربية (مثال: 'أيقونة الأناقة'، 'شغف وحرف')
 */
export const fetchPageData = async (pageName, options = {}) => {
  // 1. تنظيف اسم الصفحة من أي علامات تنصيص قد تأتي بالخطأ من واجهة المستخدم
  const cleanPageName = pageName.replace(/[\'"]/g, '').trim();
  const paginated = options?.pagination === true;
  const requestedLimit = Number(options?.limit);
  const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 200) : 200;
  const requestedOffset = Number(options?.offset);
  const offset = Number.isSafeInteger(requestedOffset) && requestedOffset >= 0 ? requestedOffset : 0;
  const category = typeof options?.category === 'string' ? options.category.trim() : '';
  const cacheKey = paginated
    ? `${cleanPageName}::pagination:${category || 'all'}:${limit}:${offset}`
    : cleanPageName;
  const cached = await readPageCache(cacheKey)
    || (paginated && offset === 0 && !category ? await readPageCache(cleanPageName) : null);
  const url = new URL(FETCH_URL);
  url.searchParams.set('section', cleanPageName);
  if (paginated) {
    url.searchParams.set('pagination', '1');
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('offset', String(offset));
    if (category) url.searchParams.set('category', category);
  }

  const requestOptions = {
    // 2. استخدام encodeURIComponent للتعامل الآمن مع الحروف العربية والمسافات في الرابط
    url: url.href,
    headers: { 
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache' // منع الكاش على مستوى محرك كاباسيتور لضمان جلب بيانات حية دائماً
    },
  };

  const cachedPage = () => ({
    items: cached.items,
    hasMore: typeof cached.hasMore === 'boolean' ? cached.hasMore : cached.items.length >= limit,
    nextOffset: Number.isSafeInteger(cached.nextOffset) ? cached.nextOffset : offset + cached.items.length,
  });
  if (cached?.items?.length && isCacheFresh(cached)) return paginated ? cachedPage() : cached.items;

  try {
    const response = await CapacitorHttp.get(requestOptions);
    if (response.status >= 400) throw new Error(`page_content_http_${response.status}`);
    
    // 3. رفض أغلفة أخطاء D1 قبل وصولها للصفحة أو الكاش.
    const result = parseResponseData(response.data);
    
    if (paginated) {
      const page = Array.isArray(result)
        ? { items: result, hasMore: result.length >= limit, nextOffset: offset + result.length }
        : result && typeof result === 'object' ? result : {};
      const items = Array.isArray(page.items) ? page.items : [];
      const hasMore = typeof page.hasMore === 'boolean' ? page.hasMore : items.length >= limit;
      const nextOffset = Number.isSafeInteger(page.nextOffset) ? page.nextOffset : offset + items.length;
      if (items.length) await writePageCache(cacheKey, items, { hasMore, nextOffset, limit, offset, category });
      void cacheOfflineMedia(cleanPageName, items).catch((error) => console.warn(`[OfflineMediaCache] تعذر تجهيز ${cleanPageName} دون إنترنت:`, error?.message || error));
      return { ...page, hasMore, nextOffset, items: await hydrateOfflineMedia(items) };
    }

    const items = Array.isArray(result)
      ? result
      : Array.isArray(result?.items)
        ? result.items
        : result && typeof result === 'object'
          ? [result]
          : [];
    if (items.length) await writePageCache(cacheKey, items);
    void cacheOfflineMedia(cleanPageName, items).catch((error) => console.warn(`[OfflineMediaCache] تعذر تجهيز ${cleanPageName} دون إنترنت:`, error?.message || error));
    console.log(`[Data Service] تم جلب بيانات [${cleanPageName}] بنجاح:`, result);
    if (Array.isArray(result)) return hydrateOfflineMedia(result);
    if (result && typeof result === 'object') return (await hydrateOfflineMedia([result]))[0];
    return result;
  } catch (error) {
    console.error(`[Data Service] خطأ في جلب صفحة [${cleanPageName}]:`, error);
    if (cached?.items?.length) {
      console.warn(`[Data Service] استخدام النسخة المحفوظة محليًا لصفحة [${cleanPageName}].`);
      return paginated ? cachedPage() : cached.items;
    }
    throw error;
  }
};
