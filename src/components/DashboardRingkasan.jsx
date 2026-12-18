import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

export default function DashboardRingkasan({ onPindahMenu }) {
  const sekarang = new Date()
  const [bulan, setBulan] = useState(sekarang.getMonth() + 1)
  const [tahun, setTahun] = useState(sekarang.getFullYear())

  const [pelangganList, setPelangganList] = useState([])
  const [kelompokList, setKelompokList] = useState([])
  const [tagihanPeriode, setTagihanPeriode] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    muatDashboard()
  }, [bulan, tahun])

  async function muatDashboard() {
    setLoading(true)

    const [resPlg, resKelompok, resTagihan] = await Promise.all([
      supabase.from('pelanggan').select('id, aktif, kelompok_id'),
      supabase.from('kelompok_wilayah').select('*'),
      supabase
        .from('pencatatan_tagihan')
        .select('*, pelanggan(kelompok_id)')
        .eq('bulan', Number(bulan))
        .eq('tahun', Number(tahun)),
    ])

    if (!resPlg.error) setPelangganList(resPlg.data || [])
    if (!resKelompok.error) {
      const urutan = (resKelompok.data || []).sort((a, b) => {
        if (a.nama_kelompok === 'Yadika') return 1
        if (b.nama_kelompok === 'Yadika') return -1
        return a.nama_kelompok.localeCompare(b.nama_kelompok, 'id', {
          numeric: true,
        })
      })
      setKelompokList(urutan)
    }
    if (!resTagihan.error) setTagihanPeriode(resTagihan.data || [])

    setLoading(false)
  }

  const pelangganAktif = pelangganList.filter((p) => p.aktif).length
  const totalTercatat = tagihanPeriode.length
  const totalPemakaianM3 = tagihanPeriode.reduce(
    (acc, item) => acc + Number(item.pemakaian_m3 || 0),
    0
  )
  const totalNominalTagihan = tagihanPeriode.reduce(
    (acc, item) => acc + Number(item.total_tagihan || 0),
    0
  )

  const rekapKelompok = kelompokList.map((k) => {
    const wargaKelompok = pelangganList.filter(
      (p) => p.aktif && p.kelompok_id === k.id
    ).length
    const tagihanKelompok = tagihanPeriode.filter(
      (t) => t.pelanggan?.kelompok_id === k.id
    )
    const pakaiM3 = tagihanKelompok.reduce(
      (acc, item) => acc + Number(item.pemakaian_m3 || 0),
      0
    )
    const nominal = tagihanKelompok.reduce(
      (acc, item) => acc + Number(item.total_tagihan || 0),
      0
    )

    return {
      ...k,
      wargaKelompok,
      tercatat: tagihanKelompok.length,
      pakaiM3,
      nominal,
    }
  })

  return (
    <div className="space-y-6">
      {/* Header & Filter Periode */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Dashboard Pamsimas Tirta Makmur
          </h2>
          <p className="text-sm text-slate-500">
            Ringkasan pemakaian air dan tagihan periode {NAMA_BULAN[bulan - 1]} {tahun}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={bulan}
            onChange={(e) => setBulan(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {NAMA_BULAN.map((nama, idx) => (
              <option key={nama} value={idx + 1}>
                {nama}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="2020"
            max="2100"
            value={tahun}
            onChange={(e) => setTahun(Number(e.target.value))}
            className="w-24 px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Kartu Statistik Utama */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          Memuat ringkasan dashboard...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Pelanggan Aktif</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {pelangganAktif} <span className="text-sm font-normal text-slate-500">warga</span>
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Total terdaftar: {pelangganList.length}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                Meteran Tercatat ({NAMA_BULAN[bulan - 1].slice(0, 3)})
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {totalTercatat}{' '}
                <span className="text-sm font-normal text-slate-500">
                  / {pelangganAktif} warga
                </span>
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Sisa belum diinput: {Math.max(pelangganAktif - totalTercatat, 0)} warga
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Total Pemakaian Air</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {totalPemakaianM3.toLocaleString('id-ID')}{' '}
                <span className="text-sm font-normal text-slate-500">m³</span>
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Akumulasi bulan {NAMA_BULAN[bulan - 1]} {tahun}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Total Tagihan Bulan Ini</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                Rp{totalNominalTagihan.toLocaleString('id-ID')}
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Sudah termasuk abonemen Rp5.000/warga
              </p>
            </div>
          </div>

          {/* Rekap per Wilayah (RT 01 - RT 06 & Yadika) */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Rekap per Kelompok Wilayah
                </h3>
                <p className="text-xs text-slate-500">
                  Tarif RT 01–06: Rp4.000/m³ • Tarif Yadika: Rp5.000/m³ • Abonemen: Rp5.000
                </p>
              </div>
              {onPindahMenu && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onPindahMenu('meteran')}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                  >
                    + Input Meteran
                  </button>
                  <button
                    type="button"
                    onClick={() => onPindahMenu('riwayat')}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Lihat & Cetak Rekap
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-3 px-4 font-semibold">Kelompok</th>
                    <th className="py-3 px-4 font-semibold">Tarif</th>
                    <th className="py-3 px-4 font-semibold">Progres Input</th>
                    <th className="py-3 px-4 font-semibold">Pemakaian</th>
                    <th className="py-3 px-4 font-semibold text-right">Total Tagihan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rekapKelompok.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {row.nama_kelompok}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        Rp{Number(row.tarif_per_m3).toLocaleString('id-ID')}/m³
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <strong>{row.tercatat}</strong> / {row.wargaKelompok} warga
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">
                        {row.pakaiM3.toLocaleString('id-ID')} m³
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 text-right">
                        Rp{row.nominal.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}