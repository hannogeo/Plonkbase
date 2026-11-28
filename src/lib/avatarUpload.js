const AVATAR_SIZE = 256
const MAX_SOURCE_BYTES = 8 * 1024 * 1024
const MAX_DATA_URL_CHARS = 120_000

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read that image'))
    }
    img.src = url
  })
}

async function toAvatarDataUrl(file) {
  const img = await loadImage(file)
  const canvas = document.createElement('canvas')
  canvas.width = AVATAR_SIZE
  canvas.height = AVATAR_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Image processing is not supported in this browser')

  ctx.imageSmoothingQuality = 'high'
  const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height)
  const sx = ((img.naturalWidth || img.width) - side) / 2
  const sy = ((img.naturalHeight || img.height) - side) / 2
  ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE)

  const supportsWebp = canvas.toDataURL('image/webp').startsWith('data:image/webp')
  const type = supportsWebp ? 'image/webp' : 'image/jpeg'
  const dataUrl = canvas.toDataURL(type, 0.78)
  if (dataUrl.length > MAX_DATA_URL_CHARS) {
    throw new Error('Image is too large after resizing. Try a simpler picture.')
  }
  return dataUrl
}

// Kept async so callers don't need to change if image decoding ever moves off-thread.
export async function uploadAvatar(file) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('Choose an image file')
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('Image must be smaller than 8 MB')
  }
  return toAvatarDataUrl(file)
}
