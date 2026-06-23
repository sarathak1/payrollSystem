import React, { useState, useEffect } from 'react'
import { Users, Calendar, AlertTriangle, Search } from 'lucide-react'
import { useToast } from '../components/Toast'

export default function EmployeePayroll() {
  const toast = useToast()
  const [employees, setEmployees] = useState([])
  const [payrollMethods, setPayrollMethods] = useState([])
  const [selectedEmployee, setSelectedEmployee] = useState(null)
  const [employeePayrollInfo, setEmployeePayrollInfo] = useState(null)
  const [loading, setLoading] = useState(true)

  const [groups, setGroups] = useState([])
  const [subCompanies, setSubCompanies] = useState([])
  const [filterGroup, setFilterGroup] = useState('')
  const [filterSubCompany, setFilterSubCompany] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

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
    const today = new Date()
    const dayOfMonth = today.getDate()
    setShowMidMonthWarning(dayOfMonth >= 1 && dayOfMonth <= 25)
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
    return employeePayrollInfo.methodHistory.find(m => !m.effective_to)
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

  // Shared styles
  const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
  const selectClass = `${inputClass} select-arrow appearance-none cursor-pointer`
  const labelClass = 'block mb-2 text-sm font-medium text-gray-700'
  const formGroupClass = 'mb-5'
  const btnBase = 'inline-flex items-center justify-center gap-2 rounded-lg text-[0.9375rem] font-medium border cursor-pointer transition-colors duration-150 whitespace-nowrap'
  const btnPrimary = `${btnBase} px-5 py-3 bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700`
  const btnSecondary = `${btnBase} px-5 py-3 bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400`
  const btnSm = 'px-3 py-2 text-sm'

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto">
        <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
          <h1 className="text-gray-900 mb-0">Employee Payroll</h1>
        </div>
        <div className="text-center py-12 text-gray-500">Loading...</div>
      </div>
    )
  }

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <div>
          <h1 className="text-gray-900 mb-0">Employee Payroll</h1>
          <p className="text-gray-600 text-[0.9375rem]">View and manage payroll method assignments for employees</p>
        </div>
      </div>

      <div className="grid grid-cols-[400px_1fr] gap-6 items-start">
        {/* Employee List */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <h3 className="mb-3 text-base text-gray-700">Select Employee</h3>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search by ID or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Filters */}
          <div className="p-3 border-b border-gray-200">
            <select
              value={filterGroup}
              onChange={(e) => { setFilterGroup(e.target.value); setFilterSubCompany('') }}
              className={`${selectClass} text-sm mb-2 py-2`}
            >
              <option value="">All Group Companies</option>
              {groups.filter(g => g.is_active !== false).map(g => (
                <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
              ))}
            </select>
            <select
              value={filterSubCompany}
              onChange={(e) => setFilterSubCompany(e.target.value)}
              className={`${selectClass} text-sm py-2`}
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
          <div className="max-h-[500px] overflow-y-auto">
            {employees.length === 0 ? (
              <div className="p-8 text-center text-gray-500">No employees found</div>
            ) : (
              employees.map(emp => (
                <div
                  key={emp.emp_id}
                  onClick={() => handleSelectEmployee(emp)}
                  className={`px-4 py-3 border-b border-gray-100 cursor-pointer ${
                    selectedEmployee?.emp_id === emp.emp_id
                      ? 'bg-blue-50 border-l-[3px] border-l-blue-500'
                      : 'bg-white border-l-[3px] border-l-transparent hover:bg-gray-50'
                  }`}
                >
                  <div className="font-medium text-sm mb-1">{emp.pan || emp.emp_id}</div>
                  <div className="text-xs text-gray-500">
                    {emp.subCompany?.s_company_name || 'No company'} • DOJ: {formatDate(emp.doj)}
                  </div>
                  {emp.calculation_method && (
                    <div className="text-xs mt-1">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wider bg-blue-50 text-blue-600">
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
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          {!selectedEmployee ? (
            <div className="text-center p-12 text-gray-500">
              <Users size={48} className="mb-4 opacity-50 mx-auto" />
              <p>Select an employee to view their payroll details</p>
            </div>
          ) : !employeePayrollInfo ? (
            <div className="text-center p-12 text-gray-500">Loading...</div>
          ) : (
            <div>
              <div className="flex justify-between items-start mb-6 pb-4 border-b border-gray-200">
                <div>
                  <h2 className="text-xl mb-1">
                    {employeePayrollInfo.employee?.pan || employeePayrollInfo.employee?.emp_id}
                  </h2>
                  <p className="text-gray-500 text-sm">
                    Joined: {formatDate(employeePayrollInfo.employee?.doj)} •
                    Company: {employeePayrollInfo.employee?.subCompany?.s_company_name || 'N/A'}
                  </p>
                </div>
                <button onClick={handleOpenChangeMethod} className={`${btnSecondary} ${btnSm}`}>
                  Change Method
                </button>
              </div>

              <div className="mb-6">
                <h3 className="text-base font-semibold mb-4 text-gray-700">Current Payroll Method</h3>

                {getCurrentMethod() ? (
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                      <div className="text-xs text-gray-500 mb-1">Method Name</div>
                      <div className="text-base font-semibold">{getCurrentMethod().payrollMethod?.method_name || 'N/A'}</div>
                    </div>
                    <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                      <div className="text-xs text-gray-500 mb-1">Calculation Type</div>
                      <div className="text-base font-semibold">{getCurrentMethod().payrollMethod?.method_type || 'N/A'}</div>
                    </div>
                    <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                      <div className="text-xs text-gray-500 mb-1">Effective From</div>
                      <div className="text-base font-semibold">{formatDate(getCurrentMethod().effective_from)}</div>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="text-xs text-gray-500 mb-1">Annual CTC</div>
                      <div className="text-base font-semibold">{formatCurrency(employeePayrollInfo.employee?.annual_ctc)}</div>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center bg-red-50 rounded-lg border border-red-200">
                    <p className="text-red-800 mb-2">No payroll method assigned</p>
                    <button onClick={handleOpenChangeMethod} className={`${btnPrimary} ${btnSm}`}>
                      Assign Method
                    </button>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-base font-semibold mb-4 text-gray-700">
                  <Calendar size={16} className="inline mr-2 align-middle" />
                  Payroll Method History
                </h3>

                {employeePayrollInfo.methodHistory.length === 0 ? (
                  <div className="p-6 text-center text-gray-500 bg-gray-50 rounded-lg">
                    No method history found
                  </div>
                ) : (
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="px-3 py-3 text-left font-semibold text-gray-500 border-b border-gray-200">Method</th>
                        <th className="px-3 py-3 text-left font-semibold text-gray-500 border-b border-gray-200">Type</th>
                        <th className="px-3 py-3 text-left font-semibold text-gray-500 border-b border-gray-200">Effective From</th>
                        <th className="px-3 py-3 text-left font-semibold text-gray-500 border-b border-gray-200">Effective To</th>
                        <th className="px-3 py-3 text-left font-semibold text-gray-500 border-b border-gray-200">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employeePayrollInfo.methodHistory.map((method, index) => (
                        <tr key={method.method_id || index} className="border-b border-gray-100 last:border-b-0">
                          <td className="px-3 py-3 font-medium">
                            {method.payrollMethod?.method_name || method.calculation_method || 'N/A'}
                          </td>
                          <td className="px-3 py-3">
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wider ${
                              method.payrollMethod?.method_type === 'Percentage' ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-600'
                            }`}>
                              {method.payrollMethod?.method_type || '—'}
                            </span>
                          </td>
                          <td className="px-3 py-3">{formatDate(method.effective_from)}</td>
                          <td className="px-3 py-3">
                            {method.effective_to ? formatDate(method.effective_to) : <span className="text-green-500 font-medium">Current</span>}
                          </td>
                          <td className="px-3 py-3">
                            {method.effective_to ? (
                              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wider bg-gray-100 text-gray-700">Historical</span>
                            ) : (
                              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wider bg-green-50 text-green-700">Active</span>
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
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[1000] p-6 animate-[fadeIn_0.2s_ease-out]" onClick={() => setShowChangeMethodModal(false)}>
          <div className="bg-white rounded-xl shadow-xl max-w-[600px] w-full max-h-[90vh] overflow-y-auto animate-[scaleIn_0.2s_ease-out]" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-gray-200">
              <h2 className="m-0 text-gray-900">Change Payroll Method</h2>
            </div>
            <div className="p-6">
              {showMidMonthWarning && (
                <div className="flex gap-3 p-4 bg-amber-50 rounded-lg border border-amber-200 mb-6">
                  <AlertTriangle size={20} className="text-amber-600 flex-shrink-0" />
                  <div>
                    <div className="font-semibold text-amber-800 mb-1">Warning: Mid-Month Change</div>
                    <div className="text-sm text-amber-800">
                      You are about to change the payroll method mid-month. This may affect the current month's calculations.
                      Consider waiting until next month for a cleaner transition.
                    </div>
                  </div>
                </div>
              )}

              <div className="p-4 bg-gray-50 rounded-lg mb-6">
                <div className="text-sm text-gray-500 mb-1">Employee</div>
                <div className="font-semibold">{selectedEmployee?.pan || selectedEmployee?.emp_id}</div>
                {getCurrentMethod() && (
                  <div className="text-sm mt-2 text-gray-500">
                    Current Method: <strong>{getCurrentMethod().payrollMethod?.method_name}</strong>
                    {' (since '}{formatDate(getCurrentMethod().effective_from)}{')'}
                  </div>
                )}
              </div>

              <div className={formGroupClass}>
                <label className={labelClass}>Select New Method *</label>
                <select value={newMethodId} onChange={(e) => setNewMethodId(e.target.value)} required className={selectClass}>
                  <option value="">Select a method...</option>
                  {activeMethods.map(method => (
                    <option key={method.method_id} value={method.method_id}>
                      {method.method_name} ({method.method_type}) — WEF: {formatDate(method.wef_date)}
                    </option>
                  ))}
                </select>
              </div>

              <div className={formGroupClass}>
                <label className={labelClass}>Effective From *</label>
                <input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  required
                  className={inputClass}
                />
                <span className="block mt-1 text-xs text-gray-500">
                  The current method's effective_to will be set to the day before this date.
                </span>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => setShowChangeMethodModal(false)} className={btnSecondary}>Cancel</button>
              <button onClick={handleChangeMethod} className={btnPrimary}>
                {showMidMonthWarning ? 'Change Anyway' : 'Change Method'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
