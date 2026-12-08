import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const nextParam = searchParams.get('next') ?? '/app'
  // Solo rutas internas: evita redirecciones abiertas ("//otro-sitio.com")
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/app'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  // Enlace de recuperación vencido o ya usado: ofrecer pedir otro
  if (next === '/reset-password') {
    return NextResponse.redirect(`${origin}/forgot-password?error=link_expired`)
  }
  return NextResponse.redirect(`${origin}/login?error=confirmation_failed`)
}
