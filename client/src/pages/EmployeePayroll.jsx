import React, { useState, useEffect } from 'react'
import { Users, Calendar, AlertTriangle, Search, ChevronDown } from 'lucide-react'
import { useToast } from '../components/Toast'

export default function EmployeePayroll() {
  const toast = useToast()
  const [employees, setEmployees] = useState([])
  const [payrollMethods, setPayrollMethods] = useState([])
  const [selectedEmployee, setSelectedEmployee] = useState(null)
  const [employeePayrollInfo, setEmployeePayrollInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  
  // Filters
  const [groups, setGroups] = useState([])
  const [subCompanies, setSubCompanies] = useState([])
  const [filterGroup, setFilterGroup] = useState('')
  const [filterSubCompany, setFilterSubCompany] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  
  // Change method modal
  const [showChangeMethodModal, setShowChangeMethodModal] = useState(false)
  const [newMethodId, setNewMethodId] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [showMidMonthWarning, setShowMidMonthWarning] = useState(false)

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('screenFilters') || '{}')
    setFilterGroup(saved.g_cid || '')
    setFilterSubCompany(saved.s_cid || '')
    fetchInitialData()
  }, [])

  const fetchInitialData = async () => {
    try {
      const [groupData, subData, methodsData] = await Promise.all([
        fetch('/api/group-companies').then(r => r.json()),
        fetch('/api/sub-companies').then(r => r.json()),
        fetch('/api/payroll-methods?active=true').then(r => r.json())
      ])
      setGroups(Array.isArray(groupData) ? groupData : [])
      setSubCompanies(Array.isArray(subData) ? subData : [])
      setPayrollMethods(Array.isArray(methodsData) ? methodsData : [])
    } catch (err) {
      console.error('Error fetching initial data:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchEmployees = async () => {
    try {
      const params = new URLSearchParams()
      if (filterGroup) params.append('g_cid', filterGroup)
      if (filterSubCompany) params.append('s_cid', filterSubCompany)
      if (searchQuery) params.append('search', searchQuery)
      
      const res = await fetch(`/api/employees?${params.toString()}`)
      const data = await res.json()
      setEmployees(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching employees:', err)
    }
  }

  useEffect(() => {
    fetchEmployees()
  }, [filterGroup, filterSubCompany, searchQuery])

  const fetchEmployeePayrollInfo = async (empId) => {
    try {
      const [empData, methodHistory] = await Promise.all([
        fetch(`/api/employees/${empId}`).then(r => r.json()),
        fetch(`/api/employees/${empId}/payroll-methods`).then(r => r.json())
      ])
      
      setEmployeePayrollInfo({
        employee: empData,
        methodHistory: Array.isArray(methodHistory) ? methodHistory : []
      })
    } catch {
      toast.error('Failed to load payroll info')
    }
  }

  const handleSelectEmployee = (emp) => {
    setSelectedEmployee(emp)
    fetchEmployeePayrollInfo(emp.emp_id)
    setShowChangeMethodModal(false)
    setNewMethodId('')
    setEffectiveFrom('')
  }

  const handleOpenChangeMethod = () => {
    if (!selectedEmployee) return
    
    // Check if current date is mid-month (between 1st and 25th)
    const today = new Date()
    const dayOfMonth = today.getDate()
    if (dayOfMonth >= 1 && dayOfMonth <= 25) {
      setShowMidMonthWarning(true)
    } else {
      setShowMidMonthWarning(false)
    }
    
    setShowChangeMethodModal(true)
  }

  const handleChangeMethod = async () => {
    if (!selectedEmployee || !newMethodId || !effectiveFrom) {
      toast.error('Please select a method and effective date')
      return
    }

    try {
      const res = await fetch(`/api/employees/${selectedEmployee.emp_id}/payroll-methods`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method_id: parseInt(newMethodId),
          effective_from: effectiveFrom
        })
      })

      if (res.ok) {
        const result = await res.json()
        setEmployeePayrollInfo(prev => ({
          ...prev,
          methodHistory: Array.isArray(result) ? result : [...prev.methodHistory, result]
        }))
        toast.success('Payroll method changed successfully')
        setShowChangeMethodModal(false)
        setNewMethodId('')
        setEffectiveFrom('')
        setShowMidMonthWarning(false)
      } else {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || 'Failed to change payroll method')
      }
    } catch {
      toast.error('Error changing payroll method')
    }
  }

  const getCurrentMethod = () => {
    if (!employeePayrollInfo?.methodHistory?.length) return null
    
    // Get the current method (effective_to is null)
    const currentMethod = employeePayrollInfo.methodHistory.find(m => !m.effective_to)
    return currentMethod
  }

  const formatDate = (date) => {
    if (!date) return '—'
    return new Date(date).toLocaleDateString()
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount || 0)
  }

  const activeMethods = payrollMethods.filter(m => m.is_active !== false)

  if (loading) {
    return (
      <div className="page-container">
        <div className="page-header">
          <h1>Employee Payroll</h1>
        </div>
        <div className="loading-state">Loading...</div>
      </div>
    )
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Employee Payroll</h1>
          <p>View and manage payroll method assignments for employees</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '400px 1fr', gap: '1.5rem', alignItems: 'start' }}>
        {/* Employee List */}
        <div style={{ background: 'white', borderRadius: '0.75rem', border: '1px solid #e5e7eb', overflow: 'hidden' }}>
          <div style={{ padding: '1rem', borderBottom: '1px solid #e5e7eb', background: '#f9fafb' }}>
            <h3 style={{ marginBottom: '0.75rem', fontSize: '1rem', color: '#374151' }}>Select Employee</h3>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              <input
                type="text"
                placeholder="Search by ID or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.75rem 0.5rem 2.25rem', border: '1px solid #e5e7eb', borderRadius: '0.5rem', fontSize: '0.875rem' }}
              />
            </div>
          </div>
          
          {/* Filters */}
          <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e5e7eb' }}>
            <select
              value={filterGroup}
              onChange={(e) => { setFilterGroup(e.target.value); setFilterSubCompany('') }}
              style={{ width: '100%', padding: '0.5rem', border: '1px solid #e5e7eb', borderRadius: '0.5rem', fontSize: '0.875rem', marginBottom: '0.5rem' }}
            >
              <option value="">All Group Companies</option>
              {groups.filter(g => g.is_active !== false).map(g => (
                <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
              ))}
            </select>
            <select
              value={filterSubCompany}
              onChange={(e) => setFilterSubCompany(e.target.value)}
              style={{ width: '100%', padding: '0.5rem', border: '1px solid #e5e7eb', borderRadius: '0.5rem', fontSize: '0.875rem' }}
            >
              <option value="">All Sub Companies</option>
              {subCompanies
                .filter(sc => (!filterGroup || sc.g_cid === filterGroup) && sc.is_active !== false)
                .map(sc => (
                  <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
                ))}
            </select>
          </div>
          
          {/* Employee List */}
          <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
            {employees.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#6b7280' }}>
                No employees found
              </div>
            ) : (
              employees.map(emp => (
                <div
                  key={emp.emp_id}
                  onClick={() => handleSelectEmployee(emp)}
                  style={{
                    padding: '0.75rem 1rem',
                    borderBottom: '1px solid #f3f4f6',
                    cursor: 'pointer',
                    background: selectedEmployee?.emp_id === emp.emp_id ? '#eff6ff' : 'white',
                    borderLeft: selectedEmployee?.emp_id === emp.emp_id ? '3px solid #3b82f6' : '3px solid transparent'
                  }}
                >
                  <div style={{ fontWeight: 500, fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                    {emp.pan || emp.emp_id}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                    {emp.subCompany?.s_company_name || 'No company'} • DOJ: {formatDate(emp.doj)}
                  </div>
                  {emp.calculation_method && (
                    <div style={{ fontSize: '0.75rem', marginTop: '0.25rem' }}>
                      <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>
                        {emp.calculation_method}
                      </span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Payroll Info Panel */}
        <div style={{ background: 'white', borderRadius: '0.75rem', border: '1px solid #e5e7eb', padding: '1.5rem' }}>
          {!selectedEmployee ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
              <Users size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
              <p>Select an employee to view their payroll details</p>
            </div>
          ) : !employeePayrollInfo ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#6b7280' }}>
              Loading...
            </div>
          ) : (
            <div>
              {/* Employee Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid #e5e7eb' }}>
                <div>
                  <h2 style={{ fontSize: '1.25rem', marginBottom: '0.25rem' }}>
                    {employeePayrollInfo.employee?.pan || employeePayrollInfo.employee?.emp_id}
                  </h2>
                  <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>
                    Joined: {formatDate(employeePayrollInfo.employee?.doj)} • 
                    Company: {employeePayrollInfo.employee?.subCompany?.s_company_name || 'N/A'}
                  </p>
                </div>
                <button onClick={handleOpenChangeMethod} className="btn btn-secondary btn-sm">
                  Change Method
                </button>
              </div>

              {/* Current Method Info */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', color: '#374151' }}>
                  Current Payroll Method
                </h3>
                
                {getCurrentMethod() ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <div style={{ padding: '1rem', background: '#eff6ff', borderRadius: '0.5rem', border: '1px solid #bfdbfe' }}>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280', marginBottom: '0.25rem' }}>Method Name</div>
                      <div style={{ fontSize: '1rem', fontWeight: 600 }}>{getCurrentMethod().payrollMethod?.method_name || 'N/A'}</div>
                    </div>
                    <div style={{ padding: '1rem', background: '#f0fdf4', borderRadius: '0.5rem', border: '1px solid #bbf7d0' }}>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280', marginBottom: '0.25rem' }}>Calculation Type</div>
                      <div style={{ fontSize: '1rem', fontWeight: 600 }}>{getCurrentMethod().payrollMethod?.method_type || 'N/A'}</div>
                    </div>
                    <div style={{ padding: '1rem', background: '#fef3c7', borderRadius: '0.5rem', border: '1px solid #fde68a' }}>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280', marginBottom: '0.25rem' }}>Effective From</div>
                      <div style={{ fontSize: '1rem', fontWeight: 600 }}>{formatDate(getCurrentMethod().effective_from)}</div>
                    </div>
                    <div style={{ padding: '1rem', background: '#f3f4f6', borderRadius: '0.5rem', border: '1px solid #e5e7eb' }}>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280', marginBottom: '0.25rem' }}>Annual CTC</div>
                      <div style={{ fontSize: '1rem', fontWeight: 600 }}>{formatCurrency(employeePayrollInfo.employee?.annual_ctc)}</div>
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: '1.5rem', textAlign: 'center', background: '#fef2f2', borderRadius: '0.5rem', border: '1px solid #fecaca' }}>
                    <p style={{ color: '#991b1b', marginBottom: '0.5rem' }}>No payroll method assigned</p>
                    <button onClick={handleOpenChangeMethod} className="btn btn-primary btn-sm">
                      Assign Method
                    </button>
                  </div>
                )}
              </div>

              {/* Method History */}
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', color: '#374151' }}>
                  <Calendar size={16} style={{ display: 'inline', marginRight: '0.5rem', verticalAlign: 'middle' }} />
                  Payroll Method History
                </h3>
                
                {employeePayrollInfo.methodHistory.length === 0 ? (
                  <div style={{ padding: '1.5rem', textAlign: 'center', color: '#6b7280', background: '#f9fafb', borderRadius: '0.5rem' }}>
                    No method history found
                  </div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        <th style={{ padding: '0.75rem', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontWeight: 600, color: '#6b7280' }}>Method</th>
                        <th style={{ padding: '0.75rem', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontWeight: 600, color: '#6b7280' }}>Type</th>
                        <th style={{ padding: '0.75rem', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontWeight: 600, color: '#6b7280' }}>Effective From</th>
                        <th style={{ padding: '0.75rem', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontWeight: 600, color: '#6b7280' }}>Effective To</th>
                        <th style={{ padding: '0.75rem', textAlign: 'left', borderBottom: '1px solid #e5e7eb', fontWeight: 600, color: '#6b7280' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employeePayrollInfo.methodHistory.map((method, index) => (
                        <tr key={method.method_id || index} style={{ borderBottom: '1px solid #f3f4f6' }}>
                          <td style={{ padding: '0.75rem', fontWeight: 500 }}>
                            {method.payrollMethod?.method_name || method.calculation_method || 'N/A'}
                          </td>
                          <td style={{ padding: '0.75rem' }}>
                            <span className={`badge ${method.payrollMethod?.method_type === 'Percentage' ? 'badge-success' : 'badge-info'}`}>
                              {method.payrollMethod?.method_type || '—'}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem' }}>{formatDate(method.effective_from)}</td>
                          <td style={{ padding: '0.75rem' }}>
                            {method.effective_to ? formatDate(method.effective_to) : <span style={{ color: '#10b981', fontWeight: 500 }}>Current</span>}
                          </td>
                          <td style={{ padding: '0.75rem' }}>
                            {method.effective_to ? (
                              <span className="badge badge-gray">Historical</span>
                            ) : (
                              <span className="badge badge-success">Active</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Change Method Modal */}
      {showChangeMethodModal && (
        <div className="modal-overlay" onClick={() => setShowChangeMethodModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Change Payroll Method</h2>
              <button className="close-btn" onClick={() => setShowChangeMethodModal(false)}>×</button>
            </div>
            <div className="modal-body">
              {/* Mid-month Warning */}
              {showMidMonthWarning && (
                <div style={{ display: 'flex', gap: '0.75rem', padding: '1rem', background: '#fffbeb', borderRadius: '0.5rem', border: '1px solid #fde68a', marginBottom: '1.5rem' }}>
                  <AlertTriangle size={20} style={{ color: '#d97706', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 600, color: '#92400e', marginBottom: '0.25rem' }}>Warning: Mid-Month Change</div>
                    <div style={{ fontSize: '0.875rem', color: '#92400e' }}>
                      You are about to change the payroll method mid-month. This may affect the current month's calculations. 
                      Consider waiting until next month for a cleaner transition.
                    </div>
                  </div>
                </div>
              )}

              {/* Employee Info */}
              <div style={{ padding: '1rem', background: '#f9fafb', borderRadius: '0.5rem', marginBottom: '1.5rem' }}>
                <div style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '0.25rem' }}>Employee</div>
                <div style={{ fontWeight: 600 }}>{selectedEmployee?.pan || selectedEmployee?.emp_id}</div>
                {getCurrentMethod() && (
                  <div style={{ fontSize: '0.875rem', marginTop: '0.5rem', color: '#6b7280' }}>
                    Current Method: <strong>{getCurrentMethod().payrollMethod?.method_name}</strong> 
                    {' (since '}{formatDate(getCurrentMethod().effective_from)}{')'}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label>Select New Method *</label>
                <select
                  value={newMethodId}
                  onChange={(e) => setNewMethodId(e.target.value)}
                  required
                >
                  <option value="">Select a method...</option>
                  {activeMethods.map(method => (
                    <option key={method.method_id} value={method.method_id}>
                      {method.method_name} ({method.method_type}) — WEF: {formatDate(method.wef_date)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Effective From *</label>
                <input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  required
                />
                <span style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '0.25rem', display: 'block' }}>
                  The current method's effective_to will be set to the day before this date.
                </span>
              </div>
            </div>

            <div className="modal-footer">
              <button onClick={() => setShowChangeMethodModal(false)} className="btn btn-secondary">Cancel</button>
              <button onClick={handleChangeMethod} className="btn btn-primary">
                {showMidMonthWarning ? 'Change Anyway' : 'Change Method'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}