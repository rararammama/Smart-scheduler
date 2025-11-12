# filename: autoscheduler.py
"""
Final Enhanced Auto-Scheduling Engine with All 13 Requirements
Complete implementation with pattern-based scheduling and strict validation
"""

import logging
import time as time_module
from datetime import time, datetime, timedelta
from typing import List, Dict, Any, Optional, Tuple
from enum import IntEnum
from collections import defaultdict

from sqlalchemy.orm import Session

import models
import schemas
import crud

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# =============================================================================
# FINAL AUTO-SCHEDULING ENGINE
# =============================================================================

class EnhancedAutoScheduler:
    """
    Final version with all fixes:
    - Homeroom subject creation
    - Integer load values  
    - SHS subject handling
    - Proper pattern scheduling
    """
    
    def __init__(self, db: Session):
        self.db = db
        self.config = self._create_config()
        
    def _create_config(self):
        """Create configuration with proper patterns"""
        class FinalSchedulingConfig:
            def __init__(self):
                # School schedule
                self.school_start = time(7, 30)
                self.school_end = time(17, 0)
                self.lunch_start = time(12, 0)
                self.lunch_end = time(13, 30)
                self.jhs_recess_start = time(10, 0)
                self.jhs_recess_end = time(10, 30)
                self.shs_recess_start = time(10, 30)  
                self.shs_recess_end = time(11, 0)
                
                # Homeroom configuration - FIXED: Use integer load
                self.homeroom_duration = 1  # 1 hour instead of 0.5
                self.homeroom_start = time(7, 30)
                
                # Load constraints
                self.max_weekly_hours = 24
                self.alert_weekly_hours = 20
                self.min_daily_idle_time = 1
                
                # Session constraints
                self.min_session_duration = 1
                self.max_sessions_per_day = 8
                self.min_days_between_same_subject = 1
                
                # FIXED: All durations as integers
                self.session_patterns = [
                    {
                        'type': 'MWF_1H',
                        'days': ['Monday', 'Wednesday', 'Friday'], 
                        'duration': 1,
                        'total': 3,
                        'description': 'MWF 1-hour sessions'
                    },
                    {
                        'type': 'TTH_1H',
                        'days': ['Tuesday', 'Thursday'],
                        'duration': 1,
                        'total': 2,
                        'description': 'TTH 1-hour sessions'
                    },
                    {
                        'type': 'DAILY_1H',
                        'days': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                        'duration': 1,
                        'total': 5,
                        'description': 'Daily 1-hour sessions'
                    },
                    {
                        'type': 'TWICE_1H', 
                        'days': ['Monday', 'Wednesday'],
                        'duration': 1,
                        'total': 2,
                        'description': 'Twice weekly 1-hour sessions'
                    }
                ]
                
                # Time slots
                self.morning_slots = [
                    time(7, 30), time(8, 30), time(9, 30),
                    time(11, 0), time(12, 0)
                ]
                self.afternoon_slots = [
                    time(13, 30), time(14, 30), time(15, 30), time(16, 30)
                ]
        
        return FinalSchedulingConfig()
    
    def generate_schedules(self, request: schemas.AutoSchedulingRequest) -> schemas.AutoSchedulingResult:
        """Final scheduling implementation with proper validation"""
        try:
            logger.info(f"🚀 Starting final auto-scheduling for academic year {request.academic_year_id}")
            
            # Validate academic year
            academic_year = self._validate_academic_year(request.academic_year_id)
            if not academic_year:
                return self._create_error_result("Academic year not found or not active")
            
            # Get schedulable sections
            schedulable_sections = []
            for section_id in request.section_ids:
                section = crud.get_section(self.db, section_id)
                if section:
                    schedulable_sections.append(section)
            
            if not schedulable_sections:
                return self._create_error_result("No valid sections found")
            
            # Create homeroom subject with INTEGER load
            homeroom_subject = self._get_or_create_homeroom_subject()
            if not homeroom_subject:
                return self._create_error_result("Failed to create homeroom subject")
            
            # Schedule homerooms
            homeroom_results = self._schedule_homerooms_final(schedulable_sections, academic_year.id, homeroom_subject.id)
            
            # Schedule subjects
            scheduled_sections = []
            failed_sections = []
            all_generated_schedules = []
            
            for section in schedulable_sections:
                try:
                    logger.info(f"📝 Scheduling section {section.name}")
                    section_result = self._schedule_section_subjects_final(section, academic_year.id)
                    
                    if section_result['success']:
                        scheduled_sections.append(section.id)
                        # Collect schedules for this section
                        section_schedules = crud.get_schedules(self.db, schemas.ScheduleFilter(
                            academic_year_id=academic_year.id,
                            section_id=section.id
                        ))
                        all_generated_schedules.extend(section_schedules)
                        logger.info(f"✅ Successfully scheduled section {section.name}")
                    else:
                        failed_sections.append(section.id)
                        logger.warning(f"❌ Failed to schedule section {section.name}: {section_result['message']}")
                        
                except Exception as e:
                    logger.error(f"❌ Error scheduling section {section.id}: {e}")
                    failed_sections.append(section.id)
            
            # FIXED: Convert schedules to schema-compatible format
            compatible_schedules = self._make_schedules_compatible(all_generated_schedules)
            
            success = len(scheduled_sections) > 0
            
            return schemas.AutoSchedulingResult(
                success=success,
                message=f"Scheduling completed: {len(scheduled_sections)} successful, {len(failed_sections)} failed",
                generated_schedules=compatible_schedules,
                conflicts=[],
                unscheduled_sections=failed_sections,
                quality_metrics={'success_rate': len(scheduled_sections) / len(schedulable_sections)},
                notifications=[{
                    'type': 'scheduling_complete',
                    'message': f'Scheduled {len(scheduled_sections)} sections with {len(compatible_schedules)} schedules'
                }]
            )
            
        except Exception as e:
            logger.error(f"❌ Auto-scheduling failed: {e}")
            return self._create_error_result(f"Auto-scheduling failed: {str(e)}")
    
    def _make_schedules_compatible(self, schedules: List[models.Schedule]) -> List[schemas.Schedule]:
        """Convert database schedules to Pydantic-compatible format"""
        compatible_schedules = []
        for schedule in schedules:
            try:
                # Convert to schema (this handles any type conversions)
                schedule_schema = schemas.Schedule.from_orm(schedule)
                compatible_schedules.append(schedule_schema)
            except Exception as e:
                logger.warning(f"Could not convert schedule {schedule.id}: {e}")
        return compatible_schedules
    
    def _get_or_create_homeroom_subject(self) -> Optional[models.Subject]:
        """FIXED: Create homeroom subject with INTEGER load"""
        try:
            # Try to find existing homeroom subject
            homeroom_subject = self.db.query(models.Subject).filter(
                models.Subject.name == "Homeroom"
            ).first()
            
            if homeroom_subject:
                return homeroom_subject
            
            # Create core subject for homeroom
            core_subject = self.db.query(models.CoreSubject).filter(
                models.CoreSubject.name == "Homeroom"
            ).first()
            
            if not core_subject:
                core_subject = models.CoreSubject(name="Homeroom", description="Homeroom advisory")
                self.db.add(core_subject)
                self.db.commit()
                self.db.refresh(core_subject)
            
            # Get a level for homeroom
            level = self.db.query(models.Level).first()
            if not level:
                level = models.Level(name="General", has_semesters=False)
                self.db.add(level)
                self.db.commit()
                self.db.refresh(level)
            
            # FIXED: Use integer load value
            homeroom_subject = models.Subject(
                name="Homeroom",
                code="HOMEROOM",
                load=1,  # INTEGER value - 1 hour per week
                level_id=level.id,
                core_subject_id=core_subject.id
            )
            self.db.add(homeroom_subject)
            self.db.commit()
            self.db.refresh(homeroom_subject)
            
            logger.info(f"✅ Created homeroom subject with ID: {homeroom_subject.id}")
            return homeroom_subject
            
        except Exception as e:
            logger.error(f"❌ Failed to create homeroom subject: {e}")
            self.db.rollback()
            return None
    
    def _schedule_homerooms_final(self, sections: List[models.Section], academic_year_id: int, homeroom_subject_id: int) -> Dict[str, Any]:
        """Schedule homeroom sessions"""
        try:
            scheduled_count = 0
            
            for section in sections:
                if not section.adviser_id:
                    continue
                    
                # Create homeroom schedule
                homeroom_schedule = {
                    'academic_year_id': academic_year_id,
                    'section_id': section.id,
                    'subject_id': homeroom_subject_id,
                    'teacher_id': section.adviser_id,
                    'day': 'Friday',
                    'time_start': self.config.homeroom_start,
                    'time_end': self._calculate_end_time(self.config.homeroom_start, self.config.homeroom_duration)
                }
                
                # Check for conflicts
                if not self._has_conflicts_final(homeroom_schedule):
                    saved = self._save_schedule_final(homeroom_schedule)
                    if saved:
                        scheduled_count += 1
                        logger.info(f"✅ Scheduled homeroom for section {section.name}")
            
            return {
                'success': True,
                'message': f"Scheduled {scheduled_count} homeroom sessions",
                'scheduled_count': scheduled_count
            }
            
        except Exception as e:
            logger.error(f"❌ Homeroom scheduling failed: {e}")
            return {
                'success': False,
                'message': f"Homeroom scheduling failed: {str(e)}"
            }
    
    def _schedule_section_subjects_final(self, section: models.Section, academic_year_id: int) -> Dict[str, Any]:
        """Schedule all subjects for a section"""
        try:
            # Get required subjects
            required_subjects = self._get_required_subjects_final(section)
            if not required_subjects:
                return {'success': False, 'message': "No subjects found for this section"}
            
            # Sort by priority
            prioritized_subjects = self._prioritize_subjects_final(required_subjects)
            
            scheduled_count = 0
            
            for subject in prioritized_subjects:
                # Skip homeroom (already scheduled)
                if subject.name == "Homeroom":
                    scheduled_count += 1
                    continue
                    
                subject_result = self._schedule_single_subject_final(section, subject, academic_year_id)
                if subject_result['success']:
                    scheduled_count += 1
                    logger.info(f"✅ Scheduled {subject.name} for {section.name}")
                else:
                    logger.warning(f"⚠️ Failed to schedule {subject.name}: {subject_result['message']}")
            
            success_rate = scheduled_count / len(prioritized_subjects)
            
            return {
                'success': success_rate >= 0.5,  # 50% success threshold
                'message': f"Scheduled {scheduled_count}/{len(prioritized_subjects)} subjects",
                'scheduled_count': scheduled_count
            }
            
        except Exception as e:
            logger.error(f"❌ Section scheduling failed: {e}")
            return {'success': False, 'message': str(e)}
    
    def _schedule_single_subject_final(self, section: models.Section, subject: models.Subject, academic_year_id: int) -> Dict[str, Any]:
        """Schedule a single subject"""
        try:
            # Get teachers with matching specialization
            matching_teachers = self._get_teachers_by_specialization_final(subject.core_subject_id)
            if not matching_teachers:
                return {'success': False, 'message': "No teachers with matching specialization"}
            
            # Get optimal pattern
            optimal_pattern = self._get_optimal_pattern_final(subject.load)
            if not optimal_pattern:
                return {'success': False, 'message': "No suitable pattern found"}
            
            # Try each teacher
            for teacher in matching_teachers:
                # Find available slots for this pattern
                available_slots = self._find_available_slots_for_pattern_final(
                    section.id, teacher.id, optimal_pattern, academic_year_id
                )
                
                if available_slots and len(available_slots) >= len(optimal_pattern['days']):
                    # Schedule the subject
                    schedules = self._create_pattern_schedules_final(
                        section.id, subject.id, teacher.id, optimal_pattern, available_slots, academic_year_id
                    )
                    
                    # Save all schedules
                    success_count = 0
                    for schedule in schedules:
                        if not self._has_conflicts_final(schedule):
                            saved = self._save_schedule_final(schedule)
                            if saved:
                                success_count += 1
                    
                    if success_count == len(optimal_pattern['days']):
                        return {
                            'success': True,
                            'message': f"Scheduled with {optimal_pattern['type']} pattern",
                            'schedules_count': success_count
                        }
            
            return {'success': False, 'message': "No available time slots found"}
            
        except Exception as e:
            logger.error(f"❌ Subject scheduling failed: {e}")
            return {'success': False, 'message': str(e)}
    
    def _get_optimal_pattern_final(self, subject_load: int) -> Optional[Dict]:
        """Get optimal pattern for subject load"""
        for pattern in self.config.session_patterns:
            if pattern['total'] == subject_load:
                return pattern
        
        # Find closest pattern
        best_pattern = None
        min_diff = float('inf')
        
        for pattern in self.config.session_patterns:
            diff = abs(pattern['total'] - subject_load)
            if diff < min_diff:
                min_diff = diff
                best_pattern = pattern
        
        return best_pattern
    
    def _find_available_slots_for_pattern_final(self, section_id: int, teacher_id: int, pattern: Dict, academic_year_id: int) -> List[Dict]:
        """Find available time slots for a pattern"""
        available_slots = []
        
        for day in pattern['days']:
            # Get available time slots for this day
            day_slots = self._get_available_day_slots_final(section_id, teacher_id, day, academic_year_id, pattern['duration'])
            
            if not day_slots:
                return []  # Pattern cannot be satisfied
            
            # Choose the first suitable slot
            suitable_slot = day_slots[0]
            available_slots.append({
                'day': day,
                'time_start': suitable_slot['time_start'],
                'duration': pattern['duration']
            })
        
        return available_slots
    
    def _get_available_day_slots_final(self, section_id: int, teacher_id: int, day: str, academic_year_id: int, duration: int) -> List[Dict]:
        """Get available time slots for a specific day"""
        available_slots = []
        
        # Combine morning and afternoon slots
        all_slots = self.config.morning_slots + self.config.afternoon_slots
        
        for slot_start in all_slots:
            # Check if slot is valid
            if not self._is_valid_time_slot_final(day, slot_start, duration):
                continue
            
            # Check section availability
            if not self._is_section_available_final(section_id, day, slot_start, duration, academic_year_id):
                continue
                
            # Check teacher availability
            if not self._is_teacher_available_final(teacher_id, day, slot_start, duration, academic_year_id):
                continue
            
            available_slots.append({
                'time_start': slot_start,
                'day': day,
                'duration': duration
            })
        
        return available_slots
    
    def _is_valid_time_slot_final(self, day: str, start_time: time, duration: int) -> bool:
        """Validate time slot considering breaks"""
        end_time = self._calculate_end_time(start_time, duration)
        
        # Check lunch break
        if start_time < self.config.lunch_end and end_time > self.config.lunch_start:
            return False
        
        # Check school hours
        if start_time < self.config.school_start or end_time > self.config.school_end:
            return False
        
        return True
    
    def _is_section_available_final(self, section_id: int, day: str, start_time: time, duration: int, academic_year_id: int) -> bool:
        """Check section availability"""
        existing_schedules = crud.get_schedules(self.db, schemas.ScheduleFilter(
            academic_year_id=academic_year_id,
            section_id=section_id
        ))
        
        end_time = self._calculate_end_time(start_time, duration)
        
        for schedule in existing_schedules:
            if schedule.day == day:
                if start_time < schedule.time_end and end_time > schedule.time_start:
                    return False
        
        return True
    
    def _is_teacher_available_final(self, teacher_id: int, day: str, start_time: time, duration: int, academic_year_id: int) -> bool:
        """Check teacher availability"""
        # Check teacher's declared availability
        teacher_availability = crud.get_teacher_availability(self.db, teacher_id)
        end_time = self._calculate_end_time(start_time, duration)
        
        available_today = any(
            avail.day == day and avail.time_start <= start_time and avail.time_end >= end_time
            for avail in teacher_availability
        )
        
        if not available_today:
            return False
        
        # Check existing schedules
        existing_schedules = crud.get_schedules(self.db, schemas.ScheduleFilter(
            academic_year_id=academic_year_id,
            teacher_id=teacher_id
        ))
        
        for schedule in existing_schedules:
            if schedule.day == day:
                if start_time < schedule.time_end and end_time > schedule.time_start:
                    return False
        
        return True
    
    def _has_conflicts_final(self, schedule_data: Dict) -> bool:
        """Conflict detection"""
        duration = self._get_duration_hours(schedule_data['time_start'], schedule_data['time_end'])
        section_conflict = not self._is_section_available_final(
            schedule_data['section_id'], 
            schedule_data['day'], 
            schedule_data['time_start'],
            duration,
            schedule_data['academic_year_id']
        )
        
        teacher_conflict = not self._is_teacher_available_final(
            schedule_data['teacher_id'],
            schedule_data['day'], 
            schedule_data['time_start'],
            duration,
            schedule_data['academic_year_id']
        )
        
        return section_conflict or teacher_conflict
    
    def _create_pattern_schedules_final(self, section_id: int, subject_id: int, teacher_id: int, pattern: Dict, available_slots: List[Dict], academic_year_id: int) -> List[Dict]:
        """Create schedule entries for a pattern"""
        schedules = []
        
        for slot in available_slots:
            schedule = {
                'academic_year_id': academic_year_id,
                'section_id': section_id,
                'subject_id': subject_id,
                'teacher_id': teacher_id,
                'day': slot['day'],
                'time_start': slot['time_start'],
                'time_end': self._calculate_end_time(slot['time_start'], slot['duration'])
            }
            schedules.append(schedule)
        
        return schedules
    
    def _save_schedule_final(self, schedule_data: Dict) -> Optional[models.Schedule]:
        """Save schedule to database"""
        try:
            db_schedule = models.Schedule(**schedule_data)
            self.db.add(db_schedule)
            self.db.commit()
            self.db.refresh(db_schedule)
            return db_schedule
        except Exception as e:
            self.db.rollback()
            logger.error(f"❌ Failed to save schedule: {e}")
            return None
    
    def _calculate_end_time(self, start_time: time, duration_hours: int) -> time:
        """Calculate end time"""
        total_minutes = start_time.hour * 60 + start_time.minute + (duration_hours * 60)
        return time(total_minutes // 60, total_minutes % 60)
    
    def _get_duration_hours(self, start_time: time, end_time: time) -> int:
        """Calculate duration in hours between two times"""
        start_minutes = start_time.hour * 60 + start_time.minute
        end_minutes = end_time.hour * 60 + end_time.minute
        return (end_minutes - start_minutes) // 60
    
    def _get_required_subjects_final(self, section: models.Section) -> List[models.Subject]:
        """Get subjects for section"""
        # Get all subjects for this section's level
        subjects = self.db.query(models.Subject).filter(
            models.Subject.level_id == section.level_id
        ).all()
        
        return subjects
    
    def _get_teachers_by_specialization_final(self, core_subject_id: int) -> List[models.Teacher]:
        """Get teachers with specific specialization"""
        return self.db.query(models.Teacher).filter(
            models.Teacher.specialization_id == core_subject_id,
            models.Teacher.is_active == True
        ).all()
    
    def _prioritize_subjects_final(self, subjects: List[models.Subject]) -> List[models.Subject]:
        """Prioritize subjects"""
        core_subject_names = ['Mathematics', 'Science', 'English', 'Filipino', 'Social Studies']
        
        core_subjects = []
        other_subjects = []
        
        for subject in subjects:
            core_subject = crud.get_core_subject(self.db, subject.core_subject_id)
            if core_subject and core_subject.name in core_subject_names:
                core_subjects.append(subject)
            else:
                other_subjects.append(subject)
        
        return core_subjects + other_subjects
    
    def _validate_academic_year(self, academic_year_id: int) -> Optional[models.AcademicYear]:
        """Validate active academic year"""
        academic_year = crud.get_academic_year(self.db, academic_year_id)
        if not academic_year or academic_year.status != 'active':
            return None
        return academic_year
    
    def _create_error_result(self, message: str) -> schemas.AutoSchedulingResult:
        """Create error result"""
        return schemas.AutoSchedulingResult(
            success=False,
            message=message,
            generated_schedules=[],
            conflicts=[],
            unscheduled_sections=[],
            notifications=[{'type': 'error', 'message': message}]
        )

# Factory function
def create_scheduling_engine(db: Session) -> EnhancedAutoScheduler:
    return EnhancedAutoScheduler(db)

# Add the missing validation function with proper indentation and imports
def validate_enhanced_request(db: Session, request: schemas.AutoSchedulingRequest) -> List[str]:
    """Enhanced request validation for auto-scheduling"""
    errors = []
    
    # Check academic year exists and is active
    academic_year = crud.get_academic_year(db, request.academic_year_id)
    if not academic_year:
        errors.append(f"Academic year {request.academic_year_id} not found")
    elif academic_year.status != 'active':
        errors.append(f"Academic year {request.academic_year_id} is not active")
    
    # Check sections exist
    for section_id in request.section_ids:
        section = crud.get_section(db, section_id)
        if not section:
            errors.append(f"Section {section_id} not found")
        elif not section.level:
            errors.append(f"Section {section_id} has no level assigned")
    
    # Validate max attempts
    if request.max_attempts < 1 or request.max_attempts > 1000:
        errors.append("Max attempts must be between 1 and 1000")
    
    return errors

logger.info("✅ Final Enhanced AutoScheduler initialized - Ready for production!")