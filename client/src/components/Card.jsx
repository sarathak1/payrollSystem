import React from 'react'

export default function Card({ title, children }) {
  return (
    <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <h3 className="text-gray-900 mb-0">{title}</h3>
      {children}
    </section>
  )
}
