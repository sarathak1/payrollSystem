import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'

export default function Payroll() {
  const navigate = useNavigate()
  const toast = useToast()
  const [employees, setEmployees] = useState([])
  const [selectedEmp, setSelectedEmp] = useState('')
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year, setYear] = useState(new Date().getFullYear())
  const [payrollList, setPayrollList] = useState([])
  const [selectedPayroll, setSelectedPayroll] = useState(null)
  const [salaryStructure, setSalaryStructure] = useState([])
  const [showStructure, setShowStructure] = useState(false)
  const [groups, setGroups] = useState([])
  const [subCompanies, setSubCompanies] = useState([])
  const [branches, setBranches] = useState([])
  const [filterGroup, setFilterGroup] = useState('')
  const [filterSubCompany, setFilterSubCompany] = useState('')
  const [filterBranch, setFilterBranch] = useState('')

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('screenFilters') || '{}')
    setFilterGroup(saved.g_cid || '')
    setFilterSubCompany(saved.s_cid || '')
    setFilterBranch(saved.brn_id ? String(saved.brn_id) : '')
    fetchFilterData()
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
    fetchPayroll()
  }, [month, year, filterGroup, filterSubCompany, filterBranch])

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

  const fetchPayroll = async () => {
    try {
      const params = new URLSearchParams({ month, year })
      if (filterGroup) params.append('g_cid', filterGroup)
      if (filterSubCompany) params.append('s_cid', filterSubCompany)
      if (filterBranch) params.append('brn_id', filterBranch)
      const res = await fetch(`/api/payroll?${params.toString()}`)
      const data = await res.json()
      setPayrollList(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching payroll:', err)
    }
  }

  const fetchSalaryStructure = async (emp_id) => {
    try {
      const res = await fetch(`/api/salary-structure/${emp_id}`)
      const data = await res.json()
      setSalaryStructure(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching salary structure:', err)
    }
  }

  const handleCalculate = async () => {
    if (!selectedEmp) {
      toast.warning('Please select an employee')
      return
    }

    try {
      const res = await fetch('/api/payroll/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emp_id: selectedEmp, month, year })
      })

      if (res.ok) {
        const data = await res.json()
        setSelectedPayroll(data)
        fetchPayroll()
        toast.success('Payroll calculated successfully')
      } else {
        const error = await res.json()
        toast.error(`Error: ${error.error}`)
      }
    } catch (err) {
      toast.error(`Error calculating payroll: ${err.message}`)
    }
  }

  const handleApprove = async (payroll_id) => {
    try {
      const res = await fetch(`/api/payroll/${payroll_id}/approve`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved_by: 'ADMIN' })
      })

      if (res.ok) {
        fetchPayroll()
        toast.success('Payroll approved successfully')
      }
    } catch (err) {
      toast.error(`Error approving payroll: ${err.message}`)
    }
  }

  const handleUnapprove = async (payroll_id) => {
    try {
      const token = localStorage.getItem('authToken')
      const res = await fetch(`/api/payroll/${payroll_id}/unapprove`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      })

      if (res.ok) {
        fetchPayroll()
        toast.success('Payroll moved back to Draft')
      } else {
        const data = await res.json()
        toast.error(data.error || 'Failed to unapprove payroll')
      }
    } catch (err) {
      toast.error(`Error unapproving payroll: ${err.message}`)
    }
  }

  const handleViewStructure = async (emp_id) => {
    await fetchSalaryStructure(emp_id)
    setShowStructure(true)
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount)
  }

  // Shared select style
  const filterSelectClass =
    'w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 text-[0.9375rem] appearance-none cursor-pointer focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
  const filterSelectStyle = {
    backgroundImage:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236B7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E\")",
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 0.75rem center',
    paddingRight: '2rem'
  }
  const formInputClass =
    'w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
  const formLabelClass = 'block mb-2 text-sm font-medium text-gray-700'

  const btnBase =
    'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-[0.9375rem] font-medium border cursor-pointer transition-colors duration-150 whitespace-nowrap'
  const btnPrimary = `${btnBase} bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700`
  const btnSecondary = `${btnBase} bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400`
  const btnDanger = `${btnBase} bg-red-600 text-white border-red-600 hover:bg-red-700 hover:border-red-700`
  const btnSm = 'px-3 py-2 text-sm'

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <h1 className="text-gray-900 mb-0">Payroll Management</h1>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 mb-6">
        <select
          value={filterGroup}
          onChange={(e) => { setFilterGroup(e.target.value); setFilterSubCompany(''); setFilterBranch('') }}
          className={filterSelectClass}
          style={filterSelectStyle}
        >
          <option value="">All Group Companies</option>
          {groups.map(g => (
            <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
          ))}
        </select>
        <select
          value={filterSubCompany}
          onChange={(e) => { setFilterSubCompany(e.target.value); setFilterBranch('') }}
          className={filterSelectClass}
          style={filterSelectStyle}
        >
          <option value="">All Sub Companies</option>
          {subCompanies
            .filter(sc => !filterGroup || sc.g_cid === filterGroup)
            .map(sc => (
              <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
            ))}
        </select>
        <select
          value={filterBranch}
          onChange={(e) => setFilterBranch(e.target.value)}
          className={filterSelectClass}
          style={filterSelectStyle}
        >
          <option value="">All Branches</option>
          {branches
            .filter(b => !filterSubCompany || b.s_cid === filterSubCompany)
            .map(b => (
              <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>
            ))}
        </select>
      </div>

      <div className="grid grid-cols-[minmax(400px,1fr)_1.5fr] gap-6 items-start">
        {/* Calculate Payroll Section */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 sticky top-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-5">Calculate Payroll</h2>
          <div>
            <div className="mb-4">
              <label className={formLabelClass}>Employee *</label>
              <select
                value={selectedEmp}
                onChange={(e) => setSelectedEmp(e.target.value)}
                className={formInputClass}
                style={filterSelectStyle}
              >
                <option value="">Select Employee</option>
                {employees.map(emp => (
                  <option key={emp.emp_id} value={emp.emp_id}>
                    {emp.emp_id} - {emp.pan}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-4">
              <div className="mb-4">
                <label className={formLabelClass}>Month *</label>
                <select
                  value={month}
                  onChange={(e) => setMonth(parseInt(e.target.value))}
                  className={formInputClass}
                  style={filterSelectStyle}
                >
                  {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => (
                    <option key={m} value={m}>
                      {new Date(2024, m-1).toLocaleString('default', { month: 'long' })}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-4">
                <label className={formLabelClass}>Year *</label>
                <select
                  value={year}
                  onChange={(e) => setYear(parseInt(e.target.value))}
                  className={formInputClass}
                  style={filterSelectStyle}
                >
                  {[2024, 2025, 2026].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>

            <button onClick={handleCalculate} className={btnPrimary}>
              Calculate Payroll
            </button>
          </div>

          {/* Payroll Breakdown */}
          {selectedPayroll && (
            <div className="mt-6 pt-6 border-t border-gray-200">
              <h3 className="text-base font-semibold text-gray-900 mb-4">Payroll Breakdown</h3>
              {selectedPayroll.calculation_method && (
                <div className="flex gap-3 mb-3 flex-wrap">
                  <span className="bg-blue-50 text-blue-700 rounded-md px-2.5 py-1 text-[0.85rem] font-semibold">
                    Method: {selectedPayroll.calculation_method}
                  </span>
                  {selectedPayroll.ctc_capped && (
                    <span className="bg-amber-50 text-amber-700 rounded-md px-2.5 py-1 text-[0.85rem] font-semibold">
                      ⚠ CTC cap applied (Monthly CTC limit: ₹{Number(selectedPayroll.monthly_ctc_cap).toLocaleString('en-IN')})
                    </span>
                  )}
                  {selectedPayroll.annual_gross_projection != null && (
                    <span className="bg-green-50 text-green-700 rounded-md px-2.5 py-1 text-[0.85rem] font-semibold">
                      Annual Gross ≈ ₹{Number(selectedPayroll.annual_gross_projection).toLocaleString('en-IN')}
                    </span>
                  )}
                  {selectedPayroll.annual_net_projection != null && (
                    <span className="bg-green-50 text-green-700 rounded-md px-2.5 py-1 text-[0.85rem] font-semibold">
                      Annual Net ≈ ₹{Number(selectedPayroll.annual_net_projection).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              )}
              <div className="flex flex-col gap-4">
                <div className="bg-gray-50 p-4 rounded-md">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Attendance Summary</h4>
                  <BreakdownItem label="Days in Month" value={selectedPayroll.days_in_month} />
                  <BreakdownItem label="Days Present" value={selectedPayroll.days_present} />
                  <BreakdownItem label="Paid Leaves" value={selectedPayroll.paid_leaves} />
                  <BreakdownItem label="Sundays" value={selectedPayroll.sundays} />
                  <BreakdownItem label="Days Absent" value={selectedPayroll.days_absent} />
                </div>

                <div className="bg-gray-50 p-4 rounded-md">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Earnings</h4>
                  <BreakdownItem label="Basic Earned" value={formatCurrency(selectedPayroll.basic_earned)} />
                  <BreakdownItem label="HRA Earned" value={formatCurrency(selectedPayroll.hra_earned)} />
                  <BreakdownItem label="Other Earnings" value={formatCurrency(selectedPayroll.other_earnings)} />
                  <div className="flex justify-between py-2 text-sm text-gray-900 pt-3 mt-2 border-t-2 border-gray-300">
                    <span><strong>Gross Earnings:</strong></span>
                    <span><strong>{formatCurrency(selectedPayroll.gross_earnings)}</strong></span>
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded-md">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Deductions</h4>
                  <BreakdownItem label="PF Deduction" value={formatCurrency(selectedPayroll.pf_deduction)} />
                  <BreakdownItem label="ESIC Deduction" value={formatCurrency(selectedPayroll.esic_deduction)} />
                  <BreakdownItem label="PT Deduction" value={formatCurrency(selectedPayroll.pt_deduction)} />
                  <BreakdownItem label="Other Deductions" value={formatCurrency(selectedPayroll.other_deductions)} />
                  <div className="flex justify-between py-2 text-sm text-gray-900 pt-3 mt-2 border-t-2 border-gray-300">
                    <span><strong>Total Deductions:</strong></span>
                    <span><strong>{formatCurrency(selectedPayroll.total_deductions)}</strong></span>
                  </div>
                </div>

                <div className="bg-blue-50 p-4 rounded-md border-2 border-blue-200">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Net Payable</h4>
                  <div className="text-2xl font-bold text-blue-700 text-center py-2">
                    {formatCurrency(selectedPayroll.net_payable)}
                  </div>
                </div>

                {selectedPayroll.rules_breakdown && selectedPayroll.rules_breakdown.length > 0 && (
                  <div className="bg-gray-50 p-4 rounded-md col-span-full" style={{ gridColumn: '1 / -1' }}>
                    <h4 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Rule-based Adjustments</h4>
                    {selectedPayroll.rules_breakdown.map((r, i) => (
                      <div key={i} className="flex justify-between py-2 text-sm text-gray-700">
                        <span>
                          {r.rule_name}
                          {r.target_head ? ` → ${r.target_head}` : ''}
                          <span className="text-xs text-gray-500 ml-1.5">({r.expression})</span>
                        </span>
                        <span className={r.type === 'Deduction' ? 'text-red-500' : 'text-green-500'}>
                          {r.type === 'Deduction' ? '-' : '+'}{formatCurrency(r.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Payroll List */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900 mb-5">Payroll Records</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Employee ID</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Month/Year</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Gross Earnings</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Deductions</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Net Payable</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payrollList.map(pr => (
                  <tr key={pr.payroll_id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">{pr.emp_id}</td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">{pr.month}/{pr.year}</td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">{formatCurrency(pr.gross_earnings)}</td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">{formatCurrency(pr.total_deductions)}</td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900"><strong>{formatCurrency(pr.net_payable)}</strong></td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">
                      <span className={`inline-block px-3 py-1 rounded-full text-[0.8125rem] font-medium text-white capitalize ${pr.status.toLowerCase() === 'approved' ? 'bg-green-600' : 'bg-gray-400'}`}>
                        {pr.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 border-b border-gray-200 text-[0.9375rem] text-gray-900">
                      {pr.status === 'Draft' && (
                        <button
                          onClick={() => handleApprove(pr.payroll_id)}
                          className={`${btnPrimary} ${btnSm}`}
                        >
                          Approve
                        </button>
                      )}
                      {pr.status === 'Approved' && (
                        <button
                          onClick={() => handleUnapprove(pr.payroll_id)}
                          className={`${btnDanger} ${btnSm}`}
                        >
                          Unapprove
                        </button>
                      )}
                      <button
                        onClick={() => handleViewStructure(pr.emp_id)}
                        className={`${btnSecondary} ${btnSm} ml-2`}
                      >
                        View Structure
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {payrollList.length === 0 && (
              <div className="text-center p-8 text-gray-500 text-[0.9375rem]">No payroll records found</div>
            )}
          </div>
        </div>
      </div>

      {/* Salary Structure Modal */}
      {showStructure && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[1000] p-6 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-xl shadow-xl max-w-[900px] w-full max-h-[90vh] overflow-y-auto animate-[scaleIn_0.2s_ease-out]">
            <div className="p-6 border-b border-gray-200">
              <h2 className="m-0 text-gray-900">Salary Structure</h2>
            </div>
            <div className="p-6">
              <h3 className="p-0 m-0 border-b border-gray-200 pb-6 text-gray-900">Components</h3>
              <div className="p-6">
                {salaryStructure.length === 0 ? (
                  <div className="text-center p-8 text-gray-500">No salary structure found</div>
                ) : (
                  salaryStructure.map((s, i) => (
                    <div key={i} className="grid grid-cols-[2fr_1fr_1fr] gap-4 px-4 py-3 bg-gray-50 rounded-md mb-2 text-[0.9375rem] last:mb-0">
                      <span className="font-medium text-gray-900">{s.head_name || s.pay_head_name}</span>
                      <span className="text-gray-600 text-sm capitalize">{s.type || s.head_type}</span>
                      <span className="font-semibold text-gray-900 text-right">{formatCurrency(s.amount || s.monthly_amount || 0)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => setShowStructure(false)} className={btnSecondary}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function BreakdownItem({ label, value }) {
  return (
    <div className="flex justify-between py-2 text-sm text-gray-700">
      <span>{label}:</span>
      <span>{value}</span>
    </div>
  )
}
