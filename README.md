# BD VIDEO EDITOR v1

Editor video profesional berbasis browser untuk **BD STUDIOS BLITAR**. Versi pertama ini berfokus pada fondasi editor nyata: media library lokal, preview monitor, timeline multi-track, properti klip, text overlay, efek dasar, trim, dan export video dengan FFmpeg.wasm lokal.

## Prinsip

- File media diproses lokal di browser.
- FFmpeg.wasm core disimpan di `public/ffmpeg`, tanpa CDN runtime.
- Tidak menggunakan AI atau upload otomatis ke server.
- Source code aplikasi BD ditulis terpisah dari engine open-source.

## Fitur v1

- Import video, audio, gambar, dan beberapa file sekaligus.
- Media library dengan pencarian dan filter tipe media.
- Preview monitor dengan play, pause, seek, fullscreen, dan timecode.
- Timeline dengan video, overlay, text, dan audio tracks.
- Selection klip, trim in/out, split marker, delete, dan timeline zoom.
- Transform: position, scale, rotation, opacity, dan volume.
- Text overlay langsung di preview.
- Efek dasar: grayscale, sepia, contrast, saturate, dan blur.
- Export MP4, WebM, atau GIF melalui FFmpeg.wasm lokal.
- Save project metadata sebagai JSON.

## Menjalankan lokal

```bash
npm install
npm run dev
```

## Build Vercel

- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

Deploy repository `sultonimas58-code/bd-video-editor` ke Vercel. File FFmpeg.wasm berukuran besar tetapi masih berada di bawah batas file statis Vercel.

© 2026 BD STUDIOS BLITAR — BD VIDEO EDITOR v1.
