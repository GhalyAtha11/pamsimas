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

export default function SlipTagihanContinuous({ item, kompak = false }) {
  const plg = item.pelanggan || {}
  const wilayah = plg.kelompok_wilayah?.nama_kelompok || '-'
  const namaBulan = NAMA_BULAN[Number(item.bulan) - 1] || item.bulan
  const periodeLabel = `${namaBulan} ${item.tahun}`

  const tanggalBayar = item.tanggal_pembayaran
    ? new Date(item.tanggal_pembayaran).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '..........................'

  return (
    <div
      className={`border border-slate-700 rounded-md bg-white text-slate-900 space-y-2 ${
        kompak ? 'p-3.5 text-[11px]' : 'p-2.5 text-[10.5px]'
      }`}
    >
      {/* Header Instansi & Periode */}
      <div className="flex items-start justify-between gap-4 border-b border-slate-400 pb-1.5">
        <div>
          <div className="font-bold tracking-wide text-xs uppercase text-slate-900">
            PAMSIMAS TIRTA MAKMUR
          </div>
          <div className="text-[10px] text-slate-600">
            Kwitansi & Rincian Pemakaian Air Bersih
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
            Periode Tagihan
          </div>
          <div className="font-bold text-xs text-slate-900 whitespace-nowrap">
            {periodeLabel}
          </div>
        </div>
      </div>

      {/* Identitas Pelanggan */}
      <div className="grid grid-cols-12 gap-3 pb-1.5 border-b border-dashed border-slate-300">
        <div className="col-span-7 space-y-0.5">
          <div className="flex items-baseline gap-1.5">
            <span className="w-24 text-slate-600 shrink-0">No. Pelanggan</span>
            <span className="font-mono font-semibold text-slate-900">
              : {plg.kode_pelanggan || '-'}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="w-24 text-slate-600 shrink-0">Nama Warga</span>
            <span className="font-bold text-slate-900 break-words">
              : {plg.nama_warga || '-'}
            </span>
          </div>
        </div>

        <div className="col-span-5 space-y-0.5">
          <div className="flex items-baseline gap-1.5">
            <span className="w-16 text-slate-600 shrink-0">Wilayah/RT</span>
            <span className="font-semibold text-slate-900">: {wilayah}</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="w-16 text-slate-600 shrink-0">Tgl. Bayar</span>
            <span className="text-slate-800">: {tanggalBayar}</span>
          </div>
        </div>
      </div>

      {/* Rincian Meteran & Jumlah Tagihan */}
      <div className="grid grid-cols-12 gap-3 items-center pb-1">
        <div className="col-span-7 grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200 rounded px-2 py-1">
          <div>
            <div className="text-[9px] text-slate-500">Meter Lalu</div>
            <div className="font-semibold text-slate-800">
              {item.meteran_lalu} m³
            </div>
          </div>
          <div>
            <div className="text-[9px] text-slate-500">Meter Ini</div>
            <div className="font-semibold text-slate-800">
              {item.meteran_ini} m³
            </div>
          </div>
          <div>
            <div className="text-[9px] text-slate-500">Pemakaian</div>
            <div className="font-bold text-slate-900">
              {item.pemakaian_m3} m³
            </div>
          </div>
        </div>

        <div className="col-span-5 text-right space-y-0.5">
          <div className="text-[9.5px] text-slate-600">
            {item.pemakaian_m3} m³ × Rp
            {Number(item.tarif_satuan || 0).toLocaleString('id-ID')} + Abonemen Rp
            {Number(item.biaya_abonemen || 0).toLocaleString('id-ID')}
          </div>
          <div className="text-xs font-bold text-slate-900">
            Total Tagihan: Rp
            {Number(item.total_tagihan || 0).toLocaleString('id-ID')}
          </div>
        </div>
      </div>

      {/* Bukti Pembayaran / Tanda Terima */}
      <div className="pt-1.5 border-t border-slate-300 grid grid-cols-12 gap-3 items-end">
        <div className="col-span-6 text-[9.5px] text-slate-600 space-y-0.5">
          <div className="font-medium text-slate-700">
            Bukti Pembayaran / Tanda Terima
          </div>
          <div className="italic text-slate-500">
            Simpan lembar ini sebagai bukti resmi tagihan/pembayaran air.
          </div>
        </div>

        <div className="col-span-6 grid grid-cols-2 gap-4 text-center text-[9.5px]">
          <div>
            <div className="text-slate-600 mb-4">Petugas</div>
            <div className="border-t border-slate-500 pt-0.5 text-slate-700">
              ( ...................... )
            </div>
          </div>
          <div>
            <div className="text-slate-600 mb-4">Warga / Penerima</div>
            <div className="border-t border-slate-500 pt-0.5 text-slate-700">
              ( ...................... )
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}