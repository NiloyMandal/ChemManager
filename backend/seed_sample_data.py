"""
Seed realistic sample data for all modules.
Run AFTER create_initial_data.py.

Usage:
    cd backend
    python seed_sample_data.py
"""

import random
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from werkzeug.security import generate_password_hash

from app import create_app
from extensions import db
from models import (
    Announcement,
    Assignment,
    AnswerOption,
    AssignmentAttempt,
    Attendance,
    AttendanceSession,
    CoachingClass,
    Doubt,
    Experiment,
    ExperimentAttempt,
    Fee,
    Meeting,
    Payment,
    Performance,
    Question,
    Task,
    TutorAvailability,
    User,
    Role,
    WeeklySchedule,
)

random.seed(42)  # Reproducible sample data

# Runtime anchors — all seeded dates are relative so data never becomes
# stale just because the calendar rolls over.
_NOW = datetime.now(timezone.utc)
_TODAY = _NOW.date()

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
DEFAULT_PASSWORD = generate_password_hash("Student@123")
PARENT_PASSWORD = generate_password_hash("Parent@123")

BATCH_DEFINITIONS = [
    {"class_name": "JEE Advanced 2026", "session_link": "https://meet.google.com/jee-adv-2026", "scheduled_datetime": _NOW - timedelta(days=22, hours=3)},
    {"class_name": "JEE Mains 2026", "session_link": "https://meet.google.com/jee-mains-2026", "scheduled_datetime": _NOW - timedelta(days=22, hours=1)},
    {"class_name": "NEET 2026", "session_link": "https://meet.google.com/neet-2026", "scheduled_datetime": _NOW - timedelta(days=21, hours=3)},
    {"class_name": "Foundation Class 11", "session_link": "https://meet.google.com/found-11", "scheduled_datetime": _NOW - timedelta(days=21)},
    {"class_name": "Foundation Class 12", "session_link": "https://meet.google.com/found-12", "scheduled_datetime": _NOW - timedelta(days=20, hours=3)},
    {"class_name": "Olympiad Prep", "session_link": "https://meet.google.com/olympiad-prep", "scheduled_datetime": _NOW - timedelta(days=20)},
    {"class_name": "Crash Course", "session_link": "https://meet.google.com/crash-course", "scheduled_datetime": _NOW - timedelta(days=19, hours=2)},
    {"class_name": "Weekend Batch", "session_link": "https://meet.google.com/weekend-batch", "scheduled_datetime": _NOW - timedelta(days=18, hours=2)},
]

STUDENT_NAMES = [
    "Aarav Sharma", "Vivaan Patel", "Aditya Kumar", "Vihaan Gupta", "Arjun Singh",
    "Sai Krishnan", "Reyansh Mehta", "Ayaan Reddy", "Krishna Iyer", "Ishaan Joshi",
    "Ananya Verma", "Diya Nair", "Myra Shah", "Aadhya Rao", "Isha Choudhury",
    "Saanvi Pillai", "Anika Bhat", "Navya Das", "Prisha Mishra", "Riya Kapoor",
    "Kabir Saxena", "Shaurya Tiwari", "Dhruv Pandey", "Atharv Deshmukh", "Rohan Kulkarni",
    "Tanvi Agrawal", "Pooja Sinha", "Nisha Bansal", "Meera Thakur", "Kavya Jain",
    "Rudra Malhotra", "Arnav Bhatt", "Lakshya Chauhan", "Parth Goyal", "Yash Bajaj",
    "Shreya Dutta", "Aditi Mukherjee", "Sneha Ghosh", "Ritika Bose", "Pallavi Sen",
    "Kunal Rawat", "Nikhil Dubey", "Manish Yadav", "Suresh Khatri", "Vikram Ojha",
    "Anjali Rathore", "Deepika Shukla", "Swati Awasthi", "Neha Tyagi", "Komal Arora",
    "Rahul Sethi", "Amit Dhawan", "Mohit Luthra", "Sahil Grover", "Tarun Bhalla",
]

PARENT_NAMES = [
    "Rajesh Sharma", "Vikram Patel", "Sunil Kumar", "Manoj Gupta", "Harish Singh",
    "Ramesh Krishnan", "Anil Mehta", "Prakash Reddy", "Suresh Iyer", "Mahesh Joshi",
    "Sunita Verma", "Geeta Nair", "Rekha Shah", "Anita Rao", "Savita Choudhury",
    "Padma Pillai", "Kavita Bhat", "Seema Das",
]

CHEMISTRY_QUESTIONS = {
    "Organic Chemistry": [
        {"text": "What is the IUPAC name of CH₃CH₂OH?", "options": ["Methanol", "Ethanol", "Propanol", "Butanol"], "correct": 1},
        {"text": "Which functional group is present in aldehydes?", "options": ["-OH", "-COOH", "-CHO", "-CO-"], "correct": 2},
        {"text": "Benzene has how many carbon atoms?", "options": ["4", "5", "6", "8"], "correct": 2},
        {"text": "Which reagent is used in Friedel-Crafts alkylation?", "options": ["AlCl₃", "FeCl₃", "ZnCl₂", "NaCl"], "correct": 0},
        {"text": "What type of isomerism is shown by CH₃CH₂OH and CH₃OCH₃?", "options": ["Chain", "Position", "Functional group", "Metamerism"], "correct": 2},
    ],
    "Inorganic Chemistry": [
        {"text": "What is the oxidation state of Mn in KMnO₄?", "options": ["+4", "+5", "+6", "+7"], "correct": 3},
        {"text": "Which element has the highest electronegativity?", "options": ["Oxygen", "Nitrogen", "Fluorine", "Chlorine"], "correct": 2},
        {"text": "What is the coordination number in [Co(NH₃)₆]³⁺?", "options": ["3", "4", "6", "8"], "correct": 2},
        {"text": "Which of these is a Lewis acid?", "options": ["NH₃", "BF₃", "H₂O", "CH₃OH"], "correct": 1},
        {"text": "The shape of SF₆ molecule is:", "options": ["Tetrahedral", "Square planar", "Octahedral", "Trigonal bipyramidal"], "correct": 2},
    ],
    "Physical Chemistry": [
        {"text": "What is the SI unit of rate constant for a first-order reaction?", "options": ["mol/L·s", "L/mol·s", "s⁻¹", "L²/mol²·s"], "correct": 2},
        {"text": "The pH of a 0.01 M HCl solution is:", "options": ["1", "2", "3", "4"], "correct": 1},
        {"text": "Which law relates pressure and volume at constant temperature?", "options": ["Charles's Law", "Boyle's Law", "Avogadro's Law", "Dalton's Law"], "correct": 1},
        {"text": "What is the value of gas constant R in J/(mol·K)?", "options": ["0.0821", "8.314", "1.987", "62.36"], "correct": 1},
        {"text": "Enthalpy change for an exothermic reaction is:", "options": ["Positive", "Negative", "Zero", "Undefined"], "correct": 1},
    ],
    "Analytical Chemistry": [
        {"text": "Which indicator is used in strong acid-strong base titration?", "options": ["Methyl orange", "Phenolphthalein", "Litmus", "Any of these"], "correct": 3},
        {"text": "Beer-Lambert law relates absorbance to:", "options": ["Temperature", "Concentration", "Pressure", "Volume"], "correct": 1},
        {"text": "The principle of chromatography is based on:", "options": ["Adsorption", "Absorption", "Partition", "All of these"], "correct": 3},
        {"text": "What is the color of methyl orange in acidic solution?", "options": ["Yellow", "Red", "Orange", "Colorless"], "correct": 1},
    ],
}

DOUBT_QUESTIONS = [
    ("How do I balance redox reactions using the half-reaction method?",
     "First, split the reaction into two half-reactions (oxidation and reduction). Balance atoms other than O and H, then balance O using H₂O, H using H⁺, and charge using electrons. Finally, multiply half-reactions so electrons cancel and add them together."),
    ("What is the difference between SN1 and SN2 mechanisms?",
     "SN1 is a two-step mechanism (carbocation intermediate, favored by tertiary substrates, polar protic solvents). SN2 is a one-step concerted mechanism (backside attack, favored by primary substrates, polar aprotic solvents, strong nucleophiles)."),
    ("Why does ice float on water?",
     "Water expands when it freezes due to hydrogen bonding creating an open hexagonal crystal structure. This makes ice less dense (0.917 g/cm³) than liquid water (1.0 g/cm³), so it floats."),
    ("Can you explain Le Chatelier's Principle with an example?",
     "Le Chatelier's Principle states that if a system at equilibrium is disturbed, it shifts to counteract the disturbance. For example, in N₂ + 3H₂ ⇌ 2NH₃, increasing pressure shifts equilibrium right (fewer moles of gas), producing more NH₃."),
    ("What are the differences between sigma and pi bonds?",
     "Sigma (σ) bonds form by head-on overlap of orbitals along the internuclear axis — they're stronger and allow free rotation. Pi (π) bonds form by lateral overlap above/below the axis — they're weaker and restrict rotation. A double bond = 1σ + 1π."),
    ("How do I determine the hybridization of a central atom?",
     "Count the total number of sigma bonds + lone pairs on the central atom. 2 = sp, 3 = sp², 4 = sp³, 5 = sp³d, 6 = sp³d². For example, in BF₃, B has 3 sigma bonds and 0 lone pairs, so it's sp² hybridized."),
    ("What is the Aufbau principle?",
     "The Aufbau principle states that electrons fill orbitals starting from the lowest energy level. The filling order is: 1s, 2s, 2p, 3s, 3p, 4s, 3d, 4p, 5s, 4d, 5p, 6s, 4f, 5d, 6p, 7s, 5f, 6d, 7p."),
    ("Why are noble gases generally unreactive?",
     "Noble gases have completely filled outer electron shells (stable octet/duplet configuration), giving them very high ionization energies and no tendency to gain, lose, or share electrons. However, heavier noble gases (Xe, Kr) can form compounds under specific conditions."),
    ("How does a galvanic cell work?",
     None),  # pending
    ("What is the difference between molarity and molality?",
     None),  # pending
    ("Can you explain the concept of resonance in benzene?",
     None),  # pending
    ("Why is the boiling point of HF higher than HCl?",
     None),  # pending
    ("What is the significance of quantum numbers?",
     None),  # pending
    ("How do catalysts speed up reactions without being consumed?",
     None),  # pending
    ("What is the difference between thermoplastics and thermosetting plastics?",
     None),  # pending
    ("Explain the process of electrolysis of water.",
     None),  # pending
    ("What are the applications of buffer solutions?",
     "Buffer solutions resist changes in pH when small amounts of acid or base are added. Applications include: (1) maintaining blood pH at 7.4 (carbonate buffer), (2) fermentation processes, (3) calibrating pH meters, (4) pharmaceutical formulations, (5) electroplating baths."),
    ("How do you calculate the enthalpy of formation?",
     "Use Hess's Law: ΔH°f = Σ(ΔH°f products) - Σ(ΔH°f reactants). You can also determine it experimentally using a calorimeter. Standard enthalpy of formation is measured at 298 K and 1 atm for forming 1 mole of compound from its elements in their standard states."),
    ("What is crystal field theory?",
     "Crystal Field Theory explains bonding in transition metal complexes. Ligands are treated as point charges that split the d-orbitals of the central metal into different energy levels. In octahedral complexes, d-orbitals split into t₂g (lower) and eg (higher) sets. The crystal field splitting energy (Δ) determines whether the complex is high-spin or low-spin."),
    ("Why does copper appear blue in solution?",
     "Cu²⁺ ions in aqueous solution form [Cu(H₂O)₆]²⁺ complex. The d-d electronic transition absorbs red-orange light (~600-700 nm), and the transmitted/reflected light appears blue. This is explained by crystal field theory — the splitting of d-orbitals allows absorption of specific wavelengths."),
]

ANNOUNCEMENT_DATA = [
    {"title": "Mid-Term Examination Schedule", "body": "Mid-term examinations will be held from April 15-18, 2026. All students are required to bring their hall tickets. Syllabus covers chapters 1-8 of the prescribed textbook. Best of luck!", "global": True},
    {"title": "Chemistry Olympiad Registration Open", "body": "Registrations for the National Chemistry Olympiad 2026 are now open. Interested students should register through the portal by April 10. Top 3 performers from our coaching will receive fee waivers.", "global": True},
    {"title": "Lab Safety Refresher - Mandatory", "body": "All students must complete the online lab safety module before attending practical sessions next week. Access the module through your student dashboard under 'Experiments'. Failure to complete will result in exclusion from lab sessions.", "global": True},
    {"title": "Parent-Teacher Meeting - April 12", "body": "The quarterly PTM is scheduled for April 12, 2026 from 10 AM to 1 PM. Parents can book individual slots with the teacher through the Meetings tab. Attendance reports and performance cards will be shared.", "global": True},
    {"title": "JEE Advanced Mock Test Series Starts", "body": "Weekly mock tests begin this Saturday. Tests will be conducted every weekend in exam-like conditions. Solutions will be discussed in the following Monday's class. Aim for at least 60% in each mock.", "global": False, "batch_index": 0},
    {"title": "NEET Practice Paper Distribution", "body": "Practice papers for chapters 6-10 are now available. Collect your copies from the reception or download PDFs from the resources section. Complete and submit by April 8.", "global": False, "batch_index": 2},
    {"title": "Foundation Batch - Extra Doubt Session", "body": "An extra doubt-clearing session is scheduled for Saturday 4-6 PM for Foundation Class 11 students. Topics: Chemical Bonding and Molecular Structure. Bring your notebooks.", "global": False, "batch_index": 3},
    {"title": "Fee Payment Reminder", "body": "Students with pending fee payments are requested to clear their dues before April 5, 2026. Late fee of ₹500 will be applicable after the deadline. Contact the accounts office for payment plans.", "global": True},
]

TASK_TEMPLATES = [
    ("Review Organic Chemistry - Hydrocarbons", "Study alkanes, alkenes, alkynes nomenclature and reactions. Practice 20 IUPAC naming problems."),
    ("Practice Balancing Chemical Equations", "Balance 15 chemical equations from Chapter 4. Focus on redox reactions."),
    ("Solve Physical Chemistry Numericals", "Complete exercises 5.1-5.15 from the textbook. Calculate pH, molarity, normality problems."),
    ("Revise Periodic Table Trends", "Create a chart showing trends in atomic radius, ionization energy, electronegativity and electron affinity."),
    ("Complete Lab Report - Titration", "Write up the acid-base titration experiment. Include observations, calculations and error analysis."),
    ("Watch Video Lectures on Thermodynamics", "Watch lectures 12-15 on enthalpy, entropy and Gibbs free energy. Take notes on key formulas."),
    ("Practice MCQs - Chemical Bonding", "Solve 50 MCQs on chemical bonding from the question bank. Target: 80% accuracy."),
    ("Study Coordination Compounds", "Read Chapter 9 on coordination compounds. Focus on Werner's theory and IUPAC naming."),
    ("Revise Electrochemistry", "Review galvanic cells, electrolysis, Nernst equation. Solve numerical problems from past papers."),
    ("Prepare for Mock Test", "Revise all chapters covered so far. Focus on weak areas identified in the previous test."),
]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _dt(year, month, day, hour=0, minute=0):
    return datetime(year, month, day, hour, minute, tzinfo=timezone.utc)


def _date(year, month, day):
    return date(year, month, day)


# ---------------------------------------------------------------------------
# Seed functions
# ---------------------------------------------------------------------------

def _seed_batches():
    """Create 8 coaching class batches."""
    if CoachingClass.query.count() >= len(BATCH_DEFINITIONS):
        print("  Batches already seeded, skipping.")
        return
    for b in BATCH_DEFINITIONS:
        if not CoachingClass.query.filter_by(class_name=b["class_name"]).first():
            db.session.add(CoachingClass(**b))
    db.session.commit()
    print(f"  Created {len(BATCH_DEFINITIONS)} batches.")


def _seed_students_and_parents(teacher_user):
    """Create ~55 students distributed across batches, and ~18 parents."""
    student_role = Role.query.filter_by(name="student").first()
    parent_role = Role.query.filter_by(name="parent").first()

    # Check if already seeded (more than the 3 initial users)
    if User.query.filter_by(role_id=student_role.id).count() >= 10:
        print("  Students already seeded, skipping.")
        return

    batches = CoachingClass.query.all()
    if not batches:
        print("  No batches found! Run _seed_batches first.")
        return

    # Link existing student (Sonu) to first batch
    sonu = User.query.filter_by(email="niloymandal0@gmail.com").first()
    if sonu and not sonu.class_id:
        sonu.class_id = batches[0].id
        sonu.phone = "9876543210"
        sonu.roll_number = "CHM-0001"

    # Create parents first
    parent_ids = []
    existing_parent = User.query.filter_by(email="parent@study.com").first()
    if existing_parent:
        parent_ids.append(existing_parent.id)

    for i, pname in enumerate(PARENT_NAMES):
        email = f"parent{i + 1}@study.com"
        if User.query.filter_by(email=email).first():
            p = User.query.filter_by(email=email).first()
            parent_ids.append(p.id)
            continue
        parent = User(
            name=pname,
            email=email,
            password_hash=PARENT_PASSWORD,
            role_id=parent_role.id,
            phone=f"98{random.randint(10000000, 99999999)}",
        )
        db.session.add(parent)
        db.session.flush()
        parent_ids.append(parent.id)

    # Create students and distribute across batches
    students_per_batch = len(STUDENT_NAMES) // len(batches)
    student_objects = []
    for i, sname in enumerate(STUDENT_NAMES):
        email = f"student{i + 1}@study.com"
        if User.query.filter_by(email=email).first():
            student_objects.append(User.query.filter_by(email=email).first())
            continue
        batch_idx = min(i // students_per_batch, len(batches) - 1)
        student = User(
            name=sname,
            email=email,
            password_hash=DEFAULT_PASSWORD,
            role_id=student_role.id,
            class_id=batches[batch_idx].id,
            phone=f"97{random.randint(10000000, 99999999)}",
            roll_number=f"CHM-{str(i + 2).zfill(4)}",
        )
        db.session.add(student)
        db.session.flush()
        student_objects.append(student)

        # Link to a parent (every 3 students share a parent, roughly)
        parent_idx = min(i // 3, len(parent_ids) - 1)
        student.parent_id = parent_ids[parent_idx]

    db.session.commit()
    print(f"  Created {len(STUDENT_NAMES)} students and {len(PARENT_NAMES)} parents.")


def _seed_attendance():
    """Create attendance sessions and records for Jan-Mar 2026."""
    if AttendanceSession.query.count() >= 10:
        print("  Attendance already seeded, skipping.")
        return

    batches = CoachingClass.query.all()
    student_role = Role.query.filter_by(name="student").first()

    # Generate historical attendance dates spanning ~90 days in the past
    session_dates_pool = []
    for offset in range(90, 30, -1):
        d = _TODAY - timedelta(days=offset)
        if d.day in [3, 7, 10, 14, 17, 21, 24, 28]:
            session_dates_pool.append(d)

    for batch in batches:
        students = User.query.filter_by(role_id=student_role.id, class_id=batch.id).all()
        if not students:
            continue

        # Pick 10 random dates for this batch
        dates_for_batch = sorted(random.sample(session_dates_pool, min(10, len(session_dates_pool))))

        for sdate in dates_for_batch:
            session = AttendanceSession(
                class_id=batch.id,
                session_date=sdate,
                start_time=datetime.combine(sdate, datetime.min.time()).replace(
                    hour=9, tzinfo=timezone.utc
                ),
                expiry_time=datetime.combine(sdate, datetime.min.time()).replace(
                    hour=10, tzinfo=timezone.utc
                ),
                otp=random.randint(100000, 999999),
                is_active=False,
            )
            db.session.add(session)
            db.session.flush()

            # Mark each student present/absent (70-95% present rate per student)
            for student in students:
                is_present = random.random() < random.uniform(0.70, 0.95)
                att = Attendance(
                    date=sdate,
                    status="present" if is_present else "absent",
                    session_id=session.id,
                    student_id=student.id,
                )
                db.session.add(att)

    db.session.commit()
    total_sessions = AttendanceSession.query.count()
    total_records = Attendance.query.count()
    print(f"  Created {total_sessions} attendance sessions, {total_records} attendance records.")


def _seed_assignments(teacher_user):
    """Create 2 assignments per batch with MCQ questions."""
    if Assignment.query.count() >= 8:
        print("  Assignments already seeded, skipping.")
        return

    batches = CoachingClass.query.all()
    subjects = list(CHEMISTRY_QUESTIONS.keys())

    assignment_count = 0
    for batch_idx, batch in enumerate(batches):
        for asn_num in range(2):
            subject = subjects[(batch_idx + asn_num) % len(subjects)]
            level = random.choice(["easy", "medium", "hard"])
            deadline = (_NOW + timedelta(days=random.randint(7, 60))).replace(
                hour=23, minute=59, second=0, microsecond=0
            )

            assignment = Assignment(
                title=f"{subject} - {batch.class_name} (Set {asn_num + 1})",
                level=level,
                deadline=deadline,
                allow_multiple_attempts=(asn_num == 1),
                class_id=batch.id,
                created_by=teacher_user.id,
            )
            db.session.add(assignment)
            db.session.flush()
            assignment_count += 1

            # Add questions
            questions = CHEMISTRY_QUESTIONS[subject]
            selected_qs = random.sample(questions, min(random.randint(4, 5), len(questions)))
            for q_data in selected_qs:
                marks = random.choice([1.0, 2.0])
                question = Question(
                    text=q_data["text"],
                    marks=marks,
                    negative_marks=round(marks * 0.25, 2),
                    assignment_id=assignment.id,
                )
                db.session.add(question)
                db.session.flush()

                for opt_idx, opt_text in enumerate(q_data["options"]):
                    option = AnswerOption(
                        option_text=opt_text,
                        is_correct=(opt_idx == q_data["correct"]),
                        question_id=question.id,
                    )
                    db.session.add(option)

    db.session.commit()
    print(f"  Created {assignment_count} assignments with questions.")


def _seed_assignment_attempts():
    """Create attempts for ~70% of students per assignment."""
    if AssignmentAttempt.query.count() >= 10:
        print("  Assignment attempts already seeded, skipping.")
        return

    student_role = Role.query.filter_by(name="student").first()
    assignments = Assignment.query.all()

    attempt_count = 0
    for assignment in assignments:
        students = User.query.filter_by(
            role_id=student_role.id, class_id=assignment.class_id
        ).all()
        if not students:
            continue

        # ~70% of students attempt each assignment
        attempting = random.sample(students, max(1, int(len(students) * 0.7)))
        questions = Question.query.filter_by(assignment_id=assignment.id).all()
        max_score = sum(q.marks for q in questions)

        for student in attempting:
            # Generate a realistic score (40-100% range, skewed higher)
            pct = random.triangular(40, 100, 75)
            score = round(max_score * pct / 100, 1)
            percentage = round((score / max_score) * 100, 1) if max_score > 0 else 0

            attempt = AssignmentAttempt(
                student_id=student.id,
                assignment_id=assignment.id,
                attempt_number=1,
                score=score,
                max_score=max_score,
                percentage=percentage,
                attempted_at=_NOW - timedelta(days=random.randint(7, 90), hours=random.randint(0, 15)),
            )
            db.session.add(attempt)
            attempt_count += 1

    db.session.commit()
    print(f"  Created {attempt_count} assignment attempts.")


def _seed_performance():
    """Calculate and store performance records for all students."""
    student_role = Role.query.filter_by(name="student").first()
    students = User.query.filter_by(role_id=student_role.id).all()

    if Performance.query.count() >= len(students) // 2:
        print("  Performance already seeded, skipping.")
        return

    for student in students:
        existing = db.session.get(Performance, student.id)
        if existing:
            continue

        # Aggregate assignment scores
        attempts = AssignmentAttempt.query.filter_by(student_id=student.id).all()
        total_asn_score = sum(a.score for a in attempts)
        total_asn_max = sum(a.max_score for a in attempts)
        asn_avg = round((total_asn_score / total_asn_max) * 100, 1) if total_asn_max > 0 else 0

        # Aggregate experiment scores
        exp_attempts = ExperimentAttempt.query.filter_by(student_id=student.id, is_graded=True).all()
        total_exp_score = sum(e.score or 0 for e in exp_attempts)
        total_exp_max = sum(e.max_score or 0 for e in exp_attempts)
        exp_avg = round((total_exp_score / total_exp_max) * 100, 1) if total_exp_max > 0 else 0

        # Overall (weighted: 60% assignments, 40% experiments if data exists)
        if total_exp_max > 0:
            overall = round(asn_avg * 0.6 + exp_avg * 0.4, 1)
        else:
            overall = asn_avg

        perf = Performance(
            student_id=student.id,
            total_assignment_score=total_asn_score,
            total_assignment_max_score=total_asn_max,
            assignment_average=asn_avg,
            total_experiment_score=total_exp_score,
            total_experiment_max_score=total_exp_max,
            experiment_average=exp_avg,
            overall_average=overall,
        )
        db.session.add(perf)

    db.session.commit()
    print(f"  Created performance records for {len(students)} students.")


def _seed_fees(teacher_user):
    """Create fee records for all students with mixed statuses."""
    if Fee.query.count() >= 10:
        print("  Fees already seeded, skipping.")
        return

    student_role = Role.query.filter_by(name="student").first()
    students = User.query.filter_by(role_id=student_role.id).all()

    batch_fees = {
        "JEE Advanced 2026": 25000,
        "JEE Mains 2026": 22000,
        "NEET 2026": 22000,
        "Foundation Class 11": 15000,
        "Foundation Class 12": 15000,
        "Olympiad Prep": 18000,
        "Crash Course": 12000,
        "Weekend Batch": 10000,
    }

    fee_count = 0
    for i, student in enumerate(students):
        batch = db.session.get(CoachingClass, student.class_id) if student.class_id else None
        total = batch_fees.get(batch.class_name, 15000) if batch else 15000
        total_dec = Decimal(str(total))

        # Distribute statuses: ~40% paid, ~30% partial, ~30% unpaid
        rand = random.random()
        if rand < 0.4:
            status = "paid"
            paid = total_dec
        elif rand < 0.7:
            status = "partial"
            paid = Decimal(str(round(float(total_dec) * random.uniform(0.3, 0.7), 2)))
        else:
            status = "unpaid"
            paid = Decimal("0")

        if status == "paid":
            due_date = _NOW + timedelta(days=random.randint(-30, 30))
        elif status == "partial":
            due_date = _NOW + timedelta(days=random.randint(5, 45))
        else:
            due_date = _NOW + timedelta(days=random.randint(3, 60))

        fee = Fee(
            total_amount=total_dec,
            paid_amount=paid,
            status=status,
            due_date=due_date,
            student_id=student.id,
        )
        db.session.add(fee)
        db.session.flush()
        fee_count += 1

        # Add payment records for paid/partial fees
        if status in ("paid", "partial"):
            remaining = float(paid)
            payment_num = 1
            while remaining > 0:
                amount = min(remaining, round(float(total_dec) * random.uniform(0.3, 0.5), 2))
                if remaining - amount < 100:
                    amount = remaining
                payment = Payment(
                    amount=Decimal(str(round(amount, 2))),
                    paid_at=_NOW - timedelta(days=random.randint(10, 90), hours=random.randint(0, 8)),
                    recorded_by=teacher_user.id,
                    fee_id=fee.id,
                )
                db.session.add(payment)
                remaining -= amount
                payment_num += 1
                if payment_num > 4:
                    break

    db.session.commit()
    print(f"  Created {fee_count} fee records with payments.")


def _seed_schedule():
    """Create weekly schedule for all batches."""
    if WeeklySchedule.query.count() >= 10:
        print("  Schedule already seeded, skipping.")
        return

    batches = CoachingClass.query.all()
    subjects = [
        "Organic Chemistry", "Inorganic Chemistry", "Physical Chemistry",
        "Lab Session", "Problem Solving", "Doubt Clearing",
    ]
    rooms = ["Room 101", "Room 102", "Room 201", "Lab A", "Lab B", "Seminar Hall"]
    days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    time_slots = [
        ("09:00", "10:30"), ("10:45", "12:15"), ("13:00", "14:30"),
        ("14:45", "16:15"), ("16:30", "18:00"),
    ]

    schedule_count = 0
    for batch in batches:
        # 4-5 classes per week for each batch
        num_classes = random.randint(4, 5)
        chosen_days = random.sample(days, num_classes)
        for day in chosen_days:
            slot = random.choice(time_slots)
            subj = random.choice(subjects)
            room = random.choice(rooms)
            entry = WeeklySchedule(
                day=day,
                time_start=slot[0],
                time_end=slot[1],
                subject=subj,
                batch=batch.class_name,
                teacher="Dr. Teacher",
                room=room,
                meeting_link=batch.session_link or "",
            )
            db.session.add(entry)
            schedule_count += 1

    db.session.commit()
    print(f"  Created {schedule_count} schedule entries.")


def _seed_meetings(teacher_user):
    """Create meetings & tutor availability slots."""
    if Meeting.query.count() >= 5:
        print("  Meetings already seeded, skipping.")
        return

    student_role = Role.query.filter_by(name="student").first()
    parent_role = Role.query.filter_by(name="parent").first()
    parents = User.query.filter_by(role_id=parent_role.id).limit(8).all()
    students = User.query.filter_by(role_id=student_role.id).limit(10).all()

    meeting_data = []

    # Past completed meetings (with parents)
    for i in range(5):
        participant = parents[i % len(parents)] if parents else students[i % len(students)]
        meeting_data.append({
            "meeting_name": f"PTM Discussion - {participant.name}",
            "scheduled_at": _NOW - timedelta(days=random.randint(14, 45), hours=random.choice([0, 2, 4, 6])),
            "duration_minutes": random.choice([15, 20, 30]),
            "status": "completed",
            "meeting_link": "https://meet.google.com/ptm-session",
            "notes": "Discussed academic progress and areas for improvement.",
            "organizer_id": teacher_user.id,
            "participant_id": participant.id,
        })

    # Upcoming scheduled meetings
    for i in range(6):
        participant = parents[(i + 5) % len(parents)] if parents else students[i % len(students)]
        meeting_data.append({
            "meeting_name": f"Progress Review - {participant.name}",
            "scheduled_at": _NOW + timedelta(days=random.randint(1, 30), hours=random.choice([10, 11, 14, 15, 16])),
            "duration_minutes": random.choice([15, 20, 30]),
            "status": "scheduled",
            "meeting_link": "https://meet.google.com/progress-review",
            "notes": "",
            "organizer_id": teacher_user.id,
            "participant_id": participant.id,
        })

    # A couple cancelled
    for i in range(2):
        participant = students[i % len(students)]
        meeting_data.append({
            "meeting_name": f"Extra Help - {participant.name}",
            "scheduled_at": _NOW - timedelta(days=random.randint(5, 20), hours=8),
            "duration_minutes": 30,
            "status": "cancelled",
            "meeting_link": "",
            "notes": "Cancelled by participant.",
            "organizer_id": teacher_user.id,
            "participant_id": participant.id,
        })

    for m in meeting_data:
        db.session.add(Meeting(**m))

    # Tutor availability slots (next 2 weeks from today)
    base_date = _TODAY + timedelta(days=1)
    for day_offset in range(14):
        d = base_date + timedelta(days=day_offset)
        if d.weekday() >= 6:  # skip Sunday
            continue
        # 2-3 slots per day
        for hour in random.sample([10, 11, 14, 15, 16], random.randint(2, 3)):
            slot = TutorAvailability(
                tutor_id=teacher_user.id,
                available_from=datetime.combine(d, datetime.min.time()).replace(hour=hour, tzinfo=timezone.utc),
                available_to=datetime.combine(d, datetime.min.time()).replace(hour=hour + 1, tzinfo=timezone.utc),
                is_booked=random.random() < 0.2,
            )
            db.session.add(slot)

    db.session.commit()
    meeting_count = Meeting.query.count()
    slot_count = TutorAvailability.query.count()
    print(f"  Created {meeting_count} meetings, {slot_count} availability slots.")


def _seed_announcements(teacher_user):
    """Create global and batch-specific announcements."""
    if Announcement.query.filter(Announcement.title == "Mid-Term Examination Schedule").first():
        print("  Announcements already seeded, skipping.")
        return

    batches = CoachingClass.query.all()
    batch_map = {i: b.id for i, b in enumerate(batches)}

    for a_data in ANNOUNCEMENT_DATA:
        batch_id = None
        if not a_data["global"]:
            batch_idx = a_data.get("batch_index", 0)
            batch_id = batch_map.get(batch_idx)

        ann = Announcement(
            title=a_data["title"],
            body=a_data["body"],
            batch_id=batch_id,
            created_by=teacher_user.id,
            created_at=_NOW - timedelta(days=random.randint(3, 30), hours=random.randint(0, 10)),
        )
        db.session.add(ann)

    db.session.commit()
    print(f"  Created {len(ANNOUNCEMENT_DATA)} announcements.")


def _seed_doubts(teacher_user):
    """Create student doubts with mixed statuses."""
    if Doubt.query.count() >= 5:
        print("  Doubts already seeded, skipping.")
        return

    student_role = Role.query.filter_by(name="student").first()
    students = User.query.filter_by(role_id=student_role.id).all()
    if not students:
        return

    doubt_count = 0
    for i, (question, reply) in enumerate(DOUBT_QUESTIONS):
        student = students[i % len(students)]
        created = _NOW - timedelta(days=random.randint(3, 90), hours=random.randint(0, 12))

        doubt = Doubt(
            question_text=question,
            student_id=student.id,
            created_at=created,
        )

        if reply is not None:
            doubt.tutor_reply = reply
            doubt.status = "resolved"
            doubt.tutor_id = teacher_user.id
            doubt.replied_at = created + timedelta(hours=random.randint(1, 48))
        else:
            doubt.status = "pending"

        db.session.add(doubt)
        doubt_count += 1

    db.session.commit()
    resolved = sum(1 for _, r in DOUBT_QUESTIONS if r is not None)
    pending = doubt_count - resolved
    print(f"  Created {doubt_count} doubts ({resolved} resolved, {pending} pending).")


def _seed_tasks():
    """Create study plan tasks for various students."""
    if Task.query.count() >= 10:
        print("  Tasks already seeded, skipping.")
        return

    student_role = Role.query.filter_by(name="student").first()
    students = User.query.filter_by(role_id=student_role.id).all()
    if not students:
        return

    task_count = 0
    for i in range(30):
        student = students[i % len(students)]
        template = TASK_TEMPLATES[i % len(TASK_TEMPLATES)]

        # Distribute statuses
        if i < 10:
            status = "completed"
            start = _NOW - timedelta(days=random.randint(50, 80), hours=15)
            end = start + timedelta(days=random.randint(1, 5))
        elif i < 20:
            status = "pending"
            start = _NOW - timedelta(days=random.randint(1, 10), hours=15)
            end = _NOW + timedelta(days=random.randint(7, 30), hours=23, minutes=59)
        else:
            status = "overdue"
            start = _NOW - timedelta(days=random.randint(40, 60), hours=15)
            end = _NOW - timedelta(days=random.randint(5, 30), hours=1)

        task = Task(
            task_name=template[0],
            task_description=template[1],
            start_datetime=start,
            end_datetime=end,
            status=status,
            student_id=student.id,
        )
        db.session.add(task)
        task_count += 1

    db.session.commit()
    print(f"  Created {task_count} study plan tasks.")


def _seed_experiments():
    """Create experiments and student attempts."""
    if Experiment.query.count() >= 2:
        print("  Experiments already seeded, skipping.")
        return

    experiments = [
        {
            "title": "Acid-Base Titration",
            "description": "Determine the concentration of an unknown acid by titrating it with a standard base solution. Observe the color change at the endpoint using phenolphthalein indicator.",
            "difficulty_level": 2,
            "simulation_config": {
                "type": "titration",
                "chemicals": ["hcl", "naoh", "phenolphthalein"],
                "apparatus": ["burette", "conical_flask", "pipette"],
                "target_volume": 25.0,
            },
        },
        {
            "title": "Flame Test for Metal Ions",
            "description": "Identify metal ions by observing the characteristic colors they produce when heated in a Bunsen burner flame. Test samples of Na, K, Cu, Ca, and Ba salts.",
            "difficulty_level": 1,
            "simulation_config": {
                "type": "flame_test",
                "metals": ["sodium", "potassium", "copper", "calcium", "barium"],
                "expected_colors": ["yellow", "lilac", "green", "brick-red", "apple-green"],
            },
        },
        {
            "title": "Electrolysis of Water",
            "description": "Decompose water into hydrogen and oxygen gases using electrical energy. Measure the volumes of gases collected and verify the 2:1 ratio.",
            "difficulty_level": 3,
            "simulation_config": {
                "type": "electrolysis",
                "electrolyte": "dilute_h2so4",
                "electrodes": ["platinum", "platinum"],
                "expected_ratio": {"H2": 2, "O2": 1},
            },
        },
        {
            "title": "pH Measurement of Common Substances",
            "description": "Measure the pH of various household and lab chemicals using a pH meter and universal indicator. Classify each substance as acidic, neutral, or basic.",
            "difficulty_level": 1,
            "simulation_config": {
                "type": "ph_measurement",
                "substances": ["lemon_juice", "vinegar", "water", "baking_soda", "bleach", "milk", "soap"],
                "expected_ph": [2.0, 2.5, 7.0, 8.3, 12.5, 6.5, 10.0],
            },
        },
    ]

    exp_objects = []
    for exp_data in experiments:
        exp = Experiment(**exp_data)
        db.session.add(exp)
        db.session.flush()
        exp_objects.append(exp)

    # Create student attempts
    student_role = Role.query.filter_by(name="student").first()
    students = User.query.filter_by(role_id=student_role.id).limit(20).all()

    attempt_count = 0
    for i, student in enumerate(students[:15]):
        exp = exp_objects[i % len(exp_objects)]
        mode = random.choice(["demo", "practice", "exam"])
        max_score = 10.0
        score = round(random.uniform(4.0, 10.0), 1)

        started = _NOW - timedelta(days=random.randint(7, 60), hours=random.randint(0, 7))
        submitted = started + timedelta(minutes=random.randint(15, 60))

        attempt = ExperimentAttempt(
            mode=mode,
            is_submitted=True,
            is_graded=(mode == "exam"),
            actions_log=[
                {"action": "selected_chemicals", "timestamp": started.isoformat()},
                {"action": "mixed_reagents", "timestamp": (started + timedelta(minutes=5)).isoformat()},
                {"action": "recorded_observation", "timestamp": (started + timedelta(minutes=10)).isoformat()},
            ],
            result_summary=f"Student completed the {exp.title} experiment with {'good' if score >= 7 else 'satisfactory'} results.",
            score=score if mode == "exam" else None,
            max_score=max_score if mode == "exam" else None,
            graded_at=submitted + timedelta(hours=2) if mode == "exam" else None,
            started_at=started,
            submitted_at=submitted,
            student_id=student.id,
            experiment_id=exp.id,
        )
        db.session.add(attempt)
        attempt_count += 1

    db.session.commit()
    print(f"  Created {len(experiments)} experiments, {attempt_count} attempt records.")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def seed_sample_data():
    app = create_app()
    with app.app_context():
        print("Seeding sample data...")

        teacher = User.query.filter_by(email="syphonop@gmail.com").first()
        if not teacher:
            print("ERROR: Run create_initial_data.py first!")
            return

        # Phase 1: Core entities
        print("\n[Phase 1] Core entities...")
        _seed_batches()
        _seed_students_and_parents(teacher)

        # Phase 2: Attendance
        print("\n[Phase 2] Attendance...")
        _seed_attendance()

        # Phase 3: Assignments & performance
        print("\n[Phase 3] Assignments & performance...")
        _seed_assignments(teacher)
        _seed_assignment_attempts()

        # Phase 4: Experiments (before performance calc)
        print("\n[Phase 4] Experiments...")
        _seed_experiments()

        # Phase 5: Performance (after assignments + experiments)
        print("\n[Phase 5] Performance records...")
        _seed_performance()

        # Phase 6: Financial data
        print("\n[Phase 6] Fees & payments...")
        _seed_fees(teacher)

        # Phase 7: Schedule & meetings
        print("\n[Phase 7] Schedule & meetings...")
        _seed_schedule()
        _seed_meetings(teacher)

        # Phase 8: Communication & learning
        print("\n[Phase 8] Announcements, doubts, tasks...")
        _seed_announcements(teacher)
        _seed_doubts(teacher)
        _seed_tasks()

        print("\n✅ Sample data seeded successfully!")
        print("   Login as syphonop@gmail.com / TeacherPassword to explore the admin dashboard.")
        print("   Login as student1@study.com / Student@123 to explore the student dashboard.")
        print("   Login as parent1@study.com / Parent@123 to explore the parent dashboard.")


if __name__ == "__main__":
    seed_sample_data()
