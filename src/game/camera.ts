// Tính zoom camera (thuần, không phụ thuộc Phaser).
import { T } from './art';
import { MAP_H, MAP_W } from './map';

/** Số điểm ảnh thật trên mỗi px CSS (điện thoại 2–3). Canvas vẽ ở độ phân giải thật để pixel art không bị trình duyệt phóng to làm vỡ. */
export const DPR = typeof window === 'undefined' ? 1 : Math.max(1, Math.min(3, Math.round(window.devicePixelRatio || 1)));
export const MAX_ZOOM = 6 * DPR;
/** Zoom mặc định: số nguyên ≥ 2 để pixel art sắc nét, thấy khoảng 20×13 ô */
export const baseZoomFor = (w: number, h: number) => Math.max(2 * DPR, Math.floor(Math.min(w / (T * 20), h / (T * 13))));
/** Zoom vừa khít cả bản đồ */
export const fitZoomFor = (w: number, h: number) => Math.min(w / (MAP_W * T), h / (MAP_H * T));
/** Giới hạn zoom khi chụm/lăn chuột */
export const maxZoomFor = (w: number, h: number) => Math.max(MAX_ZOOM, baseZoomFor(w, h));
export const clampZoom = (z: number, w: number, h: number) => {
  const lo = Math.min(fitZoomFor(w, h), baseZoomFor(w, h));
  // trên màn hình rất lớn zoom mặc định có thể > 6: giới hạn trên không được thấp hơn zoom mặc định
  return Math.min(maxZoomFor(w, h), Math.max(lo, Number.isFinite(z) ? z : lo));
};
/** Sau khi chụm/lăn chuột: làm tròn về zoom nguyên để mỗi pixel của art đều nhau (zoom lẻ làm hình bị "vỡ", lệch ô).
 *  Dưới 2 (chế độ xem toàn cảnh) thì giữ nguyên. */
export const snapZoom = (z: number, w: number, h: number) => {
  const c = clampZoom(z, w, h);
  if (c < 2 * DPR) return c;
  const ok = [Math.round(c), Math.floor(c), Math.ceil(c)].find((n) => clampZoom(n, w, h) === n);
  return ok ?? c;
};
