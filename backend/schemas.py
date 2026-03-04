from typing import List, Optional

from pydantic import BaseModel, Field


class UserPublic(BaseModel):
    username: str
    role: str
    name: str
    email: Optional[str] = None


class TokenResponse(BaseModel):
    token: str
    user: UserPublic


class LoginRequest(BaseModel):
    username: str
    password: str


class TeacherCreate(BaseModel):
    username: str
    password: str
    name: str
    staff_no: str
    department: Optional[str] = None
    email: Optional[str] = None


class TeacherOut(BaseModel):
    id: int
    username: str
    name: str
    staff_no: str
    department: Optional[str] = None
    email: Optional[str] = None

    class Config:
        from_attributes = True


class StudentCreate(BaseModel):
    username: str
    password: str
    name: str
    student_no: str
    grade: Optional[str] = None
    class_name: Optional[str] = None
    email: Optional[str] = None


class StudentOut(BaseModel):
    id: int
    username: str
    name: str
    student_no: str
    grade: Optional[str] = None
    class_name: Optional[str] = None
    email: Optional[str] = None

    class Config:
        from_attributes = True


class CourseCreate(BaseModel):
    code: str
    name: str
    credits: int = Field(ge=0)
    description: Optional[str] = None


class CourseOut(BaseModel):
    id: int
    code: str
    name: str
    credits: int
    description: Optional[str] = None

    class Config:
        from_attributes = True


class ClassCreate(BaseModel):
    course_id: int
    teacher_id: int
    semester: str
    schedule: str
    capacity: int = Field(ge=0)


class ClassOut(BaseModel):
    id: int
    course_id: int
    teacher_id: int
    semester: str
    schedule: str
    capacity: int

    class Config:
        from_attributes = True


class EnrollmentCreate(BaseModel):
    class_id: int


class EnrollmentOut(BaseModel):
    id: int
    class_id: int
    message: str


class GradeCreate(BaseModel):
    enrollment_id: int
    score: int = Field(ge=0, le=100)


class GradeOut(BaseModel):
    id: int
    enrollment_id: int
    score: int
    message: str


class TimetableItem(BaseModel):
    course_name: str
    teacher_name: str
    schedule: str
    semester: str


class StudentGradeItem(BaseModel):
    course_name: str
    score: int


class TeacherClassItem(BaseModel):
    class_id: int
    course_name: str
    semester: str
    schedule: str
    enrollment_count: int


class ClassStudentItem(BaseModel):
    enrollment_id: int
    student_name: str
    student_no: str
    score: Optional[int] = None


