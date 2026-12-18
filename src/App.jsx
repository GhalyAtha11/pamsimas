import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import Login from './components/Login'
import DashboardRingkasan from './components/DashboardRingkasan'
import ManajemenPelanggan from './components/ManajemenPelanggan'
import InputMeteran from './components/InputMeteran'
import RiwayatCetak from './components/RiwayatCetak'
import LogAktivitas from './components/LogAktivitas'

function App() {
  const [session, setSession] = useState(null)
  const [profil, setProfil] = useState(null)
  const [loadingAwal, setLoadingAwal] = useState(true)
  const [menuAktif, setMenuAktif] = useState('dashboard')

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session?.user) {
        ambilProfil(session.user.id)
      } else {
        setLoadingAwal(false)
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session?.user) {
        ambilProfil(session.user.id)
      } else {
        setProfil(null)
        setLoadingAwal(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function ambilProfil(userId) {
    const { data, error } = await supabase
      .from('profil_pengguna')
      .select('nama_lengkap, peran')
      .eq('id', userId)
      .single()

    if (!error && data) {
      setProfil(data)
    }
    setLoadingAwal(false)
  }

  async function handleLogout() {
    await supabase.auth.signOut()
  }

  if (loadingAwal) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-slate-600 text-sm">Memuat sesi...</p>
      </div>
    )
  }

  if (!session) {
    return <Login />
  }

  const peranAktif = profil?.peran || 'petugas'

  const daftarMenu = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'pelanggan', label: 'Data Pelanggan' },
    { id: 'meteran', label: 'Input Meteran' },
    { id: 'riwayat', label: 'Riwayat & Cetak' },
    { id: 'log', label: 'Log Aktivitas' },
  ]

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 print:bg-white">
      <header className="print:hidden bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Pamsimas Tirta Makmur
          </h1>
          <p className="text-xs text-slate-500">
            Sistem Pencatatan Meteran & Tagihan Air
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-medium text-slate-800">
              {profil?.nama_lengkap || session.user.email}
            </p>
            <span className="inline-block text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">
              {peranAktif}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </header>

      <nav className="print:hidden bg-white border-b border-slate-200 px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap gap-2 py-2">
          {daftarMenu.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMenuAktif(m.id)}
              className={`px-4 py-2 rounded-xl text-sm font-medium cursor-pointer ${
                menuAktif === m.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-6xl mx-auto p-6 print:p-0 print:max-w-none">
        {menuAktif === 'dashboard' && (
          <DashboardRingkasan onPindahMenu={setMenuAktif} />
        )}
        {menuAktif === 'pelanggan' && (
          <ManajemenPelanggan
            userId={session.user.id}
            peran={peranAktif}
          />
        )}
        {menuAktif === 'meteran' && (
          <InputMeteran
            userId={session.user.id}
            peran={peranAktif}
          />
        )}
        {menuAktif === 'riwayat' && <RiwayatCetak />}
        {menuAktif === 'log' && <LogAktivitas />}
      </main>
    </div>
  )
}

export default App