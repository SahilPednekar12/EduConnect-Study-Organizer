const express = require('express');
const auth = require('../middleware/auth');
const Quiz = require('../models/Quiz');
const QuizResult = require('../models/QuizResult');
const Notification = require('../models/Notification');
const Student = require('../models/Student');
const router = express.Router();

// Create quiz (Teacher only)
router.post('/create', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { title, questions, department, year, duration, maxAttempts } = req.body;
    if (department !== req.user.department || year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const quiz = new Quiz({
      title,
      questions,
      department,
      year,
      duration,
      maxAttempts,
      createdBy: req.user.id,
    });
    await quiz.save();
    global.io.emit('quizUpdate', { quizId: quiz._id, isLive: quiz.isLive });
    res.status(201).json({ message: 'Quiz created successfully', quiz });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all quizzes for teacher
router.get('/', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;
    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const quizzes = await Quiz.find({
      department: queryDepartment,
      year: queryYear,
      createdBy: req.user.id,
    });
    res.json(quizzes);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get live quizzes for student
router.get('/student', auth, async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;
    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const quizzes = await Quiz.find({
      department: queryDepartment,
      year: queryYear,
      isLive: true,
    });
    const results = await QuizResult.find({ student: req.user.id });
    const availableQuizzes = quizzes.filter((quiz) => {
      const attempts = results.filter((r) => r.quiz.toString() === quiz._id.toString()).length;
      return attempts < quiz.maxAttempts;
    });
    res.json(availableQuizzes);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get completed quizzes for student
router.get('/student/completed', auth, async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;
    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const results = await QuizResult.find({ student: req.user.id })
      .populate({
        path: 'quiz',
        select: 'title department year showResults questions',
        match: { department: queryDepartment, year: queryYear }
      });
    const completedQuizzes = results
      .filter((result) => result.quiz) // Filter out results where quiz doesn't match
      .map((result) => ({
        quiz: result.quiz,
        score: result.score,
        feedback: result.quiz.questions.map((question, index) => ({
          questionText: question.questionText,
          isCorrect:
            question.questionType === 'multiple-choice'
              ? result.answers[index] === question.correctOption
              : result.trueFalseAnswers[index] === question.correctAnswer,
          correctAnswer:
            question.questionType === 'multiple-choice'
              ? question.options[question.correctOption]
              : question.correctAnswer,
        })),
        attemptNumber: result.attemptNumber,
        submittedAt: result.submittedAt,
      }));
    res.json(completedQuizzes);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Submit quiz answers (Student only)
router.post('/submit/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz || !quiz.isLive) {
      return res.status(404).json({ message: 'Quiz not found or not live' });
    }
    if (quiz.department !== req.user.department || quiz.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const existingResults = await QuizResult.find({ quiz: req.params.id, student: req.user.id });
    if (existingResults.length >= quiz.maxAttempts) {
      return res.status(400).json({ message: 'Maximum attempts reached' });
    }

    const { answers, trueFalseAnswers } = req.body;
    let score = 0;
    const feedback = [];

    quiz.questions.forEach((question, index) => {
      let isCorrect = false;
      if (question.questionType === 'multiple-choice' && answers[index] === question.correctOption) {
        score += 1;
        isCorrect = true;
      } else if (question.questionType === 'true-false' && trueFalseAnswers[index] === question.correctAnswer) {
        score += 1;
        isCorrect = true;
      }
      feedback.push({
        questionText: question.questionText,
        isCorrect,
        correctAnswer: question.questionType === 'multiple-choice' ? question.options[question.correctOption] : question.correctAnswer,
      });
    });

    const result = new QuizResult({
      quiz: req.params.id,
      student: req.user.id,
      score,
      answers,
      trueFalseAnswers,
      attemptNumber: existingResults.length + 1,
    });
    await result.save();

    // Notify teacher about quiz submission
    const notification = new Notification({
      recipient: quiz.createdBy,
      recipientModel: 'Teacher',
      message: `Student submitted quiz "${quiz.title}"`,
      type: 'quiz',
      department: quiz.department,
      year: quiz.year,
      relatedId: quiz._id,
    });
    await notification.save();
    global.io.emit('newNotification', { 
      message: `Student submitted quiz "${quiz.title}"`, 
      department: quiz.department, 
      year: quiz.year 
    });

    if (quiz.showResults) {
      res.json({ message: 'Quiz submitted successfully', score, feedback });
    } else {
      res.json({ message: 'Quiz submitted successfully. Results will be available when the teacher enables them.' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Edit quiz (Teacher only)
router.put('/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { title, questions, duration, maxAttempts } = req.body;
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz || quiz.createdBy.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Quiz not found or unauthorized' });
    }
    if (quiz.department !== req.user.department || quiz.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    quiz.title = title;
    quiz.questions = questions;
    quiz.duration = duration;
    quiz.maxAttempts = maxAttempts;
    await quiz.save();
    global.io.emit('quizUpdate', { quizId: quiz._id, isLive: quiz.isLive });
    res.json({ message: 'Quiz updated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete quiz (Teacher only)
router.delete('/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz || quiz.createdBy.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Quiz not found or unauthorized' });
    }
    if (quiz.department !== req.user.department || quiz.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    await quiz.deleteOne();
    global.io.emit('quizUpdate', { quizId: req.params.id, deleted: true });
    res.json({ message: 'Quiz deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Toggle quiz live status (Teacher only)
router.put('/toggle-live/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz || quiz.createdBy.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Quiz not found or unauthorized' });
    }
    if (quiz.department !== req.user.department || quiz.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    quiz.isLive = !quiz.isLive;
    await quiz.save();

    // Notify students when quiz goes live
    if (quiz.isLive) {
      const students = await Student.find({ department: quiz.department, year: quiz.year });
      const notifications = students.map(student => ({
        recipient: student._id,
        recipientModel: 'Student',
        message: `Quiz "${quiz.title}" is now live`,
        type: 'quiz',
        department: quiz.department,
        year: quiz.year,
        relatedId: quiz._id,
      }));
      await Notification.insertMany(notifications);
      global.io.emit('newNotification', { 
        message: `Quiz "${quiz.title}" is now live`, 
        department: quiz.department, 
        year: quiz.year 
      });
    }

    global.io.emit('quizUpdate', { quizId: quiz._id, isLive: quiz.isLive });
    res.json({ message: `Quiz is now ${quiz.isLive ? 'live' : 'not live'}` });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Toggle show results status (Teacher only)
router.put('/toggle-results/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz || quiz.createdBy.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Quiz not found or unauthorized' });
    }
    if (quiz.department !== req.user.department || quiz.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    quiz.showResults = !quiz.showResults;
    await quiz.save();

    // Notify students when results are shown
    if (quiz.showResults) {
      const students = await Student.find({ department: quiz.department, year: quiz.year });
      const notifications = students.map(student => ({
        recipient: student._id,
        recipientModel: 'Student',
        message: `Results for quiz "${quiz.title}" are now available`,
        type: 'quiz',
        department: quiz.department,
        year: quiz.year,
        relatedId: quiz._id,
      }));
      await Notification.insertMany(notifications);
      global.io.emit('newNotification', { 
        message: `Results for quiz "${quiz.title}" are now available`, 
        department: quiz.department, 
        year: quiz.year 
      });
    }

    global.io.emit('quizUpdate', { quizId: quiz._id, showResults: quiz.showResults });
    res.json({ message: `Results are now ${quiz.showResults ? 'visible' : 'hidden'}` });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get leaderboard with detailed analytics (Teacher and Student if showResults is true)
router.get('/leaderboard/:id', auth, async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }
    if (quiz.department !== req.user.department || quiz.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }

    // Restrict student access if showResults is false
    if (req.user.userType === 'Student' && !quiz.showResults) {
      return res.status(403).json({ message: 'Access denied: Results are not available' });
    }

    // Fetch results with student details
    const results = await QuizResult.find({ quiz: req.params.id })
      .populate('student', 'name profilePic')
      .sort({ score: -1, completedAt: 1 }) // Sort by score (desc) and completion time (asc)
      .lean()
      .exec();

    // Format results to match frontend expectations
    const formattedResults = results.map(result => ({
      _id: result._id,
      student: {
        _id: result.student._id,
        name: result.student.name,
        profilePic: result.student.profilePic || null,
      },
      score: result.score,
      attemptNumber: result.attemptNumber,
      completedAt: result.completedAt,
      totalQuestions: quiz.questions.length,
    }));

    // For teachers, include question analytics
    if (req.user.userType === 'Teacher') {
      if (quiz.createdBy.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Unauthorized: Only the quiz creator can view analytics' });
      }
      const questionAnalytics = quiz.questions.map((question, index) => {
        const correctCount = results.filter((r) =>
          question.questionType === 'multiple-choice'
            ? r.answers[index] === question.correctOption
            : r.trueFalseAnswers[index] === question.correctAnswer
        ).length;
        const incorrectCount = results.length - correctCount;
        return {
          _id: question._id,
          questionText: question.questionText,
          correctCount,
          incorrectCount,
          correctPercentage: results.length > 0 ? (correctCount / results.length) * 100 : 0,
          options: question.options || [],
          correctOption: question.correctOption,
          optionSelectionPercentage: question.options
            ? question.options.map((_, optIndex) =>
                results.length > 0
                  ? (results.filter((r) => r.answers[index] === optIndex).length / results.length) * 100
                  : 0
              )
            : [],
        };
      });
      return res.json({ results: formattedResults, questionAnalytics });
    }

    // For students, return only leaderboard results
    res.json({ results: formattedResults });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;