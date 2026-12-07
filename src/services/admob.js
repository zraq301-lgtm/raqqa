import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPosition,
  BannerAdSize,
} from '@capacitor-community/admob';

const TEST_IDS = {
  android: 'ca-app-pub-3940256099942544/6300978111',
  ios: 'ca-app-pub-3940256099942544/2934735716',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  native: 'ca-app-pub-3940256099942544/2247696110',
  app_open: 'ca-app-pub-3940256099942544/9257395921',
};

const PRODUCTION_IDS = {
  android: 'ca-app-pub-8025494804759906/8099917959',
  ios: '',
};

// Android units supplied for the Raqqa AdMob app.
export const ANDROID_AD_UNIT_IDS = Object.freeze({
  banner: 'ca-app-pub-8025494804759906/8099917959',
  interstitial: 'ca-app-pub-8025494804759906/1729950724',
  native: 'ca-app-pub-8025494804759906/5692925664',
  rewarded: 'ca-app-pub-8025494804759906/8319089005',
  app_open: 'ca-app-pub-8025494804759906/5202291871',
});

const IOS_TEST_AD_UNIT_IDS = Object.freeze({
  banner: 'ca-app-pub-3940256099942544/2934735716',
  interstitial: 'ca-app-pub-3940256099942544/4411468910',
  rewarded: 'ca-app-pub-3940256099942544/1712485313',
  rewarded_interstitial: 'ca-app-pub-3940256099942544/6978759866',
});

let initialized = false;
let initializationPromise = null;
let visibleConsumers = 0;
const USE_TEST_ADS = true;
// لا يبدأ Native AdMob إلا إذا فعّله بناء CI صراحة؛ بدء SDK أثناء أول شاشة
// قد يغلق التطبيق قبل ظهور الواجهة عند وجود عدم توافق في native mediation.
const ADMOB_ENABLED = import.meta.env.VITE_ADMOB_ENABLED === 'true';

function nativePlatform() {
  const platform = Capacitor.getPlatform();
  return platform === 'android' || platform === 'ios' ? platform : null;
}

function configuredAdUnitId(platform) {
  if (isTestingPlatform(platform)) return TEST_IDS[platform];
  const configured = platform === 'android'
    ? import.meta.env.VITE_ADMOB_ANDROID_BANNER_ID
    : import.meta.env.VITE_ADMOB_IOS_BANNER_ID;
  // iOS remains on Google's test ID until the owner supplies its production ID.
  return configured || PRODUCTION_IDS[platform] || TEST_IDS[platform];
}

function isTestingPlatform(platform) {
  const explicit = import.meta.env.VITE_ADMOB_TEST_MODE;
  if (explicit !== undefined) return explicit !== 'false';
  return USE_TEST_ADS;
}

export function isNativeAdMobPlatform() {
  return ADMOB_ENABLED && Boolean(nativePlatform());
}

export function getAdMobUnitId(type = 'banner') {
  const platform = nativePlatform();
  if (isTestingPlatform(platform)) return TEST_IDS[type] || TEST_IDS[platform];
  if (platform === 'android') return ANDROID_AD_UNIT_IDS[type] || (type === 'rewarded_interstitial' ? ANDROID_AD_UNIT_IDS.rewarded : ANDROID_AD_UNIT_IDS.banner);
  if (platform === 'ios') return IOS_TEST_AD_UNIT_IDS[type] || IOS_TEST_AD_UNIT_IDS.banner;
  return '';
}

export async function initializeAdMob() {
  const platform = nativePlatform();
  if (!ADMOB_ENABLED || !platform) return false;
  if (initialized) return true;
  if (initializationPromise) return initializationPromise;

  initializationPromise = (async () => {
    try {
      await AdMob.initialize({
        initializeForTesting: isTestingPlatform(platform),
        maxAdContentRating: 'MatureAudience',
      });
      let consent = await AdMob.requestConsentInfo();
      if (consent.status === AdmobConsentStatus.REQUIRED && consent.isConsentFormAvailable) {
        consent = await AdMob.showConsentForm();
      }
      if (![AdmobConsentStatus.NOT_REQUIRED, AdmobConsentStatus.OBTAINED].includes(consent.status)) {
        console.warn('AdMob ads will stay hidden until valid consent is available.');
        return false;
      }
      initialized = true;
      return true;
    } catch (error) {
      console.warn('AdMob initialization or consent failed; ads remain hidden:', error);
      return false;
    } finally {
      initializationPromise = null;
    }
  })();

  return initializationPromise;
}

export async function showNativeBanner() {
  const platform = nativePlatform();
  if (!platform) return;

  visibleConsumers += 1;
  if (visibleConsumers > 1) return;

  const ready = await initializeAdMob();
  if (!ready) {
    visibleConsumers = 0;
    return;
  }
  await AdMob.showBanner({
    adId: configuredAdUnitId(platform),
    adSize: BannerAdSize.ADAPTIVE_BANNER,
    position: BannerAdPosition.BOTTOM_CENTER,
    // اترك مساحة شريط الأيقونات السفلي ظاهرًا فوق الإعلان.
    margin: 80,
    isTesting: isTestingPlatform(platform),
  });
}

export async function hideNativeBanner() {
  if (!nativePlatform()) return;
  visibleConsumers = Math.max(0, visibleConsumers - 1);
  if (visibleConsumers === 0) await AdMob.hideBanner();
}

export async function prepareInterstitial() {
  const platform = nativePlatform();
  if (!platform) return;
  if (!await initializeAdMob()) return;
  return AdMob.prepareInterstitial({
    adId: getAdMobUnitId('interstitial'),
    isTesting: isTestingPlatform(platform),
  });
}

export async function showInterstitial() {
  if (!nativePlatform() || !initialized) return;
  await AdMob.showInterstitial();
}

export async function prepareRewarded() {
  const platform = nativePlatform();
  if (!platform) return;
  if (!await initializeAdMob()) return;
  return AdMob.prepareRewardVideoAd({
    adId: getAdMobUnitId('rewarded'),
    isTesting: isTestingPlatform(platform),
  });
}

export async function showRewarded() {
  if (!nativePlatform() || !initialized) return null;
  return AdMob.showRewardVideoAd();
}

export async function prepareRewardedInterstitial() {
  const platform = nativePlatform();
  if (!platform) return;
  if (!await initializeAdMob()) return;
  return AdMob.prepareRewardInterstitialAd({
    adId: getAdMobUnitId('rewarded_interstitial'),
    isTesting: isTestingPlatform(platform),
  });
}

export async function showRewardedInterstitial() {
  if (!nativePlatform() || !initialized) return null;
  return AdMob.showRewardInterstitialAd();
}

export function getAdMobMode() {
  const platform = nativePlatform();
  return platform && isTestingPlatform(platform) ? 'test' : 'production';
}
