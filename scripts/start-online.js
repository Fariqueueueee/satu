const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const PORT = Number(process.env.PORT) || 3000;
const TUNNEL_FILE = path.join(__dirname, '..', '.tunnel-url');

function cleanupTunnelFile() {
  try {
    if (fs.existsSync(TUNNEL_FILE)) fs.unlinkSync(TUNNEL_FILE);
  } catch {
    // Ignore cleanup failures on exit.
  }
}

cleanupTunnelFile();

const serverProc = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'inherit',
});

// http2 runs over TCP 443, which survives networks that block or throttle QUIC/UDP.
const tunnelProc = spawn(
  'cloudflared',
  ['tunnel', '--url', `http://127.0.0.1:${PORT}`, '--no-autoupdate', '--protocol', 'http2'],
  { stdio: ['ignore', 'pipe', 'pipe'] }
);

const urlPattern = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
let publicUrl = null;
let registered = false;
let announced = false;

console.log('Menyiapkan Cloudflare Tunnel, tunggu sampai link muncul (biasanya 5 sampai 20 detik)...');

function announce() {
  if (announced || !publicUrl || !registered) return;
  announced = true;
  fs.writeFileSync(TUNNEL_FILE, publicUrl, 'utf8');
  console.log('');
  console.log('------------------------------------------------------');
  console.log('UNO MEJA ONLINE AKTIF');
  console.log(`Lokal  : http://localhost:${PORT}`);
  console.log(`Online : ${publicUrl}`);
  console.log('Link ini hanya berlaku selama terminal ini tetap berjalan.');
  console.log('Tekan Ctrl+C untuk mematikan server dan tunnel.');
  console.log('------------------------------------------------------');
  console.log('');
}

function inspectOutput(chunk) {
  const text = chunk.toString('utf8');

  if (!publicUrl) {
    const match = text.match(urlPattern);
    if (match) {
      publicUrl = match[0];
      console.log(`Tunnel dibuat (${publicUrl}), menunggu koneksi ke Cloudflare...`);
    }
  }

  // The URL is printed before the edge connection exists; opening it earlier returns Error 1033.
  if (/Registered tunnel connection/i.test(text)) {
    registered = true;
  }

  if (/Unregistered tunnel connection|Connection terminated/i.test(text) && announced) {
    console.log('Koneksi tunnel terputus, cloudflared sedang mencoba menyambung ulang...');
  }

  announce();
}

tunnelProc.stdout.on('data', inspectOutput);
tunnelProc.stderr.on('data', inspectOutput);

tunnelProc.on('error', (err) => {
  console.error('Gagal menjalankan cloudflared:', err.message);
  console.error('Pastikan cloudflared terpasang atau jalankan "npm start" untuk main lokal.');
});

tunnelProc.on('exit', (code) => {
  cleanupTunnelFile();
  if (code !== null && code !== 0) {
    console.error(`cloudflared berhenti (kode ${code}). Link online tidak aktif lagi, jalankan ulang "npm run online".`);
  }
});

function shutdown() {
  cleanupTunnelFile();
  if (!tunnelProc.killed) tunnelProc.kill('SIGTERM');
  if (!serverProc.killed) serverProc.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

serverProc.on('exit', (code) => {
  cleanupTunnelFile();
  if (!tunnelProc.killed) tunnelProc.kill('SIGTERM');
  process.exit(code || 0);
});
