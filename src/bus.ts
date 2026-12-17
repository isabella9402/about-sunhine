// Kênh sự kiện nhỏ giữa Phaser (bản đồ) và React (giao diện).
type Handler = (payload?: unknown) => void;

export type BusEvent =
  /** Phaser → React: người chơi muốn nói chuyện với NPC */
  | 'interact'
  /** React → Phaser: yêu cầu nói chuyện với NPC đang ở gần (nút "Talk") */
  | 'talk-request'
  /** React → Phaser: bật/tắt chế độ xem toàn cảnh bản đồ */
  | 'map-overview'
  /** React → Phaser: tự đi tới cạnh NPC (id) rồi bắt chuyện (nút "🧭 Đi tới" trên thẻ task / danh sách task) */
  | 'go-to'
  /** React → Phaser: có tin Slack mới, người gửi (id NPC) đang gõ phím */
  | 'slack';

const handlers = new Map<BusEvent, Set<Handler>>();

export const bus = {
  on(evt: BusEvent, fn: Handler) {
    if (!handlers.has(evt)) handlers.set(evt, new Set());
    handlers.get(evt)!.add(fn);
    return () => {
      handlers.get(evt)!.delete(fn);
    };
  },
  emit(evt: BusEvent, payload?: unknown) {
    handlers.get(evt)?.forEach((fn) => fn(payload));
  },
};
