const express = require('express');
const auth = require('../middleware/auth');
const Note = require('../models/Note');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg',
    'image/png',
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF, DOC, DOCX, PPT, PPTX, JPEG, and PNG files are allowed'), false);
  }
};

const upload = multer({ storage, fileFilter });

// Create note
router.post('/create', auth, upload.single('file'), async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { title, content, department, year, shared } = req.body;
    if (department !== req.user.department || year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const note = new Note({
      title,
      content,
      department,
      year,
      student: req.user.id,
      filePath: req.file ? req.file.path : null,
      shared: shared === 'true',
    });
    await note.save();
    res.status(201).json({ message: 'Note created successfully', note });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all notes for student (own notes)
router.get('/own', auth, async (req, res) => {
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
    const notes = await Note.find({ 
      student: req.user.id,
      department: queryDepartment,
      year: queryYear
    }).populate('student', 'name');
    res.json(notes);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get shared notes for department and year
router.get('/shared', auth, async (req, res) => {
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
    const notes = await Note.find({ 
      department: queryDepartment, 
      year: queryYear, 
      shared: true 
    }).populate('student', 'name');
    res.json(notes);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Edit note
router.put('/:id', auth, upload.single('file'), async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { title, content, shared } = req.body;
    const note = await Note.findById(req.params.id);
    if (!note || note.student.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Note not found or unauthorized' });
    }
    if (note.department !== req.user.department || note.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    // Delete old file if a new one is uploaded
    if (req.file && note.filePath) {
      fs.unlink(note.filePath, (err) => {
        if (err) console.error('Error deleting old file:', err);
      });
    }
    note.title = title;
    note.content = content;
    note.filePath = req.file ? req.file.path : note.filePath;
    note.shared = shared === 'true';
    await note.save();
    res.json({ message: 'Note updated successfully', note });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete note
router.delete('/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const note = await Note.findById(req.params.id);
    if (!note || note.student.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Note not found or unauthorized' });
    }
    if (note.department !== req.user.department || note.year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    // Delete associated file
    if (note.filePath) {
      fs.unlink(note.filePath, (err) => {
        if (err) console.error('Error deleting file:', err);
      });
    }
    await note.deleteOne();
    res.json({ message: 'Note deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;