const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  deadline: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
  department: { type: String, required: true },
  year: { type: String, enum: ['FY', 'SY', 'TY'], required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  category: { type: String, enum: ['general', 'assignment', 'project', 'study'], default: 'general' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Task', taskSchema);