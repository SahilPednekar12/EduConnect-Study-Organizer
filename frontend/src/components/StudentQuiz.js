import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import '../css/StudentQuiz.css';

const socket = io('http://localhost:5000');

const StudentQuiz = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [studentData, setStudentData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [quizzes, setQuizzes] = useState([]);
  const [completedQuizzes, setCompletedQuizzes] = useState([]);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [trueFalseAnswers, setTrueFalseAnswers] = useState([]);
  const [timeLeft, setTimeLeft] = useState(null);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('available');
  const [leaderboard, setLeaderboard] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('score'); // 'score' or 'attempt'

  useEffect(() => {
    const fetchStudentData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          console.error('No token found in localStorage');
          navigate('/login');
          return;
        }
        const response = await axios.get('http://localhost:5000/api/student', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStudentData(response.data);
      } catch (error) {
        console.error('Error fetching student data:', error.response?.data || error.message);
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
      }
    };

    const fetchNotifications = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get('http://localhost:5000/api/notification', {
          headers: { Authorization: `Bearer ${token}` },
          params: { department, year },
        });
        const unread = response.data.filter((notif) => !notif.isRead).length;
        setUnreadCount(unread);
      } catch (error) {
        console.error('Failed to fetch notifications:', error);
      }
    };

    const fetchQuizzes = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');
        const [liveResponse, completedResponse] = await Promise.all([
          axios.get(`http://localhost:5000/api/quiz/student?department=${department}&year=${year}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`http://localhost:5000/api/quiz/student/completed?department=${department}&year=${year}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        setQuizzes(liveResponse.data);
        setCompletedQuizzes(completedResponse.data);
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

    fetchStudentData();
    fetchNotifications();
    fetchQuizzes();

    socket.on('quizUpdate', ({ quizId, isLive, deleted, showResults }) => {
      if (deleted) {
        setQuizzes((prev) => prev.filter((q) => q._id !== quizId));
        setCompletedQuizzes((prev) => prev.filter((q) => q.quiz._id !== quizId));
      } else {
        setQuizzes((prev) =>
          prev.map((q) => (q._id === quizId ? { ...q, isLive } : q))
        );
        setCompletedQuizzes((prev) =>
          prev.map((q) =>
            q.quiz._id === quizId ? { ...q, quiz: { ...q.quiz, showResults } } : q
          )
        );
      }
    });

    return () => socket.off('quizUpdate');
  }, [navigate, department, year]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleSubmit = useCallback(async () => {
    if (!selectedQuiz) return;

    const isValid = selectedQuiz.questions.every((question, index) => {
      if (question.questionType === 'multiple-choice') {
        return answers[index] !== null && answers[index] !== undefined;
      } else {
        return trueFalseAnswers[index] !== null && trueFalseAnswers[index] !== undefined;
      }
    });

    if (!isValid) {
      setMessage({ text: 'Please answer all questions before submitting.', type: 'error' });
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `http://localhost:5000/api/quiz/submit/${selectedQuiz._id}`,
        { answers, trueFalseAnswers },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage({ text: response.data.message, type: 'success' });
      setSelectedQuiz(null);
      setAnswers([]);
      setTrueFalseAnswers([]);
      const completedResponse = await axios.get(`http://localhost:5000/api/quiz/student/completed?department=${department}&year=${year}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCompletedQuizzes(completedResponse.data);
    } catch (error) {
      setMessage({ 
        text: error.response?.data?.message || 'Failed to submit quiz', 
        type: 'error' 
      });
    }
  }, [answers, trueFalseAnswers, selectedQuiz, department, year]);

  useEffect(() => {
    let timer;
    if (selectedQuiz && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleSubmit();
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [selectedQuiz, timeLeft, handleSubmit]);

  const startQuiz = (quiz) => {
    setSelectedQuiz(quiz);
    setAnswers(new Array(quiz.questions.length).fill(null));
    setTrueFalseAnswers(new Array(quiz.questions.length).fill(null));
    setTimeLeft(quiz.duration);
    setMessage({ text: '', type: '' });
  };

  const handleAnswerChange = (index, value, isTrueFalse) => {
    if (isTrueFalse) {
      const newTrueFalseAnswers = [...trueFalseAnswers];
      newTrueFalseAnswers[index] = value === 'true';
      setTrueFalseAnswers(newTrueFalseAnswers);
    } else {
      const newAnswers = [...answers];
      newAnswers[index] = parseInt(value);
      setAnswers(newAnswers);
    }
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleBackToQuizzes = () => {
    setSelectedQuiz(null);
    setAnswers([]);
    setTrueFalseAnswers([]);
    setSelectedQuizId(null);
    setSearchTerm('');
    setSortBy('score');
  };

  const viewLeaderboard = async (quizId) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`http://localhost:5000/api/quiz/leaderboard/${quizId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setLeaderboard(response.data.results);
      setSelectedQuizId(quizId);
      setActiveTab('leaderboard');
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
    return <span className="badge fair">Fair</span>;
  };

  const formatDate = (dateString) => {
    if (!dateString || isNaN(new Date(dateString).getTime())) {
      return '';
    }
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
  };

  const handleSort = (criteria) => {
    setSortBy(criteria);
  };

  const filteredAndSortedLeaderboard = () => {
    let filtered = leaderboard.filter((student) =>
      student.student.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return filtered.sort((a, b) => {
      if (sortBy === 'score') {
        return b.score - a.score || a.attemptNumber - b.attemptNumber;
      } else {
        return a.attemptNumber - b.attemptNumber || b.score - a.score;
      }
    });
  };

  const renderLeaderboard = () => {
    const sortedLeaderboard = filteredAndSortedLeaderboard();

    if (sortedLeaderboard.length === 0) {
      return <div className="empty-analytics">
        <i className="fas fa-chart-line"></i>
        <p>{searchTerm ? 'No students match your search.' : 'No results available yet.'}</p>
      </div>;
    }

    const totalQuestions = sortedLeaderboard[0]?.totalQuestions || 1;

    return (
      <div className="leaderboard-container">
        <div className="leaderboard-header">
          <h3>Top Performers</h3>
          <div className="leaderboard-controls">
            <input
              type="text"
              placeholder="Search by student name..."
              value={searchTerm}
              onChange={handleSearch}
              className="leaderboard-search"
            />
            <div className="sort-buttons">
              <button
                className={`sort-btn ${sortBy === 'score' ? 'active' : ''}`}
                onClick={() => handleSort('score')}
              >
                Sort by Score
              </button>
              <button
                className={`sort-btn ${sortBy === 'attempt' ? 'active' : ''}`}
                onClick={() => handleSort('attempt')}
              >
                Sort by Attempt
              </button>
            </div>
          </div>
          <div className="stats-summary">
            <div className="stat-item">
              <span className="stat-value">{sortedLeaderboard.length}</span>
              <span className="stat-label">Participants</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">
                {Math.max(...sortedLeaderboard.map(item => item.score))}/{totalQuestions}
              </span>
              <span className="stat-label">Top Score</span>
            </div>
          </div>
        </div>

        <div className="leaderboard-content">
          <div className="top-performers">
            {sortedLeaderboard.slice(0, 3).map((student, index) => (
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
                  <h4>
                    <span className="rank-badge">{index + 1}</span> {student.student.name}
                  </h4>
                  <p>{student.score}/{totalQuestions} points</p>
                  {renderPerformanceBadge(student.score, totalQuestions)}
                </div>
                <div className="attempt-info">
                  <span>Attempt #{student.attemptNumber}</span>
                  {formatDate(student.completedAt) && (
                    <span>{formatDate(student.completedAt)}</span>
                  )}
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
                  </tr>
                </thead>
                <tbody>
                  {sortedLeaderboard.slice(3).map((student, index) => (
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
              <li><Link to={`/student-dashboard/${department}/${year}`} className="nav-link">
                <i className="fas fa-home nav-icon"></i>
                <span className="nav-text">Dashboard</span>
              </Link></li>
              <li>
                <Link to={`/notifications/${department}/${year}`} className="nav-link notification-link">
                  <i className="fas fa-bell"></i>
                  {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
                  <span className="nav-text">Notifications</span>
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
              <li><Link to={`/student/quiz/${department}/${year}`} className="nav-link active">
                <i className="fas fa-question-circle nav-icon"></i>
                <span className="nav-text">Quizzes</span>
              </Link></li>
            </ul>
          </nav>
          
          <div className="user-menu">
            <div className="user-profile" onClick={() => setDropdownOpen(!dropdownOpen)}>
              <div className="avatar">
                {studentData?.profilePic ? (
                  <img src={studentData.profilePic} alt="Profile" />
                ) : (
                  <i className="fas fa-user-graduate"></i>
                )}
              </div>
              <span className="username">{studentData?.name || 'Student'}</span>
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
              <i className="fas fa-question-circle"></i> Quiz Portal
            </h2>
            <p className="department-info">
              <span className="info-badge">
                <i className="fas fa-building"></i> {department}
              </span>
              <span className="info-badge">
                <i className="fas fa-calendar-alt"></i> Year {year}
              </span>
              {studentData?.rollNumber && (
                <span className="info-badge">
                  <i className="fas fa-id-card"></i> {studentData.rollNumber}
                </span>
              )}
            </p>
          </div>
        </div>

        {message.text && (
          <div className={`message ${message.type}`}>
            {message.text}
            <button onClick={() => setMessage({ text: '', type: '' })}>×</button>
          </div>
        )}

        {loading ? (
          <div className="loading-spinner">
            <div className="spinner"></div>
            <p>Loading quizzes...</p>
          </div>
        ) : !selectedQuiz && !selectedQuizId ? (
          <div className="quiz-lists-container">
            <div className="tabs">
              <button 
                className={`tab-button ${activeTab === 'available' ? 'active' : ''}`}
                onClick={() => setActiveTab('available')}
              >
                Available Quizzes
              </button>
              <button 
                className={`tab-button ${activeTab === 'completed' ? 'active' : ''}`}
                onClick={() => setActiveTab('completed')}
              >
                Completed Quizzes
              </button>
              <button 
                className={`tab-button ${activeTab === 'leaderboard' ? 'active' : ''}`}
                onClick={() => setActiveTab('leaderboard')}
              >
                Leaderboard
              </button>
            </div>

            {activeTab === 'available' && (
              <section className="live-quizzes-section">
                <h2 className="section-title">
                  <i className="icon icon-live"></i> Available Quizzes
                </h2>
                {quizzes.length === 0 ? (
                  <div className="empty-state">
                    <i className="icon icon-empty"></i>
                    <p>No live quizzes available at the moment.</p>
                  </div>
                ) : (
                  <div className="quiz-grid">
                    {quizzes.map((quiz) => (
                      <div key={quiz._id} className="quiz-card">
                        <div className="quiz-card-header">
                          <h3>{quiz.title}</h3>
                          <span className="quiz-status live">Live</span>
                        </div>
                        <div className="quiz-card-body">
                          <div className="quiz-meta">
                            <span><i className="icon icon-questions"></i> {quiz.questions.length} Questions</span>
                            <span><i className="icon icon-time"></i> {formatTime(quiz.duration)}</span>
                            <span><i className="icon icon-attempts"></i> {quiz.maxAttempts} Attempts</span>
                          </div>
                          <p className="quiz-description">
                            {quiz.description || 'No description provided'}
                          </p>
                          <div className="quiz-card-footer">
                            <span className="quiz-date">
                              <i className="icon icon-calendar"></i> {new Date(quiz.createdAt).toLocaleDateString()}
                            </span>
                            <button 
                              className="start-quiz-btn"
                              onClick={() => startQuiz(quiz)}
                            >
                              Start Quiz <i className="icon icon-play"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'completed' && (
              <section className="completed-quizzes-section">
                <h2 className="section-title">
                  <i className="icon icon-completed"></i> Completed Quizzes
                </h2>
                {completedQuizzes.length === 0 ? (
                  <div className="empty-state">
                    <i className="icon icon-empty"></i>
                    <p>You haven't completed any quizzes yet.</p>
                  </div>
                ) : (
                  <div className="completed-quiz-list">
                    {completedQuizzes.map((completed) => (
                      <div key={`${completed.quiz._id}-${completed.attemptNumber}`} className="completed-quiz-card">
                        <div className="completed-quiz-header">
                          <h3>{completed.quiz.title}</h3>
                          <span className="attempt-number">Attempt #{completed.attemptNumber}</span>
                        </div>
                        <div className="completed-quiz-meta">
                          <span><i className="icon icon-calendar"></i> Submitted: {formatDate(completed.submittedAt)}</span>
                          {completed.quiz.showResults && (
                            <span className={`score-badge ${completed.score >= completed.quiz.questions.length / 2 ? 'good' : 'bad'}`}>
                              Score: {completed.score}/{completed.quiz.questions.length}
                            </span>
                          )}
                        </div>
                        {completed.quiz.showResults ? (
                          <div className="quiz-results">
                            <button 
                              className="toggle-feedback-btn"
                              onClick={(e) => {
                                const feedback = e.currentTarget.nextElementSibling;
                                feedback.style.display = feedback.style.display === 'none' ? 'block' : 'none';
                              }}
                            >
                              View Feedback <i className="icon icon-chevron"></i>
                            </button>
                            <div className="feedback-container" style={{ display: 'none' }}>
                              {completed.feedback.map((fb, index) => (
                                <div key={index} className={`feedback-item ${fb.isCorrect ? 'correct' : 'incorrect'}`}>
                                  <p className="feedback-question">{index + 1}. {fb.questionText}</p>
                                  <div className="feedback-details">
                                    <span className={`status ${fb.isCorrect ? 'correct' : 'incorrect'}`}>
                                      {fb.isCorrect ? '✓ Correct' : '✗ Incorrect'}
                                    </span>
                                    {!fb.isCorrect && (
                                      <span className="correct-answer">Correct answer: {fb.correctAnswer}</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                            <button 
                              className="view-leaderboard-btn"
                              onClick={() => viewLeaderboard(completed.quiz._id)}
                            >
                              View Leaderboard <i className="fas fa-chart-bar"></i>
                            </button>
                          </div>
                        ) : (
                          <div className="results-pending">
                            <i className="icon icon-clock"></i> Results are not yet available
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'leaderboard' && (
              <section className="leaderboard-section">
                <h2 className="section-title">
                  <i className="fas fa-chart-bar"></i> Leaderboard
                </h2>
                {completedQuizzes.filter(quiz => quiz.quiz.showResults).length === 0 ? (
                  <div className="empty-state">
                    <i className="fas fa-chart-line"></i>
                    <p>No leaderboards available yet.</p>
                  </div>
                ) : (
                  <div className="quiz-grid">
                    {completedQuizzes.filter(quiz => quiz.quiz.showResults).map((completed) => (
                      <div key={`${completed.quiz._id}-${completed.attemptNumber}`} className="quiz-card">
                        <div className="quiz-card-header">
                          <h3>{completed.quiz.title}</h3>
                          <span className="attempt-number">Attempt #{completed.attemptNumber}</span>
                        </div>
                        <div className="quiz-card-body">
                          <div className="quiz-meta">
                            <span><i className="icon icon-questions"></i> {completed.quiz.questions.length} Questions</span>
                            <span><i className="icon icon-calendar"></i> {formatDate(completed.quiz.createdAt)}</span>
                          </div>
                          <div className="quiz-card-footer">
                            <button 
                              className="view-leaderboard-btn"
                              onClick={() => viewLeaderboard(completed.quiz._id)}
                            >
                              View Leaderboard <i className="fas fa-chart-bar"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        ) : selectedQuiz ? (
          <div className="quiz-attempt-container">
            <div className="quiz-attempt-header">
              <button className="back-button" onClick={handleBackToQuizzes}>
                <i className="icon icon-arrow-left"></i> Back to Quizzes
              </button>
              <div className="quiz-title-container">
                <h2>{selectedQuiz.title}</h2>
                <div className={`time-remaining ${timeLeft <= 60 ? 'warning' : ''}`}>
                  <i className="icon icon-clock"></i> {formatTime(timeLeft)}
                </div>
              </div>
              <p className="quiz-description">{selectedQuiz.description || 'No description provided'}</p>
            </div>

            <div className="questions-container">
              {selectedQuiz.questions.map((question, index) => (
                <div key={index} className="question-card">
                  <div className="question-header">
                    <span className="question-number">Question {index + 1}</span>
                    <span className="question-type">{question.questionType === 'multiple-choice' ? 'Multiple Choice' : 'True/False'}</span>
                  </div>
                  <p className="question-text">{question.questionText}</p>
                  
                  {question.questionType === 'multiple-choice' ? (
                    <div className="options-container">
                      {question.options.map((option, optIndex) => (
                        <label 
                          key={optIndex} 
                          className={`option ${answers[index] === optIndex ? 'selected' : ''}`}
                        >
                          <input
                            type="radio"
                            name={`question-${index}`}
                            checked={answers[index] === optIndex}
                            onChange={() => handleAnswerChange(index, optIndex, false)}
                            className="option-input"
                          />
                          <span className="option-text">{option}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="true-false-container">
                      <label className={`true-false-option ${trueFalseAnswers[index] === true ? 'selected' : ''}`}>
                        <input
                          type="radio"
                          name={`question-${index}`}
                          checked={trueFalseAnswers[index] === true}
                          onChange={() => handleAnswerChange(index, 'true', true)}
                          className="option-input"
                        />
                        <span className="option-text">True</span>
                      </label>
                      <label className={`true-false-option ${trueFalseAnswers[index] === false ? 'selected' : ''}`}>
                        <input
                          type="radio"
                          name={`question-${index}`}
                          checked={trueFalseAnswers[index] === false}
                          onChange={() => handleAnswerChange(index, 'false', true)}
                          className="option-input"
                        />
                        <span className="option-text">False</span>
                      </label>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="quiz-footer">
              <button 
                className="submit-quiz-btn"
                onClick={handleSubmit}
              >
                Submit Quiz <i className="icon icon-send"></i>
              </button>
            </div>
          </div>
        ) : (
          <div className="analytics-panel">
            <div className="analytics-header">
              <h2>
                <i className="fas fa-chart-line"></i> Quiz Leaderboard
              </h2>
              <button 
                className="close-analytics-btn"
                onClick={() => setSelectedQuizId(null)}
              >
                ×
              </button>
            </div>
            {loading ? (
              <div className="loading-spinner">
                <div className="spinner"></div>
                <p>Loading leaderboard...</p>
              </div>
            ) : (
              renderLeaderboard()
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

export default StudentQuiz;