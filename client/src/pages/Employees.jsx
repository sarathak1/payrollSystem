import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Edit, DollarSign, Trash2, Clock } from 'lucide-react'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

export default function Employees() {
  const navigate = useNavigate()
  const toast = useToast()
  const [employees, setEmployees] = useState([])
  const [selectedEmployee, setSelectedEmployee] = useState(null)
  const [salaryStructure, setSalaryStructure] = useState([])
  const [showSalaryModal, setShowSalaryModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editFormData, setEditFormData] = useState({})
  const [confirmDelete, setConfirmDelete] = useState(null)
  
  // Master data for edit form
  const [subCompanies, setSubCompanies] = useState([])
  const [branches, setBranches] = useState([])
  const [departments, setDepartments] = useState([])
  const [designations, setDesignations] = useState([])
  const [shifts, setShifts] = useState([])
  const [payHeads, setPayHeads] = useState([])
  const [salaryData, setSalaryData] = useState([])
  const [payrollRules, setPayrollRules] = useState([])
  const [showSalaryEditModal, setShowSalaryEditModal] = useState(false)
  const [groups, setGroups] = useState([])
  const [filterGroup, setFilterGroup] = useState('')
  const [filterSubCompany, setFilterSubCompany] = useState('')
  const [filterBranch, setFilterBranch] = useState('')
  const [salaryEffectiveFrom, setSalaryEffectiveFrom] = useState(new Date().toISOString().split('T')[0])
  const [salaryHistory, setSalaryHistory] = useState({})
  const [showSalaryHistory, setShowSalaryHistory] = useState(false)

  // Payroll method history
  const [showMethodModal, setShowMethodModal] = useState(false)
  const [methodHistoryEmp, setMethodHistoryEmp] = useState(null)
  const [methodHistory, setMethodHistory] = useState([])
  const [newMethodForm, setNewMethodForm] = useState({ calculation_method: 'Monthly', effective_from: '' })

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('screenFilters') || '{}')
    setFilterGroup(saved.g_cid || '')
    setFilterSubCompany(saved.s_cid || '')
    setFilterBranch(saved.brn_id ? String(saved.brn_id) : '')
    fetchEmployees()
    fetchMasterData()
  }, [])

  useEffect(() => {
    fetchEmployees()
  }, [filterGroup, filterSubCompany, filterBranch])

  useEffect(() => {
    localStorage.setItem('screenFilters', JSON.stringify({
      g_cid: filterGroup || null,
      s_cid: filterSubCompany || null,
      brn_id: filterBranch ? parseInt(filterBranch) : null
    }))
  }, [filterGroup, filterSubCompany, filterBranch])

  const fetchMasterData = async () => {
    try {
      const [groupData, subs, brns, depts, desigs, shfts, pheads] = await Promise.all([
        fetch('/api/group-companies').then(r => r.json()),
        fetch('/api/sub-companies').then(r => r.json()),
        fetch('/api/branches').then(r => r.json()),
        fetch('/api/departments').then(r => r.json()),
        fetch('/api/designations').then(r => r.json()),
        fetch('/api/shift-timings').then(r => r.json()),
        fetch('/api/pay-heads').then(r => r.json())
      ])
      setGroups(Array.isArray(groupData) ? groupData : [])
      setSubCompanies(Array.isArray(subs) ? subs : [])
      setBranches(Array.isArray(brns) ? brns : [])
      setDepartments(Array.isArray(depts) ? depts : [])
      setDesignations(Array.isArray(desigs) ? desigs : [])
      setShifts(Array.isArray(shfts) ? shfts : [])
      setPayHeads(Array.isArray(pheads) ? pheads : [])
    } catch (err) {
      console.error('Error fetching master data:', err)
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

  const editSalaryStructure = async (empId) => {
    try {
      const res = await fetch(`/api/salary-structure/${empId}`)
      const existingStructure = await res.json()
      
      // Initialize salary data with all pay heads
      const initialSalaryData = payHeads.map(ph => {
        const existing = existingStructure.find(s => s.pay_head_name === ph.head_name)
        if (existing) {
          return {
            pay_head_name: ph.head_name,
            pay_head_type: ph.head_type,
            enabled: true,
            amount: existing.is_percentage ? '' : existing.amount.toString(),
            is_percentage: existing.is_percentage,
            percentage: existing.is_percentage ? existing.percentage.toString() : ''
          }
        }
        return {
          pay_head_name: ph.head_name,
          pay_head_type: ph.head_type,
          enabled: false,
          amount: '',
          is_percentage: false,
          percentage: ''
        }
      })
      setSalaryData(initialSalaryData)
      // Fetch salary history too
      fetch(`/api/salary-structure/${empId}/history`).then(r => r.json()).then(h => setSalaryHistory(h)).catch(() => setSalaryHistory({}))
      setSalaryEffectiveFrom(new Date().toISOString().split('T')[0])
      setShowSalaryHistory(false)
      const emp = employees.find(e => e.emp_id === empId)
      setSelectedEmployee(emp)
      // Fetch payroll rules for this employee's sub company
      if (emp?.s_cid) {
        fetch(`/api/payroll-rules?s_cid=${emp.s_cid}`)
          .then(r => r.json())
          .then(data => setPayrollRules(Array.isArray(data) ? data.filter(r => r.is_active) : []))
          .catch(() => setPayrollRules([]))
      } else {
        setPayrollRules([])
      }
      setShowSalaryEditModal(true)
    } catch (err) {
      console.error('Error fetching salary structure:', err)
    }
  }

  const deleteEmployee = async (empId) => {
    setConfirmDelete(empId)
  }

  const handleConfirmDelete = async () => {
    const empId = confirmDelete
    setConfirmDelete(null)
    try {
      const res = await fetch(`/api/employees/${empId}`, { method: 'DELETE' })
      if (res.ok) {
        setEmployees(prev => prev.filter(e => e.emp_id !== empId))
        toast.success('Employee deleted successfully')
      } else {
        toast.error('Failed to delete employee')
      }
    } catch (err) {
      console.error('Error deleting employee:', err)
      toast.error('Error deleting employee')
    }
  }

  const editEmployee = (emp) => {
    setEditFormData({
      emp_id: emp.emp_id,
      pan: emp.pan || '',
      aadhar_no: emp.aadhar_no || '',
      dob: emp.dob ? emp.dob.split('T')[0] : '',
      s_cid: emp.s_cid || '',
      brn_id: emp.brn_id || '',
      doj: emp.doj ? emp.doj.split('T')[0] : '',
      payroll_start_date: emp.payroll_start_date ? emp.payroll_start_date.split('T')[0] : '',
      calculation_method: emp.calculation_method || 'Monthly',
      annual_ctc: emp.annual_ctc ? String(emp.annual_ctc) : '',
      method_effective_from: '',
      dept_id: emp.dept_id || '',
      desig_id: emp.desig_id || '',
      shift_id: emp.shift_id || '',
      mobile: emp.mobile || '',
      emergency_contact: emp.emergency_contact || '',
      bank_name: emp.bank_name || '',
      account_number: emp.account_number || '',
      ifsc: emp.ifsc || ''
    })
    setShowEditModal(true)
  }

  const handleEditChange = (e) => {
    const { name, value } = e.target
    setEditFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        ...editFormData,
        brn_id: editFormData.brn_id ? parseInt(editFormData.brn_id) : null,
        dept_id: editFormData.dept_id ? parseInt(editFormData.dept_id) : null,
        desig_id: editFormData.desig_id ? parseInt(editFormData.desig_id) : null,
        shift_id: editFormData.shift_id ? parseInt(editFormData.shift_id) : null
      }
      
      const res = await fetch(`/api/employees/${editFormData.emp_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      if (res.ok) {
        await fetchEmployees()
        setShowEditModal(false)
        toast.success('Employee updated successfully!')
      } else {
        toast.error('Failed to update employee')
      }
    } catch (err) {
      console.error('Error updating employee:', err)
      toast.error('Error updating employee')
    }
  }

  const openMethodHistory = async (emp) => {
    setMethodHistoryEmp(emp)
    setNewMethodForm({ calculation_method: emp.calculation_method || 'Monthly', effective_from: '' })
    try {
      const res = await fetch(`/api/employees/${emp.emp_id}/payroll-methods`)
      const data = await res.json()
      setMethodHistory(Array.isArray(data) ? data : [])
    } catch {
      setMethodHistory([])
    }
    setShowMethodModal(true)
  }

  const handleAddMethod = async () => {
    if (!newMethodForm.effective_from) {
      toast.error('Effective From date is required')
      return
    }
    try {
      const res = await fetch(`/api/employees/${methodHistoryEmp.emp_id}/payroll-methods`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMethodForm)
      })
      if (res.ok) {
        const updated = await res.json()
        setMethodHistory(Array.isArray(updated) ? updated : [])
        toast.success('Payroll method added successfully')
        setNewMethodForm({ calculation_method: 'Monthly', effective_from: '' })
        // Refresh employees list to get updated calculation_method
        fetchEmployees()
      } else {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || 'Failed to add payroll method')
      }
    } catch {
      toast.error('Error adding payroll method')
    }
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
      toast.warning('Please select at least one pay head')
      return
    }

    try {
      const promises = enabledItems.map(item => {
        const payload = {
          emp_id: selectedEmployee.emp_id,
          pay_head_name: item.pay_head_name,
          pay_head_type: item.pay_head_type,
          amount: item.is_percentage ? 0 : parseFloat(item.amount),
          is_percentage: item.is_percentage,
          percentage: item.is_percentage ? parseFloat(item.percentage) : null,
          effective_from: salaryEffectiveFrom
        }
        
        return fetch('/api/salary-structure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
      })

      await Promise.all(promises)
      setShowSalaryEditModal(false)
      toast.success('Salary structure saved successfully!')
    } catch (err) {
      console.error('Error saving salary structure:', err)
      toast.error('Error saving salary structure')
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Employee Management</h1>
        <button onClick={() => navigate('/setup/employees')} className="btn btn-primary">
          <Plus size={18} />
          Add Employee
        </button>
      </div>

      <div className="filters-row">
        <select value={filterGroup} onChange={(e) => { setFilterGroup(e.target.value); setFilterSubCompany(''); setFilterBranch('') }}>
          <option value="">All Group Companies</option>
          {groups.filter(g => g.is_active !== false).map(g => (
            <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
          ))}
        </select>
        <select value={filterSubCompany} onChange={(e) => {
          const scid = e.target.value
          setFilterSubCompany(scid)
          setFilterBranch('')
          if (scid) {
            const sub = subCompanies.find(sc => sc.s_cmp_id === scid)
            if (sub?.g_cid) setFilterGroup(sub.g_cid)
          }
        }}>
          <option value="">All Sub Companies</option>
          {subCompanies
            .filter(sc => (!filterGroup || sc.g_cid === filterGroup) && sc.is_active !== false)
            .map(sc => (
              <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
            ))}
        </select>
        <select value={filterBranch} onChange={(e) => {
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
        }}>
          <option value="">All Branches</option>
          {branches
            .filter(b => (!filterSubCompany || b.s_cid === filterSubCompany) && b.is_active !== false)
            .map(b => (
              <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>
            ))}
        </select>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Employee ID</th>
              <th>PAN</th>
              <th>Aadhar</th>
              <th>DOJ</th>
              <th>Company</th>
              <th>Mobile</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {employees.map(emp => (
              <tr key={emp.emp_id}>
                <td>{emp.emp_id}</td>
                <td>{emp.pan}</td>
                <td>{emp.aadhar_no}</td>
                <td>{emp.doj ? new Date(emp.doj).toLocaleDateString() : 'N/A'}</td>
                <td>{emp.subCompany?.s_company_name || 'N/A'}</td>
                <td>{emp.mobile}</td>
                <td>
                  <div className="table-actions">
                    <button 
                      className="btn-icon" 
                      onClick={() => editEmployee(emp)}
                      title="Edit Employee"
                    >
                      <Edit size={16} />
                    </button>
                    <button 
                      className="btn-icon" 
                      onClick={() => editSalaryStructure(emp.emp_id)}
                      title="Edit Salary"
                    >
                      <DollarSign size={16} />
                    </button>
                    <button
                      className="btn-icon"
                      onClick={() => openMethodHistory(emp)}
                      title="Payroll Method History"
                    >
                      <Clock size={16} />
                    </button>
                    <button 
                      className="btn-icon btn-icon-danger" 
                      onClick={() => deleteEmployee(emp.emp_id)}
                      title="Delete Employee"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {employees.length === 0 && (
          <div className="empty-state">
            <p>No employees found. Complete the setup wizard to add employees.</p>
            <button onClick={() => navigate('/setup/company')} className="btn btn-primary">
              Go to Setup
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmDelete !== null}
        title="Delete Employee"
        message="Are you sure you want to delete this employee? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      {showEditModal && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-content large-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Employee - {editFormData.emp_id}</h2>
              <button className="close-btn" onClick={() => setShowEditModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleEditSubmit} className="employee-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>PAN Number</label>
                    <input name="pan" value={editFormData.pan} onChange={handleEditChange} disabled />
                  </div>
                  <div className="form-group">
                    <label>Aadhar Number</label>
                    <input name="aadhar_no" value={editFormData.aadhar_no} onChange={handleEditChange} disabled />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Date of Birth</label>
                    <input name="dob" type="date" value={editFormData.dob} onChange={handleEditChange} />
                  </div>
                  <div className="form-group">
                    <label>Sub Company</label>
                    <select name="s_cid" value={editFormData.s_cid} onChange={handleEditChange}>
                      <option value="">Select Sub Company</option>
                      {subCompanies.filter(sc => sc.is_active !== false).map(sc => (
                        <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Branch</label>
                    <select name="brn_id" value={editFormData.brn_id} onChange={handleEditChange}>
                      <option value="">Select Branch</option>
                      {branches.filter(b => b.is_active !== false).map(b => (
                        <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Date of Joining</label>
                    <input name="doj" type="date" value={editFormData.doj} onChange={handleEditChange} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Payroll Start Date</label>
                    <input name="payroll_start_date" type="date" value={editFormData.payroll_start_date} onChange={handleEditChange} />
                  </div>
                  <div className="form-group">
                    <label>Calculation Method</label>
                    <select name="calculation_method" value={editFormData.calculation_method} onChange={handleEditChange}>
                      <option value="Daily">Daily</option>
                      <option value="Monthly">Monthly</option>
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Method Effective From <span style={{fontWeight:400,color:'#64748b'}}>(required if changing method)</span></label>
                    <input name="method_effective_from" type="date" value={editFormData.method_effective_from || ''} onChange={handleEditChange} />
                  </div>
                  <div className="form-group">
                    <label>Annual CTC <span style={{fontWeight:400,color:'#64748b'}}>(optional cap)</span></label>
                    <input name="annual_ctc" type="number" step="1" min="0" placeholder="e.g. 600000" value={editFormData.annual_ctc || ''} onChange={handleEditChange} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Department</label>
                    <select name="dept_id" value={editFormData.dept_id} onChange={handleEditChange}>
                      <option value="">Select Department</option>
                      {departments.filter(d => d.is_active !== false).map(d => (
                        <option key={d.dept_id} value={d.dept_id}>{d.dept_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Designation</label>
                    <select name="desig_id" value={editFormData.desig_id} onChange={handleEditChange}>
                      <option value="">Select Designation</option>
                      {designations.filter(d => d.is_active !== false).map(d => (
                        <option key={d.desig_id} value={d.desig_id}>{d.desig_name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Shift</label>
                    <select name="shift_id" value={editFormData.shift_id} onChange={handleEditChange}>
                      <option value="">Select Shift</option>
                      {shifts.filter(s => s.is_active !== false).map(s => (
                        <option key={s.shift_id} value={s.shift_id}>{s.shift_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Mobile</label>
                    <input name="mobile" value={editFormData.mobile} onChange={handleEditChange} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Emergency Contact</label>
                    <input name="emergency_contact" value={editFormData.emergency_contact} onChange={handleEditChange} />
                  </div>
                  <div className="form-group">
                    <label>Bank Name</label>
                    <input name="bank_name" value={editFormData.bank_name} onChange={handleEditChange} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Account Number</label>
                    <input name="account_number" value={editFormData.account_number} onChange={handleEditChange} />
                  </div>
                  <div className="form-group">
                    <label>IFSC Code</label>
                    <input name="ifsc" value={editFormData.ifsc} onChange={handleEditChange} />
                  </div>
                </div>

                <div className="modal-footer">
                  <button type="button" onClick={() => setShowEditModal(false)} className="btn btn-secondary">Cancel</button>
                  <button type="submit" className="btn btn-primary">Update Employee</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {showMethodModal && methodHistoryEmp && (
        <div className="modal-overlay" onClick={() => setShowMethodModal(false)}>
          <div className="modal-content large-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Payroll Method History — {methodHistoryEmp.emp_id}</h2>
              <button className="close-btn" onClick={() => setShowMethodModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <table className="data-table" style={{marginBottom:'24px'}}>
                <thead>
                  <tr>
                    <th>Method</th>
                    <th>Effective From</th>
                    <th>Effective To</th>
                  </tr>
                </thead>
                <tbody>
                  {methodHistory.length === 0 ? (
                    <tr><td colSpan={3} style={{textAlign:'center',color:'#94a3b8'}}>No history found</td></tr>
                  ) : methodHistory.map(m => (
                    <tr key={m.method_id}>
                      <td>{m.calculation_method}</td>
                      <td>{m.effective_from ? new Date(m.effective_from).toLocaleDateString() : '—'}</td>
                      <td>{m.effective_to ? new Date(m.effective_to).toLocaleDateString() : 'Current'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{borderTop:'1px solid #e2e8f0',paddingTop:'16px'}}>
                <h4 style={{marginBottom:'12px'}}>Add New Method Entry</h4>
                <div className="form-row">
                  <div className="form-group">
                    <label>Calculation Method *</label>
                    <select
                      value={newMethodForm.calculation_method}
                      onChange={e => setNewMethodForm(p => ({ ...p, calculation_method: e.target.value }))}
                    >
                      <option value="Daily">Daily</option>
                      <option value="Monthly">Monthly</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Effective From *</label>
                    <input
                      type="date"
                      value={newMethodForm.effective_from}
                      onChange={e => setNewMethodForm(p => ({ ...p, effective_from: e.target.value }))}
                    />
                  </div>
                </div>
                <button className="btn btn-primary" onClick={handleAddMethod}>Add Method Entry</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSalaryEditModal && (
        <div className="modal-overlay">
          <div className="modal-content salary-modal">
            <div className="modal-header">
              <h2>Edit Salary Structure</h2>
              <p>Employee: {selectedEmployee?.emp_id} | PAN: {selectedEmployee?.pan}</p>
              <div style={{display:'flex',alignItems:'center',gap:'12px',marginTop:'8px',flexWrap:'wrap'}}>
                <label style={{fontWeight:500,fontSize:'0.9rem'}}>Effective From *</label>
                <input
                  type="date"
                  value={salaryEffectiveFrom}
                  onChange={e => setSalaryEffectiveFrom(e.target.value)}
                  required
                  style={{border:'1px solid #d1d5db',borderRadius:'6px',padding:'4px 8px',fontSize:'0.9rem'}}
                />
                <button
                  type="button"
                  onClick={() => setShowSalaryHistory(v => !v)}
                  className="btn btn-secondary"
                  style={{fontSize:'0.8rem',padding:'4px 10px'}}
                >
                  {showSalaryHistory ? 'Hide History' : 'View History'}
                </button>
              </div>
              {showSalaryHistory && (
                <div style={{marginTop:'10px',maxHeight:'200px',overflowY:'auto',background:'#f8fafc',borderRadius:'8px',border:'1px solid #e2e8f0',padding:'8px'}}>
                  {Object.keys(salaryHistory).length === 0 ? (
                    <p style={{color:'#6b7280',fontSize:'0.85rem'}}>No history found.</p>
                  ) : Object.entries(salaryHistory).map(([date, rows]) => (
                    <div key={date} style={{marginBottom:'8px'}}>
                      <div style={{fontWeight:600,fontSize:'0.85rem',color:'#374151',marginBottom:'4px'}}>w.e.f. {date}</div>
                      <table style={{width:'100%',fontSize:'0.8rem',borderCollapse:'collapse'}}>
                        <tbody>
                          {rows.map(r => (
                            <tr key={r.structure_id}>
                              <td style={{padding:'2px 6px'}}>{r.pay_head_name}</td>
                              <td style={{padding:'2px 6px'}}>{r.pay_head_type}</td>
                              <td style={{padding:'2px 6px'}}>{r.is_percentage ? `${r.percentage}%` : `₹${r.amount}`}</td>
                              <td style={{padding:'2px 6px',color:'#6b7280'}}>{r.effective_to ? `→ ${r.effective_to.split('T')[0]}` : '(current)'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}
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

            {payrollRules.length > 0 && (
              <div style={{marginTop:'16px',padding:'12px',background:'#f8fafc',borderRadius:'8px',border:'1px solid #e2e8f0'}}>
                <div style={{fontWeight:600,marginBottom:'8px',fontSize:'0.9rem'}}>Applicable Payroll Rules</div>
                <table style={{width:'100%',fontSize:'0.85rem',borderCollapse:'collapse'}}>
                  <thead>
                    <tr style={{background:'#f1f5f9'}}>
                      <th style={{padding:'4px 8px',textAlign:'left'}}>Rule</th>
                      <th style={{padding:'4px 8px',textAlign:'left'}}>Expression</th>
                      <th style={{padding:'4px 8px',textAlign:'left'}}>Applies To</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payrollRules.map(r => (
                      <tr key={r.payroll_rule_id}>
                        <td style={{padding:'4px 8px'}}>{r.rule_name}</td>
                        <td style={{padding:'4px 8px',fontFamily:'monospace'}}>{r.expression_text}</td>
                        <td style={{padding:'4px 8px'}}>{r.targetPayHead?.head_name || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="modal-footer">
              <button onClick={() => setShowSalaryEditModal(false)} className="btn btn-secondary">Cancel</button>
              <button onClick={handleSalarySubmit} className="btn btn-primary">Save Salary Structure</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
