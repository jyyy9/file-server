// 文件操作：通过二进制协议调 C++ 后端（分块 4MiB + MD5）
import crypto from 'node:crypto';
import { call } from './backend.js';

const CHUNK_SIZE = 4 * 1024 * 1024;

function md5(buf) {
  return crypto.createHash('md5').update(buf).digest('hex');
}

export async function list(token, opts) {
  const r = await call({ cmd: 'list', token }, Buffer.alloc(0), opts);
  if (r.code !== 0) throw new Error('list failed: ' + r.code);
  return r.data.files || [];
}

export async function remove(token, fileId, opts) {
  const r = await call({ cmd: 'delete', token, file_id: fileId }, Buffer.alloc(0), opts);
  if (r.code !== 0) throw new Error('delete failed: ' + r.code);
  return true;
}

export async function listDeleted(token, opts) {
  const r = await call({ cmd: 'list_deleted', token }, Buffer.alloc(0), opts);
  if (r.code !== 0) throw new Error('list deleted failed: ' + r.code);
  return r.data.files || [];
}

export async function restore(token, fileId, opts) {
  const r = await call({ cmd: 'restore', token, file_id: fileId }, Buffer.alloc(0), opts);
  if (r.code !== 0) throw new Error('restore failed: ' + r.code);
  return true;
}

export async function purge(token, fileId, opts) {
  const r = await call({ cmd: 'purge', token, file_id: fileId }, Buffer.alloc(0), opts);
  if (r.code !== 0) throw new Error('purge failed: ' + r.code);
  return true;
}

export async function upload(token, filename, buffer, opts) {
  const filesize = buffer.length;
  const checksum = md5(buffer);
  const t0 = Date.now();
  console.log(`[upload] start ${filename} (${filesize} bytes) md5=${checksum.slice(0, 8)}`);
  const start = await call(
    { cmd: 'upload_start', token, filename, filesize, md5: checksum },
    Buffer.alloc(0), opts);
  if (start.code !== 0) throw new Error('upload_start failed: ' + start.code);
  const fileId = start.data.file_id;
  let pos = Number(start.data.offset || 0);
  console.log(`[upload] upload_start ok file_id=${fileId} offset=${pos} (+${Date.now() - t0}ms)`);

  while (pos < filesize) {
    const size = Math.min(CHUNK_SIZE, filesize - pos);
    const chunk = buffer.subarray(pos, pos + size);
    const r = await call(
      { cmd: 'upload_data', token, file_id: fileId, offset: pos, size },
      chunk, opts);
    if (r.code !== 0) throw new Error('upload_data failed: ' + r.code);
    pos += size;
    console.log(`[upload] chunk ok ${pos}/${filesize} (+${Date.now() - t0}ms)`);
  }

  console.log(`[upload] all chunks sent, finalize... (+${Date.now() - t0}ms)`);
  const fin = await call(
    { cmd: 'upload_finalize', token, file_id: fileId },
    Buffer.alloc(0), opts);
  if (fin.code !== 0) throw new Error('upload_finalize failed: ' + fin.code);
  console.log(`[upload] done file_id=${fileId} (${Date.now() - t0}ms)`);
  return fileId;
}

export async function download(token, fileId, opts) {
  const info = await call(
    { cmd: 'download', token, file_id: fileId },
    Buffer.alloc(0), opts);
  if (info.code !== 0) throw new Error('download failed: ' + info.code);
  const filesize = Number(info.data.filesize);
  const filename = info.data.filename;

  const chunks = [];
  let offset = 0;
  while (offset < filesize) {
    const size = Math.min(CHUNK_SIZE, filesize - offset);
    const r = await call(
      { cmd: 'download_chunk', token, file_id: fileId, offset, size },
      Buffer.alloc(0), opts);
    if (r.code !== 0) throw new Error('download_chunk failed: ' + r.code);
    if (r.binary.length === 0) break; // 文件被删/异常，防死循环
    chunks.push(r.binary);
    offset += r.binary.length;
  }
  return { filename, buffer: Buffer.concat(chunks) };
}
