import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import '../css/StudentTaskPlanner.css';

const socket = io('http://localhost:5000');

const StudentTaskPlanner = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [studentData, setStudentData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tasks, setTasks] = useState([]);
  const [formData, setFormData] = useState(() => {
    const saved = localStorage.getItem('taskFormData');
    return saved ? JSON.parse(saved) : {
      title: '',
      description: '',
      deadline: '',
      status: 'pending',
      priority: 'medium',
      category: 'general'
    };
  });
  const [editId, setEditId] = useState(null);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('deadline');
  const [countdowns, setCountdowns] = useState({});
  const [isFormVisible, setIsFormVisible] = useState(false);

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

    const fetchTasks = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`http://localhost:5000/api/task?department=${department}&year=${year}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setTasks(response.data);
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
        setMessage({ text: error.response?.data?.message || 'Failed to fetch tasks', type: 'error' });
      }
    };

    fetchStudentData();
    fetchNotifications();
    fetchTasks();

    socket.on('newNotification', (data) => {
      if (data.department === department && data.year === year) {
        setUnreadCount((prev) => prev + 1);
      }
    });

    return () => {
      socket.off('newNotification');
    };
  }, [navigate, department, year]);

  useEffect(() => {
    const updateCountdowns = () => {
      const now = new Date();
      const newCountdowns = {};
      tasks.forEach((task) => {
        if (task.status === 'pending') {
          const deadline = new Date(task.deadline);
          const diff = deadline - now;
          if (diff <= 0) {
            newCountdowns[task._id] = { text: 'Overdue!', class: 'overdue' };
          } else if (diff <= 24 * 60 * 60 * 1000) {
            const hours = Math.floor(diff / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            newCountdowns[task._id] = { 
              text: `Due in ${hours}h ${minutes}m`, 
              class: 'due-soon' 
            };
          } else {
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            newCountdowns[task._id] = { 
              text: `${days}d ${hours}h remaining`, 
              class: 'on-track' 
            };
          }
        } else {
          newCountdowns[task._id] = { text: 'Completed', class: 'completed' };
        }
      });
      setCountdowns(newCountdowns);
    };

    updateCountdowns();
    const interval = setInterval(updateCountdowns, 60000);
    return () => clearInterval(interval);
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('taskFormData', JSON.stringify(formData));
  }, [formData]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'title' && value.length > 100) {
      setMessage({ text: 'Title cannot exceed 100 characters', type: 'error' });
      return;
    }
    if (name === 'description' && value.length > 500) {
      setMessage({ text: 'Description cannot exceed 500 characters', type: 'error' });
      return;
    }
    setFormData({ ...formData, [name]: value });
  };

  const validateForm = () => {
    if (!formData.title.trim()) {
      setMessage({ text: 'Title is required', type: 'error' });
      return false;
    }
    if (!formData.description.trim()) {
      setMessage({ text: 'Description is required', type: 'error' });
      return false;
    }
    if (!formData.deadline) {
      setMessage({ text: 'Deadline is required', type: 'error' });
      return false;
    }
    const deadlineDate = new Date(formData.deadline);
    if (deadlineDate < new Date()) {
      setMessage({ text: 'Deadline cannot be in the past', type: 'error' });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      const token = localStorage.getItem('token');
      const data = { ...formData, department, year };
      let response;
      if (editId) {
        response = await axios.put(`http://localhost:5000/api/task/${editId}`, data, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setTasks(tasks.map((task) => (task._id === editId ? response.data.task : task)));
        setEditId(null);
      } else {
        response = await axios.post('http://localhost:5000/api/task/create', data, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setTasks([...tasks, response.data.task]);
      }
      setMessage({ text: response.data.message, type: 'success' });
      setFormData({ 
        title: '', 
        description: '', 
        deadline: '', 
        status: 'pending', 
        priority: 'medium', 
        category: 'general' 
      });
      setIsFormVisible(false);
    } catch (error) {
      setMessage({ text: error.response?.data?.message || 'Failed to save task', type: 'error' });
    }
  };

  const handleEdit = (task) => {
    setFormData({
      title: task.title,
      description: task.description,
      deadline: task.deadline.slice(0, 16),
      status: task.status,
      priority: task.priority || 'medium',
      category: task.category || 'general',
    });
    setEditId(task._id);
    setIsFormVisible(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleStatus = async (task) => {
    try {
      const token = localStorage.getItem('token');
      const newStatus = task.status === 'pending' ? 'completed' : 'pending';
      const response = await axios.put(`http://localhost:5000/api/task/${task._id}`, {
        ...task,
        status: newStatus,
        department,
        year
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTasks(tasks.map((t) => (t._id === task._id ? response.data.task : t)));
      setMessage({ text: 'Task status updated', type: 'success' });
    } catch (error) {
      setMessage({ text: error.response?.data?.message || 'Failed to update status', type: 'error' });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(`http://localhost:5000/api/task/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTasks(tasks.filter((task) => task._id !== id));
      setMessage({ text: response.data.message, type: 'success' });
    } catch (error) {
      setMessage({ text: error.response?.data?.message || 'Failed to delete task', type: 'error' });
    }
  };

  const filteredTasks = tasks.filter((task) => {
    if (filter === 'all') return true;
    if (filter === 'pending') return task.status === 'pending';
    if (filter === 'completed') return task.status === 'completed';
    return task.category === filter;
  });

  const sortedTasks = [...filteredTasks].sort((a, b) => {
    if (sort === 'deadline') return new Date(a.deadline) - new Date(b.deadline);
    if (sort === 'priority') {
      const priorityOrder = { high: 1, medium: 2, low: 3 };
      return priorityOrder[a.priority || 'medium'] - priorityOrder[b.priority || 'medium'];
    }
    return a.title.localeCompare(b.title);
  });

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high': return '#ff6b6b';
      case 'medium': return '#ffd166';
      case 'low': return '#06d6a0';
      default: return '#06d6a0';
    }
  };

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'assignment': return '📝';
      case 'project': return '📊';
      case 'study': return '📚';
      default: return '📌';
    }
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
              <li><Link to={`/student/task-planner/${department}/${year}`} className="nav-link active">
                <i className="fas fa-tasks nav-icon"></i>
                <span className="nav-text">Task Planner</span>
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
              <i className="fas fa-tasks"></i> Task Planner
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

        <div className="controls-container">
          <div className="filter-sort-controls">
            <div className="control-group">
              <label>Filter:</label>
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">All Tasks</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
                <option value="general">General</option>
                <option value="assignment">Assignment</option>
                <option value="project">Project</option>
                <option value="study">Study</option>
              </select>
            </div>
            <div className="control-group">
              <label>Sort by:</label>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="deadline">Deadline</option>
                <option value="priority">Priority</option>
                <option value="title">Title</option>
              </select>
            </div>
          </div>
          
          <button 
            className="toggle-form-btn"
            onClick={() => setIsFormVisible(!isFormVisible)}
          >
            {isFormVisible ? 'Hide Task Form' : 'Add New Task'}
          </button>
        </div>

        {isFormVisible && (
          <form onSubmit={handleSubmit} className="task-form">
            <h3>{editId ? 'Edit Task' : 'Create New Task'}</h3>
            
            <div className="form-grid">
              <div className="form-group">
                <label>Title *</label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Enter task title"
                  maxLength="100"
                  required
                />
                <span className="char-count">{formData.title.length}/100</span>
              </div>
              
              <div className="form-group">
                <label>Description *</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Enter task description"
                  maxLength="500"
                  required
                />
                <span className="char-count">{formData.description.length}/500</span>
              </div>
              
              <div className="form-group">
                <label>Deadline *</label>
                <input
                  type="datetime-local"
                  name="deadline"
                  value={formData.deadline}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Status</label>
                <select name="status" value={formData.status} onChange={handleInputChange}>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              
              <div className="form-group">
                <label>Priority</label>
                <select name="priority" value={formData.priority} onChange={handleInputChange}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              
              <div className="form-group">
                <label>Category</label>
                <select name="category" value={formData.category} onChange={handleInputChange}>
                  <option value="general">General</option>
                  <option value="assignment">Assignment</option>
                  <option value="project">Project</option>
                  <option value="study">Study</option>
                </select>
              </div>
            </div>
            
            <div className="form-actions">
              <button type="submit" className="submit-btn">
                {editId ? 'Update Task' : 'Create Task'}
              </button>
              {editId && (
                <button 
                  type="button" 
                  className="cancel-btn"
                  onClick={() => {
                    setEditId(null);
                    setFormData({ 
                      title: '', 
                      description: '', 
                      deadline: '', 
                      status: 'pending', 
                      priority: 'medium', 
                      category: 'general' 
                    });
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}
        
        <div className="task-list-container">
          <h2 className="task-list-heading">
            {filter === 'all' ? 'All Tasks' : 
             filter === 'pending' ? 'Pending Tasks' : 
             filter === 'completed' ? 'Completed Tasks' : 
             `${filter.charAt(0).toUpperCase() + filter.slice(1)} Tasks`}
            <span className="task-count">({sortedTasks.length})</span>
          </h2>
          
          {sortedTasks.length === 0 ? (
            <div className="empty-state">
              <p>No tasks found. Create your first task to get started!</p>
            </div>
          ) : (
            <div className="task-grid">
              {sortedTasks.map((task) => (
                <div 
                  key={task._id} 
                  className={`task-card ${task.status}`}
                  style={{ borderLeft: `4px solid ${getPriorityColor(task.priority)}` }}
                >
                  <div className="task-card-header">
                    <span className="task-category">
                      {getCategoryIcon(task.category)} {task.category}
                    </span>
                    <span className={`task-status ${task.status}`}>
                      {task.status}
                    </span>
                  </div>
                  
                  <h3 className="task-title">{task.title}</h3>
                  
                  <p className="task-description">{task.description}</p>
                  
                  <div className="task-meta">
                    <div className="meta-item">
                      <span className="meta-label">Deadline:</span>
                      <span className="meta-value">
                        {new Date(task.deadline).toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    
                    <div className="meta-item">
                      <span className="meta-label">Priority:</span>
                      <span 
                        className="meta-value priority-badge"
                        style={{ backgroundColor: getPriorityColor(task.priority) }}
                      >
                        {task.priority || 'medium'}
                      </span>
                    </div>
                    
                    <div className="meta-item">
                      <span className="meta-label">Status:</span>
                      <span className={`meta-value ${countdowns[task._id]?.class || ''}`}>
                        {countdowns[task._id]?.text || 'Calculating...'}
                      </span>
                    </div>
                  </div>
                  
                  <div className="task-actions">
                    <button 
                      className="edit-btn"
                      onClick={() => handleEdit(task)}
                    >
                      Edit
                    </button>
                    <button 
                      className={`status-btn ${task.status}`}
                      onClick={() => handleToggleStatus(task)}
                    >
                      {task.status === 'pending' ? '✓ Complete' : '↻ Pending'}
                    </button>
                    <button 
                      className="delete-btn"
                      onClick={() => handleDelete(task._id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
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

export default StudentTaskPlanner;