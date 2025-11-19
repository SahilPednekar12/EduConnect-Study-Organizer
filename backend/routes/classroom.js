const express = require('express');
const multer = require('multer');
const path = require('path');
const auth = require('../middleware/auth');
const StudyMaterial = require('../models/StudyMaterial');
const Assignment = require('../models/Assignment');
const router = express.Router();

// Configure Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['application/pdf', 'application/vnd.ms-powerpoint', 'application/msword'];
  allowedTypes.includes(file.mimetype)
    ? cb(null, true)
    : cb(new Error('Only PDF, PPT, and DOC files are allowed'), false);
};

const upload = multer({ storage, fileFilter });

// Upload study material
router.post('/upload', auth, upload.single('file'), async (req, res) => {
  if (req.user.userType !== 'Teacher') return res.status(403).json({ message: 'Access denied' });

  try {
    const { title, department, year } = req.body;
    if (department !== req.user.department || year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const fileType = req.file.mimetype.split('/')[1].replace('vnd.ms-', '');
    const material = new StudyMaterial({
      title,
      filePath: req.file.path,
      fileType,
      department,
      year,
      uploadedBy: req.user.id,
      uploadedAt: new Date(),
    });
    await material.save();
    res.status(201).json(material);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all study materials (Teacher)
router.get('/', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') return res.status(403).json({ message: 'Access denied' });

  try {
    const { department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;
    
    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }

    const materials = await StudyMaterial.find({
      department: queryDepartment,
      year: queryYear,
      uploadedBy: req.user.id,
    });
    res.json(materials);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all study materials (Student)
router.get('/student', auth, async (req, res) => {
  if (req.user.userType !== 'Student') return res.status(403).json({ message: 'Access denied' });

  try {
    const { department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;
    
    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }

    const materials = await StudyMaterial.find({
      department: queryDepartment,
      year: queryYear,
    }).populate('uploadedBy', 'name');
    res.json(materials);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Edit study material
router.put('/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') return res.status(403).json({ message: 'Access denied' });

  try {
    const { title } = req.body;
    const material = await StudyMaterial.findById(req.params.id);
    if (!material || material.uploadedBy.toString() !== req.user.id)
      return res.status(404).json({ message: 'Material not found or unauthorized' });

    material.title = title;
    await material.save();
    res.json({ message: 'Material updated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete study material
router.delete('/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') return res.status(403).json({ message: 'Access denied' });

  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material || material.uploadedBy.toString() !== req.user.id)
      return res.status(404).json({ message: 'Material not found or unauthorized' });

    await material.deleteOne();
    res.json({ message: 'Material deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Upload assignment
router.post('/assignment', auth, upload.single('file'), async (req, res) => {
  if (req.user.userType !== 'Teacher') return res.status(403).json({ message: 'Access denied' });

  try {
    const { title, description, department, year, dueDate, maxMarks } = req.body;
    if (department !== req.user.department || year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const fileType = req.file ? req.file.mimetype.split('/')[1].replace('vnd.ms-', '') : null;
    const assignment = new Assignment({
      title,
      description,
      filePath: req.file ? req.file.path : null,
      fileType,
      department,
      year,
      uploadedBy: req.user.id,
      dueDate: new Date(dueDate),
      maxMarks: parseInt(maxMarks),
    });
    await assignment.save();
    res.status(201).json(assignment);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all assignments (Teacher)
router.get('/assignments', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') return res.status(403).json({ message: 'Access denied' });

  try {
    const { status, department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;
    
    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }

    let query = {
      department: queryDepartment,
      year: queryYear,
      uploadedBy: req.user.id,
    };
    if (status === 'open') query.dueDate = { $gte: new Date() };
    if (status === 'closed') query.dueDate = { $lt: new Date() };

    const assignments = await Assignment.find(query).populate('submissions.student', 'name');
    res.json(assignments);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all assignments (Student)
router.get('/assignments/student', auth, async (req, res) => {
  if (req.user.userType !== 'Student') return res.status(403).json({ message: 'Access denied' });

  try {
    const { status, department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;
    
    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }

    let query = {
      department: queryDepartment,
      year: queryYear,
    };
    if (status === 'open') query.dueDate = { $gte: new Date() };
    if (status === 'closed') query.dueDate = { $lt: new Date() };

    const assignments = await Assignment.find(query).populate('uploadedBy', 'name').populate('submissions.student', 'name');
    res.json(assignments);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Submit assignment
router.post('/assignment/submit/:id', auth, upload.single('file'), async (req, res) => {
  if (req.user.userType !== 'Student') return res.status(403).json({ message: 'Access denied' });

  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    if (new Date(assignment.dueDate) < new Date())
      return res.status(400).json({ message: 'Assignment submission closed' });

    const submission = {
      student: req.user.id,
      filePath: req.file.path,
    };
    assignment.submissions.push(submission);
    await assignment.save();
    res.json({ message: 'Assignment submitted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete submission
router.delete('/assignment/submission/:assignmentId/:submissionId', auth, async (req, res) => {
  if (req.user.userType !== 'Student') return res.status(403).json({ message: 'Access denied' });

  try {
    const assignment = await Assignment.findById(req.params.assignmentId);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    if (new Date(assignment.dueDate) < new Date())
      return res.status(400).json({ message: 'Cannot delete submission after due date' });

    const submission = assignment.submissions.id(req.params.submissionId);
    if (!submission || submission.student.toString() !== req.user.id)
      return res.status(404).json({ message: 'Submission not found or unauthorized' });

    assignment.submissions.id(req.params.submissionId).deleteOne();
    await assignment.save();
    res.json({ message: 'Submission deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Grade submission
router.put('/assignment/grade/:assignmentId/:submissionId', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') return res.status(403).json({ message: 'Access denied' });

  try {
    const { marks, feedback } = req.body;
    const assignment = await Assignment.findById(req.params.assignmentId);
    if (!assignment || assignment.uploadedBy.toString() !== req.user.id)
      return res.status(404).json({ message: 'Assignment not found or unauthorized' });

    const submission = assignment.submissions.id(req.params.submissionId);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });

    submission.marks = parseInt(marks);
    submission.feedback = feedback;
    await assignment.save();
    res.json({ message: 'Submission graded successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete assignment
router.delete('/assignment/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Teacher') return res.status(403).json({ message: 'Access denied' });

  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment || assignment.uploadedBy.toString() !== req.user.id)
      return res.status(404).json({ message: 'Assignment not found or unauthorized' });

    await assignment.deleteOne();
    res.json({ message: 'Assignment deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;