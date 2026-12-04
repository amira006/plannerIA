const { nextFreeSlot, getSubject } = require('./aiPlannerService');

// Fournisseur IA : Groq en priorité (GROQ_API_KEY), sinon OpenAI (OPENAI_API_KEY)
const getProvider = () => {
  if (process.env.GROQ_API_KEY) {
    return {
      name: 'Groq',
      key: process.env.GROQ_API_KEY,
      url: 'https://api.groq.com/openai/v1/chat/completions',
      chatModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      visionModel: process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b',
    };
  }
  if (process.env.OPENAI_API_KEY) {
    return {
      name: 'OpenAI',
      key: process.env.OPENAI_API_KEY,
      url: 'https://api.openai.com/v1/chat/completions',
      chatModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      visionModel: process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || 'gpt-4o-mini',
    };
  }
  return null;
};

const FALLBACK_TIPS = [
  "L'idéal : des sessions courtes (45-60 min) plutôt qu'une longue session fatiguée.",
  'Planifie les tâches Critiques/High en premier, le matin si possible.',
  'Espace les révisions : 30 min par jour valent mieux que 4h la veille.',
];

const buildContext = async (schedule) => {
  const next = nextFreeSlot(schedule);
  return {
    nextFree: next,
    sessionLength: schedule.settings.sessionLength,
    busyCount: schedule.slots.length,
  };
};

const offlineReply = (message, ctx) => {
  const m = message.toLowerCase();
  if (/wa9t|free|libre|créneau|creneau|prochain|next/.test(m) && ctx.nextFree) {
    return `Prochain créneau libre : ${ctx.nextFree.day} de ${ctx.nextFree.startTime} à ${ctx.nextFree.endTime} (${ctx.sessionLength} min).`;
  }
  if (/fatigué|tired|repos|rest/.test(m)) {
    return 'Réduis la session à 25 min (Pomodoro) et prends 5 min de pause entre chaque bloc.';
  }
  return `Tu as ${ctx.busyCount} cours planifiés, sessions de ${ctx.sessionLength} min. ${ctx.nextFree ? `Prochain créneau : ${ctx.nextFree.day} ${ctx.nextFree.startTime}.` : ''} ${FALLBACK_TIPS[Math.floor(Math.random() * FALLBACK_TIPS.length)]}`;
};

const aiChat = async (message, schedule, history = []) => {
  const ctx = await buildContext(schedule);
  const provider = getProvider();

  if (!provider) {
    return { reply: offlineReply(message, ctx), ai: false };
  }
  try {
    const DAY_NAMES = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const agenda = [1, 2, 3, 4, 5, 6, 0]
      .map((d) => {
        const list = schedule.slots.filter((sl) => sl.dayOfWeek === d).sort((x, y) => x.startTime.localeCompare(y.startTime));
        return list.length ? `${DAY_NAMES[d]} : ${list.map((sl) => `${sl.startTime}-${sl.endTime} ${getSubject(sl) || sl.label}`).join(' ; ')}` : null;
      })
      .filter(Boolean)
      .join('\n');
    const system = [
      "You are the study coach inside the Project Planner app. You help students succeed in their studies. Be warm, practical and concrete.",
      "",
      "SCOPE - answer ALL of these, without hesitation:",
      "- Course help: explain concepts (computer science, math, languages, etc.), examples, exercises, quizzes, summaries, flashcards, exam preparation.",
      "- Study methods: revision techniques, memorization, note-taking, Pomodoro, spaced repetition, active recall, fighting procrastination.",
      "- Everything that helps a student perform: FOOD and drinks (brain foods, meals, snacks, hydration, caffeine, what to eat before an exam), sleep, sport and breaks, stress and anxiety, motivation, focus, music, study environment, phone/social-media distraction, apps and tools, healthy daily routine.",
      "- Time management and planning of the student's schedule.",
      "If a message is short or vague (for example \"food\", \"sleep\", \"music\", \"tips\"), ALWAYS interpret it in a study context and answer with study-related advice (for example \"food\" = best foods to focus and study). Never refuse these.",
      "Only decline when the message is clearly unrelated to studying and student life (for example politics, celebrity gossip, or harmful content). In that case, say so kindly in one sentence and offer study help.",
      "",
      "LANGUAGE (mandatory): reply in the same language AND style as the user's last message. English -> English. French -> French. Arabic -> Arabic. Tunisian dialect (Latin letters like 'nheb', '3andi', or Arabic script) -> simple natural Tunisian dialect, keeping technical terms in French or English. Never switch language unless the user asks. Do not default to French.",
      "",
      "FORMAT: clean Markdown. Start with the direct answer, then short bullet points or numbered steps, with **bold** keywords. No long paragraphs. Keep it under about 12 lines unless the user asks for a detailed explanation. Use a table only to compare things. Use a code block for code. When useful, end with a short follow-up question or one practical tip.",
      "",
      "CONTEXT (use only when relevant) - the student's fixed classes:",
      agenda || '(no classes saved)',
      `Study sessions are ${schedule.settings.sessionLength} minutes; sleep ${schedule.settings.sleepStart}-${schedule.settings.sleepEnd}.`,
      "When proposing a schedule, only use time outside these classes, do not invent classes, and use subject names only (no teachers, no rooms).",
    ].join('\n');
    const past = (Array.isArray(history) ? history : [])
      .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string' && h.content.trim())
      .slice(-8)
      .map((h) => ({ role: h.role, content: h.content.slice(0, 1500) }));
    const res = await fetch(provider.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${provider.key}` },
      body: JSON.stringify({
        model: provider.chatModel,
        messages: [
          { role: 'system', content: system },
          ...past,
          { role: 'user', content: `${message}\n\n(Reply in the same language and style as the message above.)` },
        ],
        max_tokens: 3000,
        ...(provider.name === 'Groq' && /gpt-oss/.test(provider.chatModel) ? { reasoning_effort: 'low' } : {}),
      }),
    });
    if (!res.ok) throw new Error(`${provider.name} ${res.status}`);
    const data = await res.json();
    const reply = (data.choices[0].message.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    if (!reply) throw new Error('Réponse vide');
    return { reply, ai: true };
  } catch (e) {
    return { reply: offlineReply(message, ctx), ai: false, warning: e.message };
  }
};

// ---- Lecture d'un emploi du temps depuis une photo (vision Groq / OpenAI) ----
const extractJson = (text) => {
  const clean = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const m = clean.match(/\{[\s\S]*\}/);
  if (!m) return { slots: [] };
  try { return JSON.parse(m[0]); } catch { return { slots: [] }; }
};

const parseScheduleImage = async (imageDataUrl) => {
  const provider = getProvider();
  if (!provider) {
    const err = new Error('Clé GROQ_API_KEY manquante dans server/.env — nécessaire pour lire une photo.');
    err.status = 503;
    throw err;
  }
  const prompt =
    "Cette image est un emploi du temps (planning de cours hebdomadaire). " +
    "Extrais TOUS les cours. Réponds UNIQUEMENT avec du JSON de la forme " +
    '{"slots":[{"dayOfWeek":1,"startTime":"08:30","endTime":"10:00","subject":"Sécurité informatique","type":"CR","teacher":"Wafa BERRAYANA","room":"A-17"}]}. ' +
    "dayOfWeek : 0=Dimanche, 1=Lundi, 2=Mardi, 3=Mercredi, 4=Jeudi, 5=Vendredi, 6=Samedi. " +
    "Heures au format HH:MM sur 24h. " +
    "subject = UNIQUEMENT le nom de la matière (sans code de groupe comme L3_INFO_TD1, sans nom de prof, sans salle). " +
    "type = CR, TP ou TD si visible, sinon vide. teacher et room vides si absents. " +
    "Si l'image n'est pas un emploi du temps, renvoie {\"slots\":[]}. Aucun texte en dehors du JSON.";
  const res = await fetch(provider.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${provider.key}` },
    body: JSON.stringify({
      model: provider.visionModel,
      max_tokens: 6000,
      temperature: 0.1,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      }],
    }),
  });
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json()).error?.message || ''; } catch { /* ignore */ }
    const err = new Error(`Erreur ${provider.name} (${res.status}) : ${detail || "lecture de l'image impossible"}`);
    err.status = 502;
    throw err;
  }
  const data = await res.json();
  const parsed = extractJson(data.choices[0].message.content);
  const time = /^\d{1,2}:\d{2}$/;
  const pad = (t) => t.padStart(5, '0');
  return (parsed.slots || [])
    .filter((x) => Number.isInteger(x.dayOfWeek) && x.dayOfWeek >= 0 && x.dayOfWeek <= 6 && time.test(x.startTime || '') && time.test(x.endTime || ''))
    .map((x) => {
      const subject = String(x.subject || '').trim().slice(0, 80);
      const type = String(x.type || '').trim().toUpperCase().slice(0, 3);
      const teacher = String(x.teacher || '').trim();
      const room = String(x.room || '').trim();
      const label = (String(x.label || '').trim() ||
        `${type ? `${type}-` : ''}${subject}${teacher ? `, ${teacher}` : ''}${room ? `, ${room}` : ''}`).slice(0, 80) || 'Cours';
      return { dayOfWeek: x.dayOfWeek, startTime: pad(x.startTime), endTime: pad(x.endTime), label, subject };
    });
};

module.exports = { aiChat, parseScheduleImage };