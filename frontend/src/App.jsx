import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000/api'

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `请求失败：${res.status}`)
  }
  // 某些接口可能返回空正文
  const raw = await res.text()
  return raw ? JSON.parse(raw) : null
}

function LoginView({ onLogin }) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin123')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      })
      onLogin(data)
    } catch (err) {
      setError(err.message || '登录失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="login-title">
          <h1>校园管理系统</h1>
          <p>使用管理员 / 教师 / 学生账号登录体验不同角色视图。</p>
        </div>
        <form className="login-form" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="username">用户名</label>
            <input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="例如：admin / teacher_xxx / student_xxx"
            />
          </div>
          <div>
            <label htmlFor="password">密码</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="默认示例密码如 admin123 / teacher123"
            />
          </div>
          <button className="login-button" type="submit" disabled={loading}>
            {loading ? '登录中...' : '登录'}
          </button>
        </form>
        <div className="helper-text">
          示例账号：
          <br />
          <span className="tag">管理员：admin / admin123</span>
          <br />
          <span className="tag">教师：seed 中 teacher_wang / teacher_li</span>
          <br />
          <span className="tag">学生：seed 中 student_zhang 等</span>
        </div>
        {error && <div className="error-text">{error}</div>}
      </div>
    </div>
  )
}

function AdminDashboard({ token }) {
  const [stats, setStats] = useState({
    teachers: [],
    students: [],
    courses: [],
    classes: [],
  })
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('teacher')

  const [form, setForm] = useState({
    teacher: {
      username: 'teacher_new',
      password: 'teacher123',
      name: '',
      staff_no: '',
      department: '',
      email: '',
    },
    student: {
      username: 'student_new',
      password: 'student123',
      name: '',
      student_no: '',
      grade: '',
      class_name: '',
      email: '',
    },
    course: {
      code: 'NEW101',
      name: '',
      credits: 3,
      description: '',
    },
    class: {
      course_id: '',
      teacher_id: '',
      semester: '2024-2025-2',
      schedule: '',
      capacity: 30,
    },
  })

  const authHeader = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token],
  )

  useEffect(() => {
    async function loadStats() {
      setLoading(true)
      setError('')
      try {
        const [teachers, students, courses, classes] = await Promise.all([
          apiRequest('/teachers', { headers: authHeader }),
          apiRequest('/students', { headers: authHeader }),
          apiRequest('/courses', { headers: authHeader }),
          apiRequest('/classes', { headers: authHeader }),
        ])
        setStats({ teachers, students, courses, classes })
      } catch (err) {
        setError(err.message || '加载统计信息失败')
      } finally {
        setLoading(false)
      }
    }
    loadStats()
  }, [token, authHeader])

  const handleChange = (section, field, value) => {
    setForm((prev) => ({
      ...prev,
      [section]: { ...prev[section], [field]: value },
    }))
  }

  const handleSubmit = async (section) => {
    setMessage('')
    setError('')
    try {
      if (section === 'teacher') {
        const created = await apiRequest('/teachers', {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify(form.teacher),
        })
        setStats((prev) => ({
          ...prev,
          teachers: [...prev.teachers, created],
        }))
        setMessage(`教师 ${created.name} 创建成功`)
      } else if (section === 'student') {
        const created = await apiRequest('/students', {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify(form.student),
        })
        setStats((prev) => ({
          ...prev,
          students: [...prev.students, created],
        }))
        setMessage(`学生 ${created.name} 创建成功`)
      } else if (section === 'course') {
        const created = await apiRequest('/courses', {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            ...form.course,
            credits: Number(form.course.credits || 0),
          }),
        })
        setStats((prev) => ({
          ...prev,
          courses: [...prev.courses, created],
        }))
        setMessage(`课程 ${created.name} 创建成功`)
      } else if (section === 'class') {
        const created = await apiRequest('/classes', {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            ...form.class,
            course_id: Number(form.class.course_id),
            teacher_id: Number(form.class.teacher_id),
            capacity: Number(form.class.capacity || 0),
          }),
        })
        setStats((prev) => ({
          ...prev,
          classes: [...prev.classes, created],
        }))
        setMessage(`开课记录 #${created.id} 创建成功`)
      }
    } catch (err) {
      setError(err.message || '操作失败')
    }
  }

  const totalStudents = stats.students.length
  const totalTeachers = stats.teachers.length
  const totalCourses = stats.courses.length
  const totalClasses = stats.classes.length

  return (
    <>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>管理员 Dashboard</h2>
            <p className="panel-tagline">
              快速总览当前学期的教师、学生、课程与开课情况。
            </p>
          </div>
        </div>
        <div className="stats-row">
          <div className="stat-card">
            <div className="stat-label">学生总数</div>
            <div className="stat-value">{totalStudents}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">教师总数</div>
            <div className="stat-value">{totalTeachers}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">课程总数</div>
            <div className="stat-value">{totalCourses}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">本学期开课数</div>
            <div className="stat-value">{totalClasses}</div>
          </div>
        </div>
        {loading && <div className="helper-text">加载中...</div>}
        {error && <div className="error-text">{error}</div>}
        {message && <div className="success-text">{message}</div>}
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>基础管理表单</h2>
            <p className="panel-tagline">
              在不离开页面的情况下完成教师 / 学生 / 课程 / 开课的创建。
            </p>
          </div>
          <div className="tabs">
            <button
              className={`tab ${activeTab === 'teacher' ? 'active' : ''}`}
              onClick={() => setActiveTab('teacher')}
            >
              教师
            </button>
            <button
              className={`tab ${activeTab === 'student' ? 'active' : ''}`}
              onClick={() => setActiveTab('student')}
            >
              学生
            </button>
            <button
              className={`tab ${activeTab === 'course' ? 'active' : ''}`}
              onClick={() => setActiveTab('course')}
            >
              课程
            </button>
            <button
              className={`tab ${activeTab === 'class' ? 'active' : ''}`}
              onClick={() => setActiveTab('class')}
            >
              开课
            </button>
          </div>
        </div>

        {activeTab === 'teacher' && (
          <>
            <div className="form-grid">
              <div className="form-row">
                <label>用户名</label>
                <input
                  value={form.teacher.username}
                  onChange={(e) =>
                    handleChange('teacher', 'username', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>初始密码</label>
                <input
                  value={form.teacher.password}
                  onChange={(e) =>
                    handleChange('teacher', 'password', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>姓名</label>
                <input
                  value={form.teacher.name}
                  onChange={(e) =>
                    handleChange('teacher', 'name', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>工号</label>
                <input
                  value={form.teacher.staff_no}
                  onChange={(e) =>
                    handleChange('teacher', 'staff_no', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>院系</label>
                <input
                  value={form.teacher.department}
                  onChange={(e) =>
                    handleChange('teacher', 'department', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>邮箱</label>
                <input
                  value={form.teacher.email}
                  onChange={(e) =>
                    handleChange('teacher', 'email', e.target.value)
                  }
                />
              </div>
            </div>
            <button
              className="primary-button"
              type="button"
              onClick={() => handleSubmit('teacher')}
            >
              创建教师
            </button>
          </>
        )}

        {activeTab === 'student' && (
          <>
            <div className="form-grid">
              <div className="form-row">
                <label>用户名</label>
                <input
                  value={form.student.username}
                  onChange={(e) =>
                    handleChange('student', 'username', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>初始密码</label>
                <input
                  value={form.student.password}
                  onChange={(e) =>
                    handleChange('student', 'password', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>姓名</label>
                <input
                  value={form.student.name}
                  onChange={(e) =>
                    handleChange('student', 'name', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>学号</label>
                <input
                  value={form.student.student_no}
                  onChange={(e) =>
                    handleChange('student', 'student_no', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>年级</label>
                <input
                  value={form.student.grade}
                  onChange={(e) =>
                    handleChange('student', 'grade', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>班级</label>
                <input
                  value={form.student.class_name}
                  onChange={(e) =>
                    handleChange('student', 'class_name', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>邮箱</label>
                <input
                  value={form.student.email}
                  onChange={(e) =>
                    handleChange('student', 'email', e.target.value)
                  }
                />
              </div>
            </div>
            <button
              className="primary-button"
              type="button"
              onClick={() => handleSubmit('student')}
            >
              创建学生
            </button>
          </>
        )}

        {activeTab === 'course' && (
          <>
            <div className="form-grid">
              <div className="form-row">
                <label>课程号</label>
                <input
                  value={form.course.code}
                  onChange={(e) =>
                    handleChange('course', 'code', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>课程名称</label>
                <input
                  value={form.course.name}
                  onChange={(e) =>
                    handleChange('course', 'name', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>学分</label>
                <input
                  type="number"
                  value={form.course.credits}
                  onChange={(e) =>
                    handleChange('course', 'credits', e.target.value)
                  }
                />
              </div>
              <div className="form-row" style={{ gridColumn: '1 / -1' }}>
                <label>课程描述</label>
                <input
                  value={form.course.description}
                  onChange={(e) =>
                    handleChange('course', 'description', e.target.value)
                  }
                />
              </div>
            </div>
            <button
              className="primary-button"
              type="button"
              onClick={() => handleSubmit('course')}
            >
              创建课程
            </button>
          </>
        )}

        {activeTab === 'class' && (
          <>
            <div className="form-grid">
              <div className="form-row">
                <label>课程</label>
                <select
                  value={form.class.course_id}
                  onChange={(e) =>
                    handleChange('class', 'course_id', e.target.value)
                  }
                >
                  <option value="">选择课程</option>
                  {stats.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} - {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label>授课教师</label>
                <select
                  value={form.class.teacher_id}
                  onChange={(e) =>
                    handleChange('class', 'teacher_id', e.target.value)
                  }
                >
                  <option value="">选择教师</option>
                  {stats.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.staff_no})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <label>学期</label>
                <input
                  value={form.class.semester}
                  onChange={(e) =>
                    handleChange('class', 'semester', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>上课时间</label>
                <input
                  value={form.class.schedule}
                  onChange={(e) =>
                    handleChange('class', 'schedule', e.target.value)
                  }
                />
              </div>
              <div className="form-row">
                <label>容量</label>
                <input
                  type="number"
                  value={form.class.capacity}
                  onChange={(e) =>
                    handleChange('class', 'capacity', e.target.value)
                  }
                />
              </div>
            </div>
            <button
              className="primary-button"
              type="button"
              onClick={() => handleSubmit('class')}
            >
              创建开课记录
            </button>
          </>
        )}
      </div>

      <div className="panel list-section">
        <div className="list-title">最近创建的数据（示例）</div>
        <div style={{ overflowX: 'auto' }}>
          <table className="simple-table">
            <thead>
              <tr>
                <th>类型</th>
                <th>名称</th>
                <th>标识</th>
                <th>补充信息</th>
              </tr>
            </thead>
            <tbody>
              {stats.teachers.slice(-3).map((t) => (
                <tr key={`t-${t.id}`}>
                  <td>教师</td>
                  <td>{t.name}</td>
                  <td>{t.staff_no}</td>
                  <td>{t.email}</td>
                </tr>
              ))}
              {stats.students.slice(-3).map((s) => (
                <tr key={`s-${s.id}`}>
                  <td>学生</td>
                  <td>{s.name}</td>
                  <td>{s.student_no}</td>
                  <td>
                    {s.grade} {s.class_name}
                  </td>
                </tr>
              ))}
              {stats.courses.slice(-3).map((c) => (
                <tr key={`c-${c.id}`}>
                  <td>课程</td>
                  <td>{c.name}</td>
                  <td>{c.code}</td>
                  <td>{c.credits} 学分</td>
                </tr>
              ))}
              {stats.classes.slice(-3).map((cls) => (
                <tr key={`cls-${cls.id}`}>
                  <td>开课</td>
                  <td>#{cls.id}</td>
                  <td>{cls.semester}</td>
                  <td>{cls.schedule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

function TeacherView({ token }) {
  const [classes, setClasses] = useState([])
  const [selectedClassId, setSelectedClassId] = useState('')
  const [students, setStudents] = useState([])
  const [scoreForm, setScoreForm] = useState({ enrollment_id: '', score: 90 })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const authHeader = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token],
  )

  useEffect(() => {
    async function load() {
      try {
        const data = await apiRequest('/teacher/classes', { headers: authHeader })
        setClasses(data)
      } catch (err) {
        setError(err.message || '加载课程失败')
      }
    }
    load()
  }, [token, authHeader])

  const handleSelectClass = async (classId) => {
    setSelectedClassId(classId)
    setMessage('')
    setError('')
    if (!classId) {
      setStudents([])
      return
    }
    try {
      const data = await apiRequest(`/teacher/classes/${classId}/students`, {
        headers: authHeader,
      })
      setStudents(data)
    } catch (err) {
      setError(err.message || '加载学生名单失败')
    }
  }

  const handleRecord = async (e) => {
    e.preventDefault()
    setMessage('')
    setError('')
    try {
      const payload = {
        enrollment_id: Number(scoreForm.enrollment_id),
        score: Number(scoreForm.score),
      }
      const res = await apiRequest('/grades', {
        method: 'POST',
        headers: authHeader,
        body: JSON.stringify(payload),
      })
      setMessage(`成绩录入成功：得分 ${res.score}`)
      // 更新本地表格中的成绩
      setStudents((prev) =>
        prev.map((s) =>
          s.enrollment_id === res.enrollment_id
            ? { ...s, score: res.score }
            : s,
        ),
      )
    } catch (err) {
      setError(err.message || '成绩录入失败')
    }
  }

  return (
    <>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>教师课程一览</h2>
            <p className="panel-tagline">
              查看本人教授课程，并选择某一开课管理学生和成绩。
            </p>
          </div>
        </div>
        <div className="list-section">
          <div className="form-row">
            <label>选择开课班级</label>
            <select
              value={selectedClassId}
              onChange={(e) => handleSelectClass(e.target.value)}
            >
              <option value="">请选择</option>
              {classes.map((c) => (
                <option key={c.class_id} value={c.class_id}>
                  {c.course_name} · {c.semester} · {c.schedule}（
                  {c.enrollment_count} 人）
                </option>
              ))}
            </select>
          </div>
        </div>
        {error && <div className="error-text">{error}</div>}
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>学生名单与成绩录入</h2>
            <p className="panel-tagline">
              选择开课后可查看选课学生，并对单个选课记录录入 / 修改成绩。
            </p>
          </div>
        </div>

        <div className="list-section">
          <div className="list-title">已选课学生</div>
          <div style={{ overflowX: 'auto' }}>
            <table className="simple-table">
              <thead>
                <tr>
                  <th>选课 ID</th>
                  <th>学生姓名</th>
                  <th>学号</th>
                  <th>成绩</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.enrollment_id}>
                    <td>{s.enrollment_id}</td>
                    <td>{s.student_name}</td>
                    <td>{s.student_no}</td>
                    <td>{s.score ?? '-'}</td>
                  </tr>
                ))}
                {students.length === 0 && (
                  <tr>
                    <td colSpan={4}>暂未有学生选课或尚未选择开课。</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <form className="form-grid" onSubmit={handleRecord}>
          <div className="form-row">
            <label>选课 ID（Enrollment ID）</label>
            <input
              value={scoreForm.enrollment_id}
              onChange={(e) =>
                setScoreForm((prev) => ({
                  ...prev,
                  enrollment_id: e.target.value,
                }))
              }
            />
          </div>
          <div className="form-row">
            <label>成绩（0-100）</label>
            <input
              type="number"
              value={scoreForm.score}
              onChange={(e) =>
                setScoreForm((prev) => ({ ...prev, score: e.target.value }))
              }
            />
          </div>
          <div className="form-row" style={{ alignSelf: 'flex-end' }}>
            <button className="primary-button" type="submit">
              录入 / 修改成绩
            </button>
          </div>
        </form>
        {message && <div className="success-text">{message}</div>}
        {error && <div className="error-text">{error}</div>}
      </div>
    </>
  )
}

function StudentView({ token }) {
  const [timetable, setTimetable] = useState([])
  const [grades, setGrades] = useState([])
  const [classes, setClasses] = useState([])
  const [selectedClass, setSelectedClass] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const authHeader = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token],
  )

  useEffect(() => {
    async function load() {
      try {
        const [tt, gs, cs] = await Promise.all([
          apiRequest('/timetable', { headers: authHeader }),
          apiRequest('/grades', { headers: authHeader }),
          apiRequest('/classes', { headers: authHeader }),
        ])
        setTimetable(tt)
        setGrades(gs)
        setClasses(cs)
      } catch (err) {
        setError(err.message || '加载学生数据失败')
      }
    }
    load()
  }, [token, authHeader])

  const handleEnroll = async () => {
    setMessage('')
    setError('')
    if (!selectedClass) return
    try {
      const res = await apiRequest('/enrollments', {
        method: 'POST',
        headers: authHeader,
        body: JSON.stringify({ class_id: Number(selectedClass) }),
      })
      setMessage(res.message || '选课成功')
      // 选课成功后刷新课表 & 成绩
      const [tt, gs] = await Promise.all([
        apiRequest('/timetable', { headers: authHeader }),
        apiRequest('/grades', { headers: authHeader }),
      ])
      setTimetable(tt)
      setGrades(gs)
    } catch (err) {
      setError(err.message || '选课失败')
    }
  }

  return (
    <>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>选课与本学期课表</h2>
            <p className="panel-tagline">
              从可开课程中选课，并以时间表形式查看本学期已选课程。
            </p>
          </div>
        </div>
        <div className="form-grid">
          <div className="form-row">
            <label>选择要选的开课</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
            >
              <option value="">选择开课</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.id} · {c.semester} · {c.schedule}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row" style={{ alignSelf: 'flex-end' }}>
            <button
              className="primary-button"
              type="button"
              onClick={handleEnroll}
            >
              选课
            </button>
          </div>
        </div>
        {message && <div className="success-text">{message}</div>}
        {error && <div className="error-text">{error}</div>}

        <div className="list-section">
          <div className="list-title">本学期课表</div>
          <div style={{ overflowX: 'auto' }}>
            <table className="simple-table">
              <thead>
                <tr>
                  <th>课程名称</th>
                  <th>授课教师</th>
                  <th>时间</th>
                  <th>学期</th>
                </tr>
              </thead>
              <tbody>
                {timetable.map((row, idx) => (
                  <tr key={idx}>
                    <td>{row.course_name}</td>
                    <td>{row.teacher_name}</td>
                    <td>{row.schedule}</td>
                    <td>{row.semester}</td>
                  </tr>
                ))}
                {timetable.length === 0 && (
                  <tr>
                    <td colSpan={4}>还没有已选课程。</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="panel secondary-section">
        <div className="section-block">
          <strong>成绩总览</strong>
          <div style={{ overflowX: 'auto', marginTop: '0.35rem' }}>
            <table className="simple-table">
              <thead>
                <tr>
                  <th>课程名称</th>
                  <th>成绩</th>
                </tr>
              </thead>
              <tbody>
                {grades.map((g, idx) => (
                  <tr key={idx}>
                    <td>{g.course_name}</td>
                    <td>{g.score}</td>
                  </tr>
                ))}
                {grades.length === 0 && (
                  <tr>
                    <td colSpan={2}>暂无成绩记录。</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="section-block">
          <strong>体验提示</strong>
          <div>
            使用 <span className="tag">student_sun / student123</span>，按照
            冒烟测试流程完成一次选课和成绩录入后，再打开本页面，可以看到课表与成绩信息同步更新。
          </div>
        </div>
      </div>
    </>
  )
}

function App() {
  const [session, setSession] = useState(() => {
    const raw = window.sessionStorage.getItem('campus_session')
    return raw ? JSON.parse(raw) : null
  })

  const handleLogin = (data) => {
    const next = { token: data.token, user: data.user }
    setSession(next)
    window.sessionStorage.setItem('campus_session', JSON.stringify(next))
  }

  const handleLogout = () => {
    setSession(null)
    window.sessionStorage.removeItem('campus_session')
  }

  if (!session) {
    return <LoginView onLogin={handleLogin} />
  }

  const { user, token } = session

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-title">
          <h1>校园管理系统</h1>
          <span>Campus Management Portal</span>
        </div>
        <div className="user-info">
          <span>{user.name}</span>
          <span className="chip">{user.role}</span>
          <button className="logout-button" type="button" onClick={handleLogout}>
            退出
          </button>
        </div>
      </header>
      <main className="app-main">
        <div className="app-content">
          {user.role === 'admin' && <AdminDashboard token={token} />}
          {user.role === 'teacher' && <TeacherView token={token} />}
          {user.role === 'student' && <StudentView token={token} />}
        </div>
      </main>
    </div>
  )
}

export default App
