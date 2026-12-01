// 后端客户端：作为二进制协议客户端连 C++ 网关，发一帧请求、读一帧响应
import net from 'node:net';
import { encode, decode } from './wire.js';

// 单次同步请求。返回 { code, data, binary }，其中 code 为 C++ 整数错误码（0 成功）
const SERVICE_KEY = process.env.FS_SERVICE_KEY || '';

export function call(meta, binary = Buffer.alloc(0),
  { host = '127.0.0.1', port = 8080, timeout = 10000 } = {}) {
  if (SERVICE_KEY) meta = { ...meta, service_key: SERVICE_KEY };
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const socket = net.createConnection({ host, port });
    let buf = Buffer.alloc(0);
    let settled = false;

    const finish = (err, result) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      const ms = Date.now() - t0;
      if (ms > 100) console.log(`[rpc] slow cmd=${meta.cmd} ${ms}ms` + (err ? ` err=${err.message}` : ''));
      err ? reject(err) : resolve(result);
    };

    socket.setTimeout(timeout, () => finish(new Error('backend timeout')));
    socket.on('connect', () => { socket.setNoDelay(true); socket.write(encode(meta, binary, 1, 1)); });
    socket.on('error', (e) => finish(e));
    // 后端崩溃/主动断开时不会触发 error，必须显式处理，否则调用方永远挂起
    socket.on('end', () => finish(new Error('backend closed connection before response')));
    socket.on('close', () => finish(new Error('backend connection closed')));
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length < 24) return;
      const bodyLen = buf.readUInt32BE(8);
      const dataLen = buf.readUInt32BE(12);
      const total = 24 + bodyLen + dataLen;
      if (buf.length < total) return;
      try {
        const { meta: resp, binary: respBinary } = decode(buf.subarray(0, total));
        finish(null, { code: resp.code, data: resp.data ?? {}, msg: resp.msg ?? '', binary: respBinary });
      } catch (e) {
        finish(e);
      }
    });
  });
}
