import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { catatLog } from '../utils/logAktivitas'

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

export default function InputMeteran({ userId, peran }) {
  const sekarang = new Date()
  const [bulan, setBulan] = useState(sekarang.getMonth() + 1)
  const [tahun, setTahun] = useState(sekarang.getFullYear())
  const [filterKelompok, setFilterKelompok] = useState('SEMUA')
  const [cari, setCari] = useState('')

  const [kelompokList, setKelompokList] = useState([])
  const [pelangganList, setPelangganList] = useState([])
  const [riwayatPerPelanggan, setRiwayatPerPelanggan] = useState({})
  const [tagihanPeriodeIni, setTagihanPeriodeIni] = useState({})

  // Menyimpan ketikan angka meteran bulan berjalan per pelanggan_id: { [id]: '135' }
  const [inputMeteran, setInputMeteran] = useState({})
  const [menyimpanId, setMenyimpanId] = useState(null)
  const [menyimpanSemua, setMenyimpanSemua] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pesan, setPesan] = useState({ tipe: '', teks: '' })

  const isAdmin = peran === 'admin'

  useEffect(() => {
    muatData()
  }, [bulan, tahun])

  async function muatData() {
    setLoading(true)
    setPesan({ tipe: '', teks: '' })

    const [resKelompok, resPelanggan, resSemuaTagihan] = await Promise.all([
      supabase
        .from('kelompok_wilayah')
        .select('*')
        .order('nama_kelompok', { ascending: true }),
      supabase
        .from('pelanggan')
        .select('*, kelompok_wilayah(id, nama_kelompok, tarif_per_m3, biaya_abonemen)')
        .eq('aktif', true)
        .order('kode_pelanggan', { ascending: true }),
      supabase
        .from('pencatatan_tagihan')
        .select('*')
        .order('tahun', { ascending: false })
        .order('bulan', { ascending: false }),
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

    if (!resPelanggan.error) {
      setPelangganList(resPelanggan.data || [])
    }

    if (!resSemuaTagihan.error) {
      const riwayatMap = {}
      const periodeMap = {}
      const nilaiAwalInput = {}

      for (const row of resSemuaTagihan.data || []) {
        if (!riwayatMap[row.pelanggan_id]) {
          riwayatMap[row.pelanggan_id] = []
        }
        riwayatMap[row.pelanggan_id].push(row)

        if (Number(row.bulan) === Number(bulan) && Number(row.tahun) === Number(tahun)) {
          periodeMap[row.pelanggan_id] = row
          nilaiAwalInput[row.pelanggan_id] = String(row.meteran_ini)
        }
      }

      setRiwayatPerPelanggan(riwayatMap)
      setTagihanPeriodeIni(periodeMap)
      setInputMeteran(nilaiAwalInput)
    } else {
      setPesan({
        tipe: 'error',
        teks: 'Gagal memuat data meteran: ' + resSemuaTagihan.error.message,
      })
    }

    setLoading(false)
  }

  function hitungBaris(plg) {
    const sudahAda = tagihanPeriodeIni[plg.id]
    const meteranLalu = sudahAda
      ? Number(sudahAda.meteran_lalu)
      : Number(plg.meteran_terakhir || 0)
    const tarifPerM3 = Number(plg.kelompok_wilayah?.tarif_per_m3 ?? 4000)
    const biayaAbonemen = Number(plg.kelompok_wilayah?.biaya_abonemen ?? 5000)

    const rawVal = inputMeteran[plg.id]
    const adaInput = rawVal !== undefined && String(rawVal).trim() !== ''
    const angkaIni = adaInput ? Number(rawVal) : null

    const tidakValidAngka = adaInput && Number.isNaN(angkaIni)
    const lebihKecil =
      adaInput && !tidakValidAngka && angkaIni < meteranLalu

    const pemakaianM3 =
      adaInput && !tidakValidAngka && !lebihKecil ? angkaIni - meteranLalu : 0

    const totalTagihan = pemakaianM3 * tarifPerM3 + biayaAbonemen

    return {
      sudahAda,
      meteranLalu,
      tarifPerM3,
      biayaAbonemen,
      adaInput,
      angkaIni,
      tidakValidAngka,
      lebihKecil,
      pemakaianM3,
      totalTagihan,
    }
  }

  async function simpanSatuPelanggan(plg, tampilkanNotif = true) {
    const info = hitungBaris(plg)

    if (!info.adaInput) {
      if (tampilkanNotif) {
        setPesan({
          tipe: 'error',
          teks: `Masukkan angka meteran bulan ini untuk ${plg.nama_warga} terlebih dahulu.`,
        })
      }
      return false
    }

    if (info.tidakValidAngka) {
      if (tampilkanNotif) {
        setPesan({
          tipe: 'error',
          teks: `Angka meteran ${plg.nama_warga} tidak valid.`,
        })
      }
      return false
    }

    if (info.lebihKecil) {
      if (tampilkanNotif) {
        setPesan({
          tipe: 'error',
          teks: `Meteran ${plg.nama_warga} (${info.angkaIni} m³) tidak boleh lebih kecil dari meteran sebelumnya (${info.meteranLalu} m³).`,
        })
      }
      return false
    }

    if (info.sudahAda) {
      const { error: errUpd } = await supabase
        .from('pencatatan_tagihan')
        .update({
          meteran_ini: info.angkaIni,
          tarif_satuan: info.tarifPerM3,
          biaya_abonemen: info.biayaAbonemen,
          total_tagihan: info.totalTagihan,
          dicatat_oleh: userId,
        })
        .eq('id', info.sudahAda.id)

      if (errUpd) {
        if (tampilkanNotif) {
          setPesan({
            tipe: 'error',
            teks: `Gagal memperbarui tagihan ${plg.nama_warga}: ${errUpd.message}`,
          })
        }
        return false
      }

      await supabase
        .from('pelanggan')
        .update({ meteran_terakhir: info.angkaIni })
        .eq('id', plg.id)

      await catatLog(
        userId,
        'UBAH_METERAN',
        `Mengubah meteran ${plg.kode_pelanggan} (${plg.nama_warga}) periode ${NAMA_BULAN[bulan - 1]} ${tahun}: ${info.meteranLalu} -> ${info.angkaIni} m³ (${info.pemakaianM3} m³), total Rp${info.totalTagihan.toLocaleString('id-ID')}.`
      )

      if (tampilkanNotif) {
        setPesan({
          tipe: 'sukses',
          teks: `Meteran ${plg.nama_warga} (${NAMA_BULAN[bulan - 1]} ${tahun}) diperbarui: ${info.pemakaianM3} m³ = Rp${info.totalTagihan.toLocaleString('id-ID')}.`,
        })
      }
      return true
    } else {
      const { error: errIns } = await supabase
        .from('pencatatan_tagihan')
        .insert({
          pelanggan_id: plg.id,
          bulan: Number(bulan),
          tahun: Number(tahun),
          meteran_lalu: info.meteranLalu,
          meteran_ini: info.angkaIni,
          tarif_satuan: info.tarifPerM3,
          biaya_abonemen: info.biayaAbonemen,
          total_tagihan: info.totalTagihan,
          dicatat_oleh: userId,
        })

      if (errIns) {
        if (tampilkanNotif) {
          setPesan({
            tipe: 'error',
            teks: `Gagal menyimpan meteran ${plg.nama_warga}: ${errIns.message}`,
          })
        }
        return false
      }

      await supabase
        .from('pelanggan')
        .update({ meteran_terakhir: info.angkaIni })
        .eq('id', plg.id)

      await catatLog(
        userId,
        'INPUT_METERAN',
        `Mencatat meteran ${plg.kode_pelanggan} (${plg.nama_warga}) periode ${NAMA_BULAN[bulan - 1]} ${tahun}: ${info.meteranLalu} -> ${info.angkaIni} m³ (${info.pemakaianM3} m³), total Rp${info.totalTagihan.toLocaleString('id-ID')}.`
      )

      if (tampilkanNotif) {
        setPesan({
          tipe: 'sukses',
          teks: `Meteran ${plg.nama_warga} (${NAMA_BULAN[bulan - 1]} ${tahun}) tersimpan: ${info.pemakaianM3} m³ = Rp${info.totalTagihan.toLocaleString('id-ID')}.`,
        })
      }
      return true
    }
  }

  async function handleSimpanBaris(plg) {
    setMenyimpanId(plg.id)
    const ok = await simpanSatuPelanggan(plg, true)
    if (ok) {
      await muatData()
    }
    setMenyimpanId(null)
  }

  async function handleSimpanSemuaYangDiisi() {
    setPesan({ tipe: '', teks: '' })
    setMenyimpanSemua(true)

    let berhasil = 0
    let gagal = 0

    for (const plg of pelangganTersaring) {
      const info = hitungBaris(plg)
      if (!info.adaInput) continue

      if (info.tidakValidAngka || info.lebihKecil) {
        gagal += 1
        continue
      }

      const ok = await simpanSatuPelanggan(plg, false)
      if (ok) berhasil += 1
      else gagal += 1
    }

    await muatData()
    setMenyimpanSemua(false)

    if (berhasil === 0 && gagal === 0) {
      setPesan({
        tipe: 'error',
        teks: 'Belum ada angka meteran bulan ini yang diketik pada tabel.',
      })
    } else if (gagal > 0) {
      setPesan({
        tipe: 'error',
        teks: `${berhasil} data tersimpan, namun ${gagal} data gagal disimpan (cek angka yang lebih kecil dari meteran sebelumnya).`,
      })
    } else {
      setPesan({
        tipe: 'sukses',
        teks: `${berhasil} data meteran & tagihan periode ${NAMA_BULAN[bulan - 1]} ${tahun} berhasil disimpan.`,
      })
    }
  }

  async function handleHapusCatatanPeriode(plg, catatan) {
    if (!isAdmin) {
      setPesan({
        tipe: 'error',
        teks: 'Hanya ADMIN yang dapat menghapus catatan meteran.',
      })
      return
    }

    const yakin = window.confirm(
      `Hapus catatan meteran ${plg.nama_warga} untuk ${NAMA_BULAN[bulan - 1]} ${tahun}?`
    )
    if (!yakin) return

    const { error } = await supabase
      .from('pencatatan_tagihan')
      .delete()
      .eq('id', catatan.id)

    if (error) {
      setPesan({ tipe: 'error', teks: 'Gagal menghapus catatan: ' + error.message })
      return
    }

    await catatLog(
      userId,
      'HAPUS_METERAN',
      `Menghapus catatan meteran ${plg.kode_pelanggan} (${plg.nama_warga}) periode ${NAMA_BULAN[bulan - 1]} ${tahun}.`
    )

    setPesan({
      tipe: 'sukses',
      teks: `Catatan meteran ${plg.nama_warga} periode ${NAMA_BULAN[bulan - 1]} ${tahun} berhasil dihapus.`,
    })
    await muatData()
  }

  const pelangganTersaring = pelangganList.filter((item) => {
    const cocokKelompok =
      filterKelompok === 'SEMUA' ||
      item.kelompok_wilayah?.nama_kelompok === filterKelompok

    const q = cari.trim().toLowerCase()
    const cocokCari =
      !q ||
      item.nama_warga.toLowerCase().includes(q) ||
      item.kode_pelanggan.toLowerCase().includes(q)

    return cocokKelompok && cocokCari
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Input Meteran Cepat per Warga
          </h2>
          <p className="text-sm text-slate-500">
            Ketik langsung angka meteran bulan berjalan di tabel • Tarif RT 01–06: Rp4.000/m³, Yadika: Rp5.000/m³, Abonemen: Rp5.000.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSimpanSemuaYangDiisi}
          disabled={menyimpanSemua || loading}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-medium transition cursor-pointer self-start sm:self-auto"
        >
          {menyimpanSemua ? 'Menyimpan Semua...' : 'Simpan Semua yang Diisi'}
        </button>
      </div>

      {/* Notifikasi */}
      {pesan.teks && (
        <div
          className={`p-3.5 rounded-xl border text-sm ${
            pesan.tipe === 'sukses'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {pesan.teks}
        </div>
      )}

      {/* Kontrol Periode, Filter Kelompok & Pencarian */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Bulan Pencatatan
              </label>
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
                className="w-28 px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="pt-4 lg:pt-5">
              <input
                type="text"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari nama atau kode warga..."
                className="w-60 px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setFilterKelompok('SEMUA')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                filterKelompok === 'SEMUA'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Semua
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
      </div>

      {/* Tabel Input Meteran Warga */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat data meteran warga...
          </div>
        ) : pelangganTersaring.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Tidak ada warga aktif yang sesuai dengan filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 px-4 font-semibold">Warga & Kelompok</th>
                  <th className="py-3 px-4 font-semibold">Riwayat Bulan Sebelumnya</th>
                  <th className="py-3 px-4 font-semibold">Meteran Lalu</th>
                  <th className="py-3 px-4 font-semibold">Meteran Bulan Ini</th>
                  <th className="py-3 px-4 font-semibold">Pakai</th>
                  <th className="py-3 px-4 font-semibold">Total Tagihan</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pelangganTersaring.map((plg) => {
                  const info = hitungBaris(plg)
                  const riwayatSebelumnya = (riwayatPerPelanggan[plg.id] || [])
                    .filter(
                      (r) =>
                        !(
                          Number(r.bulan) === Number(bulan) &&
                          Number(r.tahun) === Number(tahun)
                        )
                    )
                    .slice(0, 3)

                  return (
                    <tr key={plg.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {plg.nama_warga}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-mono text-xs text-slate-500">
                            {plg.kode_pelanggan}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-100 text-sky-700">
                            {plg.kelompok_wilayah?.nama_kelompok} • Rp
                            {info.tarifPerM3.toLocaleString('id-ID')}/m³
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-xs text-slate-600">
                        {riwayatSebelumnya.length === 0 ? (
                          <span className="text-slate-400">
                            Belum ada riwayat bulan lalu
                          </span>
                        ) : (
                          <div className="space-y-1">
                            {riwayatSebelumnya.map((r) => (
                              <div
                                key={r.id}
                                className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200/70 rounded-lg px-2 py-1"
                              >
                                <span>
                                  {NAMA_BULAN[r.bulan - 1]?.slice(0, 3)} {r.tahun}
                                </span>
                                <span className="font-semibold text-slate-800">
                                  {r.meteran_ini} m³
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 font-semibold text-slate-700">
                        {info.meteranLalu} m³
                      </td>

                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min="0"
                          value={inputMeteran[plg.id] ?? ''}
                          onChange={(e) =>
                            setInputMeteran((prev) => ({
                              ...prev,
                              [plg.id]: e.target.value,
                            }))
                          }
                          placeholder={`≥ ${info.meteranLalu}`}
                          className={`w-28 px-2.5 py-1.5 rounded-lg border text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 ${
                            info.lebihKecil
                              ? 'border-rose-400 bg-rose-50 focus:ring-rose-500'
                              : 'border-slate-300 bg-white focus:ring-sky-500'
                          }`}
                        />
                        {info.lebihKecil && (
                          <p className="text-[11px] text-rose-600 mt-1">
                            Kurang dari {info.meteranLalu} m³
                          </p>
                        )}
                        {info.sudahAda && !info.lebihKecil && (
                          <p className="text-[11px] text-emerald-700 mt-1">
                            Tercatat untuk {NAMA_BULAN[bulan - 1]}
                          </p>
                        )}
                      </td>

                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {info.pemakaianM3} m³
                      </td>

                      <td className="py-3 px-4 font-semibold text-slate-900">
                        Rp{info.totalTagihan.toLocaleString('id-ID')}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          disabled={
                            menyimpanId === plg.id ||
                            info.tidakValidAngka ||
                            info.lebihKecil
                          }
                          onClick={() => handleSimpanBaris(plg)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-medium cursor-pointer"
                        >
                          {menyimpanId === plg.id
                            ? 'Simpan...'
                            : info.sudahAda
                              ? 'Update'
                              : 'Simpan'}
                        </button>

                        {isAdmin && info.sudahAda && (
                          <button
                            type="button"
                            onClick={() =>
                              handleHapusCatatanPeriode(plg, info.sudahAda)
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}