const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  rollNumber: { type: String, required: true, unique: true },
  division: { type: String, required: true },
  department: { type: String, required: true },
  year: { type: String, enum: ['FY', 'SY', 'TY'], required: true },
  password: { type: String, required: true },
});

module.exports = mongoose.model('Student', studentSchema);