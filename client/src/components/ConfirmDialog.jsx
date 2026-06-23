import React from 'react'
import { AlertTriangle } from 'lucide-react'

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'default',
  onConfirm,
  onCancel
}) {
  if (!isOpen) return null

  const isDanger = variant === 'danger'

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-[1000] p-6 animate-[fadeIn_0.2s_ease-out]"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white rounded-xl shadow-xl max-w-[400px] w-full max-h-[90vh] overflow-y-auto animate-[scaleIn_0.2s_ease-out] text-center"
      >
        <div
          className={`mx-auto mt-6 mb-4 w-16 h-16 rounded-full flex items-center justify-center ${
            isDanger ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
          }`}
        >
          <AlertTriangle size={48} />
        </div>
        <h2 className="mb-3 text-gray-900">{title}</h2>
        <p className="mb-6 text-gray-600 px-6">{message}</p>
        <div className="flex gap-3 justify-center pb-6">
          <button
            onClick={onCancel}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-[0.9375rem] font-medium border border-gray-300 bg-white text-gray-700 cursor-pointer transition-colors duration-150 hover:bg-gray-50 hover:border-gray-400"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-[0.9375rem] font-medium border cursor-pointer transition-colors duration-150 ${
              isDanger
                ? 'bg-red-600 text-white border-red-600 hover:bg-red-700 hover:border-red-700'
                : 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
