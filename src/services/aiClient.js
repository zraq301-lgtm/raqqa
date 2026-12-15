import { getCloudflareAuthHeaders, getInternalProfile } from './authService';

export const AI_SERVICE_BASE = (import.meta.env.VITE_RAQQA_AI_URL || 'https://raqqa-ai.raqqa-api.workers.dev').replace(/\/$/, '');

async function request(path, payload) {
  if (!getInternalProfile()) throw new Error('سجّلي الدخول بالبروفايل أولًا لاستخدام المساعد.');
  const headers = await getCloudflareAuthHeaders({ 'Content-Type': 'application/json' });
  const response = await fetch(`${AI_SERVICE_BASE}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result?.detail || result?.error;
    if (response.status === 503) throw new Error('خدمة الذكاء مشغولة مؤقتًا. جرّبي مرة أخرى بعد قليل.');
    throw new Error(detail || `تعذر إكمال طلب الذكاء (${response.status}).`);
  }
  return result;
}

export const chatWithRaqqaAi = (payload) => request('/api/chat', payload);
export const generateRaqqaImage = (payload) => request('/api/image', payload);
export const getRaqqaAiSpecialties = async () => {
  const response = await fetch(`${AI_SERVICE_BASE}/api/specialties`);
  if (!response.ok) throw new Error(`تعذر قراءة تخصصات الذكاء (${response.status}).`);
  return response.json();
};

export const replyText = (result) => String(result?.reply || result?.message || result?.content || '').trim();
