import React, { useState, useEffect } from 'react'

export default function OldPayHeads() {
  const [headName, setHeadName] = useState('')
  const [headType, setHeadType] = useState('Earning')
  const [list, setList] = useState([])

  useEffect(() => {
    fetch('/api/pay-heads')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/pay-heads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ head_name: headName, head_type: headType })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setHeadName('')
      setHeadType('Earning')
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
      <h3 className="text-gray-900 mb-0">Pay Heads</h3>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input
          placeholder="Pay Head Name"
          value={headName}
          onChange={e => setHeadName(e.target.value)}
          required
          className={inputClass}
        />
        <select value={headType} onChange={e => setHeadType(e.target.value)} required className={selectClass} style={selectStyle}>
          <option value="Earning">Earning</option>
          <option value="Deduction">Deduction</option>
        </select>
        <button type="submit" className={btnPrimary}>Add</button>
      </form>
      <ul className="mt-4">
        {list.map((p) => (
          <li key={p.pay_id} className="py-3 px-3 border-b border-gray-100 last:border-b-0">
            {p.head_name} ({p.head_type})
          </li>
        ))}
      </ul>
    </section>
  )
}
