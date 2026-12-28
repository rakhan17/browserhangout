const MAX_BYTES = 12 * 1024
const SIZE = 96

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => { URL.revokeObjectURL(url); resolve(image) }
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Foto tidak dapat dibaca. Coba gambar lain.')) }
    image.src = url
  })
}

export async function compressAvatar(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Pilih file gambar yang valid.')
  if (file.size > 15 * 1024 * 1024) throw new Error('Ukuran foto maksimal 15 MB sebelum kompresi.')
  const image = await loadImage(file)
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Browser tidak mendukung pemrosesan foto.')
  const side = Math.min(image.naturalWidth, image.naturalHeight)
  const sx = (image.naturalWidth - side) / 2
  const sy = (image.naturalHeight - side) / 2
  ctx.clearRect(0, 0, SIZE, SIZE)
  ctx.save()
  ctx.beginPath()
  ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(image, sx, sy, side, side, 0, 0, SIZE, SIZE)
  ctx.restore()

  const qualities = [0.72, 0.62, 0.52, 0.42, 0.32]
  for (const quality of qualities) {
    const dataURL = canvas.toDataURL('image/webp', quality)
    if (dataURL.startsWith('data:image/webp') && Math.ceil(dataURL.length * 3 / 4) < MAX_BYTES) return dataURL
  }
  const jpeg = document.createElement('canvas')
  jpeg.width = SIZE
  jpeg.height = SIZE
  const jctx = jpeg.getContext('2d')
  jctx.fillStyle = '#92999c'
  jctx.fillRect(0, 0, SIZE, SIZE)
  jctx.save()
  jctx.beginPath()
  jctx.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2)
  jctx.clip()
  jctx.drawImage(image, sx, sy, side, side, 0, 0, SIZE, SIZE)
  jctx.restore()
  for (const quality of [0.72, 0.58, 0.44, 0.3]) {
    const dataURL = jpeg.toDataURL('image/jpeg', quality)
    if (Math.ceil(dataURL.length * 3 / 4) < MAX_BYTES) return dataURL
  }
  throw new Error('Foto terlalu kompleks untuk dikompresi di bawah 12 KB. Coba foto lain.')
}

export function decodeAvatar(dataURL) {
  if (typeof dataURL !== 'string' || !/^data:image\/(webp|jpeg|png);base64,/.test(dataURL)) return Promise.resolve(null)
  return new Promise(resolve => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = dataURL
  })
}
