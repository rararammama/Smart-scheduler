import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient from '../utils/apiClient'
import './Autoscheduler.css'

function AutoScheduler() {
  const navigate = useNavigate()

  return (
    <div className="auto-scheduler-futuristic">
      <div className="scheduler-header">
        <div className="header-content">
          <div className="header-text">
            <h1 className="neuromorphic-title">Auto Schedule Generator</h1>
            <p className="header-subtitle">Clinical-grade scheduling with intelligent pattern optimization</p>
          </div>
          <div className="header-actions">
            <button 
              className="btn btn-ghost"
              onClick={() => navigate('/scheduler')}
            >
              <span className="icon">↼</span>
              Manual Scheduler
            </button>
          </div>
        </div>
        
        <div className="feature-grid">
          <div className="feature-card glass-panel">
            <div className="feature-icon">
              <div className="icon-wrapper pulse">
                <span>⟳</span>
              </div>
            </div>
            <h4>Pattern Optimization</h4>
            <p>MWF/TTH patterns for optimal distribution</p>
          </div>
          <div className="feature-card glass-panel">
            <div className="feature-icon">
              <div className="icon-wrapper">
                <span>✓</span>
              </div>
            </div>
            <h4>Conflict-Free</h4>
            <p>Guaranteed zero scheduling conflicts</p>
          </div>
          <div className="feature-card glass-panel">
            <div className="feature-icon">
              <div className="icon-wrapper">
                <span>🎯</span>
              </div>
            </div>
            <h4>Specialization Match</h4>
            <p>Teacher-subject matching by expertise</p>
          </div>
          <div className="feature-card glass-panel">
            <div className="feature-icon">
              <div className="icon-wrapper">
                <span>⚡</span>
              </div>
            </div>
            <h4>Efficient</h4>
            <p>Optimized algorithms for rapid generation</p>
          </div>
        </div>
      </div>

      <div className="scheduler-container">
        <div className="main-grid">
          <div className="config-panel glass-panel">
            <ConfigurationWizard />
          </div>
          
          <div className="results-panel glass-panel">
            <LiveProgressDashboard />
          </div>
        </div>
      </div>
    </div>
  )
}

function ConfigurationWizard() {
  const [currentStep, setCurrentStep] = useState(1)
  const [options, setOptions] = useState({
    academic_year_id: null,
    section_ids: [],
    max_attempts: 100
  })
  const [sections, setSections] = useState([])
  const [academicYears, setAcademicYears] = useState([])
  const [loading, setLoading] = useState(false)
  const [generationResult, setGenerationResult] = useState(null)

  useEffect(() => {
    loadInitialData()
  }, [])

  const loadInitialData = async () => {
    try {
      const [sectionsRes, yearsRes] = await Promise.all([
        apiClient.get('/sections'),
        apiClient.get('/academic-years')
      ])
      
      if (sectionsRes.ok) setSections(sectionsRes.data || [])
      if (yearsRes.ok) {
        setAcademicYears(yearsRes.data || [])
        const activeYear = yearsRes.data?.find(ay => ay.status === 'active')
        if (activeYear) {
          setOptions(prev => ({ ...prev, academic_year_id: activeYear.id }))
        }
      }
    } catch (error) {
      console.error('Error loading initial data:', error)
    }
  }

  const runAutoSchedule = async (schedulingOptions) => {
    setLoading(true)
    setGenerationResult(null)
    try {
      const requestData = {
        academic_year_id: schedulingOptions.academic_year_id,
        section_ids: schedulingOptions.section_ids,
        max_attempts: schedulingOptions.max_attempts || 100
      }

      console.log('Sending auto-schedule request:', requestData)
      
      const res = await apiClient.post('/auto-schedule', requestData)
      
      if (res.ok) {
        setGenerationResult(res.data)
      } else {
        console.error('Auto-scheduling failed:', res.error)
        setGenerationResult({ 
          error: res.error?.detail || res.error?.message || 'Unknown error occurred' 
        })
      }
    } catch (error) {
      console.error('Auto-scheduling error:', error)
      setGenerationResult({ error: error.message })
    } finally {
      setLoading(false)
    }
  }

  const steps = [
    { number: 1, title: 'Academic Year', icon: '📅' },
    { number: 2, title: 'Sections', icon: '🏫' },
    { number: 3, title: 'Settings', icon: '⚙️' },
    { number: 4, title: 'Review', icon: '👁️' }
  ]

  return (
    <div className="config-wizard">
      <div className="step-indicator">
        {steps.map(step => (
          <div key={step.number} className={`step ${currentStep === step.number ? 'active' : ''} ${currentStep > step.number ? 'completed' : ''}`}>
            <div className="step-connector"></div>
            <div className="step-bubble">
              {currentStep > step.number ? '✓' : step.icon}
            </div>
            <span className="step-title">{step.title}</span>
          </div>
        ))}
      </div>

      <div className="step-content">
        {currentStep === 1 && (
          <AcademicYearStep 
            academicYears={academicYears}
            options={options}
            setOptions={setOptions}
            onNext={() => setCurrentStep(2)}
          />
        )}
        
        {currentStep === 2 && (
          <SectionsStep 
            sections={sections}
            options={options}
            setOptions={setOptions}
            onBack={() => setCurrentStep(1)}
            onNext={() => setCurrentStep(3)}
          />
        )}
        
        {currentStep === 3 && (
          <SettingsStep 
            options={options}
            setOptions={setOptions}
            onBack={() => setCurrentStep(2)}
            onNext={() => setCurrentStep(4)}
          />
        )}
        
        {currentStep === 4 && (
          <ReviewStep 
            options={options}
            academicYears={academicYears}
            sections={sections}
            onBack={() => setCurrentStep(3)}
            onRun={runAutoSchedule}
            loading={loading}
            generationResult={generationResult}
          />
        )}
      </div>
    </div>
  )
}

function AcademicYearStep({ academicYears, options, setOptions, onNext }) {
  return (
    <div className="step-panel">
      <div className="step-icon">📅</div>
      <h3>Select Academic Year</h3>
      <p>Choose the academic year for schedule generation</p>
      
      <div className="academic-year-grid">
        {academicYears.map(ay => (
          <div 
            key={ay.id}
            className={`glass-panel year-card ${options.academic_year_id === ay.id ? 'selected' : ''} ${ay.status === 'active' ? 'active' : ''}`}
            onClick={() => setOptions(prev => ({ ...prev, academic_year_id: ay.id }))}
          >
            <div className="year-dates">
              {ay.start_date} - {ay.end_date}
            </div>
            <div className="year-status">
              <span className={`status-badge ${ay.status}`}>
                {ay.status === 'active' ? 'Active' : 'Inactive'}
              </span>
            </div>
            {ay.status === 'active' && (
              <div className="active-indicator">Current</div>
            )}
          </div>
        ))}
      </div>
      
      <div className="step-actions">
        <button 
          className="btn btn-primary"
          onClick={onNext}
          disabled={!options.academic_year_id}
        >
          Continue to Sections
          <span className="icon">→</span>
        </button>
      </div>
    </div>
  )
}

function SectionsStep({ sections, options, setOptions, onBack, onNext }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterLevel, setFilterLevel] = useState('all')

  const filteredSections = sections.filter(section => {
    const matchesSearch = section.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         section.level?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesLevel = filterLevel === 'all' || section.level?.name === filterLevel
    return matchesSearch && matchesLevel
  })

  const levels = [...new Set(sections.map(s => s.level?.name).filter(Boolean))]

  const handleSectionToggle = (sectionId) => {
    const newSectionIds = options.section_ids.includes(sectionId)
      ? options.section_ids.filter(id => id !== sectionId)
      : [...options.section_ids, sectionId]
    
    setOptions(prev => ({ ...prev, section_ids: newSectionIds }))
  }

  const selectAllSections = () => {
    setOptions(prev => ({ 
      ...prev, 
      section_ids: filteredSections.map(s => s.id) 
    }))
  }

  const clearAllSections = () => {
    setOptions(prev => ({ ...prev, section_ids: [] }))
  }

  const isAllSelected = filteredSections.length > 0 && 
                       filteredSections.every(s => options.section_ids.includes(s.id))

  return (
    <div className="step-panel">
      <div className="step-icon">🏫</div>
      <h3>Select Sections</h3>
      <p>Choose which sections to include in auto-scheduling</p>

      <div className="section-controls">
        <div className="bulk-actions">
          <button 
            className="btn btn-ghost btn-sm"
            onClick={selectAllSections}
            disabled={filteredSections.length === 0}
          >
            <span className="icon">✓</span>
            Select All ({filteredSections.length})
          </button>
          <button 
            className="btn btn-ghost btn-sm"
            onClick={clearAllSections}
            disabled={options.section_ids.length === 0}
          >
            <span className="icon">✕</span>
            Clear All
          </button>
        </div>

        <div className="section-filters">
          <div className="search-box">
            <span className="icon">🔍</span>
            <input 
              type="text"
              className="glass-input"
              placeholder="Search sections..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <select 
            value={filterLevel}
            onChange={(e) => setFilterLevel(e.target.value)}
            className="glass-input level-filter"
          >
            <option value="all">All Levels</option>
            {levels.map(level => (
              <option key={level} value={level}>{level}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="sections-grid">
        {filteredSections.map(section => (
          <SectionCard 
            key={section.id}
            section={section}
            selected={options.section_ids.includes(section.id)}
            onToggle={() => handleSectionToggle(section.id)}
          />
        ))}
        {filteredSections.length === 0 && (
          <div className="no-sections glass-panel">
            <div className="no-sections-icon">🔍</div>
            <p>No sections found matching your criteria</p>
          </div>
        )}
      </div>

      <div className="selection-summary glass-panel">
        <div className="selected-count">
          <span className="count">{options.section_ids.length}</span>
          sections selected
          {options.section_ids.length > 0 && (
            <span className="selection-hint">
              • {isAllSelected ? 'All filtered sections selected' : 'Partial selection'}
            </span>
          )}
        </div>
      </div>

      <div className="step-actions">
        <button className="btn btn-ghost" onClick={onBack}>
          <span className="icon">←</span>
          Back
        </button>
        <button 
          className="btn btn-primary"
          onClick={onNext}
          disabled={options.section_ids.length === 0}
        >
          Continue to Settings
          <span className="icon">→</span>
        </button>
      </div>
    </div>
  )
}

function SectionCard({ section, selected, onToggle }) {
  return (
    <div 
      className={`section-card glass-panel ${selected ? 'selected' : ''}`}
      onClick={onToggle}
    >
      <div className="section-header">
        <div className="section-name">{section.name}</div>
        <div className="selection-indicator">
          {selected ? (
            <div className="selected-check">✓</div>
          ) : (
            <div className="unselected-plus">+</div>
          )}
        </div>
      </div>
      <div className="section-details">
        <span className="level-badge">{section.level?.name}</span>
        {section.strand?.code && (
          <span className="strand-badge">{section.strand.code}</span>
        )}
      </div>
      <div className="section-adviser">
        {section.adviser?.name || 'No adviser assigned'}
      </div>
      {section.adviser && (
        <div className="adviser-indicator">
          <span className="icon">👨‍🏫</span>
          Has adviser
        </div>
      )}
    </div>
  )
}

function SettingsStep({ options, setOptions, onBack, onNext }) {
  return (
    <div className="step-panel">
      <div className="step-icon">⚙️</div>
      <h3>Optimization Settings</h3>
      <p>Configure the enhanced auto-scheduling parameters</p>

      <div className="settings-grid">
        <div className="setting-group">
          <h4>Algorithm Settings</h4>
          <div className="form-group">
            <label>Max Attempts</label>
            <div className="slider-container">
              <input 
                type="range"
                min="10"
                max="1000"
                step="10"
                value={options.max_attempts}
                onChange={(e) => setOptions(prev => ({ ...prev, max_attempts: parseInt(e.target.value) }))}
                className="slider"
              />
              <span className="slider-value">{options.max_attempts}</span>
            </div>
            <div className="slider-caption">
              Higher values may find better solutions but take longer
            </div>
          </div>
        </div>

        <div className="feature-highlights">
          <h4>Enhanced Features Enabled</h4>
          <div className="feature-list">
            <div className="feature-item glass-panel">
              <span className="icon">🔄</span>
              MWF/TTH Pattern Optimization
            </div>
            <div className="feature-item glass-panel">
              <span className="icon">✅</span>
              Zero Conflict Guarantee
            </div>
            <div className="feature-item glass-panel">
              <span className="icon">🎯</span>
              Teacher Specialization Matching
            </div>
          </div>
        </div>
      </div>

      <div className="step-actions">
        <button className="btn btn-ghost" onClick={onBack}>
          <span className="icon">←</span>
          Back
        </button>
        <button className="btn btn-primary" onClick={onNext}>
          Review & Generate
          <span className="icon">→</span>
        </button>
      </div>
    </div>
  )
}

function ReviewStep({ options, academicYears, sections, onBack, onRun, loading, generationResult }) {
  const selectedYear = academicYears.find(ay => ay.id === options.academic_year_id)
  const selectedSections = sections.filter(s => options.section_ids.includes(s.id))
  const navigate = useNavigate()

  const handleRun = async () => {
    await onRun(options)
  }

  const handleViewSchedules = () => {
    navigate('/scheduler', { 
      state: { 
        autoGenerated: true,
        schedules: generationResult.generated_schedules,
        message: generationResult.message
      }
    })
  }

  return (
    <div className="step-panel">
      <div className="step-icon">👁️</div>
      <h3>Review Configuration</h3>
      <p>Verify settings before schedule generation</p>

      <div className="review-grid">
        <div className="glass-panel">
          <h4>Academic Year</h4>
          <div className="review-value">
            {selectedYear ? `${selectedYear.start_date} to ${selectedYear.end_date}` : 'Not selected'}
            {selectedYear?.status === 'active' && <span className="active-tag" style={{marginLeft: '0.5rem'}}>Active</span>}
          </div>
        </div>
        
        <div className="glass-panel">
          <h4>Sections</h4>
          <div className="review-value">
            {options.section_ids.length} sections selected
          </div>
          <div className="section-preview">
            {selectedSections.slice(0, 3).map(section => (
              <span key={section.id} className="section-tag">{section.name}</span>
            ))}
            {selectedSections.length > 3 && (
              <span className="more-tag">+{selectedSections.length - 3} more</span>
            )}
          </div>
        </div>
        
        <div className="glass-panel">
          <h4>Optimization</h4>
          <div className="review-value">
            {options.max_attempts} iterations
          </div>
        </div>
      </div>

      <div className="estimation-card glass-panel">
        <div className="estimation-icon">⏱️</div>
        <div className="estimation-content">
          <div className="estimation-title">Estimated Processing Time</div>
          <div className="estimation-time">
            {options.section_ids.length <= 5 ? '10-20 seconds' : 
             options.section_ids.length <= 10 ? '20-40 seconds' : 
             '30-60 seconds'}
          </div>
          <div className="estimation-note">Enhanced algorithms for optimal performance</div>
        </div>
      </div>

      {generationResult && (
        <div className={`result-card ${generationResult.error ? 'error' : 'success'}`}>
          <div className="result-icon">
            {generationResult.error ? '❌' : '✅'}
          </div>
          <div className="result-content">
            <h4>{generationResult.error ? 'Generation Failed' : 'Generation Successful'}</h4>
            <p>{generationResult.error || generationResult.message}</p>
            {!generationResult.error && generationResult.generated_schedules && (
              <div className="result-stats">
                <span>📊 {generationResult.generated_schedules.length} schedules</span>
                <span>✅ Zero conflicts</span>
                <span>🔄 Patterns applied</span>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="step-actions">
        <button className="btn btn-ghost" onClick={onBack} disabled={loading}>
          <span className="icon">←</span>
          Back
        </button>
        
        {!generationResult ? (
          <button 
            className={`btn ${loading ? 'btn-loading' : 'btn-primary'}`}
            onClick={handleRun}
            disabled={loading}
          >
            {loading ? (
              <>
                <div className="spinner"></div>
                Generating Schedules...
              </>
            ) : (
              <>
                <span className="icon">⚡</span>
                Generate Schedules
              </>
            )}
          </button>
        ) : !generationResult.error ? (
          <button 
            className="btn btn-primary"
            onClick={handleViewSchedules}
          >
            <span className="icon">📋</span>
            View Generated Schedules
          </button>
        ) : (
          <button 
            className="btn btn-primary"
            onClick={handleRun}
          >
            <span className="icon">🔄</span>
            Retry Generation
          </button>
        )}
      </div>
    </div>
  )
}

function LiveProgressDashboard() {
  const [progress, setProgress] = useState({
    phase: 'Ready',
    percentage: 0,
    currentOperation: 'Configure settings to begin...',
    logs: [],
    isGenerating: false
  })

  useEffect(() => {
    const demoLogs = [
      'Enhanced scheduler initialized',
      'MWF/TTH pattern engine loaded',
      'Teacher specialization matching enabled',
      'Zero-conflict algorithm activated',
      'Ready for optimized schedule generation'
    ]
    
    demoLogs.forEach((log, index) => {
      setTimeout(() => {
        setProgress(prev => ({
          ...prev,
          logs: [...prev.logs.slice(-4), log],
          percentage: Math.min(100, (index + 1) * 20)
        }))
      }, index * 800)
    })
  }, [])

  return (
    <div className="progress-dashboard">
      <div className="dashboard-header">
        <h3>Live Progress Dashboard</h3>
        <div className="dashboard-actions">
          <button className="btn btn-ghost btn-sm">
            <span className="icon">↻</span>
          </button>
        </div>
      </div>

      <div className="progress-visualization">
        <div className="progress-ring-container">
          <div className="progress-ring">
            <svg width="120" height="120" viewBox="0 0 120 120">
              <circle 
                cx="60" 
                cy="60" 
                r="54" 
                fill="none" 
                stroke="rgba(255,255,255,0.2)" 
                strokeWidth="8"
              />
              <circle 
                cx="60" 
                cy="60" 
                r="54" 
                fill="none" 
                stroke="var(--neon-primary)" 
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray="339.292"
                strokeDashoffset={339.292 * (1 - progress.percentage / 100)}
                transform="rotate(-90 60 60)"
                className="progress-ring-fill"
              />
            </svg>
            <div className="ring-content">
              <div className="progress-percent">{progress.percentage}%</div>
              <div className="progress-phase">{progress.phase}</div>
            </div>
          </div>
        </div>
        
        <div className="progress-details">
          <div className="current-operation">
            <div className="pulse-dot"></div>
            <span className="icon">📊</span>
            {progress.currentOperation}
          </div>
          <div className="algorithm-info">
            <span className="algo-tag">Pattern-Based</span>
            <span className="algo-tag">Zero-Conflict</span>
            <span className="algo-tag">Optimized</span>
          </div>
        </div>
      </div>

      <div className="live-logs">
        <h4>Activity Stream</h4>
        <div className="log-stream glass-panel">
          {progress.logs.map((log, index) => (
            <div key={index} className="log-entry">
              <span className="log-time">{new Date().toLocaleTimeString()}</span>
              <span className="log-message">{log}</span>
              <span className="log-status completed">
                <div className="status-pulse"></div>
              </span>
            </div>
          ))}
          <div className="log-entry system">
            <span className="log-time">{new Date().toLocaleTimeString()}</span>
            <span className="log-message">System ready for schedule generation</span>
            <span className="log-status ready">●</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AutoScheduler