# SATU!!

Game kartu multiplayer berbasis web bergaya Neo-Brutalist Arcade. Berjalan di satu port menggunakan Node.js (Express + WebSocket `ws`), sehingga bisa langsung dimainkan online bersama teman lewat Cloudflare Tunnel.

## Fitur Utama

- Dek resmi 108 kartu UNO dengan aturan lengkap: Angka 0-9, Lewati, Balik Arah (termasuk aturan khusus 2 pemain), +2, Liar, dan Liar +4.
- Aturan meja yang bisa diatur host: mode resmi atau mode tumpuk kartu +2 / +4.
- Sistem teriak SATU!! (aktif tepat saat kartu sisa 1) dan Steal SATU!! penalti +1 kartu menggunakan tombol yang sama.
- Dukungan 2 sampai 8 pemain, termasuk Bot CPU untuk mengisi kursi kosong atau latihan sendiri.
- Daftar Meja Publik real-time, kode meja 6 karakter, dan link undangan otomatis (`?room=KODE`).
- Obrolan meja, efek suara sintetis Web Audio, serta tema Terang dan Gelap.

## Cara Menjalankan

### 1. Instal Dependency

```bash
npm install
```

### 2. Main Lokal (Satu Jaringan / Localhost)

```bash
npm start
```

Buka `http://localhost:3000` di browser.

### 3. Main Online Lewat Cloudflare Tunnel

Pastikan `cloudflared` sudah terpasang (di macOS bisa lewat `brew install cloudflared`), lalu jalankan:

```bash
npm run online
```

Script ini akan menjalankan server lokal di port `3000` sekaligus membuka Cloudflare Quick Tunnel memakai `--protocol http2` (lebih stabil di jaringan/ISP yang membatasi UDP/QUIC). Tunggu 5 sampai 20 detik sampai pesan **SATU!! ONLINE AKTIF** muncul (artinya koneksi ke edge Cloudflare sudah terdaftar sehingga tidak terkena Error 1033), lalu bagikan link `https://xxxx.trycloudflare.com` tersebut ke temanmu. Biarkan jendela terminal tetap terbuka selama bermain.

Jika port `3000` sedang dipakai proyek lain, kamu bisa mengubah port:

```bash
PORT=3040 npm run online
```

## Menjalankan Unit Test

```bash
npm test
```
