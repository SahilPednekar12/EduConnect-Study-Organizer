import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import '../css/Register.css';

const Register = () => {
  const [userType, setUserType] = useState('Student');
  const [formData, setFormData] = useState({
    name: '',
    rollNumber: '',
    division: '',
    department: '',
    year: 'FY',
    teacherId: '',
    password: '',
  });
  const [message, setMessage] = useState({ text: '', type: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleUserTypeChange = (e) => {
    setUserType(e.target.value);
    setFormData({ ...formData, rollNumber: '', teacherId: '', password: '', name: '', department: '' });
    setMessage({ text: '', type: '' });
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setMessage({ text: '', type: '' });
    
    try {
      const response = await axios.post('http://localhost:5000/api/auth/register', {
        userType,
        ...formData,
      });
      setMessage({ text: response.data.message, type: 'success' });
      setTimeout(() => navigate('/login'), 2000);
    } catch (error) {
      setMessage({ 
        text: error.response?.data?.message || 'Registration failed', 
        type: 'error' 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="register-page">
      <div className="register-container">
        <div className="register-header">
          <h2>Create Your Account</h2>
          <p>Join our learning community today</p>
        </div>
        
        <form onSubmit={handleSubmit} className="register-form">
          <div className="form-group">
            <label>I am a:</label>
            <div className="user-type-toggle">
              <button
                type="button"
                className={`toggle-btn ${userType === 'Student' ? 'active' : ''}`}
                onClick={() => handleUserTypeChange({ target: { value: 'Student' }})}
              >
                Student
              </button>
              <button
                type="button"
                className={`toggle-btn ${userType === 'Teacher' ? 'active' : ''}`}
                onClick={() => handleUserTypeChange({ target: { value: 'Teacher' }})}
              >
                Teacher
              </button>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Enter your full name"
              required
            />
          </div>

          {userType === 'Student' ? (
            <>
              <div className="form-group">
                <label htmlFor="rollNumber">Roll Number</label>
                <input
                  type="text"
                  id="rollNumber"
                  name="rollNumber"
                  value={formData.rollNumber}
                  onChange={handleInputChange}
                  placeholder="Enter your roll number"
                  required
                />
              </div>
              
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="division">Division</label>
                  <input
                    type="text"
                    id="division"
                    name="division"
                    value={formData.division}
                    onChange={handleInputChange}
                    placeholder="e.g. A, B, C"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="year">Year</label>
                  <select 
                    id="year" 
                    name="year" 
                    value={formData.year} 
                    onChange={handleInputChange}
                  >
                    <option value="FY">First Year</option>
                    <option value="SY">Second Year</option>
                    <option value="TY">Third Year</option>
                  </select>
                </div>
              </div>
              
              <div className="form-group">
                <label htmlFor="department">Department</label>
                <select 
                  id="department" 
                  name="department" 
                  value={formData.department} 
                  onChange={handleInputChange}
                  required
                >
                  <option value="">Select your department</option>
                  <option value="Biotechnology">Biotechnology</option>
                  <option value="Computer Science">Computer Science</option>
                  <option value="Mechanical">Mechanical</option>
                  <option value="Electrical">Electrical</option>
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="form-group">
                <label htmlFor="teacherId">Teacher ID</label>
                <input
                  type="text"
                  id="teacherId"
                  name="teacherId"
                  value={formData.teacherId}
                  onChange={handleInputChange}
                  placeholder="Enter your teacher ID"
                  required
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="department">Department</label>
                <select 
                  id="department" 
                  name="department" 
                  value={formData.department} 
                  onChange={handleInputChange}
                  required
                >
                  <option value="">Select your department</option>
                  <option value="Biotechnology">Biotechnology</option>
                  <option value="Computer Science">Computer Science</option>
                  <option value="Mechanical">Mechanical</option>
                  <option value="Electrical">Electrical</option>
                </select>
              </div>
            </>
          )}

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              placeholder="Create a strong password"
              required
            />
            <small className="password-hint">
              Use 8+ characters with a mix of letters, numbers & symbols
            </small>
          </div>

          <button 
            type="submit" 
            className="submit-button"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating Account...' : 'Create Account'}
          </button>
          
          {message.text && (
            <div className={`message ${message.type}`}>
              {message.text}
            </div>
          )}
        </form>
        
        <div className="login-link">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  );
};

export default Register;