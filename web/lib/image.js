// Getting a picture's raw pixels out of a file. The browser is told to leave the colours alone: no colour
// conversion and no premultiplying. The picture is drawn once to a 2D canvas to read its bytes, and from there
// it goes the way raw pixels do. Alpha is ignored later, as sensorium/io.py drops it.

export async function decodePicture(blob) {
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height, { colorSpace: 'srgb' });
  } finally {
    bitmap.close();
  }
}

/** A picture's PNG file, from RGBA bytes. */
export function encodePng(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d', { colorSpace: 'srgb' }).putImageData(image, 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('the picture could not be written as a PNG'))), 'image/png'));
}
