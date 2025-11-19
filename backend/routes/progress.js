const express = require('express');
const auth = require('../middleware/auth');
const Student = require('../models/Student');
const QuizResult = require('../models/QuizResult');
const Assignment = require('../models/Assignment');
const router = express.Router();

// Get student progress for specified department and year
router.get('/', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;

    // Validate department and year access
    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }

    // Fetch students for the specified department and year
    const students = await Student.find({
      department: queryDepartment,
      year: queryYear,
    }).select('name rollNumber');

    // Fetch quiz results for students in the department and year
    const quizResults = await QuizResult.find({
      student: { $in: students.map((s) => s._id) },
    })
      .populate({
        path: 'quiz',
        select: 'title questions maxAttempts showResults',
        match: { department: queryDepartment, year: queryYear },
      })
      .populate('student', 'name rollNumber');

    // Fetch assignments for the department and year
    const assignments = await Assignment.find({
      department: queryDepartment,
      year: queryYear,
      uploadedBy: req.user.id,
    }).populate('submissions.student', 'name rollNumber');

    const progress = students.map((student) => {
      const studentQuizResults = quizResults.filter(
        (r) => r.quiz && r.student._id.toString() === student._id.toString()
      );
      const quizAverageScore =
        studentQuizResults.length > 0
          ? studentQuizResults.reduce((sum, r) => sum + (r.score / r.quiz.questions.length * 100), 0) /
            studentQuizResults.length
          : 0;

      const studentSubmissions = assignments
        .flatMap((a) => a.submissions)
        .filter((s) => s.student && s.student._id.toString() === student._id.toString());

      const assignmentAverageScore =
        studentSubmissions.length > 0
          ? studentSubmissions.reduce((sum, s) => sum + (s.marks || 0), 0) / studentSubmissions.length
          : 0;

      return {
        student: { name: student.name, rollNumber: student.rollNumber, _id: student._id },
        quizResults: studentQuizResults.map((r) => ({
          quizId: r.quiz._id,
          quizTitle: r.quiz.title,
          score: r.score,
          totalQuestions: r.quiz.questions.length,
          attemptNumber: r.attemptNumber,
          submittedAt: r.submittedAt,
          showResults: r.quiz.showResults,
          feedback: r.quiz.showResults
            ? r.quiz.questions.map((question, index) => ({
                questionText: question.questionText,
                isCorrect:
                  question.questionType === 'multiple-choice'
                    ? r.answers[index] === question.correctOption
                    : r.trueFalseAnswers[index] === question.correctAnswer,
                correctAnswer:
                  question.questionType === 'multiple-choice'
                    ? question.options[question.correctOption]
                    : question.correctAnswer,
              }))
            : [],
        })),
        quizAverageScore: quizAverageScore.toFixed(2),
        assignmentResults: studentSubmissions.map((s) => {
          const assignment = assignments.find((a) => a.submissions.includes(s));
          return {
            assignmentId: assignment._id,
            assignmentTitle: assignment.title,
            marks: s.marks !== undefined ? s.marks : 'Not graded',
            maxMarks: assignment.maxMarks,
            feedback: s.feedback || 'No feedback',
            submittedAt: s.submittedAt || new Date(),
            dueDate: assignment.dueDate,
            isLate: new Date(s.submittedAt) > new Date(assignment.dueDate),
          };
        }),
        assignmentAverageScore: assignmentAverageScore.toFixed(2),
      };
    });

    res.json(progress);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;