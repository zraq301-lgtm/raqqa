import { privateAiPost } from '../../services/apiClient';
import React, { useState, useEffect, useMemo } from 'react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import ChatMediaControls from '../../components/ChatMediaControls';
import { getHealthRecords, saveHealthRecord, saveScheduledNotification } from '../../services/profileApi';
import {
  addDays,
  buildNextPeriodReminder,
  calculateCycleCalendar,
  getStableNotificationId,
  parseDateInput,
  parseDuration,
  readStoredJson,
  replaceMenstrualPredictionReminder,
  syncDeviceReminderQueue,
  toDateInput,
  writeStoredJson,
} from '../../services/menstrualTrackerService';

const DAY_MS = 24 * 60 * 60 * 1000;

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const readStoredRecord = (key) => {
  const value = readStoredJson(key, {});
  return isRecord(value) ? value : {};
};
const normalizePrediction = (value) => {
  if (!isRecord(value)) return null;
  const normalized = { ...value };
  for (const key of ['nextDate', 'nextEnd', 'fertility', 'ovulation', 'nextDateRaw', 'nextEndRaw', 'fertileStartRaw', 'fertileEndRaw', 'ovulationRaw']) {
    if (typeof normalized[key] !== 'string') normalized[key] = '';
  }
  return normalized;
};
const readStoredPrediction = () => {
  const value = readStoredJson('last_prediction', null);
  return normalizePrediction(value);
};
const readStoredMessages = () => {
  const value = readStoredJson('chat_history', []);
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((message, index) => ({
    id: message.id ?? `legacy-${index}`,
    role: message.role === 'user' ? 'user' : 'ai',
    content: typeof message.content === 'string' ? message.content : '',
    image: typeof message.image === 'string' ? message.image : null,
    time: typeof message.time === 'string' ? message.time : '',
  }));
};
const readStoredNotes = () => {
  const value = readStoredJson('saved_notes', []);
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((note, index) => ({
    ...note,
    id: note.id ?? `legacy-${index}`,
    content: typeof note.content === 'string' ? note.content : '',
  }));
};

// --- مكون الساعة المطور للدورة الشمسية الفعلية، وليس شهرًا قمريًا ثابتًا ---
const PeriodClock = ({ prediction, startDate, cycleDuration = 28, periodDays = 5 }) => {
  const [rotation, setRotation] = useState(0);

  const clockLayout = useMemo(() => {
    const cycle = Math.min(35, Math.max(21, parseDuration(cycleDuration, 28)));
    const period = Math.min(14, Math.max(1, parseDuration(periodDays, 5)));
    const periodDeg = (period / cycle) * 360;
    const ovulationDay = cycle - 14;
    const fertilityStartDeg = ((ovulationDay - 5) / cycle) * 360;
    const fertilityEndDeg = (ovulationDay / cycle) * 360;

    return { periodEnd: periodDeg, fertilityStart: fertilityStartDeg, fertilityEnd: fertilityEndDeg, cycle };
  }, [cycleDuration, periodDays]);

  const dayNumbers = useMemo(() => {
    const days = [];
    for (let i = 1; i <= clockLayout.cycle; i++) {
      const angle = (i / clockLayout.cycle) * 360 - 90;
      days.push({ day: i, angle });
    }
    return days;
  }, [clockLayout.cycle]);

  useEffect(() => {
    if (!startDate) return;
    const today = new Date();
    const start = parseDateInput(startDate);
    if (!start) return;
    const diffDays = Math.max(0, Math.floor((today - start) / DAY_MS)) % clockLayout.cycle;
    setRotation((diffDays / clockLayout.cycle) * 360);
  }, [startDate, clockLayout.cycle]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '20px', padding: '20px', background: 'rgba(255,255,255,0.7)', borderRadius: '35px', backdropFilter: 'blur(10px)' }}>

      <div style={{ display: 'flex', gap: '15px', marginBottom: '15px', fontSize: '11px', fontWeight: 'bold' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><div style={{ width: '10px', height: '10px', background: '#ff4d4d', borderRadius: '2px' }}></div> أيام الحيض</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><div style={{ width: '10px', height: '10px', background: '#4CAF50', borderRadius: '2px' }}></div> أيام الخصوبة</div>
      </div>

      <div style={{ width: '220px', height: '220px', borderRadius: '50%', position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', boxShadow: '0 15px 35px rgba(233, 30, 99, 0.15)', background: '#fff' }}>
        <div style={{ position: 'absolute', width: '100%', height: '100%', borderRadius: '50%', background: `conic-gradient(#ff4d4d 0deg ${clockLayout.periodEnd}deg, #f0f0f0 ${clockLayout.periodEnd}deg ${clockLayout.fertilityStart}deg, #4CAF50 ${clockLayout.fertilityStart}deg ${clockLayout.fertilityEnd}deg, #f0f0f0 ${clockLayout.fertilityEnd}deg 360deg)`, opacity: 0.25, clipPath: 'circle(50% at 50% 50%)' }}></div>
        {dayNumbers.map((d) => (
          <div key={d.day} style={{ position: 'absolute', transform: `rotate(${d.angle}deg) translate(95px) rotate(${-d.angle}deg)`, fontSize: '9px', fontWeight: 'bold', color: d.day <= parseDuration(periodDays, 5) ? '#ff4d4d' : '#888' }}>{d.day}</div>
        ))}
        <div style={{ position: 'absolute', width: '100%', height: '100%', transform: `rotate(${rotation}deg)`, transition: 'transform 1.5s' }}><span style={{ position: 'absolute', top: '-10px', left: 'calc(50% - 12px)', fontSize: '24px' }}>💖</span></div>
        <div style={{ textAlign: 'center', zIndex: 2 }}>
          <div style={{ fontSize: '18px', fontWeight: '900', color: '#E91E63' }}>{prediction ? 'توقعات رقة' : 'أهلاً بكِ'}</div>
        </div>
      </div>
    </div>
  );
};

const CycleCalendar = ({ prediction }) => {
  if (!prediction?.nextDateRaw) return null;
  const fertileStart = parseDateInput(prediction.fertileStartRaw);
  const nextStart = parseDateInput(prediction.nextDateRaw);
  if (!fertileStart || !nextStart) return null;
  const calendarStart = addDays(fertileStart, -((fertileStart.getDay() + 6) % 7));
  const labels = ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
  const cells = Array.from({ length: 42 }, (_, index) => addDays(calendarStart, index));
  const inRange = (start, end, date) => {
    const from = parseDateInput(start); const to = parseDateInput(end);
    return from && to && date >= from && date <= to;
  };
  return (
    <div style={{ background: '#fff', borderRadius: 24, padding: 15, marginBottom: 15, boxShadow: '0 8px 30px rgba(233,30,99,.05)' }} aria-label="تقويم الدورة المتوقع">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}><strong style={{ color: '#7A1746' }}>تقويم الدورة المتوقع</strong><span style={{ color: '#999', fontSize: 12 }}>{fertileStart.toLocaleDateString('ar-EG', { month: 'short' })} – {nextStart.toLocaleDateString('ar-EG', { month: 'short' })}</span></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5, textAlign: 'center', direction: 'rtl' }}>
        {labels.map((label) => <span key={label} style={{ color: '#999', fontSize: 10, paddingBottom: 3 }}>{label.slice(0, 2)}</span>)}
        {cells.map((date) => {
          const iso = toDateInput(date); const isPeriod = inRange(prediction.nextDateRaw, prediction.nextEndRaw, date); const isFertile = inRange(prediction.fertileStartRaw, prediction.fertileEndRaw, date); const isOvulation = iso === prediction.ovulationRaw;
          const background = isOvulation ? '#8B5CF6' : isPeriod ? '#F06292' : isFertile ? '#81C784' : '#FAFAFA';
          return <span key={iso} title={isOvulation ? 'الإباضة المتوقعة' : isPeriod ? 'أيام الحيض المتوقعة' : isFertile ? 'نافذة الخصوبة' : ''} style={{ aspectRatio: '1', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '50%', background, color: isPeriod || isOvulation ? '#fff' : '#555', fontSize: 12, fontWeight: isFertile || isPeriod || isOvulation ? 800 : 500 }}>{date.getDate()}</span>;
        })}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12, fontSize: 10, color: '#666' }}><span>🔴 الحيض</span><span>🟢 الخصوبة</span><span>🟣 الإباضة</span></div>
    </div>
  );
};

const MenstrualTracker = () => {
  const [data, setData] = useState(() => readStoredRecord('menstrual_data'));
  const [prediction, setPrediction] = useState(readStoredPrediction);
  const [reminderTime, setReminderTime] = useState(() => {
    try { return localStorage.getItem('menstrual_reminder_time') || '09:00'; } catch { return '09:00'; }
  });
  const [saveStatus, setSaveStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatImage, setChatImage] = useState(null);
  const [chatHistory, setChatHistory] = useState(readStoredMessages);
  const [savedNotes, setSavedNotes] = useState(readStoredNotes);
  const [openAccordion, setOpenAccordion] = useState(1);
  const [showSavedList, setShowSavedList] = useState(false);

  useEffect(() => {
    writeStoredJson('menstrual_data', data);
    writeStoredJson('chat_history', chatHistory.map(({ image, ...message }) => message));
    writeStoredJson('saved_notes', savedNotes);
    try { localStorage.setItem('menstrual_reminder_time', reminderTime); } catch (error) { console.warn('Reminder time could not be saved locally:', error?.message); }
    if (prediction) writeStoredJson('last_prediction', prediction);
  }, [data, chatHistory, savedNotes, prediction, reminderTime]);

  useEffect(() => {
    let cancelled = false;
    const restoreLatestCloudRecord = async () => {
      try {
        const response = await getHealthRecords('menstrual');
        const records = Array.isArray(response?.records) ? response.records : [];
        const cloudRecord = records.find((record) => record.id === 'menstrual-current') || records[0];
        if (!cloudRecord || cancelled) return;
        let cloudData = cloudRecord.data;
        if (typeof cloudData === 'string') cloudData = JSON.parse(cloudData);
        if (!isRecord(cloudData)) return;

        const localRecords = readStoredJson('menstrual_records', []);
        const newestLocalTime = (Array.isArray(localRecords) ? localRecords : []).reduce((latest, record) => Math.max(latest, Date.parse(record.savedAt || record.recordedAt) || 0), 0);
        const cloudSavedAt = cloudData.savedAt || cloudRecord.recorded_at || cloudRecord.updated_at;
        const cloudTime = Date.parse(cloudSavedAt) || 0;
        if (!cloudTime || cloudTime < newestLocalTime || cancelled) return;

        const restoredData = isRecord(cloudData.data) ? cloudData.data : {};
        const restoredPrediction = normalizePrediction(cloudData.prediction);
        const restoredTime = typeof cloudData.reminderTime === 'string' ? cloudData.reminderTime : '09:00';
        setData(restoredData);
        setPrediction(restoredPrediction);
        setReminderTime(restoredTime);
        writeStoredJson('menstrual_data', restoredData);
        if (restoredPrediction) writeStoredJson('last_prediction', restoredPrediction);
        const localRecord = { id: 'menstrual-current', ...cloudData, savedAt: new Date(cloudTime).toISOString() };
        writeStoredJson('menstrual_records', [localRecord, ...(Array.isArray(localRecords) ? localRecords.filter((record) => record.id !== 'menstrual-current') : [])].slice(0, 50));

        const restoredReminder = cloudData.reminder || buildNextPeriodReminder(restoredPrediction, restoredTime);
        if (restoredReminder && Date.parse(restoredReminder.scheduled_for) > Date.now()) {
          const reminderQueue = replaceMenstrualPredictionReminder(readStoredJson('raqqa_local_reminders', []), restoredReminder);
          writeStoredJson('raqqa_local_reminders', reminderQueue);
          if (Capacitor.isNativePlatform()) await syncDeviceReminderQueue();
        }
      } catch (error) {
        console.warn('Could not restore the menstrual record from the user Neon schema:', error?.message || error);
      }
    };
    restoreLatestCloudRecord();
    return () => { cancelled = true; };
  }, []);

  const toggleChoice = (key, option, single = false) => {
    setData((previous) => {
      const current = Array.isArray(previous[key]) ? previous[key] : (previous[key] ? [previous[key]] : []);
      const next = current.includes(option) ? current.filter((item) => item !== option) : (single ? [option] : [...current, option]);
      return { ...previous, [key]: next };
    });
  };

  const displayValue = (value) => {
    if (Array.isArray(value)) return value.map((item) => (typeof item === 'string' || typeof item === 'number' ? String(item) : '')).filter(Boolean).join('، ');
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  };

  const saveMenstrualSelection = async (selectedData, nextPrediction, selectedReminderTime) => {
    const savedAt = new Date().toISOString();
    const reminder = buildNextPeriodReminder(nextPrediction, selectedReminderTime);
    if (!reminder) {
      setSaveStatus('تعذر إنشاء موعد إشعار مستقبلي؛ راجعي تاريخ البداية ووقت التنبيه.');
      return false;
    }
    const record = {
      schemaVersion: 2,
      category: 'menstrual',
      data: selectedData,
      prediction: nextPrediction,
      reminderTime: selectedReminderTime,
      reminder,
      savedAt,
    };
    const localId = `menstrual-${Date.now()}`;
    const localRecords = readStoredJson('menstrual_records', []);
    const localSaved = writeStoredJson('menstrual_records', [{ id: localId, ...record }, ...(Array.isArray(localRecords) ? localRecords : [])].slice(0, 50));
    writeStoredJson('menstrual_data', selectedData);
    writeStoredJson('last_prediction', nextPrediction);
    const reminderQueue = replaceMenstrualPredictionReminder(readStoredJson('raqqa_local_reminders', []), reminder);
    const queueSaved = writeStoredJson('raqqa_local_reminders', reminderQueue);

    const cloudWrites = Promise.allSettled([
      saveHealthRecord('menstrual', record, { id: 'menstrual-current', recordedAt: savedAt }),
      saveScheduledNotification({
        id: reminder.id,
        category: 'menstrual',
        title: reminder.title,
        body: reminder.body,
        scheduled_for: reminder.scheduled_for,
        local_notification_id: getStableNotificationId(reminder.id),
        metadata: record,
      }),
    ]);

    let deviceResult = { success: false, reason: 'not_native' };
    let displayPermission = 'not_applicable';
    let exactAlarm = 'not_applicable';
    if (Capacitor.isNativePlatform()) {
      try {
        let permission = await LocalNotifications.checkPermissions();
        if (permission.display !== 'granted') permission = await LocalNotifications.requestPermissions();
        displayPermission = permission.display;
        if (displayPermission === 'granted') {
          if (Capacitor.getPlatform() === 'android') {
            let exactStatus = await LocalNotifications.checkExactNotificationSetting();
            if (exactStatus.exact_alarm !== 'granted') exactStatus = await LocalNotifications.changeExactNotificationSetting();
            exactAlarm = exactStatus.exact_alarm;
          }
          deviceResult = await syncDeviceReminderQueue();
        } else {
          deviceResult = { success: false, reason: 'notification_permission_denied' };
        }
      } catch (error) {
        deviceResult = { success: false, reason: error?.message || 'notification_setup_failed' };
      }
    }

    const [recordResult, notificationResult] = await cloudWrites;
    const messages = [localSaved && queueSaved ? 'حُفظت البيانات والتذكير على هذا الجهاز.' : 'تمت محاولة الحفظ المحلي لكن مساحة التخزين رفضت بعض البيانات.'];
    messages.push(recordResult.status === 'fulfilled' ? 'تمت مزامنة سجل الدورة.' : 'تعذر رفع نسخة المزامنة؛ النسخة المحلية باقية.');
    messages.push(notificationResult.status === 'fulfilled' ? 'تمت مزامنة موعد الإشعار.' : 'تعذر رفع موعد الإشعار؛ التذكير المحلي باقٍ.');
    if (!Capacitor.isNativePlatform()) messages.push('جدولة التنبيه المحلي تتطلب فتح التطبيق على Android.');
    else if (displayPermission !== 'granted') messages.push('إذن عرض الإشعارات غير مفعّل؛ فعّليه من إعدادات Android ليظهر التنبيه.');
    else if (!deviceResult.success) messages.push(`تعذرت جدولة إشعار الجهاز: ${deviceResult.reason || 'خطأ غير معروف'}.`);
    else if (Capacitor.getPlatform() === 'android' && exactAlarm !== 'granted') messages.push('لم يُمنح إذن التوقيت الدقيق؛ قد يصل إشعار Android متأخرًا عن الوقت المحدد.');
    else messages.push('تمت جدولة إشعار الجهاز في الموعد المحدد.');
    setSaveStatus(messages.join(' '));
    return true;
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() && !chatImage) return;
    const currentInput = chatInput.trim() || 'حللي الصورة الصحية المرفقة من فضلك.';
    const userMsg = { id: Date.now(), role: 'user', content: currentInput, image: chatImage, time: new Date().toLocaleTimeString('ar-EG') };
    setChatHistory(prev => [...prev, userMsg]);
    setChatInput('');
    setLoading(true);

    try {
      const response = await privateAiPost({
        specialtyTopic: 'cycle',
        data: { prompt: `أنا أنثى مسلمة، سؤالي هو: ${userMsg.content}. مع مراعاة كامل بياناتي الصحية بما فيها العمر والوزن وبيانات الفوط الصحية: ${JSON.stringify(data)}`, image: chatImage || undefined }
      });
      const responseText = response.data.reply || response.data.content || response.data.message;
      const aiMsg = { id: Date.now() + 1, role: 'ai', content: responseText, time: new Date().toLocaleTimeString('ar-EG') };
      setChatHistory(prev => [...prev, aiMsg]);
      setChatImage(null);

    } catch (err) {
      console.error("AI Error", err);
    } finally {
      setLoading(false);
    }
  };

  const deleteMessage = (id) => {
    setChatHistory(prev => prev.filter(msg => msg.id !== id));
  };

  const saveToNotes = (msg) => {
    if (!savedNotes.find(n => n.id === msg.id)) {
      setSavedNotes(prev => [...prev, msg]);
      alert('تم الحفظ في المفضلة');
    }
  };

  const handleSaveAndAnalyze = async () => {
    const startStr = data['سجل التواريخ_تاريخ البدء'];
    if (!startStr) {
        alert("الرجاء تحديد تاريخ بدء الدورة أولاً");
        return;
    }
    setLoading(true);

    const calc = calculateCycleCalendar({
      startDate: startStr,
      endDate: data['سجل التواريخ_تاريخ الانتهاء'],
      cycleLength: parseDuration(data['سجل التواريخ_مدة الدورة'], 28),
      periodLength: parseDuration(data['سجل التواريخ_مدة الحيض'], 5),
    });
    if (!calc || calc.invalidEnd || calc.futureStart) {
      if (calc?.futureStart) {
        alert('تاريخ بداية الدورة لا يمكن أن يكون في المستقبل.');
        setLoading(false);
        return;
      }
      alert('راجعي التواريخ: يجب أن يكون تاريخ انتهاء الحيض في يوم البداية نفسه أو بعده.');
      setLoading(false);
      return;
    }
    setPrediction(calc);
    const saved = await saveMenstrualSelection(data, calc, reminderTime);
    if (!saved) {
      setSaveStatus((current) => `${current || ''} سيستمر تحليل البيانات بالذكاء الاصطناعي رغم تعذر إعداد التذكير.`.trim());
    }

    try {
      const summary = JSON.stringify(data);
      const response = await privateAiPost({
        specialtyTopic: 'cycle',
        data: { prompt: `حللي بيانات الدورة الشهرية المختارة بعلامات الصح، مع التركيز على التواريخ والمدة والأعراض والمزاج والنزف والعناية الصحية، وقدمي تقريرًا تثقيفيًا حذرًا يوضح توقع الدورة القادمة دون تشخيص: ${summary}` }
      });
      const responseText = response.data.reply || response.data.content || response.data.message;

      const aiMsg = { id: Date.now(), role: 'ai', content: responseText, time: new Date().toLocaleTimeString('ar-EG') };
      setChatHistory(prev => [...prev, aiMsg]);

    } catch (e) { console.error(e); }

    setLoading(false);
    setShowChat(true);
  };

  const styles = {
    container: { background: 'linear-gradient(180deg, #FFF5F7 0%, #FCE4EC 100%)', minHeight: '100vh', padding: '20px', direction: 'rtl', overflowY: 'auto' },
    card: { background: 'rgba(255,255,255,0.9)', borderRadius: '25px', padding: '20px', boxShadow: '0 8px 30px rgba(233, 30, 99, 0.05)', marginBottom: '15px' },
    input: { width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #FFD1DF', outline: 'none', marginTop: '5px' },
    btnPrimary: { width: '100%', padding: '16px', background: '#E91E63', color: 'white', border: 'none', borderRadius: '20px', fontWeight: 'bold', cursor: 'pointer' },
    chatBar: { padding: '15px', background: '#fff', borderTop: '1px solid #eee', display: 'flex', gap: '10px', alignItems: 'center' },
    chatInput: { flex: 1, padding: '12px', borderRadius: '25px', border: '1px solid #FFD1DF', outline: 'none' },
    sendBtn: { background: '#E91E63', color: '#fff', border: 'none', borderRadius: '50%', width: '45px', height: '45px', cursor: 'pointer' }
  };

  const sections = [
    { id: 1, title: "سجل التواريخ", emoji: "📅", fields: [
      { name: "تاريخ البدء", type: "date" }, { name: "تاريخ الانتهاء", type: "date" }, { name: "وقت إشعار الدورة", type: "time" },
      { name: "مدة الدورة", single: true, options: ["21 يومًا", "24 يومًا", "26 يومًا", "28 يومًا", "29 يومًا", "30 يومًا", "32 يومًا", "35 يومًا"] },
      { name: "مدة الحيض", single: true, options: ["يوم واحد", "يومان", "3 أيام", "4 أيام", "5 أيام", "6 أيام", "7 أيام", "أكثر من 7 أيام"] },
    ] },
    { id: 2, title: "البيانات الأساسية", emoji: "⚖️", fields: [
      { name: "الفئة العمرية", options: ["أقل من 18", "18–24", "25–34", "35–44", "45 فأكثر"] },
      { name: "الفئة الوزنية", options: ["أقل من 50 كجم", "50–59 كجم", "60–69 كجم", "70–79 كجم", "80 كجم فأكثر", "لا أرغب بالإجابة"] },
      { name: "حالة صحية مرتبطة", options: ["لا توجد", "تكيس المبايض", "بطانة الرحم المهاجرة", "اضطراب الغدة", "فقر الدم", "لا أعلم"] },
      { name: "وسيلة منع الحمل", options: ["لا أستخدم", "حبوب", "لولب نحاسي", "لولب هرموني", "وسيلة أخرى"] },
    ] },
    { id: 3, title: "الأعراض الجسدية", emoji: "😖", fields: [
      { name: "أعراض اليوم", options: ["لا توجد أعراض", "تقلصات أسفل البطن", "ألم أسفل الظهر", "صداع أو شقيقة", "انتفاخ", "ألم الثدي", "غثيان", "دوخة", "تعب شديد", "إمساك أو إسهال", "حبوب أو تغير البشرة", "تغير الشهية"] },
      { name: "درجة الألم", options: ["لا يوجد", "خفيف", "متوسط", "شديد", "يمنعني من نشاطي"] },
      { name: "أعراض تستدعي الانتباه", options: ["نزف شديد جدًا", "ألم مفاجئ أو غير معتاد", "حرارة", "إغماء", "لا توجد"] },
    ] },
    { id: 4, title: "الحالة المزاجية والنوم", emoji: "😰", fields: [
      { name: "المشاعر الحالية", options: ["هادئة", "قلقة", "عصبية", "حزينة", "حساسة عاطفيًا", "متقلبة المزاج", "لا تغيير"] },
      { name: "النوم والطاقة", options: ["نوم جيد", "أرق", "نعاس زائد", "طاقة منخفضة", "طاقة طبيعية"] },
      { name: "الرغبة في الدعم", options: ["أحتاج نصيحة", "أحتاج متابعة الأعراض", "أحتاج تذكيرًا", "لا أحتاج حاليًا"] },
    ] },
    { id: 5, title: "النزف والعناية الصحية", emoji: "🩸", fields: [
      { name: "كثافة الدم", options: ["خفيف", "متوسط", "غزير", "متقطع", "تبقيع فقط"] },
      { name: "التجلطات", options: ["لا توجد", "صغيرة", "كبيرة أو متكررة"] },
      { name: "عدد تغيير الفوطة", options: ["1–2 يوميًا", "3–4 يوميًا", "5–6 يوميًا", "أكثر من 6 يوميًا", "أستخدم وسيلة أخرى"] },
      { name: "نوع وسيلة الحماية", options: ["فوط صحية", "سدادة قطنية", "كوب الحيض", "ملابس داخلية للدورة", "أكثر من وسيلة"] },
      { name: "العناية والنشاط", options: ["شرب ماء كافٍ", "راحة", "مشي خفيف", "كمادة دافئة", "تناولت مسكنًا بعد استشارة", "لم أقم بأي إجراء"] },
    ] },
  ];

  return (
    <div style={styles.container}>
      {prediction && (
        <div style={{ ...styles.card, padding: '14px', marginBottom: '12px' }} aria-label="ملخص الدورة والخصوبة">
          <div style={{ fontSize: '13px', fontWeight: '900', color: '#7A1746', marginBottom: '10px' }}>ملخص توقعاتك القادمة</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
            <div style={{ background: '#FFF0F3', padding: '12px', borderRadius: '15px', border: '1px solid #FFD1DF' }}>
              <div style={{ color: '#D81B60', fontSize: '12px', fontWeight: '800' }}>● بداية الحيض القادم</div>
              <strong style={{ display: 'block', color: '#880E4F', fontSize: '15px', marginTop: '4px' }}>{prediction.nextDate}</strong>
            </div>
            <div style={{ background: '#FFF8E1', padding: '12px', borderRadius: '15px', border: '1px solid #FFE082' }}>
              <div style={{ color: '#B7791F', fontSize: '12px', fontWeight: '800' }}>● نهاية الحيض المتوقعة</div>
              <strong style={{ display: 'block', color: '#744210', fontSize: '14px', marginTop: '4px' }}>{prediction.nextEnd}</strong>
            </div>
            <div style={{ background: '#F0FFF4', padding: '12px', borderRadius: '15px', border: '1px solid #C6F6D5' }}>
              <div style={{ color: '#2F855A', fontSize: '12px', fontWeight: '800' }}>● فترة الخصوبة</div>
              <strong style={{ display: 'block', color: '#22543D', fontSize: '14px', marginTop: '4px' }}>{prediction.fertility}</strong>
            </div>
            <div style={{ background: '#EEF6FF', padding: '12px', borderRadius: '15px', border: '1px solid #BFDBFE' }}>
              <div style={{ color: '#2563EB', fontSize: '12px', fontWeight: '800' }}>● الإباضة المتوقعة</div>
              <strong style={{ display: 'block', color: '#1E3A8A', fontSize: '14px', marginTop: '4px' }}>{prediction.ovulation}</strong>
            </div>
          </div>
          <p style={{ margin: '10px 2px 0', color: '#777', fontSize: '11px', lineHeight: 1.7 }}>هذا تقويم تقديري مبني على آخر تاريخ مسجل ومتوسط طول دورتك، وليس وسيلة مؤكدة لمنع الحمل أو تشخيصًا طبيًا.</p>
        </div>
      )}
      <PeriodClock
        startDate={data['سجل التواريخ_تاريخ البدء']}
        cycleDuration={data['سجل التواريخ_مدة الدورة']}
        periodDays={data['سجل التواريخ_مدة الحيض']}
        prediction={prediction}
      />
      <CycleCalendar prediction={prediction} />

      <div style={styles.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
          <button onClick={() => setShowChat(true)} style={{ background: '#FFF', border: '1.5px solid #E91E63', color: '#E91E63', padding: '8px 20px', borderRadius: '15px', fontWeight: 'bold' }}>💬 استشارة رقة</button>
          <button onClick={() => setShowSavedList(!showSavedList)} style={{ background: '#f0f0f0', border: 'none', padding: '8px 15px', borderRadius: '15px' }}>🔖 المحفوظات</button>
        </div>
        <button onClick={handleSaveAndAnalyze} style={styles.btnPrimary} disabled={loading}>
          {loading ? "جاري الحفظ والتحليل..." : "حفظ وتحليل طبي شامل ✨"}
        </button>
        {saveStatus && <p role="status" aria-live="polite" style={{ margin: '12px 2px 0', color: '#7A1746', fontSize: 12, lineHeight: 1.8 }}>{saveStatus}</p>}
      </div>

      {showSavedList && (
        <div style={styles.card}>
          <h4 style={{ color: '#E91E63' }}>الردود المحفوظة</h4>
          {savedNotes.map(n => (
            <div key={n.id} style={{ padding: '10px', borderBottom: '1px solid #eee', fontSize: '12px' }}>
              {n.content.substring(0, 50)}...
              <button onClick={() => { setSavedNotes(savedNotes.filter(x => x.id !== n.id)) }} style={{ color: 'red', border: 'none', background: 'none', marginRight: '10px' }}>حذف</button>
            </div>
          ))}
        </div>
      )}

      {sections.map((sec) => (
        <div key={sec.id} style={styles.card}>
          <div onClick={() => setOpenAccordion(openAccordion === sec.id ? null : sec.id)} style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 'bold' }}>{sec.emoji} {sec.title}</span>
            <span style={{ color: '#E91E63' }}>{openAccordion === sec.id ? '▲' : '▼'}</span>
          </div>
          {openAccordion === sec.id && (
            <div style={{ padding: '15px 0 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {sec.fields.map((field) => {
                const key = `${sec.title}_${field.name}`;
                const value = data[key];
                if (field.type === 'date' || field.type === 'time') return (
                  <div key={field.name}>
                    <label style={{ fontSize: '11px', color: '#999' }}>{field.name}</label>
                    <input type={field.type} style={styles.input} value={field.type === 'time' ? reminderTime : (typeof value === 'string' ? value : '')} onChange={(e) => field.type === 'time' ? setReminderTime(e.target.value) : setData({ ...data, [key]: e.target.value })} />
                  </div>
                );
                return (
                  <fieldset key={field.name} style={{ gridColumn: '1 / -1', border: '1px solid #FFE0E8', borderRadius: 14, padding: '10px 12px', margin: 0 }}>
                    <legend style={{ padding: '0 5px', fontSize: '12px', color: '#880E4F', fontWeight: 'bold' }}>{field.name}</legend>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8 }}>
                      {field.options.map((option) => {
                        const selected = Array.isArray(value) ? value.includes(option) : value === option;
                        return <label key={option} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 9px', borderRadius: 10, background: selected ? '#FFF0F3' : '#FAFAFA', border: `1px solid ${selected ? '#E91E63' : '#EEE'}`, color: selected ? '#880E4F' : '#555', fontSize: 12, cursor: 'pointer' }}>
                          <input type="checkbox" checked={selected} onChange={() => toggleChoice(key, option, field.single)} style={{ accentColor: '#E91E63', width: 17, height: 17 }} />
                          <span>{option}</span>
                        </label>;
                      })}
                    </div>
                    {value && <div style={{ marginTop: 7, color: '#777', fontSize: 11 }}>المحدد: {displayValue(value)}</div>}
                  </fieldset>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {showChat && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: '#fff', zIndex: 2000, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '20px', background: '#E91E63', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span onClick={() => setShowChat(false)} style={{ cursor: 'pointer', fontSize: '24px' }}>✕</span>
            <span style={{ fontWeight: 'bold' }}>طبيبة رقة الذكية</span>
            <span style={{ fontSize: 12 }}>استشارة خاصة</span>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '20px', background: '#FDF4F5' }}>
            {chatHistory.map((msg) => (
              <div key={msg.id} style={{
                alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                background: msg.role === 'user' ? '#E91E63' : '#fff',
                color: msg.role === 'user' ? '#fff' : '#333',
                padding: '15px', borderRadius: '20px', marginBottom: '15px', maxWidth: '85%',
                marginLeft: msg.role === 'user' ? 'auto' : '0',
                boxShadow: '0 4px 10px rgba(0,0,0,0.05)', whiteSpace: 'pre-wrap',
                position: 'relative'
              }}>
                {msg.image && <img src={msg.image} alt="الصورة المرفقة" style={{ display: 'block', maxWidth: 200, maxHeight: 200, objectFit: 'cover', borderRadius: 12, marginBottom: 8 }} />}
                {msg.content}
                <div style={{ display: 'flex', gap: '10px', marginTop: '10px', borderTop: '1px solid rgba(0,0,0,0.05)', paddingTop: '5px' }}>
                  <button onClick={() => deleteMessage(msg.id)} style={{ fontSize: '10px', color: msg.role === 'user' ? '#ffc1c1' : '#E91E63', background: 'none', border: 'none' }}>حذف 🗑️</button>
                  {msg.role === 'ai' && <button onClick={() => saveToNotes(msg)} style={{ fontSize: '10px', color: '#38A169', background: 'none', border: 'none' }}>حفظ 🔖</button>}
                </div>
              </div>
            ))}
            {loading && <p style={{ textAlign: 'center', color: '#E91E63' }}>جاري التفكير...</p>}
          </div>

          <div style={{ ...styles.chatBar, flexWrap: 'wrap' }}>
            <div style={{ flexBasis: '100%' }}>
              <ChatMediaControls imageData={chatImage} onImageSelected={setChatImage} onImageRemoved={() => setChatImage(null)}
                onTranscript={(text) => setChatInput((value) => `${value}${value ? ' ' : ''}${text}`)} disabled={loading} accent="#E91E63" />
            </div>
            <input
              style={styles.chatInput}
              placeholder="اسألي طبيبة رقة أي شيء..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSendMessage())}
            />
            <button onClick={handleSendMessage} style={styles.sendBtn}>🚀</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MenstrualTracker;
