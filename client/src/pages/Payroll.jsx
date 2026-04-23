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

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Payroll Management</h1>
      </div>

      <div className="filters-row">
        <select value={filterGroup} onChange={(e) => { setFilterGroup(e.target.value); setFilterSubCompany(''); setFilterBranch('') }}>
          <option value="">All Group Companies</option>
          {groups.map(g => (
            <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
          ))}
        </select>
        <select value={filterSubCompany} onChange={(e) => { setFilterSubCompany(e.target.value); setFilterBranch('') }}>
          <option value="">All Sub Companies</option>
          {subCompanies
            .filter(sc => !filterGroup || sc.g_cid === filterGroup)
            .map(sc => (
              <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
            ))}
        </select>
        <select value={filterBranch} onChange={(e) => setFilterBranch(e.target.value)}>
          <option value="">All Branches</option>
          {branches
            .filter(b => !filterSubCompany || b.s_cid === filterSubCompany)
            .map(b => (
              <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>
            ))}
        </select>
      </div>

      <div className="payroll-content">
        {/* Calculate Payroll Section */}
        <div className="payroll-calc-section">
          <h2>Calculate Payroll</h2>
          <div className="calc-form">
            <div className="form-group">
              <label>Employee *</label>
              <select value={selectedEmp} onChange={(e) => setSelectedEmp(e.target.value)}>
                <option value="">Select Employee</option>
                {employees.map(emp => (
                  <option key={emp.emp_id} value={emp.emp_id}>
                    {emp.emp_id} - {emp.pan}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Month *</label>
                <select value={month} onChange={(e) => setMonth(parseInt(e.target.value))}>
                  {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => (
                    <option key={m} value={m}>
                      {new Date(2024, m-1).toLocaleString('default', { month: 'long' })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Year *</label>
                <select value={year} onChange={(e) => setYear(parseInt(e.target.value))}>
                  {[2024, 2025, 2026].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>

            <button onClick={handleCalculate} className="btn btn-primary">
              Calculate Payroll
            </button>
          </div>

          {/* Payroll Breakdown */}
          {selectedPayroll && (
            <div className="payroll-breakdown">
              <h3>Payroll Breakdown</h3>
              {selectedPayroll.calculation_method && (
                <div style={{display:'flex',gap:'12px',marginBottom:'12px',flexWrap:'wrap'}}>
                  <span style={{background:'#eff6ff',color:'#1d4ed8',borderRadius:'6px',padding:'3px 10px',fontSize:'0.85rem',fontWeight:600}}>
                    Method: {selectedPayroll.calculation_method}
                  </span>
                  {selectedPayroll.ctc_capped && (
                    <span style={{background:'#fef3c7',color:'#b45309',borderRadius:'6px',padding:'3px 10px',fontSize:'0.85rem',fontWeight:600}}>
                      ⚠ CTC cap applied (Monthly CTC limit: ₹{Number(selectedPayroll.monthly_ctc_cap).toLocaleString('en-IN')})
                    </span>
                  )}
                  {selectedPayroll.annual_gross_projection != null && (
                    <span style={{background:'#f0fdf4',color:'#166534',borderRadius:'6px',padding:'3px 10px',fontSize:'0.85rem',fontWeight:600}}>
                      Annual Gross ≈ ₹{Number(selectedPayroll.annual_gross_projection).toLocaleString('en-IN')}
                    </span>
                  )}
                  {selectedPayroll.annual_net_projection != null && (
                    <span style={{background:'#f0fdf4',color:'#166534',borderRadius:'6px',padding:'3px 10px',fontSize:'0.85rem',fontWeight:600}}>
                      Annual Net ≈ ₹{Number(selectedPayroll.annual_net_projection).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              )}
              <div className="breakdown-grid">
                <div className="breakdown-section">
                  <h4>Attendance Summary</h4>
                  <div className="breakdown-item">
                    <span>Days in Month:</span>
                    <span>{selectedPayroll.days_in_month}</span>
                  </div>
                  <div className="breakdown-item">
                    <span>Days Present:</span>
                    <span>{selectedPayroll.days_present}</span>
                  </div>
                  <div className="breakdown-item">
                    <span>Paid Leaves:</span>
                    <span>{selectedPayroll.paid_leaves}</span>
                  </div>
                  <div className="breakdown-item">
                    <span>Sundays:</span>
                    <span>{selectedPayroll.sundays}</span>
                  </div>
                  <div className="breakdown-item">
                    <span>Days Absent:</span>
                    <span>{selectedPayroll.days_absent}</span>
                  </div>
                </div>

                <div className="breakdown-section">
                  <h4>Earnings</h4>
                  <div className="breakdown-item">
                    <span>Basic Earned:</span>
                    <span>{formatCurrency(selectedPayroll.basic_earned)}</span>
                  </div>
                  <div className="breakdown-item">
                    <span>HRA Earned:</span>
                    <span>{formatCurrency(selectedPayroll.hra_earned)}</span>
                  </div>
                  <div className="breakdown-item">
                    <span>Other Earnings:</span>
                    <span>{formatCurrency(selectedPayroll.other_earnings)}</span>
                  </div>
                  <div className="breakdown-item total">
                    <span><strong>Gross Earnings:</strong></span>
                    <span><strong>{formatCurrency(selectedPayroll.gross_earnings)}</strong></span>
                  </div>
                </div>

                <div className="breakdown-section">
                  <h4>Deductions</h4>
                  <div className="breakdown-item">
                    <span>PF Deduction:</span>
                    <span>{formatCurrency(selectedPayroll.pf_deduction)}</span>
                  </div>
                  <div className="breakdown-item">
                    <span>ESIC Deduction:</span>
                    <span>{formatCurrency(selectedPayroll.esic_deduction)}</span>
                  </div>
                  <div className="breakdown-item">
                    <span>PT Deduction:</span>
                    <span>{formatCurrency(selectedPayroll.pt_deduction)}</span>
                  </div>
                  <div className="breakdown-item">
                    <span>Other Deductions:</span>
                    <span>{formatCurrency(selectedPayroll.other_deductions)}</span>
                  </div>
                  <div className="breakdown-item total">
                    <span><strong>Total Deductions:</strong></span>
                    <span><strong>{formatCurrency(selectedPayroll.total_deductions)}</strong></span>
                  </div>
                </div>

                <div className="breakdown-section net-pay">
                  <h4>Net Payable</h4>
                  <div className="net-amount">
                    {formatCurrency(selectedPayroll.net_payable)}
                  </div>
                </div>

                {selectedPayroll.rules_breakdown && selectedPayroll.rules_breakdown.length > 0 && (
                  <div className="breakdown-section" style={{gridColumn:'1 / -1'}}>
                    <h4>Rule-based Adjustments</h4>
                    {selectedPayroll.rules_breakdown.map((r, i) => (
                      <div key={i} className="breakdown-item">
                        <span>
                          {r.rule_name}
                          {r.target_head ? ` → ${r.target_head}` : ''}
                          <span style={{fontSize:'0.75rem',color:'#6b7280',marginLeft:'6px'}}>({r.expression})</span>
                        </span>
                        <span style={{color: r.type === 'Deduction' ? '#ef4444' : '#10b981'}}>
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
        <div className="payroll-list-section">
          <h2>Payroll Records</h2>
          <div className="payroll-table">
            <table>
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Month/Year</th>
                  <th>Gross Earnings</th>
                  <th>Deductions</th>
                  <th>Net Payable</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payrollList.map(pr => (
                  <tr key={pr.payroll_id}>
                    <td>{pr.emp_id}</td>
                    <td>{pr.month}/{pr.year}</td>
                    <td>{formatCurrency(pr.gross_earnings)}</td>
                    <td>{formatCurrency(pr.total_deductions)}</td>
                    <td><strong>{formatCurrency(pr.net_payable)}</strong></td>
                    <td>
                      <span className={`status-badge ${pr.status.toLowerCase()}`}>
                        {pr.status}
                      </span>
                    </td>
                    <td>
                      {pr.status === 'Draft' && (
                        <button 
                          onClick={() => handleApprove(pr.payroll_id)}
                          className="btn btn-sm btn-primary"
                        >
                          Approve
                        </button>
                      )}
                      {pr.status === 'Approved' && (
                        <button 
                          onClick={() => handleUnapprove(pr.payroll_id)}
                          className="btn btn-sm btn-danger"
                        >
                          Unapprove
                        </button>
                      )}
                      <button 
                        onClick={() => handleViewStructure(pr.emp_id)}
                        className="btn btn-sm btn-secondary"
                        style={{ marginLeft: '0.5rem' }}
                      >
                        View Structure
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {payrollList.length === 0 && (
              <div className="no-records">No payroll records found</div>
            )}
          </div>
        </div>
      </div>

      {/* Salary Structure Modal */}
      {showStructure && (
        <div className="modal-overlay" onClick={() => setShowStructure(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Salary Structure</h3>
            <div className="structure-list">
              {salaryStructure.map((item, idx) => (
                <div key={idx} className="structure-item">
                  <span>{item.pay_head_name}</span>
                  <span>{item.pay_head_type}</span>
                  <span>{formatCurrency(item.amount)}</span>
                </div>
              ))}
            </div>
            <button onClick={() => setShowStructure(false)} className="btn btn-secondary">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
