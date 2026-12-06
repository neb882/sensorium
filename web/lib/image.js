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
  return encodePicture(image);
}

// The quality a JPEG is written at (the Save panel's "Smaller file"). Guessed.
export const JPEG_QUALITY = 0.9;

/** A canvas of `width` by `height` holding `image` (RGBA bytes), made smaller by the browser's own scaling where the sizes differ. */
function pictureCanvas(image, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d', { colorSpace: 'srgb' }).putImageData(image, 0, 0);
  if (width === image.width && height === image.height) return canvas;
  const small = document.createElement('canvas');
  small.width = width;
  small.height = height;
  const context = small.getContext('2d', { colorSpace: 'srgb' });
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(canvas, 0, 0, width, height);
  return small;
}

/**
 * A picture's file, from RGBA bytes: a PNG, or a JPEG where `jpeg` is true, at `width` by `height` where they are given and
 * differ from the picture's own (made smaller by the browser's own scaling, at its best quality). With `beside` (WB-46), the
 * original as an ImageData of the same width and height as `image`, the file is twice as wide: the original on the left and
 * `image` on the right, each scaled alone and then set side by side. The original's alpha is dropped, as the page drops it
 * (a loaded picture's colour bytes are used as they are, with every alpha 255).
 */
export function encodePicture(image, { jpeg = false, width = image.width, height = image.height, beside = null } = {}) {
  let canvas = pictureCanvas(image, width, height);
  if (beside) {
    const bytes = new Uint8ClampedArray(beside.data);
    for (let i = 3; i < bytes.length; i += 4) bytes[i] = 255;
    const left = pictureCanvas(new ImageData(bytes, beside.width, beside.height), width, height);
    const wide = document.createElement('canvas');
    wide.width = width * 2;
    wide.height = height;
    const context = wide.getContext('2d', { colorSpace: 'srgb' });
    context.drawImage(left, 0, 0);
    context.drawImage(canvas, width, 0);
    canvas = wide;
  }
  const what = jpeg ? 'JPEG' : 'PNG';
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(`the picture could not be written as a ${what}`))), jpeg ? 'image/jpeg' : 'image/png', jpeg ? JPEG_QUALITY : undefined));
}
