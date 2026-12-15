'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

/**
 * Se llega aquí desde el correo de recuperación: /auth/callback ya abrió la
 * sesión, así que basta con actualizar la contraseña del usuario.
 */
export default function ResetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sessionMissing, setSessionMissing] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setLoading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setSessionMissing(true)
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setError(
        error.code === 'same_password'
          ? 'La contraseña nueva debe ser distinta a la anterior.'
          : 'No pudimos guardar tu contraseña. Inténtalo de nuevo.'
      )
      setLoading(false)
      return
    }

    router.push('/app')
    router.refresh()
  }

  if (sessionMissing) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-bold text-indigo mb-2">El enlace expiró</h1>
        <p className="text-ink-muted mb-6">
          Por seguridad, el enlace para cambiar la contraseña dura poco tiempo. Pide uno nuevo y úsalo apenas te llegue.
        </p>
        <Link href="/forgot-password" className="text-sm font-semibold text-violet underline-offset-2 hover:underline">
          Pedir un enlace nuevo
        </Link>
      </div>
    )
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-indigo mb-1">Crea tu contraseña nueva</h1>
      <p className="text-sm text-ink-muted mb-6">Elige una contraseña de al menos 8 caracteres.</p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-ink-soft mb-1.5">
            Contraseña nueva
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-line-strong px-3.5 py-2.5 text-sm text-ink placeholder-ink-faint outline-none focus:border-violet focus:ring-2 focus:ring-violet/30 transition-all"
            placeholder="Mínimo 8 caracteres"
          />
        </div>

        <div>
          <label htmlFor="confirmPassword" className="block text-sm font-medium text-ink-soft mb-1.5">
            Confirmar contraseña
          </label>
          <input
            id="confirmPassword"
            type="password"
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-xl border border-line-strong px-3.5 py-2.5 text-sm text-ink placeholder-ink-faint outline-none focus:border-violet focus:ring-2 focus:ring-violet/30 transition-all"
            placeholder="Repite tu contraseña"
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
          {loading ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    </>
  )
}
