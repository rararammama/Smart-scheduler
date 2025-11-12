// frontend/src/components/Scheduler/Scheduler.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Card, Input, Select, Button, message, Progress, Modal, Space, Tag } from 'antd';
import { SearchOutlined, UserOutlined, ClockCircleOutlined, DeleteOutlined, SaveOutlined, ReloadOutlined } from '@ant-design/icons';
import apiClient from '../utils/apiClient';
import './Scheduler.css';

const { Option } = Select;

const Scheduler = () => {
  // State management
  const [sections, setSections] = useState([]);
  const [selectedSections, setSelectedSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [teacherPopup, setTeacherPopup] = useState(null);
  const [conflicts, setConflicts] = useState([]);
  const [schedulingProgress, setSchedulingProgress] = useState({});

  // Time grid configuration
  const timeSlots = [
    { start: '07:00', end: '07:30', label: 'Homeroom' },
    { start: '07:30', end: '08:30', label: 'Period 1' },
    { start: '08:30', end: '09:30', label: 'Period 2' },
    { start: '09:30', end: '10:30', label: 'Period 3' },
    { start: '10:30', end: '10:45', label: 'Recess' },
    { start: '10:45', end: '11:45', label: 'Period 4' },
    { start: '11:45', end: '12:45', label: 'Period 5' },
    { start: '12:45', end: '13:30', label: 'Lunch' },
    { start: '13:30', end: '14:30', label: 'Period 6' },
    { start: '14:30', end: '15:30', label: 'Period 7' },
  ];

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // Load initial data
  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [sectionsRes, teachersRes] = await Promise.all([
        apiClient.getSections(),
        apiClient.getTeachers()
      ]);

      if (sectionsRes.ok) setSections(sectionsRes.data);
      if (teachersRes.ok) setTeachers(teachersRes.data);
    } catch (error) {
      console.error('Failed to load initial data:', error);
      message.error('Failed to load initial data');
    } finally {
      setLoading(false);
    }
  };

  // Load section-specific data when sections are selected
  useEffect(() => {
    if (selectedSections.length > 0) {
      loadSectionData();
    } else {
      setSubjects([]);
      setSchedules([]);
      setSchedulingProgress({});
    }
  }, [selectedSections]);

  const loadSectionData = async () => {
    if (selectedSections.length === 0) return;

    setLoading(true);
    try {
      const sectionId = selectedSections[0];
      
      const [subjectsRes, schedulesRes, progressRes] = await Promise.all([
        apiClient.getCurriculumRequirements(sectionId),
        apiClient.getSchedules({ section_id: sectionId }),
        apiClient.getSchedulingProgress(sectionId)
      ]);

      if (subjectsRes.ok) {
        const subjectsData = subjectsRes.data.requirements || subjectsRes.data;
        setSubjects(subjectsData);
        
        // Load subject progress for each subject
        const progressPromises = subjectsData.map(subject => 
          apiClient.getSubjectProgress(sectionId, subject.id)
        );
        const progressResults = await Promise.all(progressPromises);
        
        const progressMap = {};
        progressResults.forEach((result, index) => {
          if (result.ok) {
            progressMap[subjectsData[index].id] = result.data;
          }
        });
        setSchedulingProgress(progressMap);
      }

      if (schedulesRes.ok) setSchedules(schedulesRes.data);
      if (progressRes.ok) setSchedulingProgress(prev => ({ ...prev, overall: progressRes.data }));

    } catch (error) {
      console.error('Failed to load section data:', error);
      message.error('Failed to load section data');
    } finally {
      setLoading(false);
    }
  };

  // Filter sections based on search
  const filteredSections = sections.filter(section =>
    section.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    section.level?.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Handle section selection
  const toggleSectionSelection = (sectionId) => {
    setSelectedSections(prev =>
      prev.includes(sectionId)
        ? prev.filter(id => id !== sectionId)
        : [sectionId]
    );
  };

  // Handle drag end
  const handleDragEnd = async (result) => {
    if (!result.destination) return;

    const { source, destination, draggableId } = result;
    
    // If dragging from subjects dock to time grid
    if (source.droppableId === 'subjects-dock' && destination.droppableId.startsWith('time-slot-')) {
      const [day, timeSlot] = destination.droppableId.replace('time-slot-', '').split('-');
      const subject = subjects.find(s => s.id.toString() === draggableId);
      
      if (subject) {
        setTeacherPopup({
          subject,
          day,
          timeSlot,
          position: result.destination
        });
      }
    }
    
    // If moving existing schedule
    if (source.droppableId.startsWith('time-slot-') && destination.droppableId.startsWith('time-slot-')) {
      const [sourceDay, sourceTimeSlot] = source.droppableId.replace('time-slot-', '').split('-');
      const [destDay, destTimeSlot] = destination.droppableId.replace('time-slot-', '').split('-');
      
      const schedule = schedules.find(s => 
        s.id.toString() === draggableId && 
        s.day === sourceDay && 
        getTimeSlotKey(s) === sourceTimeSlot
      );

      if (schedule) {
        await moveSchedule(schedule, destDay, destTimeSlot);
      }
    }
  };

  // Move schedule to new time slot
  const moveSchedule = async (schedule, newDay, newTimeSlot) => {
    const timeSlot = timeSlots.find(ts => getTimeSlotKey(ts) === newTimeSlot);
    if (!timeSlot) return;

    const moveRequest = {
      schedule_id: schedule.id,
      new_day: newDay,
      new_time_start: timeSlot.start,
      new_time_end: timeSlot.end
    };

    try {
      // Validate move first
      const validation = await apiClient.validateMove(moveRequest);
      
      if (validation.ok && validation.data.success) {
        // Execute the move
        const result = await apiClient.executeDragDrop(moveRequest);
        
        if (result.ok && result.data.success) {
          await loadSectionData();
          setConflicts([]);
          message.success('Schedule moved successfully');
        } else {
          setConflicts(result.data.conflicts || []);
          message.error('Failed to move schedule due to conflicts');
        }
      } else {
        setConflicts(validation.data.conflicts || []);
        message.error('Schedule move has conflicts');
      }
    } catch (error) {
      console.error('Failed to move schedule:', error);
      message.error('Failed to move schedule');
    }
  };

  // Handle teacher assignment
  const handleTeacherAssignment = async (teacherId, duration = 1) => {
    if (!teacherPopup) return;

    const { subject, day, timeSlot } = teacherPopup;
    const timeSlotObj = timeSlots.find(ts => getTimeSlotKey(ts) === timeSlot);
    if (!timeSlotObj) return;

    // Calculate end time based on duration
    const startTime = timeSlotObj.start;
    const endTime = calculateEndTime(startTime, duration);

    const scheduleData = {
      section_id: selectedSections[0],
      subject_id: subject.id,
      teacher_id: teacherId,
      day: day,
      time_start: startTime,
      time_end: endTime,
      academic_year_id: null
    };

    try {
      // Preview first
      const preview = await apiClient.previewSchedule(scheduleData);
      
      if (preview.ok && preview.data.valid) {
        // Create the schedule
        const result = await apiClient.createScheduleWithValidation(scheduleData);
        
        if (result.ok && result.data.success) {
          await loadSectionData();
          setTeacherPopup(null);
          setConflicts([]);
          message.success('Schedule created successfully');
        } else {
          setConflicts(result.data.conflicts || []);
          message.error('Failed to create schedule due to conflicts');
        }
      } else {
        setConflicts(preview.data.conflicts || []);
        message.error('Schedule has conflicts');
      }
    } catch (error) {
      console.error('Failed to create schedule:', error);
      message.error('Failed to create schedule');
    }
  };

  // Calculate end time based on duration
  const calculateEndTime = (startTime, duration) => {
    const [hours, minutes] = startTime.split(':').map(Number);
    const totalMinutes = hours * 60 + minutes + (duration * 60);
    const endHours = Math.floor(totalMinutes / 60);
    const endMinutes = totalMinutes % 60;
    return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
  };

  // Get time slot key
  const getTimeSlotKey = (timeSlot) => {
    if (typeof timeSlot === 'object') {
      return `${timeSlot.start}-${timeSlot.end}`.replace(/:/g, '');
    }
    return timeSlot;
  };

  // Get schedules for specific day and time slot
  const getSchedulesForSlot = (day, timeSlotKey) => {
    return schedules.filter(schedule => 
      schedule.day === day && 
      getTimeSlotKey({ start: schedule.time_start, end: schedule.time_end }) === timeSlotKey
    );
  };

  // Get subject progress
  const getSubjectProgress = (subjectId) => {
    return schedulingProgress[subjectId] || { scheduled_hours: 0, required_hours: subjectId ? 3 : 0 };
  };

  // Handle schedule deletion
  const handleDeleteSchedule = async (scheduleId) => {
    try {
      const result = await apiClient.deleteSchedule(scheduleId);
      if (result.ok) {
        await loadSectionData();
        message.success('Schedule deleted successfully');
      }
    } catch (error) {
      console.error('Failed to delete schedule:', error);
      message.error('Failed to delete schedule');
    }
  };

  // Handle save schedule
  const handleSaveSchedule = async () => {
    if (selectedSections.length === 0) {
      message.warning('Please select a section first');
      return;
    }

    try {
      const result = await apiClient.saveSchedule(selectedSections[0]);
      if (result.ok) {
        message.success('Schedule saved successfully');
      } else {
        message.error('Failed to save schedule');
      }
    } catch (error) {
      console.error('Failed to save schedule:', error);
      message.error('Failed to save schedule');
    }
  };

  // Handle reset schedule
  const handleResetSchedule = async () => {
    if (selectedSections.length === 0) {
      message.warning('Please select a section first');
      return;
    }

    Modal.confirm({
      title: 'Reset Schedule',
      content: 'Are you sure you want to reset the schedule? This will remove all scheduled subjects.',
      okText: 'Yes, Reset',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          const result = await apiClient.resetSchedule(selectedSections[0]);
          if (result.ok) {
            await loadSectionData();
            message.success('Schedule reset successfully');
          } else {
            message.error('Failed to reset schedule');
          }
        } catch (error) {
          console.error('Failed to reset schedule:', error);
          message.error('Failed to reset schedule');
        }
      }
    });
  };

  // Render section selection bar
  const renderSectionSelectionBar = () => (
    <div className="section-selection-bar">
      <div className="selection-header">
        <h2>Select Section</h2>
        {selectedSections.length > 0 && (
          <div className="selected-section-display">
            Currently scheduling: {sections.find(s => s.id === selectedSections[0])?.name}
          </div>
        )}
      </div>
      
      <div className="search-section">
        <Input
          placeholder="Search sections by name or level..."
          prefix={<SearchOutlined />}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
      </div>

      <div className="sections-horizontal">
        {filteredSections.map(section => {
          const progress = schedulingProgress.overall;
          const isSelected = selectedSections.includes(section.id);
          
          return (
            <div
              key={section.id}
              className={`section-card ${isSelected ? 'selected' : ''}`}
              onClick={() => toggleSectionSelection(section.id)}
            >
              <div className="card-header">
                <h4>{section.name}</h4>
                <div className="level-badge">{section.level?.name}</div>
              </div>
              
              <div className="card-details">
                <div className="detail-item">
                  <span className="label">Strand:</span>
                  <span className="value">{section.strand?.name || 'N/A'}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Students:</span>
                  <span className="value">{section.student_count || 0}</span>
                </div>
              </div>

              {progress && (
                <div className="progress-section">
                  <Progress 
                    percent={Math.round(progress.percentage)} 
                    size="small" 
                    status={progress.percentage === 100 ? 'success' : 'active'}
                  />
                  <span className="progress-text">
                    {progress.scheduled_subjects_count}/{progress.total_subjects_count} subjects scheduled
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  // Render control bar
  const renderControlBar = () => (
    <div className="control-bar">
      <div className="selection-info">
        {selectedSections.length > 0 ? (
          <>
            <span>Active Section:</span>
            <div className="current-selection">
              {sections.find(s => s.id === selectedSections[0])?.name}
            </div>
            {schedulingProgress.overall && (
              <span>
                Progress: {schedulingProgress.overall.scheduled_subjects_count}/
                {schedulingProgress.overall.total_subjects_count} subjects
              </span>
            )}
          </>
        ) : (
          <span>No section selected</span>
        )}
      </div>
      
      <div className="control-actions">
        <Button 
          className="action-btn reset"
          icon={<ReloadOutlined />}
          onClick={handleResetSchedule}
          disabled={selectedSections.length === 0}
        >
          Reset Schedule
        </Button>
        <Button 
          className="action-btn save"
          icon={<SaveOutlined />}
          onClick={handleSaveSchedule}
          disabled={selectedSections.length === 0}
        >
          Save Schedule
        </Button>
      </div>
    </div>
  );

  // Render subjects dock
  const renderSubjectsDock = () => (
    <Card title="Available Subjects" className="subjects-dock">
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="subjects-dock">
          {(provided) => (
            <div
              {...provided.droppableProps}
              ref={provided.innerRef}
              className="subjects-list"
            >
              {subjects.map((subject, index) => {
                const progress = getSubjectProgress(subject.id);
                const isScheduled = progress.scheduled_hours >= progress.required_hours;
                const progressPercent = progress.required_hours > 0 
                  ? (progress.scheduled_hours / progress.required_hours) * 100 
                  : 0;
                
                return (
                  <Draggable
                    key={subject.id}
                    draggableId={subject.id.toString()}
                    index={index}
                  >
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        {...provided.dragHandleProps}
                        className={`subject-item ${snapshot.isDragging ? 'dragging' : ''} ${isScheduled ? 'scheduled' : ''}`}
                      >
                        <div className="subject-header">
                          <div className="subject-name">{subject.name}</div>
                          <div className="subject-code">{subject.code}</div>
                        </div>
                        <div className="subject-progress">
                          <Space direction="vertical" style={{ width: '100%' }}>
                            <Progress 
                              percent={Math.round(progressPercent)} 
                              size="small" 
                              status={progressPercent === 100 ? 'success' : 'active'}
                            />
                            <div className="progress-text">
                              <ClockCircleOutlined /> {progress.scheduled_hours}/{progress.required_hours} hours
                            </div>
                          </Space>
                        </div>
                      </div>
                    )}
                  </Draggable>
                );
              })}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </Card>
  );

  // Render time grid
  const renderTimeGrid = () => (
    <Card title="Schedule Grid" className="time-grid-card">
      <div className="time-grid">
        <div className="time-grid-header">
          <div className="time-slot-label">Time Slots</div>
          {days.map(day => (
            <div key={day} className="day-header">{day}</div>
          ))}
        </div>

        <DragDropContext onDragEnd={handleDragEnd}>
          {timeSlots.map(timeSlot => (
            <div key={getTimeSlotKey(timeSlot)} className="time-slot-row">
              <div className="time-slot-label">
                <div className="slot-name">{timeSlot.label}</div>
                <div className="time-range">{timeSlot.start} - {timeSlot.end}</div>
              </div>
              
              {days.map(day => (
                <Droppable
                  key={`${day}-${getTimeSlotKey(timeSlot)}`}
                  droppableId={`time-slot-${day}-${getTimeSlotKey(timeSlot)}`}
                >
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`time-slot-cell ${snapshot.isDraggingOver ? 'drag-over' : ''}`}
                    >
                      {getSchedulesForSlot(day, getTimeSlotKey(timeSlot)).map((schedule, index) => (
                        <Draggable
                          key={schedule.id}
                          draggableId={schedule.id.toString()}
                          index={index}
                        >
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`schedule-card ${snapshot.isDragging ? 'dragging' : ''} ${conflicts.some(c => c.schedule_id === schedule.id) ? 'conflict' : ''}`}
                            >
                              <div className="schedule-content">
                                <div className="schedule-subject">{schedule.subject.name}</div>
                                <div className="schedule-teacher">
                                  <UserOutlined /> {schedule.teacher.name}
                                </div>
                                <div className="schedule-time">
                                  {schedule.time_start} - {schedule.time_end}
                                </div>
                              </div>
                              <Button
                                type="text"
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                                className="delete-schedule"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteSchedule(schedule.id);
                                }}
                              />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              ))}
            </div>
          ))}
        </DragDropContext>
      </div>
    </Card>
  );

  // Render teacher assignment modal
  const renderTeacherModal = () => {
    if (!teacherPopup) return null;

    const timeSlot = timeSlots.find(ts => getTimeSlotKey(ts) === teacherPopup.timeSlot);

    return (
      <Modal
        title={`Assign Teacher - ${teacherPopup.subject.name}`}
        open={!!teacherPopup}
        onCancel={() => setTeacherPopup(null)}
        footer={[
          <Button key="cancel" onClick={() => setTeacherPopup(null)}>
            Cancel
          </Button>,
          <Button 
            key="assign" 
            type="primary" 
            onClick={() => {
              const teacherSelect = document.getElementById('teacher-select');
              const durationSelect = document.getElementById('duration-select');
              if (teacherSelect?.value) {
                handleTeacherAssignment(
                  parseInt(teacherSelect.value),
                  parseFloat(durationSelect?.value || 1)
                );
              }
            }}
          >
            Assign & Schedule
          </Button>,
        ]}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <div>
            <strong>Schedule Details:</strong>
            <div>Day: {teacherPopup.day}</div>
            <div>Time: {timeSlot?.label} ({timeSlot?.start} - {timeSlot?.end})</div>
          </div>

          <div>
            <label htmlFor="duration-select">Duration (hours):</label>
            <Select 
              id="duration-select"
              defaultValue="1" 
              style={{ width: '100%', marginTop: 8 }}
            >
              {[1, 1.5, 2, 2.5, 3].map(duration => (
                <Option key={duration} value={duration}>
                  {duration} hour{duration > 1 ? 's' : ''}
                </Option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="teacher-select">Select Teacher:</label>
            <Select 
              id="teacher-select"
              placeholder="Choose a teacher..." 
              style={{ width: '100%', marginTop: 8 }}
              showSearch
              optionFilterProp="children"
              filterOption={(input, option) =>
                option.children.toLowerCase().includes(input.toLowerCase())
              }
            >
              {teachers.map(teacher => (
                <Option key={teacher.id} value={teacher.id}>
                  {teacher.name} ({teacher.email})
                </Option>
              ))}
            </Select>
          </div>
        </Space>
      </Modal>
    );
  };

  // Render conflicts
  const renderConflicts = () => {
    if (conflicts.length === 0) return null;

    return (
      <Card title="Schedule Conflicts" type="inner" className="conflicts-panel" style={{ borderColor: '#ff4d4f', marginBottom: '20px' }}>
        {conflicts.map((conflict, index) => (
          <div key={index} className="conflict-item">
            <div style={{ color: '#ff4d4f', fontWeight: 'bold' }}>
              {conflict.type} Conflict:
            </div>
            <div>{conflict.message}</div>
            {conflict.details && (
              <div style={{ fontSize: '12px', color: '#666', marginTop: 4 }}>
                {conflict.details}
              </div>
            )}
          </div>
        ))}
      </Card>
    );
  };

  if (loading && selectedSections.length === 0) {
    return (
      <div className="scheduler-container">
        <div style={{ textAlign: 'center', padding: '50px' }}>
          Loading scheduling data...
        </div>
      </div>
    );
  }

  return (
    <div className="scheduler-container">
      <div className="scheduler-header">
        <h1>Manual Schedule Builder</h1>
      </div>

      <div className="scheduler-layout">
        {/* Top: Section Selection Bar */}
        {renderSectionSelectionBar()}
        
        {/* Control Bar */}
        {selectedSections.length > 0 && renderControlBar()}

        {/* Main Content */}
        <div className="scheduler-main-content">
          {selectedSections.length === 0 ? (
            <Card className="no-selection-card">
              <div style={{ textAlign: 'center', padding: '50px' }}>
                <h2>Select a Section to Start Scheduling</h2>
                <p>Choose a section from the top bar to view and edit its schedule</p>
              </div>
            </Card>
          ) : (
            <>
              {renderConflicts()}
              <div className="scheduling-interface">
                <div className="time-grid-container">
                  {renderTimeGrid()}
                </div>
                <div className="subjects-dock-container">
                  {renderSubjectsDock()}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {renderTeacherModal()}
    </div>
  );
};

export default Scheduler;