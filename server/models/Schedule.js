const mongoose = require('mongoose');

const slotSchema = new mongoose.Schema({
  dayOfWeek: { type: Number, min: 0, max: 6, required: true }, // 0 = Dimanche
  startTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ }, // "08:00"
  endTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
  label: { type: String, default: 'Cours', trim: true, maxlength: 80 },
  subject: { type: String, default: '', trim: true, maxlength: 80 }, // nom de la matière (pour les révisions)
});

const scheduleSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  slots: [slotSchema],
  settings: {
    sleepStart: { type: String, default: '23:00', match: /^\d{2}:\d{2}$/ },
    sleepEnd: { type: String, default: '07:00', match: /^\d{2}:\d{2}$/ },
    sessionLength: { type: Number, default: 60, min: 15, max: 240 }, // minutes
    maxSessionsPerDay: { type: Number, default: 4, min: 1, max: 10 },
    workOnWeekends: { type: Boolean, default: false },
  },
}, { timestamps: true });

module.exports = mongoose.model('Schedule', scheduleSchema);