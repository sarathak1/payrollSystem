import React, { useState, useEffect } from 'react'

export default function ShiftTimings() {
  const [shiftName, setShiftName] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [minHrsHalfDay, setMinHrsHalfDay] = useState('')
  const [minHrsFullDay, setMinHrsFullDay] = useState('')
  const [list, setList] = useState([])

  useEffect(() => {
    fetch('/api/shift-timings')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/shift-timings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        shift_name: shiftName, 
        start_time: startTime, 
        end_time: endTime,
        min_hrs_half_day: parseFloat(minHrsHalfDay),
        min_hrs_full_day: parseFloat(minHrsFullDay)
      })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setShiftName('')
      setStartTime('')
      setEndTime('')
      setMinHrsHalfDay('')
      setMinHrsFullDay('')
    }
  }

  return (
    <div className="card">
      <h3>Shift Timings</h3>
      <form onSubmit={submit} className="form">
        <input 
          placeholder="Shift Name" 
          value={shiftName} 
          onChange={e => setShiftName(e.target.value)} 
          required
        />
        <input 
          type="time" 
          placeholder="Start Time" 
          value={startTime} 
          onChange={e => setStartTime(e.target.value)} 
          required
        />
        <input 
          type="time" 
          placeholder="End Time" 
          value={endTime} 
          onChange={e => setEndTime(e.target.value)} 
          required
        />
        <input 
          type="number" 
          step="0.5"
          placeholder="Min Hrs Half Day" 
          value={minHrsHalfDay} 
          onChange={e => setMinHrsHalfDay(e.target.value)} 
          required
        />
        <input 
          type="number" 
          step="0.5"
          placeholder="Min Hrs Full Day" 
          value={minHrsFullDay} 
          onChange={e => setMinHrsFullDay(e.target.value)} 
          required
        />
        <button type="submit">Add</button>
      </form>
      <ul>
        {list.map((s) => (
          <li key={s.shift_id}>
            {s.shift_name} ({s.start_time} - {s.end_time})
          </li>
        ))}
      </ul>
    </div>
  )
}
