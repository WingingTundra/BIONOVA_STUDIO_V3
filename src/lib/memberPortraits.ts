import type { CSSProperties } from 'react'

type FaceFrame = { x: number; y: number; height: number; aspect: number }

// Local portrait framing measurements. Source photos are preserved.
const faceFrames: Record<string, FaceFrame> = {
  "/team/Arash.jpg": {
    "aspect": 1.106931,
    "height": 0.277008,
    "x": 0.501512,
    "y": 0.47677
  },
  "/team/moeinipour.png": {
    "aspect": 1,
    "height": 0.440223,
    "x": 0.484519,
    "y": 0.461888
  },
  "/team/moeinipoury.png": {
    "aspect": 1,
    "height": 0.481803,
    "x": 0.475666,
    "y": 0.557732
  },
  "/team/samade.png": {
    "aspect": 1.056708,
    "height": 0.427094,
    "x": 0.478811,
    "y": 0.514446
  },
  "/team/Hasti.jpeg": {
    "aspect": 0.951456,
    "height": 0.34161,
    "x": 0.507212,
    "y": 0.53651
  },
  "/team/Hossine.png": {
    "aspect": 0.664318,
    "height": 0.291559,
    "x": 0.529025,
    "y": 0.583035
  },
  "/team/Sogol.jpg": {
    "aspect": 1.148333,
    "height": 0.515055,
    "x": 0.483948,
    "y": 0.578162
  },
  "/team/Sina.png": {
    "aspect": 1,
    "height": 0.380169,
    "x": 0.472987,
    "y": 0.499497
  },
  "/team/Mobina.jpg": {
    "aspect": 1.0875,
    "height": 0.393796,
    "x": 0.513947,
    "y": 0.417688
  },
  "/team/Fatemeh.jpg": {
    "aspect": 0.916894,
    "height": 0.417972,
    "x": 0.496778,
    "y": 0.54953
  },
  "/team/sahar.jpg": {
    "aspect": 0.812983,
    "height": 0.433336,
    "x": 0.496509,
    "y": 0.605394
  },
  "/team/hoda.jpg": {
    "aspect": 0.807917,
    "height": 0.40979,
    "x": 0.457848,
    "y": 0.561331
  },
  "/team/fatemeh za.jpg": {
    "aspect": 0.992177,
    "height": 0.369204,
    "x": 0.520123,
    "y": 0.478461
  },
  "/team/raha.png": {
    "aspect": 0.723796,
    "height": 0.436628,
    "x": 0.514725,
    "y": 0.586021
  },
  "/team/mahla.PNG": {
    "aspect": 1,
    "height": 0.48311,
    "x": 0.517974,
    "y": 0.601067
  },
  "/team/mirza.jpg": {
    "aspect": 0.96472,
    "height": 0.519665,
    "x": 0.474516,
    "y": 0.610575
  },
  "/team/rezaei.jpg": {
    "aspect": 1.103182,
    "height": 0.473888,
    "x": 0.557522,
    "y": 0.578444
  },
  "/team/nagm.JPG": {
    "aspect": 1,
    "height": 0.425703,
    "x": 0.493531,
    "y": 0.459323
  },
  "/team/sahar m.jpg": {
    "aspect": 0.970313,
    "height": 0.414087,
    "x": 0.538223,
    "y": 0.584177
  },
  "/team/maryam.png": {
    "aspect": 1,
    "height": 0.441885,
    "x": 0.49854,
    "y": 0.465612
  },
  "/team/ailin.jpg": {
    "aspect": 0.922242,
    "height": 0.482217,
    "x": 0.515127,
    "y": 0.591635
  },
  "/team/mahsa.jpg": {
    "aspect": 0.930233,
    "height": 0.483699,
    "x": 0.477416,
    "y": 0.565949
  },
  "/team/mina.jpg": {
    "aspect": 1,
    "height": 0.493263,
    "x": 0.502219,
    "y": 0.493296
  }
}

export function getPortraitStyle(photo?: string, focalPoint?: string): CSSProperties {
  let key = photo || ''
  try { key = decodeURIComponent(key) } catch { /* Preserve malformed/custom URLs. */ }
  const face = faceFrames[key]
  if (face && (!focalPoint || focalPoint === 'auto')) {
    // Keep the face centered at a consistent size and fill the entire frame.
    const height = Math.max(0.44 / face.height, 1, 1 / face.aspect,
      0.5 / face.y, 0.5 / (1 - face.y),
      0.5 / (face.x * face.aspect), 0.5 / ((1 - face.x) * face.aspect))
    const width = height * face.aspect
    return { width: `${width * 100}%`, height: 'auto', maxWidth: 'none',
      left: `${(0.5 - face.x * width) * 100}%`, top: `${(0.5 - face.y * height) * 100}%` }
  }
  return { width: '100%', height: '100%', objectFit: 'cover',
    objectPosition: focalPoint === 'top' ? 'center top' : focalPoint === 'bottom' ? 'center bottom' : focalPoint === 'center' ? 'center' : 'center 30%' }
}
