import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

// Chờ font pixel tải xong (nếu có mạng) để chữ hiển thị đúng ngay từ đầu.
const fontReady = document.fonts?.load('10px "Press Start 2P"').catch(() => undefined);
Promise.race([fontReady, new Promise((r) => setTimeout(r, 1500))]).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

// Service worker để cài như app (PWA) và chơi offline. Chỉ bật ở bản build.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => undefined));
}

// Máy còn chạy bản cũ trong cache (thoại cũ → không có file giọng đọc): thấy bản deploy mới thì tải lại một lần.
if (import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const mine = [...document.scripts].map((s) => s.src.match(/assets\/index-[\w-]+\.js/)?.[0]).find(Boolean);
    fetch('./', { cache: 'no-store' })
      .then((r) => r.text())
      .then((html) => {
        const live = html.match(/assets\/index-[\w-]+\.js/)?.[0];
        if (mine && live && live !== mine && sessionStorage.getItem('oq-reloaded') !== live) {
          sessionStorage.setItem('oq-reloaded', live);
          location.reload();
        }
      })
      .catch(() => undefined);
  });
}
