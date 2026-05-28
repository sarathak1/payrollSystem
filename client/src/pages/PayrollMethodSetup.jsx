import React, { useState, useEffect } from 'react'
import { Plus, Edit, Lock, Unlock, Trash2, Settings, ArrowUpDown } from 'lucide-react'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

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

  // Form state
  const [formData, setFormData] = useState({
    method_name: '',
    method_type: 'Fixed',
    wef_date: new Date().toISOString().split('T')[0],
    is_active: true
  })

  const METHOD_TYPES = ['Fixed', 'Percentage', 'Formula', 'Slab', 'Prorata']

  useEffect(() => {
    fetchData()
  }, [])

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
    
    // Validate WEF date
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
          setMethods(prev => prev.map(m => 
            m.method_id === editingMethod.method_id ? result : m
          ))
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
    if (method.is_locked) {
      // Unlock
      try {
        const res = await fetch(`/api/payroll-methods/${method.method_id}/unlock`, { method: 'PUT' })
        if (res.ok) {
          setMethods(prev => prev.map(m => 
            m.method_id === method.method_id ? { ...m, is_locked: false } : m
          ))
          toast.success('Method unlocked')
        } else {
          const err = await res.json().catch(() => ({}))
          toast.error(err.error || 'Failed to unlock method')
        }
      } catch {
        toast.error('Error unlocking method')
      }
    } else {
      // Lock
      try {
        const res = await fetch(`/api/payroll-methods/${method.method_id}/lock`, { method: 'PUT' })
        if (res.ok) {
          setMethods(prev => prev.map(m => 
            m.method_id === method.method_id ? { ...m, is_locked: true } : m
          ))
          toast.success('Method locked')
        } else {
          const err = await res.json().catch(() => ({}))
          toast.error(err.error || 'Failed to lock method')
        }
      } catch {
        toast.error('Error locking method')
      }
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
    // Check if already assigned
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

  const getTypeBadgeClass = (type) => {
    switch (type) {
      case 'Fixed': return 'badge-info'
      case 'Percentage': return 'badge-success'
      case 'Formula': return 'badge-warning'
      case 'Slab': return 'badge-gray'
      case 'Prorata': return 'badge-info'
      default: return 'badge-gray'
    }
  }

  if (loading) {
    return (
      <div className="page-container">
        <div className="page-header">
          <h1>Payroll Method Setup</h1>
        </div>
        <div className="loading-state">Loading...</div>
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
          style={{ padding: '0.75rem 1rem', border: '1px solid #e5e7eb', borderRadius: '0.5rem', fontSize: '0.9375rem', width: '100%', maxWidth: '400px' }}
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
                <th>Type</th>
                <th>WEF Date</th>
                <th>Status</th>
                <th>Locked</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMethods.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
                    No payroll methods found. Create one to get started.
                  </td>
                </tr>
              ) : filteredMethods.map(method => (
                <tr key={method.method_id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{method.method_code || '—'}</td>
                  <td style={{ fontWeight: 500 }}>{method.method_name}</td>
                  <td>
                    <span className={`badge ${getTypeBadgeClass(method.method_type)}`}>
                      {method.method_type}
                    </span>
                  </td>
                  <td>{formatDate(method.wef_date)}</td>
                  <td>
                    <span className={`badge ${method.is_active !== false ? 'badge-success' : 'badge-danger'}`}>
                      {method.is_active !== false ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    {method.is_locked ? (
                      <span style={{ color: '#ef4444' }}>🔒 Locked</span>
                    ) : (
                      <span style={{ color: '#6b7280' }}>—</span>
                    )}
                  </td>
                  <td>
                    <div className="table-actions">
                      <button
                        className="btn-icon"
                        onClick={() => handleToggleLock(method)}
                        title={method.is_locked ? 'Unlock Method' : 'Lock Method'}
                      >
                        {method.is_locked ? <Unlock size={16} /> : <Lock size={16} />}
                      </button>
                      <button
                        className="btn-icon"
                        onClick={() => openAssignPanel(method)}
                        title="Configure Pay Heads"
                      >
                        <Settings size={16} />
                      </button>
                      <button
                        className="btn-icon"
                        onClick={() => openEditModal(method)}
                        disabled={method.is_locked}
                        title={method.is_locked ? 'Locked - cannot edit' : 'Edit Method'}
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        className="btn-icon btn-icon-danger"
                        onClick={() => setConfirmDelete(method.method_id)}
                        disabled={method.is_locked}
                        title={method.is_locked ? 'Locked - cannot delete' : 'Delete Method'}
                      >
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
            <div className="modal-header">
              <h2>{editingMethod ? 'Edit Payroll Method' : 'Create Payroll Method'}</h2>
              <button className="close-btn" onClick={closeModal}>×</button>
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
                  <label>Method Type *</label>
                  <select
                    value={formData.method_type}
                    onChange={(e) => setFormData(prev => ({ ...prev, method_type: e.target.value }))}
                    required
                  >
                    {METHOD_TYPES.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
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
                  <span style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '0.25rem', display: 'block' }}>
                    Must be today or a future date
                  </span>
                </div>

                <div className="form-group">
                  <label className="checkbox-inline" style={{ cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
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
              <button className="close-btn" onClick={closeAssignPanel}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                {/* Assigned Pay Heads */}
                <div>
                  <h4 style={{ marginBottom: '0.75rem', color: '#374151' }}>Assigned Pay Heads (in calculation order)</h4>
                  {assignedPayHeads.length === 0 ? (
                    <div style={{ padding: '1.5rem', textAlign: 'center', background: '#f9fafb', borderRadius: '0.5rem', border: '1px dashed #d1d5db', color: '#6b7280' }}>
                      No pay heads assigned yet. Add from the list on the right.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {assignedPayHeads.map((ph, index) => (
                        <div key={ph.pay_id || index} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem', background: '#eff6ff', borderRadius: '0.5rem', border: '1px solid #bfdbfe' }}>
                          <span style={{ fontSize: '0.75rem', color: '#6b7280', minWidth: '1.5rem', textAlign: 'center' }}>{index + 1}</span>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 500, fontSize: '0.875rem' }}>{ph.head_name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                              <span className={`type-badge ${ph.head_type?.toLowerCase()}`}>{ph.head_type}</span>
                              {ph.calculation_method && (
                                <span style={{ marginLeft: '0.5rem' }}>• {ph.calculation_method}</span>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.25rem' }}>
                            <button
                              className="btn-icon"
                              onClick={() => handleMovePayHead(index, 'up')}
                              disabled={index === 0}
                              title="Move Up"
                              style={{ padding: '0.25rem' }}
                            >
                              ↑↑
                            </button>
                            <button
                              className="btn-icon"
                              onClick={() => handleMovePayHead(index, 'down')}
                              disabled={index === assignedPayHeads.length - 1}
                              title="Move Down"
                              style={{ padding: '0.25rem' }}
                            >
                              ↓↓
                            </button>
                            <button
                              className="btn-icon btn-icon-danger"
                              onClick={() => handleRemovePayHead(index)}
                              title="Remove"
                              style={{ padding: '0.25rem' }}
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Available Pay Heads */}
                <div>
                  <h4 style={{ marginBottom: '0.75rem', color: '#374151' }}>Available Pay Heads</h4>
                  {unassignedPayHeads.length === 0 ? (
                    <div style={{ padding: '1.5rem', textAlign: 'center', background: '#f9fafb', borderRadius: '0.5rem', border: '1px dashed #d1d5db', color: '#6b7280' }}>
                      All pay heads have been assigned.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '400px', overflowY: 'auto' }}>
                      {unassignedPayHeads.map(ph => (
                        <div key={ph.pay_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', background: 'white', borderRadius: '0.5rem', border: '1px solid #e5e7eb' }}>
                          <div>
                            <div style={{ fontWeight: 500, fontSize: '0.875rem' }}>{ph.head_name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                              <span style={{ fontFamily: 'monospace' }}>{ph.head_code}</span> • <span className={`type-badge ${ph.head_type?.toLowerCase()}`}>{ph.head_type}</span>
                            </div>
                          </div>
                          <button
                            className="btn btn-sm btn-secondary"
                            onClick={() => handleAddPayHeadToAssignment(ph)}
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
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