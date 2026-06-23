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

  // Shared select style (matches original .filters-row select)
  const filterSelectClass =
    'w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 text-[0.9375rem] appearance-none cursor-pointer focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
  const filterSelectStyle = {
    backgroundImage:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236B7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E\")",
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 0.75rem center',
    paddingRight: '2rem'
  }

  // Reusable form input/select/textarea styles
  const formInputClass =
    'w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
  const formLabelClass = 'block mb-2 text-sm font-medium text-gray-700'
  const formGroupClass = 'mb-4'

  // Button classes
  const btnBase =
    'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-[0.9375rem] font-medium border cursor-pointer transition-colors duration-150 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed'
  const btnPrimary = `${btnBase} bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700`
  const btnSecondary = `${btnBase} bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400`
  const btnSm = 'px-3 py-2 text-sm'

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <h1 className="text-gray-900 mb-0">Attendance Management</h1>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 mb-6">
        <select
          value={filterGroup}
          onChange={(e) => { setFilterGroup(e.target.value); setFilterSubCompany(''); setFilterBranch('') }}
          className={filterSelectClass}
          style={filterSelectStyle}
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
          className={filterSelectClass}
          style={filterSelectStyle}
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
          className={filterSelectClass}
          style={filterSelectStyle}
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
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 sticky top-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-5">Mark Attendance</h2>
          <form onSubmit={handleSubmit}>
            <div className={formGroupClass}>
              <label className={formLabelClass}>Employee *</label>
              <select
                value={selectedEmp}
                onChange={(e) => setSelectedEmp(e.target.value)}
                required
                className={formInputClass}
                style={filterSelectStyle}
              >
                <option value="">Select Employee</option>
                {employees.filter(emp => emp.is_active !== false).map(emp => (
                  <option key={emp.emp_id} value={emp.emp_id}>
                    {emp.emp_id} - {emp.pan}
                  </option>
                ))}
              </select>
            </div>

            <div className={formGroupClass}>
              <label className={formLabelClass}>Date *</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className={formInputClass}
              />
            </div>

            <div className={formGroupClass}>
              <label className={formLabelClass}>Status *</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                required
                className={formInputClass}
                style={filterSelectStyle}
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

            <div className={formGroupClass}>
              <label className={formLabelClass}>Hours Worked</label>
              <input
                type="number"
                step="0.5"
                value={hoursWorked}
                onChange={(e) => setHoursWorked(e.target.value)}
                placeholder="8.0"
                className={formInputClass}
              />
            </div>

            <div className={formGroupClass}>
              <label className={formLabelClass}>Remarks</label>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows="3"
                placeholder="Any additional notes..."
                className={`${formInputClass} resize-y min-h-[100px]`}
              />
            </div>

            <button type="submit" className={btnPrimary}>Mark Attendance</button>
          </form>
        </div>

        {/* Attendance List */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex justify-between items-center mb-5 flex-wrap gap-4">
            <h2 className="text-lg font-semibold text-gray-900 m-0">Attendance Records</h2>
            <div className="flex gap-2 items-center flex-wrap">
              <button
                onClick={handleBulkDefault}
                disabled={bulkMarking}
                className={btnSecondary}
                title={`Mark all unmarked employees as "${defaultStatus}" for ${selectedMonth}/${selectedYear}`}
              >
                {bulkMarking ? 'Marking...' : `Bulk Mark All as "${defaultStatus}"`}
              </button>
              <div className="flex gap-3">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  className="min-w-[140px] px-3 py-2 border border-gray-300 rounded-lg text-[0.9375rem] bg-white appearance-none cursor-pointer"
                  style={filterSelectStyle}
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
                  className="min-w-[140px] px-3 py-2 border border-gray-300 rounded-lg text-[0.9375rem] bg-white appearance-none cursor-pointer"
                  style={filterSelectStyle}
                >
                  {[2024, 2025, 2026].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Employee ID</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Date</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Hours</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Approved</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {attendanceList.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center p-8 text-gray-500 text-[0.9375rem]">
                      No attendance records for this period
                    </td>
                  </tr>
                ) : attendanceList.map(att => (
                  <tr key={att.attendance_id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">{att.emp_id}</td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">{new Date(att.date).toLocaleDateString()}</td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">
                      <span
                        className="inline-block px-3 py-1 rounded-full text-[0.8125rem] font-medium text-white"
                        style={{ backgroundColor: getStatusColor(att.status) }}
                      >
                        {att.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">{att.hours_worked || '-'}</td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">{att.approved_by ? '✓ Yes' : '✗ No'}</td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">
                      {!att.approved_by && (
                        <button
                          onClick={() => handleApprove(att.attendance_id)}
                          className={`${btnPrimary} ${btnSm}`}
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
