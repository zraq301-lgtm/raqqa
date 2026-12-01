const DAY_MS = 24 * 60 * 60 * 1000;

export function readStoredJson(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`[Raqqa] Could not persist ${key} on this device.`, error?.message || error);
    return false;
  }
}

export function parseDateInput(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day ? null : date;
}

export function toDateInput(date) {
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

const formatDate = (date) => date?.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }) || '—';
const utcDayNumber = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;

export function parseDuration(value, fallback) {
  const normalized = String(value || '').trim();
  if (/أكثر\s*من\s*7/.test(normalized)) return 8;
  const match = normalized.match(/\d+/);
  return match ? Number(match[0]) : fallback;
}

export function calculateCycleCalendar({ startDate, endDate, cycleLength, periodLength, today = new Date() }) {
  const start = parseDateInput(startDate);
  if (!start) return null;
  const cycle = Math.min(35, Math.max(21, Number(cycleLength) || 28));
  const enteredEnd = parseDateInput(endDate);
  if (enteredEnd && enteredEnd < start) return { invalidEnd: true };

  const currentDay = new Date(today);
  currentDay.setHours(0, 0, 0, 0);
  if (start > currentDay) return { futureStart: true };

  const measuredPeriod = enteredEnd ? utcDayNumber(enteredEnd) - utcDayNumber(start) + 1 : 0;
  const period = measuredPeriod >= 1 && measuredPeriod <= 14 ? measuredPeriod : Math.min(14, Math.max(1, Number(periodLength) || 5));
  const daysSinceStart = utcDayNumber(currentDay) - utcDayNumber(start);
  // Always predict a start strictly after today, including when today is a cycle boundary.
  const cyclesUntilNextStart = Math.max(1, Math.floor(daysSinceStart / cycle) + 1);
  const nextStart = addDays(start, cyclesUntilNextStart * cycle);
  const nextEnd = addDays(nextStart, period - 1);
  const ovulation = addDays(nextStart, -14);
  const fertileStart = addDays(ovulation, -5);
  const cycles = Array.from({ length: 4 }, (_, index) => {
    const periodStart = addDays(nextStart, index * cycle);
    const periodEnd = addDays(periodStart, period - 1);
    const estimatedOvulation = addDays(periodStart, -14);
    return {
      periodStart: toDateInput(periodStart),
      periodEnd: toDateInput(periodEnd),
      ovulation: toDateInput(estimatedOvulation),
      fertileStart: toDateInput(addDays(estimatedOvulation, -5)),
      fertileEnd: toDateInput(estimatedOvulation),
    };
  });

  return {
    cycleLength: cycle,
    periodLength: period,
    nextDateRaw: toDateInput(nextStart),
    nextEndRaw: toDateInput(nextEnd),
    ovulationRaw: toDateInput(ovulation),
    fertileStartRaw: toDateInput(fertileStart),
    fertileEndRaw: toDateInput(ovulation),
    nextDate: formatDate(nextStart),
    nextEnd: formatDate(nextEnd),
    ovulation: formatDate(ovulation),
    fertility: `${formatDate(fertileStart)} – ${formatDate(ovulation)}`,
    cycles,
  };
}

export function buildNextPeriodReminder(prediction, reminderTime = '09:00', now = new Date()) {
  const scheduledDate = parseDateInput(prediction?.nextDateRaw);
  if (!scheduledDate) return null;
  const match = String(reminderTime || '09:00').match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  scheduledDate.setHours(hours, minutes, 0, 0);
  if (scheduledDate <= now) return null;
  return {
    id: 'menstrual-next-period',
    category: 'menstrual',
    title: 'تذكير موعد الدورة المتوقع',
    body: `قد تبدأ دورتك في ${formatDate(parseDateInput(prediction.nextDateRaw))}. هذا موعد تقديري يمكنك تحديثه بتسجيل بداية الدورة الفعلية.`,
    scheduled_for: scheduledDate.toISOString(),
    extra: { type: 'menstrual_prediction', prediction },
  };
}

export function getStableNotificationId(value) {
  const hash = [...String(value || '')].reduce((result, character) => ((result * 31) + character.charCodeAt(0)) >>> 0, 7);
  return (hash & 0x7fffffff) || 7;
}

export function replaceMenstrualPredictionReminder(reminders, nextReminder) {
  const safeReminders = Array.isArray(reminders) ? reminders : [];
  const retained = safeReminders.filter((reminder) => (
    reminder?.id !== 'menstrual-next-period'
    && !['menstrual_prediction', 'menstrual_saved'].includes(reminder?.extra?.type)
  ));
  return nextReminder ? [...retained, nextReminder] : retained;
}

export function syncDeviceReminderQueue(timeoutMs = 10000) {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
    return Promise.resolve({ success: false, reason: 'window_unavailable' });
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result || { success: false, reason: 'empty_sync_result' });
    };
    const timer = window.setTimeout(() => finish({ success: false, reason: 'notification_sync_timeout' }), timeoutMs);
    window.dispatchEvent(new CustomEvent('trigger_sync_notifications', { detail: { resolve: finish } }));
  });
}
