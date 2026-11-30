import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'

// Estilo mínimo a propósito: el diseño visual se decide más adelante (roadmap). Sin colores de
// marca, sin hover ni transiciones.

/** Page heading. */
export function Title({ children }: { children: ReactNode }) {
  return <h1 className="mb-4 text-xl font-bold">{children}</h1>
}

/** A labelled text input. */
export function Field({
  label,
  ...input
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="block">{label}</span>
      <input className="w-full max-w-xs border border-gray-400 px-2 py-1" {...input} />
    </label>
  )
}

/** A plain button. */
export function Button(button: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className="border border-gray-600 px-3 py-1 disabled:opacity-50" {...button} />
}

/** An error message, announced to screen readers; renders nothing without a message. */
export function ErrorMessage({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-red-700">
      {message}
    </p>
  ) : null
}
