import React, { useState, useEffect } from 'react'

export default function Designations() {
  const [desigName, setDesigName] = useState('')
  const [deptId, setDeptId] = useState('')
  const [desigIdInput, setDesigIdInput] = useState('')
  const [desigIdDirty, setDesigIdDirty] = useState(false)
  const [list, setList] = useState([])
  const [departments, setDepartments] = useState([])

  const getNextId = (items, key, prefix, pad) => {
    const maxValue = items.reduce((max, item) => {
      const raw = item?.[key]
      if (typeof raw !== 'string' || !raw.startsWith(prefix)) return max
      const parsed = parseInt(raw.slice(prefix.length), 10)
      if (Number.isNaN(parsed)) return max
      return Math.max(max, parsed)
    }, 0)
    return `${prefix}${String(maxValue + 1).padStart(pad, '0')}`
  }

  useEffect(() => {
    fetch('/api/departments')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setDepartments(d) : setDepartments([]))
      .catch(() => setDepartments([]))
  }, [])

  useEffect(() => {
    fetch('/api/designations')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  useEffect(() => {
    if (!desigIdDirty) setDesigIdInput(getNextId(list, 'desig_id', 'DESG-', 4))
  }, [list, desigIdDirty])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/designations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ desig_id: desigIdInput.trim() || undefined, desig_name: desigName, dept_id: deptId })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setDesigName('')
      setDeptId('')
      setDesigIdInput('')
      setDesigIdDirty(false)
    }
  }

  const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
  const selectClass = `${inputClass} appearance-none cursor-pointer pr-8`
  const selectStyle = {
    backgroundImage:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236B7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E\")",
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 0.75rem center',
    paddingRight: '2rem'
  }
  const btnPrimary = 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-[0.9375rem] font-medium border border-blue-600 bg-blue-600 text-white cursor-pointer transition-colors duration-150 hover:bg-blue-700 hover:border-blue-700'

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <h3 className="text-gray-900 mb-0">Designations</h3>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input
          placeholder="Designation ID"
          value={desigIdInput}
          onChange={e => { setDesigIdInput(e.target.value); setDesigIdDirty(true) }}
          required
          className={inputClass}
        />
        <input
          placeholder="Designation Name"
          value={desigName}
          onChange={e => setDesigName(e.target.value)}
          required
          className={inputClass}
        />
        <select value={deptId} onChange={e => setDeptId(e.target.value)} required className={selectClass} style={selectStyle}>
          <option value="">Select Department</option>
          {departments.filter(dept => dept.is_active !== false).map(dept => (
            <option key={dept.dept_id} value={dept.dept_id}>
              {dept.dept_name}
            </option>
          ))}
        </select>
        <button type="submit" className={btnPrimary}>Add</button>
      </form>
      <ul className="mt-4">
        {list.map((d) => (
          <li key={d.desig_id} className="py-3 px-3 border-b border-gray-100 last:border-b-0">
            {d.desig_id} - {d.desig_name} - {d.department?.dept_name || `Dept: ${d.dept_id} (missing)`}
          </li>
        ))}
      </ul>
    </section>
  )
}
