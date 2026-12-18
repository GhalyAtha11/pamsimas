import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { catatLog } from '../utils/logAktivitas'

function buatKodePelangganOtomatis(daftarPelanggan = []) {
  let nomorTertinggi = 0

  for (const item of daftarPelanggan) {
    const cocok = /^PLG-(\d+)$/i.exec((item.kode_pelanggan || '').trim())
    if (cocok) {
      const angka = parseInt(cocok[1], 10)
      if (!Number.isNaN(angka) && angka > nomorTertinggi) {
        nomorTertinggi = angka
      }
    }
  }

  const nomorBerikutnya = String(nomorTertinggi + 1).padStart(3, '0')
  return `PLG-${nomorBerikutnya}`
}

const FORM_TAMBAH_KOSONG = {
  kode_pelanggan: 'PLG-001',
  nama_warga: '',
  kelompok_id: '',
  meteran_terakhir: 0,
  aktif: true,
}

const FORM_EDIT_KOSONG = {
  id: null,
  kode_pelanggan: '',
  nama_warga: '',
  kelompok_id: '',
  meteran_terakhir: 0,
  aktif: true,
}

export default function ManajemenPelanggan({ userId, peran }) {
  const [kelompokList, setKelompokList] = useState([])
  const [pelangganList, setPelangganList] = useState([])
  const [loading, setLoading] = useState(true)
  const [menyimpanTambah, setMenyimpanTambah] = useState(false)
  const [menyimpanEdit, setMenyimpanEdit] = useState(false)
  const [pesan, setPesan] = useState({ tipe: '', teks: '' })
  const [pesanModal, setPesanModal] = useState('')

  const [cari, setCari] = useState('')
  const [filterKelompok, setFilterKelompok] = useState('SEMUA')

  // State form tambah pelanggan baru (selalu di atas)
  const [formTambah, setFormTambah] = useState(FORM_TAMBAH_KOSONG)

  // State popup modal edit pelanggan
  const [modalEditTerbuka, setModalEditTerbuka] = useState(false)
  const [formEdit, setFormEdit] = useState(FORM_EDIT_KOSONG)

  const isAdmin = peran === 'admin'

  useEffect(() => {
    muatDataAwal()
  }, [])

  async function muatDataAwal() {
    setLoading(true)

    const [resKelompok, resPelanggan] = await Promise.all([
      supabase
        .from('kelompok_wilayah')
        .select('*')
        .order('nama_kelompok', { ascending: true }),
      supabase
        .from('pelanggan')
        .select('*, kelompok_wilayah(id, nama_kelompok, tarif_per_m3, biaya_abonemen)')
        .order('kode_pelanggan', { ascending: true }),
    ])

    let kelompokDefaultId = ''
    if (resKelompok.error) {
      setPesan({
        tipe: 'error',
        teks: 'Gagal memuat kelompok wilayah: ' + resKelompok.error.message,
      })
    } else {
      const urutanKelompok = (resKelompok.data || []).sort((a, b) => {
        if (a.nama_kelompok === 'Yadika') return 1
        if (b.nama_kelompok === 'Yadika') return -1
        return a.nama_kelompok.localeCompare(b.nama_kelompok, 'id', {
          numeric: true,
        })
      })
      setKelompokList(urutanKelompok)
      kelompokDefaultId = urutanKelompok[0]?.id || ''
    }

    if (resPelanggan.error) {
      setPesan({
        tipe: 'error',
        teks: 'Gagal memuat data pelanggan: ' + resPelanggan.error.message,
      })
    } else {
      const dataPlg = resPelanggan.data || []
      setPelangganList(dataPlg)

      const kodeOtomatis = buatKodePelangganOtomatis(dataPlg)
      setFormTambah((prev) => ({
        ...prev,
        kode_pelanggan: kodeOtomatis,
        kelompok_id: prev.kelompok_id || kelompokDefaultId,
      }))
    }

    setLoading(false)
  }

  function bukaPopupEdit(item) {
    setPesanModal('')
    setFormEdit({
      id: item.id,
      kode_pelanggan: item.kode_pelanggan,
      nama_warga: item.nama_warga,
      kelompok_id: item.kelompok_id,
      meteran_terakhir: item.meteran_terakhir,
      aktif: item.aktif,
    })
    setModalEditTerbuka(true)
  }

  function tutupPopupEdit() {
    if (menyimpanEdit) return
    setModalEditTerbuka(false)
    setPesanModal('')
    setFormEdit(FORM_EDIT_KOSONG)
  }

  async function handleTambahPelanggan(e) {
    e.preventDefault()
    setPesan({ tipe: '', teks: '' })

    const meteranAngka = Number(formTambah.meteran_terakhir)
    if (Number.isNaN(meteranAngka) || meteranAngka < 0) {
      setPesan({
        tipe: 'error',
        teks: 'Angka meteran awal tidak boleh negatif.',
      })
      return
    }

    setMenyimpanTambah(true)

    try {
      const namaKelompokTerpilih =
        kelompokList.find((k) => k.id === formTambah.kelompok_id)?.nama_kelompok || ''

      const kodeFinal =
        formTambah.kode_pelanggan.trim().toUpperCase() ||
        buatKodePelangganOtomatis(pelangganList)

      const payloadBaru = {
        kode_pelanggan: kodeFinal,
        nama_warga: formTambah.nama_warga.trim(),
        kelompok_id: formTambah.kelompok_id,
        meteran_terakhir: meteranAngka,
        aktif: formTambah.aktif,
      }

      const { error } = await supabase.from('pelanggan').insert(payloadBaru)
      if (error) throw error

      await catatLog(
        userId,
        'TAMBAH_PELANGGAN',
        `Menambahkan pelanggan baru ${payloadBaru.kode_pelanggan} (${payloadBaru.nama_warga} - ${namaKelompokTerpilih}) dengan meteran awal ${meteranAngka} m³.`
      )

      setPesan({
        tipe: 'sukses',
        teks: `Pelanggan baru "${payloadBaru.nama_warga}" (${payloadBaru.kode_pelanggan}) berhasil ditambahkan.`,
      })

      const daftarBaru = [...pelangganList, payloadBaru]
      setFormTambah({
        kode_pelanggan: buatKodePelangganOtomatis(daftarBaru),
        nama_warga: '',
        kelompok_id: kelompokList[0]?.id || '',
        meteran_terakhir: 0,
        aktif: true,
      })

      await muatDataAwal()
    } catch (err) {
      const msg = err.message?.includes('duplicate key')
        ? 'Kode pelanggan sudah digunakan. Silakan coba simpan ulang agar kode diperbarui otomatis.'
        : 'Gagal menyimpan data: ' + err.message
      setPesan({ tipe: 'error', teks: msg })
    } finally {
      setMenyimpanTambah(false)
    }
  }

  async function handleSimpanEdit(e) {
    e.preventDefault()
    setPesanModal('')
    setPesan({ tipe: '', teks: '' })

    const meteranAngka = Number(formEdit.meteran_terakhir)
    if (Number.isNaN(meteranAngka) || meteranAngka < 0) {
      setPesanModal('Angka meteran terakhir tidak boleh negatif.')
      return
    }

    setMenyimpanEdit(true)

    try {
      const namaKelompokTerpilih =
        kelompokList.find((k) => k.id === formEdit.kelompok_id)?.nama_kelompok || ''

      const dataUpdate = {
        kode_pelanggan: formEdit.kode_pelanggan.trim().toUpperCase(),
        nama_warga: formEdit.nama_warga.trim(),
        kelompok_id: formEdit.kelompok_id,
        aktif: formEdit.aktif,
      }

      if (isAdmin) {
        dataUpdate.meteran_terakhir = meteranAngka
      }

      const { error } = await supabase
        .from('pelanggan')
        .update(dataUpdate)
        .eq('id', formEdit.id)

      if (error) throw error

      await catatLog(
        userId,
        'UBAH_PELANGGAN',
        `Memperbarui data pelanggan ${dataUpdate.kode_pelanggan} (${dataUpdate.nama_warga} - ${namaKelompokTerpilih}).`
      )

      setPesan({
        tipe: 'sukses',
        teks: `Data pelanggan ${dataUpdate.nama_warga} berhasil diperbarui.`,
      })

      setModalEditTerbuka(false)
      setFormEdit(FORM_EDIT_KOSONG)
      await muatDataAwal()
    } catch (err) {
      const msg = err.message?.includes('duplicate key')
        ? 'Kode pelanggan sudah digunakan oleh pelanggan lain.'
        : 'Gagal memperbarui data: ' + err.message
      setPesanModal(msg)
    } finally {
      setMenyimpanEdit(false)
    }
  }

  async function handleHapus(item) {
    if (!isAdmin) {
      setPesan({
        tipe: 'error',
        teks: 'Hanya pengguna dengan peran ADMIN yang dapat menghapus data pelanggan.',
      })
      return
    }

    const yakin = window.confirm(
      `Yakin ingin menghapus pelanggan "${item.nama_warga}" (${item.kode_pelanggan})?`
    )
    if (!yakin) return

    setPesan({ tipe: '', teks: '' })
    const { error } = await supabase.from('pelanggan').delete().eq('id', item.id)

    if (error) {
      setPesan({
        tipe: 'error',
        teks:
          'Gagal menghapus pelanggan (kemungkinan sudah memiliki riwayat tagihan): ' +
          error.message,
      })
      return
    }

    await catatLog(
      userId,
      'HAPUS_PELANGGAN',
      `Menghapus pelanggan ${item.kode_pelanggan} (${item.nama_warga}).`
    )

    setPesan({
      tipe: 'sukses',
      teks: `Pelanggan "${item.nama_warga}" berhasil dihapus.`,
    })
    await muatDataAwal()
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Manajemen Data Pelanggan
          </h2>
          <p className="text-sm text-slate-500">
            Kelola data warga wilayah RT 01–RT 06 (Rp4.000/m³) dan kelompok Yadika (Rp5.000/m³).
          </p>
        </div>
        <div className="text-sm font-medium text-slate-600 bg-white border border-slate-200 px-3.5 py-1.5 rounded-xl self-start">
          Total Pelanggan: <strong className="text-slate-900">{pelangganList.length}</strong>
        </div>
      </div>

      {/* Notifikasi Pesan */}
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

      {/* Form Tambah Pelanggan Baru (Tetap di tempat input) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900 mb-4">
          Tambah Pelanggan Baru
        </h3>

        <form
          onSubmit={handleTambahPelanggan}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kode Pelanggan (Otomatis)
            </label>
            <input
              type="text"
              required
              readOnly
              value={formTambah.kode_pelanggan}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-sm font-mono text-slate-700"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nama Warga / Pelanggan
            </label>
            <input
              type="text"
              required
              value={formTambah.nama_warga}
              onChange={(e) =>
                setFormTambah({ ...formTambah, nama_warga: e.target.value })
              }
              placeholder="Masukkan nama lengkap warga"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kelompok (RT / Yadika)
            </label>
            <select
              required
              value={formTambah.kelompok_id}
              onChange={(e) =>
                setFormTambah({ ...formTambah, kelompok_id: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {kelompokList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelompok} (Rp{k.tarif_per_m3.toLocaleString('id-ID')}/m³)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Meteran Awal (m³)
            </label>
            <input
              type="number"
              min="0"
              required
              value={formTambah.meteran_terakhir}
              onChange={(e) =>
                setFormTambah({ ...formTambah, meteran_terakhir: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formTambah.aktif}
                onChange={(e) =>
                  setFormTambah({ ...formTambah, aktif: e.target.checked })
                }
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Pelanggan Aktif</span>
            </label>

            <button
              type="submit"
              disabled={menyimpanTambah}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-medium transition cursor-pointer self-end sm:self-auto"
            >
              {menyimpanTambah ? 'Menyimpan...' : 'Tambah Pelanggan'}
            </button>
          </div>
        </form>
      </div>

      {/* Filter, Pencarian & Tabel Pelanggan */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row gap-3 justify-between">
          <input
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama warga atau kode pelanggan..."
            className="w-full md:w-72 px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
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

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat data pelanggan...
          </div>
        ) : pelangganTersaring.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada data pelanggan yang sesuai dengan filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 px-4 font-semibold">Kode</th>
                  <th className="py-3 px-4 font-semibold">Nama Warga</th>
                  <th className="py-3 px-4 font-semibold">Kelompok</th>
                  <th className="py-3 px-4 font-semibold">Meteran Terakhir</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pelangganTersaring.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700">
                      {item.kode_pelanggan}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {item.nama_warga}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-sky-700">
                        {item.kelompok_wilayah?.nama_kelompok || '-'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {item.meteran_terakhir} m³
                    </td>
                    <td className="py-3 px-4">
                      {item.aktif ? (
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-200 text-slate-600">
                          Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => bukaPopupEdit(item)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Edit
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleHapus(item)}
                          className="px-2.5 py-1 rounded-lg border border-rose-200 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          Hapus
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* POPUP MODAL EDIT PELANGGAN */}
      {modalEditTerbuka && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={tutupPopupEdit}
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Edit Data Pelanggan
                </h3>
                <p className="text-xs text-slate-500">
                  Perbarui informasi pelanggan {formEdit.kode_pelanggan}.
                </p>
              </div>
              <button
                type="button"
                onClick={tutupPopupEdit}
                className="text-slate-400 hover:text-slate-700 text-lg font-semibold leading-none px-2 py-1 cursor-pointer"
                aria-label="Tutup popup"
              >
                ×
              </button>
            </div>

            {pesanModal && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {pesanModal}
              </div>
            )}

            <form onSubmit={handleSimpanEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kode Pelanggan
                  </label>
                  <input
                    type="text"
                    required
                    value={formEdit.kode_pelanggan}
                    onChange={(e) =>
                      setFormEdit({ ...formEdit, kode_pelanggan: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kelompok (RT / Yadika)
                  </label>
                  <select
                    required
                    value={formEdit.kelompok_id}
                    onChange={(e) =>
                      setFormEdit({ ...formEdit, kelompok_id: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {kelompokList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama_kelompok} (Rp{k.tarif_per_m3.toLocaleString('id-ID')}/m³)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Warga / Pelanggan
                </label>
                <input
                  type="text"
                  required
                  value={formEdit.nama_warga}
                  onChange={(e) =>
                    setFormEdit({ ...formEdit, nama_warga: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Meteran Terakhir (m³)
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  disabled={!isAdmin}
                  value={formEdit.meteran_terakhir}
                  onChange={(e) =>
                    setFormEdit({ ...formEdit, meteran_terakhir: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {!isAdmin && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Hanya ADMIN yang dapat mengubah meteran terakhir secara langsung.
                  </p>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formEdit.aktif}
                  onChange={(e) =>
                    setFormEdit({ ...formEdit, aktif: e.target.checked })
                  }
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>Pelanggan Aktif</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={tutupPopupEdit}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={menyimpanEdit}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-medium transition cursor-pointer"
                >
                  {menyimpanEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}