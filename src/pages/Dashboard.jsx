import React, { useEffect, useState } from 'react'
import apiClient from '../utils/apiClient'

export default function Dashboard() {
  const [dashboardData, setDashboardData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeView, setActiveView] = useState('overview')

  useEffect(() => {
    loadDashboardData()
    
    // Set up polling for real-time updates
    const interval = setInterval(loadDashboardData, 30000)
    
    return () => clearInterval(interval)
  }, [])

  const loadDashboardData = async () => {
    try {
      const response = await apiClient.getComprehensiveDashboard()
      if (response.ok) {
        setDashboardData(response.data)
      } else {
        console.error('Failed to load dashboard:', response.error)
      }
    } catch (error) {
      console.error('Dashboard loading error:', error)
    } finally {
      setLoading(false)
    }
  }

  const quickActions = [
    { 
      label: 'Add Academic Year', 
      path: '/entries', 
      icon: '📅',
      description: 'Create new academic year'
    },
    { 
      label: 'Open Scheduler', 
      path: '/scheduler', 
      icon: '⚡',
      description: 'Start scheduling classes'
    },
    { 
      label: 'Export Master Schedule', 
      path: '/exports', 
      icon: '📤',
      description: 'Generate PDF reports'
    },
    { 
      label: 'Manage Teachers', 
      path: '/teachers', 
      icon: '👨‍🏫',
      description: 'View and edit teachers'
    },
    { 
      label: 'View Sections', 
      path: '/sections', 
      icon: '🏫',
      description: 'Manage class sections'
    },
    { 
      label: 'Auto Schedule', 
      path: '/auto-schedule', 
      icon: '🤖',
      description: 'Generate schedules automatically'
    }
  ]

  if (loading && !dashboardData) {
    return <DashboardSkeleton />
  }

  const { overview, actions, breakdowns, system_status } = dashboardData || {}

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="flex-between mb-6">
        <div>
          <h1>Dashboard</h1>
          {overview?.active_academic_year && (
            <p className="caption" style={{ 
              fontFamily: "'Inter', 'SF Pro Display', system-ui, -apple-system, sans-serif",
              fontSize: "20px",
              fontWeight: "600",
              marginTop: "0"
            }}>
              Academic Year: {
                  (() => {
                    const name = overview?.active_academic_year?.name || "";
                    const [start, end] = name.split(" to ");
                    const startYear = start?.slice(0, 4);
                    const endYear = end?.slice(0, 4);
                    return endYear ? `${startYear} - ${endYear}` : startYear;
                  })()
                }
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <a href="../Master">
          <button 
            className="btn btn-primary"
          >
            
            Export Master Schedule
          </button></a>
          <button 
            className="btn btn-secondary"
            onClick={loadDashboardData}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* View Toggle */}
      <div className="card mb-4">
        <div className="flex gap-4">
          {['overview', 'actions', 'analytics'].map(view => (
            <button
              key={view}
              className={`btn small ${activeView === view ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveView(view)}
            >
              {view.charAt(0).toUpperCase() + view.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content based on active view */}
      {activeView === 'overview' && (
        <OverviewView 
          overview={overview} 
          breakdowns={breakdowns}
          loading={loading}
        />
      )}

      {activeView === 'actions' && (
        <ActionsView 
          actions={actions}
          loading={loading}
        />
      )}

      {activeView === 'analytics' && (
        <AnalyticsView 
          breakdowns={breakdowns}
          overview={overview}
          loading={loading}
        />
      )}

      {/* Quick Actions - Always visible */}
      <div className="card mt-6">
        <h3>Quick Actions</h3>
        <div className="grid-3">
          {quickActions.map((action, index) => (
            <a 
              key={index} 
              href={action.path} 
              className="quick-action-card"
            >
              <div className="quick-action-icon">{action.icon}</div>
              <div className="quick-action-content">
                <div className="quick-action-title">{action.label}</div>
                <div className="quick-action-desc">{action.description}</div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}

// Sub-components for different views
function OverviewView({ overview, breakdowns, loading }) {
  if (loading && !overview) return <OverviewSkeleton />
  
  return (
    <div>
      {/* Enhanced Stats Grid */}
      <div className="grid-4 mb-6">
        <StatCard
          title="Total Sections"
          value={overview?.total_sections}
          subtitle={`${overview?.scheduled_sections} scheduled`}
          icon="🏫"
          color="var(--accent)"
          trend={breakdowns?.by_level ? calculateCoverageTrend(breakdowns.by_level) : null}
        />
        <StatCard
          title="Coverage"
          value={overview?.coverage_percentage ? `${overview.coverage_percentage}%` : 'N/A'}
          subtitle={`${overview?.unscheduled_sections} remaining`}
          icon="📊"
          color="var(--success)"
        />
        <StatCard
          title="Total Teachers"
          value={overview?.total_teachers}
          subtitle={`${breakdowns?.teacher_load_distribution ? getHighLoadTeachers(breakdowns.teacher_load_distribution) : 0} near capacity`}
          icon="👨‍🏫"
          color="var(--warning)"
        />
        <StatCard
          title="Classes Scheduled"
          value={overview?.total_classes}
          subtitle={`${breakdowns?.by_day ? getBusiestDay(breakdowns.by_day) : 'N/A'} busiest`}
          icon="📚"
          color="var(--info)"
        />
      </div>

      {/* Level Breakdown */}
      <div className="grid-2 gap-4">
        <div className="card">
          <h3>Coverage by Level</h3>
          <LevelBreakdown breakdown={breakdowns?.by_level} />
        </div>
        
        <div className="card">
          <h3>Recent Activity</h3>
          <RecentActivity />
        </div>
      </div>
    </div>
  )
}

function ActionsView({ actions, loading }) {
  if (loading && !actions) return <ActionsSkeleton />
  
  const hasCriticalActions = actions?.critical?.length > 0
  const hasWarningActions = actions?.warning?.length > 0
  const hasInfoActions = actions?.info?.length > 0

  if (!hasCriticalActions && !hasWarningActions && !hasInfoActions) {
    return (
      <div className="card text-center p-8">
        <div style={{fontSize: '48px', marginBottom: '16px'}}>🎉</div>
        <h3>All Caught Up!</h3>
        <p className="caption">No action items requiring attention.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Critical Actions */}
      {hasCriticalActions && (
        <div className="card border-l-4 border-l-red-500">
          <h3 className="text-red-700">🚨 Critical Issues</h3>
          <div className="space-y-3">
            {actions.critical.map((action, index) => (
              <ActionItem key={index} action={action} severity="critical" />
            ))}
          </div>
        </div>
      )}

      {/* Warning Actions */}
      {hasWarningActions && (
        <div className="card border-l-4 border-l-yellow-500">
          <h3 className="text-yellow-700">⚠️ Warnings</h3>
          <div className="space-y-3">
            {actions.warning.map((action, index) => (
              <ActionItem key={index} action={action} severity="warning" />
            ))}
          </div>
        </div>
      )}

      {/* Info Actions */}
      {hasInfoActions && (
        <div className="card">
          <h3>📝 Recent Activity</h3>
          <div className="space-y-3">
            {actions.info.map((action, index) => (
              <ActionItem key={index} action={action} severity="info" />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function AnalyticsView({ breakdowns, overview, loading }) {
  if (loading && !breakdowns) return <AnalyticsSkeleton />
  
  return (
    <div className="grid-2 gap-4">
      {/* Schedule Distribution by Day */}
      <div className="card">
        <h3>Schedule Distribution by Day</h3>
        <DayDistributionChart data={breakdowns?.by_day} />
      </div>

      {/* Teacher Load Distribution */}
      <div className="card">
        <h3>Teacher Workload Distribution</h3>
        <LoadDistributionChart data={breakdowns?.teacher_load_distribution} />
      </div>

      {/* System Status */}
      <div className="card">
        <h3>System Status</h3>
        <SystemStatus />
      </div>

      {/* Coverage Details */}
      <div className="card">
        <h3>Coverage Details</h3>
        <CoverageDetails overview={overview} />
      </div>
    </div>
  )
}

function RecentActivity() {
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadRecentActivity()
  }, [])

  const loadRecentActivity = async () => {
    try {
      // Use existing notifications or create a new endpoint
      const response = await apiClient.getNotifications({ limit: 5 })
      if (response.ok) {
        setActivities(response.data)
      }
    } catch (error) {
      console.error('Failed to load recent activity:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div className="skeleton" style={{height: '100px'}}></div>

  return (
    <div className="space-y-3">
      {activities.slice(0, 5).map((activity, index) => (
        <div key={index} className="activity-item">
          <div className="activity-message">{activity.message}</div>
          <div className="activity-time caption">
            {new Date(activity.created_at).toLocaleDateString()}
          </div>
        </div>
      ))}
      {activities.length === 0 && (
        <div className="text-center caption">No recent activity</div>
      )}
    </div>
  )
}

function DayDistributionChart({ data }) {
  if (!data) return <div className="caption">No data available</div>
  
  const maxValue = Math.max(...Object.values(data))
  
  return (
    <div className="space-y-2">
      {Object.entries(data).map(([day, count]) => (
        <div key={day} className="chart-row">
          <div className="chart-label">{day.slice(0, 3)}</div>
          <div className="chart-bar">
            <div 
              className="chart-bar-fill"
              style={{ width: `${(count / maxValue) * 100}%` }}
            ></div>
          </div>
          <div className="chart-value">{count}</div>
        </div>
      ))}
    </div>
  )
}

function LoadDistributionChart({ data }) {
  if (!data) return <div className="caption">No data available</div>
  
  return (
    <div className="space-y-2">
      {Object.entries(data).map(([range, count]) => (
        <div key={range} className="chart-row">
          <div className="chart-label">{range} hrs</div>
          <div className="chart-bar">
            <div 
              className="chart-bar-fill"
              style={{ width: `${(count / Math.max(...Object.values(data))) * 100}%` }}
            ></div>
          </div>
          <div className="chart-value">{count} teachers</div>
        </div>
      ))}
    </div>
  )
}

function SystemStatus() {
  return (
    <div className="space-y-2">
      <div className="status-item">
        <span className="status-dot online"></span>
        <span>Database</span>
        <span className="status-text online">Connected</span>
      </div>
      <div className="status-item">
        <span className="status-dot online"></span>
        <span>API</span>
        <span className="status-text online">Operational</span>
      </div>
      <div className="status-item">
        <span className="status-dot online"></span>
        <span>Authentication</span>
        <span className="status-text online">Active</span>
      </div>
    </div>
  )
}

function CoverageDetails({ overview }) {
  if (!overview) return <div className="caption">No data available</div>
  
  return (
    <div className="space-y-3">
      <div className="coverage-item">
        <span>Total Sections:</span>
        <span>{overview.total_sections}</span>
      </div>
      <div className="coverage-item">
        <span>Scheduled:</span>
        <span className="text-success">{overview.scheduled_sections}</span>
      </div>
      <div className="coverage-item">
        <span>Unscheduled:</span>
        <span className="text-warning">{overview.unscheduled_sections}</span>
      </div>
      <div className="coverage-item">
        <span>Coverage:</span>
        <span className="text-accent">{overview.coverage_percentage}%</span>
      </div>
    </div>
  )
}

// Helper Components (these were defined but missing some implementations)
function StatCard({ title, value, subtitle, icon, color, trend }) {
  return (
    <div className="card text-center stat-card">
      <div className="stat-icon" style={{ color }}>{icon}</div>
      <div className="stat-value">{value || 0}</div>
      <div className="stat-title">{title}</div>
      {subtitle && <div className="stat-subtitle">{subtitle}</div>}
      {trend && <div className={`stat-trend ${trend.direction}`}>{trend.value}</div>}
    </div>
  )
}

function ActionItem({ action, severity }) {
  const severityIcons = {
    critical: '🚨',
    warning: '⚠️',
    info: '📝'
  }

  return (
    <div className={`action-item action-item-${severity}`}>
      <div className="action-header">
        <span className="action-icon">{severityIcons[severity]}</span>
        <div className="action-title">
          {action.title} <span className="action-count">({action.count})</span>
        </div>
        {action.action_url && (
          <a href={action.action_url} className="btn small ml-auto">
            View
          </a>
        )}
      </div>
      
      {action.items && action.items.length > 0 && (
        <div className="action-items">
          {action.items.slice(0, 3).map((item, index) => (
            <div key={index} className="action-item-detail">
              {item.name || item.title}
            </div>
          ))}
          {action.items.length > 3 && (
            <div className="action-more">
              +{action.items.length - 3} more...
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function LevelBreakdown({ breakdown }) {
  if (!breakdown) return <div className="caption">No data available</div>
  
  return (
    <div className="space-y-3">
      {Object.entries(breakdown).map(([level, data]) => (
        <div key={level} className="level-breakdown-item">
          <div className="flex-between">
            <span className="level-name">{level}</span>
            <span className="level-coverage">{data.coverage}%</span>
          </div>
          <div className="level-bar">
            <div 
              className="level-bar-fill"
              style={{ width: `${data.coverage}%` }}
            ></div>
          </div>
          <div className="level-stats caption">
            {data.scheduled}/{data.total} sections scheduled
          </div>
        </div>
      ))}
    </div>
  )
}

// Skeleton Loaders
function DashboardSkeleton() {
  return (
    <div className="dashboard-container">
      <div className="flex-between mb-6">
        <div className="skeleton" style={{height: '32px', width: '200px'}}></div>
        <div className="skeleton" style={{height: '40px', width: '180px'}}></div>
      </div>
      
      <div className="grid-4 mb-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="card">
            <div className="skeleton" style={{height: '60px'}}></div>
          </div>
        ))}
      </div>
      
      <div className="grid-2 gap-4">
        <div className="card">
          <div className="skeleton" style={{height: '200px'}}></div>
        </div>
        <div className="card">
          <div className="skeleton" style={{height: '200px'}}></div>
        </div>
      </div>
    </div>
  )
}

function OverviewSkeleton() {
  return <div className="skeleton" style={{height: '400px'}}></div>
}

function ActionsSkeleton() {
  return <div className="skeleton" style={{height: '300px'}}></div>
}

function AnalyticsSkeleton() {
  return <div className="skeleton" style={{height: '400px'}}></div>
}

// Utility functions
function calculateCoverageTrend(breakdown) {
  if (!breakdown) return null
  const totalCoverage = Object.values(breakdown).reduce((sum, level) => sum + level.coverage, 0)
  const averageCoverage = totalCoverage / Object.keys(breakdown).length
  return {
    value: `${Math.round(averageCoverage)}% avg`,
    direction: averageCoverage > 80 ? 'positive' : averageCoverage > 60 ? 'neutral' : 'negative'
  }
}

function getHighLoadTeachers(distribution) {
  if (!distribution) return 0
  return (distribution['31-40'] || 0) + (distribution['41+'] || 0)
}

function getBusiestDay(dayDistribution) {
  if (!dayDistribution) return 'N/A'
  const busiest = Object.entries(dayDistribution).reduce((a, b) => a[1] > b[1] ? a : b)
  return busiest[0].slice(0, 3) // Return abbreviated day name
}

