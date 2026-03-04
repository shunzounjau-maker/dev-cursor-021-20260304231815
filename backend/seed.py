import json
from pathlib import Path

from sqlalchemy.orm import Session

from . import models
from .security import hash_password

DATA_ROOT = Path("/workspace/data/021/seed")


def _load_json(name: str):
    path = DATA_ROOT / name
    if not path.exists():
        return []
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def seed_users(db: Session):
    users = _load_json("users.json")
    for item in users:
        username = item["username"]
        existing = db.query(models.User).filter_by(username=username).first()
        if existing:
            continue
        user = models.User(
            username=username,
            password_hash=hash_password(item["password"]),
            role=item["role"],
            name=item.get("name") or username,
            email=item.get("email"),
        )
        db.add(user)
    db.commit()


def seed_teachers_students(db: Session):
    teachers = _load_json("teachers.json")
    for item in teachers:
        username = item["username"]
        user = db.query(models.User).filter_by(username=username).first()
        if not user:
            continue
        exists = db.query(models.Teacher).filter_by(user_id=user.id).first()
        if exists:
            continue
        teacher = models.Teacher(
            user_id=user.id,
            staff_no=item["staff_no"],
            department=item.get("department"),
        )
        db.add(teacher)

    students = _load_json("students.json")
    for item in students:
        username = item["username"]
        user = db.query(models.User).filter_by(username=username).first()
        if not user:
            continue
        exists = db.query(models.Student).filter_by(user_id=user.id).first()
        if exists:
            continue
        student = models.Student(
            user_id=user.id,
            student_no=item["student_no"],
            grade=item.get("grade"),
            class_name=item.get("class_name"),
        )
        db.add(student)

    db.commit()


def seed_courses_classes(db: Session):
    courses = _load_json("courses.json")
    for item in courses:
        code = item["code"]
        existing = db.query(models.Course).filter_by(code=code).first()
        if existing:
            continue
        course = models.Course(
            code=code,
            name=item["name"],
            credits=item["credits"],
            description=item.get("description"),
        )
        db.add(course)
    db.commit()

    classes = _load_json("classes.json")
    for item in classes:
        course = db.query(models.Course).filter_by(code=item["course_code"]).first()
        teacher = (
            db.query(models.Teacher)
            .filter_by(staff_no=item["teacher_staff_no"])
            .first()
        )
        if not course or not teacher:
            continue
        exists = (
            db.query(models.Class)
            .filter_by(
                course_id=course.id,
                teacher_id=teacher.id,
                semester=item["semester"],
                schedule=item["schedule"],
            )
            .first()
        )
        if exists:
            continue
        cls = models.Class(
            course_id=course.id,
            teacher_id=teacher.id,
            semester=item["semester"],
            schedule=item["schedule"],
            capacity=item["capacity"],
        )
        db.add(cls)
    db.commit()


def init_seed(db: Session):
    # 简单依据是否存在任意用户判断是否已初始化
    has_user = db.query(models.User).first()
    if has_user:
        return
    seed_users(db)
    seed_teachers_students(db)
    seed_courses_classes(db)

