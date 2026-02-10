import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

export default function MastersSetup() {
  const navigate = useNavigate()
  const toast = useToast()
  const [confirmDelete, setConfirmDelete] = useState(null)

  // Department State
  const [deptName, setDeptName] = useState('')
  const [deptList, setDeptList] = useState([])

  // Designation State
  const [desigName, setDesigName] = useState('')
  const [deptId, setDeptId] = useState('')
  const [desigList, setDesigList] = useState([])

  // Shift Timing State
  const [shiftName, setShiftName] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [minHrsHalfDay, setMinHrsHalfDay] = useState('')
  const [minHrsFullDay, setMinHrsFullDay] = useState('')
  const [shiftList, setShiftList] = useState([])

  // Pay Head State
  const [headName, setHeadName] = useState('')
  const [headType, setHeadType] = useState('Earning')
  const [payHeadList, setPayHeadList] = useState([])

  useEffect(() => {
    fetchData()
  }, [])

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
      body: JSON.stringify({ dept_name: deptName })
    })
    if (res.ok) {
      const r = await res.json()
      setDeptList(prev => [...prev, r])
      setDeptName('')
    }
  }

  const addDesignation = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/designations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ desig_name: desigName, dept_id: parseInt(deptId) })
    })
    if (res.ok) {
      const r = await res.json()
      setDesigList(prev => [...prev, r])
      setDesigName('')
      setDeptId('')
    }
  }

  const addShift = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/shift-timings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shift_name: shiftName,
        start_time: startTime,
        end_time: endTime,
        min_hrs_half_day: parseFloat(minHrsHalfDay),
        min_hrs_full_day: parseFloat(minHrsFullDay)
      })
    })
    if (res.ok) {
      const r = await res.json()
      setShiftList(prev => [...prev, r])
      setShiftName('')
      setStartTime('')
      setEndTime('')
      setMinHrsHalfDay('')
      setMinHrsFullDay('')
    }
  }

  const addPayHead = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/pay-heads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ head_name: headName, head_type: headType })
    })
    if (res.ok) {
      const r = await res.json()
      setPayHeadList(prev => [...prev, r])
      setHeadName('')
      setHeadType('Earning')
    }
  }

  const deleteDepartment = (deptId) => {
    setConfirmDelete({ type: 'department', id: deptId, name: 'department' })
  }

  const deleteDesignation = (desigId) => {
    setConfirmDelete({ type: 'designation', id: desigId, name: 'designation' })
  }

  const deleteShift = (shiftId) => {
    setConfirmDelete({ type: 'shift', id: shiftId, name: 'shift' })
  }

  const deletePayHead = (payId) => {
    setConfirmDelete({ type: 'payhead', id: payId, name: 'pay head' })
  }

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return
    
    let res
    if (confirmDelete.type === 'department') {
      res = await fetch(`/api/departments/${confirmDelete.id}`, { method: 'DELETE' })
      if (res.ok) {
        setDeptList(prev => prev.filter(d => d.dept_id !== confirmDelete.id))
        toast.success('Department deleted successfully')
      } else {
        toast.error('Failed to delete department')
      }
    } else if (confirmDelete.type === 'designation') {
      res = await fetch(`/api/designations/${confirmDelete.id}`, { method: 'DELETE' })
      if (res.ok) {
        setDesigList(prev => prev.filter(d => d.desig_id !== confirmDelete.id))
        toast.success('Designation deleted successfully')
      } else {
        toast.error('Failed to delete designation')
      }
    } else if (confirmDelete.type === 'shift') {
      res = await fetch(`/api/shift-timings/${confirmDelete.id}`, { method: 'DELETE' })
      if (res.ok) {
        setShiftList(prev => prev.filter(s => s.shift_id !== confirmDelete.id))
        toast.success('Shift deleted successfully')
      } else {
        toast.error('Failed to delete shift')
      }
    } else if (confirmDelete.type === 'payhead') {
      res = await fetch(`/api/pay-heads/${confirmDelete.id}`, { method: 'DELETE' })
      if (res.ok) {
        setPayHeadList(prev => prev.filter(p => p.pay_id !== confirmDelete.id))
        toast.success('Pay head deleted successfully')
      } else {
        toast.error('Failed to delete pay head')
      }
    }
    setConfirmDelete(null)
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

  // Format time from DateTime to HH:MM (extract directly from ISO string to avoid timezone conversion)
  const formatTime = (dateTime) => {
    if (!dateTime) return ''
    // Extract time from ISO string (e.g., "2026-02-10T09:00:00.000Z" -> "09:00")
    //i want it to be 12 hr format with AM/PM
    const hours = parseInt(dateTime.slice(11, 13))
    const minutes = dateTime.slice(14, 16)
    return `${hours % 12 || 12}:${minutes} ${hours >= 12 ? 'PM' : 'AM'}`
  }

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
            <input placeholder="Department Name" value={deptName} onChange={e => setDeptName(e.target.value)} required />
            <button type="submit" className="btn btn-primary">Add Department</button>
          </form>
          <div className="list-container">
            {deptList.map(d => (
              <div key={d.dept_id} className="list-item">
                <span>{d.dept_name}</span>
                <button className="btn-icon btn-icon-danger" onClick={() => deleteDepartment(d.dept_id)}>×</button>
              </div>
            ))}
          </div>
        </div>

        {/* Designations */}
        <div className="setup-section">
          <h3>Designations</h3>
          <form onSubmit={addDesignation} className="setup-form">
            <input placeholder="Designation Name" value={desigName} onChange={e => setDesigName(e.target.value)} required />
            <select value={deptId} onChange={e => setDeptId(e.target.value)} required>
              <option value="">Select Department</option>
              {deptList.map(d => (
                <option key={d.dept_id} value={d.dept_id}>{d.dept_name}</option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary">Add Designation</button>
          </form>
          <div className="list-container">
            {desigList.map(d => (
              <div key={d.desig_id} className="list-item">
                <span>{d.desig_name} - {d.department?.dept_name || 'N/A'}</span>
                <button className="btn-icon btn-icon-danger" onClick={() => deleteDesignation(d.desig_id)}>×</button>
              </div>
            ))}
          </div>
        </div>

        {/* Shift Timings */}
        <div className="setup-section">
          <h3>Shift Timings</h3>
          <form onSubmit={addShift} className="setup-form">
            <input placeholder="Shift Name" value={shiftName} onChange={e => setShiftName(e.target.value)} required />
            <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} required />
            <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} required />
            <input type="number" step="0.5" placeholder="Min Hrs Half Day" value={minHrsHalfDay} onChange={e => setMinHrsHalfDay(e.target.value)} required />
            <input type="number" step="0.5" placeholder="Min Hrs Full Day" value={minHrsFullDay} onChange={e => setMinHrsFullDay(e.target.value)} required />
            <button type="submit" className="btn btn-primary">Add Shift</button>
          </form>
          <div className="list-container">
            {shiftList.map(s => (
              <div key={s.shift_id} className="list-item">
                <span>{s.shift_name} ({formatTime(s.start_time)} - {formatTime(s.end_time)})</span>
                <button className="btn-icon btn-icon-danger" onClick={() => deleteShift(s.shift_id)}>×</button>
              </div>
            ))}
          </div>
        </div>

        {/* Pay Heads */}
        <div className="setup-section">
          <h3>Pay Heads</h3>
          <form onSubmit={addPayHead} className="setup-form">
            <input placeholder="Pay Head Name" value={headName} onChange={e => setHeadName(e.target.value)} required />
            <select value={headType} onChange={e => setHeadType(e.target.value)} required>
              <option value="Earning">Earning</option>
              <option value="Deduction">Deduction</option>
            </select>
            <button type="submit" className="btn btn-primary">Add Pay Head</button>
          </form>
          <div className="list-container">
            {payHeadList.map(p => (
              <div key={p.pay_id} className="list-item">
                <span>{p.head_name} ({p.head_type})</span>
                <button className="btn-icon btn-icon-danger" onClick={() => deletePayHead(p.pay_id)}>×</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="wizard-actions">
        <button onClick={handleBack} className="btn btn-secondary">← Back</button>
        <button onClick={handleNext} className="btn btn-primary">Next: Employee Setup →</button>
      </div>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Confirm Delete"
        message={`Are you sure you want to delete this ${confirmDelete?.name}?`}
        variant="danger"
        confirmText="Delete"
      />
    </div>
  )
}
