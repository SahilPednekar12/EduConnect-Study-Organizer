const mongoose = require('mongoose');

const quizSchema = new mongoose.Schema({
  title: { type: String, required: true },
  department: { type: String, required: true },
  year: { type: String, enum: ['FY', 'SY', 'TY'], required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
  isLive: { type: Boolean, default: false },
  duration: { type: Number, required: true, default: 300 }, // Duration in seconds
  maxAttempts: { type: Number, default: 1 }, // Maximum attempts per student
  showResults: { type: Boolean, default: false }, // Controls whether students can see results
  questions: [
    {
      questionText: { type: String, required: true },
      questionType: { type: String, enum: ['multiple-choice', 'true-false'], default: 'multiple-choice' },
      options: [{ type: String }], // Options for multiple-choice
      correctOption: { type: Number }, // Index for multiple-choice
      correctAnswer: { type: Boolean }, // For true-false questions
    },
  ],
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Quiz', quizSchema);