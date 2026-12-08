import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  if (code) {
    const store = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => store.getAll(),
          setAll: (list) =>
            list.forEach(({ name, value, options }) =>
              store.set(name, value, options)),
        },
      }
    )
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser()
      const done = (user?.user_metadata as { onboarded?: boolean } | undefined)?.onboarded
      if (!done && searchParams.get('mode') === 'in' && user && Date.now() - new Date(user.created_at).getTime() < 120000) {
        await supabase.rpc('delete_unregistered_self')
        await supabase.auth.signOut()
        return NextResponse.redirect(`${origin}/login?aviso=sin_cuenta`)
      }
      // Si venía de "Iniciar sesión con KRYPTON" (otra app), vuelve a la pantalla de permiso
      let next = ''
      try {
        next = decodeURIComponent(store.get('krypton-next')?.value ?? '')
      } catch {}
      if (done && /^\/oauth\/consent\?authorization_id=[\w-]{8,200}$/.test(next)) {
        store.set('krypton-next', '', { path: '/', maxAge: 0 })
        return NextResponse.redirect(`${origin}${next}`)
      }
      return NextResponse.redirect(`${origin}${done ? '/dashboard' : '/bienvenida'}`)
    }
  }
  return NextResponse.redirect(`${origin}/`)
}
