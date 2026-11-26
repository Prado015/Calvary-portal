// models/ServiceReport.js — Sunday/midweek service attendance reports
const mongoose = require('mongoose');

const ServiceReportSchema = new mongoose.Schema({
  serviceId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null },
  serviceDate:  { type: String, required: true },   // YYYY-MM-DD
  serviceName:  { type: String, default: '' },       // e.g. "Sunday Divine Service"
  eventName:    { type: String, default: '' },       // for Special Events

  // Sermon details
  sermon:       { type: String, default: '' },
  scripture:    { type: String, default: '' },
  preacher:     { type: String, default: '' },

  // Attendance breakdown
  attendanceMembers:  { type: Number, default: 0 },
  attendanceVisitors: { type: Number, default: 0 },
  attendanceChildren: { type: Number, default: 0 },
  totalAttendance:    { type: Number, default: 0 },
  firstTimeVisitors:  { type: Number, default: 0 },

  // Baptism / Holy Ghost outcomes
  baptizedInWater:    { type: Number, default: 0 },
  receivedHolyghost:  { type: Number, default: 0 },

  // Offering (optional)
  offering:     { type: Number, default: null },

  remarks:      { type: String, default: '' },
  submittedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  submittedByName: { type: String, default: '' }
}, { timestamps: true });

// Auto-compute total before save
ServiceReportSchema.pre('save', function (next) {
  this.totalAttendance = (this.attendanceMembers || 0) + (this.attendanceVisitors || 0) + (this.attendanceChildren || 0);
  next();
});

ServiceReportSchema.index({ serviceDate: -1 });

module.exports = mongoose.models.ServiceReport || mongoose.model('ServiceReport', ServiceReportSchema);