import React, { useState, useEffect } from 'react'

export default function Departments() {
  const [deptName, setDeptName] = useState('')
  const [deptIdInput, setDeptIdInput] = useState('')
  const [deptIdDirty, setDeptIdDirty] = useState(false)
  const [list, setList] = useState([])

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
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  useEffect(() => {
    if (!deptIdDirty) setDeptIdInput(getNextId(list, 'dept_id', 'DEPT-', 4))
  }, [list, deptIdDirty])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dept_id: deptIdInput.trim() || undefined, dept_name: deptName })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setDeptName('')
      setDeptIdInput('')
      setDeptIdDirty(false)
    }
  }

  const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
  const btnPrimary = 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-[0.9375rem] font-medium border border-blue-600 bg-blue-600 text-white cursor-pointer transition-colors duration-150 hover:bg-blue-700 hover:border-blue-700'

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <h3 className="text-gray-900 mb-0">Departments</h3>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input
          placeholder="Department ID"
          value={deptIdInput}
          onChange={e => { setDeptIdInput(e.target.value); setDeptIdDirty(true) }}
          required
          className={inputClass}
        />
        <input
          placeholder="Department Name"
          value={deptName}
          onChange={e => setDeptName(e.target.value)}
          required
          className={inputClass}
        />
        <button type="submit" className={btnPrimary}>Add</button>
      </form>
      <ul className="mt-4">
        {list.map((d) => (
          <li key={d.dept_id} className="py-3 px-3 border-b border-gray-100 last:border-b-0">
            {d.dept_id} - {d.dept_name}
          </li>
        ))}
      </ul>
    </section>
  )
}
