import React, { useState } from 'react';
import { signInWithProfile, updateInternalProfile } from '../services/authService';
import { bootstrapProfile } from '../services/profileApi';

const fieldStyle = {
  width: '100%', boxSizing: 'border-box', padding: '15px 16px', border: '1px solid #ead5df',
  borderRadius: 15, fontSize: 17, outlineColor: '#c4577b', marginTop: 8, marginBottom: 16,
};

const ProfileSetup = ({ onComplete }) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    const result = signInWithProfile(name, age);
    if (result.success) {
      try {
        const remote = await bootstrapProfile({
          displayName: result.profile.display_name,
          username: result.profile.username_slug,
          age: result.profile.age,
        });
        const profile = remote?.profile ? updateInternalProfile({ ...remote.profile, age: result.profile.age }) : result.profile;
        onComplete?.(profile || result.profile);
      } catch (error) {
        console.warn('تعذر إنشاء مساحة البروفايل على الخادم، سيستمر التطبيق محليًا:', error?.message || error);
        onComplete?.(result.profile);
      }
    } else setMessage(result.error);
    setLoading(false);
  };

  return <main dir="rtl" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: 'linear-gradient(135deg,#fff5f9,#fff)' }}>
    <section style={{ width: '100%', maxWidth: 430, padding: 36, borderRadius: 28, background: '#fff', boxShadow: '0 18px 50px rgba(190,80,130,.14)' }}>
      <h1 style={{ margin: 0, color: '#7b3157', fontSize: 32, lineHeight: 1.35, textAlign: 'center' }}>إنشاء مساحتك الخاصة والآمنة</h1>
      {message && <p role="alert" style={{ color: '#b42318', background: '#fff1f0', padding: 12, borderRadius: 12 }}>{message}</p>}
      <form onSubmit={handleSubmit} style={{ marginTop: 28 }}>
        <label htmlFor="internal-profile-name" style={{ display: 'block', color: '#63334d', fontWeight: 700 }}>اسمك</label>
        <input id="internal-profile-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} autoComplete="name" autoFocus placeholder="اكتبي اسمك" style={fieldStyle} />
        <label htmlFor="internal-profile-age" style={{ display: 'block', color: '#63334d', fontWeight: 700 }}>عمرك</label>
        <input id="internal-profile-age" type="number" inputMode="numeric" min="13" max="120" step="1" value={age} onChange={(event) => setAge(event.target.value)} placeholder="اكتبي عمرك" style={fieldStyle} />
        <button type="submit" disabled={loading} style={{ width: '100%', padding: '15px 18px', border: 0, borderRadius: 15, background: '#7b3157', color: '#fff', fontWeight: 700, fontSize: 17, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'جارٍ إنشاء مساحتك…' : 'إنشاء المساحة'}
        </button>
      </form>
    </section>
  </main>;
};
export default ProfileSetup;
