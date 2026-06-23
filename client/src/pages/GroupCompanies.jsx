import React, { useState, useEffect } from 'react'

export default function GroupCompanies() {
  const [gcid, setGcid] = useState('')
  const [gname, setGname] = useState('')
  const [list, setList] = useState([])

  useEffect(() => {
    fetch('/api/group-companies')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/group-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ g_cid: gcid, g_company_name: gname })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setGcid('')
      setGname('')
    }
  }

  const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
  const btnPrimary = 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-[0.9375rem] font-medium border border-blue-600 bg-blue-600 text-white cursor-pointer transition-colors duration-150 hover:bg-blue-700 hover:border-blue-700'

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <h3 className="text-gray-900 mb-0">Group Companies</h3>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input placeholder="G CID" value={gcid} onChange={e => setGcid(e.target.value)} className={inputClass} />
        <input placeholder="Company Name" value={gname} onChange={e => setGname(e.target.value)} className={inputClass} />
        <button type="submit" className={btnPrimary}>Add</button>
      </form>
      <ul className="mt-4">
        {list.map((g) => (
          <li key={g.g_cid} className="py-3 px-3 border-b border-gray-100 last:border-b-0">
            {g.g_cid} - {g.g_company_name}
          </li>
        ))}
      </ul>
    </section>
  )
}
