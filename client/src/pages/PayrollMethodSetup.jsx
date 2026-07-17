import React, { useState, useEffect } from 'react'
import { Plus, Edit, Lock, Unlock, Trash2, Settings, Calculator, Check, X } from 'lucide-react'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'
import {
  Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import FormulaInput from "@/components/FormulaInput"
import NameSuggest from "@/components/NameSuggest"
import { useCallback, useMemo } from 'react'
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
    formula_expression: '',
    head_type: 'Earning',
    max_cap: '123',
    wef_date: new Date().toISOString().split('T')[0],
    is_active: true
  })

  // Per-table row state. Each row is one payhead: existing (pay_id set) or new.
  const [earnings, setEarnings] = useState([])
  const [deductions, setDeductions] = useState([])

  const VARIABLES = [
    { code: 'CTC', description: 'Annual CTC' },
    { code: 'MONTHLY_CTC', description: 'Monthly CTC (CTC / 12)' },
    
  ]

  useEffect(() => {
    fetchData()
  }, [])

  const handleAutoComplete = (value) => {
    // Kept for legacy single-row creation modal — no longer the primary path.
    setFormData(prev => ({ ...prev, formula_expression: value }))
  }

  const evaluateExpression = useCallback((expressionText, extras = {}) => {
    try {
      let expr = String(expressionText || '').trim()
      const BASE_VARS = {
        CTC: parseFloat(previewCtc) || 600000,
        MONTHLY_CTC: (parseFloat(previewCtc) || 600000) / 12,
        
        
      }
      const vars = { ...BASE_VARS, ...extras }
      const sortedKeys = Object.keys(vars).sort((a, b) => b.length - a.length)
      sortedKeys.forEach(key => {
        const safeKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        expr = expr.replace(new RegExp('\\b' + safeKey + '\\b', 'g'), Number(vars[key]) || 0)
      })
      if (/[^0-9+\-*/().\s]/.test(expr)) return 0
      const result = Function('"use strict"; return (' + expr + ')')()
      return typeof result === 'number' && isFinite(result) ? Math.round(result * 100) / 100 : 0
    } catch { return 0 }
  }, [previewCtc])

  const formatCurrency = useCallback((amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0)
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
      // Server returns { method_id, method_name, assignments: [...] } where each
      // assignment row carries the pay_head details under .payHead.
      const list = Array.isArray(data?.assignments) ? data.assignments : []
      const flat = list.map(a => ({
        // Assignment-level fields
        pay_id: a.pay_id,
        sequence_order: a.sequence_order,
        display_label: a.display_label,
        // PayHead fields, flattened for convenience
        ...(a.payHead || {}),
      }))
      setAssignedPayHeads(flat)

      const earn = flat
        .filter(r => (r.head_type || 'Earning').toLowerCase() !== 'deduction')
        .map(r => ({
          localId: crypto.randomUUID(),
          pay_id: r.pay_id,
          head_name: r.head_name,
          head_code: r.head_code,
          formula_expression: r.formula_expression || '',
          max_cap: r.max_cap ?? '',
          isNew: false,
          _original: r,
        }))
      const ded = flat
        .filter(r => (r.head_type || '').toLowerCase() === 'deduction')
        .map(r => ({
          localId: crypto.randomUUID(),
          pay_id: r.pay_id,
          head_name: r.head_name,
          head_code: r.head_code,
          formula_expression: r.formula_expression || '',
          max_cap: r.max_cap ?? '',
          isNew: false,
          _original: r,
        }))
      setEarnings(earn)
      setDeductions(ded)
    } catch {
      setAssignedPayHeads([])
      setEarnings([])
      setDeductions([])
    }
  }

  const validateWefDate = (date) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const wefDate = new Date(date)
    wefDate.setHours(0, 0, 0, 0)
    return wefDate >= today
  }

  /* ----- Payhead table helpers ----------------------------------------- */

  // Defer state updates to the next microtask. This guarantees they NEVER
  // land inside the parent's render commit, even if a child inadvertently
  // calls them during a render pass (which is exactly what triggered the
  // "Cannot update a component while rendering" warning).
  const safeSet = (setter) => (updater) => {
    queueMicrotask(() => setter(updater))
  }
  const safeSetEarnings = useMemo(() => safeSet(setEarnings), [setEarnings])
  const safeSetDeductions = useMemo(() => safeSet(setDeductions), [setDeductions])
  const updateRow = useCallback((kind, index, patch) => {
    const setter = kind === 'Deduction' ? safeSetDeductions : safeSetEarnings
    setter(prev => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }, [safeSetEarnings, safeSetDeductions])

  const addRow = useCallback((kind, initial = {}) => {
    const setter = kind === 'Deduction' ? safeSetDeductions : safeSetEarnings
    setter(prev => [
      ...prev,
      {
        localId: crypto.randomUUID(),
        head_name: initial.head_name || '',
        head_code: initial.head_code || '',
        formula_expression: initial.formula_expression || '',
        max_cap: initial.max_cap ?? '',
        pay_id: initial.pay_id || undefined,
        isNew: !initial.pay_id,
      },
    ])
  }, [safeSetEarnings, safeSetDeductions])

  const removeRow = useCallback((kind, index) => {
    const setter = kind === 'Deduction' ? safeSetDeductions : safeSetEarnings
    setter(prev => prev.filter((_, i) => i !== index))
  }, [safeSetEarnings, safeSetDeductions])

  /* Stable callbacks for the memoized PayheadEditor. */
  const onChangeFieldEarning = useCallback((idx, key, val) => updateRow('Earning', idx, { [key]: val }), [updateRow])
  const onChangeFieldDeduction = useCallback((idx, key, val) => updateRow('Deduction', idx, { [key]: val }), [updateRow])
  const onRemoveEarning = useCallback((idx) => removeRow('Earning', idx), [removeRow])
  const onRemoveDeduction = useCallback((idx) => removeRow('Deduction', idx), [removeRow])
  const onAddRowEarning = useCallback((initial) => addRow('Earning', initial), [addRow])
  const onAddRowDeduction = useCallback((initial) => addRow('Deduction', initial), [addRow])
  const setPreviewCtcStable = useCallback((v) => setPreviewCtc(v), [setPreviewCtc])

  // When a name is picked (or "create new" chosen), fill in formula/max.
  // The kind is bound at the call site (Earning/Deduction); the row index
  // is passed when the actual pick happens, so this stays a stable callback.
  const onNamePick = useCallback((kind, picked, index) => {
    if (!picked) return
    if (typeof index !== 'number' || index < 0) return
    if (picked.isNew) {
      updateRow(kind, index, { isNew: true, pay_id: undefined, head_code: undefined, _original: null })
      return
    }
    updateRow(kind, index, {
      head_name: picked.head_name,
      head_code: picked.head_code,
      formula_expression: picked.formula_expression || '',
      max_cap: picked.max_cap ?? '',
      pay_id: picked.pay_id,
      isNew: false,
      _original: picked,
    })
    // Auto-add any payheads referenced by the chosen formula that aren't
    // already on either table. Without this, picking a formula like
    // "[BASIC] + [HRA]" leaves BASIC/HRA referenced but never created, so
    // the preview / payroll math silently produces 0 for those rows.
    const refs = extractPayheadRefs(picked.formula_expression)
    if (refs.length > 0) {
      queueAutoAdd(kind, refs, picked.head_name)
    }
  }, [updateRow])

  // Extract identifiers from a formula. Recognizes bare identifiers like BASIC
  // and bracketed ones like [BASIC]. Strips operators and numbers.
  const extractPayheadRefs = (formula) => {
    if (!formula) return []
    const tokens = String(formula)
      .replace(/[\[\]]/g, ' ')
      .split(/[^A-Za-z0-9_]+/)
      .filter(Boolean)
    const SKIP = new Set(['CTC', 'MONTHLY_CTC', 'BASIC', 'HRA', 'DA', 'OTHER_ALLOWANCE',
                          'DAYS_PRESENT', 'DAYS_IN_MONTH', 'GROSS', 'PT'])
    return Array.from(new Set(tokens.filter(t => !SKIP.includes(t.toUpperCase()))))
  }

  // Add empty rows for any referenced payhead not already in either table.
  const queueAutoAdd = (kind, refs, currentName) => {
    const allRows = [...earnings, ...deductions]
    refs.forEach(ref => {
      if (ref.toLowerCase() === (currentName || '').toLowerCase()) return
      if (allRows.some(r => r.head_name?.toLowerCase() === ref.toLowerCase())) return
      const existingPayhead = payHeads.find(p => p.head_name?.toLowerCase() === ref.toLowerCase())
      const setter = kind === 'Deduction' ? setDeductions : setEarnings
      setter(prev => [
        ...prev,
        existingPayhead
          ? {
              localId: crypto.randomUUID(),
              head_name: existingPayhead.head_name,
              head_code: existingPayhead.head_code,
              formula_expression: existingPayhead.formula_expression || '',
              max_cap: existingPayhead.max_cap ?? '',
              pay_id: existingPayhead.pay_id,
              isNew: false,
              _original: existingPayhead,
            }
          : { localId: crypto.randomUUID(), head_name: ref, formula_expression: '', max_cap: '', isNew: true },
      ])
    })
  }

  /* handleChange is kept for the create-method modal fields (CTC, etc.). */
  const handleChange = (key, value) => setFormData(prev => ({ ...prev, [key]: value }))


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
    setEarnings([])
    setDeductions([])
  }

  /**
   * Save handler:
   *   1) For every "new" row in either table, POST /api/pay-heads.
   *      Capture the returned pay_id and patch the row in place.
   *   2) PUT the ordered list of pay_ids to the method.
   */
  const handleSavePayHeadOrder = async () => {
    if (!selectedMethod) return
    if (earnings.length === 0 && deductions.length === 0) {
      toast.warning('Add at least one payhead before saving')
      return
    }
    try {
      const persisted = []
      // earnings first, then deductions — this is the order saved.
      const tagAnd = (rows, kind) =>
        rows.map(r => ({ ...r, _kind: kind }))
      const allRows = [...tagAnd(earnings, 'Earning'), ...tagAnd(deductions, 'Deduction')]

      for (let i = 0; i < allRows.length; i++) {
        const row = allRows[i]
        if (row.isNew || !row.pay_id) {
          const res = await fetch('/api/pay-heads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              head_name: row.head_name,
              head_code: row.head_code || undefined,
              head_type: row._kind === 'Deduction' ? 'Deduction' : 'Income',
              s_cid: null,
              formula_expression: row.formula_expression || null,
              depends_on_pay_id: null,
              max_cap: row.max_cap === '' ? null : Number(row.max_cap),
              is_active: true,
            }),
          })
          if (!res.ok) {
            const err = await res.json().catch(() => ({}))
            toast.error(err.error || `Failed to create payhead "${row.head_name}"`)
            return
          }
          const created = await res.json()
          persisted.push({ ...row, pay_id: created.pay_id, isNew: false })
        } else {
          persisted.push(row)
        }
      }
      // Server expects: { assignments: [{ pay_id, sequence_order? }] }
      const assignments = persisted
        .filter(r => r.pay_id)
        .map((r, idx) => ({ pay_id: r.pay_id, sequence_order: idx }))

      const saveRes = await fetch(`/api/payroll-methods/${selectedMethod.method_id}/pay-heads`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignments }),
      })
      if (saveRes.ok) {
        toast.success(`Saved ${assignments.length} payheads`)
        await fetchData()
        closeAssignPanel()
      } else {
        const err = await saveRes.json().catch(() => ({}))
        toast.error(err.error || 'Failed to save assignment')
      }
    } catch (err) {
      console.error(err)
      toast.error('Error saving payhead assignment')
    }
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

              {/* <div className="form-group">
                <label>Formula *</label>
                <textarea value={formData.formula_text}
                  onChange={(e) => setFormData(prev => ({ ...prev, formula_text: e.target.value }))}
                  placeholder="e.g., [CTC] * 0.4 or [BASIC] + [HRA]" rows={3}
                  style={{ resize: 'vertical', minHeight: '100px', fontFamily: 'var(--font-mono)' }} />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.5rem', color: 'var(--color-gray-500)' }}>Insert Variable:</label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {VARIABLES.map(v => (
                    <button key={v.code} type="button" className="btn btn-secondary btn-sm"
                      onClick={() => insertVariable(v.code)} title={v.description}>
                      [{v.code}]
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div className="form-group" style={{ flex: 1, minWidth: '150px' }}>
                  <label>Sample CTC (for preview)</label>
                  <input type="number" value={previewCtc} onChange={(e) => setPreviewCtc(e.target.value)}
                    placeholder="600000" />
                </div>
                <button type="button" className="btn btn-secondary" onClick={handlePreviewFormula}>
                  <Calculator size={16} /> Preview
                </button>
                <button type="button" className="btn btn-primary" onClick={handleValidateFormula}>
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
              )} */}
              <PayheadEditor
                kind="Earning"
                rows={earnings}
                payHeads={payHeads}
                variables={VARIABLES}
                onPickName={(picked, i) => onNamePick('Earning', picked, i)}
                onChangeField={onChangeFieldEarning}
                onRemove={onRemoveEarning}
                onAddRow={onAddRowEarning}
                previewCtc={previewCtc}
                setPreviewCtc={setPreviewCtcStable}
                evaluateExpression={evaluateExpression}
                formatCurrency={formatCurrency}
                siblingRows={deductions}
              />

              <PayheadEditor
                kind="Deduction"
                rows={deductions}
                payHeads={payHeads}
                variables={VARIABLES}
                onPickName={(picked, i) => onNamePick('Deduction', picked, i)}
                onChangeField={onChangeFieldDeduction}
                onRemove={onRemoveDeduction}
                onAddRow={onAddRowDeduction}
                previewCtc={previewCtc}
                setPreviewCtc={setPreviewCtcStable}
                evaluateExpression={evaluateExpression}
                formatCurrency={formatCurrency}
                siblingRows={earnings}
              />

              {/* )} */}
            </div>

            <div className="modal-footer">
              <button type="button" onClick={closeAssignPanel} className="btn btn-secondary">Cancel</button>
              <button onClick={handleSavePayHeadOrder} className="btn btn-primary">
                Save Pay Heads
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

/* ---- Inline editor used for the Earnings + Deductions tables -------- */

const PayheadEditor = React.memo(function PayheadEditor({
  kind,
  rows,
  payHeads,
  variables,
  onPickName,
  onChangeField,
  onRemove,
  onAddRow,
  previewCtc,
  setPreviewCtc,
  evaluateExpression,
  formatCurrency,
  siblingRows,
}) {
  // Filtered pay-head suggestions for this table (Earning vs Deduction).
  // Memoized so the prop reference passed to every row's NameSuggest stays
  // stable when only `rows` changes.
  const filteredPayHeads = useMemo(
    () => payHeads.filter(p =>
      kind === 'Deduction' ? p.head_type === 'Deduction' : p.head_type !== 'Deduction'
    ),
    [payHeads, kind]
  )

  // Memoized dep resolution: precompute one `vars` object per render so we
  // don't run `Function('"use strict"; return ...')()` per row per render.
  const depVars = useMemo(() => {
    const allRows = [...(rows || []), ...(siblingRows || [])]
    const vars = {}
    allRows.forEach(r => {
      if (!r.head_name) return
      const v = evaluateExpression(r.formula_expression || '0')
      if (v && !isNaN(v)) vars[r.head_name] = v
    })
    return vars
  }, [rows, siblingRows, evaluateExpression])

  const previewValue = (row) => {
    const expr = row.formula_expression
    if (!expr) return 0
    return evaluateExpression(expr, depVars)
  }

  const isEarning = kind === 'Earning'

  return (
    <div style={{ marginTop: '1rem' }}>
      {isEarning && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.75rem 1rem',
            marginBottom: '0.75rem',
            background: 'var(--color-gray-50, #f9fafb)',
            border: '1px solid var(--color-gray-200)',
            borderRadius: '0.5rem',
          }}
        >
          <label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Sample CTC</label>
          <Input
            value={previewCtc}
            onChange={(e) => setPreviewCtc(e.target.value)}
            placeholder="600000"
            style={{ maxWidth: '200px' }}
          />
          <span style={{ fontSize: '0.75rem', color: 'var(--color-gray-500)' }}>
            Used for formula previews in this panel.
          </span>
        </div>
      )}

      <h4 style={{ marginBottom: '0.5rem' }}>
        {kind === 'Earning' ? 'Earnings' : 'Deductions'} ({rows.length})
      </h4>

      <Table className="table-auto">
        <TableHeader>
          <TableRow>
            <TableHead style={{ width: '180px' }}>Name</TableHead>
            <TableHead>Formula</TableHead>
            <TableHead style={{ width: '110px' }}>Max</TableHead>
            <TableHead className="text-right" style={{ width: '140px' }}>Preview</TableHead>
            <TableHead className="text-right" style={{ width: '60px' }}> </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} style={{ textAlign: 'center', padding: '0.75rem', color: 'var(--color-gray-400)', fontSize: '0.75rem' }}>
                No {kind === 'Earning' ? 'earnings' : 'deductions'} yet — type a name in the row below and press the + button.
              </TableCell>
            </TableRow>
          )}
          {rows.map((row, i) => {
            const preview = previewValue(row)
            const capped = row.max_cap && !isNaN(parseFloat(row.max_cap)) && preview > parseFloat(row.max_cap)
              ? parseFloat(row.max_cap)
              : preview
            return (
              <TableRow key={row.localId}>
                <TableCell className="align-middle">
                  <NameSuggest
                    value={row.head_name || ''}
                    onChange={(v) => onChangeField(i, 'head_name', v)}
                    onPick={(picked) => onPickName(picked, i)}
                    suggestions={filteredPayHeads}
                    placeholder="basic, hra…"
                  />
                </TableCell>
                <TableCell className="align-middle">
                  <FormulaInput
                    value={row.formula_expression || ''}
                    onChange={(v) => onChangeField(i, 'formula_expression', v)}
                    payHeads={payHeads}
                    variables={variables}
                    placeholder="e.g., BASIC + HRA"
                    rows={1}
                  />
                </TableCell>
                <TableCell className="align-middle">
                  <Input
                    value={row.max_cap ?? ''}
                    onChange={(e) => onChangeField(i, 'max_cap', e.target.value)}
                    placeholder="∞"
                  />
                </TableCell>
                <TableCell className="text-right align-middle" style={{ fontFamily: 'var(--font-mono)' }}>
                  {formatCurrency(capped)}
                  {capped !== preview && (
                    <div style={{ fontSize: '0.7rem', color: 'var(--color-warning-600, #d97706)' }}>capped</div>
                  )}
                </TableCell>
                <TableCell className="text-right align-middle">
                  <button
                    type="button"
                    className="btn-icon btn-icon-danger"
                    onClick={() => onRemove(i)}
                    title="Remove row"
                  >
                    <Trash2 size={14} />
                  </button>
                </TableCell>
              </TableRow>
            )
          })}

          {/* Permanent input row at the bottom: type a name, click + to add. */}
          <AddRowInput
            kind={kind}
            payHeads={filteredPayHeads}
            onAddRow={onAddRow}
          />
        </TableBody>
      </Table>
    </div>
  )
})

/**
 * AddRowInput — single trailing row with a Name cell + + Add button.
 *
 * Behaviour:
 *   - Type a name → it's stored locally as the "draft".
 *   - Pick from the dropdown → the draft becomes the full payhead record
 *     (name + head_code + formula_expression + max_cap + pay_id).
 *   - Press + → adds a new row to the parent table, seeded with the draft.
 *     The new row comes in fully populated — including formula and max
 *     if the user picked an existing payhead.
 */
const AddRowInput = React.memo(function AddRowInput({ kind, payHeads, onAddRow }) {
  const [draftName, setDraftName] = useState('')
  const [draftFull, setDraftFull] = useState(null)

  const reset = () => {
    setDraftName('')
    setDraftFull(null)
  }

  const add = () => {
    const name = (draftName || '').trim()
    if (!name) return
    console.log('Adding new row:', { name, draftFull })
    onAddRow({
      head_name: name,
      head_code: draftFull?.head_code,
      formula_expression: draftFull?.formula_expression || '',
      max_cap: draftFull?.max_cap ?? '',
      pay_id: draftFull?.pay_id,
    })
    reset()
  }

  return (
    <TableRow style={{ background: 'var(--color-gray-50, #f9fafb)' }}>
      <TableCell colSpan={2} className="align-middle">
        <NameSuggest
          value={draftName}
          onChange={(v) => {
            setDraftName(v)
            // Manual typing clears any prior pick — user is composing fresh.
            if (draftFull && v !== draftFull.head_name) setDraftFull(null)
          }}
          onPick={(picked) => {
            if (!picked) return
            // "Create new" payload only carries head_name — clear full.
            if (picked.isNew) {
              setDraftName(picked.head_name || draftName)
              setDraftFull(null)
              add()
              return
            }
            setDraftName(picked.head_name)
            setDraftFull(picked)
            add()
          }}
          suggestions={payHeads}
          placeholder={kind === 'Earning' ? '+ Add earning… (type or pick)' : '+ Add deduction… (type or pick)'}
        />
      </TableCell>
      <TableCell className="align-middle" />
      <TableCell className="text-right align-middle" />
      <TableCell className="text-right align-middle">
        <button
          type="button"
          className="btn-icon"
          onClick={() => add()}
          disabled={!draftName.trim()}
          title="Add this payhead"
          style={{ opacity: draftName.trim() ? 1 : 0.4 }}
        >
          <Plus size={18} />
        </button>
      </TableCell>
    </TableRow>
  )
})
