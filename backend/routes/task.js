const express = require('express');
const auth = require('../middleware/auth');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const router = express.Router();

// Create task
router.post('/create', auth, async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { title, description, deadline, department, year, priority, category } = req.body;
    if (department !== req.user.department || year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const task = new Task({
      title,
      description,
      deadline,
      department,
      year,
      student: req.user.id,
      priority,
      category,
    });
    await task.save();

    // Create notification for task creation
    const notification = new Notification({
      recipient: req.user.id,
      recipientModel: 'Student',
      message: `Task "${title}" created successfully`,
      type: 'task',
      department,
      year,
      relatedId: task._id,
    });
    await notification.save();
    global.io.emit('newNotification', {
      message: `Task "${title}" created successfully`,
      department,
      year,
    });

    res.status(201).json({ message: 'Task created successfully', task });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all tasks for student
router.get('/', auth, async (req, res) => {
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

    const tasks = await Task.find({
      student: req.user.id,
      department: queryDepartment,
      year: queryYear,
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Edit task
router.put('/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const { title, description, deadline, status, priority, category, department, year } = req.body;
    if (department !== req.user.department || year !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }
    const task = await Task.findById(req.params.id);
    if (!task || task.student.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Task not found or unauthorized' });
    }
    task.title = title;
    task.description = description;
    task.deadline = deadline;
    task.status = status;
    task.priority = priority;
    task.category = category;
    task.department = department;
    task.year = year;
    await task.save();

    // Create notification for task update
    const notification = new Notification({
      recipient: req.user.id,
      recipientModel: 'Student',
      message: `Task "${title}" updated successfully`,
      type: 'task',
      department,
      year,
      relatedId: task._id,
    });
    await notification.save();
    global.io.emit('newNotification', {
      message: `Task "${title}" updated successfully`,
      department,
      year,
    });

    res.json({ message: 'Task updated successfully', task });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete task
router.delete('/:id', auth, async (req, res) => {
  if (req.user.userType !== 'Student') {
    return res.status(403).json({ message: 'Access denied' });
  }

  try {
    const task = await Task.findById(req.params.id);
    if (!task || task.student.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Task not found or unauthorized' });
    }
    await task.deleteOne();

    // Create notification for task deletion
    const notification = new Notification({
      recipient: req.user.id,
      recipientModel: 'Student',
      message: `Task "${task.title}" deleted successfully`,
      type: 'task',
      department: task.department,
      year: task.year,
      relatedId: task._id,
    });
    await notification.save();
    global.io.emit('newNotification', {
      message: `Task "${task.title}" deleted successfully`,
      department: task.department,
      year: task.year,
    });

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;