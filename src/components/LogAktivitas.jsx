import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function LogAktivitas() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [pesanError, setPesanError] = useState('')

  useEffect(() => {
    muatLog()
  }, [])

  async function muatLog() {
    setLoading(true)
    setPesanError('')

    const { data, error } = await supabase
      .from('log_aktivitas')
      .select('*, profil_pengguna(nama_lengkap, peran)')
      .order('waktu', { ascending: false })
      .limit(50)

    if (error) {
      setPesanError('Gagal memuat log aktivitas: ' + error.message)
    } else {
      setLogs(data || [])
    }

    setLoading(false)
  }

  function formatTanggal(isoString) {
    if (!isoString) return '-'
    return new Date(isoString).toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Log Aktivitas</h2>
          <p className="text-sm text-slate-500">
            Catatan audit trail perubahan data pelanggan dan pencatatan meteran (50 aktivitas terbaru).
          </p>
        </div>

        <button
          type="button"
          onClick={muatLog}
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer self-start sm:self-auto"
        >
          Muat Ulang
        </button>
      </div>

      {pesanError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {pesanError}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat log aktivitas...
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada catatan log aktivitas.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((item) => {
              const labelAksi = item.jenis_aktivitas || 'AKTIVITAS'
              const waktuLog = item.waktu

              return (
                <div
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-50/70"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 font-mono">
                        {labelAksi}
                      </span>
                      <span className="text-xs font-medium text-slate-600">
                        oleh {item.profil_pengguna?.nama_lengkap || 'Petugas'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800">{item.keterangan}</p>
                  </div>

                  <div className="text-xs text-slate-400 whitespace-nowrap">
                    {formatTanggal(waktuLog)}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}