const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const router = express.Router();

router.post('/register', async (req, res) => {
  const { userType, name, rollNumber, division, department, year, teacherId, password } = req.body;

  try {
    if (userType === 'Student') {
      const existingStudent = await Student.findOne({ rollNumber });
      if (existingStudent) {
        return res.status(400).json({ message: 'Roll Number already exists' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const student = new Student({
        name,
        rollNumber,
        division,
        department,
        year,
        password: hashedPassword,
      });

      await student.save();
      res.status(201).json({ message: 'Student registered successfully' });
    } else if (userType === 'Teacher') {
      const existingTeacher = await Teacher.findOne({ teacherId });
      if (existingTeacher) {
        return res.status(400).json({ message: 'Teacher ID already exists' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const teacher = new Teacher({
        name,
        teacherId,
        department,
        password: hashedPassword,
      });

      await teacher.save();
      res.status(201).json({ message: 'Teacher registered successfully' });
    } else {
      res.status(400).json({ message: 'Invalid user type' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/login', async (req, res) => {
  const { userType, rollNumber, teacherId, department, year, password } = req.body;

  try {
    if (userType === 'Student') {
      const student = await Student.findOne({ rollNumber, year });
      if (!student) {
        return res.status(400).json({ message: 'Invalid ID or Password' });
      }

      const isMatch = await bcrypt.compare(password, student.password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Invalid ID or Password' });
      }

      const token = jwt.sign(
        { id: student._id, userType: 'Student', department: student.department, year: student.year },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
      );

      res.json({
        message: 'Login successful',
        token,
        redirect: `/student-dashboard/${student.department}/${student.year}`,
      });
    } else if (userType === 'Teacher') {
      const teacher = await Teacher.findOne({ teacherId, department });
      if (!teacher) {
        return res.status(400).json({ message: 'Invalid ID or Password' });
      }

      const isMatch = await bcrypt.compare(password, teacher.password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Invalid ID or Password' });
      }

      const token = jwt.sign(
        { id: teacher._id, userType: 'Teacher', department: teacher.department, year },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
      );

      res.json({
        message: 'Login successful',
        token,
        redirect: `/teacher-dashboard/${teacher.department}/${year}`,
      });
    } else {
      res.status(400).json({ message: 'Invalid user type' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;