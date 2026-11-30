import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, crc32, MAGIC } from '../src/wire.js';

test('encode_decode_roundtrip', () => {
  const meta = { cmd: 'login', username: 'alice' };
  const binary = Buffer.from([0, 1, 2, 255, 128, 254]); // 含非 UTF-8 字节
  const buf = encode(meta, binary, 42);
  const out = decode(buf);
  assert.equal(out.rid, 42);
  assert.deepEqual(out.meta, meta);
  assert.deepEqual(out.binary, binary);
});

test('crc32 known value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xCBF43926);
});

test('decode rejects corrupted magic', () => {
  const buf = encode({ cmd: 'x' }, Buffer.alloc(0), 1);
  buf[0] = 0x00;
  assert.throws(() => decode(buf));
});
