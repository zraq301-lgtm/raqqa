import { Capacitor } from '@capacitor/core';
import { LiveUpdate } from '@capawesome/capacitor-live-update';

const MANIFEST_URL = 'https://github.com/zraq301-lgtm/raqqa/releases/download/ota-admin/raqqa-admin-ota-manifest.json';
const NATIVE_COMPATIBILITY = '1';

let updateCheckStarted = false;

async function fetchManifest() {
  const url = `${MANIFEST_URL}?t=${Date.now()}`;
  if (Capacitor.isNativePlatform()) {
    const { CapacitorHttp } = await import('@capacitor/core');
    const nativeResponse = await CapacitorHttp.get({ url, headers: { Accept: 'application/json' } });
    if (nativeResponse.status < 200 || nativeResponse.status >= 300) {
      throw new Error(`GitHub OTA manifest request failed: ${nativeResponse.status}`);
    }
    return typeof nativeResponse.data === 'string' ? JSON.parse(nativeResponse.data) : nativeResponse.data;
  }

  const response = await fetch(url, {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`GitHub OTA manifest request failed: ${response.status}`);
  }

  return response.json();
}

export async function initializeGithubLiveUpdate() {
  if (!Capacitor.isNativePlatform() || updateCheckStarted) return;
  updateCheckStarted = true;

  try {
    await LiveUpdate.ready();

    const current = await LiveUpdate.getCurrentBundle();
    const manifest = await fetchManifest();

    if (
      !manifest?.bundleId ||
      !manifest?.url ||
      manifest.nativeCompatibility !== NATIVE_COMPATIBILITY ||
      current.bundleId === manifest.bundleId
    ) {
      return;
    }

    await LiveUpdate.downloadBundle({
      artifactType: 'zip',
      bundleId: manifest.bundleId,
      checksum: manifest.checksum,
      url: manifest.url,
    });

    await LiveUpdate.setNextBundle({ bundleId: manifest.bundleId });
    await LiveUpdate.reload();
  } catch (error) {
    console.warn('[GitHub OTA] Update skipped:', error);
  }
}
