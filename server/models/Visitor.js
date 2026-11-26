const mongoose = require('mongoose');

const VisitorSchema = new mongoose.Schema({
  name:          { type: String, required: true, trim: true },
  contact:       { type: String, trim: true, default: '' },
  email:         { type: String, trim: true, lowercase: true, default: '' },
  address:       { type: String, trim: true, default: '' },
  date:          { type: String, required: true }, // YYYY-MM-DD
  firstTime:     { type: String, enum: ['yes', 'no'], default: 'yes' },
  prayerRequest: { type: String, default: '' },
  invitedBy:     { type: String, trim: true, default: '' },
  serviceName:   { type: String, trim: true, default: '' }, // which service they came to
  notes:         { type: String, default: '' },
  // Details the ushers record at the door
  gender:        { type: String, enum: ['Male', 'Female', ''], default: '' },
  age:           { type: Number, min: 0, max: 120, default: null },
  civilStatus:   { type: String, trim: true, default: '' },
  visitorType:   { type: String, enum: ['First Time Visitor', 'Returning Visitor', 'From Another UPC Church', 'Transfer Member', ''], default: '' },
  churchAffiliation: { type: String, trim: true, default: '' },
  churchName:    { type: String, trim: true, default: '' },
  churchCity:    { type: String, trim: true, default: '' },
  pastorName:    { type: String, trim: true, default: '' },
  interests:     { type: [String], default: [] },
  // Follow-up
  needsFollowUp: { type: String, enum: ['yes', 'no'], default: 'yes' },
  discipleshipStage: { type: String, enum: ['Visitor', '2nd Visit', 'Cell Group', 'Bible Study', 'Water Baptism', 'Member'], default: 'Visitor' },
  nextFollowUpDate: { type: Date, default: null },
  followUpWorker:   { type: String, trim: true, default: '' },
  followUpTimeline: { type: [{ date: { type: Date, default: Date.now }, title: String, subtitle: String, author: String, _id: false }], default: [] },
  // null department = "in the inbox": not yet sent to a ministry
  department:    { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
  cellgroup:     { type: mongoose.Schema.Types.ObjectId, ref: 'Cellgroup', default: null },
  assignedUsher: { type: mongoose.Schema.Types.ObjectId, ref: 'Usher', default: null },
  visitorNumber: { type: String, unique: true, sparse: true },
  registeredBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

  // Visitors that arrive from the ushering system keep a link back to it.
  source:     { type: String, enum: ['ministry', 'ushering'], default: 'ministry' },
  externalId: { type: String, unique: true, sparse: true }, // the visitor's id in the ushering system
  assignedAt: { type: Date, default: null },
  assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

VisitorSchema.index({ department: 1, date: -1 });

VisitorSchema.pre('save', async function (next) {
  if (!this.visitorNumber) {
    const last = await mongoose.model('Visitor').findOne({}, {}, { sort: { createdAt: -1 } });
    let num = 1;
    if (last?.visitorNumber) {
      const n = parseInt(last.visitorNumber.replace('VIS-', ''));
      if (!isNaN(n)) num = n + 1;
    }
    this.visitorNumber = `VIS-${String(num).padStart(5, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Visitor', VisitorSchema);