import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  UKURAN_KERTAS_CONTINUOUS,
  kelompokkanSlipKeLembar,
} from '../config/cetakContinuous'
import SlipTagihanContinuous from './SlipTagihanContinuous'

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

export default function RiwayatCetak() {
  const sekarang = new Date()
  const [bulan, setBulan] = useState(sekarang.getMonth() + 1)
  const [tahun, setTahun] = useState(sekarang.getFullYear())

  const [modeCetak, setModeCetak] = useState('per_rt')
  const [ukuranKertas, setUkuranKertas] = useState('9.5x11_2up')
  const [filterKelompok, setFilterKelompok] = useState('SEMUA')
  const [pilihPelangganId, setPilihPelangganId] = useState('')
  const [cari, setCari] = useState('')

  const [kelompokList, setKelompokList] = useState([])
  const [daftarTagihan, setDaftarTagihan] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    muatRiwayat()
  }, [bulan, tahun])

  async function muatRiwayat() {
    setLoading(true)

    const [resKelompok, resTagihan] = await Promise.all([
      supabase.from('kelompok_wilayah').select('*'),
      supabase
        .from('pencatatan_tagihan')
        .select(
          '*, pelanggan(id, kode_pelanggan, nama_warga, kelompok_id, kelompok_wilayah(nama_kelompok))'
        )
        .eq('bulan', Number(bulan))
        .eq('tahun', Number(tahun))
        .order('dibuat_pada', { ascending: true }),
    ])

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

    if (!resTagihan.error) {
      const diurutkan = (resTagihan.data || []).sort((a, b) =>
        (a.pelanggan?.kode_pelanggan || '').localeCompare(
          b.pelanggan?.kode_pelanggan || '',
          'id',
          { numeric: true }
        )
      )
      setDaftarTagihan(diurutkan)
      if (diurutkan.length > 0) {
        setPilihPelangganId((prev) => prev || diurutkan[0].pelanggan_id)
      }
    }

    setLoading(false)
  }

  const dataTersaring = daftarTagihan.filter((item) => {
    const namaKel = item.pelanggan?.kelompok_wilayah?.nama_kelompok || ''
    const cocokKel =
      modeCetak === 'per_warga' ||
      filterKelompok === 'SEMUA' ||
      namaKel === filterKelompok

    const q = cari.trim().toLowerCase()
    const cocokCari =
      !q ||
      (item.pelanggan?.nama_warga || '').toLowerCase().includes(q) ||
      (item.pelanggan?.kode_pelanggan || '').toLowerCase().includes(q)

    return cocokKel && cocokCari
  })

  const itemUntukDicetak =
    modeCetak === 'per_warga'
      ? daftarTagihan.filter((t) => t.pelanggan_id === pilihPelangganId)
      : dataTersaring

  const totalM3 = itemUntukDicetak.reduce(
    (acc, item) => acc + Number(item.pemakaian_m3 || 0),
    0
  )
  const totalRupiah = itemUntukDicetak.reduce(
    (acc, item) => acc + Number(item.total_tagihan || 0),
    0
  )

  const cfgKertas =
    UKURAN_KERTAS_CONTINUOUS[ukuranKertas] ||
    UKURAN_KERTAS_CONTINUOUS['9.5x11_2up']
  const lembarCetak = kelompokkanSlipKeLembar(
    itemUntukDicetak,
    cfgKertas.id
  )

  function handleCetak() {
    window.print()
  }

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          @page {
            size: ${cfgKertas.cssPageSize};
            margin: ${cfgKertas.marginMm};
          }
          body {
            background: #ffffff !important;
          }
          .lembar-continuous {
            page-break-after: always;
            break-after: page;
          }
          .lembar-continuous:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      <div className="print:hidden flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Cetak Tagihan Continuous Paper & Rekap
          </h2>
          <p className="text-sm text-slate-500">
            Pratinjau dan cetak tagihan per RT atau per warga untuk kertas continuous form.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCetak}
          disabled={itemUntukDicetak.length === 0}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-medium transition cursor-pointer self-start sm:self-auto"
        >
          Cetak ({itemUntukDicetak.length} Tagihan)
        </button>
      </div>

      <div className="print:hidden bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Bulan
            </label>
            <select
              value={bulan}
              onChange={(e) => setBulan(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white"
            >
              {NAMA_BULAN.map((nama, idx) => (
                <option key={nama} value={idx + 1}>
                  {nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Tahun
            </label>
            <input
              type="number"
              min="2020"
              max="2100"
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Mode Cetak
            </label>
            <select
              value={modeCetak}
              onChange={(e) => setModeCetak(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white"
            >
              <option value="per_rt">Per RT / Wilayah (Continuous)</option>
              <option value="per_warga">Per Warga / Satu Pelanggan</option>
              <option value="rekap">Tabel Rekap Ringkas</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Ukuran Kertas Continuous
            </label>
            <select
              value={ukuranKertas}
              onChange={(e) => setUkuranKertas(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white"
            >
              {Object.values(UKURAN_KERTAS_CONTINUOUS).map((uk) => (
                <option key={uk.id} value={uk.id}>
                  {uk.nama}
                </option>
              ))}
            </select>
          </div>
        </div>

        {modeCetak === 'per_warga' ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
            <label className="text-xs font-medium text-slate-600">
              Pilih Pelanggan:
            </label>
            <select
              value={pilihPelangganId}
              onChange={(e) => setPilihPelangganId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white min-w-72"
            >
              {daftarTagihan.map((t) => (
                <option key={t.id} value={t.pelanggan_id}>
                  {t.pelanggan?.kode_pelanggan} — {t.pelanggan?.nama_warga} (
                  {t.pelanggan?.kelompok_wilayah?.nama_kelompok || '-'})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-1">
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nama atau kode warga..."
              className="w-full sm:w-64 px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-800"
            />

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFilterKelompok('SEMUA')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  filterKelompok === 'SEMUA'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Semua RT
              </button>
              {kelompokList.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setFilterKelompok(k.nama_kelompok)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    filterKelompok === k.nama_kelompok
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {k.nama_kelompok}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="print:hidden flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
        <span>
          Pratinjau: <strong>{lembarCetak.length} lembar</strong> ({cfgKertas.nama})
        </span>
        <span className="font-semibold text-slate-800">
          Total: {totalM3.toLocaleString('id-ID')} m³ • Rp
          {totalRupiah.toLocaleString('id-ID')}
        </span>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          Memuat data tagihan...
        </div>
      ) : itemUntukDicetak.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          Belum ada tagihan pada periode dan pilihan cetak ini.
        </div>
      ) : modeCetak === 'rekap' ? (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden print:border-0 print:shadow-none">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              Rekap Tagihan Air — {NAMA_BULAN[bulan - 1]} {tahun}
            </h3>
            <span className="text-sm font-semibold text-slate-900">
              Rp{totalRupiah.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 px-4 font-semibold">Kode</th>
                  <th className="py-3 px-4 font-semibold">Nama Warga</th>
                  <th className="py-3 px-4 font-semibold">Wilayah</th>
                  <th className="py-3 px-4 font-semibold">Meteran</th>
                  <th className="py-3 px-4 font-semibold">Pakai</th>
                  <th className="py-3 px-4 font-semibold text-right">
                    Total Tagihan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {itemUntukDicetak.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-4 font-mono text-xs font-semibold">
                      {item.pelanggan?.kode_pelanggan || '-'}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {item.pelanggan?.nama_warga || '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {item.pelanggan?.kelompok_wilayah?.nama_kelompok || '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {item.meteran_lalu} → {item.meteran_ini} m³
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {item.pemakaian_m3} m³
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 text-right">
                      Rp{Number(item.total_tagihan).toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 print:block print:space-y-0">
          {lembarCetak.map((grupSlip, idxLembar) => (
            <div
              key={idxLembar}
              className="lembar-continuous bg-white border border-slate-300 rounded-xl shadow-sm p-4 w-full max-w-[240mm] print:border-0 print:shadow-none print:p-0"
            >
              <div className="print:hidden text-[11px] text-slate-500 mb-2.5 pb-1.5 border-b border-slate-100 flex items-center justify-between">
                <span>
                  Lembar #{idxLembar + 1} • {cfgKertas.nama}
                </span>
                <span>Tata letak siap cetak continuous paper</span>
              </div>

              <div className="space-y-3">
                {grupSlip.map((slipItem, idxSlip) => (
                  <div key={slipItem.id}>
                    <SlipTagihanContinuous
                      item={slipItem}
                      kompak={cfgKertas.slipPerLembar === 1}
                    />
                    {cfgKertas.slipPerLembar === 2 &&
                      idxSlip === 0 &&
                      grupSlip.length > 1 && (
                        <div className="my-3 flex items-center gap-2 text-[10px] text-slate-400">
                          <div className="flex-1 border-t border-dashed border-slate-400" />
                          <span>✂ Batas Potong / Lipat</span>
                          <div className="flex-1 border-t border-dashed border-slate-400" />
                        </div>
                      )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}