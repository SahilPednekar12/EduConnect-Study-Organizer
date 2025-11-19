import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import '../css/TeacherProgress.css';
import { FiArrowLeft, FiBarChart2, FiUser, FiBook, FiAward, FiClock, FiCheckCircle, FiXCircle, FiSearch } from 'react-icons/fi';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const TeacherProgress = () => {
  const navigate = useNavigate();
  const { department, year } = useParams();
  const [progress, setProgress] = useState([]);
  const [filteredProgress, setFilteredProgress] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        setIsLoading(true);
        const token = localStorage.getItem('token');
        if (!token) {
          setMessage('No authentication token found. Please log in.');
          navigate('/login');
          return;
        }

        const response = await axios.get(
          `http://localhost:5000/api/progress?department=${department}&year=${year}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        setProgress(response.data);
        setFilteredProgress(response.data);
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/login');
        }
        setMessage(error.response?.data?.message || 'Failed to fetch progress');
      } finally {
        setIsLoading(false);
      }
    };
    fetchProgress();
  }, [navigate, department, year]);

  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredProgress(progress);
    } else {
      const filtered = progress.filter(student =>
        student.student.rollNumber.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredProgress(filtered);
    }
  }, [searchTerm, progress]);

  const chartData = {
    labels: filteredProgress.map((p) => p.student.name),
    datasets: [
      {
        label: 'Average Quiz Score (%)',
        data: filteredProgress.map((p) => p.quizAverageScore),
        backgroundColor: '#4e73df',
        borderColor: '#2e59d9',
        borderWidth: 1,
        borderRadius: 4,
      },
      {
        label: 'Average Assignment Score',
        data: filteredProgress.map((p) => p.assignmentAverageScore),
        backgroundColor: '#1cc88a',
        borderColor: '#17a673',
        borderWidth: 1,
        borderRadius: 4,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          font: {
            size: 14,
            family: "'Nunito', sans-serif"
          },
          padding: 20,
          usePointStyle: true,
        }
      },
      title: {
        display: true,
        text: `Student Performance Overview - ${department} Year ${year}`,
        font: {
          size: 18,
          family: "'Nunito', sans-serif",
          weight: 'bold'
        },
        padding: {
          top: 10,
          bottom: 30
        }
      },
      tooltip: {
        backgroundColor: '#2e59d9',
        titleFont: {
          size: 14,
          weight: 'bold'
        },
        bodyFont: {
          size: 12
        },
        padding: 12,
        usePointStyle: true,
        callbacks: {
          label: function(context) {
            let label = context.dataset.label || '';
            if (label) {
              label += ': ';
            }
            if (context.parsed.y !== null) {
              label += context.dataset.label.includes('Quiz') 
                ? `${context.parsed.y}%` 
                : context.parsed.y;
            }
            return label;
          }
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: 'Score',
          font: {
            size: 14,
            weight: 'bold'
          }
        },
        grid: {
          color: 'rgba(0, 0, 0, 0.05)',
        },
        ticks: {
          stepSize: 10,
          font: {
            size: 12
          }
        }
      },
      x: {
        title: {
          display: true,
          text: 'Students',
          font: {
            size: 14,
            weight: 'bold'
          }
        },
        grid: {
          display: false
        },
        ticks: {
          font: {
            size: 12
          }
        }
      },
    },
  };

  const handleBack = () => {
    navigate(-1);
  };

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
  };

  if (isLoading) {
    return (
      <div className="teacher-progress-container loading">
        <div className="loading-spinner"></div>
        <p>Loading student progress data...</p>
      </div>
    );
  }

  return (
    <div className="teacher-progress-container">
      <div className="header-section">
        <button onClick={handleBack} className="back-button">
          <FiArrowLeft /> Back
        </button>
        <h2>
          <FiBarChart2 /> Student Progress Dashboard
        </h2>
        <div className="department-info">
          <span className="department-badge">
            <FiBook /> {department || 'N/A'}
          </span>
          <span className="year-badge">
            <FiAward /> Year {year || 'N/A'}
          </span>
        </div>
      </div>

      {message && (
        <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      {progress.length > 0 ? (
        <>
          <div className="search-section">
            <div className="search-container">
              <FiSearch className="search-icon" />
              <input
                type="text"
                placeholder="Search by Roll Number..."
                value={searchTerm}
                onChange={handleSearch}
                className="search-input"
              />
            </div>
            {filteredProgress.length === 0 && searchTerm && (
              <div className="no-results">
                No students found with roll number containing "{searchTerm}"
              </div>
            )}
          </div>

          {filteredProgress.length > 0 && (
            <>
              <div className="chart-section">
                <div className="chart-container">
                  <Bar data={chartData} options={chartOptions} />
                </div>
              </div>

              <div className="progress-list">
                <h3 className="section-title">
                  <FiUser /> Student Details
                </h3>
                
                <div className="student-cards">
                  {filteredProgress.map((studentProgress) => (
                    <div key={studentProgress.student.rollNumber} className="student-card">
                      <div className="student-header">
                        <h4>{studentProgress.student.name}</h4>
                        <span className="roll-number">{studentProgress.student.rollNumber}</span>
                      </div>
                      
                      <div className="performance-summary">
                        <div className="summary-item quiz-score">
                          <span className="label">Quiz Avg</span>
                          <span className="value">{studentProgress.quizAverageScore}%</span>
                        </div>
                        <div className="summary-item assignment-score">
                          <span className="label">Assignment Avg</span>
                          <span className="value">{studentProgress.assignmentAverageScore}</span>
                        </div>
                      </div>

                      <div className="results-section">
                        <div className="quiz-results">
                          <h5>
                            <FiCheckCircle /> Quiz Results
                          </h5>
                          {studentProgress.quizResults.length === 0 ? (
                            <p className="no-data">No quizzes attempted.</p>
                          ) : (
                            <div className="table-responsive">
                              <table>
                                <thead>
                                  <tr>
                                    <th>Quiz</th>
                                    <th>Score</th>
                                    <th>Attempt</th>
                                    <th>Submitted</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {studentProgress.quizResults.map((result, index) => (
                                    <React.Fragment key={index}>
                                      <tr>
                                        <td>{result.quizTitle}</td>
                                        <td>
                                          <span className={`score ${(result.score / result.totalQuestions) >= 0.7 ? 'high' : (result.score / result.totalQuestions) >= 0.5 ? 'medium' : 'low'}`}>
                                            {result.score}/{result.totalQuestions} ({((result.score / result.totalQuestions) * 100).toFixed(2)}%)
                                          </span>
                                        </td>
                                        <td>{result.attemptNumber}</td>
                                        <td>{new Date(result.submittedAt).toLocaleDateString()}</td>
                                      </tr>
                                      {result.showResults && (
                                        <tr className="feedback-row">
                                          <td colSpan="4">
                                            <div className="feedback-container">
                                              <h6>Feedback:</h6>
                                              {result.feedback.map((fb, idx) => (
                                                <div key={idx} className={`feedback-item ${fb.isCorrect ? 'correct' : 'incorrect'}`}>
                                                  <p className="question-text">{fb.questionText}</p>
                                                  <div className="feedback-details">
                                                    <span className={`status ${fb.isCorrect ? 'correct' : 'incorrect'}`}>
                                                      {fb.isCorrect ? <FiCheckCircle /> : <FiXCircle />}
                                                      {fb.isCorrect ? 'Correct' : 'Incorrect'}
                                                    </span>
                                                    <span className="correct-answer">Correct Answer: {fb.correctAnswer}</span>
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          </td>
                                        </tr>
                                      )}
                                    </React.Fragment>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>

                        <div className="assignment-results">
                          <h5>
                            <FiBook /> Assignment Results
                          </h5>
                          {studentProgress.assignmentResults.length === 0 ? (
                            <p className="no-data">No assignments submitted.</p>
                          ) : (
                            <div className="table-responsive">
                              <table>
                                <thead>
                                  <tr>
                                    <th>Assignment</th>
                                    <th>Marks</th>
                                    <th>Feedback</th>
                                    <th>Submitted</th>
                                    <th>Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {studentProgress.assignmentResults.map((result, index) => (
                                    <tr key={index}>
                                      <td>{result.assignmentTitle}</td>
                                      <td>
                                        {result.marks === 'Not graded' ? (
                                          <span className="not-graded">Not graded</span>
                                        ) : (
                                          <span className={`score ${(result.marks / result.maxMarks) >= 0.7 ? 'high' : (result.marks / result.maxMarks) >= 0.5 ? 'medium' : 'low'}`}>
                                            {result.marks}/{result.maxMarks} ({((result.marks / result.maxMarks) * 100).toFixed(2)}%)
                                          </span>
                                        )}
                                      </td>
                                      <td className="feedback-cell">
                                        {result.feedback || 'No feedback'}
                                      </td>
                                      <td>
                                        <div className="date-time">
                                          <div>{new Date(result.submittedAt).toLocaleDateString()}</div>
                                          <div className="time">{new Date(result.submittedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                                        </div>
                                      </td>
                                      <td>
                                        <span className={`status ${result.isLate ? 'late' : 'on-time'}`}>
                                          <FiClock /> {result.isLate ? 'Late' : 'On Time'}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      ) : (
        <div className="no-data-container">
          <div className="no-data-content">
            <img src="/images/no-data.svg" alt="No data" className="no-data-image" />
            <h3>No Student Data Available</h3>
            <p>There are no students or results found for the selected department and year.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherProgress;