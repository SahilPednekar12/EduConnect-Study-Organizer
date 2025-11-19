const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, refPath: 'recipientModel', required: true },
  recipientModel: { type: String, enum: ['Student', 'Teacher'], required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['quiz', 'doubt', 'task'], required: true },
  department: { type: String, required: true },
  year: { type: String, enum: ['FY', 'SY', 'TY'], required: true },
  isRead: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  relatedId: { type: mongoose.Schema.Types.ObjectId, refPath: 'type', required: false },
});

module.exports = mongoose.model('Notification', notificationSchema);