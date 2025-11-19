const mongoose = require('mongoose');

const assignmentSubmissionSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  filePath: { type: String, required: true },
  submittedAt: { type: Date, default: Date.now },
  marks: { type: Number },
  feedback: { type: String },
});

const assignmentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  filePath: { type: String },
  fileType: { type: String, enum: ['pdf', 'ppt', 'doc'], required: false },
  department: { type: String, required: true },
  year: { type: String, enum: ['FY', 'SY', 'TY'], required: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
  uploadedAt: { type: Date, default: Date.now },
  dueDate: { type: Date, required: true },
  maxMarks: { type: Number, required: true },
  submissions: [assignmentSubmissionSchema],
});

module.exports = mongoose.model('Assignment', assignmentSchema);