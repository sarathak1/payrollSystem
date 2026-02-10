import React from 'react'
import GroupCompanies from './GroupCompanies'
import SubCompanies from './SubCompanies'
import Branches from './Branches'
import Departments from './Departments'
import Designations from './Designations'
import ShiftTimings from './ShiftTimings'
import PayHeads from './PayHeads'
import Employees from './Employees'

export default function MastersDashboard() {
  return (
    <div className="masters-dashboard">
      <h2>Masters Dashboard</h2>
      <section className="cards-grid">
        <GroupCompanies />
        <SubCompanies />
        <Branches />
        <Departments />
        <Designations />
        <ShiftTimings />
        <PayHeads />
        <Employees />
      </section>
    </div>
  )
}
