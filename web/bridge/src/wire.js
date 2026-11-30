// FileServer 二进制协议编解码（与 C++ 侧 24B 头 + JSON + Binary + CRC32 一致）
// 头布局（大端）: magic(2) + version(2) + msgType(4) + bodyLen(4) + dataLen(4) + requestId(4) + crc(4)
import zlib from 'node:zlib';

export const MAGIC = 0x4D46;
export const VERSION = 1;
const HEADER_SIZE = 24;

// CRC-32/IEEE（与 zlib.crc32 一致），返回无符号 32 位整数
export function crc32(buf) {
  return zlib.crc32(buf) >>> 0;
}

// 编码一条消息：meta(JSON 对象) + binary(Buffer)，返回完整帧 Buffer
export function encode(meta, binary = Buffer.alloc(0), rid = 1, kind = 1) {
  const body = Buffer.from(JSON.stringify(meta), 'utf8');
  if (!Buffer.isBuffer(binary)) binary = Buffer.from(binary || []);

  const header = Buffer.alloc(HEADER_SIZE);
  header.writeUInt16BE(MAGIC, 0);
  header.writeUInt16BE(VERSION, 2);
  header.writeUInt32BE(kind, 4);
  header.writeUInt32BE(body.length, 8);
  header.writeUInt32BE(binary.length, 12);
  header.writeUInt32BE(rid >>> 0, 16);
  header.writeUInt32BE(0, 20); // crc 占位，先为 0

  const crc = crc32(Buffer.concat([header, body, binary]));
  header.writeUInt32BE(crc, 20);

  return Buffer.concat([header, body, binary]);
}

// 解码一条消息，返回 { meta, binary, rid, kind }；校验失败抛错
export function decode(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < HEADER_SIZE) {
    throw new Error('truncated header');
  }
  const magic = buf.readUInt16BE(0);
  const version = buf.readUInt16BE(2);
  const kind = buf.readUInt32BE(4);
  const bodyLen = buf.readUInt32BE(8);
  const dataLen = buf.readUInt32BE(12);
  const rid = buf.readUInt32BE(16);
  const crc = buf.readUInt32BE(20);

  if (magic !== MAGIC || version !== VERSION) {
    throw new Error('bad magic or version');
  }

  const total = HEADER_SIZE + bodyLen + dataLen;
  if (buf.length < total) {
    throw new Error('truncated body');
  }

  const body = buf.subarray(HEADER_SIZE, HEADER_SIZE + bodyLen);
  const binary = buf.subarray(HEADER_SIZE + bodyLen, total);

  // CRC 校验：头（crc 字段置 0）+ body + binary
  const headerZero = Buffer.concat([buf.subarray(0, 20), Buffer.alloc(4)]);
  const expected = crc32(Buffer.concat([headerZero, body, binary]));
  if (expected !== crc) {
    throw new Error('crc mismatch');
  }

  const meta = JSON.parse(body.toString('utf8'));
  return { meta, binary, rid, kind };
}
