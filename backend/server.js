const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const authRoutes = require('./routes/auth');
const teacherRoutes = require('./routes/teacher');
const studentRoutes = require('./routes/student');
const classroomRoutes = require('./routes/classroom');
const quizRoutes = require('./routes/quiz');
const doubtRoutes = require('./routes/doubt');
const progressRoutes = require('./routes/progress');
const taskRoutes = require('./routes/task');
const noteRoutes = require('./routes/note');
const notificationRoutes = require('./routes/notification');
const profileRoutes = require('./routes/profile');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const fs = require('fs');
const cron = require('node-cron');
const Task = require('./models/Task');
const Notification = require('./models/Notification');

dotenv.config();
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});
global.io = io;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'Uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(UploadsDir);
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'Uploads/');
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
    const mimetype = /image\/(jpeg|png)|application\/pdf/.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Only JPEG, PNG, and PDF files are allowed'));
  },
});

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());
// Serve uploads directory with proper headers for downloads
app.use('/uploads', express.static(path.join(__dirname, 'Uploads'), {
  setHeaders: (res, path) => {
    res.set('Content-Disposition', `attachment; filename="${path.split('/').pop()}"`);
  },
}));
connectDB();

app.use('/api/auth', authRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/classroom', classroomRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/doubt', doubtRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/task', taskRoutes);
app.use('/api/note', noteRoutes);
app.use('/api/notification', notificationRoutes);
app.use('/api/profile', profileRoutes);

app.get('/', (req, res) => {
  res.send('API is running');
});

// Schedule task reminder job (runs every day at midnight)
cron.schedule('0 0 * * *', async () => {
  try {
    const now = new Date();
    const reminderWindow = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours from now
    const tasks = await Task.find({
      deadline: { $gte: now, $lte: reminderWindow },
      status: { $ne: 'completed' },
    });

    const notifications = [];
    for (const task of tasks) {
      notifications.push({
        recipient: task.student,
        recipientModel: 'Student',
        message: `Reminder: Task "${task.title}" is due on ${new Date(task.deadline).toLocaleString()}`,
        type: 'task',
        department: task.department,
        year: task.year,
        relatedId: task._id,
      });
    }

    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
      notifications.forEach((notification) => {
        global.io.emit('newNotification', {
          message: notification.message,
          department: notification.department,
          year: notification.year,
        });
      });
    }
  } catch (error) {
    console.error('Error in task reminder cron job:', error);
  }
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));