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

  useEffect(() => {
    fetchEmployees()
    fetchPayroll()
  }, [month, year])

  const fetchEmployees = async () => {
    try {
      const res = await fetch('/api/employees')
      const data = await res.json()
      setEmployees(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching employees:', err)
    }
  }

  const fetchPayroll = async () => {
    try {
      const res = await fetch(`/api/payroll?month=${month}&year=${year}`)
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
