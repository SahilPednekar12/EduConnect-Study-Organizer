const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Student = require('../models/Student');

router.get('/dashboard', auth, async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const student = await Student.findById(req.user.id).select('-password');
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    res.json({
      name: student.name,
      department: req.user.department,
      year: req.user.year,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;