import React, { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, ChevronDown, ChevronUp, Calculator, Check, X } from 'lucide-react'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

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

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto">
        <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
          <h1 className="text-gray-900 mb-0">Pay Head Configuration</h1>
        </div>
        <div className="text-center py-12 text-gray-500">Loading...</div>
      </div>
    )
  }

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <div>
          <h1 className="text-gray-900 mb-0">Pay Head Configuration</h1>
          <p className="text-gray-600 text-[0.9375rem]">Configure pay head calculation methods and settings</p>
        </div>
        <button onClick={() => setShowModal(true)} className={btnPrimary}>
          <Plus size={18} /> Add Pay Head
        </button>
      </div>

      <div className="flex flex-wrap gap-3 mb-6 items-center justify-between">
        <div className="flex gap-2 border-b-2 border-gray-200 overflow-x-auto">
          <button
            className={`px-5 py-3 bg-transparent border-0 border-b-2 text-[0.9375rem] font-medium cursor-pointer whitespace-nowrap transition-colors duration-150 inline-flex items-center gap-2 ${activeTab === 'all' ? 'text-blue-600 border-b-blue-600' : 'text-gray-600 border-b-transparent hover:text-gray-900'}`}
            onClick={() => setActiveTab('all')}
          >
            All ({payHeads.length})
          </button>
          {HEAD_TYPES.map(type => (
            <button
              key={type}
              className={`px-5 py-3 bg-transparent border-0 border-b-2 text-[0.9375rem] font-medium cursor-pointer whitespace-nowrap transition-colors duration-150 inline-flex items-center gap-2 ${activeTab === type ? 'text-blue-600 border-b-blue-600' : 'text-gray-600 border-b-transparent hover:text-gray-900'}`}
              onClick={() => setActiveTab(type)}
            >
              {type} ({payHeads.filter(ph => ph.head_type === type).length})
            </button>
          ))}
        </div>
        <div className="flex gap-4 items-center">
          <label className={checkboxInline}>
            <input type="checkbox" checked={includeInactive} onChange={(e) => setIncludeInactive(e.target.checked)} className="w-4 h-4 accent-blue-600" />
            <span>Include Inactive</span>
          </label>
          <input type="text" placeholder="Search..." value={searchFilter} onChange={(e) => setSearchFilter(e.target.value)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm min-w-[200px]" />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-5 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Code</th>
                <th className="px-5 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Name</th>
                <th className="px-5 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Type</th>
                <th className="px-5 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Calculation</th>
                <th className="px-5 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                <th className="px-5 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Config</th>
                <th className="px-5 py-4 text-left text-sm font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayHeads.length === 0 ? (
                <tr><td colSpan="7" className="text-center py-8 text-gray-400">No pay heads found.</td></tr>
              ) : filteredPayHeads.map(ph => (
                <React.Fragment key={ph.pay_id}>
                  <tr className="border-b border-gray-200 hover:bg-gray-50">
                    <td className="px-5 py-4 text-[0.9375rem] text-gray-900 font-mono font-semibold">{ph.head_code || '—'}</td>
                    <td className="px-5 py-4 text-[0.9375rem] text-gray-900 font-medium">{ph.head_name}</td>
                    <td className="px-5 py-4"><span className={`${badgeBase} ${getTypeBadgeClass(ph.head_type)}`}>{ph.head_type}</span></td>
                    <td className="px-5 py-4"><span className={`${badgeBase} ${getCalcMethodBadgeClass(ph.calculation_method)}`}>{ph.calculation_method || 'Fixed'}</span></td>
                    <td className="px-5 py-4"><span className={`${badgeBase} ${ph.is_active !== false ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{ph.is_active !== false ? 'Active' : 'Inactive'}</span></td>
                    <td className="px-5 py-4">
                      <button className={`${btnSecondary} ${btnSm}`} onClick={() => openConfigPanel(ph)}>
                        {expandedPayHead === ph.pay_id ? 'Hide Config' : 'Configure'}
                        {expandedPayHead === ph.pay_id ? <ChevronUp size={14} className="ml-1" /> : <ChevronDown size={14} className="ml-1" />}
                      </button>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex gap-2">
                        <button className={btnIcon} onClick={() => openEditModal(ph)} title="Edit Pay Head"><Edit size={16} /></button>
                        <button className={btnIconDanger} onClick={() => setConfirmDelete(ph.pay_id)} title="Delete Pay Head"><Trash2 size={16} /></button>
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
                          <div className="flex gap-4 flex-wrap">
                            <label className={checkboxInline}>
                              <input type="checkbox" checked={payHeadConfig?.is_esic_applicable} disabled className="w-4 h-4" />
                              <span>ESIC Applicable</span>
                            </label>
                            <label className={checkboxInline}>
                              <input type="checkbox" checked={payHeadConfig?.is_pf_applicable} disabled className="w-4 h-4" />
                              <span>PF Applicable</span>
                            </label>
                            <label className={checkboxInline}>
                              <input type="checkbox" checked={payHeadConfig?.is_manual_entry} disabled className="w-4 h-4" />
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
                <div className="mb-6 pb-6 border-b border-gray-200">
                  <h4 className="mb-4">Basic Information</h4>
                  <div className={formRowClass}>
                    <div className={formGroupClass}>
                      <label className={labelClass}>Pay Head Name *</label>
                      <input type="text" value={formData.head_name}
                        onChange={(e) => setFormData(prev => ({ ...prev, head_name: e.target.value }))}
                        placeholder="e.g., Basic Salary" required className={inputClass} />
                    </div>
                    <div className={formGroupClass}>
                      <label className={labelClass}>Head Code</label>
                      <input type="text" value={formData.head_code}
                        onChange={(e) => setFormData(prev => ({ ...prev, head_code: e.target.value }))}
                        placeholder="e.g., BASIC" className={inputClass} />
                    </div>
                  </div>
                  <div className={formRowClass}>
                    <div className={formGroupClass}>
                      <label className={labelClass}>Head Type *</label>
                      <select value={formData.head_type}
                        onChange={(e) => setFormData(prev => ({ ...prev, head_type: e.target.value }))}
                        required className={selectClass}>
                        {HEAD_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                      </select>
                    </div>
                    <div className={formGroupClass}>
                      <label className={`${checkboxInline} mt-6`}>
                        <input type="checkbox" checked={formData.is_active}
                          onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                          className="w-4 h-4 accent-blue-600" />
                        <span>Active</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Calculation Method */}
                <div className="mb-6 pb-6 border-b border-gray-200">
                  <h4 className="mb-4">Calculation Method</h4>
                  <div className={formGroupClass}>
                    <div className="flex gap-2 mb-4">
                      {CALC_METHODS.map(method => (
                        <button key={method} type="button"
                          className={`${btnBase} px-5 py-3 ${formData.calculation_method === method ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:border-gray-400'}`}
                          onClick={() => handleCalcMethodChange(method)}>
                          {method}
                        </button>
                      ))}
                    </div>

                    {formData.calculation_method === 'Fixed' && (
                      <div className={`${formGroupClass} max-w-[300px]`}>
                        <label className={labelClass}>Fixed Amount (₹)</label>
                        <input type="number" step="0.01" value={formData.fixed_amount}
                          onChange={(e) => setFormData(prev => ({ ...prev, fixed_amount: e.target.value }))}
                          placeholder="0.00" className={inputClass} />
                      </div>
                    )}

                    {formData.calculation_method === 'Percentage' && (
                      <div className="grid grid-cols-3 gap-4">
                        <div className={formGroupClass}>
                          <label className={labelClass}>Percentage (%)</label>
                          <input type="number" step="0.01" value={formData.percentage}
                            onChange={(e) => setFormData(prev => ({ ...prev, percentage: e.target.value }))}
                            placeholder="0.00" className={inputClass} />
                        </div>
                        <div className={formGroupClass}>
                          <label className={labelClass}>Maximum Cap (₹)</label>
                          <input type="number" step="0.01" value={formData.max_cap}
                            onChange={(e) => setFormData(prev => ({ ...prev, max_cap: e.target.value }))}
                            placeholder="No cap" className={inputClass} />
                        </div>
                        <div className={formGroupClass}>
                          <label className={labelClass}>Based On</label>
                          <div className="flex flex-col gap-2 mt-2">
                            <label className={checkboxInline}>
                              <input type="checkbox" checked={formData.is_ctc_based}
                                onChange={(e) => setFormData(prev => ({ ...prev, is_ctc_based: e.target.checked, is_gross_based: false }))}
                                className="w-4 h-4 accent-blue-600" />
                              <span>CTC Based</span>
                            </label>
                            <label className={checkboxInline}>
                              <input type="checkbox" checked={formData.is_gross_based}
                                onChange={(e) => setFormData(prev => ({ ...prev, is_gross_based: e.target.checked, is_ctc_based: false }))}
                                className="w-4 h-4 accent-blue-600" />
                              <span>Gross Based</span>
                            </label>
                          </div>
                        </div>
                      </div>
                    )}

                    {formData.calculation_method === 'Formula' && (
                      <div>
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
                      </div>
                    )}

                    {formData.calculation_method === 'Slab' && (
                      <div>
                        <div className="mb-4">
                          <label className="block text-sm font-medium mb-2">Slab Definition</label>
                          <table className="w-full text-sm border-collapse">
                            <thead>
                              <tr className="bg-gray-50">
                                <th className="px-2 py-2 text-left border-b border-gray-200">Range Start (₹)</th>
                                <th className="px-2 py-2 text-left border-b border-gray-200">Range End (₹)</th>
                                <th className="px-2 py-2 text-left border-b border-gray-200">Percentage (%)</th>
                                <th className="px-2 py-2 text-left border-b border-gray-200">Fixed Amount (₹)</th>
                                <th className="px-2 py-2 border-b border-gray-200"></th>
                              </tr>
                            </thead>
                            <tbody>
                              {formData.slabs.map((slab, index) => (
                                <tr key={index}>
                                  <td className="p-1"><input type="number" value={slab.range_start}
                                    onChange={(e) => handleSlabChange(index, 'range_start', e.target.value)}
                                    className="w-full px-2 py-2 border border-gray-300 rounded" /></td>
                                  <td className="p-1"><input type="number" value={slab.range_end}
                                    onChange={(e) => handleSlabChange(index, 'range_end', e.target.value)}
                                    className="w-full px-2 py-2 border border-gray-300 rounded" /></td>
                                  <td className="p-1"><input type="number" step="0.01" value={slab.percentage}
                                    onChange={(e) => handleSlabChange(index, 'percentage', e.target.value)}
                                    className="w-full px-2 py-2 border border-gray-300 rounded" /></td>
                                  <td className="p-1"><input type="number" step="0.01" value={slab.amount}
                                    onChange={(e) => handleSlabChange(index, 'amount', e.target.value)}
                                    className="w-full px-2 py-2 border border-gray-300 rounded" /></td>
                                  <td className="p-1"><button type="button" className={btnIconDanger}
                                    onClick={() => removeSlabRow(index)} disabled={formData.slabs.length <= 1}>
                                    <Trash2 size={14} /></button></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <button type="button" className={`${btnSecondary} ${btnSm}`} onClick={addSlabRow}>+ Add Slab Row</button>
                      </div>
                    )}

                    {formData.calculation_method === 'Prorata' && (
                      <div className="grid grid-cols-2 gap-4">
                        <div className={formGroupClass}>
                          <label className={labelClass}>Base *</label>
                          <select value={formData.prorata_base}
                            onChange={(e) => setFormData(prev => ({ ...prev, prorata_base: e.target.value }))}
                            className={selectClass}>
                            <option value="CTC">CTC</option>
                            <option value="BASIC">Basic Salary</option>
                            <option value="HRA">HRA</option>
                            <option value="GROSS">Gross</option>
                          </select>
                        </div>
                        <div className={`${formGroupClass} col-span-2`}>
                          <label className={labelClass}>Prorata Formula *</label>
                          <textarea value={formData.prorata_formula}
                            onChange={(e) => setFormData(prev => ({ ...prev, prorata_formula: e.target.value }))}
                            placeholder="e.g., ([CTC] / 30) * [DAYS_PRESENT]" rows={2}
                            className={`${inputClass} resize-y min-h-[80px] font-mono`} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Applicability Toggles */}
                <div>
                  <h4 className="mb-4">Applicability</h4>
                  <div className="flex gap-6 flex-wrap">
                    <label className={checkboxInline}>
                      <input type="checkbox" checked={formData.is_esic_applicable}
                        onChange={(e) => setFormData(prev => ({ ...prev, is_esic_applicable: e.target.checked }))}
                        className="w-4 h-4 accent-blue-600" />
                      <span>ESIC Applicable</span>
                    </label>
                    <label className={checkboxInline}>
                      <input type="checkbox" checked={formData.is_pf_applicable}
                        onChange={(e) => setFormData(prev => ({ ...prev, is_pf_applicable: e.target.checked }))}
                        className="w-4 h-4 accent-blue-600" />
                      <span>PF Applicable</span>
                    </label>
                    <label className={checkboxInline}>
                      <input type="checkbox" checked={formData.is_manual_entry}
                        onChange={(e) => setFormData(prev => ({ ...prev, is_manual_entry: e.target.checked }))}
                        className="w-4 h-4 accent-blue-600" />
                      <span>Manual Entry Allowed</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
                <button type="button" onClick={closeModal} className={btnSecondary}>Cancel</button>
                <button type="submit" className={btnPrimary}>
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
