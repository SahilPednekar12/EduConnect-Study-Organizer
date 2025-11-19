const express = require('express');
const auth = require('../middleware/auth');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const router = express.Router();

// Get user profile
router.get('/', auth, async (req, res) => {
  try {
    const userType = req.user.userType;
    const userId = req.user.id;

    if (userType === 'Student') {
      const student = await Student.findById(userId).select('-password');
      if (!student) {
        return res.status(404).json({ message: 'Student not found' });
      }
      res.json({
        userType: 'Student',
        name: student.name,
        rollNumber: student.rollNumber,
        division: student.division,
        department: student.department,
        year: student.year,
      });
    } else if (userType === 'Teacher') {
      const teacher = await Teacher.findById(userId).select('-password');
      if (!teacher) {
        return res.status(404).json({ message: 'Teacher not found' });
      }
      res.json({
        userType: 'Teacher',
        name: teacher.name,
        teacherId: teacher.teacherId,
        department: teacher.department,
      });
    } else {
      return res.status(400).json({ message: 'Invalid user type' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;