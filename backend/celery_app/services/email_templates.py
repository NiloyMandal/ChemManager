from utils.datetime_utils import to_ist

def assignment_email_template(assignment, student):
    class_name = assignment.class_name or "General"
    deadline_text = to_ist(assignment.deadline) if assignment.deadline else "No deadline set"
    return f"""
    <html>
      <body>
        <h2>New Assignment Available</h2>
        <p>Hi {student.name},</p>
        <p>An assignment has been created for <strong>{class_name}</strong>:</p>
        <ul>
          <li><strong>Title:</strong> {assignment.title}</li>
          <li><strong>Level:</strong> {assignment.level}</li>
          <li><strong>Deadline:</strong> {deadline_text}</li>
        </ul>
        <p>Please log in to the portal to view and submit your work.</p>
      </body>
    </html>
    """


def doubt_reply_template(doubt):
    return f"""
    <html>
      <body>
        <h2>Your doubt has been answered</h2>
        <p>Hi {doubt.student.name},</p>
        <p>Your doubt:</p>
        <blockquote>{doubt.question_text}</blockquote>
        <p><strong>Reply:</strong></p>
        <blockquote>{doubt.tutor_reply}</blockquote>
        <p>Please visit the dashboard for more details.</p>
      </body>
    </html>
    """


def announcement_template(announcement, student):
    batch_name = announcement.batch.class_name if announcement.batch else "All Students"
    return f"""
    <html>
      <body>
        <h2>New Announcement</h2>
        <p>Hi {student.name},</p>
        <p>There is a new announcement for <strong>{batch_name}</strong>:</p>
        <h3>{announcement.title}</h3>
        <p>{announcement.body}</p>
      </body>
    </html>
    """


def meeting_template(meeting, user):
    counterpart = meeting.participant.name if user.id == meeting.organizer_id else meeting.organizer.name
    scheduled_at = to_ist(meeting.scheduled_at) if meeting.scheduled_at else "Not scheduled"
    return f"""
    <html>
      <body>
        <h2>Meeting Scheduled</h2>
        <p>Hi {user.name},</p>
        <p>You have a meeting scheduled with <strong>{counterpart}</strong>.</p>
        <ul>
          <li><strong>Subject:</strong> {meeting.meeting_name}</li>
          <li><strong>Scheduled At:</strong> {scheduled_at}</li>
          <li><strong>Duration:</strong> {meeting.duration_minutes or 15} minutes</li>
          <li><strong>Meeting Link:</strong> {meeting.meeting_link or 'To be shared'}</li>
        </ul>
        <p>Please be ready a few minutes before the scheduled time.</p>
      </body>
    </html>
    """


def class_schedule_template(coaching_class, student):
    scheduled_at = to_ist(coaching_class.scheduled_datetime) if coaching_class.scheduled_datetime else "TBD"
    return f"""
    <html>
      <body>
        <h2>Class Session Scheduled</h2>
        <p>Hi {student.name},</p>
        <p>Your class <strong>{coaching_class.class_name}</strong> has been scheduled.</p>
        <ul>
          <li><strong>Date and Time:</strong> {scheduled_at}</li>
          <li><strong>Session Link:</strong> {coaching_class.session_link or 'Link not provided yet'}</li>
        </ul>
        <p>Join on time and check the portal for any updates.</p>
      </body>
    </html>
    """
