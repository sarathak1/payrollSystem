import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'

export default function MastersSetup() {
  const navigate = useNavigate()
  const toast = useToast()

  // Department State
  const [deptName, setDeptName] = useState('')
  const [deptIdInput, setDeptIdInput] = useState('')
  const [deptIdDirty, setDeptIdDirty] = useState(false)
  const [deptList, setDeptList] = useState([])

  // Designation State
  const [desigName, setDesigName] = useState('')
  const [deptId, setDeptId] = useState('')
  const [desigIdInput, setDesigIdInput] = useState('')
  const [desigIdDirty, setDesigIdDirty] = useState(false)
  const [desigList, setDesigList] = useState([])

  // Shift Timing State
  const [shiftName, setShiftName] = useState('')
  const [shiftIdInput, setShiftIdInput] = useState('')
  const [shiftIdDirty, setShiftIdDirty] = useState(false)
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [minHrsHalfDay, setMinHrsHalfDay] = useState('')
  const [minHrsFullDay, setMinHrsFullDay] = useState('')
  const [lateAllowedMinutes, setLateAllowedMinutes] = useState('')
  const [shiftList, setShiftList] = useState([])

  // Pay Head State
  const [headName, setHeadName] = useState('')
  const [headType, setHeadType] = useState('Earning')
  const [headCodeInput, setHeadCodeInput] = useState('')
  const [headCodeDirty, setHeadCodeDirty] = useState(false)
  const [payHeadList, setPayHeadList] = useState([])

  useEffect(() => {
    fetchData()
  }, [])

  const getNextId = (items, key, prefix, pad) => {
    const maxValue = items.reduce((max, item) => {
      const raw = item?.[key]
      if (typeof raw !== 'string' || !raw.startsWith(prefix)) return max
      const parsed = parseInt(raw.slice(prefix.length), 10)
      if (Number.isNaN(parsed)) return max
      return Math.max(max, parsed)
    }, 0)
    return `${prefix}${String(maxValue + 1).padStart(pad, '0')}`
  }

  useEffect(() => {
    if (!deptIdDirty) setDeptIdInput(getNextId(deptList, 'dept_id', 'DEPT-', 4))
  }, [deptList, deptIdDirty])

  useEffect(() => {
    if (!desigIdDirty) setDesigIdInput(getNextId(desigList, 'desig_id', 'DESG-', 4))
  }, [desigList, desigIdDirty])

  useEffect(() => {
    if (!shiftIdDirty) setShiftIdInput(getNextId(shiftList, 'shift_id', 'SHFT-', 4))
  }, [shiftList, shiftIdDirty])

  useEffect(() => {
    if (!headCodeDirty) setHeadCodeInput(getNextId(payHeadList, 'head_code', headType === 'Deduction' ? 'D' : 'E', 3))
  }, [payHeadList, headCodeDirty, headType])

  const fetchData = async () => {
    try {
      const [depts, desigs, shifts, payHeads] = await Promise.all([
        fetch('/api/departments').then(r => r.json()),
        fetch('/api/designations').then(r => r.json()),
        fetch('/api/shift-timings').then(r => r.json()),
        fetch('/api/pay-heads').then(r => r.json())
      ])
      setDeptList(Array.isArray(depts) ? depts : [])
      setDesigList(Array.isArray(desigs) ? desigs : [])
      setShiftList(Array.isArray(shifts) ? shifts : [])
      setPayHeadList(Array.isArray(payHeads) ? payHeads : [])
    } catch (err) {
      console.error('Error fetching data:', err)
    }
  }

  const addDepartment = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dept_id: deptIdInput.trim() || undefined,
        dept_name: deptName
      })
    })
    if (res.ok) {
      const r = await res.json()
      setDeptList(prev => [...prev, r])
      setDeptName('')
      setDeptIdInput('')
      setDeptIdDirty(false)
    }
  }

  const addDesignation = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/designations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        desig_id: desigIdInput.trim() || undefined,
        desig_name: desigName,
        dept_id: deptId
      })
    })
    if (res.ok) {
      const r = await res.json()
      setDesigList(prev => [...prev, r])
      setDesigName('')
      setDeptId('')
      setDesigIdInput('')
      setDesigIdDirty(false)
    }
  }

  const addShift = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/shift-timings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shift_id: shiftIdInput.trim() || undefined,
        shift_name: shiftName,
        start_time: startTime,
        end_time: endTime,
        min_hrs_half_day: parseFloat(minHrsHalfDay),
        min_hrs_full_day: parseFloat(minHrsFullDay),
        late_allowed_minutes: lateAllowedMinutes === '' ? 0 : parseInt(lateAllowedMinutes, 10)
      })
    })
    if (res.ok) {
      const r = await res.json()
      setShiftList(prev => [...prev, r])
      setShiftName('')
      setShiftIdInput('')
      setShiftIdDirty(false)
      setStartTime('')
      setEndTime('')
      setMinHrsHalfDay('')
      setMinHrsFullDay('')
      setLateAllowedMinutes('')
    }
  }

  const addPayHead = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/pay-heads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        head_code: headCodeInput.trim() || undefined,
        head_name: headName,
        head_type: headType
      })
    })
    if (res.ok) {
      const r = await res.json()
      setPayHeadList(prev => [...prev, r])
      setHeadName('')
      setHeadCodeInput('')
      setHeadCodeDirty(false)
      setHeadType('Earning')
    }
  }

  const toggleDepartmentActive = async (deptId, isActive) => {
    const res = await fetch(`/api/departments/${deptId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setDeptList(prev => prev.map(d => d.dept_id === deptId ? { ...d, is_active: !isActive } : d))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const toggleDesignationActive = async (desigId, isActive) => {
    const res = await fetch(`/api/designations/${desigId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setDesigList(prev => prev.map(d => d.desig_id === desigId ? { ...d, is_active: !isActive } : d))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const toggleShiftActive = async (shiftId, isActive) => {
    const res = await fetch(`/api/shift-timings/${shiftId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setShiftList(prev => prev.map(s => s.shift_id === shiftId ? { ...s, is_active: !isActive } : s))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const togglePayHeadActive = async (payId, isActive) => {
    const res = await fetch(`/api/pay-heads/${payId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setPayHeadList(prev => prev.map(p => p.pay_id === payId ? { ...p, is_active: !isActive } : p))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const handleNext = () => {
    if (deptList.length > 0 && desigList.length > 0 && shiftList.length > 0 && payHeadList.length > 0) {
      navigate('/setup/employees')
    } else {
      toast.error('Please add at least one Department, Designation, Shift, and Pay Head before proceeding.')
    }
  }

  const handleBack = () => {
    navigate('/setup/company')
  }

  // Format time from DateTime to 12-hour AM/PM format
  const formatTime = (dateTime) => {
    if (!dateTime) return ''
    const hours = parseInt(dateTime.slice(11, 13))
    const minutes = dateTime.slice(14, 16)
    return `${hours % 12 || 12}:${minutes} ${hours >= 12 ? 'PM' : 'AM'}`
  }

  // Filtered lists
  const deptFilterValue = deptName.trim().toLowerCase()
  const desigFilterValue = desigName.trim().toLowerCase()
  const shiftFilterValue = shiftName.trim().toLowerCase()
  const payHeadFilterValue = headName.trim().toLowerCase()

  const filteredDepts = deptFilterValue
    ? deptList.filter(d => d.dept_name?.toLowerCase().includes(deptFilterValue))
    : deptList
  const filteredDesigs = desigFilterValue
    ? desigList.filter(d => d.desig_name?.toLowerCase().includes(desigFilterValue))
    : desigList
  const filteredShifts = shiftFilterValue
    ? shiftList.filter(s => s.shift_name?.toLowerCase().includes(shiftFilterValue))
    : shiftList
  const filteredPayHeads = payHeadFilterValue
    ? payHeadList.filter(p => p.head_name?.toLowerCase().includes(payHeadFilterValue))
    : payHeadList

  return (
    <div className="setup-page">
      <div className="setup-header">
        <h2>Masters Setup</h2>
        <p>Configure departments, designations, shifts, and pay heads</p>
      </div>

      <div className="setup-grid">
        {/* Departments */}
        <div className="setup-section">
          <h3>Departments</h3>
          <form onSubmit={addDepartment} className="setup-form">
            <input
              placeholder="Department ID"
              value={deptIdInput}
              onChange={e => {
                setDeptIdInput(e.target.value)
                setDeptIdDirty(true)
              }}
              required
            />
            <input placeholder="Department Name" value={deptName} onChange={e => setDeptName(e.target.value)} required />
            <button type="submit" className="btn btn-primary">Add Department</button>
          </form>
          <div className="list-container">
            {filteredDepts.map(d => (
              <div key={d.dept_id} className={`list-item ${d.is_active === false ? 'inactive-item' : ''}`}>
                <span>ID: {d.dept_id} - {d.dept_name}</span>
                {d.is_active === false && <span className="badge-inactive">Inactive</span>}
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => toggleDepartmentActive(d.dept_id, d.is_active !== false)}
                >
                  {d.is_active === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Designations */}
        <div className="setup-section">
          <h3>Designations</h3>
          <form onSubmit={addDesignation} className="setup-form">
            <input
              placeholder="Designation ID"
              value={desigIdInput}
              onChange={e => {
                setDesigIdInput(e.target.value)
                setDesigIdDirty(true)
              }}
              required
            />
            <input placeholder="Designation Name" value={desigName} onChange={e => setDesigName(e.target.value)} required />
            <select value={deptId} onChange={e => setDeptId(e.target.value)} required>
              <option value="">Select Department</option>
              {deptList.filter(d => d.is_active !== false).map(d => (
                <option key={d.dept_id} value={d.dept_id}>{d.dept_name}</option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary">Add Designation</button>
          </form>
          <div className="list-container">
            {filteredDesigs.map(d => (
              <div key={d.desig_id} className={`list-item ${d.is_active === false ? 'inactive-item' : ''}`}>
                <span>ID: {d.desig_id} - {d.desig_name} - {d.department?.dept_name || `Dept: ${d.dept_id} (missing)`}</span>
                {d.is_active === false && <span className="badge-inactive">Inactive</span>}
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => toggleDesignationActive(d.desig_id, d.is_active !== false)}
                >
                  {d.is_active === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Shift Timings */}
        <div className="setup-section">
          <h3>Shift Timings</h3>
          <form onSubmit={addShift} className="setup-form">
            <input
              placeholder="Shift ID"
              value={shiftIdInput}
              onChange={e => {
                setShiftIdInput(e.target.value)
                setShiftIdDirty(true)
              }}
              required
            />
            <input placeholder="Shift Name" value={shiftName} onChange={e => setShiftName(e.target.value)} required />
            <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} required />
            <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} required />
            <input type="number" step="0.5" placeholder="Min Hrs Half Day" value={minHrsHalfDay} onChange={e => setMinHrsHalfDay(e.target.value)} required />
            <input type="number" step="0.5" placeholder="Min Hrs Full Day" value={minHrsFullDay} onChange={e => setMinHrsFullDay(e.target.value)} required />
            <input
              type="number"
              step="1"
              min="0"
              placeholder="Late Allowed Minutes"
              value={lateAllowedMinutes}
              onChange={e => setLateAllowedMinutes(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">Add Shift</button>
          </form>
          <div className="list-container">
            {filteredShifts.map(s => (
              <div key={s.shift_id} className={`list-item ${s.is_active === false ? 'inactive-item' : ''}`}>
                <span>{s.shift_name} ({formatTime(s.start_time)} - {formatTime(s.end_time)}) Late: {s.late_allowed_minutes || 0}min</span>
                {s.is_active === false && <span className="badge-inactive">Inactive</span>}
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => toggleShiftActive(s.shift_id, s.is_active !== false)}
                >
                  {s.is_active === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Pay Heads */}
        <div className="setup-section">
          <h3>Pay Heads</h3>
          <form onSubmit={addPayHead} className="setup-form">
            <input
              placeholder="Head Code (e.g. E001)"
              value={headCodeInput}
              onChange={e => { setHeadCodeInput(e.target.value.toUpperCase()); setHeadCodeDirty(true) }}
            />
            <input placeholder="Pay Head Name" value={headName} onChange={e => setHeadName(e.target.value)} required />
            <select value={headType} onChange={e => { setHeadType(e.target.value); setHeadCodeDirty(false) }} required>
              <option value="Earning">Earning</option>
              <option value="Deduction">Deduction</option>
              <option value="Reimbursement">Reimbursement</option>
            </select>
            <button type="submit" className="btn btn-primary">Add Pay Head</button>
          </form>
          <div className="list-container">
            {filteredPayHeads.map(p => (
              <div key={p.pay_id} className={`list-item ${p.is_active === false ? 'inactive-item' : ''}`}>
                <span>ID: {p.head_code} - {p.head_name} ({p.head_type})</span>
                {p.is_active === false && <span className="badge-inactive">Inactive</span>}
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => togglePayHeadActive(p.pay_id, p.is_active !== false)}
                >
                  {p.is_active === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="wizard-actions">
        <button onClick={handleBack} className="btn btn-secondary">← Back</button>
        <button onClick={handleNext} className="btn btn-primary">Next: Employee Setup →</button>
      </div>
    </div>
  )
}