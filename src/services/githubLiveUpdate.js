import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { App } from '@capacitor/app';
import { LiveUpdate } from '@capawesome/capacitor-live-update';

const MANIFEST_URLS = [
  'https://raqqa-ota.pages.dev/ota/raqqa-ota-manifest.json',
  'https://github.com/zraq301-lgtm/raqqa/releases/download/ota-main/raqqa-ota-manifest.json',
];
const NATIVE_COMPATIBILITY = '1';
// لا نستبدل الواجهة المضمنة تلقائيًا في نسخ الإنتاج. تفعيل OTA يحتاج
// VITE_OTA_ENABLED=true صراحة بعد التحقق من الحزمة المنشورة.
const OTA_ENABLED = import.meta.env.VITE_OTA_ENABLED === 'true';
let updateCheckStarted = false;
let updateCheckPromise = null;

async function fetchManifest() {
  let lastError;
  for (const baseUrl of MANIFEST_URLS) {
    const separator = baseUrl.includes('?') ? '&' : '?';
    const url = `${baseUrl}${separator}client=v3&t=${Date.now()}`;
    try {
      if (Capacitor.isNativePlatform()) {
        const response = await CapacitorHttp.get({ url, headers: { Accept: 'application/json' } });
        if (response.status < 200 || response.status >= 300) throw new Error(`OTA manifest request failed: ${response.status}`);
        return typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
      }
      const response = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`OTA manifest request failed: ${response.status}`);
      return response.json();
    } catch (error) {
      lastError = error;
      console.warn(`[OTA] Source unavailable: ${baseUrl}`, error);
    }
  }
  throw lastError || new Error('No OTA manifest source is available');
}

async function checkAndApplyUpdate() {
  if (updateCheckPromise) return updateCheckPromise;
  updateCheckPromise = (async () => {
    // يفحص الـmanifest عند كل تشغيل وعودة للتطبيق، ويحمّل فقط bundleId الجديد.
    await LiveUpdate.ready();
    const [current, manifest] = await Promise.all([LiveUpdate.getCurrentBundle(), fetchManifest()]);
    const currentBundleId = current?.bundleId || null;
    if (!manifest?.bundleId || !manifest?.url || manifest.nativeCompatibility !== NATIVE_COMPATIBILITY) return false;
    if (currentBundleId === manifest.bundleId) return false;
    await LiveUpdate.downloadBundle({
      artifactType: 'zip',
      bundleId: manifest.bundleId,
      checksum: manifest.checksum,
      url: manifest.url,
    });
    await LiveUpdate.setNextBundle({ bundleId: manifest.bundleId });
    await LiveUpdate.reload();
    return true;
  })();
  try {
    return await updateCheckPromise;
  } finally {
    updateCheckPromise = null;
  }
}

export async function initializeGithubLiveUpdate() {
  if (!OTA_ENABLED || !Capacitor.isNativePlatform() || updateCheckStarted) {
    if (Capacitor.isNativePlatform() && !OTA_ENABLED) console.info('[GitHub OTA] Disabled; using bundled UI.');
    return;
  }
  updateCheckStarted = true;
  const run = async () => {
    try {
      await checkAndApplyUpdate();
    } catch (error) {
      console.warn('[GitHub OTA] Update skipped; retrying once:', error);
      setTimeout(async () => {
        try { await checkAndApplyUpdate(); }
        catch (retryError) { console.warn('[GitHub OTA] Retry skipped:', retryError); }
      }, 2500);
    }
  };
  // ننتظر تحميل WebView قليلًا حتى لا يتسابق OTA مع شاشة البداية.
  setTimeout(run, 1200);
  // إذا كان التطبيق مفتوحًا وقت نشر OTA، افحص النسخة عند عودته للواجهة.
  await App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) run();
  });
}
