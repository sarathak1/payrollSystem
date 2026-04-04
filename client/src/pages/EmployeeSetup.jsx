import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

const baseForm = {
  emp_id: '',
  pan: '',
  aadhar_no: '',
  gender: '',
  dob: '',
  s_cid: '',
  brn_id: '',
  doj: '',
  payroll_start_date: '',
  calculation_method: 'Monthly',
  dept_id: '',
  desig_id: '',
  shift_id: '',
  bank_name: '',
  account_no: '',
  ifsc: '',
  pf_applicable: false,
  uan: '',
  esic_applicable: false,
  esic_number: '',
  mobile: '',
  emergency_contact: ''
}

export default function EmployeeSetup() {
  const navigate = useNavigate()
  const toast = useToast()

  const [formData, setFormData] = useState(baseForm)
  const [useAutoGenerate, setUseAutoGenerate] = useState(true)
  const [editingEmpId, setEditingEmpId] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const [empList, setEmpList] = useState([])
  const [subCompanies, setSubCompanies] = useState([])
  const [branches, setBranches] = useState([])
  const [departments, setDepartments] = useState([])
  const [designations, setDesignations] = useState([])
  const [shifts, setShifts] = useState([])
  const [payHeads, setPayHeads] = useState([])

  const [showSalaryModal, setShowSalaryModal] = useState(false)
  const [currentEmployee, setCurrentEmployee] = useState(null)
  const [salaryData, setSalaryData] = useState([])
  const [annualCtc, setAnnualCtc] = useState('')
  const [methodOptions, setMethodOptions] = useState([])
  const [selectedMethodId, setSelectedMethodId] = useState('')
  const [methodYear, setMethodYear] = useState(new Date().getFullYear())

  useEffect(() => {
    fetchData()
  }, [])

  const monthlyCtc = useMemo(() => {
    const v = parseFloat(annualCtc || 0)
    return Number.isFinite(v) ? (v / 12).toFixed(2) : '0.00'
  }, [annualCtc])

  const totalFixedEarnings = useMemo(() => {
    return salaryData
      .filter(i => i.enabled && i.pay_head_type === 'Earning' && !i.is_percentage)
      .reduce((s, i) => s + (parseFloat(i.amount || 0) || 0), 0)
  }, [salaryData])

  const fetchData = async () => {
    try {
      const [subs, brns, depts, desigs, shfts, pheads, emps] = await Promise.all([
        fetch('/api/sub-companies').then(r => r.json()),
        fetch('/api/branches').then(r => r.json()),
        fetch('/api/departments').then(r => r.json()),
        fetch('/api/designations').then(r => r.json()),
        fetch('/api/shift-timings').then(r => r.json()),
        fetch('/api/pay-heads').then(r => r.json()),
        fetch('/api/employees').then(r => r.json())
      ])
      setSubCompanies(Array.isArray(subs) ? subs : [])
      setBranches(Array.isArray(brns) ? brns : [])
      setDepartments(Array.isArray(depts) ? depts : [])
      setDesignations(Array.isArray(desigs) ? desigs : [])
      setShifts(Array.isArray(shfts) ? shfts : [])
      setPayHeads(Array.isArray(pheads) ? pheads : [])
      setEmpList(Array.isArray(emps) ? emps : [])
    } catch {
      toast.error('Failed to load employee setup data')
    }
  }

  const clearForm = () => {
    setFormData(baseForm)
    setUseAutoGenerate(true)
    setEditingEmpId(null)
  }

  const loadEmployee = (emp) => {
    setEditingEmpId(emp.emp_id)
    setUseAutoGenerate(true)
    setFormData({
      emp_id: '',
      pan: emp.pan || '',
      aadhar_no: emp.aadhar_no || '',
      gender: emp.gender || '',
      dob: emp.dob ? emp.dob.slice(0, 10) : '',
      s_cid: emp.s_cid || '',
      brn_id: emp.brn_id ? String(emp.brn_id) : '',
      doj: emp.doj ? emp.doj.slice(0, 10) : '',
      payroll_start_date: emp.payroll_start_date ? emp.payroll_start_date.slice(0, 10) : '',
      calculation_method: emp.calculation_method || 'Monthly',
      dept_id: emp.dept_id ? String(emp.dept_id) : '',
      desig_id: emp.desig_id ? String(emp.desig_id) : '',
      shift_id: emp.shift_id ? String(emp.shift_id) : '',
      bank_name: emp.bank_name || '',
      account_no: emp.account_number || '',
      ifsc: emp.ifsc || '',
      pf_applicable: !!emp.pf_applicable,
      uan: emp.uan || '',
      esic_applicable: !!emp.esic_applicable,
      esic_number: emp.esic_number || '',
      mobile: emp.mobile || '',
      emergency_contact: emp.emergency_contact || ''
    })
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
    if (name === 'dept_id') setFormData(prev => ({ ...prev, dept_id: value, desig_id: '' }))
  }

  const openSalaryModal = async (employee) => {
    const initialSalaryData = payHeads.map(ph => ({
      pay_head_name: ph.head_name,
      pay_head_type: ph.head_type,
      enabled: false,
      amount: '',
      is_percentage: false,
      percentage: ''
    }))
    setSalaryData(initialSalaryData)
    setAnnualCtc('')
    setSelectedMethodId('')
    setCurrentEmployee(employee)
    setShowSalaryModal(true)

    if (employee?.s_cid) {
      try {
        const methods = await fetch(`/api/payroll-methods/${employee.s_cid}`).then(r => r.json())
        setMethodOptions(Array.isArray(methods) ? methods : [])
      } catch {
        setMethodOptions([])
      }
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const normalizedPan = String(formData.pan || '').toUpperCase()
    if (normalizedPan.length !== 10 || normalizedPan[3] !== 'P') {
      toast.error('Invalid PAN: 4th character must be P')
      return
    }

    const payload = {
      ...formData,
      pan: normalizedPan,
      brn_id: formData.brn_id ? parseInt(formData.brn_id) : null,
      dept_id: formData.dept_id ? parseInt(formData.dept_id) : null,
      desig_id: formData.desig_id ? parseInt(formData.desig_id) : null,
      shift_id: formData.shift_id ? parseInt(formData.shift_id) : null
    }

    if (useAutoGenerate || editingEmpId) delete payload.emp_id
    if (!payload.brn_id) delete payload.brn_id
    if (!payload.dept_id) delete payload.dept_id
    if (!payload.desig_id) delete payload.desig_id
    if (!payload.shift_id) delete payload.shift_id

    const res = await fetch(editingEmpId ? `/api/employees/${editingEmpId}` : '/api/employees', {
      method: editingEmpId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to save employee' }))
      toast.error(err.error || 'Failed to save employee')
      return
    }

    const saved = await res.json()
    if (editingEmpId) {
      setEmpList(prev => prev.map(x => (x.emp_id === editingEmpId ? saved : x)))
      toast.success('Employee updated successfully')
      clearForm()
      return
    }

    setEmpList(prev => [...prev, saved])
    clearForm()
    toast.success('Employee added successfully')
    await openSalaryModal(saved)
  }

  const handleSalaryChange = (index, field, value) => {
    setSalaryData(prev => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })
  }

  const handleSalarySubmit = async () => {
    if (!currentEmployee) return
    if (!annualCtc || parseFloat(annualCtc) <= 0) {
      toast.error('Annual CTC is required')
      return
    }
    if (totalFixedEarnings > parseFloat(annualCtc)) {
      toast.error('Total fixed earnings cannot be greater than annual CTC')
      return
    }

    const enabledItems = salaryData.filter(item => item.enabled)
    if (!enabledItems.length) {
      toast.error('Select at least one pay head')
      return
    }

    try {
      await Promise.all(enabledItems.map(item => {
        return fetch('/api/salary-structure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            emp_id: currentEmployee.emp_id,
            pay_head_name: item.pay_head_name,
            pay_head_type: item.pay_head_type,
            amount: item.is_percentage ? 0 : parseFloat(item.amount || 0),
            is_percentage: item.is_percentage,
            percentage: item.is_percentage ? parseFloat(item.percentage || 0) : null,
            effective_from: currentEmployee.payroll_start_date,
            ctc: parseFloat(annualCtc),
            ctc_effective_from: currentEmployee.payroll_start_date
          })
        })
      }))

      if (selectedMethodId) {
        await fetch('/api/employee-payroll-method-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            emp_id: currentEmployee.emp_id,
            method_id: selectedMethodId,
            effective_from: currentEmployee.payroll_start_date,
            year_applicable: methodYear
          })
        })
      }

      toast.success('Salary structure saved with CTC')
      setShowSalaryModal(false)
      setCurrentEmployee(null)
    } catch {
      toast.error('Failed to save salary structure')
    }
  }

  const handleDeleteEmployee = async () => {
    if (!confirmDelete) return
    const res = await fetch(`/api/employees/${confirmDelete.empId}`, { method: 'DELETE' })
    if (res.ok) {
      setEmpList(prev => prev.filter(e => e.emp_id !== confirmDelete.empId))
      toast.success('Employee deleted successfully')
    } else {
      toast.error('Failed to delete employee')
    }
    setConfirmDelete(null)
  }

  return (
    <div className="setup-page">
      <div className="setup-header">
        <h2>Employee Setup</h2>
        <p>Create employees and configure CTC + payroll methods</p>
      </div>

      <div className="employee-form-container">
        <form onSubmit={handleSubmit} className="employee-form">
          <div className="form-row">
            <div className="form-group">
              <label>PAN Number *</label>
              <input name="pan" value={formData.pan} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Aadhar Number *</label>
              <input name="aadhar_no" value={formData.aadhar_no} onChange={handleChange} required />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>
                Employee Code
                <input type="checkbox" checked={useAutoGenerate} onChange={(e) => setUseAutoGenerate(e.target.checked)} style={{ marginLeft: 8 }} />
                {useAutoGenerate ? ' Auto' : ' Manual'}
              </label>
              <input
                name="emp_id"
                value={formData.emp_id}
                onChange={handleChange}
                disabled={useAutoGenerate || !!editingEmpId}
                placeholder="Manual ID (max 9 chars)"
                maxLength={9}
              />
            </div>
            <div className="form-group">
              <label>Gender *</label>
              <select name="gender" value={formData.gender} onChange={handleChange} required>
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Sub Company *</label>
              <select name="s_cid" value={formData.s_cid} onChange={handleChange} required>
                <option value="">Select Sub Company</option>
                {subCompanies.map(sc => <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Branch *</label>
              <select name="brn_id" value={formData.brn_id} onChange={handleChange} required>
                <option value="">Select Branch</option>
                {branches.filter(b => !formData.s_cid || b.s_cid === formData.s_cid).map(b => <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>)}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group"><label>Date of Joining *</label><input name="doj" type="date" value={formData.doj} onChange={handleChange} required /></div>
            <div className="form-group"><label>Payroll Start Date *</label><input name="payroll_start_date" type="date" value={formData.payroll_start_date} onChange={handleChange} required /></div>
          </div>

          <div className="form-row">
            <div className="form-group"><label>Department *</label><select name="dept_id" value={formData.dept_id} onChange={handleChange} required><option value="">Select Department</option>{departments.map(d => <option key={d.dept_id} value={d.dept_id}>{d.dept_name}</option>)}</select></div>
            <div className="form-group"><label>Designation *</label><select name="desig_id" value={formData.desig_id} onChange={handleChange} required><option value="">Select Designation</option>{designations.filter(d => !formData.dept_id || String(d.dept_id) === String(formData.dept_id)).map(d => <option key={d.desig_id} value={d.desig_id}>{d.desig_name}</option>)}</select></div>
          </div>

          <div className="form-row">
            <div className="form-group"><label>Shift *</label><select name="shift_id" value={formData.shift_id} onChange={handleChange} required><option value="">Select Shift</option>{shifts.map(s => <option key={s.shift_id} value={s.shift_id}>{s.shift_name}</option>)}</select></div>
            <div className="form-group"><label>Calculation Method *</label><select name="calculation_method" value={formData.calculation_method} onChange={handleChange} required><option value="Daily">Daily</option><option value="Monthly">Monthly</option></select></div>
          </div>

          <div className="form-row">
            <div className="form-group"><label>Bank Name</label><input name="bank_name" value={formData.bank_name} onChange={handleChange} required /></div>
            <div className="form-group"><label>Account Number</label><input name="account_no" value={formData.account_no} onChange={handleChange} required /></div>
          </div>

          <div className="form-row">
            <div className="form-group"><label>IFSC Code</label><input name="ifsc" value={formData.ifsc} onChange={handleChange} required /></div>
            <div className="form-group"><label>Mobile</label><input name="mobile" value={formData.mobile} onChange={handleChange} required /></div>
          </div>

          <div className="form-group"><label>Emergency Contact</label><input name="emergency_contact" value={formData.emergency_contact} onChange={handleChange} required /></div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button type="submit" className="btn btn-primary">{editingEmpId ? 'Update Employee' : 'Add Employee'}</button>
            {editingEmpId && <button type="button" className="btn btn-secondary" onClick={clearForm}>Clear / New</button>}
          </div>
        </form>

        <div className="employee-list-section">
          <h3>Added Employees ({empList.length})</h3>
          <div className="employee-list">
            {empList.map(emp => (
              <div key={emp.emp_id} className={`employee-item${editingEmpId === emp.emp_id ? ' selected' : ''}`} style={{ cursor: 'pointer' }} onClick={() => loadEmployee(emp)}>
                <div>
                  <div><strong>ID:</strong> {emp.emp_id}</div>
                  <div><strong>PAN:</strong> {emp.pan}</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary" onClick={(e) => { e.stopPropagation(); openSalaryModal(emp) }}>Salary/CTC</button>
                  <button type="button" className="btn-icon btn-icon-danger" onClick={(e) => { e.stopPropagation(); setConfirmDelete({ empId: emp.emp_id }) }}>×</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showSalaryModal && (
        <div className="modal-overlay">
          <div className="modal-content salary-modal" style={{ maxWidth: '1000px' }}>
            <div className="modal-header">
              <h2>Salary, CTC, and Method Link</h2>
              <p>Employee: {currentEmployee?.emp_id}</p>
            </div>
            <div className="modal-body">
              <div className="form-row" style={{ marginBottom: 12 }}>
                <div className="form-group"><label>Annual CTC *</label><input type="number" step="0.01" value={annualCtc} onChange={(e) => setAnnualCtc(e.target.value)} placeholder="e.g. 900000" /></div>
                <div className="form-group"><label>Monthly CTC</label><input value={monthlyCtc} disabled /></div>
                <div className="form-group"><label>Total Fixed Earnings</label><input value={totalFixedEarnings.toFixed(2)} disabled /></div>
              </div>

              <div className="form-row" style={{ marginBottom: 12 }}>
                <div className="form-group">
                  <label>Payroll Method Template</label>
                  <select value={selectedMethodId} onChange={(e) => setSelectedMethodId(e.target.value)}>
                    <option value="">No method link</option>
                    {methodOptions.map(m => <option key={m.method_id} value={m.method_id}>{m.method_name} (v{m.version})</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Method Year</label>
                  <input type="number" value={methodYear} onChange={(e) => setMethodYear(parseInt(e.target.value || new Date().getFullYear()))} />
                </div>
              </div>

              <table className="salary-table">
                <thead>
                  <tr><th>Select</th><th>Pay Head</th><th>Type</th><th>Is % of CTC</th><th>Amount / %</th></tr>
                </thead>
                <tbody>
                  {salaryData.map((item, idx) => (
                    <tr key={idx} className={item.enabled ? 'enabled-row' : ''}>
                      <td><input type="checkbox" checked={item.enabled} onChange={(e) => handleSalaryChange(idx, 'enabled', e.target.checked)} /></td>
                      <td>{item.pay_head_name}</td>
                      <td>{item.pay_head_type}</td>
                      <td><input type="checkbox" checked={item.is_percentage} disabled={!item.enabled} onChange={(e) => handleSalaryChange(idx, 'is_percentage', e.target.checked)} /></td>
                      <td>
                        {item.is_percentage ? (
                          <input type="number" step="0.01" value={item.percentage} disabled={!item.enabled} onChange={(e) => handleSalaryChange(idx, 'percentage', e.target.value)} placeholder="%" />
                        ) : (
                          <input type="number" step="0.01" value={item.amount} disabled={!item.enabled} onChange={(e) => handleSalaryChange(idx, 'amount', e.target.value)} placeholder="Amount" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => { setShowSalaryModal(false); setCurrentEmployee(null) }}>Close</button>
              <button className="btn btn-primary" onClick={handleSalarySubmit}>Save</button>
            </div>
          </div>
        </div>
      )}

      <div className="wizard-actions">
        <button onClick={() => navigate('/setup/masters')} className="btn btn-secondary">← Back</button>
        <button onClick={() => navigate('/dashboard')} className="btn btn-primary">Finish Setup →</button>
      </div>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDeleteEmployee}
        title="Confirm Delete"
        message="Are you sure you want to delete this employee?"
        variant="danger"
        confirmText="Delete"
      />
    </div>
  )
}
