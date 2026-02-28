import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

export default function EmployeeSetup() {
  const navigate = useNavigate()
  const toast = useToast()
  const [confirmDelete, setConfirmDelete] = useState(null)
  
  const [formData, setFormData] = useState({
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
  })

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

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))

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

    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })

    if (res.ok) {
      const newEmployee = await res.json()
      setEmpList(prev => [...prev, newEmployee])
      
      // Initialize salary data with all pay heads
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
      
      setFormData({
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
      })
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
    <div className="setup-page">
      <div className="setup-header">
        <h2>Employee Setup</h2>
        <p>Create employees with their personal and bank details</p>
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
                {subCompanies.map(sc => (
                  <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Branch *</label>
              <select name="brn_id" value={formData.brn_id} onChange={handleChange} required>
                <option value="">Select Branch</option>
                {branches.filter(b => !formData.s_cid || b.s_cid === formData.s_cid).map(b => (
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
              <label>Department *</label>
              <select name="dept_id" value={formData.dept_id} onChange={handleChange} required>
                <option value="">Select Department</option>
                {departments.map(d => (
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
                {designations.map(d => (
                  <option key={d.desig_id} value={d.desig_id}>{d.desig_name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Shift *</label>
              <select name="shift_id" value={formData.shift_id} onChange={handleChange} required>
                <option value="">Select Shift</option>
                {shifts.map(s => (
                  <option key={s.shift_id} value={s.shift_id}>{s.shift_name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-section-header">
            <h4>Bank Details</h4>
          </div>
          <div className="form-row">

      {showSalaryModal && (
        <div className="modal-overlay">
          <div className="modal-content salary-modal">
            <div className="modal-header">
              <h2>Assign Salary Structure</h2>
              <p>Employee: {currentEmployee?.emp_id} | PAN: {currentEmployee?.pan}</p>
            </div>
            
            <div className="modal-body">
              <div className="salary-structure-form">
                <table className="salary-table">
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
                      <tr key={idx} className={item.enabled ? 'enabled-row' : ''}>
                        <td>
                          <input 
                            type="checkbox" 
                            checked={item.enabled}
                            onChange={(e) => handleSalaryChange(idx, 'enabled', e.target.checked)}
                          />
                        </td>
                        <td>{item.pay_head_name}</td>
                        <td>
                          <span className={`type-badge ${item.pay_head_type.toLowerCase()}`}>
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
                              className="small-input"
                            />
                          ) : (
                            <input 
                              type="number" 
                              step="0.01"
                              placeholder="₹" 
                              value={item.amount}
                              disabled={!item.enabled}
                              onChange={(e) => handleSalaryChange(idx, 'amount', e.target.value)}
                              className="small-input"
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="modal-footer">
              <button onClick={skipSalary} className="btn btn-secondary">Skip for Now</button>
              <button onClick={handleSalarySubmit} className="btn btn-primary">Save Salary Structure</button>
            </div>
          </div>
        </div>
      )}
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

          <div className="form-section-header">
            <h4>PF & ESIC</h4>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>
                <input type="checkbox" name="pf_applicable" checked={!!formData.pf_applicable} onChange={handleChange} />
                {' '}PF Applicable
              </label>
              <input name="uan" value={formData.uan} onChange={handleChange} placeholder="UAN Number" disabled={!formData.pf_applicable} />
            </div>
            <div className="form-group">
              <label>
                <input type="checkbox" name="esic_applicable" checked={!!formData.esic_applicable} onChange={handleChange} />
                {' '}ESIC Applicable
              </label>
              <input name="esic_number" value={formData.esic_number} onChange={handleChange} placeholder="ESIC Number" disabled={!formData.esic_applicable} />
            </div>
          </div>

          <div className="form-group">
            <label>Emergency Contact</label>
            <input name="emergency_contact" value={formData.emergency_contact} onChange={handleChange} />
          </div>

          <button type="submit" className="btn btn-primary">Add Employee</button>
        </form>

        <div className="employee-list-section">
          <h3>Added Employees ({empList.length})</h3>
          <div className="employee-list">
            {empList.map(emp => (
              <div key={emp.emp_id} className="employee-item">
                <div>
                  <div><strong>ID:</strong> {emp.emp_id}</div>
                  <div><strong>PAN:</strong> {emp.pan}</div>
                  <div><strong>Aadhar:</strong> {emp.aadhar_no}</div>
                </div>
                <button className="btn-icon btn-icon-danger" onClick={() => deleteEmployee(emp.emp_id)}>×</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="wizard-actions">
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
    </div>
  )
}
