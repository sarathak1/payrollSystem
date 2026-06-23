import React, { useState, useEffect } from 'react'
import { Plus, Edit, Lock, Unlock, Trash2, Settings,Calculator,Check, X } from 'lucide-react'
// import { Plus, Edit, Trash2, ChevronDown, ChevronUp, ,  X } from 'lucide-react'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
const selectClass = `${inputClass} select-arrow appearance-none cursor-pointer`
const labelClass = 'block mb-2 text-sm font-medium text-gray-700'
const formGroupClass = 'mb-5'
const formRowClass = 'grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-4'
const checkboxInline = 'inline-flex items-center gap-2 px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-700 text-[0.9375rem] cursor-pointer'
const btnBase = 'inline-flex items-center justify-center gap-2 rounded-lg text-[0.9375rem] font-medium border cursor-pointer transition-colors duration-150 whitespace-nowrap'
const btnPrimary = `${btnBase} px-5 py-3 bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700`
const btnSecondary = `${btnBase} px-5 py-3 bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400`
const btnSm = 'px-3 py-2 text-sm'
const btnIcon = 'inline-flex items-center justify-center p-2 aspect-square bg-white text-gray-700 border border-gray-300 rounded-lg cursor-pointer transition-colors duration-150 min-w-8 min-h-8 hover:bg-gray-50 hover:border-gray-400'
const btnIconDanger = 'inline-flex items-center justify-center p-2 aspect-square bg-red-50 text-red-600 border border-red-200 rounded-lg cursor-pointer transition-colors duration-150 min-w-8 min-h-8 hover:bg-red-600 hover:text-white hover:border-red-600 disabled:opacity-50 disabled:cursor-not-allowed'
const badgeBase = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wider'
export default function PayrollMethodSetup() {
  const toast = useToast()
  const [methods, setMethods] = useState([])
  const [payHeads, setPayHeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingMethod, setEditingMethod] = useState(null)
  const [showAssignPanel, setShowAssignPanel] = useState(false)
  const [selectedMethod, setSelectedMethod] = useState(null)
  const [assignedPayHeads, setAssignedPayHeads] = useState([])
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [filter, setFilter] = useState('')
  const [previewCtc, setPreviewCtc] = useState('600000')
  const [previewResult, setPreviewResult] = useState(null)
  const [validationResult, setValidationResult] = useState(null)

  const [formData, setFormData] = useState({
    method_name: '',
    method_type: 'Fixed',
    wef_date: new Date().toISOString().split('T')[0],
    is_active: true
  })
  const VARIABLES = [
    { code: 'CTC', description: 'Annual CTC' },
    { code: 'MONTHLY_CTC', description: 'Monthly CTC (CTC / 12)' },
    { code: 'BASIC', description: 'Basic Salary' },
    { code: 'HRA', description: 'House Rent Allowance' },
    { code: 'DA', description: 'Dearness Allowance' },
    { code: 'OTHER_ALLOWANCE', description: 'Other Allowances' },
    { code: 'DAYS_PRESENT', description: 'Days Present' },
    { code: 'DAYS_IN_MONTH', description: 'Days in Month' }
  ]

  useEffect(() => {
    fetchData()
  }, [])

    const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0)
  }

  const handleValidateFormula = async () => {
    if (!formData.formula_text) { toast.warning('Enter a formula to validate'); return }
    try {
      const res = await fetch('/api/pay-heads/validate-formula', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expression: formData.formula_text, sample_ctc: parseFloat(previewCtc) || 600000 })
      })
      const result = await res.json()
      setValidationResult(result)
      if (res.ok) toast.success('Formula is valid')
      else toast.error(result.error || 'Formula validation failed')
    } catch { toast.error('Error validating formula') }
  }

  const handlePreviewFormula = () => {
    if (!formData.formula_text) { toast.warning('Enter a formula to preview'); return }
    const vars = { CTC: parseFloat(previewCtc) || 600000 }
    const preview_value = evaluateExpression(formData.formula_text, vars)
    setPreviewResult({ preview_value })
  }

  function evaluateExpression(expressionText, vars = {}) {
    try {
      let expr = String(expressionText || '').trim()
      const sortedKeys = Object.keys(vars).sort((a, b) => b.length - a.length)
      sortedKeys.forEach(key => {
        const safeKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        expr = expr.replace(new RegExp('\\b' + safeKey + '\\b', 'g'), Number(vars[key]) || 0)
      })
      if (/[^0-9+\-*/().\s]/.test(expr)) return 0
      const result = Function('"use strict"; return (' + expr + ')')()
      return typeof result === 'number' && isFinite(result) ? Math.round(result * 100) / 100 : 0
    } catch { return 0 }
  }
  const fetchData = async () => {
    try {
      const [methodsData, payHeadsData] = await Promise.all([
        fetch('/api/payroll-methods').then(r => r.json()),
        fetch('/api/pay-heads').then(r => r.json())
      ])
      setMethods(Array.isArray(methodsData) ? methodsData : [])
      setPayHeads(Array.isArray(payHeadsData) ? payHeadsData : [])
    } catch (err) {
      console.error('Error fetching data:', err)
      toast.error('Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  const fetchAssignedPayHeads = async (methodId) => {
    try {
      const res = await fetch(`/api/payroll-methods/${methodId}/pay-heads`)
      const data = await res.json()
      setAssignedPayHeads(Array.isArray(data) ? data : [])
    } catch {
      setAssignedPayHeads([])
    }
  }

  const validateWefDate = (date) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const wefDate = new Date(date)
    wefDate.setHours(0, 0, 0, 0)
    return wefDate >= today
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateWefDate(formData.wef_date)) {
      toast.error('WEF date must be today or in the future')
      return
    }

    try {
      const url = editingMethod
        ? `/api/payroll-methods/${editingMethod.method_id}`
        : '/api/payroll-methods'
      const method = editingMethod ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      if (res.ok) {
        const result = await res.json()
        if (editingMethod) {
          setMethods(prev => prev.map(m => m.method_id === editingMethod.method_id ? result : m))
          toast.success('Payroll method updated')
        } else {
          setMethods(prev => [...prev, result])
          toast.success('Payroll method created')
        }
        closeModal()
      } else {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || 'Failed to save method')
      }
    } catch (err) {
      console.error('Error saving method:', err)
      toast.error('Error saving payroll method')
    }
  }

  const handleToggleLock = async (method) => {
    const endpoint = method.is_locked ? 'unlock' : 'lock'
    try {
      const res = await fetch(`/api/payroll-methods/${method.method_id}/${endpoint}`, { method: 'PUT' })
      if (res.ok) {
        setMethods(prev => prev.map(m => m.method_id === method.method_id ? { ...m, is_locked: !method.is_locked } : m))
        toast.success(`Method ${endpoint}ed`)
      } else {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || `Failed to ${endpoint} method`)
      }
    } catch {
      toast.error(`Error ${endpoint}ing method`)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) return
    try {
      const res = await fetch(`/api/payroll-methods/${confirmDelete}`, { method: 'DELETE' })
      if (res.ok) {
        setMethods(prev => prev.filter(m => m.method_id !== confirmDelete))
        toast.success('Payroll method deleted')
      } else {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || 'Failed to delete method')
      }
    } catch {
      toast.error('Error deleting method')
    }
    setConfirmDelete(null)
  }

  const openEditModal = (method) => {
    setEditingMethod(method)
    setFormData({
      method_name: method.method_name,
      method_type: method.method_type,
      wef_date: method.wef_date ? method.wef_date.split('T')[0] : new Date().toISOString().split('T')[0],
      is_active: method.is_active !== false
    })
    setShowModal(true)
  }

  const openAssignPanel = async (method) => {
    setSelectedMethod(method)
    await fetchAssignedPayHeads(method.method_id)
    setShowAssignPanel(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingMethod(null)
    setFormData({
      method_name: '',
      method_type: 'Fixed',
      wef_date: new Date().toISOString().split('T')[0],
      is_active: true
    })
  }

  const closeAssignPanel = () => {
    setShowAssignPanel(false)
    setSelectedMethod(null)
    setAssignedPayHeads([])
  }

  const handleMovePayHead = (index, direction) => {
    const newList = [...assignedPayHeads]
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= newList.length) return
    const temp = newList[index]
    newList[index] = newList[targetIndex]
    newList[targetIndex] = temp
    setAssignedPayHeads(newList)
  }

  const handleSavePayHeadOrder = async () => {
    if (!selectedMethod) return
    try {
      const res = await fetch(`/api/payroll-methods/${selectedMethod.method_id}/pay-heads`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pay_head_ids: assignedPayHeads.map(ph => ph.pay_id || ph.method_payhead_id)
        })
      })
      if (res.ok) {
        toast.success('Pay head order saved')
        closeAssignPanel()
      } else {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || 'Failed to save order')
      }
    } catch {
      toast.error('Error saving pay head order')
    }
  }

  const handleRemovePayHead = (index) => {
    setAssignedPayHeads(prev => prev.filter((_, i) => i !== index))
  }

  const handleAddPayHeadToAssignment = (payHead) => {
    if (assignedPayHeads.find(ph => ph.pay_id === payHead.pay_id)) {
      toast.warning('Pay head already assigned')
      return
    }
    setAssignedPayHeads(prev => [...prev, payHead])
  }

  const filteredMethods = methods.filter(m =>
    m.method_name?.toLowerCase().includes(filter.toLowerCase()) ||
    m.method_type?.toLowerCase().includes(filter.toLowerCase()) ||
    m.method_code?.toLowerCase().includes(filter.toLowerCase())
  )

  const unassignedPayHeads = payHeads.filter(ph =>
    !assignedPayHeads.find(ah => ah.pay_id === ph.pay_id) &&
    ph.is_active !== false
  )

  const formatDate = (date) => {
    if (!date) return '—'
    return new Date(date).toLocaleDateString()
  }

  if (loading) {
    return (
      <div className="page-container">
        <div className="page-header">
          <h1>Payroll Method Setup</h1>
        </div>
        <div className="card text-center" style={{ padding: '3rem' }}>
          <p style={{ color: 'var(--color-gray-500)' }}>Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Payroll Method Setup</h1>
          <p>Configure payroll calculation methods and their pay head assignments</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn btn-primary">
          <Plus size={18} />
          Create Method
        </button>
      </div>

      {/* Filter */}
      <div className="filters-row">
        <input
          type="text"
          placeholder="Filter by name, type, or code..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      {/* Methods Table */}
      <div className="table-container">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>WEF Date</th>
                <th>Status</th>
                <th>Locked</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMethods.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-gray-400)' }}>
                    No payroll methods found. Create one to get started.
                  </td>
                </tr>
              ) : filteredMethods.map(method => (
                <tr key={method.method_id}>
                  <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{method.method_code || '—'}</td>
                  <td style={{ fontWeight: 500 }}>{method.method_name}</td>
                  <td>{formatDate(method.wef_date)}</td>
                  <td>
                    <span className={method.is_active !== false ? 'badge badge-success' : 'badge badge-danger'}>
                      {method.is_active !== false ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    {method.is_locked ? (
                      <span style={{ color: 'var(--color-danger-600)' }}>🔒 Locked</span>
                    ) : (
                      <span style={{ color: 'var(--color-gray-500)' }}>—</span>
                    )}
                  </td>
                  <td>
                    <div className="table-actions">
                      <button className="btn-icon" onClick={() => handleToggleLock(method)} title={method.is_locked ? 'Unlock Method' : 'Lock Method'}>
                        {method.is_locked ? <Unlock size={16} /> : <Lock size={16} />}
                      </button>
                      <button className="btn-icon" onClick={() => openAssignPanel(method)} title="Configure Pay Heads">
                        <Settings size={16} />
                      </button>
                      <button className="btn-icon" onClick={() => openEditModal(method)} disabled={method.is_locked} title={method.is_locked ? 'Locked - cannot edit' : 'Edit Method'}>
                        <Edit size={16} />
                      </button>
                      <button className="btn-icon btn-icon-danger" onClick={() => setConfirmDelete(method.method_id)} disabled={method.is_locked} title={method.is_locked ? 'Locked - cannot delete' : 'Delete Method'}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header flex justify-between items-center">
              <h2>{editingMethod ? 'Edit Payroll Method' : 'Create Payroll Method'}</h2>
              <button className="btn-icon" onClick={closeModal} aria-label="Close"><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Method Name *</label>
                  <input
                    type="text"
                    value={formData.method_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, method_name: e.target.value }))}
                    placeholder="e.g., Standard Monthly"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>WEF Date (With Effect From) *</label>
                  <input
                    type="date"
                    value={formData.wef_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, wef_date: e.target.value }))}
                    min={new Date().toISOString().split('T')[0]}
                    required
                  />
                  <span style={{ display: 'block', marginTop: '0.25rem', fontSize: '0.75rem', color: 'var(--color-gray-500)' }}>Must be today or a future date</span>
                </div>

                <div className="form-group">
                  <label className="inline-flex items-center gap-2 px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                      style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }}
                    />
                    <span>Active (available for assignment)</span>
                  </label>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={closeModal} className="btn btn-secondary">Cancel</button>
                <button type="submit" className="btn btn-primary">
                  {editingMethod ? 'Update Method' : 'Create Method'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Head Assignment Panel */}
      {showAssignPanel && selectedMethod && (
        <div className="modal-overlay" onClick={closeAssignPanel}>
          <div className="modal-content large" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Configure Pay Heads — {selectedMethod.method_name}</h2>
            </div>
            <div className="modal-body">
              {/* <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
               
                <div>
                  <h4 style={{ marginBottom: '0.75rem', color: 'var(--color-gray-700)' }}>Assigned Pay Heads (in calculation order)</h4>
                  {assignedPayHeads.length === 0 ? (
                    <div style={{ padding: '1.5rem', textAlign: 'center', background: 'var(--color-gray-50)', borderRadius: '0.5rem', border: '1px dashed var(--color-gray-300)', color: 'var(--color-gray-500)' }}>
                      No pay heads assigned yet. Add from the list on the right.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {assignedPayHeads.map((ph, index) => (
                        <div key={ph.pay_id || index} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem', background: 'var(--color-primary-50)', borderRadius: '0.5rem', border: '1px solid var(--color-primary-200)' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--color-gray-500)', minWidth: '1.5rem', textAlign: 'center' }}>{index + 1}</span>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 500, fontSize: '0.875rem' }}>{ph.head_name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-gray-500)' }}>
                              <span className={ph.head_type?.toLowerCase() === 'earning' ? 'badge badge-success' : 'badge badge-danger'}>{ph.head_type}</span>
                              {ph.calculation_method && (
                                <span style={{ marginLeft: '0.5rem' }}>• {ph.calculation_method}</span>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.25rem' }}>
                            <button className="btn-icon" style={{ minWidth: '28px', minHeight: '28px', padding: '0.25rem' }} onClick={() => handleMovePayHead(index, 'up')} disabled={index === 0} title="Move Up">↑</button>
                            <button className="btn-icon" style={{ minWidth: '28px', minHeight: '28px', padding: '0.25rem' }} onClick={() => handleMovePayHead(index, 'down')} disabled={index === assignedPayHeads.length - 1} title="Move Down">↓</button>
                            <button className="btn-icon btn-icon-danger" style={{ minWidth: '28px', minHeight: '28px', padding: '0.25rem' }} onClick={() => handleRemovePayHead(index)} title="Remove">×</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                
                <div>
                  <h4 style={{ marginBottom: '0.75rem', color: 'var(--color-gray-700)' }}>Available Pay Heads</h4>
                  {unassignedPayHeads.length === 0 ? (
                    <div style={{ padding: '1.5rem', textAlign: 'center', background: 'var(--color-gray-50)', borderRadius: '0.5rem', border: '1px dashed var(--color-gray-300)', color: 'var(--color-gray-500)' }}>
                      All pay heads have been assigned.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '400px', overflowY: 'auto' }}>
                      {unassignedPayHeads.map(ph => (
                        <div key={ph.pay_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', background: 'white', borderRadius: '0.5rem', border: '1px solid var(--color-gray-200)' }}>
                          <div>
                            <div style={{ fontWeight: 500, fontSize: '0.875rem' }}>{ph.head_name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-gray-500)' }}>
                              <span style={{ fontFamily: 'var(--font-mono)' }}>{ph.head_code}</span> •{' '}
                              <span className={ph.head_type?.toLowerCase() === 'earning' ? 'badge badge-success' : 'badge badge-danger'}>{ph.head_type}</span>
                            </div>
                          </div>
                          <button className="btn btn-secondary btn-sm" onClick={() => handleAddPayHeadToAssignment(ph)}>
                            <Plus size={14} /> Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div> */}
              {/* {formData.calculation_method === 'Formula' && ( */}

              <div className={formGroupClass}>
                <label className={labelClass}>Formula *</label>
                <textarea value={formData.formula_text}
                  onChange={(e) => setFormData(prev => ({ ...prev, formula_text: e.target.value }))}
                  placeholder="e.g., [CTC] * 0.4 or [BASIC] + [HRA]" rows={3}
                  className={`${inputClass} resize-y min-h-[100px] font-mono`} />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2 text-gray-500">Insert Variable:</label>
                <div className="flex gap-2 flex-wrap">
                  {VARIABLES.map(v => (
                    <button key={v.code} type="button" className={`${btnSecondary} ${btnSm}`}
                      onClick={() => insertVariable(v.code)} title={v.description}>
                      [{v.code}]
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-4 items-end flex-wrap">
                <div className={`${formGroupClass} flex-1 min-w-[150px]`}>
                  <label className={labelClass}>Sample CTC (for preview)</label>
                  <input type="number" value={previewCtc} onChange={(e) => setPreviewCtc(e.target.value)}
                    placeholder="600000" className={inputClass} />
                </div>
                <button type="button" className={btnSecondary} onClick={handlePreviewFormula}>
                  <Calculator size={16} /> Preview
                </button>
                <button type="button" className={btnPrimary} onClick={handleValidateFormula}>
                  <Check size={16} /> Validate
                </button>
              </div>
              {(previewResult || validationResult) && (
                <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
                  {previewResult && (
                    <div className="mb-2">
                      <span className="text-xs text-green-700">PREVIEW RESULT</span>
                      <div className="text-xl font-semibold text-green-700">{formatCurrency(previewResult.preview_value)}</div>
                    </div>
                  )}
                  {validationResult && (
                    <div className={`flex items-center gap-2 ${validationResult.valid ? 'text-green-700' : 'text-red-600'}`}>
                      {validationResult.valid ? <Check size={16} /> : <X size={16} />}
                      <span>{validationResult.message}</span>
                    </div>
                  )}
                </div>
              )}

              {/* )} */}
            </div>

            <div className="modal-footer">
              <button type="button" onClick={closeAssignPanel} className="btn btn-secondary">Cancel</button>
              <button onClick={handleSavePayHeadOrder} className="btn btn-primary">
                Save Pay Head Order
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDelete !== null}
        title="Delete Payroll Method"
        message="Are you sure you want to delete this payroll method? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  )
}
