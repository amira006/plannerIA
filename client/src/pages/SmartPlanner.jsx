import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Trash2, Send, Wand2, Loader2, ImagePlus, ListPlus, Check } from 'lucide-react';
import api from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { PRIORITY_COLORS } from '../utils/constants.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ChatMessage from '../components/ChatMessage.jsx';

const TYPE_BADGE = { ai: 'IA', fallback: 'Règles' };

// Le plan est gardé en mémoire (localStorage) pour ne pas disparaître quand on change de page
const planKey = () => `pp_smart_plan_${(localStorage.getItem('pp_token') || '').slice(-12)}`;
const loadSavedPlan = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(planKey()));
    if (!saved || !Array.isArray(saved.plan)) return { plan: null, added: {} };
    const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
    const plan = saved.plan.filter((p) => new Date(p.date) >= startOfToday); // on enlève les jours passés
    return { plan: plan.length ? plan : null, added: saved.added || {} };
  } catch { return { plan: null, added: {} }; }
};

// Redimensionne la photo (max 1600px) et la convertit en JPEG base64 pour l'envoi
const fileToDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('Lecture du fichier impossible'));
  reader.onload = () => {
    const img = new Image();
    img.onerror = () => reject(new Error('Image invalide'));
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

export default function SmartPlanner() {
  const toast = useToast();
  const [schedule, setSchedule] = useState({ slots: [], settings: {} });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('plan');
  // plan
  const [saved] = useState(loadSavedPlan);
  const [plan, setPlan] = useState(saved.plan);
  const [generating, setGenerating] = useState(false);
  // chat
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  // ajout d'une session de révision aux tâches
  const [projects, setProjects] = useState(null);
  const [addingKey, setAddingKey] = useState(null);
  const [projectId, setProjectId] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [addedKeys, setAddedKeys] = useState(saved.added);

  useEffect(() => {
    try { localStorage.setItem(planKey(), JSON.stringify({ plan, added: addedKeys })); } catch { /* ignore */ }
  }, [plan, addedKeys]);

  useEffect(() => {
    api.get('/schedule').then((r) => setSchedule(r.data.data)).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  }, []);

  const saveSlots = async (slots) => {
    try {
      const r = await api.put('/schedule/slots', { slots });
      setSchedule(r.data.data);
    } catch (e) { toast(e.message, 'error'); }
  };

  const sessionKey = (p) => `${p.date}-${p.startTime}`;

  const openAdd = async (p) => {
    setAddingKey(sessionKey(p));
    if (projects) { if (!projectId && projects.length) setProjectId(projects[0]._id); return; }
    try {
      const r = await api.get('/projects');
      setProjects(r.data.data);
      if (r.data.data.length) setProjectId(r.data.data[0]._id);
    } catch (e) { toast(e.message, 'error'); setAddingKey(null); }
  };

  const addAsTask = async (p) => {
    if (!projectId) return;
    const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const hours = Math.max(0.25, (mins(p.endTime) - mins(p.startTime)) / 60);
    setSavingTask(true);
    try {
      await api.post('/tasks', {
        title: `Réviser : ${p.revision.subject}`,
        description: `Session de révision prévue ${p.day} de ${p.startTime} à ${p.endTime}. ${p.reason}`,
        priority: 'Medium',
        dueDate: p.date,
        estimatedHours: hours,
        projectId,
      });
      setAddedKeys((k) => ({ ...k, [sessionKey(p)]: true }));
      setAddingKey(null);
      toast('Ajoutée aux tâches');
    } catch (e) { toast(e.message, 'error'); }
    finally { setSavingTask(false); }
  };

  const clearAll = async () => {
    try {
      const r = await api.delete('/schedule/slots');
      setSchedule(r.data.data);
      toast('Emploi du temps supprimé');
    } catch (e) { toast(e.message, 'error'); }
    finally { setConfirmClear(false); }
  };

  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('Choisis une image (PNG, JPG…)', 'error'); return; }
    setUploading(true);
    setMessages((m) => [...m, { from: 'me', text: `📷 ${file.name}` }]);
    try {
      const image = await fileToDataUrl(file);
      const r = await api.post('/schedule/parse-image', { image });
      // La photo remplace l'ancien emploi du temps (évite les doublons)
      await saveSlots(r.data.data);
      setMessages((m) => [...m, { from: 'bot', text: `J'ai lu ton emploi du temps : ${r.data.count} cours enregistrés (l'ancien emploi du temps a été remplacé).`, ai: true }]);
      toast(`${r.data.count} cours enregistrés depuis la photo`);
      // Génération automatique du plan juste après la lecture de l'emploi du temps
      setTab('plan');
      await generate();
    } catch (err) {
      setMessages((m) => [...m, { from: 'bot', text: err.message }]);
      toast(err.message, 'error');
    } finally { setUploading(false); }
  };

  const generate = async () => {
    setGenerating(true);
    try {
      const r = await api.post('/schedule/generate', { days: 7 });
      setPlan(r.data.data);
      if (r.data.count === 0) toast('Aucune session générée — vérifie ton emploi du temps (Assistant IA) et tes heures de coucher/réveil', 'info');
      else toast(`Plan généré : ${r.data.count} sessions`);
    } catch (e) { toast(e.message, 'error'); }
    finally { setGenerating(false); }
  };

  const sendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput;
    setChatInput('');
    const history = messages
      .filter((m) => m.text && !m.text.startsWith('📷'))
      .slice(-8)
      .map((m) => ({ role: m.from === 'me' ? 'user' : 'assistant', content: m.text }));
    setMessages((m) => [...m, { from: 'me', text: msg }]);
    setChatLoading(true);
    try {
      const r = await api.post('/schedule/chat', { message: msg, history });
      setMessages((m) => [...m, { from: 'bot', text: r.data.reply, ai: r.data.ai }]);
    } catch (e2) {
      setMessages((m) => [...m, { from: 'bot', text: e2.message }]);
    } finally { setChatLoading(false); }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-500 border-t-transparent" /></div>;

  const planByDay = plan ? plan.reduce((acc, p) => { (acc[p.date] = acc[p.date] || []).push(p); return acc; }, {}) : {};

  const inp = 'px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold flex items-center gap-2"><Sparkles className="text-brand-500" /> Smart Planner IA</h1>
        <button onClick={generate} disabled={generating}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
          {generating ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />} Générer mon plan
        </button>
      </div>

      <div className="flex gap-2">
        {[['plan', 'Plan intelligent'], ['chat', 'Assistant IA']].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === k ? 'bg-brand-600 text-white' : 'border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800'}`}>
            {label}
          </button>
        ))}
      </div>

      {/* ---------- PLAN ---------- */}
      {tab === 'plan' && (
        <div className="space-y-4">
          {!plan ? (
            <div className="text-center py-16 text-gray-400 bg-white dark:bg-gray-900 rounded-xl border border-dashed border-gray-300 dark:border-gray-700">
              <Wand2 size={32} className="mx-auto mb-3" />
              <p className="font-medium">Clique « Générer mon plan »</p>
              <p className="text-sm mt-1">L'IA analyse ton emploi du temps + tes tâches ouvertes et propose les meilleurs créneaux.</p>
            </div>
          ) : Object.keys(planByDay).length === 0 ? (
            <p className="text-center py-16 text-gray-400">Aucun créneau libre trouvé — envoie une photo de ton emploi du temps dans l'onglet « Assistant IA », ou vérifie les heures de coucher/réveil.</p>
          ) : (
            Object.entries(planByDay).map(([date, sessions]) => (
              <div key={date} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
                <h3 className="font-semibold capitalize mb-3">{sessions[0].day}</h3>
                <div className="space-y-2">
                  {sessions.map((p, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/60">
                      <span className="text-sm font-mono font-semibold text-brand-600 dark:text-brand-400 w-28 shrink-0">
                        {p.startTime}–{p.endTime}
                      </span>
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.task?.projectColor || '#6366f1' }} />
                      <div className="min-w-0 flex-1">
                        {p.task ? (
                          <>
                            <Link to={`/projects/${p.task.projectId}`} className="font-medium text-sm hover:text-brand-600 dark:hover:text-brand-400">{p.task.title}</Link>
                            <p className="text-xs text-gray-500">{p.task.projectTitle} · {p.reason}</p>
                          </>
                        ) : (
                          <>
                            <span className="font-medium text-sm">{p.revision ? `Réviser : ${p.revision.subject}` : 'Créneau libre'}</span>
                            <p className="text-xs text-gray-500">{p.reason}</p>
                          </>
                        )}
                      </div>
                      {p.task && <span className={`text-xs px-2 py-1 rounded-full font-medium ${PRIORITY_COLORS[p.task.priority]}`}>{p.task.priority}</span>}
                      {p.revision && (addedKeys[sessionKey(p)] ? (
                        <span className="flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium bg-emerald-600/20 text-emerald-400"><Check size={12} /> Dans tes tâches</span>
                      ) : (
                        <button onClick={() => openAdd(p)}
                          className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg font-medium border border-brand-500/50 text-brand-400 hover:bg-brand-600/20">
                          <ListPlus size={13} /> Ajouter aux tâches
                        </button>
                      ))}
                      {p.revision && addingKey === sessionKey(p) && (
                        <div className="w-full flex flex-wrap items-center gap-2 pt-2">
                          {projects && projects.length === 0 ? (
                            <p className="text-xs text-gray-500">Crée d'abord un projet (page Projects) pour y ajouter cette tâche.</p>
                          ) : (
                            <>
                              <span className="text-xs text-gray-500">Projet :</span>
                              <select className={`${inp} py-1.5`} value={projectId} onChange={(e) => setProjectId(e.target.value)} disabled={!projects}>
                                {(projects || []).map((pr) => <option key={pr._id} value={pr._id}>{pr.title}</option>)}
                              </select>
                              <button onClick={() => addAsTask(p)} disabled={savingTask || !projectId}
                                className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700 disabled:opacity-50">
                                {savingTask ? '…' : 'Ajouter'}
                              </button>
                            </>
                          )}
                          <button onClick={() => setAddingKey(null)} className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 text-xs">Annuler</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ---------- CHAT ---------- */}
      {tab === 'chat' && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 flex flex-col" style={{ height: '480px' }}>
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-gray-800 text-sm">
            <span className="text-gray-500">Emploi du temps : <b className="text-gray-900 dark:text-gray-100">{schedule.slots.length}</b> cours</span>
            {schedule.slots.length > 0 && (
              <button onClick={() => setConfirmClear(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-600 border border-red-300 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40">
                <Trash2 size={13} /> Tout supprimer
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {messages.length === 0 && (
              <p className="text-sm text-gray-400 text-center pt-10">
                Pose n'importe quelle question sur tes études : explication d'un cours, méthode de révision, quiz, planning…<br />
                ou clique sur l'icône 📷 pour envoyer une photo de ton emploi du temps.
              </p>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.from === 'me' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm ${
                  m.from === 'me'
                    ? 'bg-brand-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-800'
                }`}>
                  {m.ai !== undefined && (
                    <span className={`block text-[10px] font-bold mb-1 ${m.ai ? 'text-brand-400' : 'text-gray-400'}`}>
                      {m.ai ? TYPE_BADGE.ai : TYPE_BADGE.fallback}
                    </span>
                  )}
                  {m.from === 'bot' ? <ChatMessage text={m.text} /> : m.text}
                </div>
              </div>
            ))}
            {chatLoading && <p className="text-xs text-gray-400">L'assistant réfléchit…</p>}
            {uploading && <p className="text-xs text-gray-400">Lecture de la photo par l'IA…</p>}
          </div>
          <form onSubmit={sendChat} className="p-3 border-t border-gray-200 dark:border-gray-800 flex gap-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={uploadPhoto} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
              title="Envoyer une photo de mon emploi du temps"
              className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50">
              {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
            </button>
            <input className={`flex-1 ${inp}`} value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Écris ton message…" />
            <button className="px-4 py-2 rounded-lg bg-brand-600 text-white hover:bg-brand-700"><Send size={16} /></button>
          </form>
        </div>
      )}
      <ConfirmDialog open={confirmClear} onClose={() => setConfirmClear(false)} onConfirm={clearAll}
        title="Supprimer l'emploi du temps ?" message={`Les ${schedule.slots.length} cours seront supprimés définitivement.`} />
    </div>
  );
}