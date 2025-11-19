const express = require('express');
const auth = require('../middleware/auth');
const Doubt = require('../models/Doubt');
const Notification = require('../models/Notification');
const Teacher = require('../models/Teacher');
const multer = require('multer');
const path = require('path');
const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, res, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|png|pdf/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = /image\/(jpeg|png)|application\/pdf$/.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only JPEG, PNG, and PDF files are allowed'));
  },
});

// Create doubt (Student only)
router.post('/create', auth, upload.single('file'), async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { title, content, department, year } = req.body;
    if (department !== req.user.department || year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const message = { sender: req.user.id, senderModel: 'Student', content };
    if (req.file) {
      message.file = {
        url: `/uploads/${req.file.filename}`,
        filename: req.file.originalname,
      };
    }
    const doubt = new Doubt({
      title,
      department,
      year,
      student: req.user.id,
      messages: [message],
      status: 'unresolved',
    });
    await doubt.save();

    // Notify all teachers in the department
    const teachers = await Teacher.find({ department });
    const notifications = teachers.map(teacher => ({
      recipient: teacher._id,
      recipientModel: 'Teacher',
      message: `New doubt "${title}" created by a student in ${department} ${year}`,
      type: 'doubt',
      department,
      year,
      relatedId: doubt._id,
    }));
    await Notification.insertMany(notifications);
    global.io.emit('newDoubt', { doubtId: doubt._id });
    global.io.emit('newNotification', { 
      message: `New doubt "${title}" created`, 
      department, 
      year 
    });
    res.status(201).json({ message: 'Doubt submitted successfully', doubt });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all doubts for student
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
    const doubts = await Doubt.find({ 
      student: req.user.id,
      department: queryDepartment,
      year: queryYear
    }).populate('student', 'name');
    res.json(doubts);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all doubts for teacher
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
    const doubts = await Doubt.find({
      department: queryDepartment,
      year: queryYear,
    }).populate('student', 'name');
    res.json(doubts);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Send a message in a doubt thread
router.post('/:id/message', auth, upload.single('file'), async (req, res) => {
  if (!['Student', 'Teacher'].includes(req.user.userType)) {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { content } = req.body;
    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) {
      return res.status(404).json({ message: 'Doubt not found' });
    }
    if (doubt.department !== req.user.department || doubt.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    if (
      req.user.userType === 'Student' &&
      doubt.student.toString() !== req.user.id
    ) {
      return res.status(403).json({ message: 'Unauthorized to message this doubt' });
    }
    if (doubt.status === 'resolved') {
      return res.status(403).json({ message: 'Cannot send messages to resolved doubt' });
    }
    const message = {
      sender: req.user.id,
      senderModel: req.user.userType,
      content,
    };
    if (req.file) {
      message.file = {
        url: `/uploads/${req.file.filename}`,
        filename: req.file.originalname,
      };
    }
    doubt.messages.push(message);
    await doubt.save();

    // Notify the other party (student or teacher)
    const recipientId = req.user.userType === 'Student' ? 
      (await Teacher.findOne({ department: doubt.department }))?._id :
      doubt.student;
    const recipientModel = req.user.userType === 'Student' ? 'Teacher' : 'Student';
    if (recipientId) {
      const notification = new Notification({
        recipient: recipientId,
        recipientModel,
        message: `New message in doubt "${doubt.title}"`,
        type: 'doubt',
        department: doubt.department,
        year: doubt.year,
        relatedId: doubt._id,
      });
      await notification.save();
      global.io.emit('newNotification', { 
        message: `New message in doubt "${doubt.title}"`, 
        department: doubt.department, 
        year: doubt.year 
      });
    }

    global.io.emit('newMessage', {
      doubtId: req.params.id,
      message: {
        ...message,
        timestamp: new Date(),
      },
    });
    res.json({ message: 'Message sent successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update doubt status (Teacher only)
router.put('/:id/status', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { status } = req.body;
    if (!['unresolved', 'resolved'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) {
      return res.status(404).json({ message: 'Doubt not found' });
    }
    if (doubt.department !== req.user.department || doubt.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    doubt.status = status;
    await doubt.save();

    // Notify student when doubt is resolved
    if (status === 'resolved') {
      const notification = new Notification({
        recipient: doubt.student,
        recipientModel: 'Student',
        message: `Doubt "${doubt.title}" has been resolved`,
        type: 'doubt',
        department: doubt.department,
        year: doubt.year,
        relatedId: doubt._id,
      });
      await notification.save();
      global.io.emit('newNotification', { 
        message: `Doubt "${doubt.title}" has been resolved`, 
        department: doubt.department, 
        year: doubt.year 
      });
    }

    global.io.emit('doubtStatusUpdated', { doubtId: req.params.id, status });
    res.json({ message: `Doubt marked as ${status}` });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;