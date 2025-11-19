import React from 'react';
import { Link } from 'react-router-dom';
import '../css/LandingPage.css';

const LandingPage = () => {
  return (
    <div className="landing-container">
      <nav className="navbar">
        <div className="logo">
          <span className="logo-icon">🎓</span>
          <span>EduConnect</span>
        </div>
        <div className="nav-buttons">
          <Link to="/login" className="nav-button login-btn">Login</Link>
          <Link to="/register" className="nav-button register-btn">Get Started</Link>
        </div>
      </nav>
      
      <div className="hero">
        <div className="hero-content">
          <h1>Transform Your Learning Experience</h1>
          <p className="hero-subtitle">Join thousands of educators and students in a seamless classroom environment</p>
          <div className="cta-buttons">
            <Link to="/register" className="cta-button primary">Start Free Trial</Link>
            <Link to="/features" className="cta-button secondary">Learn More</Link>
          </div>
        </div>
        <div className="hero-image">
          <div className="image-placeholder"></div>
        </div>
      </div>
      
      <div className="features">
        <div className="feature-card">
          <div className="feature-icon">📚</div>
          <h3>Comprehensive Resources</h3>
          <p>Access a vast library of educational materials and resources.</p>
        </div>
        <div className="feature-card">
          <div className="feature-icon">👩‍🏫</div>
          <h3>Expert Instructors</h3>
          <p>Learn from industry professionals and academic experts.</p>
        </div>
        <div className="feature-card">
          <div className="feature-icon">📱</div>
          <h3>Mobile Friendly</h3>
          <p>Access your classroom anytime, anywhere on any device.</p>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;