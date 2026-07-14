import React, { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, ChevronDown, ChevronUp, Calculator, Check, X } from 'lucide-react'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'
import FormulaInput from '../components/FormulaInput'

export default function PayHeadConfig() {
  const toast = useToast()
  const [payHeads, setPayHeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingPayHead, setEditingPayHead] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const [activeTab, setActiveTab] = useState('all')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [searchFilter, setSearchFilter] = useState('')

  const [expandedPayHead, setExpandedPayHead] = useState(null)
  const [payHeadConfig, setPayHeadConfig] = useState(null)

  const [previewCtc, setPreviewCtc] = useState('600000')
  const [previewResult, setPreviewResult] = useState(null)
  const [validationResult, setValidationResult] = useState(null)

  const [formData, setFormData] = useState({
    head_name: '', head_code: '', head_type: 'Income', calculation_method: 'Fixed',
    fixed_amount: '', percentage: '', max_cap: '', is_ctc_based: true, is_gross_based: false,
    formula_text: '',
    slabs: [{ range_start: 0, range_end: 300000, percentage: 0, amount: 0 }],
    prorata_base: 'CTC', prorata_formula: '',
    is_esic_applicable: false, is_pf_applicable: false, is_manual_entry: false, is_active: true
  })

  const HEAD_TYPES = ['Income', 'Deduction', 'Reimbursement']
  const CALC_METHODS = ['Fixed', 'Percentage', 'Formula', 'Slab', 'Prorata']

  useEffect(() => { fetchPayHeads() }, [])

  const fetchPayHeads = async () => {
    try {
      const res = await fetch('/api/pay-heads')
      const data = await res.json()
      setPayHeads(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error fetching pay heads:', err)
      toast.error('Failed to load pay heads')
    } finally { setLoading(false) }
  }

  const fetchPayHeadConfig = async (payHeadId) => {
    try {
      const res = await fetch(`/api/pay-heads/${payHeadId}/config`)
      if (res.ok) {
        const config = await res.json()
        setPayHeadConfig(config)
        setFormData(prev => ({
          ...prev,
          calculation_method: config.calculation_method || 'Fixed',
          fixed_amount: config.fixed_amount?.toString() || '',
          percentage: config.percentage?.toString() || '',
          max_cap: config.max_cap?.toString() || '',
          is_ctc_based: config.is_ctc_based !== false,
          is_gross_based: config.is_gross_based === true,
          formula_text: config.formula_text || '',
          slabs: config.slabs ? JSON.parse(config.slabs) : [{ range_start: 0, range_end: 300000, percentage: 0, amount: 0 }],
          prorata_base: config.prorata_base || 'CTC',
          prorata_formula: config.prorata_formula || '',
          is_esic_applicable: config.is_esic_applicable === true,
          is_pf_applicable: config.is_pf_applicable === true,
          is_manual_entry: config.is_manual_entry === true
        }))
      }
    } catch { toast.error('Failed to load configuration') }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      if (!formData.head_name.trim()) { toast.error('Pay head name is required'); return }
      const payload = {
        head_name: formData.head_name.trim(), head_type: formData.head_type, is_active: formData.is_active,
        calculation_method: formData.calculation_method
      }
      switch (formData.calculation_method) {
        case 'Fixed': payload.fixed_amount = formData.fixed_amount ? parseFloat(formData.fixed_amount) : 0; break
        case 'Percentage':
          payload.percentage = formData.percentage ? parseFloat(formData.percentage) : 0
          payload.max_cap = formData.max_cap ? parseFloat(formData.max_cap) : null
          payload.is_ctc_based = formData.is_ctc_based
          payload.is_gross_based = formData.is_gross_based
          break
        case 'Formula': payload.formula_text = formData.formula_text; break
        case 'Slab': payload.slabs = JSON.stringify(formData.slabs); break
        case 'Prorata':
          payload.prorata_base = formData.prorata_base
          payload.prorata_formula = formData.prorata_formula
          break
      }
      payload.is_esic_applicable = formData.is_esic_applicable
      payload.is_pf_applicable = formData.is_pf_applicable
      payload.is_manual_entry = formData.is_manual_entry

      const url = editingPayHead ? `/api/pay-heads/${editingPayHead.pay_id}` : '/api/pay-heads'
      const method = editingPayHead ? 'PUT' : 'POST'
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })

      if (res.ok) {
        const result = await res.json()
        if (editingPayHead) {
          setPayHeads(prev => prev.map(ph => ph.pay_id === editingPayHead.pay_id ? result : ph))
          toast.success('Pay head updated')
        } else {
          setPayHeads(prev => [...prev, result])
          toast.success('Pay head created')
        }
        closeModal()
      } else {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || 'Failed to save pay head')
      }
    } catch (err) {
      console.error('Error saving pay head:', err)
      toast.error('Error saving pay head')
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) return
    try {
      const res = await fetch(`/api/pay-heads/${confirmDelete}`, { method: 'DELETE' })
      if (res.ok) {
        setPayHeads(prev => prev.filter(ph => ph.pay_id !== confirmDelete))
        toast.success('Pay head deleted')
      } else {
        const err = await res.json().catch(() => ({}))
        toast.error(err.error || 'Failed to delete pay head')
      }
    } catch { toast.error('Error deleting pay head') }
    setConfirmDelete(null)
  }

  const handleValidateFormula = async () => {
    if (!formData.formula_text) { toast.warning('Enter a formula to validate'); return }
    try {
      const res = await fetch('/api/pay-heads/validate-formula', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formula_text: formData.formula_text, sample_ctc: parseFloat(previewCtc) || 600000 })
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

  const openEditModal = (payHead) => {
    setEditingPayHead(payHead)
    setFormData({
      head_name: payHead.head_name, head_code: payHead.head_code || '', head_type: payHead.head_type,
      calculation_method: payHead.calculation_method || 'Fixed',
      fixed_amount: payHead.fixed_amount?.toString() || '',
      percentage: payHead.percentage?.toString() || '',
      max_cap: payHead.max_cap?.toString() || '',
      is_ctc_based: payHead.is_ctc_based !== false,
      is_gross_based: payHead.is_gross_based === true,
      formula_text: payHead.formula_text || '',
      slabs: payHead.slabs ? (typeof payHead.slabs === 'string' ? JSON.parse(payHead.slabs) : payHead.slabs) : [{ range_start: 0, range_end: 300000, percentage: 0, amount: 0 }],
      prorata_base: payHead.prorata_base || 'CTC',
      prorata_formula: payHead.prorata_formula || '',
      is_esic_applicable: payHead.is_esic_applicable === true,
      is_pf_applicable: payHead.is_pf_applicable === true,
      is_manual_entry: payHead.is_manual_entry === true,
      is_active: payHead.is_active !== false
    })
    setShowModal(true)
  }

  const openConfigPanel = async (payHead) => {
    if (expandedPayHead === payHead.pay_id) {
      setExpandedPayHead(null)
      setPayHeadConfig(null)
    } else {
      setExpandedPayHead(payHead.pay_id)
      await fetchPayHeadConfig(payHead.pay_id)
    }
  }

  const closeModal = () => {
    setShowModal(false); setEditingPayHead(null)
    setFormData({
      head_name: '', head_code: '', head_type: 'Income', calculation_method: 'Fixed',
      fixed_amount: '', percentage: '', max_cap: '', is_ctc_based: true, is_gross_based: false,
      formula_text: '',
      slabs: [{ range_start: 0, range_end: 300000, percentage: 0, amount: 0 }],
      prorata_base: 'CTC', prorata_formula: '',
      is_esic_applicable: false, is_pf_applicable: false, is_manual_entry: false, is_active: true
    })
  }

  const handleSlabChange = (index, field, value) => {
    const newSlabs = [...formData.slabs]
    newSlabs[index] = { ...newSlabs[index], [field]: parseFloat(value) || 0 }
    setFormData(prev => ({ ...prev, slabs: newSlabs }))
  }

  const addSlabRow = () => {
    const lastSlab = formData.slabs[formData.slabs.length - 1]
    setFormData(prev => ({
      ...prev,
      slabs: [...prev.slabs, {
        range_start: lastSlab?.range_end || 0,
        range_end: (lastSlab?.range_end || 0) + 300000,
        percentage: 0, amount: 0
      }]
    }))
  }

  const removeSlabRow = (index) => {
    if (formData.slabs.length > 1) {
      setFormData(prev => ({ ...prev, slabs: prev.slabs.filter((_, i) => i !== index) }))
    }
  }

  const handleCalcMethodChange = (method) => {
    setFormData(prev => ({
      ...prev, calculation_method: method,
      fixed_amount: '', percentage: '', max_cap: '', formula_text: '',
      slabs: [{ range_start: 0, range_end: 300000, percentage: 0, amount: 0 }],
      prorata_base: 'CTC', prorata_formula: ''
    }))
  }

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

  const insertVariable = (code) => {
    setFormData(prev => ({ ...prev, formula_text: prev.formula_text + `[${code}]` }))
  }

  const filteredPayHeads = payHeads.filter(ph => {
    if (activeTab !== 'all' && ph.head_type !== activeTab) return false
    if (!includeInactive && ph.is_active === false) return false
    if (searchFilter) {
      const search = searchFilter.toLowerCase()
      return (
        ph.head_name?.toLowerCase().includes(search) ||
        ph.head_code?.toLowerCase().includes(search) ||
        ph.calculation_method?.toLowerCase().includes(search)
      )
    }
    return true
  })

  const getTypeBadgeClass = (type) => {
    switch (type) {
      case 'Income': return 'bg-green-50 text-green-700'
      case 'Deduction': return 'bg-red-50 text-red-700'
      case 'Reimbursement': return 'bg-blue-50 text-blue-600'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  const getCalcMethodBadgeClass = (method) => {
    switch (method) {
      case 'Fixed': return 'bg-blue-50 text-blue-600'
      case 'Percentage': return 'bg-green-50 text-green-700'
      case 'Formula': return 'bg-amber-50 text-amber-600'
      case 'Slab': return 'bg-gray-100 text-gray-700'
      case 'Prorata': return 'bg-blue-50 text-blue-600'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0)
  }

  if (loading) {
    return (
      <div className="page-container">
        <div className="page-header">
          <h1>Pay Head Configuration</h1>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <p>Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Pay Head Configuration</h1>
          <p>Configure pay head calculation methods and settings</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn btn-primary">
          <Plus size={18} /> Add Pay Head
        </button>
      </div>

      <div className="filters-row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="tabs" style={{ marginBottom: 0, flex: 1 }}>
          <button
            className={`tab ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            All ({payHeads.length})
          </button>
          {HEAD_TYPES.map(type => (
            <button
              key={type}
              className={`tab ${activeTab === type ? 'active' : ''}`}
              onClick={() => setActiveTab(type)}
            >
              {type} ({payHeads.filter(ph => ph.head_type === type).length})
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <label className="dashboard-card" style={{ padding: '0.5rem 0.75rem', flexDirection: 'row', gap: '0.5rem', display: 'inline-flex', alignItems: 'center', border: '1px solid var(--color-gray-300)', cursor: 'pointer' }}>
            <input type="checkbox" checked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }} />
            <span style={{ fontSize: '0.875rem', color: 'var(--color-gray-700)' }}>Include Inactive</span>
          </label>
          <input type="text" placeholder="Search..." value={searchFilter} onChange={(e) => setSearchFilter(e.target.value)} style={{ minWidth: '200px' }} />
        </div>
      </div>

      <div className="table-container">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Type</th>
                <th>Calculation</th>
                <th>Status</th>
                <th>Config</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayHeads.length === 0 ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-gray-400)' }}>No pay heads found.</td></tr>
              ) : filteredPayHeads.map(ph => (
                <React.Fragment key={ph.pay_id}>
                  <tr>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{ph.head_code || '—'}</td>
                    <td style={{ fontWeight: 500 }}>{ph.head_name}</td>
                    <td><span className={getTypeBadgeClass(ph.head_type)} style={{ display: 'inline-flex', alignItems: 'center', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.025em' }}>{ph.head_type}</span></td>
                    <td><span className={getCalcMethodBadgeClass(ph.calculation_method)} style={{ display: 'inline-flex', alignItems: 'center', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.025em' }}>{ph.calculation_method || 'Fixed'}</span></td>
                    <td><span className={ph.is_active !== false ? 'badge badge-success' : 'badge badge-danger'}>{ph.is_active !== false ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <button className="btn btn-secondary btn-sm" onClick={() => openConfigPanel(ph)}>
                        {expandedPayHead === ph.pay_id ? 'Hide Config' : 'Configure'}
                        {expandedPayHead === ph.pay_id ? <ChevronUp size={14} style={{ marginLeft: '0.25rem' }} /> : <ChevronDown size={14} style={{ marginLeft: '0.25rem' }} />}
                      </button>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button className="btn-icon" onClick={() => openEditModal(ph)} title="Edit Pay Head"><Edit size={16} /></button>
                        <button className="btn-icon btn-icon-danger" onClick={() => setConfirmDelete(ph.pay_id)} title="Delete Pay Head"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                  {expandedPayHead === ph.pay_id && (
                    <tr>
                      <td colSpan="7" className="bg-gray-50 p-6">
                        <div className="max-w-[800px]">
                          <h4 className="mb-4 text-gray-700">Configuration — {ph.head_name}</h4>
                          <div className="grid grid-cols-3 gap-3 mb-4">
                            {ph.calculation_method === 'Fixed' && (
                              <div className="p-4 bg-white rounded-lg border border-gray-200">
                                <div className="text-xs text-gray-500 mb-1">Fixed Amount</div>
                                <div className="text-xl font-semibold">{formatCurrency(payHeadConfig?.fixed_amount)}</div>
                              </div>
                            )}
                            {ph.calculation_method === 'Percentage' && (
                              <>
                                <div className="p-4 bg-white rounded-lg border border-gray-200">
                                  <div className="text-xs text-gray-500 mb-1">Percentage</div>
                                  <div className="text-xl font-semibold">{payHeadConfig?.percentage}%</div>
                                </div>
                                <div className="p-4 bg-white rounded-lg border border-gray-200">
                                  <div className="text-xs text-gray-500 mb-1">Max Cap</div>
                                  <div className="text-xl font-semibold">{payHeadConfig?.max_cap ? formatCurrency(payHeadConfig.max_cap) : 'None'}</div>
                                </div>
                                <div className="p-4 bg-white rounded-lg border border-gray-200">
                                  <div className="text-xs text-gray-500 mb-1">Based On</div>
                                  <div className="text-sm font-semibold">{payHeadConfig?.is_gross_based ? 'Gross' : (payHeadConfig?.is_ctc_based ? 'CTC' : 'Basic')}</div>
                                </div>
                              </>
                            )}
                            {ph.calculation_method === 'Formula' && (
                              <div className="col-span-3 p-4 bg-white rounded-lg border border-gray-200">
                                <div className="text-xs text-gray-500 mb-1">Formula</div>
                                <code className="text-sm bg-gray-100 px-4 py-2 rounded block font-mono">{payHeadConfig?.formula_text || 'Not configured'}</code>
                              </div>
                            )}
                            {ph.calculation_method === 'Slab' && (
                              <div className="col-span-3 p-4 bg-white rounded-lg border border-gray-200">
                                <div className="text-xs text-gray-500 mb-2">Slab Structure</div>
                                {payHeadConfig?.slabs && (
                                  <table className="w-full text-sm">
                                    <thead>
                                      <tr className="bg-gray-50">
                                        <th className="px-2 py-2 text-left">Range Start</th>
                                        <th className="px-2 py-2 text-left">Range End</th>
                                        <th className="px-2 py-2 text-left">Percentage</th>
                                        <th className="px-2 py-2 text-left">Fixed Amount</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {JSON.parse(payHeadConfig.slabs).map((slab, i) => (
                                        <tr key={i}>
                                          <td className="px-2 py-2">{formatCurrency(slab.range_start)}</td>
                                          <td className="px-2 py-2">{formatCurrency(slab.range_end)}</td>
                                          <td className="px-2 py-2">{slab.percentage}%</td>
                                          <td className="px-2 py-2">{formatCurrency(slab.amount)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                )}
                              </div>
                            )}
                            {ph.calculation_method === 'Prorata' && (
                              <>
                                <div className="p-4 bg-white rounded-lg border border-gray-200">
                                  <div className="text-xs text-gray-500 mb-1">Base</div>
                                  <div className="text-sm font-semibold">{payHeadConfig?.prorata_base || 'CTC'}</div>
                                </div>
                                <div className="col-span-2 p-4 bg-white rounded-lg border border-gray-200">
                                  <div className="text-xs text-gray-500 mb-1">Prorata Formula</div>
                                  <code className="text-sm bg-gray-100 px-4 py-2 rounded block font-mono">{payHeadConfig?.prorata_formula || 'Not configured'}</code>
                                </div>
                              </>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)' }}>
                              <input type="checkbox" checked={payHeadConfig?.is_esic_applicable} disabled style={{ width: '1rem', height: '1rem' }} />
                              <span>ESIC Applicable</span>
                            </label>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)' }}>
                              <input type="checkbox" checked={payHeadConfig?.is_pf_applicable} disabled style={{ width: '1rem', height: '1rem' }} />
                              <span>PF Applicable</span>
                            </label>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)' }}>
                              <input type="checkbox" checked={payHeadConfig?.is_manual_entry} disabled style={{ width: '1rem', height: '1rem' }} />
                              <span>Manual Entry</span>
                            </label>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[1000] p-6 animate-[fadeIn_0.2s_ease-out]" onClick={closeModal}>
          <div className="bg-white rounded-xl shadow-xl max-w-[900px] w-full max-h-[90vh] overflow-y-auto animate-[scaleIn_0.2s_ease-out]" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-gray-200">
              <h2 className="m-0 text-gray-900">{editingPayHead ? 'Edit Pay Head' : 'Add Pay Head'}</h2>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="p-6">
                {/* Basic Info */}
                <div style={{ marginBottom: '1.5rem', paddingBottom: '1.5rem', borderBottom: '1px solid var(--color-gray-200)' }}>
                  <h4 style={{ marginBottom: '1rem' }}>Basic Information</h4>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Pay Head Name *</label>
                      <input type="text" value={formData.head_name}
                        onChange={(e) => setFormData(prev => ({ ...prev, head_name: e.target.value }))}
                        placeholder="e.g., Basic Salary" required />
                    </div>
                    <div className="form-group">
                      <label>Head Code</label>
                      <input type="text" value={formData.head_code}
                        onChange={(e) => setFormData(prev => ({ ...prev, head_code: e.target.value }))}
                        placeholder="e.g., BASIC" />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Head Type *</label>
                      <select value={formData.head_type}
                        onChange={(e) => setFormData(prev => ({ ...prev, head_type: e.target.value }))}
                        required>
                        {HEAD_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)', cursor: 'pointer', marginTop: '1.5rem' }}>
                        <input type="checkbox" checked={formData.is_active}
                          onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                          style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }} />
                        <span>Active</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Calculation Method */}
                <div style={{ marginBottom: '1.5rem', paddingBottom: '1.5rem', borderBottom: '1px solid var(--color-gray-200)' }}>
                  <h4 style={{ marginBottom: '1rem' }}>Calculation Method</h4>
                  <div className="form-group">
                    <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                      {CALC_METHODS.map(method => (
                        <button key={method} type="button"
                          className={formData.calculation_method === method ? 'btn btn-primary' : 'btn btn-secondary'}
                          onClick={() => handleCalcMethodChange(method)}>
                          {method}
                        </button>
                      ))}
                    </div>

                    {formData.calculation_method === 'Fixed' && (
                      <div className="form-group" style={{ maxWidth: '300px' }}>
                        <label>Fixed Amount (₹)</label>
                        <input type="number" step="0.01" value={formData.fixed_amount}
                          onChange={(e) => setFormData(prev => ({ ...prev, fixed_amount: e.target.value }))}
                          placeholder="0.00" />
                      </div>
                    )}

                    {formData.calculation_method === 'Percentage' && (
                      <div className="form-row">
                        <div className="form-group">
                          <label>Percentage (%)</label>
                          <input type="number" step="0.01" value={formData.percentage}
                            onChange={(e) => setFormData(prev => ({ ...prev, percentage: e.target.value }))}
                            placeholder="0.00" />
                        </div>
                        <div className="form-group">
                          <label>Maximum Cap (₹)</label>
                          <input type="number" step="0.01" value={formData.max_cap}
                            onChange={(e) => setFormData(prev => ({ ...prev, max_cap: e.target.value }))}
                            placeholder="No cap" />
                        </div>
                        <div className="form-group">
                          <label>Based On</label>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)', cursor: 'pointer' }}>
                              <input type="checkbox" checked={formData.is_ctc_based}
                                onChange={(e) => setFormData(prev => ({ ...prev, is_ctc_based: e.target.checked, is_gross_based: false }))}
                                style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }} />
                              <span>CTC Based</span>
                            </label>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)', cursor: 'pointer' }}>
                              <input type="checkbox" checked={formData.is_gross_based}
                                onChange={(e) => setFormData(prev => ({ ...prev, is_gross_based: e.target.checked, is_ctc_based: false }))}
                                style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }} />
                              <span>Gross Based</span>
                            </label>
                          </div>
                        </div>
                      </div>
                    )}

                    {formData.calculation_method === 'Formula' && (
                      <div>
                        <div className="form-group">
                          <label>Formula *</label>
                          <FormulaInput
                            value={formData.formula_text}
                            onChange={(v) => setFormData(prev => ({ ...prev, formula_text: v }))}
                            payHeads={payHeads}
                            variables={VARIABLES}
                            placeholder="e.g., [CTC] * 0.4 or [BASIC] + [HRA]"
                            rows={3}
                          />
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
                        )}
                      </div>
                    )}

                    {formData.calculation_method === 'Slab' && (
                      <div>
                        <div style={{ marginBottom: '1rem' }}>
                          <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.5rem' }}>Slab Definition</label>
                          <table style={{ fontSize: '0.875rem', borderCollapse: 'collapse', width: '100%' }}>
                            <thead>
                              <tr>
                                <th style={{ padding: '0.5rem', textAlign: 'left' }}>Range Start (₹)</th>
                                <th style={{ padding: '0.5rem', textAlign: 'left' }}>Range End (₹)</th>
                                <th style={{ padding: '0.5rem', textAlign: 'left' }}>Percentage (%)</th>
                                <th style={{ padding: '0.5rem', textAlign: 'left' }}>Fixed Amount (₹)</th>
                                <th></th>
                              </tr>
                            </thead>
                            <tbody>
                              {formData.slabs.map((slab, index) => (
                                <tr key={index}>
                                  <td style={{ padding: '0.25rem' }}><input type="number" value={slab.range_start}
                                    onChange={(e) => handleSlabChange(index, 'range_start', e.target.value)} /></td>
                                  <td style={{ padding: '0.25rem' }}><input type="number" value={slab.range_end}
                                    onChange={(e) => handleSlabChange(index, 'range_end', e.target.value)} /></td>
                                  <td style={{ padding: '0.25rem' }}><input type="number" step="0.01" value={slab.percentage}
                                    onChange={(e) => handleSlabChange(index, 'percentage', e.target.value)} /></td>
                                  <td style={{ padding: '0.25rem' }}><input type="number" step="0.01" value={slab.amount}
                                    onChange={(e) => handleSlabChange(index, 'amount', e.target.value)} /></td>
                                  <td style={{ padding: '0.25rem' }}><button type="button" className="btn-icon btn-icon-danger"
                                    onClick={() => removeSlabRow(index)} disabled={formData.slabs.length <= 1}>
                                    <Trash2 size={14} /></button></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={addSlabRow}>+ Add Slab Row</button>
                      </div>
                    )}

                    {formData.calculation_method === 'Prorata' && (
                      <div className="form-row">
                        <div className="form-group">
                          <label>Base *</label>
                          <select value={formData.prorata_base}
                            onChange={(e) => setFormData(prev => ({ ...prev, prorata_base: e.target.value }))}>
                            <option value="CTC">CTC</option>
                            <option value="BASIC">Basic Salary</option>
                            <option value="HRA">HRA</option>
                            <option value="GROSS">Gross</option>
                          </select>
                        </div>
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                          <label>Prorata Formula *</label>
                          <FormulaInput
                            value={formData.prorata_formula}
                            onChange={(v) => setFormData(prev => ({ ...prev, prorata_formula: v }))}
                            payHeads={payHeads}
                            variables={VARIABLES}
                            placeholder="e.g., ([CTC] / 30) * [DAYS_PRESENT]"
                            rows={2}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Applicability Toggles */}
                <div>
                  <h4 style={{ marginBottom: '1rem' }}>Applicability</h4>
                  <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={formData.is_esic_applicable}
                        onChange={(e) => setFormData(prev => ({ ...prev, is_esic_applicable: e.target.checked }))}
                        style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }} />
                      <span>ESIC Applicable</span>
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={formData.is_pf_applicable}
                        onChange={(e) => setFormData(prev => ({ ...prev, is_pf_applicable: e.target.checked }))}
                        style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }} />
                      <span>PF Applicable</span>
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', border: '1px solid var(--color-gray-300)', borderRadius: '0.5rem', background: 'white', color: 'var(--color-gray-700)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={formData.is_manual_entry}
                        onChange={(e) => setFormData(prev => ({ ...prev, is_manual_entry: e.target.checked }))}
                        style={{ width: '1rem', height: '1rem', accentColor: 'var(--color-primary-600)' }} />
                      <span>Manual Entry Allowed</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={closeModal} className="btn btn-secondary">Cancel</button>
                <button type="submit" className="btn btn-primary">
                  {editingPayHead ? 'Update Pay Head' : 'Create Pay Head'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDelete !== null}
        title="Delete Pay Head"
        message="Are you sure you want to delete this pay head? This action cannot be undone."
        confirmText="Delete" cancelText="Cancel" variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  )
}
