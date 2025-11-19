const mongoose = require('mongoose');

const quizResultSchema = new mongoose.Schema({
  quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  score: { type: Number, required: true },
  answers: [{ type: Number }], // Store student answers for multiple-choice
  trueFalseAnswers: [{ type: Boolean }], // Store true-false answers
  attemptNumber: { type: Number, default: 1 }, // Track attempt number
  submittedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('QuizResult', quizResultSchema);