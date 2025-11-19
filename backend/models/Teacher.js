const mongoose = require('mongoose');

const teacherSchema = new mongoose.Schema({
  name: { type: String, required: true },
  teacherId: { type: String, required: true, unique: true },
  department: { type: String, enum: ['Biotechnology', 'Computer Science'], required: true },
  password: { type: String, required: true },
});

module.exports = mongoose.model('Teacher', teacherSchema);