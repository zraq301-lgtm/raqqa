import React, { useEffect, useState } from 'react';
import { getAdminApiToken, getAppTheme, saveAppTheme } from '../services/adminService';
import AdminTokenField from '../components/AdminTokenField';

const facebookPageHosts = new Set(['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.me', 'www.fb.me']);

function isValidFacebookPageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && facebookPageHosts.has(url.hostname.toLowerCase()) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const defaults = {
  primaryColor: '#e94d7b',
  accentColor: '#c93764',
  backgroundColor: '#fff8fa',
  fontFamily: 'Tajawal',
  branding: { enabled: true, name: 'رِقّة', color: '#b12a68', fontFamily: 'Tajawal', fontSize: '32px', fontWeight: '800', letterSpacing: '0px' },
  pages: {
    health: { label: 'صحتك', icon: '🩺' },
    'health.whispers': { label: 'همسات أنثى', icon: '🌷' },
    feelings: { label: 'المشاعر', icon: '🌸' },
    intimacy: { label: 'الحميمية', icon: '💗' },
    swing: { label: 'الأرجوحة', icon: '🌿' },
    insight: { label: 'الإشراقة', icon: '💡' },
    videos: { label: 'مكتبة الفيديوهات', icon: '🎬' },
    virtualWorld: { label: 'عالم رقة', icon: '🌌' },
    'health.menstrual': { label: 'الحيض', icon: '🌙' },
    'health.advice': { label: 'نصيحة طبيب', icon: '🩺' },
    'health.pregnancy': { label: 'الحمل', icon: '💗' },
    'health.motherhood': { label: 'الأمومة', icon: '🌸' },
    'health.doctor': { label: 'الطبيب', icon: '🩺' },
    'health.fitness': { label: 'الرشاقة', icon: '🌿' },
    'health.lactation': { label: 'الرضاعة', icon: '🍼' },
    'swing.Home': { label: 'الرئيسية', icon: '🏠' },
    'swing.EleganceIcon': { label: 'أيقونة الأناقة', icon: '✨' },
    'swing.PassionsCrafts': { label: 'شغف وحرف', icon: '🎨' },
    'swing.MotherhoodHaven': { label: 'ملاذ الأمومة', icon: '🍼' },
    'swing.WellnessOasis': { label: 'واحة العافية', icon: '🌿' },
    'swing.CulinaryArts': { label: 'فنون الطهي', icon: '🍳' },
    'swing.EmpowermentPaths': { label: 'دروب التمكين', icon: '🚀' },
    'swing.HomeCorners': { label: 'زوايا المنزل', icon: '🏡' },
    'swing.SoulsLounge': { label: 'رواق الأرواح', icon: '🌙' },
    'swing.LittleOnesAcademy': { label: 'أكاديمية الصغار', icon: '🧸' },
    __socialLinks: { facebookPageUrl: '' },
  },
  celebration: { type: 'none', endAt: null },
};

const mainPages = [
  ['health', 'الصحة'], ['feelings', 'المشاعر'], ['intimacy', 'الحميمية'], ['swing', 'الأرجوحة'],
  ['insight', 'الإشراقة'], ['videos', 'مكتبة الفيديوهات'], ['virtualWorld', 'عالم رقة'],
];
const healthPages = [
  ['health.whispers', 'همسات أنثى'], ['health.menstrual', 'الحيض'], ['health.advice', 'نصيحة طبيب'], ['health.pregnancy', 'الحمل'],
  ['health.motherhood', 'الأمومة'], ['health.doctor', 'الطبيب'], ['health.fitness', 'الرشاقة'], ['health.lactation', 'الرضاعة'],
];
const swingPages = [
  ['swing.Home', 'الرئيسية'], ['swing.EleganceIcon', 'أيقونة الأناقة'], ['swing.PassionsCrafts', 'شغف وحرف'],
  ['swing.MotherhoodHaven', 'ملاذ الأمومة'], ['swing.WellnessOasis', 'واحة العافية'], ['swing.CulinaryArts', 'فنون الطهي'],
  ['swing.EmpowermentPaths', 'دروب التمكين'], ['swing.HomeCorners', 'زوايا المنزل'], ['swing.SoulsLounge', 'رواق الأرواح'],
  ['swing.LittleOnesAcademy', 'أكاديمية الصغار'],
];
const fontOptions = ['Tajawal', 'Cairo', 'Almarai', 'Noto Naskh Arabic', 'Changa', 'IBM Plex Sans Arabic'];
const iconOptions = ['🌷', '♡', '♥', '🌸', '✨', '⭐', '🌙', '🌿', '🍼', '🎨', '🚀', '🧸', '🍳', '🏡', '🏠', '🎬', '🌌', '💡', '💗', '🪷', '📚', '🩺', '💬', '🧘'];
const celebrationOptions = [
  ['none', 'بدون مؤثرات'], ['hearts', 'قلوب متطايرة'], ['stars', 'نجوم لامعة'],
  ['hearts-stars', 'قلوب ونجوم'], ['confetti', 'قصاصات احتفال'],
];

function mergeSettings(remote) {
  const remoteBranding = remote?.branding && typeof remote.branding === 'object'
    ? remote.branding
    : remote?.pages?.__branding;
  const branding = { ...defaults.branding, ...(remoteBranding || {}) };
  if (!remoteBranding?.fontSize || remoteBranding.fontSize === '24px') branding.fontSize = defaults.branding.fontSize;
  if (typeof remoteBranding?.enabled !== 'boolean') branding.enabled = defaults.branding.enabled;
  return {
    ...defaults,
    ...(remote || {}),
    pages: Object.fromEntries(Object.entries(defaults.pages).map(([key, page]) => [key, { ...page, ...(remote?.pages?.[key] || {}) }])),
    celebration: { ...defaults.celebration, ...(remote?.celebration || {}) },
    branding,
  };
}

function todayEndIso() {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return end.toISOString();
}

export default function ThemeManager() {
  const [settings, setSettings] = useState(defaults);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getAppTheme()
      .then((remote) => { if (active) setSettings(mergeSettings(remote)); })
      .catch(() => { if (active) setMessage({ type: 'error', text: 'تعذر تحميل المظهر الحالي؛ يمكنكِ ضبطه ثم حفظه.' }); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const updatePage = (key, field, value) => {
    setSettings((current) => ({
      ...current,
      pages: { ...current.pages, [key]: { ...current.pages[key], [field]: value } },
    }));
  };

  const persist = async (next, successText) => {
    if (!getAdminApiToken()) {
      setMessage({ type: 'error', text: 'أدخلي رمز الإدارة واحفظيه أولًا.' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const saved = await saveAppTheme(next);
      setSettings(mergeSettings(saved));
      setMessage({ type: 'success', text: successText });
    } catch (error) {
      const reason = error.message === 'admin_authorization_required' ? 'رمز الإدارة غير صحيح.' : error.message;
      setMessage({ type: 'error', text: reason || 'تعذر حفظ الإعدادات.' });
    } finally {
      setSaving(false);
    }
  };

  const saveDesign = () => {
    const facebookPageUrl = String(settings.pages?.__socialLinks?.facebookPageUrl || '').trim();
    if (facebookPageUrl && !isValidFacebookPageUrl(facebookPageUrl)) {
      setMessage({ type: 'error', text: 'أدخلي رابط HTTPS صالحًا من facebook.com أو fb.me.' });
      return;
    }
    const next = {
      ...settings,
      pages: { ...settings.pages, __socialLinks: { ...(settings.pages?.__socialLinks || {}), facebookPageUrl } },
    };
    setSettings(next);
    persist(next, 'تم حفظ ألوان التطبيق ومظهره وأسماء الصفحات ورابط التواصل.');
  };
  const startCelebration = () => {
    if (settings.celebration.type === 'none') {
      setMessage({ type: 'error', text: 'اختاري نوع المؤثرات أولًا.' });
      return;
    }
    const next = { ...settings, celebration: { type: settings.celebration.type, endAt: todayEndIso() } };
    setSettings(next);
    persist(next, 'بدأ احتفال اليوم وسيُوقف تلقائيًا عند منتصف الليل حسب توقيت الجهاز.');
  };
  const stopCelebration = () => {
    const next = { ...settings, celebration: { type: 'none', endAt: null } };
    setSettings(next);
    persist(next, 'تم إيقاف المؤثرات.');
  };

  const renderPageRows = (pages, group) => (
    <div className="theme-page-grid">
      {pages.map(([key, fallbackLabel]) => (
        <div className="theme-page-row" key={key}>
          <strong>{fallbackLabel}</strong>
          <label className="field">
            <span>اسم العرض</span>
            <input maxLength={32} value={settings.pages[key]?.label || ''} onChange={(event) => updatePage(key, 'label', event.target.value)} aria-label={`اسم ${fallbackLabel}`} />
          </label>
          <label className="field theme-icon-field">
            <span>الأيقونة</span>
            <select value={settings.pages[key]?.icon || ''} onChange={(event) => updatePage(key, 'icon', event.target.value)} aria-label={`أيقونة ${fallbackLabel}`}>
              {iconOptions.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
            </select>
          </label>
          <div className="theme-page-customization">
            <label className="field"><span>لون الأيقونة والعناصر</span><input type="color" value={settings.pages[key]?.accentColor || settings.accentColor} onChange={(event) => updatePage(key, 'accentColor', event.target.value)} /></label>
            <label className="field"><span>لون الكلمات</span><input type="color" value={settings.pages[key]?.textColor || '#3e3037'} onChange={(event) => updatePage(key, 'textColor', event.target.value)} /></label>
            <label className="field"><span>لون الخلفية</span><input type="color" value={settings.pages[key]?.backgroundColor || settings.backgroundColor} onChange={(event) => updatePage(key, 'backgroundColor', event.target.value)} /></label>
            <label className="field"><span>خط الصفحة</span><select value={settings.pages[key]?.fontFamily || settings.fontFamily} onChange={(event) => updatePage(key, 'fontFamily', event.target.value)}>{fontOptions.map((font) => <option key={font} value={font}>{font}</option>)}</select></label>
            <label className="field"><span>صورة خلفية HTTPS (اختياري)</span><input type="url" dir="ltr" value={settings.pages[key]?.backgroundImageUrl || ''} onChange={(event) => updatePage(key, 'backgroundImageUrl', event.target.value)} placeholder="https://…" /></label>
            <label className="field"><span>{key === 'videos' || key === 'virtualWorld' ? 'رابط أيقونة الإدارة HTTPS' : 'صورة أيقونة HTTPS (اختياري)'}</span><input type="url" dir="ltr" value={settings.pages[key]?.iconImageUrl || ''} onChange={(event) => updatePage(key, 'iconImageUrl', event.target.value)} placeholder="https://…" /></label>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="admin-page">
      <div className="admin-intro">
        <h2>المظهر والاحتفالات</h2>
        <p>إدارة الألوان والخلفية والخط وأيقونات وأسماء صفحات التطبيق. تختفي مؤثرات الاحتفال تلقائيًا في نهاية اليوم.</p>
      </div>
      {message && <div className={`notice ${message.type}`} role="status">{message.text}</div>}
      <AdminTokenField />
      {loading ? <div className="empty-state">جارٍ تحميل إعدادات التطبيق…</div> : (
        <>
          <section className="admin-card">
            <h3>شعار رِقّة في رأس الواجهة</h3>
            <p className="card-description">يظهر الشعار في موضع مركزي بارز داخل رأس التطبيق، مستقلًا عن اختصارات الصفحات. يمكنكِ إظهاره أو إخفاؤه وتغيير اسمه ولونه وخطه وحجمه.</p>
            <div className="form-grid"><label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><input type="checkbox" role="switch" checked={settings.branding.enabled !== false} onChange={(event) => setSettings((current) => ({ ...current, branding: { ...current.branding, enabled: event.target.checked } }))} /><span>إظهار كلمة رِقّة</span></label><label className="field"><span>اسم العلامة</span><input maxLength={24} value={settings.branding.name} onChange={(event) => setSettings((current) => ({ ...current, branding: { ...current.branding, name: event.target.value } }))} /></label><label className="field"><span>خط الاسم</span><select value={settings.branding.fontFamily} onChange={(event) => setSettings((current) => ({ ...current, branding: { ...current.branding, fontFamily: event.target.value } }))}>{fontOptions.map((font) => <option key={font}>{font}</option>)}</select></label><label className="field"><span>لون الاسم</span><input type="color" value={settings.branding.color} onChange={(event) => setSettings((current) => ({ ...current, branding: { ...current.branding, color: event.target.value } }))} /></label><label className="field"><span>حجم الاسم: {settings.branding.fontSize}</span><input type="range" min="30" max="48" step="1" value={Number.parseFloat(settings.branding.fontSize) || 32} onChange={(event) => setSettings((current) => ({ ...current, branding: { ...current.branding, fontSize: `${event.target.value}px` } }))} /></label><label className="field"><span>وزن الاسم</span><select value={settings.branding.fontWeight} onChange={(event) => setSettings((current) => ({ ...current, branding: { ...current.branding, fontWeight: event.target.value } }))}><option value="400">عادي</option><option value="500">متوسط</option><option value="700">عريض</option><option value="800">عريض جدًا</option></select></label><label className="field"><span>تباعد الحروف</span><input type="text" value={settings.branding.letterSpacing} onChange={(event) => setSettings((current) => ({ ...current, branding: { ...current.branding, letterSpacing: event.target.value } }))} placeholder="0px" /></label></div>
            <div className="brand-preview" style={{ color: settings.branding.color, fontFamily: `'${settings.branding.fontFamily}', sans-serif`, fontSize: settings.branding.fontSize, fontWeight: settings.branding.fontWeight, letterSpacing: settings.branding.letterSpacing, transform: 'scaleX(1.12)', opacity: settings.branding.enabled === false ? 0.45 : 1 }}>{settings.branding.name || 'رِقّة'}</div>
          </section>
          <section className="admin-card">
            <h3>ألوان التطبيق والخط</h3>
            <p className="card-description">تُطبّق التغييرات على التطبيق العام بعد الحفظ ومزامنة OTA أو إعادة فتح التطبيق.</p>
            <div className="form-grid theme-color-grid">
              <label className="field"><span>اللون الأساسي</span><input type="color" value={settings.primaryColor} onChange={(event) => setSettings((current) => ({ ...current, primaryColor: event.target.value }))} /></label>
              <label className="field"><span>لون التمييز</span><input type="color" value={settings.accentColor} onChange={(event) => setSettings((current) => ({ ...current, accentColor: event.target.value }))} /></label>
              <label className="field"><span>لون الخلفية</span><input type="color" value={settings.backgroundColor} onChange={(event) => setSettings((current) => ({ ...current, backgroundColor: event.target.value }))} /></label>
              <label className="field"><span>نوع الخط</span><select value={settings.fontFamily} onChange={(event) => setSettings((current) => ({ ...current, fontFamily: event.target.value }))}>{fontOptions.map((font) => <option key={font} value={font}>{font}</option>)}</select></label>
            </div>
          </section>
          <section className="admin-card">
            <h3>أسماء وأيقونات الصفحات الرئيسية</h3>
            <p className="card-description">عدّلي التسمية التي تظهر في التنقل، واكتبي رمزًا تعبيريًا للأيقونة مثل 🌷 أو ⭐.</p>
            {renderPageRows(mainPages, 'main')}
          </section>
          <section className="admin-card">
            <h3>أقسام الصحة الفرعية</h3>
            <p className="card-description">تُضبط هذه المسميات والأيقونات على بطاقات أقسام الصحة.</p>
            {renderPageRows(healthPages, 'health')}
          </section>
          <section className="admin-card">
            <h3>تبويبات الأرجوحة</h3>
            <p className="card-description">تغيير الأسماء والأيقونات هنا يخص واجهة التطبيق، أما نشر المقالات والفيديوهات فيكون من تبويب إدارة المحتوى.</p>
            {renderPageRows(swingPages, 'swing')}
          </section>
          <section className="admin-card">
            <h3>احتفال اليوم</h3>
            <p className="card-description">اختاري قلوبًا أو نجومًا أو مؤثرات احتفال؛ تنتهي تلقائيًا عند نهاية اليوم المحلي.</p>
            <div className="field">
              <label htmlFor="celebration-type">المؤثرات</label>
              <select id="celebration-type" value={settings.celebration.type} onChange={(event) => setSettings((current) => ({ ...current, celebration: { type: event.target.value, endAt: null } }))}>
                {celebrationOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div className="theme-actions">
              <button className="primary-button" type="button" disabled={saving} onClick={startCelebration}>{saving ? 'جارٍ الحفظ…' : 'بدء احتفال اليوم'}</button>
              <button className="secondary-button" type="button" disabled={saving} onClick={stopCelebration}>إيقاف المؤثرات</button>
            </div>
          </section>
          <section className="admin-card">
            <h3>روابط التواصل</h3>
            <p className="card-description">يظهر زر «تواصل معنا» في ملف البروفايل ويفتح صفحة رِقّة على فيسبوك. اتركي الحقل فارغًا لتعطيل الزر إلى أن تضيفي الرابط.</p>
            <label className="field" htmlFor="facebook-page-url">
              <span>رابط صفحة فيسبوك لرِقّة</span>
              <input
                id="facebook-page-url"
                type="url"
                dir="ltr"
                maxLength={300}
                value={settings.pages.__socialLinks?.facebookPageUrl || ''}
                onChange={(event) => setSettings((current) => ({
                  ...current,
                  pages: {
                    ...current.pages,
                    __socialLinks: { ...(current.pages?.__socialLinks || {}), facebookPageUrl: event.target.value },
                  },
                }))}
                placeholder="https://www.facebook.com/YourPage"
              />
            </label>
          </section>
          <button className="primary-button theme-save-button" type="button" disabled={saving} onClick={saveDesign}>{saving ? 'جارٍ الحفظ…' : 'حفظ إعدادات المظهر'}</button>
        </>
      )}
    </div>
  );
}
