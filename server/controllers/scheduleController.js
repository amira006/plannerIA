const Schedule = require('../models/Schedule');
const asyncHandler = require('../middleware/asyncHandler');
const { generatePlan, parseScheduleText } = require('../services/aiPlannerService');
const { aiChat, parseScheduleImage } = require('../services/openaiService');

const getOrCreate = async (userId) => {
  let schedule = await Schedule.findOne({ user: userId });
  if (!schedule) schedule = await Schedule.create({ user: userId, slots: [] });
  return schedule;
};

// @route GET /api/schedule
exports.getSchedule = asyncHandler(async (req, res) => {
  const schedule = await getOrCreate(req.user._id);
  res.json({ success: true, data: schedule });
});

// @route PUT /api/schedule/slots  { slots: [...] }
exports.saveSlots = asyncHandler(async (req, res) => {
  const schedule = await getOrCreate(req.user._id);
  if (!Array.isArray(req.body.slots)) {
    return res.status(400).json({ success: false, message: 'slots must be an array' });
  }
  schedule.slots = req.body.slots;
  await schedule.save();
  res.json({ success: true, data: schedule });
});

// @route POST /api/schedule/parse  { text } — IA lit l'emploi du temps collé
exports.parseText = asyncHandler(async (req, res) => {
  const slots = parseScheduleText(req.body.text || '');
  if (slots.length === 0) {
    return res.status(422).json({
      success: false,
      message: 'Aucun cours reconnu. Format attendu par ligne : "Lundi 08:00-10:00 Math" (jours FR/EN/arabe tunisien acceptés).',
    });
  }
  res.json({ success: true, count: slots.length, data: slots });
});

// @route PUT /api/schedule/settings
exports.updateSettings = asyncHandler(async (req, res) => {
  const schedule = await getOrCreate(req.user._id);
  const allowed = ['sleepStart', 'sleepEnd', 'sessionLength', 'maxSessionsPerDay', 'workOnWeekends'];
  allowed.forEach((f) => { if (req.body[f] !== undefined) schedule.settings[f] = req.body[f]; });
  await schedule.save();
  res.json({ success: true, data: schedule });
});

// @route POST /api/schedule/generate — génère le plan intelligent
exports.generate = asyncHandler(async (req, res) => {
  const schedule = await getOrCreate(req.user._id);
  const plan = await generatePlan(req.user._id, schedule, { days: req.body.days || 7 });
  res.json({ success: true, count: plan.length, data: plan });
});

// @route POST /api/schedule/chat — assistant IA
exports.chat = asyncHandler(async (req, res) => {
  const schedule = await getOrCreate(req.user._id);
  const result = await aiChat(req.body.message || '', schedule, req.body.history);
  res.json({ success: true, ...result });
});

// @route DELETE /api/schedule/slots — supprime tout l'emploi du temps
exports.clearSlots = asyncHandler(async (req, res) => {
  const schedule = await getOrCreate(req.user._id);
  schedule.slots = [];
  await schedule.save();
  res.json({ success: true, data: schedule });
});

// @route POST /api/schedule/parse-image  { image: "data:image/jpeg;base64,..." }
exports.parseImage = asyncHandler(async (req, res) => {
  const { image } = req.body;
  if (typeof image !== 'string' || !/^data:image\/(png|jpe?g|webp);base64,/.test(image)) {
    return res.status(400).json({ success: false, message: 'Image invalide (PNG, JPG ou WEBP attendu).' });
  }
  try {
    const slots = await parseScheduleImage(image);
    if (slots.length === 0) {
      return res.status(422).json({ success: false, message: "Aucun cours reconnu sur l'image. Essaie une photo plus nette." });
    }
    res.json({ success: true, count: slots.length, data: slots });
  } catch (e) {
    res.status(e.status || 500).json({ success: false, message: e.message });
  }
});