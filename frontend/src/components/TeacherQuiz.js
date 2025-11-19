import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import '../css/TeacherQuiz.css';

const socket = io('http://localhost:5000');

const TeacherQuiz = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    duration: 300,
    maxAttempts: 1,
    questions: [{ questionText: '', questionType: 'multiple-choice', options: ['', '', '', ''], correctOption: 0 }],
    department,
    year,
  });
  const [message, setMessage] = useState({ text: '', type: '' });
  const [leaderboard, setLeaderboard] = useState([]);
  const [questionAnalytics, setQuestionAnalytics] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('create');
  const [expandedQuestion, setExpandedQuestion] = useState(null);
  const [teacherData, setTeacherData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeAnalyticsTab, setActiveAnalyticsTab] = useState('leaderboard');

  useEffect(() => {
    const fetchTeacherData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          console.error('No token found in localStorage');
          navigate('/login');
          return;
        }
        const response = await axios.get('http://localhost:5000/api/teacher', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setTeacherData(response.data);
      } catch (error) {
        console.error('Error fetching teacher data:', error.response?.data || error.message);
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
      }
    };

    const fetchQuizzes = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');
        const response = await axios.get(`http://localhost:5000/api/quiz?department=${department}&year=${year}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setQuizzes(response.data);
        setMessage({ text: '', type: '' });
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
        setMessage({ 
          text: error.response?.data?.message || 'Failed to fetch quizzes', 
          type: 'error' 
        });
      } finally {
        setLoading(false);
      }
    };

    fetchTeacherData();
    fetchQuizzes();

    socket.on('quizUpdate', ({ quizId, isLive, deleted, showResults }) => {
      if (deleted) {
        setQuizzes((prev) => prev.filter((q) => q._id !== quizId));
      } else {
        setQuizzes((prev) =>
          prev.map((q) => (q._id === quizId ? { ...q, isLive, showResults } : q))
        );
      }
    });

    return () => socket.off('quizUpdate');
  }, [navigate, department, year]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleInputChange = (e, questionIndex, optionIndex = null) => {
    const { name, value } = e.target;
    const newFormData = { ...formData };

    if (name === 'title' || name === 'description') {
      newFormData[name] = value;
    } else if (name === 'duration') {
      newFormData.duration = parseInt(value) || 300;
    } else if (name === 'maxAttempts') {
      newFormData.maxAttempts = parseInt(value) || 1;
    } else if (name === 'questionText') {
      newFormData.questions[questionIndex].questionText = value;
    } else if (name === 'questionType') {
      newFormData.questions[questionIndex].questionType = value;
      if (value === 'true-false') {
        newFormData.questions[questionIndex].options = [];
      } else {
        newFormData.questions[questionIndex].options = ['', '', '', ''];
        newFormData.questions[questionIndex].correctOption = 0;
      }
    } else if (name === 'option' && optionIndex !== null) {
      newFormData.questions[questionIndex].options[optionIndex] = value;
    } else if (name === 'correctOption') {
      newFormData.questions[questionIndex].correctOption = parseInt(value);
    }

    setFormData(newFormData);
  };

  const addQuestion = () => {
    setFormData({
      ...formData,
      questions: [
        ...formData.questions,
        { questionText: '', questionType: 'multiple-choice', options: ['', '', '', ''], correctOption: 0 },
      ],
    });
  };

  const removeQuestion = (index) => {
    if (formData.questions.length <= 1) return;
    const newQuestions = [...formData.questions];
    newQuestions.splice(index, 1);
    setFormData({ ...formData, questions: newQuestions });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.title) {
      setMessage({ text: 'Quiz title is required.', type: 'error' });
      return;
    }
    const isValid = formData.questions.every((q) => {
      if (!q.questionText) return false;
      if (q.questionType === 'multiple-choice') {
        return q.options.every((opt) => opt) && q.correctOption !== null;
      }
      return true;
    });

    if (!isValid) {
      setMessage({ 
        text: 'All questions and options must be filled, and correct answers must be selected.', 
        type: 'error' 
      });
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const quizData = { ...formData };
      const response = await axios.post('http://localhost:5000/api/quiz/create', quizData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setQuizzes([...quizzes, response.data.quiz]);
      setFormData({
        title: '',
        description: '',
        duration: 300,
        maxAttempts: 1,
        questions: [{ questionText: '', questionType: 'multiple-choice', options: ['', '', '', ''], correctOption: 0 }],
        department,
        year,
      });
      setMessage({ text: response.data.message, type: 'success' });
      setActiveTab('manage');
    } catch (error) {
      setMessage({ 
        text: error.response?.data?.message || 'Failed to create quiz', 
        type: 'error' 
      });
    }
  };

  const toggleLiveStatus = async (quizId, isLive) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `http://localhost:5000/api/quiz/toggle-live/${quizId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage({ text: response.data.message, type: 'success' });
    } catch (error) {
      setMessage({ 
        text: error.response?.data?.message || 'Failed to toggle live status', 
        type: 'error' 
      });
    }
  };

  const toggleResults = async (quizId, showResults) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `http://localhost:5000/api/quiz/toggle-results/${quizId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage({ text: response.data.message, type: 'success' });
    } catch (error) {
      setMessage({ 
        text: error.response?.data?.message || 'Failed to toggle results visibility', 
        type: 'error' 
      });
    }
  };

  const deleteQuiz = async (quizId) => {
    if (!window.confirm('Are you sure you want to delete this quiz?')) return;
    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(`http://localhost:5000/api/quiz/${quizId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMessage({ text: response.data.message, type: 'success' });
      setQuizzes(quizzes.filter(q => q._id !== quizId));
      if (selectedQuizId === quizId) {
        setSelectedQuizId(null);
      }
    } catch (error) {
      setMessage({ 
        text: error.response?.data?.message || 'Failed to delete quiz', 
        type: 'error' 
      });
    }
  };

  const viewLeaderboard = async (quizId) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`http://localhost:5000/api/quiz/leaderboard/${quizId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setLeaderboard(response.data.results);
      setQuestionAnalytics(response.data.questionAnalytics);
      setSelectedQuizId(quizId);
      setActiveAnalyticsTab('leaderboard');
      setMessage({ text: '', type: '' });
    } catch (error) {
      setMessage({ 
        text: error.response?.data?.message || 'Failed to fetch leaderboard', 
        type: 'error' 
      });
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const toggleQuestionExpansion = (index) => {
    setExpandedQuestion(expandedQuestion === index ? null : index);
  };

  const renderMedal = (position) => {
    switch(position) {
      case 1: return <i className="fas fa-trophy gold"></i>;
      case 2: return <i className="fas fa-trophy silver"></i>;
      case 3: return <i className="fas fa-trophy bronze"></i>;
      default: return position;
    }
  };

  const renderPerformanceBadge = (score, total) => {
    const percentage = (score / total) * 100;
    if (percentage >= 90) return <span className="badge excellent">Excellent</span>;
    if (percentage >= 70) return <span className="badge good">Good</span>;
    if (percentage >= 50) return <span className="badge average">Average</span>;
    return <span className="badge poor">Needs Improvement</span>;
  };

  const renderAnalyticsTabs = () => (
    <div className="analytics-tabs">
      <button 
        className={`analytics-tab ${activeAnalyticsTab === 'leaderboard' ? 'active' : ''}`}
        onClick={() => setActiveAnalyticsTab('leaderboard')}
      >
        <i className="fas fa-list-ol"></i> Leaderboard
      </button>
      <button 
        className={`analytics-tab ${activeAnalyticsTab === 'questions' ? 'active' : ''}`}
        onClick={() => setActiveAnalyticsTab('questions')}
      >
        <i className="fas fa-chart-pie"></i> Question Analysis
      </button>
      <button 
        className={`analytics-tab ${activeAnalyticsTab === 'insights' ? 'active' : ''}`}
        onClick={() => setActiveAnalyticsTab('insights')}
      >
        <i className="fas fa-lightbulb"></i> Insights
      </button>
    </div>
  );

  const renderLeaderboard = () => {
    if (leaderboard.length === 0) {
      return <div className="empty-analytics">
        <i className="fas fa-chart-line"></i>
        <p>No results available yet.</p>
      </div>;
    }

    const totalQuestions = leaderboard[0]?.totalQuestions || 1;

    return (
      <div className="leaderboard-container">
        <div className="leaderboard-header">
          <h3>Top Performers</h3>
          <div className="stats-summary">
            <div className="stat-item">
              <span className="stat-value">{leaderboard.length}</span>
              <span className="stat-label">Participants</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">
                {Math.max(...leaderboard.map(item => item.score))}/{totalQuestions}
              </span>
              <span className="stat-label">Top Score</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">
                {(leaderboard.reduce((sum, item) => sum + item.score, 0) / leaderboard.length).toFixed(1)}/{totalQuestions}
              </span>
              <span className="stat-label">Average</span>
            </div>
          </div>
        </div>

        <div className="leaderboard-content">
          <div className="top-performers">
            {leaderboard.slice(0, 3).map((student, index) => (
              <div key={student._id} className={`top-performer top-${index + 1}`}>
                <div className="medal-circle">{renderMedal(index + 1)}</div>
                <div className="student-avatar">
                  {student.student.profilePic ? (
                    <img src={student.student.profilePic} alt={student.student.name} />
                  ) : (
                    <i className="fas fa-user-graduate"></i>
                  )}
                </div>
                <div className="student-info">
                  <h4>{student.student.name}</h4>
                  <p>{student.score}/{totalQuestions} points</p>
                  {renderPerformanceBadge(student.score, totalQuestions)}
                </div>
                <div className="attempt-info">
                  <span>Attempt #{student.attemptNumber}</span>
                  <span>{new Date(student.completedAt).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="full-leaderboard">
            <h4>Full Results</h4>
            <div className="table-container">
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Student</th>
                    <th>Score</th>
                    <th>Performance</th>
                    <th>Attempt</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.slice(3).map((student, index) => (
                    <tr key={student._id}>
                      <td>{index + 4}</td>
                      <td className="student-cell">
                        {student.student.profilePic ? (
                          <img src={student.student.profilePic} alt={student.student.name} className="table-avatar" />
                        ) : (
                          <i className="fas fa-user table-avatar-icon"></i>
                        )}
                        {student.student.name}
                      </td>
                      <td>
                        <div className="score-bar">
                          <div 
                            className="score-fill" 
                            style={{ width: `${(student.score / totalQuestions) * 100}%` }}
                          ></div>
                          <span>{student.score}/{totalQuestions}</span>
                        </div>
                      </td>
                      <td>{renderPerformanceBadge(student.score, totalQuestions)}</td>
                      <td>#{student.attemptNumber}</td>
                      <td>{new Date(student.completedAt).toLocaleTimeString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderQuestionAnalytics = () => {
  if (!questionAnalytics || questionAnalytics.length === 0) {
    return <div className="empty-analytics">
      <i className="fas fa-question-circle"></i>
      <p>No question analytics available yet.</p>
    </div>;
  }

  return (
    <div className="question-analytics-container">
      <div className="questions-overview">
        <h3>Questions Performance Overview</h3>
        <div className="questions-summary">
          {questionAnalytics.map((question, index) => (
            <div key={index} className="question-summary-item">
              <div className="question-number">Q{index + 1}</div>
              <div className="question-performance">
                <div className="performance-bar">
                  <div 
                    className="correct-bar" 
                    style={{ width: `${question.correctPercentage?.toFixed(1) || 0}%` }}
                  ></div>
                  <div 
                    className="incorrect-bar" 
                    style={{ width: `${(100 - (question.correctPercentage || 0)).toFixed(1)}%` }}
                  ></div>
                </div>
                <div className="performance-stats">
                  <span className="correct-stat">{question.correctCount || 0} correct</span>
                  <span className="incorrect-stat">{question.incorrectCount || 0} incorrect</span>
                  <span className="percentage-stat">{question.correctPercentage?.toFixed(1) || 0}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="detailed-questions-analysis">
        <h3>Detailed Analysis</h3>
        <div className="questions-grid">
          {questionAnalytics.map((question, index) => (
            <div key={index} className="question-card">
              <div className="question-header">
                <h4>Question {index + 1}</h4>
                <div className={`difficulty-tag ${
                  (question.correctPercentage || 0) >= 70 ? 'easy' : 
                  (question.correctPercentage || 0) >= 40 ? 'medium' : 'hard'
                }`}>
                  {(question.correctPercentage || 0) >= 70 ? 'Easy' : 
                   (question.correctPercentage || 0) >= 40 ? 'Medium' : 'Hard'}
                </div>
              </div>
              <p className="question-text">{question.questionText || 'No question text'}</p>
              <div className="question-stats">
                <div className="stat-item">
                  <div className="stat-value">{(question.correctPercentage || 0).toFixed(1)}%</div>
                  <div className="stat-label">Correct</div>
                </div>
                <div className="stat-item">
                  <div className="stat-value">{(100 - (question.correctPercentage || 0)).toFixed(1)}%</div>
                  <div className="stat-label">Incorrect</div>
                </div>
                <div className="stat-item">
                  <div className="stat-value">{((question.correctCount || 0) + (question.incorrectCount || 0))}</div>
                  <div className="stat-label">Responses</div>
                </div>
              </div>
              {question.options && (
                <div className="options-analysis">
                  <h5>Options Distribution</h5>
                  <div className="options-bars">
                    {question.options.map((option, optIndex) => (
                      <div key={optIndex} className="option-bar">
                        <div className="option-label">
                          <span>{String.fromCharCode(65 + optIndex)}</span>
                          <span>{option || 'No option text'}</span>
                          {question.correctOption === optIndex && (
                            <span className="correct-indicator"><i className="fas fa-check"></i></span>
                          )}
                        </div>
                        <div className="option-bar-container">
                          <div 
                            className="option-bar-fill" 
                            style={{ width: `${question.optionSelectionPercentage?.[optIndex] || 0}%` }}
                          >
                            <span>{question.optionSelectionPercentage?.[optIndex] || 0}%</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

  const renderInsights = () => {
    if (questionAnalytics.length === 0 || leaderboard.length === 0) {
      return <div className="empty-analytics">
        <i className="fas fa-lightbulb"></i>
        <p>No insights available yet.</p>
      </div>;
    }

    const totalQuestions = questionAnalytics.length;
    const totalParticipants = leaderboard.length;
    const averageScore = leaderboard.reduce((sum, item) => sum + item.score, 0) / totalParticipants;
    const easiestQuestion = [...questionAnalytics].sort((a, b) => b.correctPercentage - a.correctPercentage)[0];
    const hardestQuestion = [...questionAnalytics].sort((a, b) => a.correctPercentage - b.correctPercentage)[0];

    return (
      <div className="insights-container">
        <h3>Quiz Insights</h3>
        
        <div className="key-metrics">
          <div className="metric-card">
            <div className="metric-value">{totalParticipants}</div>
            <div className="metric-label">Total Participants</div>
          </div>
          <div className="metric-card">
            <div className="metric-value">{averageScore.toFixed(1)}/{totalQuestions}</div>
            <div className="metric-label">Average Score</div>
          </div>
          <div className="metric-card">
            <div className="metric-value">{Math.max(...leaderboard.map(item => item.score))}/{totalQuestions}</div>
            <div className="metric-label">Highest Score</div>
          </div>
          <div className="metric-card">
            <div className="metric-value">{Math.min(...leaderboard.map(item => item.score))}/{totalQuestions}</div>
            <div className="metric-label">Lowest Score</div>
          </div>
        </div>

        <div className="insights-section">
          <div className="insight-card">
            <h4>Easiest Question</h4>
            <p className="question-text">
              Q{questionAnalytics.findIndex(q => q._id === easiestQuestion._id) + 1}: {easiestQuestion.questionText}
            </p>
            <div className="performance-indicator">
              <span className="percentage">{easiestQuestion.correctPercentage.toFixed(1)}%</span>
              <span className="label">correct answers</span>
            </div>
          </div>

          <div className="insight-card">
            <h4>Hardest Question</h4>
            <p className="question-text">
              Q{questionAnalytics.findIndex(q => q._id === hardestQuestion._id) + 1}: {hardestQuestion.questionText}
            </p>
            <div className="performance-indicator">
              <span className="percentage">{hardestQuestion.correctPercentage.toFixed(1)}%</span>
              <span className="label">correct answers</span>
            </div>
          </div>
        </div>

        <div className="distribution-chart">
          <h4>Score Distribution</h4>
          <div className="chart-container">
            <div className="chart-placeholder">
              <p>Score distribution chart would appear here</p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="student-dashboard">
      <header className="dashboard-header">
        <div className="header-container">
          <div className="brand">
            <i className="fas fa-graduation-cap brand-icon"></i>
            <h1>EduConnect</h1>
          </div>
          
          <nav className="main-nav">
            <ul>
              <li><Link to={`/teacher-dashboard/${department}/${year}`} className="nav-link">
                <i className="fas fa-home nav-icon"></i>
                <span className="nav-text">Dashboard</span>
              </Link>
              </li>
              <li><Link to="/about" className="nav-link">
                <i className="fas fa-info-circle nav-icon"></i>
                <span className="nav-text">About</span>
              </Link></li>
              <li><Link to="/contact" className="nav-link">
                <i className="fas fa-envelope nav-icon"></i>
                <span className="nav-text">Contact</span>
              </Link></li>
              <li><Link to={`/teacher/doubts/${department}/${year}`} className="nav-link">
                <i className="fas fa-question-circle nav-icon"></i>
                <span className="nav-text">Doubts</span>
              </Link></li>
              <li><Link to={`/teacher/quizzes/${department}/${year}`} className="nav-link active">
                <i className="fas fa-question-circle nav-icon"></i>
                <span className="nav-text">Quizzes</span>
              </Link></li>
            </ul>
          </nav>
          
          <div className="user-menu">
            <div className="user-profile" onClick={() => setDropdownOpen(!dropdownOpen)}>
              <div className="avatar">
                {teacherData?.profilePic ? (
                  <img src={teacherData.profilePic} alt="Profile" />
                ) : (
                  <i className="fas fa-user-tie"></i>
                )}
              </div>
              <span className="username">{teacherData?.name || 'Professor'}</span>
              <i className={`fas fa-chevron-${dropdownOpen ? 'up' : 'down'}`}></i>
              
              {dropdownOpen && (
                <div className="dropdown-menu">
                  <Link to={`/profile/${department}/${year}`} className="dropdown-item">
                    <i className="fas fa-user-circle"></i> Profile
                  </Link>
                  <Link to="/settings" className="dropdown-item">
                    <i className="fas fa-cog"></i> Settings
                  </Link>
                  <div className="dropdown-item" onClick={handleLogout}>
                    <i className="fas fa-sign-out-alt"></i> Logout
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="welcome-section">
          <div className="welcome-content">
            <h2>
              <i className="fas fa-question-circle"></i> Quiz Management
            </h2>
            <p className="department-info">
              <span className="info-badge">
                <i className="fas fa-building"></i> {department}
              </span>
              <span className="info-badge">
                <i className="fas fa-calendar-alt"></i> Year {year}
              </span>
            </p>
          </div>
        </div>

        {message.text && (
          <div className={`message ${message.type === 'success' ? 'success' : 'error'}`}>
            {message.text}
            <button onClick={() => setMessage({ text: '', type: '' })}>×</button>
          </div>
        )}

        <div className="tabs">
          <button 
            className={`tab-button ${activeTab === 'create' ? 'active' : ''}`}
            onClick={() => setActiveTab('create')}
          >
            Create Quiz
          </button>
          <button 
            className={`tab-button ${activeTab === 'manage' ? 'active' : ''}`}
            onClick={() => setActiveTab('manage')}
          >
            Manage Quizzes
          </button>
        </div>

        {activeTab === 'create' ? (
          <form onSubmit={handleSubmit} className="quiz-form">
            <div className="form-section">
              <h2 className="section-title">Quiz Details</h2>
              <div className="form-row">
                <div className="form-group">
                  <label>Title*</label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={(e) => handleInputChange(e)}
                    placeholder="Enter quiz title"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={(e) => handleInputChange(e)}
                    placeholder="Enter quiz description"
                    rows="3"
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Duration (minutes)*</label>
                  <input
                    type="number"
                    name="duration"
                    value={formData.duration / 60}
                    onChange={(e) => handleInputChange({ 
                      target: { 
                        name: 'duration', 
                        value: (parseInt(e.target.value) || 5) * 60 
                      } 
                    })}
                    min="1"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Max Attempts*</label>
                  <input
                    type="number"
                    name="maxAttempts"
                    value={formData.maxAttempts}
                    onChange={(e) => handleInputChange(e)}
                    min="1"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="form-section">
              <h2 className="section-title">Questions</h2>
              {formData.questions.map((question, qIndex) => (
                <div key={qIndex} className="question-card">
                  <div className="question-header" onClick={() => toggleQuestionExpansion(qIndex)}>
                    <h3>Question {qIndex + 1}</h3>
                    <button 
                      type="button" 
                      className="remove-question-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeQuestion(qIndex);
                      }}
                      disabled={formData.questions.length <= 1}
                    >
                      ×
                    </button>
                  </div>
                  <div className={`question-content ${expandedQuestion === qIndex ? 'expanded' : ''}`}>
                    <div className="form-group">
                      <label>Question Text*</label>
                      <textarea
                        name="questionText"
                        value={question.questionText}
                        onChange={(e) => handleInputChange(e, qIndex)}
                        placeholder="Enter your question"
                        required
                        rows="3"
                      />
                    </div>
                    <div className="form-group">
                      <label>Question Type*</label>
                      <select
                        name="questionType"
                        value={question.questionType}
                        onChange={(e) => handleInputChange(e, qIndex)}
                      >
                        <option value="multiple-choice">Multiple Choice</option>
                        <option value="true-false">True/False</option>
                      </select>
                    </div>
                    {question.questionType === 'multiple-choice' ? (
                      <>
                        <div className="options-container">
                          <label>Options*</label>
                          {question.options.map((option, oIndex) => (
                            <div key={oIndex} className="option-group">
                              <input
                                type="text"
                                name="option"
                                value={option}
                                onChange={(e) => handleInputChange(e, qIndex, oIndex)}
                                placeholder={`Option ${oIndex + 1}`}
                                required
                              />
                              <label className="correct-option-label">
                                <input
                                  type="radio"
                                  name="correctOption"
                                  checked={question.correctOption === oIndex}
                                  onChange={() => handleInputChange({ 
                                    target: { 
                                      name: 'correctOption', 
                                      value: oIndex 
                                    } 
                                  }, qIndex)}
                                />
                                Correct
                              </label>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="true-false-container">
                        <label>Correct Answer*</label>
                        <div className="true-false-options">
                          <label className="true-false-option">
                            <input
                              type="radio"
                              name="correctOption"
                              checked={question.correctOption === 0}
                              onChange={() => handleInputChange({ 
                                target: { 
                                  name: 'correctOption', 
                                  value: 0 
                                } 
                              }, qIndex)}
                            />
                            True
                          </label>
                          <label className="true-false-option">
                            <input
                              type="radio"
                              name="correctOption"
                              checked={question.correctOption === 1}
                              onChange={() => handleInputChange({ 
                                target: { 
                                  name: 'correctOption', 
                                  value: 1 
                                } 
                              }, qIndex)}
                            />
                            False
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <button 
                type="button" 
                className="add-question-btn"
                onClick={addQuestion}
              >
                + Add Question
              </button>
            </div>
            <div className="form-actions">
              <button type="submit" className="submit-btn">
                Create Quiz
              </button>
            </div>
          </form>
        ) : (
          <div className="quiz-management">
            {loading ? (
              <div className="loading-spinner">
                <div className="spinner"></div>
                <p>Loading quizzes...</p>
              </div>
            ) : quizzes.length === 0 ? (
              <div className="empty-state">
                <i className="fas fa-clipboard-list empty-icon"></i>
                <p>No quizzes created yet.</p>
                <button 
                  className="create-first-quiz-btn"
                  onClick={() => setActiveTab('create')}
                >
                  Create Your First Quiz
                </button>
              </div>
            ) : (
              <>
                <div className="quiz-grid-container">
                  <div className="quiz-grid">
                    {quizzes.map((quiz) => (
                      <div key={quiz._id} className="quiz-card">
                        <div className="quiz-card-header">
                          <h3>{quiz.title}</h3>
                          <span className={`quiz-status ${quiz.isLive ? 'live' : 'draft'}`}>
                            {quiz.isLive ? (
                              <>
                                <span className="pulse-dot"></span> Live
                              </>
                            ) : 'Draft'}
                          </span>
                        </div>
                        <div className="quiz-card-body">
                          <p className="quiz-description">
                            {quiz.description || 'No description provided'}
                          </p>
                          <div className="quiz-meta">
                            <div className="meta-item">
                              <i className="fas fa-question-circle"></i>
                              <span>{quiz.questions.length} Questions</span>
                            </div>
                            <div className="meta-item">
                              <i className="fas fa-clock"></i>
                              <span>{formatTime(quiz.duration)}</span>
                            </div>
                            <div className="meta-item">
                              <i className="fas fa-redo"></i>
                              <span>{quiz.maxAttempts} Attempt{quiz.maxAttempts !== 1 ? 's' : ''}</span>
                            </div>
                          </div>
                          <div className="quiz-date">
                            <i className="fas fa-calendar-alt"></i>
                            <span>{new Date(quiz.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="quiz-card-actions">
                          <button 
                            className={`action-btn ${quiz.isLive ? 'stop-btn' : 'start-btn'}`}
                            onClick={() => toggleLiveStatus(quiz._id, quiz.isLive)}
                          >
                            <i className={`fas ${quiz.isLive ? 'fa-stop' : 'fa-play'}`}></i>
                            {quiz.isLive ? 'End Quiz' : 'Start Quiz'}
                          </button>
                          <button 
                            className={`action-btn ${quiz.showResults ? 'hide-results-btn' : 'show-results-btn'}`}
                            onClick={() => toggleResults(quiz._id, quiz.showResults)}
                          >
                            <i className={`fas ${quiz.showResults ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                            {quiz.showResults ? 'Hide Results' : 'Show Results'}
                          </button>
                          <button 
                            className="action-btn analytics-btn"
                            onClick={() => viewLeaderboard(quiz._id)}
                          >
                            <i className="fas fa-chart-bar"></i>
                            Analytics
                          </button>
                          <button 
                            className="action-btn delete-btn"
                            onClick={() => deleteQuiz(quiz._id)}
                          >
                            <i className="fas fa-trash"></i>
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedQuizId && (
                  <div className="analytics-panel">
                    <div className="analytics-header">
                      <h2>
                        <i className="fas fa-chart-line"></i> Quiz Analytics
                      </h2>
                      <button 
                        className="close-analytics-btn"
                        onClick={() => setSelectedQuizId(null)}
                      >
                        ×
                      </button>
                    </div>
                    
                    {renderAnalyticsTabs()}
                    
                    {loading ? (
                      <div className="loading-spinner">
                        <div className="spinner"></div>
                        <p>Loading analytics...</p>
                      </div>
                    ) : (
                      <>
                        {activeAnalyticsTab === 'leaderboard' && renderLeaderboard()}
                        {activeAnalyticsTab === 'questions' && renderQuestionAnalytics()}
                        {activeAnalyticsTab === 'insights' && renderInsights()}
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      <footer className="dashboard-footer">
        <p>
          <i className="fas fa-copyright"></i> {new Date().getFullYear()} EduConnect. All rights reserved.
        </p>
        <div className="footer-links">
          <Link to="/privacy"><i className="fas fa-shield-alt"></i> Privacy Policy</Link>
          <Link to="/terms"><i className="fas fa-file-contract"></i> Terms of Service</Link>
          <Link to="/help"><i className="fas fa-question-circle"></i> Help Center</Link>
        </div>
      </footer>
    </div>
  );
};

export default TeacherQuiz;