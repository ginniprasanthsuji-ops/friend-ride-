-- One attendance record per student per school per day; required by the UI upsert.
create unique index if not exists fr_vschool_attendance_student_day_uidx
on public.fr_vschool_attendance(school_id,student_id,attendance_date);