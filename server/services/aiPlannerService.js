const Task = require('../models/Task');
const Project = require('../models/Project');

const PRIORITY_WEIGHT = { Critical: 4, High: 3, Medium: 2, Low: 1 };
const REVISION_RE = /révision|revision|rev\b|réviser|revise|study|étude|course|lesson|cours/i;

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toHM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// Merge overlapping busy intervals
const merge = (intervals) => {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const iv of sorted) {
    if (out.length && iv[0] <= out[out.length - 1][1]) {
      out[out.length - 1][1] = Math.max(out[out.length - 1][1], iv[1]);
    } else out.push([iv[0], iv[1]]);
  }
  return out;
};

// Free work minutes for a given date, respecting sleep hours and classes
const freeMinutesForDay = (schedule, date) => {
  const dow = date.getDay();
  const s = schedule.settings;
  const dayStart = toMin(s.sleepEnd);   // wake-up time
  const dayEnd = toMin(s.sleepStart);   // bed time
  const busy = merge(
    schedule.slots
      .filter((sl) => sl.dayOfWeek === dow)
      .map((sl) => [toMin(sl.startTime), toMin(sl.endTime)])
  );
  const free = [];
  let cursor = dayStart;
  for (const [bs, be] of busy) {
    if (bs > cursor) free.push([cursor, Math.min(bs, dayEnd)]);
    cursor = Math.max(cursor, be);
  }
  if (cursor < dayEnd) free.push([cursor, dayEnd]);
  return free.filter(([a, b]) => b - a >= 30);
};

// Split free time into work sessions of sessionLength minutes
const sessionsForDay = (schedule, date) => {
  const len = schedule.settings.sessionLength;
  const out = [];
  for (const [a, b] of freeMinutesForDay(schedule, date)) {
    for (let start = a; start + Math.min(len, 30) <= b; start += len) {
      out.push({ start, end: Math.min(start + len, b) });
    }
  }
  return out.slice(0, schedule.settings.maxSessionsPerDay);
};

const scoreTask = (task, date, now) => {
  const w = PRIORITY_WEIGHT[task.priority] || 2;
  const due = task.dueDate ? new Date(task.dueDate) : null;
  let urgency = 1;
  if (due) {
    const daysLeft = Math.max(0, Math.ceil((due - date) / 86400000));
    urgency = Math.min(3, 1 + Math.max(0, 7 - Math.min(daysLeft, 7)) * 0.3);
    if (daysLeft === 0) urgency = 3.5; // due today
  }
  const isRevision = REVISION_RE.test(`${task.title} ${task.description || ''}`);
  // Révision tasks get a small boost + we spread them over days (see below)
  return { score: w * urgency * (isRevision ? 1.2 : 1), isRevision, due };
};

// ---- Révision par matière : trouve les meilleurs moments pour réviser chaque matière ----
// Nom de la matière d'un cours. Utilise slot.subject si présent, sinon devine depuis le label :
//  "TD-1/1S-Préparation à l'environnement professionnel, Taoufik BRA..., A-07" -> "Préparation à l'environnement professionnel"
//  "L3_INFO_TD2 Ahlem EL AISSI TD-Anglais 5 A-17" -> "Anglais 5"
//  "L3_INFO_TD1" (aucune matière lisible) -> null
const getSubject = (slot) => {
  if (slot.subject && slot.subject.trim()) return slot.subject.trim();
  const label = String(slot.label || '').trim();
  let t = null;
  const m = label.match(/\b(?:CR|TP|TD|CM|COURS)-(?:\d+\/\d+S-)?(.+)$/i);
  if (m) t = m[1];
  else if (label.includes(',')) t = label.split(',')[0];
  else t = label.replace(/^[A-Z]\d?_[A-Z]+_\w+\s*/i, '');
  if (!t) return null;
  t = t.split(',')[0]                       // coupe au nom du prof / salle
    .replace(/\s+[A-Z]{1,2}-\S+\s*$/i, '')  // salle en fin : A-17, A-KANoun
    .replace(/\s+(?:salle|classe)\s+\S+\s*$/i, '') // "salle B12"
    .replace(/\s+EI\d+\s*$/i, '')           // groupe : EI01
    .replace(/\s+[A-ZÀ-Ý][a-zà-ÿ'-]+\s+(?:[A-ZÀ-Ý'-]{2,}\s+)*[A-ZÀ-Ý'-]{3,}\s*$/, '') // prof en fin : "Wafa BERRAYANA", "Ahlem EL AISSI"
    .replace(/\s+(?:[A-ZÀ-Ý]{2,}\s+){1,2}[A-ZÀ-Ý]{3,}\s*$/, '')          // prof en fin : "EL AISSI"
    .trim();
  if (t.length < 3 || /^[A-Z]\d?_[A-Z]+_\w+$/i.test(t) || /^(cours|cr|tp|td)$/i.test(t)) return null;
  return t;
};

// Toutes les sessions libres d'un jour (sans limite), pour choisir les meilleures
const allSessionsForDay = (schedule, date) => {
  const len = schedule.settings.sessionLength;
  const out = [];
  for (const [a, b] of freeMinutesForDay(schedule, date)) {
    for (let start = a; start + Math.min(len, 30) <= b; start += len) {
      out.push({ start, end: Math.min(start + len, b) });
    }
  }
  return out;
};

// Qualité d'une heure pour réviser (concentration)
const hourScore = (min) => {
  const h = min / 60;
  if (h >= 9 && h < 12) return 3;      // matin : meilleure concentration
  if (h >= 15 && h < 19) return 2.8;   // fin d'après-midi
  if (h >= 8 && h < 9) return 2;
  if (h >= 19 && h < 21) return 1.8;   // soirée : relecture
  if (h >= 12 && h < 15) return 1.4;   // après le repas
  return 0.5;                           // très tôt / très tard
};

const revisionPlan = (schedule, { days = 7, taken = [], taskTitles = [] } = {}) => {
  // matières distinctes + jours de cours
  const subjects = new Map();
  for (const sl of schedule.slots) {
    const name = getSubject(sl);
    if (!name) continue;
    const key = name.toLowerCase();
    // matière déjà couverte par une tâche « Réviser : … » → on ne la répète pas
    if (taskTitles.some((t) => t.includes(key))) continue;
    if (!subjects.has(key)) subjects.set(key, { name, classes: [], count: 0 });
    subjects.get(key).classes.push({ dow: sl.dayOfWeek, start: toMin(sl.startTime), end: toMin(sl.endTime) });
  }
  if (subjects.size === 0) return [];
  const list = [...subjects.values()];

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const plan = [];

  for (let d = 0; d < days; d++) {
    const date = new Date(today.getTime() + d * 86400000);
    const dow = date.getDay();
    if (!schedule.settings.workOnWeekends && (dow === 0 || dow === 6)) continue;

    // meilleurs créneaux de la journée (heures de concentration), pas les premiers
    const dayKey = date.toDateString();
    const takenToday = taken.filter((p) => new Date(p.date).toDateString() === dayKey);
    const capacity = schedule.settings.maxSessionsPerDay - takenToday.length;
    if (capacity <= 0) continue;
    const takenIv = takenToday.map((p) => [toMin(p.startTime), toMin(p.endTime)]);
    let sessions = allSessionsForDay(schedule, date)
      .filter((x) => !takenIv.some(([a, b]) => x.start < b && x.end > a));
    if (d === 0) sessions = sessions.filter((x) => x.start > nowMin + 10);
    sessions = sessions
      .filter((x) => hourScore(x.start) > 1) // pas de révision trop tôt / trop tard
      .sort((a, b) => hourScore(b.start) - hourScore(a.start) || a.start - b.start)
      .slice(0, capacity)
      .sort((a, b) => a.start - b.start);

    const usedToday = new Set();
    for (const slot of sessions) {
      let best = null;
      for (const sub of list) {
        if (usedToday.has(sub.name)) continue;
        const classToday = sub.classes.some((c) => c.dow === dow && c.end <= slot.start);
        const classYesterday = sub.classes.some((c) => c.dow === (dow + 6) % 7);
        const classTomorrow = sub.classes.some((c) => c.dow === (dow + 1) % 7);
        let score = 1 - sub.count * 0.8; // répartit les révisions entre toutes les matières
        let reason = 'Révision espacée pour mieux retenir';
        if (classToday) { score += 3; reason = 'Cours aujourd\'hui — révise tant que c\'est frais'; }
        else if (classYesterday) { score += 2.5; reason = 'Cours hier — bon moment pour consolider'; }
        else if (classTomorrow) { score += 1.5; reason = 'Cours demain — prépare-le à l\'avance'; }
        if (!best || score > best.score) best = { sub, score, reason };
      }
      if (!best) break;
      best.sub.count += 1;
      usedToday.add(best.sub.name);
      plan.push({
        date: date.toISOString(),
        day: date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
        startTime: toHM(slot.start),
        endTime: toHM(slot.end),
        task: null,
        revision: { subject: best.sub.name },
        reason: best.reason,
      });
    }
  }
  return plan;
};

// Main AI engine: assigns the user's open tasks to their free time slots
const generatePlan = async (userId, schedule, { days = 7 } = {}) => {
  const myProjects = await Project.find({
    $or: [{ owner: userId }, { 'members.user': userId }],
  }).select('_id title color deadline');
  const projMap = Object.fromEntries(myProjects.map((p) => [p._id.toString(), p]));
  const projIds = myProjects.map((p) => p._id);

  const tasks = await Task.find({
    projectId: { $in: projIds },
    status: { $ne: 'Completed' },
  }).populate('projectId', 'title color deadline');

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Prepare task workload: each task needs N sessions, spread 1 per day max
  const work = tasks.map((t) => {
    const hours = t.estimatedHours || 1.5;
    const sessionsNeeded = Math.max(1, Math.round((hours * 60) / schedule.settings.sessionLength));
    return { task: t, remaining: sessionsNeeded, scheduledOn: new Set() };
  });

  const plan = [];
  for (let d = 0; d < days; d++) {
    const date = new Date(today.getTime() + d * 86400000);
    if (!schedule.settings.workOnWeekends && (date.getDay() === 0 || date.getDay() === 6)) continue;

    const slots = sessionsForDay(schedule, date);
    for (const slot of slots) {
      // Candidates: not yet done, not already scheduled today, deadline not passed
      const candidates = work
        .filter((w) => w.remaining > 0 && !w.scheduledOn.has(d))
        .map((w) => ({ w, ...scoreTask(w.task, date, now) }))
        .filter(({ due }) => !due || due >= date || d === 0)
        .sort((a, b) => b.score - a.score);

      if (candidates.length === 0) break;
      const best = candidates[0];
      best.w.remaining -= 1;
      best.w.scheduledOn.add(d);

      const proj = projMap[best.w.task.projectId?._id?.toString()];
      const dueStr = best.due
        ? best.due.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
        : 'sans échéance';
      plan.push({
        date: date.toISOString(),
        day: date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
        startTime: toHM(slot.start),
        endTime: toHM(slot.end),
        task: {
          id: best.w.task._id,
          title: best.w.task.title,
          priority: best.w.task.priority,
          projectId: best.w.task.projectId?._id,
          projectTitle: proj?.title || '',
          projectColor: proj?.color || '#6366f1',
        },
        reason: best.isRevision
          ? `Révision espacée — échéance ${dueStr} · priorité ${best.w.task.priority}`
          : `Focus prioritaire — échéance ${dueStr} · priorité ${best.w.task.priority}`,
      });
    }
  }
  // Les créneaux restants servent aux révisions par matière
  const taskTitles = tasks.map((t) => t.title.toLowerCase());
  const revisions = revisionPlan(schedule, { days, taken: plan, taskTitles });
  return [...plan, ...revisions].sort((a, b) => new Date(a.date) - new Date(b.date) || a.startTime.localeCompare(b.startTime));
};

// ---- Text parser: reads a pasted emploi du temps ----
const DAY_MAP = {
  dimanche: 0, sunday: 0, 'el 7ad': 0, el7ad: 0, ahad: 0,
  lundi: 1, monday: 1, ethnin: 1, ithnin: 1,
  mardi: 2, tuesday: 2, thalatha: 2, thletha: 2,
  mercredi: 3, wednesday: 3, arba3a: 3, arb3a: 3,
  jeudi: 4, thursday: 4, khamis: 4, khmiss: 4,
  vendredi: 5, friday: 5, jom3a: 5, joum3a: 5,
  samedi: 6, saturday: 6, sebt: 6,
};

const parseScheduleText = (text) => {
  const slots = [];
  const dayNames = Object.keys(DAY_MAP).join('|');
  const re = new RegExp(
    `\\b(${dayNames})\\b\\s+(\\d{1,2})[:hH.](\\d{2})?\\s*(?:-|–|—|>|à|to|until|ila)\\s*(\\d{1,2})[:hH.](\\d{2})?\\s*(.*)`,
    'i'
  );
  for (const line of text.split(/\n+/)) {
    const m = line.trim().match(re);
    if (!m) continue;
    const [, day, h1, m1, h2, m2, label] = m;
    const hm = (h, mm) => `${String(+h).padStart(2, '0')}:${String(+(mm || 0)).padStart(2, '0')}`;
    slots.push({
      dayOfWeek: DAY_MAP[day.toLowerCase()],
      startTime: hm(h1, m1),
      endTime: hm(h2, m2),
      label: (label || 'Cours').trim().slice(0, 80) || 'Cours',
    });
  }
  return slots;
};

// ---- Next free slot helper (used by the chatbot fallback) ----
const nextFreeSlot = (schedule) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let d = 0; d < 7; d++) {
    const date = new Date(today.getTime() + d * 86400000);
    if (!schedule.settings.workOnWeekends && (date.getDay() === 0 || date.getDay() === 6)) continue;
    const nowMin = d === 0 ? now.getHours() * 60 + now.getMinutes() : -1;
    for (const s of sessionsForDay(schedule, date)) {
      if (s.start > nowMin + 15) {
        return {
          day: date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
          startTime: toHM(s.start),
          endTime: toHM(s.end),
        };
      }
    }
  }
  return null;
};

module.exports = { revisionPlan, getSubject, generatePlan, parseScheduleText, nextFreeSlot, sessionsForDay, toMin, toHM };