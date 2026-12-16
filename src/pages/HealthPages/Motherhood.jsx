import { privateAiPost } from '../../services/apiClient';
import React, { useState, useEffect, useRef } from 'react';
import { CapacitorHttp } from '@capacitor/core';
import ChatMediaControls from '../../components/ChatMediaControls';
import { saveHealthInput } from '../../services/profileApi';

const Motherhood = () => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [checkedItems, setCheckedItems] = useState({});
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [inputText, setInputText] = useState("");
  const [chatImage, setChatImage] = useState(null);
  const [savedReplies, setSavedReplies] = useState([]);
  const [showSavedList, setShowSavedList] = useState(false);

  const chatEndRef = useRef(null);

  const lists = [
    { title: "تعديل السلوك", icon: "fa-child", items: ["التعزيز الإيجابي", "تجاهل السلوكيات المزعجة", "العواقب المنطقية", "وضع حدود واضحة", "لوحة النجوم والمكافآت", "النمذجة والقدوة", "قضاء وقت خاص", "الاستماع الفعال", "بدائل كلمة لا", "توفير بيئة آمنة"] },
    { title: "غرس القناعات", icon: "fa-heart", items: ["قيمة الصدق", "الإيمان بالقدرات", "احترام الاختلاف", "العمل الجماعي", "قيمة الامتنان", "المثابرة", "حب التعلم", "المسؤولية البيئية", "الأمانة", "الرحمة بالضعفاء"] },
    { title: "الذكاء العاطفي", icon: "fa-brain", items: ["تسمية المشاعر", "مهارة التعاطف", "تنفس الهدوء", "الاعتراف بالمشاعر", "حل النزاعات سلمياً", "بناء الثقة بنفسه", "التعامل مع الخوف", "فهم لغة الجسد", "تحمل الإحباط", "تنمية التفاؤل"] },
    { title: "تطوير المعرفة", icon: "fa-book-open", items: ["القراءة اليومية", "ألعاب الألغاز", "تجارب علمية منزلية", "تعلم لغة ثانية", "الرحلات التعليمية", "الحساب الذهني", "النقاشات المفتوحة", "الثقافات العالمية", "تكنولوجيا هادفة", "تشجيع الهوايات"] },
    { title: "الصحة والنشاط", icon: "fa-apple-whole", items: ["نظام غذائي متوازن", "ساعات نوم كافية", "شرب الماء", "ممارسة الرياضة", "النظافة الشخصية", "الفحوصات الدورية", "تقليل السكريات", "وقت في الطبيعة", "المهارات الحركية", "سلامة الجسد"] },
    { title: "مهارات اجتماعية", icon: "fa-users", items: ["إلقاء التحية", "مشاركة الألعاب", "آداب المائدة", "تكوين صداقات", "الاعتذار الصادق", "الاستماع للغير", "طلب الإذن", "التعاون المنزلي", "مهارات القيادة", "التعبير عن الرأي"] },
    { title: "الاستقلال", icon: "fa-star", items: ["ارتداء الملابس", "ترتيب السرير", "تحضير وجبة", "اتخاذ قرارات", "إدارة المصروف", "الالتزام بالجدول", "حل المشكلات", "عناية بالنباتات", "تحمل النتيجة", "إسعافات أولية"] },
    { title: "رعاية الأم", icon: "fa-spa", items: ["تخصيص وقت للراحة", "ممارسة هواية", "طلب المساعدة", "التواصل مع أمهات", "تخطي شعور الذنب", "نوم كافٍ", "قراءة تربوية", "التأمل واليوجا", "تحديد الأولويات", "الاحتفال بالإنجاز"] },
    { title: "الأمان والحماية", icon: "fa-shield-halved", items: ["لمسات الأمان", "حفظ أرقام الطوارئ", "سلامة المنزل", "الأمان الرقمي", "التصرف عند الضياع", "قواعد مع الغرباء", "قواعد المرور", "التواصل المفتوح", "معرفة العنوان", "مواجهة التنمر"] },
    { title: "الإبداع والخيال", icon: "fa-palette", items: ["القصص الخيالية", "اللعب الحر", "الرسم والتلوين", "الأشغال اليدوية", "تمثيل الأدوار", "تأليف قصص", "البناء بالمكعبات", "جمع كنوز الطبيعة", "الاستماع للفنون", "الفوضى الإبداعية"] }
  ];

  // --- الدالة المستبدلة ---
  const handleSaveAndAnalysis = async (aiGeneratedReport, scheduledTime) => {
    try {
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

      console.log("🚀 تم الحفظ، التحليل، وإرسال إشارة الإشعار الفوري");

    } catch (error) {
      console.error("خطأ في عملية الحفظ والجدولة:", error);
    }
  };

  const saveDataToDB = async (selectedOnes) => {
    await saveHealthInput('motherhood', {
      category: lists[selectedIdx].title,
      selected: selectedOnes,
      value: selectedOnes[0] || "نشاط تربوي",
      selectedIndex: selectedIdx,
    }, { schemaVersion: 1 });
  };

  const getAIAnalysis = async (customPrompt = null, imageData = null) => {
    setIsLoading(true);
    setIsChatOpen(true);
    const currentList = lists[selectedIdx];
    const selectedOnes = currentList.items.filter(item => checkedItems[`${selectedIdx}-${item}`]);

    if (!customPrompt && !selectedOnes.length) {
      setMessages(prev => [...prev, {
        id: Date.now(),
        text: 'اختاري عادة أو أكثر أولًا، ثم اضغطي على زر التحليل التربوي.',
        sender: 'ai',
        timestamp: new Date().toLocaleTimeString(),
      }]);
      setIsLoading(false);
      return;
    }

    // حفظ السجل اختياري؛ لا نمنع تحليل الاختيارات إذا كان الحساب أو الخادم غير متاح.
    if (!customPrompt) {
      try {
        await saveDataToDB(selectedOnes);
      } catch (error) {
        console.warn('[Raqqa] تعذر حفظ مدخلات الأمومة؛ سيستمر التحليل محليًا:', error?.message || error);
      }
    }
    const systemExpertise = "أنت طبيب استشاري تربوي متخصص في علم نفس الأطفال. ردك يجب أن يكون مهنياً، توعوياً، ويستند إلى أفضل الممارسات التربوية الحديثة لتوجيه الأم نحو الصواب.";
    const promptMessage = customPrompt
      ? `${systemExpertise} سؤال الأم: ${customPrompt}${imageData ? ' (أرفقت صورة؛ راعيها في الإجابة عند إمكان ذلك.)' : ''}`
      : `${systemExpertise} الأم أنجزت مع طفلها: (${selectedOnes.join(", ")}) في مجال ${currentList.title}. قدم تحليلاً طبياً تربوياً.`;

    if (customPrompt) setMessages(prev => [...prev, { id: Date.now(), text: customPrompt, sender: 'user', timestamp: new Date().toLocaleTimeString(), image: imageData }]);
    try {
      const response = await privateAiPost({
        specialtyTopic: 'motherhood',
        data: { prompt: promptMessage, image: imageData || undefined }
      });
      const responseText = response.data.reply || response.data.message || "عذراً، المستشار مشغول حالياً.";

      setMessages(prev => [...prev, { id: Date.now(), text: responseText, sender: 'ai', timestamp: new Date().toLocaleTimeString() }]);

      setChatImage(null);
      if (!customPrompt) {
        const nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 7);
        await handleSaveAndAnalysis(responseText, nextWeek.toISOString());
      }

    } catch (err) {
      setMessages(prev => [...prev, { id: Date.now(), text: "تعذر إعداد الإجابة الآن. تحققي من اتصالك بالإنترنت وحاولي مرة أخرى.", sender: 'ai' }]);
    } finally { setIsLoading(false); }
  };

  const sendChatQuestion = () => {
    const question = inputText.trim() || (chatImage ? 'حللي الصورة المرفقة من فضلك.' : '');
    if (!question || isLoading) return;
    const image = chatImage;
    setInputText('');
    getAIAnalysis(question, image);
  };

  const deleteMessage = (id) => setMessages(prev => prev.filter(m => m.id !== id));

  const saveReply = (msg) => {
    if (!savedReplies.find(r => r.id === msg.id)) {
      setSavedReplies(prev => [...prev, msg]);
      alert("تمت إضافة الرد إلى قائمة الحفظ بنجاح!");
    }
  };

  const removeSavedReply = (id) => setSavedReplies(prev => prev.filter(r => r.id !== id));

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  return (
    <div style={styles.container}>
      <div style={styles.topBar}>
        <button style={styles.specialistBtn} onClick={() => setIsChatOpen(true)}>
          <i className="fas fa-user-md"></i> استشاري الأطفال والتربية
        </button>
      </div>

      <header style={styles.header}>
        <h1>أكاديمية رقة للأمومة</h1>
        <p>بناء شخصية الطفل بمعايير علمية</p>
      </header>

      <div style={styles.navScroll}>
        {lists.map((list, i) => (
          <button key={i} style={{...styles.navBtn, ...(selectedIdx === i ? styles.activeNav : {})}} onClick={() => setSelectedIdx(i)}>
            <i className={`fas ${list.icon}`}></i>
            <span>{list.title}</span>
          </button>
        ))}
      </div>

      <div style={styles.card}>
        <h2 style={styles.cardTitle}>{lists[selectedIdx].title}</h2>
        <div style={styles.grid}>
          {lists[selectedIdx].items.map((item, i) => (
            <label key={i} style={styles.itemRow}>
              <input type="checkbox" checked={!!checkedItems[`${selectedIdx}-${item}`]} onChange={() => setCheckedItems({...checkedItems, [`${selectedIdx}-${item}`]: !checkedItems[`${selectedIdx}-${item}`]})} />
              <span style={checkedItems[`${selectedIdx}-${item}`] ? styles.done : {}}>{item}</span>
            </label>
          ))}
        </div>
        <button style={styles.analyzeBtn} onClick={() => getAIAnalysis()}>
          <i className="fas fa-brain"></i> الحصول على تحليل تربوي
        </button>
      </div>

      {isChatOpen && (
        <div style={styles.chatOverlay}>
          <div style={styles.chatBox}>
            <div style={styles.chatHeader}>
              <span><i className="fas fa-stethoscope"></i> العيادة التربوية</span>
              <div style={{display:'flex', gap:'15px', alignItems:'center'}}>
                <button onClick={() => setShowSavedList(!showSavedList)} style={{background:'none', border:'none', color:'white', cursor:'pointer'}}>
                  <i className="fas fa-bookmark"></i>
                </button>
                <button onClick={() => setIsChatOpen(false)} style={styles.closeBtn}>&times;</button>
              </div>
            </div>

            <div style={styles.chatContent}>
              {showSavedList ? (
                <div>
                  <h4 style={{textAlign:'center', color:'#6a5acd'}}>الردود المحفوظة 📌</h4>
                  {savedReplies.map(r => (
                    <div key={r.id} style={{...styles.msgBubble, marginBottom:'10px', width:'100%'}}>
                      <p style={styles.msgText}>{r.text}</p>
                      <button onClick={() => removeSavedReply(r.id)} style={styles.delBtn}>حذف من الحفظ</button>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {messages.length === 0 && <p style={styles.emptyMsg}>مرحباً بكِ في العيادة التربوية.</p>}
                  {messages.map(msg => (
                    <div key={msg.id} style={msg.sender === 'ai' ? styles.aiMsgRow : styles.userMsgRow}>
                      <div style={styles.msgBubble}>
                        {msg.image && <img src={msg.image} alt="الصورة المرفقة" style={{maxWidth:'100%', maxHeight:220, objectFit:'contain', borderRadius:'10px', marginBottom:8}} />}<p style={styles.msgText}>{msg.text}</p>
                        <div style={styles.msgFooter}>
                          <small>{msg.timestamp}</small>
                          <div style={{display:'flex', gap:'8px'}}>
                            {msg.sender === 'ai' && <button onClick={() => saveReply(msg)} style={styles.saveBtn}><i className="fas fa-bookmark"></i></button>}
                            <button onClick={() => deleteMessage(msg.id)} style={styles.delBtn}><i className="fas fa-trash"></i></button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {isLoading && <div style={styles.loading}>جاري التحليل... ⏳</div>}
                  <div ref={chatEndRef} />
                </>
              )}
            </div>

            <div style={styles.chatInputArea}>
              <div style={styles.mediaBar}>
                <ChatMediaControls imageData={chatImage} onImageSelected={setChatImage} onImageRemoved={() => setChatImage(null)}
                  onTranscript={(text) => setInputText((value) => `${value}${value ? ' ' : ''}${text}`)} disabled={isLoading} accent="#6a5acd" />
              </div>
              <div style={styles.inputRow}>
                <input value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder="اكتبي استشارتك..." style={styles.input} onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendChatQuestion())} />
                <button onClick={sendChatQuestion} disabled={isLoading || (!inputText.trim() && !chatImage)} style={styles.sendBtn}>
                  <i className="fas fa-paper-plane"></i>
                  <small style={{display:'block', fontSize:'0.6rem'}}>إرسال</small>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: { direction: 'rtl', padding: '15px', backgroundColor: '#fdf7f9', minHeight: '100vh', fontFamily: 'sans-serif' },
  topBar: { display: 'flex', justifyContent: 'center', marginBottom: '15px' },
  specialistBtn: { padding: '10px 20px', borderRadius: '20px', border: 'none', background: '#6a5acd', color: 'white', fontWeight: 'bold' },
  header: { textAlign: 'center', marginBottom: '20px', color: '#6a5acd' },
  navScroll: { display: 'flex', overflowX: 'auto', gap: '10px', paddingBottom: '10px' },
  navBtn: { flex: '0 0 auto', padding: '12px', borderRadius: '15px', border: '1px solid #ddd', background: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '85px' },
  activeNav: { background: '#ff85a2', color: 'white', borderColor: '#ff85a2' },
  card: { background: 'white', padding: '20px', borderRadius: '20px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' },
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '15px' },
  itemRow: { display: 'flex', alignItems: 'center', gap: '8px', padding: '8px', borderBottom: '1px solid #f9f9f9', fontSize: '0.9rem' },
  done: { textDecoration: 'line-through', color: '#ccc' },
  analyzeBtn: { width: '100%', padding: '12px', borderRadius: '25px', border: 'none', background: '#ff85a2', color: 'white', fontWeight: 'bold' },
  chatOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 3000, display: 'flex', justifyContent: 'center', alignItems: 'flex-end' },
  chatBox: { width: '100%', maxWidth: '500px', height: '90vh', background: 'white', borderRadius: '25px 25px 0 0', display: 'flex', flexDirection: 'column' },
  chatHeader: { padding: '15px', background: '#6a5acd', color: 'white', display: 'flex', justifyContent: 'space-between', borderRadius: '25px 25px 0 0' },
  closeBtn: { background: 'none', border: 'none', color: 'white', fontSize: '1.5rem' },
  chatContent: { flex: 1, overflowY: 'auto', padding: '15px', background: '#f8f9fa' },
  aiMsgRow: { display: 'flex', justifyContent: 'flex-start', marginBottom: '10px' },
  userMsgRow: { display: 'flex', justifyContent: 'flex-end', marginBottom: '10px' },
  msgBubble: { maxWidth: '85%', padding: '12px', borderRadius: '15px', background: 'white', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' },
  msgText: { margin: 0, fontSize: '0.9rem', lineHeight: '1.5' },
  msgFooter: { display: 'flex', justifyContent: 'space-between', marginTop: '8px', borderTop: '1px solid #eee', paddingTop: '5px' },
  delBtn: { border: 'none', background: 'none', color: '#ff4d4d', cursor: 'pointer' },
  saveBtn: { border: 'none', background: 'none', color: '#6a5acd', cursor: 'pointer' },
  chatInputArea: { padding: '15px', borderTop: '1px solid #eee' },
  mediaBar: { display: 'flex', justifyContent: 'center', gap: '30px', marginBottom: '10px' },
  mediaBtnCol: { display:'flex', flexDirection:'column', alignItems:'center', background:'none', border:'none', color:'#6a5acd', fontSize:'0.8rem', gap:'3px' },
  inputRow: { display: 'flex', gap: '10px' },
  input: { flex: 1, padding: '12px', borderRadius: '20px', border: '1px solid #ddd', outline: 'none' },
  sendBtn: { width: '50px', height: '50px', borderRadius: '50%', border: 'none', background: '#6a5acd', color: 'white' },
  loading: { textAlign: 'center', color: '#6a5acd', padding: '10px' },
  emptyMsg: { textAlign: 'center', color: '#999', marginTop: '50px' }
};

export default Motherhood;
