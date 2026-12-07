// A WebM written by MediaRecorder has no Duration in its Segment Info (players show it as live / unknown length).
// This writes one in: pure Node, no ffmpeg. Returns { buf, ok }.
const find = (buf, bytes, from = 0) => {
  outer: for (let i = from; i <= buf.length - bytes.length; i++) {
    for (let k = 0; k < bytes.length; k++) if (buf[i + k] !== bytes[k]) continue outer;
    return i;
  }
  return -1;
};
const readVint = (buf, at) => {
  const first = buf[at];
  let len = 1;
  while (len <= 8 && !(first & (0x80 >> (len - 1)))) len++;
  let v = BigInt(first & (0xff >> len));
  let unknown = v === BigInt((0xff >> len));
  for (let k = 1; k < len; k++) { v = (v << 8n) | BigInt(buf[at + k]); if (buf[at + k] !== 0xff) unknown = false; }
  return { len, value: Number(v), unknown };
};
const vint = (value, len) => {
  const out = Buffer.alloc(len);
  let v = BigInt(value);
  for (let k = len - 1; k >= 1; k--) { out[k] = Number(v & 0xffn); v >>= 8n; }
  out[0] = Number(v) | (0x80 >> (len - 1));
  return out;
};

export const fixWebmDuration = (buf, ms) => {
  const seg = find(buf, [0x18, 0x53, 0x80, 0x67]);
  const info = find(buf, [0x15, 0x49, 0xa9, 0x66], seg < 0 ? 0 : seg);
  if (seg < 0 || info < 0) return { buf, ok: false };
  const segSize = readVint(buf, seg + 4);
  const size = readVint(buf, info + 4);
  const body = buf.subarray(info + 4 + size.len, info + 4 + size.len + size.value);
  if (find(body, [0x44, 0x89]) >= 0) return { buf, ok: true }; // (one there already)
  const dur = Buffer.alloc(11);
  dur[0] = 0x44; dur[1] = 0x89; dur[2] = 0x88;
  dur.writeDoubleBE(ms, 3); // in TimecodeScale units: MediaRecorder writes the default, 1 ms
  const newBody = Buffer.concat([body, dur]);
  const newSize = vint(newBody.length, 8);
  const grew = newSize.length + newBody.length - (size.len + size.value);
  let head = buf.subarray(0, info + 4);
  if (!segSize.unknown) {
    head = Buffer.from(head);
    vint(segSize.value + grew, segSize.len).copy(head, seg + 4);
  }
  return { buf: Buffer.concat([head, newSize, newBody, buf.subarray(info + 4 + size.len + size.value)]), ok: true };
};
