import React from "react";
import { X } from "lucide-react";

export default function Modal({ open, onClose, title, children, maxWidth = "max-w-xl" }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className={`card-surface w-full ${maxWidth} max-h-[90vh] overflow-y-auto p-6 shadow-2xl`}>
        <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
          <h3 className="font-display text-lg font-bold text-stone-900 dark:text-white">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
