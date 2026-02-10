import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'

export default function Attendance() {
  const navigate = useNavigate()
  const toast = useToast()
  const [employees, setEmployees] = useState([])
  const [selectedEmp, setSelectedEmp] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [status, setStatus] = useState('Present')
  const [hoursWorked, setHoursWorked] = useState('')
  const [remarks, setRemarks] = useState('')
  const [attendanceList, setAttendanceList] = useState([])
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())

  useEffect(() => {
    fetchEmployees()
    fetchAttendance()
  }, [selectedMonth, selectedYear])

  const fetchEmployees = async () => {
    try {
      const res = await fetch('/api/employees')
      const data = await res.json()
      setEmployees(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching employees:', err)
    }
  }

  const fetchAttendance = async () => {
    try {
      const res = await fetch(`/api/attendance?month=${selectedMonth}&year=${selectedYear}`)
      const data = await res.json()
      setAttendanceList(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching attendance:', err)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emp_id: selectedEmp,
          date,
          status,
          hours_worked: hoursWorked ? parseFloat(hoursWorked) : null,
          remarks
        })
      })
      
      if (res.ok) {
        fetchAttendance()
        setSelectedEmp('')
        setDate(new Date().toISOString().split('T')[0])
        setStatus('Present')
        setHoursWorked('')
        setRemarks('')
        toast.success('Attendance marked successfully')
      } else {
        const error = await res.json()
        toast.error(`Error: ${error.error}`)
      }
    } catch (err) {
      toast.error(`Error marking attendance: ${err.message}`)
    }
  }

  const handleApprove = async (attendance_id) => {
    try {
      const res = await fetch(`/api/attendance/${attendance_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approved_by: 'ADMIN',
          status: 'Present'
        })
      })
      
      if (res.ok) {
        fetchAttendance()
        toast.success('Attendance approved successfully')
      }
    } catch (err) {
      toast.error(`Error approving attendance: ${err.message}`)
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'Present': return '#10b981'
      case 'Absent': return '#ef4444'
      case 'PaidLeave': return '#3b82f6'
      case 'Sunday': return '#8b5cf6'
      case 'Holiday': return '#f59e0b'
      default: return '#6b7280'
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Attendance Management</h1>
      </div>

      <div className="attendance-content">
        {/* Mark Attendance Form */}
        <div className="attendance-form-section">
          <h2>Mark Attendance</h2>
          <form onSubmit={handleSubmit} className="attendance-form">
            <div className="form-group">
              <label>Employee *</label>
              <select value={selectedEmp} onChange={(e) => setSelectedEmp(e.target.value)} required>
                <option value="">Select Employee</option>
                {employees.map(emp => (
                  <option key={emp.emp_id} value={emp.emp_id}>
                    {emp.emp_id} - {emp.pan}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Date *</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Status *</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} required>
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="PaidLeave">Paid Leave</option>
                <option value="Sunday">Sunday</option>
                <option value="Holiday">Holiday</option>
              </select>
            </div>

            <div className="form-group">
              <label>Hours Worked</label>
              <input
                type="number"
                step="0.5"
                value={hoursWorked}
                onChange={(e) => setHoursWorked(e.target.value)}
                placeholder="8.0"
              />
            </div>

            <div className="form-group">
              <label>Remarks</label>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows="3"
                placeholder="Any additional notes..."
              />
            </div>

            <button type="submit" className="btn btn-primary">Mark Attendance</button>
          </form>
        </div>

        {/* Attendance List */}
        <div className="attendance-list-section">
          <div className="list-header">
            <h2>Attendance Records</h2>
            <div className="month-filter">
              <select value={selectedMonth} onChange={(e) => setSelectedMonth(parseInt(e.target.value))}>
                {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => (
                  <option key={m} value={m}>
                    {new Date(2024, m-1).toLocaleString('default', { month: 'long' })}
                  </option>
                ))}
              </select>
              <select value={selectedYear} onChange={(e) => setSelectedYear(parseInt(e.target.value))}>
                {[2024, 2025, 2026].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="attendance-table">
            <table>
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Hours</th>
                  <th>Approved</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {attendanceList.map(att => (
                  <tr key={att.attendance_id}>
                    <td>{att.emp_id}</td>
                    <td>{new Date(att.date).toLocaleDateString()}</td>
                    <td>
                      <span 
                        className="status-badge" 
                        style={{ backgroundColor: getStatusColor(att.status) }}
                      >
                        {att.status}
                      </span>
                    </td>
                    <td>{att.hours_worked || '-'}</td>
                    <td>{att.approved_by ? '✓ Yes' : '✗ No'}</td>
                    <td>
                      {!att.approved_by && (
                        <button 
                          onClick={() => handleApprove(att.attendance_id)}
                          className="btn btn-sm btn-primary"
                        >
                          Approve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {attendanceList.length === 0 && (
              <div className="no-records">No attendance records found</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
