const express = require('express');
const auth = require('../middleware/auth');
const Notification = require('../models/Notification');
const router = express.Router();

// Get notifications for user
router.get('/', auth, async (req, res) => {
  try {
    const { department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;

    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }

    const notifications = await Notification.find({
      recipient: req.user.id,
      department: queryDepartment,
      year: queryYear,
    }).sort({ createdAt: -1 });
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Mark notification as read
router.put('/:id/read', auth, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification || notification.recipient.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Notification not found or unauthorized' });
    }
    notification.isRead = true;
    await notification.save();
    res.json({ message: 'Notification marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Mark all notifications as read
router.put('/read-all', auth, async (req, res) => {
  try {
    const { department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;

    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }

    await Notification.updateMany(
      { recipient: req.user.id, department: queryDepartment, year: queryYear, isRead: false },
      { isRead: true }
    );
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Clear all notifications for user
router.delete('/clear', auth, async (req, res) => {
  try {
    const { department, year } = req.query;
    const queryDepartment = department || req.user.department;
    const queryYear = year || req.user.year;

    if (queryDepartment !== req.user.department || queryYear !== req.user.year) {
      return res.status(403).json({ message: 'Unauthorized department or year' });
    }

    await Notification.deleteMany({
      recipient: req.user.id,
      department: queryDepartment,
      year: queryYear,
    });

    res.json({ message: 'Notifications cleared successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;