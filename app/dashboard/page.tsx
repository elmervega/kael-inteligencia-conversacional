// app/dashboard/page.tsx
import type { Metadata } from 'next'
import { auth } from '@/lib/auth'

// El template en layout.tsx resuelve esto como "Inicio | Kael"
export const metadata: Metadata = {
  title: 'Inicio',
  robots: { index: false },
}
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import KaelConfigForm from '@/components/dashboard/KaelConfigForm'
import DeleteAccountButton from '@/components/dashboard/DeleteAccountButton'

async function getStats(userId: string) {
  const [user, totalMessages] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
    // Cada respuesta del chat web registra una fila en api_usage
    prisma.apiUsage.count({ where: { userId } }),
  ])

  const daysSince = user?.createdAt
    ? Math.floor((Date.now() - user.createdAt.getTime()) / 86400000)
    : 0

  return { totalMessages, daysSince }
}

export default async function DashboardPage() {
  const session = await auth()
  if (!session?.user?.id) {
    console.error('[dashboard/page] session.user.id missing — session:', JSON.stringify({ user: session?.user }))
    redirect('/login')
  }

  const isPro = (session.user as any).plan === 'pro'

  const stats = await getStats(session.user.id)

  const firstName = session.user.name?.split(' ')[0] ?? 'Usuario'

  const memberSinceDate = new Date(Date.now() - stats.daysSince * 86400000)
  const memberSince = memberSinceDate.toLocaleDateString('es', { month: 'short', year: 'numeric' })

  return (
    <div className="p-4 sm:p-8 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white tracking-tight mb-1">
          Hola, {firstName} 👋
        </h1>
        <p className="text-zinc-500 text-sm">Bienvenido de vuelta — Kael está listo para ti</p>
      </div>

      {/* Chat CTA */}
      <Link
        href="/dashboard/chat"
        className="flex items-center justify-between mb-6 px-5 py-4 rounded-2xl border border-indigo-900/40 bg-gradient-to-r from-[#0d0b2a] to-[#111] hover:border-indigo-700/60 hover:from-[#13113a] transition-all duration-200 group"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-indigo-950/60 border border-indigo-900/50 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-5 h-5 text-indigo-400">
              <path d="M12 2L5 9L12 16L19 9L12 2Z" />
              <path d="M12 22L5 15L12 8L19 15L12 22Z" />
              <path d="M5 9L19 9" /><path d="M5 15L19 15" /><path d="M12 8L12 16" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Habla con Kael</p>
            <p className="text-xs text-zinc-500">Tu asistente inteligente está listo</p>
          </div>
        </div>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 text-zinc-600 group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all">
          <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-7">
        {[
          { label: 'Mensajes', value: stats.totalMessages, sub: 'Respuestas de Kael en el chat', icon: '💬', accent: true },
          { label: 'Días con Kael', value: stats.daysSince, sub: `Miembro desde ${memberSince}`, icon: '📅', accent: false },
        ].map(s => (
          <div key={s.label} className={`relative rounded-xl p-4 sm:p-5 border overflow-hidden ${s.accent ? 'bg-gradient-to-br from-[#13113a] to-[#111] border-[#2a2560]' : 'bg-[#111] border-[#1e1e1e]'}`}>
            <div className="absolute top-3 right-3 text-xl opacity-40">{s.icon}</div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2 whitespace-normal break-words pr-8">{s.label}</p>
            <p className="text-3xl font-bold text-white">{s.value}</p>
            <p className="text-xs text-zinc-400 mt-1 whitespace-normal">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Main grid */}
      <div className="max-w-3xl mb-5">
        <KaelConfigForm isPro={isPro} />
      </div>
      {/* Danger zone */}
      <div className="max-w-xs">
        <DeleteAccountButton email={session.user.email!} />
      </div>
    </div>
  )
}
