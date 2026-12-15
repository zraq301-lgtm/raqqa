import { chatWithRaqqaAi, replyText } from './aiClient';
const COURSE_CONTEXT = 'دورة إدارة الوقت بوعي – رِقّة. محاورها: ترتيب الأولويات، بناء خطة يوم واقعية، تحقيق التوازن والراحة، وتجاوز التحديات. أجيبي بالعربية وبصيغة مخاطبة مؤنثة، وقدّمي توجيهًا عمليًا قصيرًا مرتبطًا بهذه المحاور. لا تدّعي معرفة إجابات أو درجات المتدربة من داخل منصة الدورة، ولا تقدمي تشخيصًا أو وعودًا قاطعة.';

export async function askMiniCourseAssistant(question) {
  const text = String(question || '').trim();
  if (!text) throw new Error('اكتبي سؤالك أولًا.');
  const result = await chatWithRaqqaAi({
    specialty: 'home',
    context: COURSE_CONTEXT,
    messages: [
      { role: 'system', content: COURSE_CONTEXT },
      { role: 'user', content: text.slice(0, 6000) },
    ],
    maxTokens: 700,
  });
  const reply = replyText(result);
  if (!reply) throw new Error('لم يصل رد من شات التدريب.');
  return reply;
}
