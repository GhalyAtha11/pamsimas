export const UKURAN_KERTAS_CONTINUOUS = {
  '9.5x11_2up': {
    id: '9.5x11_2up',
    nama: '9,5" × 11" (2 Tagihan / Lembar)',
    lebarIn: 9.5,
    tinggiIn: 11,
    slipPerLembar: 2,
    cssPageSize: '9.5in 11in',
    marginMm: '4mm 5mm',
    tinggiLembarMm: '271mm',
    lebarLembarMm: '231mm',
  },
  '9.5x5.5_1up': {
    id: '9.5x5.5_1up',
    nama: '9,5" × 5,5" (1 Tagihan / Lembar)',
    lebarIn: 9.5,
    tinggiIn: 5.5,
    slipPerLembar: 1,
    cssPageSize: '9.5in 5.5in',
    marginMm: '3.5mm 5mm',
    tinggiLembarMm: '132.5mm',
    lebarLembarMm: '231mm',
  },
}

export function kelompokkanSlipKeLembar(items, ukuranId) {
  const cfg =
    UKURAN_KERTAS_CONTINUOUS[ukuranId] || UKURAN_KERTAS_CONTINUOUS['9.5x11_2up']
  const perLembar = cfg.slipPerLembar
  const lembar = []

  for (let i = 0; i < items.length; i += perLembar) {
    lembar.push(items.slice(i, i + perLembar))
  }

  return lembar
}