const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, refPath: 'senderModel', required: true },
  senderModel: { type: String, enum: ['Student', 'Teacher'], required: true },
  content: { type: String, required: false }, // Made optional to allow file-only messages
  file: {
    url: { type: String },
    filename: { type: String }
  },
  timestamp: { type: Date, default: Date.now },
});

const doubtSchema = new mongoose.Schema({
  title: { type: String, required: true },
  department: { type: String, required: true },
  year: { type: String, enum: ['FY', 'SY', 'TY'], required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  messages: [messageSchema],
  status: { type: String, enum: ['unresolved', 'resolved'], default: 'unresolved' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Doubt', doubtSchema);