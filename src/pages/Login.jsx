import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import apiClient from '../utils/apiClient'
import { useAppState } from '../state/AppState'
import { useNavigate } from 'react-router-dom'
import './Login.css'

export default function Login() {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('password')
  const [loading, setLoading] = useState(false)
  const [loginError, setLoginError] = useState(false)
  const [isExiting, setIsExiting] = useState(false)
  const [animationComplete, setAnimationComplete] = useState(false)
  const { actions } = useAppState()
  const navigate = useNavigate()

  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimationComplete(true)
    }, 2000)
    
    return () => clearTimeout(timer)
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    console.log('Login attempt with:', { username, password })
    
    setLoading(true)
    setLoginError(false)
    
    try {
      const response = await apiClient.login({ 
        username: username, 
        password: password 
      })
      
      console.log('Login response:', response)
      
      if (response.ok) {
        setIsExiting(true)
        setTimeout(() => {
          const token = response.data.access_token || 
                       response.data.accessToken || 
                       response.data.token
          actions.login(token, { username: username })
          navigate('/dashboard', { 
            state: { fromLogin: true }
          })
        }, 400)
      } else {
        setLoginError(true)
        setTimeout(() => setLoginError(false), 1000)
      }
    } catch (error) {
      setLoginError(true)
      setTimeout(() => setLoginError(false), 1000)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-container">
      <div className="cinematic-background">
        {[...Array(8)].map((_, i) => (
          <motion.div
            key={i}
            className="ambient-particle"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              y: [0, -30, 0],
              opacity: [0.1, 0.3, 0.1],
            }}
            transition={{
              duration: 6 + Math.random() * 4,
              repeat: Infinity,
              delay: Math.random() * 3,
              ease: "easeInOut"
            }}
          />
        ))}
      </div>

      <div className="login-background">
        <div className="bg-glow bg-glow-1"></div>
        <div className="bg-glow bg-glow-2"></div>
        <div className="bg-glow bg-glow-3"></div>
      </div>

      <motion.div 
        className="beam-reveal"
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ 
          duration: 1.2,
          ease: [0.25, 0.46, 0.45, 0.94]
        }}
      />

      <motion.div 
        className={`login-content ${animationComplete ? 'animation-locked' : ''}`}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ 
          opacity: isExiting ? 0 : 1,
          scale: animationComplete ? 1 : 0.95
        }}
        transition={{
          duration: 0.4,
          ease: "easeOut"
        }}
      >
        <motion.div 
          className="login-brand-panel"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <motion.div 
            className="brand-content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.6, ease: "easeOut" }}
          >
            <motion.div 
              className="logo-main"
              initial={{ y: -10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5, duration: 0.6, ease: "easeOut" }}
            >
              Divine Word College of Bangued
            </motion.div>
            <motion.h1 
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.7, duration: 0.6, ease: "easeOut" }}
            >
              Smart Class Scheduler
            </motion.h1>
            <motion.p 
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.9, duration: 0.6, ease: "easeOut" }}
            >
              Smart scheduling for modern education
            </motion.p>
          </motion.div>

          <motion.div 
            className="floating-element element-1"
            animate={{ 
              y: [0, -15, 0],
              rotate: [0, 2, 0],
            }}
            transition={{ 
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
          <motion.div 
            className="floating-element element-2"
            animate={{ 
              y: [0, 10, 0],
              rotate: [0, -1, 0],
            }}
            transition={{ 
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 1
            }}
          />
        </motion.div>

        <motion.div 
          className="login-form-panel"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <div className={`login-card ${loginError ? 'error-flash' : ''}`}>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.6, ease: "easeOut" }}
            >
              <h2 className="login-title">
                Welcome Back
              </h2>
              
              <form onSubmit={handleSubmit} className="login-form">
                <motion.div
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.8, duration: 0.5, ease: "easeOut" }}
                  className="form-group"
                >
                  <label className="input-label">
                    Username
                  </label>
                  <input 
                    className="input-field" 
                    value={username} 
                    onChange={e => setUsername(e.target.value)}
                    required
                  />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.9, duration: 0.5, ease: "easeOut" }}
                  className="form-group"
                >
                  <label className="input-label">
                    Password
                  </label>
                  <input 
                    className="input-field" 
                    type="password" 
                    value={password} 
                    onChange={e => setPassword(e.target.value)}
                    required
                  />
                </motion.div>

                <button 
                  className={`login-button ${loading ? 'loading' : ''}`}
                  type="submit"
                  disabled={loading}
                >
                  <span className="button-content">
                    {loading ? (
                      <div className="button-loading">
                        <div className="spinner"></div>
                        <span>Signing in...</span>
                      </div>
                    ) : (
                      <span>Log in</span>
                    )}
                  </span>
                </button>
              </form>
            </motion.div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}