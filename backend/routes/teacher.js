const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Teacher = require('../models/Teacher');

router.get('/dashboard', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const teacher = await Teacher.findById(req.user.id).select('-password');
    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }
    res.json({
      name: teacher.name,
      department: req.user.department,
      year: req.user.year,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;