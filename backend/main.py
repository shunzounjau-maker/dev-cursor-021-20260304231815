from typing import List

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from . import models, schemas, security
from .database import Base, engine, get_db
from .seed import init_seed

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

app = FastAPI(title="Campus Management System")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    db = next(get_db())
    try:
        init_seed(db)
    finally:
        db.close()


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> models.User:
    payload = security.decode_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
        )
    user = db.query(models.User).filter_by(id=payload.get("user_id")).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    return user


def require_role(user: models.User, role: str):
    if user.role != role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden",
        )


@app.post("/api/auth/login", response_model=schemas.TokenResponse)
def login(data: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter_by(username=data.username).first()
    if not user or not security.verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )
    token = security.create_access_token(user)
    return schemas.TokenResponse(
        token=token,
        user=schemas.UserPublic(
            username=user.username,
            role=user.role,
            name=user.name,
            email=user.email,
        ),
    )


@app.post("/api/teachers", response_model=schemas.TeacherOut)
def create_teacher(
    data: schemas.TeacherCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "admin")
    existing = db.query(models.User).filter_by(username=data.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    user = models.User(
        username=data.username,
        password_hash=security.hash_password(data.password),
        role="teacher",
        name=data.name,
        email=data.email,
    )
    db.add(user)
    db.flush()

    teacher = models.Teacher(
        user_id=user.id,
        staff_no=data.staff_no,
        department=data.department,
    )
    db.add(teacher)
    db.commit()
    db.refresh(teacher)
    db.refresh(user)

    return schemas.TeacherOut(
        id=teacher.id,
        username=user.username,
        name=user.name,
        staff_no=teacher.staff_no,
        department=teacher.department,
        email=user.email,
    )


@app.get("/api/teachers", response_model=List[schemas.TeacherOut])
def list_teachers(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if current_user.role not in ("admin", "teacher"):
        raise HTTPException(status_code=403, detail="Forbidden")
    teachers = db.query(models.Teacher).all()
    result: List[schemas.TeacherOut] = []
    for t in teachers:
        user = t.user
        result.append(
            schemas.TeacherOut(
                id=t.id,
                username=user.username,
                name=user.name,
                staff_no=t.staff_no,
                department=t.department,
                email=user.email,
            )
        )
    return result


@app.post("/api/students", response_model=schemas.StudentOut)
def create_student(
    data: schemas.StudentCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "admin")
    existing = db.query(models.User).filter_by(username=data.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    user = models.User(
        username=data.username,
        password_hash=security.hash_password(data.password),
        role="student",
        name=data.name,
        email=data.email,
    )
    db.add(user)
    db.flush()

    student = models.Student(
        user_id=user.id,
        student_no=data.student_no,
        grade=data.grade,
        class_name=data.class_name,
    )
    db.add(student)
    db.commit()
    db.refresh(student)
    db.refresh(user)

    return schemas.StudentOut(
        id=student.id,
        username=user.username,
        name=user.name,
        student_no=student.student_no,
        grade=student.grade,
        class_name=student.class_name,
        email=user.email,
    )


@app.get("/api/students", response_model=List[schemas.StudentOut])
def list_students(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if current_user.role not in ("admin", "teacher"):
        raise HTTPException(status_code=403, detail="Forbidden")
    students = db.query(models.Student).all()
    result: List[schemas.StudentOut] = []
    for s in students:
        user = s.user
        result.append(
            schemas.StudentOut(
                id=s.id,
                username=user.username,
                name=user.name,
                student_no=s.student_no,
                grade=s.grade,
                class_name=s.class_name,
                email=user.email,
            )
        )
    return result


@app.post("/api/courses", response_model=schemas.CourseOut)
def create_course(
    data: schemas.CourseCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "admin")
    existing = db.query(models.Course).filter_by(code=data.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Course already exists")
    course = models.Course(
        code=data.code,
        name=data.name,
        credits=data.credits,
        description=data.description,
    )
    db.add(course)
    db.commit()
    db.refresh(course)
    return course


@app.get("/api/courses", response_model=List[schemas.CourseOut])
def list_courses(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    courses = db.query(models.Course).all()
    return courses


@app.post("/api/classes", response_model=schemas.ClassOut)
def create_class(
    data: schemas.ClassCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "admin")
    course = db.query(models.Course).filter_by(id=data.course_id).first()
    teacher = db.query(models.Teacher).filter_by(id=data.teacher_id).first()
    if not course or not teacher:
        raise HTTPException(status_code=400, detail="Invalid course_id or teacher_id")
    cls = models.Class(
        course_id=course.id,
        teacher_id=teacher.id,
        semester=data.semester,
        schedule=data.schedule,
        capacity=data.capacity,
    )
    db.add(cls)
    db.commit()
    db.refresh(cls)
    return cls


@app.get("/api/classes", response_model=List[schemas.ClassOut])
def list_classes(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if current_user.role not in ("admin", "teacher", "student"):
        raise HTTPException(status_code=403, detail="Forbidden")
    classes = db.query(models.Class).all()
    return classes


@app.post("/api/enrollments", response_model=schemas.EnrollmentOut)
def create_enrollment(
    data: schemas.EnrollmentCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "student")
    student = db.query(models.Student).filter_by(user_id=current_user.id).first()
    if not student:
        raise HTTPException(status_code=400, detail="Student profile not found")

    cls = db.query(models.Class).filter_by(id=data.class_id).first()
    if not cls:
        raise HTTPException(status_code=400, detail="Class not found")

    # 学分上限检查：30 学分/学期
    course = cls.course
    if course is None:
        raise HTTPException(status_code=400, detail="Course not found for class")
    semester = cls.semester

    enrollments = (
        db.query(models.Enrollment)
        .join(models.Class, models.Enrollment.class_id == models.Class.id)
        .join(models.Course, models.Class.course_id == models.Course.id)
        .filter(
            models.Enrollment.student_id == student.id,
            models.Class.semester == semester,
        )
        .all()
    )
    total_credits = sum(e.class_.course.credits for e in enrollments)
    if total_credits + course.credits > 30:
        raise HTTPException(status_code=400, detail="Credit limit exceeded")

    existing = (
        db.query(models.Enrollment)
        .filter_by(class_id=cls.id, student_id=student.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Already enrolled")

    enrollment = models.Enrollment(class_id=cls.id, student_id=student.id)
    db.add(enrollment)
    db.commit()
    db.refresh(enrollment)
    return schemas.EnrollmentOut(
        id=enrollment.id,
        class_id=enrollment.class_id,
        message="选课成功",
    )


@app.post("/api/grades", response_model=schemas.GradeOut)
def record_grade(
    data: schemas.GradeCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "teacher")
    teacher = db.query(models.Teacher).filter_by(user_id=current_user.id).first()
    if not teacher:
        raise HTTPException(status_code=400, detail="Teacher profile not found")

    enrollment = (
        db.query(models.Enrollment)
        .join(models.Class, models.Enrollment.class_id == models.Class.id)
        .filter(
            models.Enrollment.id == data.enrollment_id,
            models.Class.teacher_id == teacher.id,
        )
        .first()
    )
    if not enrollment:
        raise HTTPException(status_code=400, detail="Enrollment not found")

    grade = (
        db.query(models.Grade)
        .filter_by(enrollment_id=enrollment.id)
        .first()
    )
    if grade:
        grade.score = data.score
    else:
        grade = models.Grade(enrollment_id=enrollment.id, score=data.score)
        db.add(grade)
    db.commit()
    db.refresh(grade)

    return schemas.GradeOut(
        id=grade.id,
        enrollment_id=grade.enrollment_id,
        score=grade.score,
        message="成绩录入成功",
    )


@app.get("/api/timetable", response_model=List[schemas.TimetableItem])
def get_timetable(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "student")
    student = db.query(models.Student).filter_by(user_id=current_user.id).first()
    if not student:
        raise HTTPException(status_code=400, detail="Student profile not found")

    enrollments = (
        db.query(models.Enrollment)
        .join(models.Class, models.Enrollment.class_id == models.Class.id)
        .join(models.Course, models.Class.course_id == models.Course.id)
        .join(models.Teacher, models.Class.teacher_id == models.Teacher.id)
        .join(models.User, models.Teacher.user_id == models.User.id)
        .filter(models.Enrollment.student_id == student.id)
        .all()
    )

    items: List[schemas.TimetableItem] = []
    for e in enrollments:
        cls = e.class_
        course = cls.course
        teacher = cls.teacher
        teacher_user = teacher.user
        items.append(
            schemas.TimetableItem(
                course_name=course.name,
                teacher_name=teacher_user.name,
                schedule=cls.schedule,
                semester=cls.semester,
            )
        )
    return items


@app.get("/api/grades", response_model=List[schemas.StudentGradeItem])
def get_student_grades(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "student")
    student = db.query(models.Student).filter_by(user_id=current_user.id).first()
    if not student:
        raise HTTPException(status_code=400, detail="Student profile not found")

    grades = (
        db.query(models.Grade)
        .join(models.Enrollment, models.Grade.enrollment_id == models.Enrollment.id)
        .join(models.Class, models.Enrollment.class_id == models.Class.id)
        .join(models.Course, models.Class.course_id == models.Course.id)
        .filter(models.Enrollment.student_id == student.id)
        .all()
    )

    items: List[schemas.StudentGradeItem] = []
    for g in grades:
        course = g.enrollment.class_.course
        items.append(
            schemas.StudentGradeItem(
                course_name=course.name,
                score=g.score,
            )
        )
    return items


@app.get("/api/teacher/classes", response_model=List[schemas.TeacherClassItem])
def get_teacher_classes(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "teacher")
    teacher = db.query(models.Teacher).filter_by(user_id=current_user.id).first()
    if not teacher:
        raise HTTPException(status_code=400, detail="Teacher profile not found")

    classes = (
        db.query(models.Class)
        .join(models.Course, models.Class.course_id == models.Course.id)
        .filter(models.Class.teacher_id == teacher.id)
        .all()
    )
    items: List[schemas.TeacherClassItem] = []
    for cls in classes:
        course = cls.course
        enrollment_count = (
            db.query(models.Enrollment)
            .filter_by(class_id=cls.id)
            .count()
        )
        items.append(
            schemas.TeacherClassItem(
                class_id=cls.id,
                course_name=course.name,
                semester=cls.semester,
                schedule=cls.schedule,
                enrollment_count=enrollment_count,
            )
        )
    return items


@app.get(
    "/api/teacher/classes/{class_id}/students",
    response_model=List[schemas.ClassStudentItem],
)
def get_class_students(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    require_role(current_user, "teacher")
    teacher = db.query(models.Teacher).filter_by(user_id=current_user.id).first()
    if not teacher:
        raise HTTPException(status_code=400, detail="Teacher profile not found")

    cls = db.query(models.Class).filter_by(id=class_id, teacher_id=teacher.id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")

    enrollments = (
        db.query(models.Enrollment)
        .join(models.Student, models.Enrollment.student_id == models.Student.id)
        .join(models.User, models.Student.user_id == models.User.id)
        .outerjoin(models.Grade, models.Enrollment.id == models.Grade.enrollment_id)
        .filter(models.Enrollment.class_id == cls.id)
        .all()
    )

    items: List[schemas.ClassStudentItem] = []
    for e in enrollments:
        student = e.student
        user = student.user
        score = e.grade.score if e.grade else None
        items.append(
            schemas.ClassStudentItem(
                enrollment_id=e.id,
                student_name=user.name,
                student_no=student.student_no,
                score=score,
            )
        )
    return items


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host="0.0.0.0", port=3000, reload=True)

