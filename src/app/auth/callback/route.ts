import { NextRequest, NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  // Solo la plantilla de recuperación usa token_hash; otros tipos (magiclink, invite)
  // permitirían iniciar sesión en una cuenta ajena con un enlace enviado por otro.
  const rawType = searchParams.get('type')
  const type: EmailOtpType | null = rawType === 'recovery' ? 'recovery' : null
  const nextParam = searchParams.get('next') ?? '/app'
  // Solo rutas internas: evita redirecciones abiertas ("//otro-sitio.com")
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/app'

  // Enlace del correo con token_hash (plantilla de recuperación): funciona aunque el
  // correo se abra en otro dispositivo o navegador distinto al que pidió el enlace.
  if (tokenHash && type) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
  } else if (code) {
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
