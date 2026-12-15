import React, { useEffect, useRef, useState } from 'react';
import { deleteProfile, getProfile, updateProfile, uploadAvatar } from '../services/profileApi';
import { signOut } from '../services/authService';
import { useAppTheme } from './AppThemeProvider';

const facebookPageHosts = new Set(['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.me', 'www.fb.me']);

function getSafeFacebookPageUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    return url.protocol === 'https:' && facebookPageHosts.has(url.hostname.toLowerCase()) && !url.username && !url.password
      ? url.href
      : '';
  } catch {
    return '';
  }
}

export default function ProfileEditor({ user, onUpdated, onClose }) {
  const appTheme = useAppTheme();
  const facebookPageUrl = getSafeFacebookPageUrl(appTheme.pages?.__socialLinks?.facebookPageUrl);
  const [profile, setProfile] = useState(user || {});
  const [name, setName] = useState(user?.display_name || user?.displayName || user?.firebaseUser?.displayName || '');
  const [username, setUsername] = useState(user?.username_slug || '');
  const [photo, setPhoto] = useState(user?.photo_url || user?.photoURL || user?.firebaseUser?.photoURL || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const fileRef = useRef(null);
  const profileReadVersion = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const requestVersion = ++profileReadVersion.current;
    getProfile().then((result) => {
      if (cancelled || requestVersion !== profileReadVersion.current || !result?.profile) return;
      const nextProfile = {
        ...user,
        ...result.profile,
        photo_url: result.profile.photo_url || user?.photo_url || user?.photoURL || user?.firebaseUser?.photoURL || '',
      };
      setProfile((current) => ({ ...current, ...nextProfile }));
      setName(result.profile.display_name || '');
      setUsername(result.profile.username_slug || '');
      setPhoto(nextProfile.photo_url);
      onUpdated?.(nextProfile);
    }).catch(() => {});
    return () => { cancelled = true; profileReadVersion.current += 1; };
  }, []);

  const choosePhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setMessage('اختاري صورة JPG أو PNG أو WEBP.'); return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.'); return;
    }
    setBusy(true); setMessage('جاري رفع الصورة…');
    try {
      const result = await uploadAvatar(file);
      const nextPhoto = result?.profile?.photo_url || result?.photo_url;
      if (nextPhoto) {
        profileReadVersion.current += 1;
        setPhoto(nextPhoto);
        setProfile((current) => ({ ...current, ...result.profile }));
        onUpdated?.({ ...user, ...result.profile, photo_url: nextPhoto });
      }
      setMessage('تم حفظ صورة البروفايل.');
    } catch (error) { setMessage('تعذر رفع الصورة. تحققي من اتصالك ثم حاولي مرة أخرى.'); }
    finally { setBusy(false); }
  };

  const save = async () => {
    if (!name.trim()) { setMessage('اكتبي اسم البروفايل أولاً.'); return; }
    if (username.trim() && !/^[a-z0-9][a-z0-9-]{1,31}$/.test(username.trim().toLowerCase())) {
      setMessage('اسم المستخدم يجب أن يحتوي على حروف إنجليزية وأرقام وشرطة فقط.'); return;
    }
    setBusy(true); setMessage('جاري الحفظ…');
    try {
      const result = await updateProfile({ display_name: name.trim(), ...(username.trim() ? { username_slug: username.trim().toLowerCase() } : {}) });
      const next = { ...user, ...result.profile, display_name: result.profile?.display_name || name.trim(), photo_url: result.profile?.photo_url || photo };
      setProfile((current) => ({ ...current, ...result.profile, display_name: name.trim() }));
      setUsername(result.profile?.username_slug || username.trim().toLowerCase());
      onUpdated?.(next); setMessage('تم تحديث البروفايل.');
    } catch (error) { setMessage('تعذر تحديث اسمكِ. حاولي مرة أخرى.'); }
    finally { setBusy(false); }
  };

  const logout = async () => {
    setBusy(true); setMessage('جاري تسجيل الخروج…');
    try { await signOut(); }
    catch (error) { setMessage('تعذر تسجيل الخروج. حاولي مرة أخرى.'); setBusy(false); }
  };

  const deleteAccount = async () => {
    if (!window.confirm('سيتم حذف البروفايل وبياناته نهائيًا من الجهاز والخادم. هل تريدين المتابعة؟')) return;
    setBusy(true); setMessage('جاري حذف البروفايل والبيانات…');
    try {
      await deleteProfile();
    } catch (error) {
      console.warn('تعذر حذف النسخة السحابية، سيتم حذف بيانات الجهاز:', error?.message || error);
    }
    await signOut();
    onUpdated?.(null);
    onClose?.();
  };

  return <div className="profile-editor-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
    <section className="profile-editor profile-editor-full" onClick={(event) => event.stopPropagation()} dir="rtl">
      <button className="profile-editor-close" onClick={onClose} aria-label="إغلاق">×</button>
      <div className="profile-editor-heading"><div><h2>ملفك الشخصي</h2><p>بياناتك الشخصية وصورتك كما تظهر داخل تطبيق رِقّة</p></div></div>
      <button className="profile-photo-picker" onClick={() => fileRef.current?.click()} disabled={busy} aria-label="رفع صورة البروفايل">
        {photo ? <img src={photo} alt="صورة البروفايل" /> : <span>♡</span>}
        <b>تغيير الصورة</b>
      </button>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choosePhoto} />
      <label className="profile-field">اسم البروفايل<input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} /></label>
      <label className="profile-field">اسم المستخدم<input value={username} onChange={(event) => setUsername(event.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 32))} placeholder="مثال: raqqa_user" maxLength={32} dir="ltr" /></label>
      <div className="profile-account-card">
        <h3>بياناتك الشخصية</h3>
        <div className="profile-account-table">
          <div><span>البريد الإلكتروني</span><b>{profile.email || user?.firebaseUser?.email || '—'}</b></div>
          <div><span>اسم المستخدم</span><b dir="ltr">{username || 'لم تتم إضافته بعد'}</b></div>
          <div><span>تاريخ الانضمام</span><b>{profile.created_at ? new Date(profile.created_at).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' }) : '—'}</b></div>
          <div><span>صورة البروفايل</span><b>{photo ? 'تم رفعها وحفظها' : 'لم تتم إضافة صورة بعد'}</b></div>
        </div>
        <a className="profile-privacy-link" href="privacy-policy.html">
          قراءة سياسة الخصوصية
        </a>
        {facebookPageUrl ? (
          <a className="profile-contact-link" href={facebookPageUrl} target="_blank" rel="noopener noreferrer">تواصل معنا</a>
        ) : (
          <div>
            <button className="profile-contact-link profile-contact-link--disabled" type="button" disabled title="أضيفي رابط صفحة فيسبوك من لوحة الإدارة">تواصل معنا</button>
            <small className="profile-contact-note">يُفعّل الزر بعد إضافة رابط صفحة رِقّة على فيسبوك من لوحة الإدارة.</small>
          </div>
        )}
      </div>
      {message && <p className="profile-editor-message">{message}</p>}
      <button className="profile-save-button" onClick={save} disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ التغييرات'}</button>
      <button type="button" onClick={logout} disabled={busy} style={{ width: '100%', marginTop: 12, padding: '12px 16px', border: '1px solid #b42318', borderRadius: 14, background: '#fff1f0', color: '#b42318', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>
        تسجيل الخروج وإنشاء حساب آخر
      </button>
      <button type="button" onClick={deleteAccount} disabled={busy} style={{ width: '100%', marginTop: 10, padding: '12px 16px', border: 0, borderRadius: 14, background: '#b42318', color: '#fff', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>
        حذف البروفايل والبيانات نهائيًا
      </button>
    </section>
  </div>;
}
