import { askRelationshipAssistant } from '../services/privateAssistant';
import React, { useState, useEffect, useRef } from 'react';
import {
  Heart, MessageCircle, Trash2, Save,
  Send, Star, ShieldCheck, Flame,
  Moon, Flower2, Sparkles, Brain, PlusCircle, X, Flag
} from 'lucide-react';
import ChatMediaControls from '../components/ChatMediaControls';
import { persistAiHealthRecord, persistAiScheduledNotification } from '../services/profileApi';

const MarriageApp = () => {
  const [activeList, setActiveList] = useState(null);
  const [selectedItems, setSelectedItems] = useState({});
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState([]);
  const [savedResponses, setSavedResponses] = useState([]);
  const [userInput, setUserInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [chatImage, setChatImage] = useState(null);

  const reportAiMessage = (text) => {
    const subject = encodeURIComponent('بلاغ عن محتوى مولد بالذكاء - رِقّة');
    const body = encodeURIComponent(`أرغب في الإبلاغ عن هذا الرد من مستشارة رِقّة:\n\n${String(text || '').slice(0, 4000)}`);
    window.location.href = `mailto:zraq301@gmail.com?subject=${subject}&body=${body}`;
  };

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (showChat) scrollToBottom();
  }, [messages, loading, showChat]);

  // --- دالة الحفظ والجدولة المحلية الجديدة ---
  const handleSaveAndAnalysis = async (aiGeneratedReport, scheduledTime) => {
    try {
      await persistAiHealthRecord('marital_intimacy', { report: aiGeneratedReport });
      // 1. إعداد نص الإشعار الفوري للتأكيد
      const instantConfirm = {
        id: Math.floor(Math.random() * 10000),
        title: "✅ تم حفظ بياناتك بشكل آمن",
        body: "تم تحليل بياناتك وحفظ التقرير، وسنذكّرك في الموعد المحدد.",
        scheduled_for: new Date(Date.now() + 500).toISOString(), // يظهر فوراً بعد نصف ثانية
      };

      // 2. إعداد إشعار الموعد المخصص الذي يحتوي على تقرير الذكاء الاصطناعي
      const aiReportNotification = {
        id: Math.floor(Math.random() * 10000),
        title: "✨ تقرير رقة الذكي",
        body: aiGeneratedReport, // نص تقرير الذكاء الاصطناعي الذي سيظهر للمستخدم
        scheduled_for: scheduledTime, // التاريخ والوقت المخصص
        extra: { report: aiGeneratedReport }
      };

      // 3. الحفظ المحلي في المصفوفة الموحدة (raqqa_local_reminders)
      const existingReminders = JSON.parse(localStorage.getItem('raqqa_local_reminders') || '[]');
      const updatedReminders = [...existingReminders, instantConfirm, aiReportNotification];
      localStorage.setItem('raqqa_local_reminders', JSON.stringify(updatedReminders));

      // 4. إطلاق إشارة التفعيل الفوري لملف App.jsx لجدولة الإشعارات في الأندرويد
      window.dispatchEvent(new Event('trigger_sync_notifications'));
      await persistAiScheduledNotification({ category: 'marital_intimacy', title: 'تذكير رقة الخاص', body: 'لديكِ متابعة خاصة محفوظة في حسابك.', scheduled_for: scheduledTime });

      console.log("🚀 تم الحفظ، التحليل، وإرسال إشارة الإشعار الفوري");

    } catch (error) {
      console.error("خطأ في عملية الحفظ والجدولة:", error);
    }
  };

  const categories = [
    { id: "bonding", title: "الود والاتصال العاطفي", icon: <Heart size={24} />, items: ["لغة الحوار 🗣️", "تبادل النظرات 👀", "كلمات التقدير 💌", "الهدايا 🎁", "الدعم 🤝", "الضحك 😂", "وقت خاص ☕", "اللمس 🤚", "الأمان 🛡️", "التسامح 🏳️"] },
    { id: "foreplay", title: "لغة الجسد والتمهيد", icon: <Flower2 size={24} />, items: ["القبلات 💋", "الأحضان 🫂", "الملاطفة 🌸", "لغة العيون ✨", "همس 👂", "تدليك 💆‍♂️", "نظافة 🧼", "تأنق 👗"] },
    { id: "physical", title: "الصحة والتبادل الجنسي", icon: <Flame size={24} />, items: ["الرغبة 🌡️", "المبادرة ⚡", "مناطق الإثارة 📍", "التفاعل 🔥", "التعبير 💬", "الإشباع ✅", "المدة ⏳"] },
    { id: "climax", title: "النشوة وما بعدها", icon: <Star size={24} />, items: ["النشوة 🌟", "تزامن 💞", "الكلمات 🗣️", "بقاء 🧘‍♂️", "رضا ✨"] },
    { id: "creativity", title: "الابتكار والنشاط", icon: <Sparkles size={24} />, items: ["أماكن 🏡", "أوضاع 🔄", "روتين 🔨", "روائح 🕯️", "مفاجآت 🎈"] },
    { id: "ethics", title: "الضوابط الشرعية", icon: <ShieldCheck size={24} />, items: ["تجنب الحيض 🚫", "تجنب الدبر 🛑", "خصوصية 🤐", "لا إكراه ❌", "ستر 🧺"] },
    { id: "health", title: "الصحة الفسيولوجية", icon: <PlusCircle size={24} />, items: ["قدرة 💪", "ألم 💊", "هرمونات 🧬", "رياضة 🏋️‍♂️", "تغذية 🥑"] },
    { id: "barriers", title: "العوائق والمشكلات", icon: <Brain size={24} />, items: ["ضغوط 🌪️", "أبناء 🧒", "تعب 🔋", "ملل 💤", "الجسد 🪞"] },
    { id: "awareness", title: "الثقافة والوعي", icon: <MessageCircle size={24} />, items: ["الرجل 🧠", "المرأة 🌸", "كتب 📚", "متعة 🎯"] },
    { id: "spiritual", title: "الاطمئنان الروحي", icon: <Moon size={24} />, items: ["دعاء 🤲", "غسل 🚿", "شكر 🛐", "نية 💎"] }
  ];

  const handleProcess = async (userInputs, pageTitle, imageUrl = null, shouldSave = false) => {
    const summary = Object.entries(userInputs)
      .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')
      .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(" - ") : String(value)}`)
      .join(", ");

    const MARRIAGE_EXPERT_PROMPT = `
      أنتِ "رقة"، مستشارة علاقات زوجية خبيرة ومتخصصة جداً.
      مهمتكِ: تقديم إرشاد تثقيفي دقيق ومحترم حول العلاقة الزوجية والحميمية لتعزيز الحوار والرضا والسلامة.
      القيود: لا تجيبي على أي سؤال خارج نطاق العلاقات الزوجية.
      الأسلوب: استخدمي لغة دافئة وأنثوية، وتجنبي الوصف الفاضح أو الإباحي، وقدمي خطوات عملية مناسبة للمتزوجات.
    `;

    try {
      const aiResponse = await askRelationshipAssistant({
        question: `${MARRIAGE_EXPERT_PROMPT}\nالقسم: ${pageTitle}\nالمدخلات المختارة: ${summary || 'لا توجد اختيارات؛ أجيبي عن السؤال المرسل.'}\nقدمي إرشادًا تثقيفيًا واضحًا ومفصلًا مع مراعاة الخصوصية والرضا والسلامة.`,
        image: imageUrl || undefined,
      });
      const responseText = String(aiResponse?.data?.reply || aiResponse?.data?.message || '').trim();
      if (!responseText) throw new Error('empty_ai_response');

      // إذا كان الطلب يتطلب حفظ (من القوائم)، نقوم بجدولة الإشعار بعد 48 ساعة
      if (shouldSave) {
        const scheduledDate = new Date();
        scheduledDate.setHours(scheduledDate.getHours() + 48);
        await handleSaveAndAnalysis(responseText, scheduledDate.toISOString());
      }

      return responseText;
    } catch (err) {
      console.error("فشل الاتصال:", err);
      if (err?.message === 'empty_ai_response') return 'لم تصل إجابة من خدمة التحليل. حاولي إرسال المدخلات مرة أخرى.';
      if (err?.message?.includes('سجّلي الدخول')) return 'يجب تسجيل الدخول أولاً حتى أتمكن من تحليل مدخلاتك بشكل خاص وآمن.';
      if (err?.message?.includes('الموافقة')) return 'لم يتم إرسال المدخلات لأن موافقة معالجة الشات لم تُمنح.';
      return "تعذر الحصول على الإجابة الآن. تحققي من اتصالك بالإنترنت وحاولي مرة أخرى.";
    }
  };

  const handleAnalysis = async (cat) => {
    const selected = selectedItems[cat.id] || [];
    if (selected.length === 0) return;
    setShowChat(true);
    setLoading(true);
    const result = await handleProcess({ [cat.title]: selected }, cat.title, null, true);
    setMessages(prev => [
      ...prev,
      { role: 'user', text: `تحليل قائمة: ${cat.title}` },
      { role: 'ai', text: result }
    ]);
    setLoading(false);
    setActiveList(null);
  };

  const handleManualChat = async (text = userInput, imageData = chatImage) => {
    const question = text.trim() || (imageData ? 'أرجو تقديم إرشاد مناسب حول الصورة المرفقة.' : '');
    if ((!question && !imageData) || loading) return;
    setMessages(prev => [...prev, { role: 'user', text: question, image: imageData, id: Date.now() }]);
    setLoading(true);
    setUserInput('');
    setChatImage(null);
    const result = await handleProcess({ 'سؤال': question || 'الصورة المرفقة' }, 'دردشة خاصة', imageData, false);
    setMessages(prev => [...prev, { role: 'ai', text: result, id: Date.now() }]);
    setLoading(false);
  };

  const saveToArchive = (msg) => {
    setSavedResponses(prev => [...prev, { id: Date.now(), text: msg }]);
  };

  const deleteSaved = (id) => {
    setSavedResponses(prev => prev.filter(item => item.id !== id));
  };

  return (
    <div style={{ backgroundColor: '#fffaf0', minHeight: '100vh', direction: 'rtl', fontFamily: 'sans-serif' }}>
      <header style={{ background: '#800020', color: '#d4af37', padding: '15px', textAlign: 'center', position: 'sticky', top: 0, zIndex: 500 }}>
        <h1 style={{ margin: 0, fontSize: '1.2rem' }}>مستشارة رقة للسعادة الزوجية</h1>
      </header>

      <button onClick={() => setShowChat(true)} style={{ position: 'fixed', bottom: '105px', left: '25px', background: '#d4af37', border: 'none', borderRadius: '50%', width: '60px', height: '60px', zIndex: 120, boxShadow: '0 4px 15px rgba(0,0,0,0.3)' }}>
        <Sparkles color="#800020" size={30} />
      </button>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', padding: '15px' }}>
        {categories.map(cat => (
          <div key={cat.id} onClick={() => setActiveList(cat)} style={{ background: '#fff', borderRadius: '15px', padding: '20px', textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', cursor: 'pointer', border: '1px solid #f0e0e0' }}>
            <div style={{ color: '#800020', marginBottom: '10px' }}>{cat.icon}</div>
            <div style={{ fontSize: '0.9rem', fontWeight: 'bold', color: '#800020' }}>{cat.title}</div>
          </div>
        ))}
      </div>

      {savedResponses.length > 0 && (
        <div style={{ padding: '15px', borderTop: '2px solid #800020', marginTop: '20px' }}>
          <h3 style={{ color: '#800020', fontSize: '1rem' }}>🔖 الردود المحفوظة:</h3>
          {savedResponses.map(res => (
            <div key={res.id} style={{ background: '#fff', padding: '10px', borderRadius: '10px', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', border: '1px solid #eee' }}>
              <span style={{ flex: 1 }}>{res.text.substring(0, 50)}...</span>
              <Trash2 size={18} color="#ff4d4d" onClick={() => deleteSaved(res.id)} style={{ cursor: 'pointer', marginLeft: '10px' }} />
            </div>
          ))}
        </div>
      )}

      {activeList && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '450px', borderRadius: '25px', maxHeight: '85vh', overflowY: 'auto', padding: '25px', position: 'relative' }}>
            <X onClick={() => setActiveList(null)} style={{ position: 'absolute', top: 20, left: 20, cursor: 'pointer', color: '#800020' }} />
            <h2 style={{ color: '#800020', fontSize: '1.1rem', marginBottom: '20px' }}>{activeList.title}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {activeList.items.map(item => (
                <button
                  key={item}
                  onClick={() => {
                    const current = selectedItems[activeList.id] || [];
                    setSelectedItems({ ...selectedItems, [activeList.id]: current.includes(item) ? current.filter(i => i !== item) : [...current, item] });
                  }}
                  style={{ padding: '10px', border: '1px solid #eee', borderRadius: '10px', fontSize: '0.8rem', backgroundColor: (selectedItems[activeList.id] || []).includes(item) ? '#800020' : '#f9f9f9', color: (selectedItems[activeList.id] || []).includes(item) ? '#fff' : '#333' }}
                >
                  {item}
                </button>
              ))}
            </div>
            <button onClick={() => handleAnalysis(activeList)} style={{ width: '100%', marginTop: '20px', padding: '15px', background: '#800020', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold' }}>تحليل وحفظ في رقة</button>
          </div>
        </div>
      )}

      {showChat && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: '#fff', zIndex: 2000, display: 'flex', flexDirection: 'column' }}>
          <div style={{ background: '#800020', color: '#d4af37', padding: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 'bold' }}>✨ مستشارة رقة الذكية</span>
            <X onClick={() => setShowChat(false)} style={{ cursor: 'pointer' }} />
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '15px', background: '#fff9f9' }}>
            {messages.map((m, i) => (
              <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', background: m.role === 'user' ? '#800020' : '#fff', color: m.role === 'user' ? '#fff' : '#333', padding: '12px 18px', borderRadius: '20px', marginBottom: '15px', maxWidth: '85%', marginLeft: m.role === 'user' ? 'auto' : '0', boxShadow: '0 2px 6px rgba(0,0,0,0.05)', border: m.role === 'ai' ? '1px solid #f0e0e0' : 'none', position: 'relative' }}>
                {m.image && <img src={m.image} alt="الصورة المرفقة" style={{ display: 'block', maxWidth: 190, maxHeight: 190, objectFit: 'cover', borderRadius: 12, marginBottom: 8 }} />}
                {m.text}
                {m.role === 'ai' && (
                  <span style={{ position: 'absolute', bottom: '-24px', left: '5px', display: 'flex', gap: 10, color: '#800020' }}>
                    <Save size={14} onClick={() => saveToArchive(m.text)} style={{ cursor: 'pointer' }} aria-label="حفظ الرد" />
                    <Flag size={14} onClick={() => reportAiMessage(m.text)} style={{ cursor: 'pointer' }} aria-label="الإبلاغ عن الرد" />
                  </span>
                )}
              </div>
            ))}
            {loading && <div style={{ color: '#800020', fontSize: '0.8rem', textAlign: 'center' }}>رقة تراجع مكتبتها... 🖋️</div>}
            <div ref={messagesEndRef} />
          </div>

          <div style={{ padding: '10px 15px 30px', background: '#fff', display: 'flex', flexWrap: 'wrap', gap: '8px', borderTop: '1px solid #eee', alignItems: 'center' }}>
            <div style={{ flexBasis: '100%' }}>
              <ChatMediaControls imageData={chatImage} onImageSelected={setChatImage} onImageRemoved={() => setChatImage(null)}
                onTranscript={(text) => setUserInput(value => `${value}${value ? ' ' : ''}${text}`)} disabled={loading} accent="#800020" />
            </div>
            <input value={userInput} onChange={(e) => setUserInput(e.target.value)} placeholder="اكتبي سؤالك هنا..." style={{ flex: 1, minWidth: 0, padding: '14px 20px', borderRadius: '30px', border: '1px solid #ddd', outline: 'none' }} onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleManualChat())} />
            <button disabled={loading || (!userInput.trim() && !chatImage)} onClick={() => handleManualChat()} style={{ background: '#d4af37', border: 'none', borderRadius: '50%', width: '50px', height: '50px', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: loading ? 0.6 : 1 }} aria-label="إرسال الرسالة">
              <Send size={22} color="#800020" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MarriageApp;
