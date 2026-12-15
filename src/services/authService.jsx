const PROFILE_STORAGE_KEY = 'raqqa_internal_profile';

const readStoredProfile = () => {
  try {
    const raw = globalThis.localStorage?.getItem(PROFILE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn('تعذر قراءة بروفايل رِقّة الداخلي:', error?.message || error);
    return null;
  }
};

const writeStoredProfile = (profile) => {
  globalThis.localStorage?.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  return profile;
};

const createInternalId = () => {
  try {
    if (globalThis.crypto?.randomUUID) return `profile_${globalThis.crypto.randomUUID()}`;
  } catch { /* استخدم البديل أدناه */ }
  return `profile_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

export const getInternalProfile = () => readStoredProfile();

export const signInWithProfile = (name, age) => {
  const displayName = String(name || '').trim();
  const numericAge = Number(age);
  if (!displayName) return { success: false, error: 'اكتبي اسمك أولًا.' };
  if (!Number.isInteger(numericAge) || numericAge < 13 || numericAge > 120) {
    return { success: false, error: 'اكتبي عمرًا صحيحًا بين 13 و120 سنة.' };
  }

  const existing = readStoredProfile();
  const profile = {
    ...(existing || {}),
    id: existing?.id || createInternalId(),
    display_name: displayName,
    name: displayName,
    age: numericAge,
    username_slug: existing?.username_slug || displayName.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '_').replace(/^_|_$/g, '').slice(0, 32),
    created_at: existing?.created_at || new Date().toISOString(),
    auth_provider: 'internal_profile',
  };
  return { success: true, profile: writeStoredProfile(profile) };
};

export const updateInternalProfile = (changes = {}) => {
  const current = readStoredProfile();
  if (!current) return null;
  return writeStoredProfile({ ...current, ...changes });
};

export const clearInternalProfile = () => {
  try { globalThis.localStorage?.removeItem(PROFILE_STORAGE_KEY); } catch { /* لا شيء */ }
};

export const getFirebaseIdToken = async () => null;
export const getCloudflareAuthHeaders = async (headers = {}) => {
  const profile = readStoredProfile();
  return {
    ...headers,
    ...(profile?.id ? { 'X-Internal-Profile-Id': profile.id } : {}),
    ...(profile?.display_name ? { 'X-Internal-Profile-Name': encodeURIComponent(profile.display_name) } : {}),
  };
};
export const fetchWithCloudflareAuth = async (input, init = {}) => fetch(input, { ...init, headers: await getCloudflareAuthHeaders(init.headers || {}) });

export const signInWithGoogle = async () => ({ success: false, error: 'تسجيل الدخول عبر Google متوقف. استخدمي اسم البروفايل.' });
export const bootstrapFirebaseUser = async () => readStoredProfile();
export const onAuthStateChanged = (callback) => {
  callback(readStoredProfile());
  return () => {};
};

export const signOut = async () => {
  clearInternalProfile();
  try {
    const storage = globalThis.localStorage;
    ['raqqa_local_reminders', 'menstrual_data', 'last_prediction', 'menstrual_records', 'menstrual_reminder_time', 'chat_history', 'lady_lactation', 'lactation_history', 'lady_doctor', 'saved_reports', 'lady_fitness', 'roqa_alarms', 'roqa_chat_history', 'preg_ai_v3', 'saved_preg_month'].forEach((key) => storage?.removeItem(key));
  } catch (error) { console.warn('Local data cleanup skipped:', error?.message || error); }
};

export { PROFILE_STORAGE_KEY };
