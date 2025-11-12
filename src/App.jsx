import React, { useState, useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Scheduler from './pages/Scheduler'
import AutoScheduler from './pages/AutoScheduler'
import Entries from './pages/Entries'
import ViewSchedules from './pages/ViewSchedules'
import MasterSchedule from './pages/Master'
import { useAppState } from './state/AppState'
import Protected from './components/Protected'


// Water Droplet Navigation Component
function WaterDropletNav() {
  const { state, actions } = useAppState()
  const location = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const navContainerRef = useRef(null)
  const itemRefs = useRef([])

  const navItems = [
    { path: '/dashboard', label: 'Dashboard' },
    { path: '/view-schedules', label: 'View Schedules' },
    { path: '/scheduler', label: 'Scheduler' },
    { path: '/autoScheduler', label: 'Auto Scheduler' },
    { path: '/entries', label: 'Entries' },
    { path: '/master', label: 'Master Schedule' },
  ]

  useEffect(() => {
    const handleScroll = () => {
      const isScrolled = window.scrollY > 10
      setScrolled(isScrolled)
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const activeIndex = navItems.findIndex(item => item.path === location.pathname)
  const isActive = (path) => location.pathname === path

  // Calculate blob position - PERFECTLY CENTERED
  const getBlobPosition = () => {
    if (activeIndex === -1 || !itemRefs.current[activeIndex]) {
      return { left: 0, width: 0, opacity: 0 }
    }

    const activeItem = itemRefs.current[activeIndex]
    const container = navContainerRef.current
    
    if (!activeItem || !container) return { left: 0, width: 0, opacity: 0 }

    const containerRect = container.getBoundingClientRect()
    const activeRect = activeItem.getBoundingClientRect()
    
    // Get the exact text width
    const textElement = activeItem.querySelector('.nav-item-text')
    const textWidth = textElement ? textElement.getBoundingClientRect().width : activeRect.width
    
    // Calculate perfect center position
    const itemCenter = activeRect.left + (activeRect.width / 2)
    const containerLeft = containerRect.left
    const blobLeft = (itemCenter - containerLeft) - (textWidth / 2) - 12 // Adjust for padding
    
    return {
      left: Math.max(8, blobLeft), // Ensure doesn't go outside left boundary
      width: textWidth + 24, // 12px padding on each side
      opacity: 1
    }
  }

  const blobPosition = getBlobPosition()

  return (
    <header className={`nav-enhanced ${scrolled ? 'scrolled' : ''}`}>
      {/* Brand Logo */}
      <div className="nav-brand">
        <strong>DWCB Scheduler</strong>
      </div>
      
      {/* Water Droplet Navigation */}
      <nav className="nav-droplet-container">
        <div ref={navContainerRef} className="nav-droplet-inner">
          {/* Liquid Water Droplet Blob - MUCH FASTER */}
          <motion.div
            className="nav-blob"
            initial={false}
            animate={{
              left: blobPosition.left,
              width: blobPosition.width,
              opacity: blobPosition.opacity,
            }}
            transition={{
              type: "spring",
              stiffness: 500, // Much higher stiffness for faster movement
              damping: 30,    // Less damping for quicker stop
              mass: 0.3,      // Lighter mass for faster response
              duration: 0.2   // Shorter duration
            }}
          />
          
          {/* Navigation Items */}
          {navItems.map((item, index) => (
            <div
              key={item.path}
              ref={el => itemRefs.current[index] = el}
              className="nav-item-wrapper"
            >
              <motion.div
                className="nav-item-container"
                whileHover={{ 
                  y: -1,
                  transition: { duration: 0.1 } // Faster hover
                }}
                whileTap={{ 
                  scale: 0.98,
                  transition: { duration: 0.05 } // Faster tap
                }}
              >
                <Link
                  to={item.path}
                  className={`nav-droplet-item ${isActive(item.path) ? 'active' : ''}`}
                >
                  <span className="nav-item-text">
                    {item.label}
                  </span>
                </Link>
              </motion.div>
            </div>
          ))}
        </div>

        {/* Login/Logout Button */}
        <div className="nav-auth-section">
          {state.token ? (
            <motion.button 
              className="btn-logout"
              onClick={() => actions.logout()}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.1 }} // Faster button transitions
            >
              Logout
            </motion.button>
          ) : (
            <motion.div
              whileHover={{ y: -1 }}
              whileTap={{ y: 0 }}
              transition={{ duration: 0.1 }}
            >
              <Link 
                to="/login" 
                className={`nav-auth-link ${isActive('/login') ? 'active' : ''}`}
              >
                Login
              </Link>
            </motion.div>
          )}
        </div>
      </nav>
    </header>
  )
}

// Main App Component
function AppContent() {
  const location = useLocation()
  const showNavbar = location.pathname !== '/login'

  return (
    <div className="app-container">
      <AnimatePresence mode="wait">
        {showNavbar && (
          <motion.div
            key="navbar"
            className="navbar-container"
            initial={{ opacity: 0, y: -20 }}
            animate={{ 
              opacity: 1, 
              y: 0,
              transition: {
                duration: 0.2 // Faster navbar appearance
              }
            }}
            exit={{ 
              opacity: 0, 
              y: -20,
              transition: { duration: 0.15 } // Faster exit
            }}
          >
            <WaterDropletNav />
          </motion.div>
        )}
      </AnimatePresence>
      
      <main className={`main-content ${!showNavbar ? 'login-page' : 'with-navbar'}`}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Protected><Dashboard /></Protected>} />
          <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
          <Route path="/view-schedules" element={<Protected><ViewSchedules /></Protected>} />
          <Route path="/scheduler" element={<Protected><Scheduler /></Protected>} />
          <Route path="/autoScheduler" element={<Protected><AutoScheduler /></Protected>} />
          <Route path="/entries" element={<Protected><Entries /></Protected>} />
          <Route path="/master" element={<Protected><MasterSchedule /></Protected>} />
        </Routes>
      </main>
    </div>
  )
}

export default function App(){
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  )
}

// FASTER ANIMATION CSS
const enhancedNavStyles = `
/* Reset and Base Styles */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 0;
  background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%);
  min-height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  overflow-x: hidden;
}

.app-container {
  min-height: 100vh;
  position: relative;
  background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%);
}

.navbar-container {
  position: sticky;
  top: 0;
  z-index: 1000;
  padding: 20px 10% 0 10%;
  background: transparent;
  max-width: 100%;
}

.main-content.with-navbar {
  padding-top: 20px;
  width: 90%;
  margin: 0 auto;
  max-width: 100%;
}

.main-content.login-page {
  padding-top: 0;
  min-height: 100vh;
  width: 100%;
}

/* Enhanced Navigation */
.nav-enhanced {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.5rem;
  background: linear-gradient(135deg, 
    rgba(255, 255, 255, 0.12) 0%, 
    rgba(255, 255, 255, 0.04) 100%);
  backdrop-filter: blur(25px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 20px;
  box-shadow: 
    0 15px 35px rgba(0, 0, 0, 0.3),
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    inset 0 -1px 0 rgba(0, 0, 0, 0.2);
  min-height: 70px;
  overflow: hidden;
  width: 100%;
  max-width: 100%;
  transition: all 0.2s ease; /* Faster transitions */
}

.nav-enhanced.scrolled {
  backdrop-filter: blur(35px) saturate(200%);
  border-color: rgba(255, 255, 255, 0.2);
}

.nav-brand {
  font-size: 1.25rem;
  font-weight: 700;
  background: linear-gradient(135deg, #ffffff 0%, #a5b4fc 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  text-shadow: 0 0 25px rgba(99, 102, 241, 0.4);
  padding: 0.5rem 0;
  white-space: nowrap;
  flex-shrink: 0;
  margin-right: 2rem;
}

.nav-droplet-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 1;
  gap: 1.5rem;
  min-width: 0;
  overflow: auto;
}

/* Nav Inner */
.nav-droplet-inner {
  position: relative;
  display: flex;
  align-items: center;
  padding: 0.5rem;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
  min-height: 50px;
  min-width: 500px;
  overflow: auto;
  gap: 0.5rem;
  -ms-overflow-style: none;     /* IE + old Edge */
  scrollbar-width: none;
}

/* Liquid Water Droplet Blob - Faster animations */
.nav-blob {
  position: absolute;
  top: 0.5rem;
  bottom: 0.5rem;
  height: calc(100% - 1rem);
  border-radius: 10px;
  background: linear-gradient(135deg, 
    rgba(99, 102, 241, 0.5) 0%, 
    rgba(168, 85, 247, 0.45) 50%, 
    rgba(6, 182, 212, 0.4) 100%);
  backdrop-filter: blur(20px) saturate(200%);
  border: 1px solid rgba(255, 255, 255, 0.5);
  box-shadow: 
    0 0 40px rgba(99, 102, 241, 0.6),
    inset 0 1px 0 rgba(255, 255, 255, 0.3),
    inset 0 -1px 0 rgba(0, 0, 0, 0.2);
  z-index: 1;
  transition: all 0.15s ease; /* Faster blob transitions */
}

/* Nav Items */
.nav-item-wrapper {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.nav-item-container {
  display: flex;
  justify-content: center;
  width: 100%;
}

.nav-droplet-item {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 0.75rem 1rem;
  border-radius: 10px;
  text-decoration: none;
  font-size: 0.85rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.7);
  transition: all 0.15s ease; /* Faster transitions */
  overflow: visible;
  white-space: nowrap;
  text-align: center;
  z-index: 2;
  width: 100%;
}

.nav-droplet-item.active {
  color: white;
  font-weight: 600;
}

.nav-droplet-item:hover {
  color: rgba(255, 255, 255, 0.9);
}

.nav-item-text {
  position: relative;
  z-index: 10;
  white-space: nowrap;
  overflow: visible;
  display: inline-block;
  text-align: center;
  transition: all 0.15s ease; /* Faster text transitions */
}

/* Auth Section */
.nav-auth-section {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-left: auto;
}

.btn-logout {
  padding: 0.75rem 1.25rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: linear-gradient(135deg, 
    rgba(99, 102, 241, 0.25) 0%, 
    rgba(139, 92, 246, 0.15) 100%);
  backdrop-filter: blur(10px);
  color: white;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease; /* Faster button transitions */
  white-space: nowrap;
}

.btn-logout:hover {
  border-color: rgba(99, 102, 241, 0.6);
  box-shadow: 0 8px 25px rgba(99, 102, 241, 0.4);
}

.nav-auth-link {
  padding: 0.75rem 1.25rem;
  border-radius: 12px;
  text-decoration: none;
  font-size: 0.85rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.7);
  transition: all 0.15s ease; /* Faster transitions */
  border: 1px solid transparent;
  white-space: nowrap;
}

.nav-auth-link:hover,
.nav-auth-link.active {
  color: white;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

/* Responsive Design */
@media (max-width: 1200px) {
  .nav-droplet-item {
    padding: 0.75rem 0.8rem;
    font-size: 0.8rem;
  }
  
  .nav-brand {
    font-size: 1.1rem;
    margin-right: 1.5rem;
  }
}

@media (max-width: 1024px) {
  .navbar-container {
    padding: 16px 5% 0 5%;
  }
  
  .main-content.with-navbar {
    width: 90%;
  }
  
  .nav-enhanced {
    padding: 1rem;
  }
  
  .nav-droplet-container {
    gap: 1rem;
  }
}

@media (max-width: 900px) {
  .nav-enhanced {
    flex-direction: column;
    gap: 1rem;
    padding: 1.5rem;
  }
  
  .nav-droplet-inner {
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5rem;
    min-height: auto;   
  }

  .nav-droplet-inner ::-webkit-scrollbar {
  display: none;
  }
  
  .nav-item-wrapper {
    flex-shrink: 1;
    min-width: auto;
  }
  
  .nav-blob {
    display: none;
  }
  
  .nav-brand {
    margin-right: 0;
    margin-bottom: 0.5rem;
  }
}

@media (max-width: 768px) {
  .navbar-container {
    padding: 12px 5% 0 5%;
  }
  
  .main-content.with-navbar {
    width: 95%;
  }
  
  .nav-droplet-item {
    padding: 0.6rem 0.8rem;
    font-size: 0.75rem;
  }
}
`

// Inject styles
const styleSheet = document.createElement('style')
styleSheet.innerText = enhancedNavStyles
document.head.appendChild(styleSheet)