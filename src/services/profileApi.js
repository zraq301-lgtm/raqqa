import { apiUrl } from '../config/apiConfig';
import { getInternalProfile, getCloudflareAuthHeaders, updateInternalProfile } from './authService';
import { chatWithRaqqaAi } from './aiClient';

export const cloudflareRequest = async (path, options = {}) => {
  const headers = new Headers(await getCloudflareAuthHeaders(options.headers || {}));
  if (!headers.has('Content-Type') && options.body !== undefined && !(typeof FormData !== 'undefined' && options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(apiUrl(path), { ...options, headers });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    try {
      const payload = JSON.parse(detail);
      throw new Error(payload.detail || payload.error || `Cloudflare API request failed (${response.status})`);
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error(detail || `Cloudflare API request failed (${response.status})`);
      throw error;
    }
  }
  const contentType = response.headers.get('content-type') || '';
  return contentType.includes('application/json') ? response.json() : response.text();
};

export const postApi = (path, data, options = {}) => cloudflareRequest(path, {
  ...options,
  method: 'POST',
  body: JSON.stringify(data),
});

export const bootstrapProfile = (payload) => postApi('api/auth/bootstrap', payload);
export const getProfile = async () => {
  try { return await cloudflareRequest('api/profile'); }
  catch (error) { console.warn('تعذر قراءة البروفايل من الخادم، استخدام النسخة المحلية:', error?.message || error); return { profile: getInternalProfile() }; }
};
export const updateProfile = async (payload) => {
  try {
    const result = await cloudflareRequest('api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'application/json' },
    });
    if (result?.profile) updateInternalProfile(result.profile);
    return result;
  } catch (error) {
    console.warn('تعذر تحديث البروفايل على الخادم، حفظ النسخة المحلية:', error?.message || error);
    return { profile: updateInternalProfile(payload) };
  }
};

export const deleteProfile = () => cloudflareRequest('api/profile', { method: 'DELETE' });

export const uploadAvatar = async (file) => {
  const form = new FormData();
  form.append('file', file, file.name || `avatar-${Date.now()}.jpg`);
  return cloudflareRequest('api/profile/avatar', { method: 'POST', body: form });
};

export const fetchAi = (payload = {}) => chatWithRaqqaAi({
  specialty: payload.specialty || payload.topic || 'health',
  messages: payload.messages || [{ role: 'user', content: String(payload.prompt || payload.text || payload.input || '') }],
  context: payload.context,
  maxTokens: payload.maxTokens,
});

// Strict APIs: callers that require a signed-in user's cloud data should keep errors.
export const saveHealthRecord = (category, data, options = {}) => postApi('api/health/records', {
  id: options.id,
  category,
  data,
  recordedAt: options.recordedAt || new Date().toISOString(),
});

// حفظ مدخلات نماذج الصحة لا يعتمد على نجاح تحليل الذكاء الاصطناعي.
// يرسل هذا الغلاف نسخة ثابتة من السجل حتى يستطيع Backend تخزينها في JSONB/Neon
// ويعيد الخطأ للواجهة بدل تحويل فشل المزامنة إلى نجاح محلي مضلل.
export const saveHealthInput = (category, input, options = {}) => {
  const recordedAt = options.recordedAt || new Date().toISOString();
  return saveHealthRecord(category, {
    schemaVersion: options.schemaVersion || 1,
    input,
    source: options.source || 'health-page',
    recordedAt,
    ...(options.metadata ? { metadata: options.metadata } : {}),
  }, {
    id: options.id || `${category}-current`,
    recordedAt,
  });
};

export const getHealthRecords = (category) =>
  cloudflareRequest(`api/health/records${category ? `?category=${encodeURIComponent(category)}` : ''}`);

export const deleteHealthRecord = (id) =>
  cloudflareRequest(`api/health/records?id=${encodeURIComponent(id)}`, { method: 'DELETE' });

export const saveScheduledNotification = (payload) => postApi('api/notifications', payload);

// Optional persistence for AI flows. AI/local Android notifications must not fail
// just because the user is signed out or the cloud is temporarily unavailable.
const reportOptionalPersistence = (operation, error) => {
  console.warn(`[Raqqa] ${operation} skipped; AI result remains available locally.`, error);
  return null;
};

export const persistAiHealthRecord = async (category, data, options = {}) => {
  if (!getInternalProfile()) return null;
  try {
    return await saveHealthRecord(category, data, options);
  } catch (error) {
    return reportOptionalPersistence('health record persistence', error);
  }
};

export const persistAiScheduledNotification = async (payload) => {
  if (!getInternalProfile()) return null;
  try {
    return await saveScheduledNotification(payload);
  } catch (error) {
    return reportOptionalPersistence('scheduled notification persistence', error);
  }
};
