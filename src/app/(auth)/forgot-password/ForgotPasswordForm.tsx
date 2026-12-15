'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export function ForgotPasswordForm({ linkExpired }: { linkExpired: boolean }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      // El link del correo pasa por /auth/callback, que abre la sesión y
      // lleva a /reset-password para elegir la contraseña nueva.
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    })

    setLoading(false)
    if (error) {
      setError(
        error.status === 429
          ? 'Ya te enviamos un correo hace poco. Espera un minuto antes de pedir otro.'
          : 'No pudimos enviar el correo. Inténtalo de nuevo en unos minutos.'
      )
      return
    }
    // Mismo mensaje exista o no la cuenta, para no revelar qué correos están registrados.
    setSent(true)
  }

  if (sent) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-bold text-indigo mb-2">Revisa tu correo</h1>
        <p className="text-ink-muted mb-6">
          Si <strong className="text-ink">{email}</strong> tiene una cuenta en Gotu, te llegará un correo con un enlace
          para crear una contraseña nueva. Si no lo ves, revisa la carpeta de spam.
        </p>
        <Link href="/login" className="text-sm font-semibold text-violet underline-offset-2 hover:underline">
          Volver a iniciar sesión
        </Link>
      </div>
    )
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-indigo mb-1">¿Olvidaste tu contraseña?</h1>
      <p className="text-sm text-ink-muted mb-6">
        Escribe el correo con el que creaste tu cuenta y te enviaremos un enlace para crear una nueva.
      </p>

      {linkExpired && (
        <div className="mb-4 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
          El enlace que usaste expiró o ya fue usado. Pide uno nuevo aquí.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-ink-soft mb-1.5">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-line-strong px-3.5 py-2.5 text-sm text-ink placeholder-ink-faint outline-none focus:border-violet focus:ring-2 focus:ring-violet/30 transition-all"
            placeholder="tu@email.com"
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-indigo px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? 'Enviando…' : 'Enviar enlace'}
        </button>

        <p className="text-sm text-center text-ink-muted">
          <Link href="/login" className="text-violet underline-offset-2 hover:underline font-semibold">
            Volver a iniciar sesión
          </Link>
        </p>
      </form>
    </>
  )
}
