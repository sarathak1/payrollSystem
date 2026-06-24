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
  const [groups, setGroups] = useState([])
  const [subCompanies, setSubCompanies] = useState([])
  const [branches, setBranches] = useState([])
  const [filterGroup, setFilterGroup] = useState('')
  const [filterSubCompany, setFilterSubCompany] = useState('')
  const [filterBranch, setFilterBranch] = useState('')

  const [leaveTypes, setLeaveTypes] = useState([])
  const [defaultStatus, setDefaultStatus] = useState('Present')
  const [bulkMarking, setBulkMarking] = useState(false)

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('screenFilters') || '{}')
    setFilterGroup(saved.g_cid || '')
    setFilterSubCompany(saved.s_cid || '')
    setFilterBranch(saved.brn_id ? String(saved.brn_id) : '')
    fetchFilterData()
    fetch('/api/leave-types').then(r => r.json()).then(data => setLeaveTypes(Array.isArray(data) ? data : [])).catch(() => {})
    fetch('/api/settings').then(r => r.json()).then(data => {
      const setting = Array.isArray(data) ? data.find(s => s.setting_key === 'attendance_default_status') : null
      if (setting?.setting_value) {
        setDefaultStatus(setting.setting_value)
        setStatus(setting.setting_value)
      }
    }).catch(() => {})
  }, [])

  useEffect(() => {
    localStorage.setItem('screenFilters', JSON.stringify({
      g_cid: filterGroup || null,
      s_cid: filterSubCompany || null,
      brn_id: filterBranch ? parseInt(filterBranch) : null
    }))
  }, [filterGroup, filterSubCompany, filterBranch])

  useEffect(() => {
    fetchEmployees()
    fetchAttendance()
  }, [selectedMonth, selectedYear, filterGroup, filterSubCompany, filterBranch])

  const fetchFilterData = async () => {
    try {
      const [groupData, subData, branchData] = await Promise.all([
        fetch('/api/group-companies').then(r => r.json()),
        fetch('/api/sub-companies').then(r => r.json()),
        fetch('/api/branches').then(r => r.json())
      ])
      setGroups(Array.isArray(groupData) ? groupData : [])
      setSubCompanies(Array.isArray(subData) ? subData : [])
      setBranches(Array.isArray(branchData) ? branchData : [])
    } catch (err) {
      console.error('Error fetching filter data:', err)
    }
  }

  const fetchEmployees = async () => {
    try {
      const params = new URLSearchParams()
      if (filterGroup) params.append('g_cid', filterGroup)
      if (filterSubCompany) params.append('s_cid', filterSubCompany)
      if (filterBranch) params.append('brn_id', filterBranch)
      const res = await fetch(`/api/employees?${params.toString()}`)
      const data = await res.json()
      setEmployees(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching employees:', err)
    }
  }

  const fetchAttendance = async () => {
    try {
      const params = new URLSearchParams({ month: selectedMonth, year: selectedYear })
      if (filterGroup) params.append('g_cid', filterGroup)
      if (filterSubCompany) params.append('s_cid', filterSubCompany)
      if (filterBranch) params.append('brn_id', filterBranch)
      const res = await fetch(`/api/attendance?${params.toString()}`)
      const data = await res.json()
      setAttendanceList(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching attendance:', err)
    }
  }

  const handleBulkDefault = async () => {
    setBulkMarking(true)
    try {
      const body = { month: selectedMonth, year: selectedYear }
      if (filterGroup) body.g_cid = filterGroup
      if (filterSubCompany) body.s_cid = filterSubCompany
      if (filterBranch) body.brn_id = parseInt(filterBranch)
      const res = await fetch('/api/attendance/bulk-default', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`Bulk marked ${data.created} records as "${data.defaultStatus}"`)
        fetchAttendance()
      } else {
        toast.error(data.error || 'Bulk mark failed')
      }
    } catch (err) {
      toast.error(`Error: ${err.message}`)
    } finally {
      setBulkMarking(false)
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
          status: status.startsWith('Leave-') ? 'PaidLeave' : status,
          leave_type_id: status.startsWith('Leave-') ? parseInt(status.replace('Leave-', '')) : null,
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
        if (res.status === 409) {
          toast.error('Attendance already marked for this employee on this date')
        } else {
          toast.error(error.error || 'Failed to mark attendance')
        }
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
        body: JSON.stringify({ approved_by: 'ADMIN' })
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

      <div className="filters-row">
        <select
          value={filterGroup}
          onChange={(e) => { setFilterGroup(e.target.value); setFilterSubCompany(''); setFilterBranch('') }}
        >
          <option value="">All Group Companies</option>
          {groups.filter(g => g.is_active !== false).map(g => (
            <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
          ))}
        </select>
        <select
          value={filterSubCompany}
          onChange={(e) => {
            const scid = e.target.value
            setFilterSubCompany(scid)
            setFilterBranch('')
            if (scid) {
              const sub = subCompanies.find(sc => sc.s_cmp_id === scid)
              if (sub?.g_cid) setFilterGroup(sub.g_cid)
            }
          }}
        >
          <option value="">All Sub Companies</option>
          {subCompanies
            .filter(sc => (!filterGroup || sc.g_cid === filterGroup) && sc.is_active !== false)
            .map(sc => (
              <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
            ))}
        </select>
        <select
          value={filterBranch}
          onChange={(e) => {
            const brn = e.target.value
            setFilterBranch(brn)
            if (brn) {
              const branch = branches.find(b => String(b.brn_id) === String(brn))
              if (branch?.s_cid) {
                setFilterSubCompany(branch.s_cid)
                const sub = subCompanies.find(sc => sc.s_cmp_id === branch.s_cid)
                if (sub?.g_cid) setFilterGroup(sub.g_cid)
              }
            }
          }}
        >
          <option value="">All Branches</option>
          {branches
            .filter(b => (!filterSubCompany || b.s_cid === filterSubCompany) && b.is_active !== false)
            .map(b => (
              <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>
            ))}
        </select>
      </div>

      <div className="grid grid-cols-[400px_1fr] gap-6 items-start">
        {/* Mark Attendance Form */}
        <div className="card" style={{ position: 'sticky', top: '1rem' }}>
          <h2>Mark Attendance</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Employee *</label>
              <select
                value={selectedEmp}
                onChange={(e) => setSelectedEmp(e.target.value)}
                required
              >
                <option value="">Select Employee</option>
                {employees.filter(emp => emp.is_active !== false).map(emp => (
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
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                required
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="PaidLeave">Paid Leave</option>
                <option value="Sunday">Sunday</option>
                <option value="Holiday">Holiday</option>
                {leaveTypes.filter(lt => lt.is_active !== false).map(lt => (
                  <option key={lt.leave_type_id} value={`Leave-${lt.leave_type_id}`}>Leave - {lt.name}</option>
                ))}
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
        <div className="card">
          <div className="flex justify-between items-center mb-5 flex-wrap gap-4">
            <h2 style={{ margin: 0 }}>Attendance Records</h2>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={handleBulkDefault}
                disabled={bulkMarking}
                className="btn btn-secondary"
                title={`Mark all unmarked employees as "${defaultStatus}" for ${selectedMonth}/${selectedYear}`}
              >
                {bulkMarking ? 'Marking...' : `Bulk Mark All as "${defaultStatus}"`}
              </button>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  style={{ minWidth: '140px' }}
                >
                  {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => (
                    <option key={m} value={m}>
                      {new Date(2024, m-1).toLocaleString('default', { month: 'long' })}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  style={{ minWidth: '140px' }}
                >
                  {[2024, 2025, 2026].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="table-wrapper">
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
                {attendanceList.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-gray-500)' }}>
                      No attendance records for this period
                    </td>
                  </tr>
                ) : attendanceList.map(att => (
                  <tr key={att.attendance_id}>
                    <td>{att.emp_id}</td>
                    <td>{new Date(att.date).toLocaleDateString()}</td>
                    <td>
                      <span className="badge" style={{ backgroundColor: getStatusColor(att.status), color: 'white' }}>
                        {att.status}
                      </span>
                    </td>
                    <td>{att.hours_worked || '-'}</td>
                    <td>{att.approved_by ? '✓ Yes' : '✗ No'}</td>
                    <td>
                      {!att.approved_by && (
                        <button
                          onClick={() => handleApprove(att.attendance_id)}
                          className="btn btn-primary btn-sm"
                        >
                          Approve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
