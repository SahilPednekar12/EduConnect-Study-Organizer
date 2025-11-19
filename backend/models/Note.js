const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema({
  title: { type: String, required: true },
  content: { type: String, required: true },
  department: { type: String, required: true },
  year: { type: String, enum: ['FY', 'SY', 'TY'], required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  filePath: { type: String }, // For uploaded files (PDF, DOC, PPT, images)
  shared: { type: Boolean, default: false }, // New field for sharing
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

noteSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Note', noteSchema);