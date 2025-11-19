import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { FiUser, FiArrowLeft, FiAward, FiBook, FiCalendar, FiHash} from 'react-icons/fi';
import '../css/Profile.css';

const Profile = () => {
  const navigate = useNavigate();
  const { department, year } = useParams();
  const [userData, setUserData] = useState(null);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setIsLoading(true);
        const token = localStorage.getItem('token');
        if (!token) {
          console.error('No token found in localStorage');
          setMessage('No authentication token found. Please log in.');
          navigate('/login');
          return;
        }

        console.log('Fetching profile with token:', token.slice(0, 20) + '...');
        const response = await axios.get('http://localhost:5000/api/profile', {
          headers: { Authorization: `Bearer ${token}` },
        });
        console.log('Profile response:', response.data);
        setUserData(response.data);
        setMessage('');
      } catch (error) {
        console.error('Profile fetch error:', {
          status: error.response?.status,
          data: error.response?.data,
          message: error.message,
        });
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          setMessage('Session expired. Please log in again.');
          navigate('/login');
        } else if (error.response?.status === 404) {
          setMessage('Profile not found. Please register or contact support.');
        } else {
          setMessage(error.response?.data?.message || 'Failed to fetch profile. Please try again.');
        }
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, [navigate]);

  const handleBack = () => {
    if (userData?.userType === 'Student') {
      navigate(`/student-dashboard/${department}/${year}`);
    } else if (userData?.userType === 'Teacher') {
      navigate(`/teacher-dashboard/${department}/${year}`);
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="profile-container">
      <div className="profile-header">
        <button onClick={handleBack} className="back-button">
          <FiArrowLeft size={20} />
          <span>Back</span>
        </button>
        <h2>
          <FiUser size={24} className="profile-icon" />
          Profile
        </h2>
      </div>

      {message && (
        <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      {isLoading ? (
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading profile...</p>
        </div>
      ) : userData ? (
        <div className="profile-card">
          <div className="profile-avatar">
            <FiUser size={48} />
          </div>
          
          <h3 className="profile-name">{userData.name}</h3>
          <div className={`profile-badge ${userData.userType.toLowerCase()}`}>
            {userData.userType}
          </div>

          <div className="profile-details">
            {userData.userType === 'Student' ? (
              <>
                <div className="detail-item">
                  <FiHash className="detail-icon" />
                  <div>
                    <span className="detail-label">Roll Number</span>
                    <span className="detail-value">{userData.rollNumber}</span>
                  </div>
                </div>
                <div className="detail-item">
                  <FiAward className="detail-icon" />
                  <div>
                    <span className="detail-label">Division</span>
                    <span className="detail-value">{userData.division}</span>
                  </div>
                </div>
                <div className="detail-item">
                  <FiBook className="detail-icon" />
                  <div>
                    <span className="detail-label">Department</span>
                    <span className="detail-value">{userData.department}</span>
                  </div>
                </div>
                <div className="detail-item">
                  <FiCalendar className="detail-icon" />
                  <div>
                    <span className="detail-label">Year</span>
                    <span className="detail-value">{userData.year}</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="detail-item">
                  <FiHash className="detail-icon" />
                  <div>
                    <span className="detail-label">Teacher ID</span>
                    <span className="detail-value">{userData.teacherId}</span>
                  </div>
                </div>
                <div className="detail-item">
                  <FiBook className="detail-icon" />
                  <div>
                    <span className="detail-label">Department</span>
                    <span className="detail-value">{userData.department}</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="empty-state">
          <FiUser size={48} className="empty-icon" />
          <p>No profile data available</p>
        </div>
      )}
    </div>
  );
};

export default Profile;