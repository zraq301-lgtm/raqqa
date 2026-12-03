import React, { useCallback, useEffect, useState } from 'react';
import { deletePageDataById, listAllAdminContent, savePageData, uploadImage, uploadVideo } from '../services/adminService';
import AdminTokenField from '../components/AdminTokenField';

const contentPageGroups = [
  { label: 'صفحات رقة الرئيسية', options: [
    { value: 'مكتبة رقة', label: 'مكتبة الفيديوهات — مكتبة رقة' },
    { value: 'مملكة الاسترخاء', label: 'عالم رقة — مملكة الاسترخاء' },
  ] },
  { label: 'صفحات الأرجوحة — كل التبويبات', options: [
    { value: 'الأرجوحة', label: 'الأرجوحة — الرئيسية' },
    { value: 'أيقونة الأناقة', label: 'أيقونة الأناقة' }, { value: 'شغف وحرف', label: 'شغف وحرف' },
    { value: 'ملاذ الأمومة', label: 'ملاذ الأمومة' }, { value: 'واحة العافية', label: 'واحة العافية' },
    { value: 'فنون الطهي', label: 'فنون الطهي' }, { value: 'دروب التمكين', label: 'دروب التمكين' },
    { value: 'زوايا المنزل', label: 'زوايا المنزل' }, { value: 'رواق الأرواح', label: 'رواق الأرواح' },
    { value: 'أكاديمية الصغار', label: 'أكاديمية الصغار' },
  ] },
  { label: 'مساحات البوح القديمة', options: [
    { value: 'bouh-display-1', label: 'البوح — المنشورات العامة' },
    { value: 'bouh-display', label: 'البوح — المنشورات القديمة' },
  ] },
];
const defaultTargetPage = contentPageGroups[0].options[0].value;
const pageLabelByName = Object.fromEntries(contentPageGroups.flatMap((group) => group.options.map((option) => [option.value, option.label])));
const DISABLED_CONTENT_PAGES = new Set([
  'صحتك', 'المشاعر', 'الحميمية', 'الإشراقة', 'نصيحة اليوم',
  'الحيض', 'نصيحة طبيب', 'الحمل', 'الأمومة', 'الطبيب', 'الرشاقة', 'الرضاعة',
]);
const videoCategories = [
  { value: 'all', label: 'عام — كل التخصصات' }, { value: 'health', label: 'جسدك أمانة' },
  { value: 'religion', label: 'نور وبصيرة' }, { value: 'mental', label: 'ملاذ الروح' },
  { value: 'intimacy', label: 'أسرار الفراش' },
];

const normalizeContentPageName = (value) => String(value ?? '').replace(/[\'"]/g, '').trim();

export default function UploadManager() {
  const [targetPage, setTargetPage] = useState(defaultTargetPage);
  const [contentType, setContentType] = useState('video');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [coverImageFile, setCoverImageFile] = useState(null);
  const [articleImageFile, setArticleImageFile] = useState(null);
  const [category, setCategory] = useState('all');
  const [bgColor, setBgColor] = useState('#F5F5F5');
  const [bodyFontFamily, setBodyFontFamily] = useState('Tajawal');
  const [bodyFontSize, setBodyFontSize] = useState('18');
  const [bodyFontWeight, setBodyFontWeight] = useState('500');
  const [bodyTextColor, setBodyTextColor] = useState('#4a3f35');
  const [cardStyle, setCardStyle] = useState('soft');
  const [trainingCards, setTrainingCards] = useState(() => Array.from({ length: 4 }, () => ({ question: '', choices: ['', ''], answer: '', explanation: '', points: 1 })));
  const trainingPages = ['دروب التمكين', 'شغف وحرف', 'أكاديمية الصغار'];
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [manualId, setManualId] = useState('');
  const [manualLoading, setManualLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [partialStores, setPartialStores] = useState([]);
  const [deletingId, setDeletingId] = useState('');
  const [contentPageFilter, setContentPageFilter] = useState('');
  const [contentSearch, setContentSearch] = useState('');

  const refresh = useCallback(async () => {
    try {
      const result = await listAllAdminContent();
      setItems(result.items.filter((item) => !DISABLED_CONTENT_PAGES.has(item.pageName)));
      setPartialStores(result.partialStores);
      setListError('');
    }
    catch (error) { console.error('Content list error:', error); setListError(error.message === 'admin_authorization_required' ? 'أدخلي رمز الإدارة واحفظيه لعرض المحتوى وإدارته.' : 'تعذر تحميل المحتوى المنشور.'); }
    finally { setListLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const reload = () => refresh();
    window.addEventListener('raqqa-admin-token-saved', reload);
    return () => window.removeEventListener('raqqa-admin-token-saved', reload);
  }, [refresh]);

  const contentPageCounts = React.useMemo(() => {
    const counts = new Map();
    items.forEach((item) => {
      const pageName = normalizeContentPageName(item.pageName);
      counts.set(pageName, (counts.get(pageName) || 0) + 1);
    });
    return counts;
  }, [items]);
  const extraPageNames = React.useMemo(() => {
    const knownPageNames = new Set(contentPageGroups.flatMap((group) => group.options.map((option) => option.value)));
    return [...contentPageCounts.keys()]
      .filter((pageName) => pageName && !knownPageNames.has(pageName))
      .sort((first, second) => first.localeCompare(second, 'ar'));
  }, [contentPageCounts]);
  const filteredItems = React.useMemo(() => {
    const search = contentSearch.trim().toLocaleLowerCase();
    return items.filter((item) => {
      const pageName = normalizeContentPageName(item.pageName);
      if (contentPageFilter && pageName !== contentPageFilter) return false;
      if (!search) return true;
      const searchableText = `${item.article?.title || ''} ${item.id || ''}`.toLocaleLowerCase();
      return searchableText.includes(search);
    });
  }, [items, contentPageFilter, contentSearch]);

  const updateTrainingCard = (index, field, value) => setTrainingCards((current) => current.map((card, cardIndex) => cardIndex === index ? { ...card, [field]: value } : card));
  const updateTrainingChoice = (cardIndex, choiceIndex, value) => setTrainingCards((current) => current.map((card, index) => index === cardIndex ? { ...card, choices: card.choices.map((choice, index2) => index2 === choiceIndex ? value : choice) } : card));

  const handlePublish = async (event) => {
    event.preventDefault();
    if (!title.trim()) return setMessage({ type: 'error', text: 'يرجى إدخال عنوان للمحتوى.' });
    if (contentType === 'video' && !mediaFile && !videoUrl.trim()) return setMessage({ type: 'error', text: 'اختاري ملف فيديو أو أدخلي رابطًا.' });
    if (contentType === 'image' && !mediaFile) return setMessage({ type: 'error', text: 'اختاري ملف الصورة.' });
    setLoading(true); setMessage(null);
    try {
      const item = { id: `item_${Date.now()}`, article: { title: title.trim(), body: description.trim(), category: targetPage === 'مكتبة رقة' ? category : undefined, interactiveCards: trainingPages.includes(targetPage) ? trainingCards.filter((card) => card.question.trim()).map((card) => ({ ...card, choices: card.choices.filter(Boolean), points: Number(card.points) || 0 })) : [] }, media: { videoUrl: '', imageUrl: '' }, design: { backgroundColor: targetPage === 'مملكة الاسترخاء' ? bgColor : undefined, textStyle: { fontFamily: bodyFontFamily, fontSize: `${bodyFontSize}px`, fontWeight: bodyFontWeight, color: bodyTextColor, cardStyle } }, lastUpdated: new Date().toISOString() };
      if (contentType === 'video') {
        item.media.videoUrl = videoUrl.trim();
        if (mediaFile) {
          if (!mediaFile.type.startsWith('video/')) throw new Error('الملف المختار ليس فيديو.');
          if (mediaFile.size > 100 * 1024 * 1024) throw new Error('حجم الفيديو يتجاوز 100 ميجابايت.');
          const result = await uploadVideo(mediaFile, targetPage);
          item.media.videoUrl = result.url || result.publicUrl || result.data?.url || '';
          if (!item.media.videoUrl) throw new Error('تعذر الحصول على رابط الفيديو بعد رفعه.');
        }
        if (coverImageFile) {
          if (!coverImageFile.type.startsWith('image/')) throw new Error('الملف المختار ليس صورة.');
          if (coverImageFile.size > 10 * 1024 * 1024) throw new Error('حجم صورة الغلاف يتجاوز 10 ميجابايت.');
          const result = await uploadImage(coverImageFile, targetPage);
          item.media.imageUrl = result.url || result.publicUrl || result.data?.url || '';
          if (!item.media.imageUrl) throw new Error('تعذر الحصول على رابط صورة الغلاف بعد رفعها.');
        }
      } else if (contentType === 'image') {
        if (!mediaFile.type.startsWith('image/')) throw new Error('الملف المختار ليس صورة.');
        if (mediaFile.size > 10 * 1024 * 1024) throw new Error('حجم الصورة يتجاوز 10 ميجابايت.');
        const result = await uploadImage(mediaFile, targetPage);
        item.media.imageUrl = result.url || result.publicUrl || result.data?.url || '';
        if (!item.media.imageUrl) throw new Error('تعذر الحصول على رابط الصورة بعد رفعها.');
      } else if (contentType === 'article' && articleImageFile) {
        if (!articleImageFile.type.startsWith('image/')) throw new Error('الملف المختار ليس صورة.');
        if (articleImageFile.size > 1_000_000) throw new Error('حجم صورة المقال يجب ألا يتجاوز 1 ميجابايت حتى تظهر داخل الإشعار.');
        const result = await uploadImage(articleImageFile, targetPage);
        item.media.imageUrl = result.url || result.publicUrl || result.data?.url || '';
        if (!item.media.imageUrl) throw new Error('تعذر الحصول على رابط صورة المقال بعد رفعها.');
      }
      const notificationImageUrl = item.media.imageUrl || '';
      const result = await savePageData(targetPage, item, notificationImageUrl);
      if (!result) throw new Error('لم يتم نشر المحتوى.');
      const notificationMessage = result.notification?.sent
        ? ' وتم إرسال الإشعار إلى الأجهزة المشتركة.'
        : result.notification?.reason === 'admin_token_required'
          ? ' لكن لم يُرسل الإشعار: استوردي رمز الإدارة واحفظيه في الحقل المشترك أولًا.'
          : result.notification?.reason === 'fcm_not_configured'
            ? ' لكن لم يُرسل الإشعار: اعتماد Firebase غير مضبوط في Worker بعد.'
        : result.notification?.reason === 'fcm_credentials_invalid'
          ? ' لكن لم يُرسل الإشعار: اعتماد Firebase في Worker غير صالح.'
          : result.notification?.reason === 'notification_image_rejected'
            ? ' لكن رفض Firebase صورة الإشعار؛ تأكدي من أن الرابط عام وصورة الإشعار أقل من 1 ميغابايت.'
          : ' لكن لم يتم تأكيد إرسال الإشعار.';
      const storageLabel = result.storage === 'D1' ? 'D1 — مستقل عن Neon' : 'Neon — المخطط الخاص';
      setMessage({ type: 'success', text: `تم نشر المحتوى في «${pageLabelByName[targetPage] || targetPage}» وحُفظ في ${storageLabel}.${notificationMessage}` });
      setTitle(''); setDescription(''); setMediaFile(null); setCoverImageFile(null); setArticleImageFile(null); setVideoUrl(''); setTrainingCards(Array.from({ length: 4 }, () => ({ question: '', choices: ['', ''], answer: '', explanation: '', points: 1 })));
      const fileInput = document.getElementById('content-media-file'); if (fileInput) fileInput.value = '';
      const coverInput = document.getElementById('content-cover-file'); if (coverInput) coverInput.value = '';
      const articleImageInput = document.getElementById('content-article-image-file'); if (articleImageInput) articleImageInput.value = '';
      await refresh();
    } catch (error) { console.error('Publish error:', error); setMessage({ type: 'error', text: error.message || 'تعذر نشر المحتوى. تحققي من الخدمة وحاولي مجددًا.' }); }
    finally { setLoading(false); }
  };

  const deleteItem = async (item) => {
    const name = item.article?.title?.trim() || 'هذا المحتوى';
    const pageName = normalizeContentPageName(item.pageName);
    if (!pageName) {
      setMessage({ type: 'error', text: 'تعذر حذف المحتوى لأن الصفحة المرتبط بها غير محددة.' });
      return;
    }
    if (!window.confirm(`هل تريد حذف «${name}» من قسم ${pageLabelByName[pageName] || pageName}؟`)) return;
    setDeletingId(item.id); setMessage(null);
    try {
      const result = await deletePageDataById(pageName, item.id);
      if (!result?.success) throw new Error(result?.message || 'تعذر حذف المحتوى.');
      setMessage({ type: 'success', text: `تم حذف «${name}».` }); await refresh();
    } catch (error) { setMessage({ type: 'error', text: error.message || 'فشل حذف المحتوى.' }); }
    finally { setDeletingId(''); }
  };

  const deleteManual = async (event) => {
    event.preventDefault(); if (!manualId.trim()) return;
    setManualLoading(true); setMessage(null);
    try {
      const result = await deletePageDataById(targetPage, manualId.trim());
      if (!result?.success) throw new Error(result?.message || 'لم يُعثر على محتوى مطابق.');
      setManualId(''); setMessage({ type: 'success', text: result.message || 'تم الحذف بنجاح.' }); await refresh();
    } catch (error) { setMessage({ type: 'error', text: error.message || 'تعذر حذف المحتوى.' }); }
    finally { setManualLoading(false); }
  };

  const mediaType = (item) => item.media?.videoUrl || item.article?.embeddedMedia?.type === 'video' ? 'فيديو' : item.media?.imageUrl || item.article?.embeddedMedia?.type === 'image' ? 'صورة' : 'مقال';
  const itemCategory = (item) => item.pageName === 'مكتبة رقة' ? ` · ${videoCategories.find((categoryOption) => categoryOption.value === (item.article?.category || item.category || 'all'))?.label || 'عام — كل التخصصات'}` : '';
  const storageLabel = (item) => item.storage === 'D1' ? 'D1' : item.storage === 'Neon' ? 'Neon' : '—';
  return <div className="admin-page">
      <div className="admin-intro"><h2>إدارة المحتوى</h2><p>انشري محتوى جديدًا وتابعي المنشورات النشطة من مكان واحد.</p></div>
    <AdminTokenField />
    {message && <div className={`notice ${message.type}`} role="status">{message.text}</div>}
    <section className="admin-card">
      <h3>نشر محتوى جديد</h3><p className="card-description">الأرجوحة ومكتبة رقة وعالم رقة وبقية الصفحات العامة تُحفظ في D1، منفصلة عن Neon. صحتك والفقه والمشاعر والعلاقات الزوجية وأقسامها الخاصة تبقى في Neon. المحتوى الحديث يظهر في الخلاصة لمدة 72 ساعة، ويظل محفوظًا في صفحته.</p>
      <form className="admin-form" onSubmit={handlePublish}>
        <div className="form-grid">
          <div className="field"><label htmlFor="content-section">الصفحة أو القسم</label><select id="content-section" value={targetPage} onChange={(e) => { setTargetPage(e.target.value); setCategory('all'); }}>{contentPageGroups.map((group) => <optgroup key={group.label} label={group.label}>{group.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</optgroup>)}</select></div>
          <div className="field"><label htmlFor="content-type">نوع المحتوى</label><select id="content-type" value={contentType} onChange={(e) => { setContentType(e.target.value); setMediaFile(null); setCoverImageFile(null); setArticleImageFile(null); setVideoUrl(''); }}><option value="video">فيديو</option><option value="image">صورة</option><option value="article">مقال</option></select></div>
        </div>
        <div className="field"><label htmlFor="content-title">العنوان</label><input id="content-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان المحتوى" required /></div>
        <div className="field"><label htmlFor="content-description">الوصف أو نص المقال</label><textarea id="content-description" rows="4" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="اكتبي وصفًا أو نص المقال هنا" />{contentType === 'article' && <small className="subtle">يمكنك إضافة صورة اختيارية للمقال؛ ستظهر داخل المحتوى وتُرسل مع إشعار النشر.</small>}</div>
        <section className="content-design-panel"><h4>تنسيق النص والكروت</h4><div className="form-grid"><div className="field"><label htmlFor="content-font">خط المحتوى</label><select id="content-font" value={bodyFontFamily} onChange={(e) => setBodyFontFamily(e.target.value)}><option>Tajawal</option><option>Cairo</option><option>Almarai</option><option>Noto Naskh Arabic</option><option>Changa</option></select></div><div className="field"><label htmlFor="content-size">حجم الخط</label><input id="content-size" type="number" min="12" max="36" value={bodyFontSize} onChange={(e) => setBodyFontSize(e.target.value)} /></div><div className="field"><label htmlFor="content-weight">وزن الخط</label><select id="content-weight" value={bodyFontWeight} onChange={(e) => setBodyFontWeight(e.target.value)}><option value="400">عادي</option><option value="500">متوسط</option><option value="700">عريض</option></select></div><div className="field"><label htmlFor="content-color">لون النص</label><input id="content-color" type="color" value={bodyTextColor} onChange={(e) => setBodyTextColor(e.target.value)} /></div></div></section>
        {contentType === 'video' && <><div className="field"><label htmlFor="content-media-file">ملف الفيديو (اختياري)</label><input id="content-media-file" type="file" accept="video/*" onChange={(e) => setMediaFile(e.target.files?.[0] || null)} />{mediaFile && <small className="subtle">{mediaFile.name}</small>}</div><div className="field"><label htmlFor="video-url">أو رابط فيديو</label><input id="video-url" type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://…" /></div><div className="field"><label htmlFor="content-cover-file">صورة مصغّرة للفيديو (اختياري)</label><input id="content-cover-file" type="file" accept="image/*" onChange={(e) => setCoverImageFile(e.target.files?.[0] || null)} />{coverImageFile && <small className="subtle">{coverImageFile.name}</small>}</div></>}
        {contentType === 'image' && <div className="field"><label htmlFor="content-media-file">ملف الصورة</label><input id="content-media-file" type="file" accept="image/*" onChange={(e) => setMediaFile(e.target.files?.[0] || null)} />{mediaFile && <small className="subtle">{mediaFile.name}</small>}</div>}
        {contentType === 'article' && <div className="field"><label htmlFor="content-article-image-file">صورة المقال (اختياري)</label><input id="content-article-image-file" type="file" accept="image/*" onChange={(e) => setArticleImageFile(e.target.files?.[0] || null)} />{articleImageFile && <small className="subtle">{articleImageFile.name}</small>}</div>}
        {trainingPages.includes(targetPage) && <section className="training-editor"><h4>كروت الأسئلة التدريبية (حتى 4 كروت)</h4><p className="subtle">تظهر أسفل الفيديو بالتتابع. لا يظهر السؤال التالي إلا بعد تأكيد الإجابة.</p>{trainingCards.map((card, index) => <div className="training-editor-card" key={index}><strong>الكارت {index + 1}</strong><div className="field"><label>السؤال</label><textarea rows="2" value={card.question} onChange={(e) => updateTrainingCard(index, 'question', e.target.value)} placeholder="اكتبي سؤال التدريب" /></div><div className="form-grid"><div className="field"><label>اختيار أول</label><input value={card.choices[0]} onChange={(e) => updateTrainingChoice(index, 0, e.target.value)} /></div><div className="field"><label>اختيار ثانٍ</label><input value={card.choices[1]} onChange={(e) => updateTrainingChoice(index, 1, e.target.value)} /></div><div className="field"><label>الإجابة الصحيحة</label><input value={card.answer} onChange={(e) => updateTrainingCard(index, 'answer', e.target.value)} placeholder="يجب أن تطابق أحد الاختيارات" /></div><div className="field"><label>النقاط</label><input type="number" min="0" max="100" value={card.points} onChange={(e) => updateTrainingCard(index, 'points', e.target.value)} /></div></div><div className="field"><label>شرح مختصر بعد الإجابة</label><input value={card.explanation} onChange={(e) => updateTrainingCard(index, 'explanation', e.target.value)} /></div></div>)}</section>}
        {targetPage === 'مكتبة رقة' && <div className="field"><label htmlFor="content-category">تخصص مكتبة الفيديوهات</label><select id="content-category" value={category} onChange={(e) => setCategory(e.target.value)}>{videoCategories.map((videoCategory) => <option key={videoCategory.value} value={videoCategory.value}>{videoCategory.label}</option>)}</select><small className="subtle">يُحفظ التخصص كتصنيف متوافق مع فلاتر مكتبة الفيديوهات داخل التطبيق.</small></div>}
        {targetPage === 'مملكة الاسترخاء' && <div className="field"><label htmlFor="bg-color">لون خلفية القسم</label><input id="bg-color" type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} /></div>}
        <button className="primary-button" type="submit" disabled={loading}>{loading ? 'جارٍ النشر…' : 'نشر المحتوى'}</button>
      </form>
    </section>
    <section className="admin-card">
      <h3>المحتوى المنشور</h3><p className="card-description">اختاري الصفحة أو الأيقونة لعرض محتواها فقط؛ مصدر التخزين مكتوب بجانب كل عنصر.</p>
      <div className="form-grid content-list-filters">
        <div className="field"><label htmlFor="content-page-filter">تصفية حسب الصفحة أو الأيقونة</label><select id="content-page-filter" value={contentPageFilter} onChange={(event) => setContentPageFilter(event.target.value)}><option value="">كل الصفحات ({items.length})</option>{contentPageGroups.map((group) => <optgroup key={group.label} label={group.label}>{group.options.map((option) => <option key={option.value} value={option.value}>{option.label} ({contentPageCounts.get(option.value) || 0})</option>)}</optgroup>)}{extraPageNames.length > 0 && <optgroup label="صفحات أخرى في الباك اند">{extraPageNames.map((pageName) => <option key={pageName} value={pageName}>{pageName} ({contentPageCounts.get(pageName) || 0})</option>)}</optgroup>}</select></div>
        <div className="field"><label htmlFor="content-list-search">بحث داخل المحتوى المعروض</label><input id="content-list-search" type="search" value={contentSearch} onChange={(event) => setContentSearch(event.target.value)} placeholder="العنوان أو معرّف المحتوى" /></div>
      </div>
      <div className="content-list-meta"><p className="content-list-summary" role="status" aria-live="polite">عدد النتائج: {filteredItems.length} من {items.length}</p>{(contentPageFilter || contentSearch) && <button className="secondary-button" type="button" onClick={() => { setContentPageFilter(''); setContentSearch(''); }}>عرض كل المحتوى</button>}</div>
      {partialStores.length > 0 && <div className="notice error">تعذر الاتصال بـ {partialStores.join(' و ')}؛ القائمة الحالية جزئية.</div>}
      {listLoading ? <div className="empty-state">جارٍ تحميل المحتوى…</div> : listError ? <div className="notice error">{listError}</div> : filteredItems.length === 0 ? <div className="empty-state">{items.length === 0 ? 'لا يوجد محتوى نشط حاليًا.' : 'لا توجد نتائج في الصفحة أو البحث المحدد.'}</div> : <div className="active-list">{filteredItems.map((item) => <article className="active-item" key={`${item.pageName}-${item.id}`}><div className="active-item-main"><strong>{item.article?.title?.trim() || 'محتوى بدون عنوان'}</strong><small>{pageLabelByName[normalizeContentPageName(item.pageName)] || item.pageName || 'صفحة غير محددة'} · {mediaType(item)}{itemCategory(item)} · التخزين: {storageLabel(item)}</small></div><button className="danger-button" type="button" onClick={() => deleteItem(item)} disabled={Boolean(deletingId) || !normalizeContentPageName(item.pageName)} title={!normalizeContentPageName(item.pageName) ? 'لا يمكن حذف العنصر قبل تحديد صفحته' : undefined}>{deletingId === item.id ? 'جارٍ الحذف…' : 'حذف'}</button></article>)}</div>}
    </section>
    <details className="advanced-tools"><summary>خيارات متقدمة: الحذف بمعرّف أو رابط</summary><p className="subtle">يُحذف العنصر من القسم المحدد أعلاه باستخدام المعرّف أو الرابط.</p><form className="admin-form" onSubmit={deleteManual}><div className="field"><label htmlFor="manual-delete-id">المعرّف أو الرابط</label><input id="manual-delete-id" value={manualId} onChange={(e) => setManualId(e.target.value)} placeholder="معرّف المحتوى أو رابطه" /></div><button className="danger-button" type="submit" disabled={manualLoading || !manualId.trim()}>{manualLoading ? 'جارٍ الحذف…' : 'حذف يدوي'}</button></form></details>
  </div>;
}
