import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

/** Lỗi hiển thị bất ngờ: báo nhẹ nhàng thay vì để trắng màn hình (tiến trình vẫn được lưu) */
class Boundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() {
    return { err: true };
  }
  componentDidCatch(e: unknown) {
    console.error(e);
  }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="crash">
        <p>😵 Ối, game vừa gặp lỗi. Tiến trình của bạn vẫn được lưu.</p>
        <button className="btn primary" onClick={() => location.reload()}>
          ↻ Tải lại game
        </button>
      </div>
    );
  }
}

// Chờ font pixel tải xong (nếu có mạng) để chữ hiển thị đúng ngay từ đầu.
const fontReady = document.fonts?.load('10px "Press Start 2P"').catch(() => undefined);
Promise.race([fontReady, new Promise((r) => setTimeout(r, 1500))]).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Boundary>
        <App />
      </Boundary>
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
