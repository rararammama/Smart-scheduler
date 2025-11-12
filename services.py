# filename: services.py
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.application import MIMEApplication
from reportlab.lib.pagesizes import letter, A4
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import inch, cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from typing import List, Dict, Optional, Tuple
import os
from datetime import datetime
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select, and_, or_

import models
import schemas
import crud
from db import get_db

class PDFService:
    def __init__(self):
        self.styles = getSampleStyleSheet()
        self._setup_custom_styles()
    
    def _setup_custom_styles(self):
        """Setup custom styles for the PDF"""
        self.styles.add(ParagraphStyle(
            name='SchoolTitle',
            parent=self.styles['Heading1'],
            fontSize=18,
            spaceAfter=12,
            alignment=1  # Center
        ))
        
        self.styles.add(ParagraphStyle(
            name='SectionTitle',
            parent=self.styles['Heading2'],
            fontSize=14,
            spaceAfter=6
        ))
    
    def _get_all_schedules_detailed(self, db: Session, academic_year_id: int) -> List:
        """Get all schedules with proper joins to ensure all data is loaded"""
        stmt = select(models.Schedule).join(models.AcademicYear).where(
            models.Schedule.academic_year_id == academic_year_id
        ).options(
            joinedload(models.Schedule.section).joinedload(models.Section.level),
            joinedload(models.Schedule.subject).joinedload(models.Subject.semester),
            joinedload(models.Schedule.teacher),
            joinedload(models.Schedule.academic_year)
        )
        
        return db.execute(stmt).scalars().all()
    
    def _organize_schedules_by_section_and_time(self, schedules: List) -> Dict:
        """Organize schedules by section and time slot for better PDF display"""
        organized = {}
        
        for schedule in schedules:
            section_key = f"{schedule.section.level.name}-{schedule.section.name}"
            if section_key not in organized:
                organized[section_key] = {
                    'section': schedule.section,
                    'schedules': {}
                }
            
            day = schedule.day
            time_slot = f"{schedule.time_start.strftime('%H:%M')}-{schedule.time_end.strftime('%H:%M')}"
            
            if day not in organized[section_key]['schedules']:
                organized[section_key]['schedules'][day] = []
            
            organized[section_key]['schedules'][day].append({
                'time_slot': time_slot,
                'subject': schedule.subject.name,
                'teacher': schedule.teacher.name,
                'time_start': schedule.time_start,
                'time_end': schedule.time_end
            })
        
        return organized
    
    def generate_schedule_pdf(self, db: Session, schedule_filter: schemas.ScheduleFilter, 
                            school_name: str = "DWCB High School") -> str:
        """Generate PDF for schedules based on filter"""
        
        # Get schedules using detailed query
        schedules = self._get_all_schedules_detailed(db, schedule_filter.academic_year_id)
        
        # Apply filters
        if schedule_filter.section_id:
            schedules = [s for s in schedules if s.section_id == schedule_filter.section_id]
        if schedule_filter.teacher_id:
            schedules = [s for s in schedules if s.teacher_id == schedule_filter.teacher_id]
        if schedule_filter.subject_id:
            schedules = [s for s in schedules if s.subject_id == schedule_filter.subject_id]
        
        if not schedules:
            print("❌ No schedules found for the given filter")
            return None
        
        # Create PDF filename
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"schedule_export_{timestamp}.pdf"
        
        # Create PDF document
        doc = SimpleDocTemplate(filename, pagesize=A4)
        elements = []
        
        # Add school branding
        title_style = self.styles['SchoolTitle']
        elements.append(Paragraph(school_name, title_style))
        elements.append(Paragraph("Class Schedule", self.styles['Heading2']))
        elements.append(Spacer(1, 0.2*inch))
        
        # Organize schedules by section
        organized_schedules = self._organize_schedules_by_section_and_time(schedules)
        
        # Create table for each section
        for section_key, section_data in organized_schedules.items():
            section = section_data['section']
            elements.append(Paragraph(f"{section.level.name} - {section.name}", self.styles['SectionTitle']))
            
            # Prepare table data - organize by day and time
            days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
            table_data = [['Time'] + days]
            
            # Get all unique time slots for this section
            all_time_slots = set()
            for day_schedules in section_data['schedules'].values():
                for schedule in day_schedules:
                    all_time_slots.add(schedule['time_slot'])
            
            # Sort time slots
            sorted_time_slots = sorted(all_time_slots, key=lambda x: x.split('-')[0])
            
            # Build table rows
            for time_slot in sorted_time_slots:
                row = [time_slot]
                for day in days:
                    day_schedules = section_data['schedules'].get(day, [])
                    subject_for_slot = ""
                    for schedule in day_schedules:
                        if schedule['time_slot'] == time_slot:
                            subject_for_slot = f"{schedule['subject']}\n({schedule['teacher']})"
                            break
                    row.append(subject_for_slot)
                table_data.append(row)
            
            # Create table
            table = Table(table_data, colWidths=[1.2*inch] + [1.5*inch] * len(days))
            table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2C3E50')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 9),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor('#ECF0F1')),
                ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
                ('FONTSIZE', (0, 1), (-1, -1), 8),
                ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#BDC3C7')),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ]))
            
            elements.append(table)
            elements.append(Spacer(1, 0.3*inch))
        
        # Build PDF
        doc.build(elements)
        print(f"✅ PDF generated: {filename}")
        return filename
    
    def generate_teacher_schedule_pdf(self, db: Session, teacher_id: int, 
                                    academic_year_id: int, school_name: str = "DWCB High School") -> str:
        """Generate PDF for a specific teacher's schedule"""
        
        # Get teacher schedules using detailed query
        all_schedules = self._get_all_schedules_detailed(db, academic_year_id)
        schedules = [s for s in all_schedules if s.teacher_id == teacher_id]
        
        if not schedules:
            print(f"❌ No schedules found for teacher {teacher_id}")
            return None
        
        # Get teacher info
        teacher = crud.get_teacher(db, teacher_id)
        if not teacher:
            print(f"❌ Teacher {teacher_id} not found")
            return None
        
        # Create PDF filename
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"teacher_schedule_{teacher_id}_{timestamp}.pdf"
        
        # Create PDF document
        doc = SimpleDocTemplate(filename, pagesize=A4)
        elements = []
        
        # Add header
        elements.append(Paragraph(school_name, self.styles['SchoolTitle']))
        elements.append(Paragraph("Teacher Schedule", self.styles['Heading2']))
        elements.append(Paragraph(f"Teacher: {teacher.name}", self.styles['Normal']))
        elements.append(Paragraph(f"Email: {teacher.email}", self.styles['Normal']))
        elements.append(Spacer(1, 0.2*inch))
        
        # Organize by day and time
        days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        organized = {day: [] for day in days}
        
        for schedule in schedules:
            organized[schedule.day].append({
                'time_start': schedule.time_start,
                'time_end': schedule.time_end,
                'subject': schedule.subject.name,
                'section': f"{schedule.section.level.name}-{schedule.section.name}",
                'is_shs': crud.is_shs_level(db, schedule.section.level_id)
            })
        
        # Sort each day by time
        for day in days:
            organized[day].sort(key=lambda x: x['time_start'])
        
        # Prepare table data
        table_data = [['Day', 'Time', 'Subject', 'Section', 'Level']]
        
        for day in days:
            day_schedules = organized[day]
            if not day_schedules:
                table_data.append([day, '', '', '', ''])
                continue
            
            for i, schedule in enumerate(day_schedules):
                time_str = f"{schedule['time_start'].strftime('%H:%M')} - {schedule['time_end'].strftime('%H:%M')}"
                level_type = "SHS" if schedule['is_shs'] else "JHS"
                if i == 0:
                    table_data.append([day, time_str, schedule['subject'], schedule['section'], level_type])
                else:
                    table_data.append(['', time_str, schedule['subject'], schedule['section'], level_type])
        
        # Create table
        table = Table(table_data, colWidths=[1*inch, 1.5*inch, 2*inch, 1.5*inch, 0.8*inch])
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2C3E50')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 9),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor('#ECF0F1')),
            ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 1), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#BDC3C7')),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('SPAN', (0, 1), (0, len([s for s in organized['Monday']]))),
        ]))
        
        elements.append(table)
        
        # Build PDF
        doc.build(elements)
        print(f"✅ Teacher PDF generated: {filename}")
        return filename

class EmailService:
    def __init__(self, smtp_server: str, smtp_port: int, username: str, password: str):
        self.smtp_server = smtp_server
        self.smtp_port = smtp_port
        self.username = username
        self.password = password
    
    def send_teacher_schedules(self, db: Session, email_content: schemas.EmailContent, 
                             academic_year_id: int) -> bool:
        """Send schedule PDFs to teachers via email"""
        
        pdf_service = PDFService()
        success_count = 0
        
        for teacher_id in email_content.teacher_ids:
            try:
                # Generate PDF for teacher
                pdf_filename = pdf_service.generate_teacher_schedule_pdf(
                    db, teacher_id, academic_year_id
                )
                
                if not pdf_filename:
                    print(f"⚠️ No schedule found for teacher {teacher_id}")
                    continue
                
                # Get teacher email
                teacher = crud.get_teacher(db, teacher_id)
                if not teacher or not teacher.email:
                    print(f"⚠️ No email found for teacher {teacher_id}")
                    continue
                
                # Create email
                msg = MIMEMultipart()
                msg['From'] = self.username
                msg['To'] = teacher.email
                msg['Subject'] = email_content.subject
                
                # Add email body
                body = email_content.body.replace("{teacher_name}", teacher.name)
                msg.attach(MIMEText(body, 'plain'))
                
                # Attach PDF
                with open(pdf_filename, "rb") as f:
                    attach = MIMEApplication(f.read(), _subtype="pdf")
                    attach.add_header('Content-Disposition', 'attachment', 
                                    filename=f"schedule_{teacher.name.replace(' ', '_')}.pdf")
                    msg.attach(attach)
                
                # Send email
                with smtplib.SMTP(self.smtp_server, self.smtp_port) as server:
                    server.starttls()
                    server.login(self.username, self.password)
                    server.send_message(msg)
                
                print(f"✅ Email sent to {teacher.email}")
                success_count += 1
                
                # Clean up PDF file
                os.remove(pdf_filename)
                
            except Exception as e:
                print(f"❌ Failed to send email to teacher {teacher_id}: {str(e)}")
                continue
        
        return success_count > 0

class MasterSchedulePDFService:
    def __init__(self):
        self.styles = getSampleStyleSheet()
        self._setup_custom_styles()
        self.colors = {
            'header': colors.HexColor('#2C3E50'),
            'jhs_header': colors.HexColor('#3498DB'),
            'shs_header': colors.HexColor('#E74C3C'),
            'border': colors.HexColor('#BDC3C7'),
            'light_bg': colors.HexColor('#ECF0F1'),
        }
    
    def _setup_custom_styles(self):
        """Setup custom styles for master schedule"""
        self.styles.add(ParagraphStyle(
            name='SchoolHeader',
            parent=self.styles['Heading1'],
            fontSize=16,
            spaceAfter=6,
            alignment=1,
            textColor=colors.white
        ))
        
        self.styles.add(ParagraphStyle(
            name='DepartmentHeader',
            parent=self.styles['Heading2'],
            fontSize=14,
            spaceAfter=12,
            alignment=1,
            textColor=colors.white
        ))

    def _create_jhs_time_slots(self) -> List[Dict]:
        """Define JHS time slots with correct recess at 10:00-10:30"""
        return [
            {"start": "07:00", "end": "07:30", "label": "Homeroom"},
            {"start": "07:30", "end": "08:30", "label": "Period 1"},
            {"start": "08:30", "end": "09:30", "label": "Period 2"},
            {"start": "09:30", "end": "10:00", "label": "Period 3"},
            {"start": "09:30", "end": "10:30", "label": "Period 3 (Extended)"},
            {"start": "10:00", "end": "10:30", "label": "JHS Recess"},
            {"start": "10:30", "end": "11:30", "label": "Period 4"},
            {"start": "11:30", "end": "12:30", "label": "Period 5"},
            {"start": "12:30", "end": "13:30", "label": "Lunch Break"},
            {"start": "13:30", "end": "14:30", "label": "Period 6"},
            {"start": "14:30", "end": "15:30", "label": "Period 7"},
        ]

    def _create_shs_time_slots(self) -> List[Dict]:
        """Define SHS time slots with correct recess at 10:30-11:00"""
        return [
            {"start": "07:00", "end": "07:30", "label": "Homeroom"},
            {"start": "07:30", "end": "08:30", "label": "Period 1"},
            {"start": "08:30", "end": "09:30", "label": "Period 2"},
            {"start": "09:30", "end": "10:30", "label": "Period 3"},
            {"start": "10:30", "end": "11:00", "label": "SHS Recess"},
            {"start": "11:00", "end": "12:00", "label": "Period 4"},
            {"start": "12:00", "end": "13:00", "label": "Period 5"},
            {"start": "13:00", "end": "14:00", "label": "Lunch Break"},
            {"start": "14:00", "end": "15:00", "label": "Period 6"},
            {"start": "15:00", "end": "16:00", "label": "Period 7"},
        ]

    def _organize_schedules_for_master_view(self, db: Session, schedules: List, time_slots: List) -> List:
        """Organize schedules into master view format using specified time slots"""
        days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        
        organized_data = []
        
        for slot in time_slots:
            slot_data = {
                'time_slot': f"{slot['start']}-{slot['end']}",
                'label': slot['label'],
                'days': {day: [] for day in days}
            }
            
            for day in days:
                # Find schedules for this time slot and day
                for schedule in schedules:
                    if schedule.day != day:
                        continue
                        
                    schedule_start = schedule.time_start.strftime('%H:%M')
                    schedule_end = schedule.time_end.strftime('%H:%M')
                    
                    # Exact time matching
                    if schedule_start == slot['start'] and schedule_end == slot['end']:
                        section_code = f"G{schedule.section.level.name.split()[-1]}-{schedule.section.name}"
                        subject_abbr = schedule.subject.name.split()[0][:10] if schedule.subject.name else "N/A"
                        teacher_abbr = schedule.teacher.name.split()[-1] if schedule.teacher.name else "N/A"
                        
                        # Add semester info for SHS
                        semester_info = ""
                        if schedule.subject.semester:
                            semester_info = f" (Sem {schedule.subject.semester_id})"
                        
                        slot_data['days'][day].append({
                            'entry': f"{section_code}: {subject_abbr}{semester_info} ({teacher_abbr})",
                            'section': section_code,
                            'subject': schedule.subject.name,
                            'subject_abbr': subject_abbr,
                            'teacher': schedule.teacher.name,
                            'teacher_lastname': teacher_abbr,
                            'is_shs': crud.is_shs_level(db, schedule.section.level_id),
                            'semester': schedule.subject.semester.name if schedule.subject.semester else None,
                            'semester_id': schedule.subject.semester_id if schedule.subject.semester else None,
                            'color': f"#{hash(schedule.subject.name) % 0xFFFFFF:06x}" if schedule.subject.name else "#000000"
                        })
            
            # Include time slots that have schedules OR are important markers
            has_schedules = any(len(slot_data['days'][day]) > 0 for day in days)
            is_important_marker = any(marker in slot['label'].lower() for marker in ['homeroom', 'recess', 'lunch', 'break'])
            
            if has_schedules or is_important_marker:
                organized_data.append(slot_data)
        
        return organized_data

    def _create_master_table(self, organized_data: List, title: str, header_color: colors.Color) -> Table:
        """Create a master schedule table"""
        days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        
        # Table header
        table_data = [['TIME'] + [day[:3] for day in days]]
        
        # Add time slot rows
        for slot_data in organized_data:
            row = [slot_data['label']]
            
            for day in days:
                day_entries = slot_data['days'][day]
                cell_content = [entry['entry'] for entry in day_entries]
                row.append('\n'.join(cell_content) if cell_content else '-')
            
            table_data.append(row)
        
        # Create table
        col_widths = [0.8*inch] + [1.2*inch] * len(days)
        table = Table(table_data, colWidths=col_widths, repeatRows=1)
        
        # Style table
        table.setStyle(TableStyle([
            # Header row
            ('BACKGROUND', (0, 0), (-1, 0), header_color),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 9),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            
            # Time column
            ('BACKGROUND', (0, 1), (0, -1), colors.lightgrey),
            ('FONTNAME', (0, 1), (0, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 1), (0, -1), 8),
            
            # Content cells
            ('BACKGROUND', (1, 1), (-1, -1), self.colors['light_bg']),
            ('FONTSIZE', (1, 1), (-1, -1), 7),
            ('FONTNAME', (1, 1), (-1, -1), 'Helvetica'),
            
            # Grid and borders
            ('GRID', (0, 0), (-1, -1), 0.5, self.colors['border']),
            ('LINEBELOW', (0, 0), (-1, 0), 1, colors.black),
            
            # Cell padding
            ('LEFTPADDING', (0, 0), (-1, -1), 3),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))
        
        return table

    def _get_all_schedules_detailed(self, db: Session, academic_year_id: int) -> List:
        """Get all schedules with proper joins"""
        stmt = select(models.Schedule).join(models.AcademicYear).where(
            models.Schedule.academic_year_id == academic_year_id
        ).options(
            joinedload(models.Schedule.section).joinedload(models.Section.level),
            joinedload(models.Schedule.subject).joinedload(models.Subject.semester),
            joinedload(models.Schedule.teacher),
            joinedload(models.Schedule.academic_year)
        )
        
        return db.execute(stmt).scalars().all()

    def generate_master_schedule_pdf(self, db: Session, academic_year_id: int, 
                                   semester_id: Optional[int] = None,
                                   school_name: str = "DWCB HIGH SCHOOL") -> str:
        """Generate master schedule PDF with semester-based filtering for SHS"""
        
        print(f"🔍 Generating master schedule PDF for academic year: {academic_year_id}, semester: {semester_id}")
        
        try:
            # Get all schedules using detailed query
            all_schedules = self._get_all_schedules_detailed(db, academic_year_id)
            
            if not all_schedules:
                print("❌ No schedules found for academic year:", academic_year_id)
                return None
            
            print(f"✅ Found {len(all_schedules)} total schedules")
            
            # Separate JHS and SHS schedules with semester filtering
            jhs_schedules = []
            shs_schedules = []
            
            for schedule in all_schedules:
                if crud.is_shs_level(db, schedule.section.level_id):
                    # Apply semester filter for SHS
                    if semester_id is None or schedule.subject.semester_id == semester_id:
                        shs_schedules.append(schedule)
                else:
                    # JHS schedules always included (no semester filtering)
                    jhs_schedules.append(schedule)
            
            print(f"📊 Filtered - JHS: {len(jhs_schedules)}, SHS (semester {semester_id}): {len(shs_schedules)}")
            
            # Get academic year info
            academic_year = crud.get_academic_year(db, academic_year_id)
            year_range = f"{academic_year.start_date.year}-{academic_year.end_date.year}" if academic_year else "Unknown"
            
            # Create PDF filename
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            semester_suffix = f"_sem{semester_id}" if semester_id else ""
            filename = f"master_schedule_{year_range}{semester_suffix}_{timestamp}.pdf"
            
            # Create PDF document
            doc = SimpleDocTemplate(filename, pagesize=A4, 
                                  topMargin=1*inch, bottomMargin=0.5*inch)
            elements = []
            
            # Add school header
            elements.append(Paragraph(school_name, self.styles['SchoolHeader']))
            
            # Create title with semester info
            title = f"MASTER SCHEDULE {year_range}"
            if semester_id:
                title += f" - SEMESTER {semester_id}"
            elements.append(Paragraph(title, self.styles['SchoolHeader']))
            elements.append(Spacer(1, 0.2*inch))
            
            # Add summary with recess times
            summary_text = f"Total: {len(jhs_schedules) + len(shs_schedules)} classes | JHS: {len(jhs_schedules)} | SHS: {len(shs_schedules)}"
            elements.append(Paragraph(summary_text, self.styles['Normal']))
            
            recess_info = f"JHS Recess: 10:00-10:30 | SHS Recess: 10:30-11:00"
            elements.append(Paragraph(recess_info, self.styles['Normal']))
            elements.append(Spacer(1, 0.2*inch))
            
            # JHS Master Schedule
            if jhs_schedules:
                elements.append(Paragraph("JUNIOR HIGH SCHOOL SCHEDULE", self.styles['DepartmentHeader']))
                jhs_time_slots = self._create_jhs_time_slots()
                jhs_organized = self._organize_schedules_for_master_view(db, jhs_schedules, jhs_time_slots)
                if jhs_organized:
                    jhs_table = self._create_master_table(jhs_organized, "JHS", self.colors['jhs_header'])
                    elements.append(jhs_table)
                    elements.append(Spacer(1, 0.3*inch))
                else:
                    elements.append(Paragraph("No JHS schedules found for the defined time slots", self.styles['Normal']))
            
            # SHS Master Schedule (with semester filtering)
            if shs_schedules:
                elements.append(Paragraph(f"SENIOR HIGH SCHOOL SCHEDULE{' - SEMESTER ' + str(semester_id) if semester_id else ''}", 
                                        self.styles['DepartmentHeader']))
                shs_time_slots = self._create_shs_time_slots()
                shs_organized = self._organize_schedules_for_master_view(db, shs_schedules, shs_time_slots)
                if shs_organized:
                    shs_table = self._create_master_table(shs_organized, "SHS", self.colors['shs_header'])
                    elements.append(shs_table)
                    elements.append(Spacer(1, 0.3*inch))
                else:
                    elements.append(Paragraph("No SHS schedules found for the defined time slots", self.styles['Normal']))
            
            # Build PDF
            doc.build(elements)
            print(f"✅ Master schedule PDF generated: {filename}")
            return filename
            
        except Exception as e:
            print(f"❌ Error generating PDF: {str(e)}")
            import traceback
            traceback.print_exc()
            return None

    def _create_teacher_reference(self, db: Session, schedules: List) -> Table:
        """Create teacher reference section"""
        teacher_assignments = {}
        
        for schedule in schedules:
            teacher_name = schedule.teacher.name
            if teacher_name not in teacher_assignments:
                teacher_assignments[teacher_name] = []
            
            section_code = f"G{schedule.section.level.name.split()[-1]}-{schedule.section.name}"
            time_slot = f"{schedule.time_start.strftime('%H:%M')}-{schedule.time_end.strftime('%H:%M')}"
            day_abbr = schedule.day[:3]  # Mon, Tue, etc.
            
            assignment = f"{section_code} {schedule.subject.name.split()[0]} ({day_abbr} {time_slot})"
            teacher_assignments[teacher_name].append(assignment)
        
        # Convert to formatted list (limit to first 20 teachers for space)
        reference_data = [['TEACHER', 'ASSIGNMENTS']]
        sorted_teachers = sorted(teacher_assignments.items())[:20]  # Limit for space
        
        for teacher, assignments in sorted_teachers:
            reference_data.append([teacher, '\n'.join(assignments[:6])])  # Limit assignments
        
        # Create table
        teacher_table = Table(reference_data, colWidths=[1.5*inch, 4*inch])
        teacher_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), self.colors['header']),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 7),
            ('GRID', (0, 0), (-1, -1), 0.5, self.colors['border']),
            ('BACKGROUND', (0, 1), (-1, -1), self.colors['light_bg']),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        
        return teacher_table
