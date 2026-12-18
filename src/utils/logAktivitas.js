import { supabase } from '../lib/supabase'

/**
 * Mencatat aktivitas pengguna ke tabel log_aktivitas di Supabase
 * @param {string} penggunaId - ID user dari auth.users
 * @param {string} jenisAktivitas - Contoh: 'LOGIN', 'TAMBAH_PELANGGAN', 'INPUT_METERAN'
 * @param {string} keterangan - Detail singkat aktivitas
 */
export async function catatLog(penggunaId, jenisAktivitas, keterangan) {
  if (!penggunaId) return

  const { error } = await supabase.from('log_aktivitas').insert({
    pengguna_id: penggunaId,
    jenis_aktivitas: jenisAktivitas,
    keterangan: keterangan,
  })

  if (error) {
    console.error('Gagal mencatat log aktivitas:', error.message)
  }
}