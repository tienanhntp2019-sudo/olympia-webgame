const formats = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  gif: 'image/gif', avif: 'image/avif', mp3: 'audio/mpeg', wav: 'audio/wav',
  ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', m4a: 'audio/mp4',
  aac: 'audio/aac', mp4: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg'
};

export function mediaMime(source) {
  let path = source || '';
  if (path.startsWith('https://')) path = decodeURIComponent(new URL(path).pathname);
  const extension = /\.([\w]+)(?:\/revision\/[^/]+(?:\/.*)?|$)/i.exec(path)?.[1];
  return formats[extension?.toLowerCase()] || null;
}

export function mediaKind(source, assets) {
  return (assets?.get?.(source)?.type || mediaMime(source))?.split('/')[0] || null;
}

export function driveMediaId(value) {
  if (/^drive:/i.test(value)) return value.slice(6).trim();
  if (!value.startsWith('https://')) return null;
  const url = new URL(value);
  if (url.hostname !== 'drive.google.com') return null;
  return /^\/file\/d\/([^/]+)(?:\/|$)/.exec(url.pathname)?.[1] ||
    (['/open', '/uc'].includes(url.pathname) ? url.searchParams.get('id') : null);
}

export function extensionForMime(type) {
  const mime = { 'audio/mp3': 'audio/mpeg', 'audio/x-wav': 'audio/wav', 'audio/x-m4a': 'audio/mp4' }[type] || type;
  return Object.keys(formats).find(ext => formats[ext] === mime);
}

export function matchesMediaSignature(mime, bytes) {
  const text = bytes.toString('ascii', 0, 12);
  if (mime === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  if (mime === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (mime === 'image/gif') return /^GIF8[79]a/.test(text);
  if (mime === 'image/webp') return text.startsWith('RIFF') && text.endsWith('WEBP');
  if (mime === 'audio/wav') return text.startsWith('RIFF') && text.endsWith('WAVE');
  if (mime === 'audio/mpeg') return text.startsWith('ID3') || bytes[0] === 255 && (bytes[1] & 224) === 224;
  if (mime === 'audio/aac') return bytes[0] === 255 && (bytes[1] & 246) === 240;
  if (mime === 'audio/ogg' || mime === 'video/ogg') return text.startsWith('OggS');
  if (mime === 'video/webm') return bytes.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex'));
  if (['image/avif', 'video/mp4', 'audio/mp4'].includes(mime)) return text.slice(4, 8) === 'ftyp';
  return false;
}
