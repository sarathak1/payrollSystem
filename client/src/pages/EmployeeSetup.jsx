import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

export default function EmployeeSetup() {
  const navigate = useNavigate()
  const toast = useToast()
  const [confirmDelete, setConfirmDelete] = useState(null)

  const [formData, setFormData] = useState({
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
    annual_ctc: '',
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
  })

  const [empList, setEmpList] = useState([])
  const [subCompanies, setSubCompanies] = useState([])
  const [branches, setBranches] = useState([])
  const [departments, setDepartments] = useState([])
  const [designations, setDesignations] = useState([])
  const [shifts, setShifts] = useState([])
  const [payHeads, setPayHeads] = useState([])
  const [editingEmpId, setEditingEmpId] = useState(null)

  const [showSalaryModal, setShowSalaryModal] = useState(false)
  const [currentEmployee, setCurrentEmployee] = useState(null)
  const [salaryData, setSalaryData] = useState([])
  const [payrollRules, setPayrollRules] = useState([])

  useEffect(() => {
    fetchData()
  }, [])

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
    } catch (err) {
      console.error('Error fetching data:', err)
    }
  }

  const emptyForm = {
    emp_id: '', pan: '', aadhar_no: '', gender: '', dob: '', s_cid: '', brn_id: '',
    doj: '', payroll_start_date: '', calculation_method: 'Monthly', annual_ctc: '',
    dept_id: '', desig_id: '', shift_id: '', bank_name: '', account_no: '',
    ifsc: '', pf_applicable: false, uan: '', esic_applicable: false,
    esic_number: '', mobile: '', emergency_contact: ''
  }

  const clearForm = () => {
    setFormData(emptyForm)
    setEditingEmpId(null)
  }

  const loadEmployee = (emp) => {
    setEditingEmpId(emp.emp_id)
    setFormData({
      emp_id: emp.emp_id || '',
      pan: emp.pan || '',
      aadhar_no: emp.aadhar_no || '',
      gender: emp.gender || '',
      dob: emp.dob ? emp.dob.slice(0, 10) : '',
      s_cid: emp.s_cid || '',
      brn_id: emp.brn_id ? String(emp.brn_id) : '',
      doj: emp.doj ? emp.doj.slice(0, 10) : '',
      payroll_start_date: emp.payroll_start_date ? emp.payroll_start_date.slice(0, 10) : '',
      calculation_method: emp.calculation_method || 'Monthly',
      annual_ctc: emp.annual_ctc ? String(emp.annual_ctc) : '',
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
    const normalizedValue = name === 'emp_id' ? value.toUpperCase().replace(/[^A-Z0-9]/g, '') : value
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : normalizedValue }))

    if (name === 's_cid') {
      const matchingBranch = branches.find(b => b.s_cid === value)
      setFormData(prev => ({
        ...prev,
        s_cid: value,
        brn_id: matchingBranch ? String(matchingBranch.brn_id) : ''
      }))
    }

    if (name === 'brn_id' && value) {
      fetch(`/api/filter-context?brn_id=${value}`)
        .then(r => r.json())
        .then(ctx => {
          setFormData(prev => ({
            ...prev,
            brn_id: value,
            s_cid: ctx.s_cid || prev.s_cid
          }))
        })
        .catch(() => {})
    }

    if (name === 'dept_id') {
      setFormData(prev => ({ ...prev, dept_id: value, desig_id: '' }))
    }

    if (name === 'desig_id') {
      const desig = designations.find(d => String(d.desig_id) === String(value))
      setFormData(prev => ({
        ...prev,
        desig_id: value,
        dept_id: desig?.dept_id ? String(desig.dept_id) : prev.dept_id
      }))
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
      brn_id: parseInt(formData.brn_id),
      dept_id: parseInt(formData.dept_id),
      desig_id: parseInt(formData.desig_id),
      shift_id: parseInt(formData.shift_id)
    }
    if (editingEmpId) {
      delete payload.emp_id
    } else if (!payload.emp_id) {
      delete payload.emp_id
    }

    const res = await fetch(
      editingEmpId ? `/api/employees/${editingEmpId}` : '/api/employees',
      {
        method: editingEmpId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }
    )

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      toast.error(errData.error || 'Failed to save employee')
      return
    }

    if (res.ok) {
      const savedEmployee = await res.json()
      if (editingEmpId) {
        setEmpList(prev => prev.map(e => e.emp_id === editingEmpId ? savedEmployee : e))
        toast.success('Employee updated successfully')
        clearForm()
        return
      }
      const newEmployee = savedEmployee
      setEmpList(prev => [...prev, newEmployee])

      const initialSalaryData = payHeads.map(ph => ({
        pay_head_name: ph.head_name,
        pay_head_type: ph.head_type,
        enabled: false,
        amount: '',
        is_percentage: false,
        percentage: ''
      }))

      setSalaryData(initialSalaryData)
      setCurrentEmployee(newEmployee)
      setShowSalaryModal(true)
      if (newEmployee.s_cid) {
        fetch(`/api/payroll-rules?s_cid=${newEmployee.s_cid}`)
          .then(r => r.json())
          .then(data => setPayrollRules(Array.isArray(data) ? data.filter(r => r.is_active) : []))
          .catch(() => setPayrollRules([]))
      }
      clearForm()
    }
  }

  const deleteEmployee = (empId) => {
    setConfirmDelete({ empId })
  }

  const handleConfirmDeleteEmployee = async () => {
    const empId = confirmDelete.empId
    const res = await fetch(`/api/employees/${empId}`, { method: 'DELETE' })
    if (res.ok) {
      setEmpList(prev => prev.filter(e => e.emp_id !== empId))
      toast.success('Employee deleted successfully')
    } else {
      toast.error('Failed to delete employee')
    }
    setConfirmDelete(null)
  }

  const handleSalaryChange = (index, field, value) => {
    setSalaryData(prev => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  const handleSalarySubmit = async () => {
    const enabledItems = salaryData.filter(item => item.enabled)

    if (enabledItems.length === 0) {
      toast.error('Please select at least one pay head')
      return
    }

    try {
      const promises = enabledItems.map(item => {
        const payload = {
          emp_id: currentEmployee.emp_id,
          pay_head_name: item.pay_head_name,
          pay_head_type: item.pay_head_type,
          amount: item.is_percentage ? 0 : parseFloat(item.amount),
          is_percentage: item.is_percentage,
          percentage: item.is_percentage ? parseFloat(item.percentage) : null,
          effective_from: currentEmployee.payroll_start_date
        }

        return fetch('/api/salary-structure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
      })

      await Promise.all(promises)
      setShowSalaryModal(false)
      setCurrentEmployee(null)
      toast.success('Salary structure saved successfully!')
    } catch (err) {
      console.error('Error saving salary structure:', err)
      toast.error('Error saving salary structure')
    }
  }

  const skipSalary = () => {
    setShowSalaryModal(false)
    setCurrentEmployee(null)
  }

  const handleFinish = () => {
    if (empList.length > 0) {
      navigate('/dashboard')
    } else {
      toast.error('Please add at least one employee before proceeding.')
    }
  }

  const handleBack = () => {
    navigate('/setup/masters')
  }

  return (
    <div>
      <div className="setup-header">
        <h2>Employee Setup</h2>
        <p>Create employees with their personal and bank details</p>
      </div>

      <div className="grid grid-cols-[2fr_1fr] gap-8">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {!editingEmpId && (
            <div className="form-row">
              <div className="form-group">
                <label>
                  Employee ID <span style={{ fontWeight: 400, color: 'var(--color-gray-500)' }}>(leave blank to auto-generate)</span>
                </label>
                <input
                  name="emp_id"
                  value={formData.emp_id}
                  onChange={handleChange}
                  maxLength={9}
                  placeholder="Auto-generated"
                  style={{ textTransform: 'uppercase' }}
                />
              </div>
              <div className="form-group" />
            </div>
          )}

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
              <label>Gender *</label>
              <select name="gender" value={formData.gender} onChange={handleChange} required>
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Date of Birth</label>
              <input name="dob" type="date" value={formData.dob} onChange={handleChange} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Sub Company *</label>
              <select name="s_cid" value={formData.s_cid} onChange={handleChange} required>
                <option value="">Select Sub Company</option>
                {subCompanies.filter(sc => sc.is_active !== false).map(sc => (
                  <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Branch *</label>
              <select name="brn_id" value={formData.brn_id} onChange={handleChange} required>
                <option value="">Select Branch</option>
                {branches.filter(b => (!formData.s_cid || b.s_cid === formData.s_cid) && b.is_active !== false).map(b => (
                  <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Date of Joining *</label>
              <input name="doj" type="date" value={formData.doj} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Payroll Start Date *</label>
              <input name="payroll_start_date" type="date" value={formData.payroll_start_date} onChange={handleChange} required />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Calculation Method *</label>
              <select name="calculation_method" value={formData.calculation_method} onChange={handleChange} required>
                <option value="Daily">Daily</option>
                <option value="Monthly">Monthly</option>
              </select>
            </div>
            <div className="form-group">
              <label>Annual CTC <span style={{ fontWeight: 400, color: 'var(--color-gray-500)' }}>(optional cap)</span></label>
              <input name="annual_ctc" type="number" step="1" min="0" placeholder="e.g. 600000" value={formData.annual_ctc} onChange={handleChange} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Department *</label>
              <select name="dept_id" value={formData.dept_id} onChange={handleChange} required>
                <option value="">Select Department</option>
                {departments.filter(d => d.is_active !== false).map(d => (
                  <option key={d.dept_id} value={d.dept_id}>{d.dept_name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Designation *</label>
              <select name="desig_id" value={formData.desig_id} onChange={handleChange} required>
                <option value="">Select Designation</option>
                {designations.filter(d => (!formData.dept_id || String(d.dept_id) === String(formData.dept_id)) && d.is_active !== false).map(d => (
                  <option key={d.desig_id} value={d.desig_id}>{d.desig_name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Shift *</label>
              <select name="shift_id" value={formData.shift_id} onChange={handleChange} required>
                <option value="">Select Shift</option>
                {shifts.filter(s => s.is_active !== false).map(s => (
                  <option key={s.shift_id} value={s.shift_id}>{s.shift_name}</option>
                ))}
              </select>
            </div>
          </div>

          <h4 style={{ marginTop: '1.5rem', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '2px solid var(--color-primary-100)', color: 'var(--color-primary-600)', fontSize: '1.125rem', fontWeight: 600 }}>Bank Details</h4>
          <div className="form-row">
            <div className="form-group">
              <label>Bank Name</label>
              <input name="bank_name" value={formData.bank_name} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Account Number</label>
              <input name="account_no" value={formData.account_no} onChange={handleChange} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>IFSC Code</label>
              <input name="ifsc" value={formData.ifsc} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Mobile</label>
              <input name="mobile" value={formData.mobile} onChange={handleChange} />
            </div>
          </div>

          <h4 style={{ marginTop: '1.5rem', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '2px solid var(--color-primary-100)', color: 'var(--color-primary-600)', fontSize: '1.125rem', fontWeight: 600 }}>PF &amp; ESIC</h4>

          <div className="form-row">
            <div className="form-group">
              <label>PF Applicable</label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)', cursor: 'pointer' }}>
                <input type="checkbox" id="pf_applicable" name="pf_applicable" checked={!!formData.pf_applicable} onChange={handleChange} style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }} />
                <span>{formData.pf_applicable ? 'Yes' : 'No'}</span>
              </label>
              {formData.pf_applicable && (
                <input name="uan" value={formData.uan} onChange={handleChange} placeholder="UAN Number" style={{ marginTop: '0.375rem' }} />
              )}
            </div>
            <div className="form-group">
              <label>ESIC Applicable</label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)', cursor: 'pointer' }}>
                <input type="checkbox" id="esic_applicable" name="esic_applicable" checked={!!formData.esic_applicable} onChange={handleChange} style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }} />
                <span>{formData.esic_applicable ? 'Yes' : 'No'}</span>
              </label>
              {formData.esic_applicable && (
                <input name="esic_number" value={formData.esic_number} onChange={handleChange} placeholder="ESIC Number" style={{ marginTop: '0.375rem' }} />
              )}
            </div>
          </div>

          <div className="form-group">
            <label>Emergency Contact</label>
            <input name="emergency_contact" value={formData.emergency_contact} onChange={handleChange} />
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button type="submit" className="btn btn-primary">
              {editingEmpId ? 'Update Employee' : 'Add Employee'}
            </button>
            {editingEmpId && (
              <button type="button" className="btn btn-secondary" onClick={clearForm}>Clear / New Employee</button>
            )}
          </div>
        </form>

        <div className="card">
          <h3>Added Employees ({empList.length})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '500px', overflowY: 'auto' }}>
            {empList.map(emp => (
              <div
                key={emp.emp_id}
                onClick={() => loadEmployee(emp)}
                style={{
                  background: editingEmpId === emp.emp_id ? 'var(--color-primary-50)' : 'white',
                  padding: '1rem',
                  borderRadius: '0.5rem',
                  border: editingEmpId === emp.emp_id ? '1px solid var(--color-primary-600)' : '1px solid var(--color-gray-200)',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div><strong>ID:</strong> {emp.emp_id}</div>
                  <div><strong>PAN:</strong> {emp.pan}</div>
                  <div><strong>Aadhar:</strong> {emp.aadhar_no}</div>
                </div>
                <button className="btn-icon btn-icon-danger" onClick={(e) => { e.stopPropagation(); deleteEmployee(emp.emp_id) }}>×</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '1.5rem', marginTop: '2rem', borderTop: '1px solid var(--color-gray-200)' }}>
        <button onClick={handleBack} className="btn btn-secondary">← Back</button>
        <button onClick={handleFinish} className="btn btn-primary">Finish Setup →</button>
      </div>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDeleteEmployee}
        title="Confirm Delete"
        message="Are you sure you want to delete this employee?"
        variant="danger"
        confirmText="Delete"
      />

      {showSalaryModal && (
        <div className="modal-overlay">
          <div className="modal-content large">
            <div className="modal-header">
              <h2>Assign Salary Structure</h2>
              <p>Employee: {currentEmployee?.emp_id} | PAN: {currentEmployee?.pan}</p>
            </div>

            <div className="modal-body">
              <table>
                <thead>
                  <tr>
                    <th>Select</th>
                    <th>Pay Head</th>
                    <th>Type</th>
                    <th>Is %?</th>
                    <th>Amount/Percentage</th>
                  </tr>
                </thead>
                <tbody>
                  {salaryData.map((item, idx) => (
                    <tr key={idx} style={item.enabled ? { background: 'var(--color-primary-50)' } : undefined}>
                      <td>
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(e) => handleSalaryChange(idx, 'enabled', e.target.checked)}
                        />
                      </td>
                      <td>{item.pay_head_name}</td>
                      <td>
                        <span className={item.pay_head_type.toLowerCase() === 'earning' ? 'badge badge-success' : 'badge badge-danger'}>
                          {item.pay_head_type}
                        </span>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={item.is_percentage}
                          disabled={!item.enabled}
                          onChange={(e) => handleSalaryChange(idx, 'is_percentage', e.target.checked)}
                        />
                      </td>
                      <td>
                        {item.is_percentage ? (
                          <input
                            type="number"
                            step="0.01"
                            placeholder="%"
                            value={item.percentage}
                            disabled={!item.enabled}
                            onChange={(e) => handleSalaryChange(idx, 'percentage', e.target.value)}
                          />
                        ) : (
                          <input
                            type="number"
                            step="0.01"
                            placeholder="₹"
                            value={item.amount}
                            disabled={!item.enabled}
                            onChange={(e) => handleSalaryChange(idx, 'amount', e.target.value)}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {payrollRules.length > 0 && (
              <div className="mx-6 mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                <div className="font-semibold mb-2 text-[0.9rem]">Applicable Payroll Rules (auto-applied at payroll calculation)</div>
                <table className="w-full text-[0.85rem] border-collapse">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="px-2 py-1 text-left">Rule</th>
                      <th className="px-2 py-1 text-left">Expression</th>
                      <th className="px-2 py-1 text-left">Applies To</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payrollRules.map(r => (
                      <tr key={r.payroll_rule_id}>
                        <td className="px-2 py-1 border-t border-gray-200">{r.rule_name}</td>
                        <td className="px-2 py-1 border-t border-gray-200 font-mono">{r.expression_text}</td>
                        <td className="px-2 py-1 border-t border-gray-200">{r.targetPayHead?.head_name || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="modal-footer">
              <button onClick={skipSalary} className="btn btn-secondary">Skip for Now</button>
              <button onClick={handleSalarySubmit} className="btn btn-primary">Save Salary Structure</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
