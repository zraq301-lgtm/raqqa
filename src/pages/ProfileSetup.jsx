import React, { useState } from 'react';
import { signInWithProfile, updateInternalProfile } from '../services/authService';
import { bootstrapProfile } from '../services/profileApi';

const ProfileSetup = ({ onComplete }) => {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    const result = signInWithProfile(name);
    if (result.success) {
      try {
        const remote = await bootstrapProfile({ displayName: result.profile.display_name, username: result.profile.username_slug });
        const profile = remote?.profile ? updateInternalProfile(remote.profile) : result.profile;
        onComplete?.(profile || result.profile);
      } catch (error) {
        console.warn('تعذر إنشاء schema البروفايل على الخادم، سيستمر التطبيق محليًا:', error?.message || error);
        onComplete?.(result.profile);
      }
    } else setMessage(result.error || 'اكتبي اسم البروفايل للمتابعة.');
    setLoading(false);
  };

  return <main dir="rtl" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: 'linear-gradient(135deg,#fff5f9,#fff)' }}>
    <section style={{ width: '100%', maxWidth: 430, padding: 36, borderRadius: 28, background: '#fff', boxShadow: '0 18px 50px rgba(190,80,130,.14)', textAlign: 'center' }}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>🌸</div>
      <h1 style={{ margin: '0 0 10px', color: '#7b3157' }}>رفيقتكِ رِقّة</h1>
      <p style={{ color: '#777', lineHeight: 1.8 }}>اكتبي اسم البروفايل للبدء. لا نحتاج إلى Google أو بريد إلكتروني.</p>
      {message && <p role="alert" style={{ color: '#b42318', background: '#fff1f0', padding: 12, borderRadius: 12 }}>{message}</p>}
      <form onSubmit={handleSubmit}>
        <label htmlFor="internal-profile-name" style={{ display: 'block', textAlign: 'right', color: '#63334d', fontWeight: 700, marginBottom: 8 }}>اسم البروفايل</label>
        <input id="internal-profile-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} autoComplete="nickname" autoFocus placeholder="مثال: سارة" style={{ width: '100%', boxSizing: 'border-box', padding: '14px 16px', border: '1px solid #ead5df', borderRadius: 15, fontSize: 16, outlineColor: '#c4577b', marginBottom: 14 }} />
        <button type="submit" disabled={loading} style={{ width: '100%', padding: '15px 18px', border: 0, borderRadius: 15, background: '#7b3157', color: '#fff', fontWeight: 700, fontSize: 16, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'جارٍ إنشاء البروفايل…' : 'الدخول بالبروفايل'}
        </button>
      </form>
      <small style={{ display: 'block', marginTop: 16, color: '#999' }}>سيتم حفظ الاسم على هذا الجهاز فقط.</small>
    </section>
  </main>;
};
export default ProfileSetup;
