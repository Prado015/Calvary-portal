const mongoose = require('mongoose');

const AttendanceSessionSchema = new mongoose.Schema({
  // IDs
  usherId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Usher', required: true },
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null },
  sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null },

  // Denormalised labels (for fast reads/CSV exports without joins)
  usherName:  { type: String },
  usherCode:  { type: String },
  department: { type: String },
  service:    { type: String },
  section:    { type: String },

  // Timing
  date: { type: String, required: true },   // YYYY-MM-DD
  timeIn: {
    type: Date,
    // Absent/excused records never had an actual arrival — only checked-in/checked-out need this.
    required: function () { return this.status !== 'absent' && this.status !== 'excused'; },
    default: null
  },
  timeOut:         { type: Date,   default: null },
  durationMinutes: { type: Number, default: null },

  // Display strings (kept for backward compatibility with export code)
  timeInDisplay:  { type: String, default: null },
  timeOutDisplay: { type: String, default: null },
  timeInOriginal:  { type: Date },
  timeOutOriginal: { type: Date },
  editedBy:        { type: require('mongoose').Schema.Types.ObjectId, ref: 'User' },
  editedAt:        { type: Date },
  editReason:      { type: String, default: '' },
  isManualEntry:   { type: Boolean, default: false },

  status: {
    type: String,
    enum: ['checked-in', 'checked-out', 'absent', 'excused'],
    default: 'checked-in'
  },

  // Populated only for status: 'absent' / 'excused'
  markedBy:     { type: String, enum: ['system', 'admin'], default: undefined },
  markedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  cutoffTime:   { type: String, default: null },  // 'HH:mm' at the moment it was marked
  note:         { type: String, default: '' },
  isLate:       { type: Boolean, default: false },  // Sunday Divine Service only; unused for other services
}, { timestamps: true });

AttendanceSessionSchema.index({ date: -1 });
AttendanceSessionSchema.index({ usherId: 1, date: 1, status: 1 });

// Only one absent/excused record per usher per service per day — cron and the
// manual "Finalize" button can never double-mark the same person. Checked-in/
// checked-out rows are untouched by this (partial filter only matches absent/excused).
AttendanceSessionSchema.index(
  { usherId: 1, date: 1, service: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['absent', 'excused'] } } }
);


module.exports = mongoose.models.AttendanceSession || mongoose.model('AttendanceSession', AttendanceSessionSchema);