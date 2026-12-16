// Tin Slack tám chuyện đến dần khi đang chơi (không đếm lúc đang nói chuyện / mở bảng làm bài)
import { useEffect, useRef } from 'react';
import { NPCS } from '../content';
import { useGame } from '../store/gameStore';
import { bus } from '../bus';
import { notifyPing } from '../speech/ambience';
import { SLACK_FIRST_S, SLACK_GAP_S, channelLabel, nextThread, rollDay } from '../systems/slack';

const NAMES = Object.fromEntries(Object.entries(NPCS).map(([id, n]) => [id, n.name]));
const gap = () => SLACK_GAP_S[0] + Math.random() * (SLACK_GAP_S[1] - SLACK_GAP_S[0]);

export function useSlackFeed() {
  const played = useRef(0);
  const nextAt = useRef(SLACK_FIRST_S);
  const day = useGame((s) => s.day);

  // ngày mới, hoặc "Chơi lại ngày này" (danh sách tin hôm nay bị xóa): đếm lại từ đầu
  const fresh = useGame((s) => !s.slack || s.slack.day !== s.day || s.slack.delivered.length === 0);
  useEffect(() => {
    if (!fresh) return;
    played.current = 0;
    nextAt.current = SLACK_FIRST_S;
  }, [day, fresh]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = useGame.getState();
      if (s.screen !== 'play' || s.activeMission || s.idleNpc || document.hidden) return;
      played.current += 1;
      if (played.current < nextAt.current) return;
      nextAt.current = played.current + gap();
      const t = nextThread(rollDay(s.slack, s.day), s.day, s.stage);
      if (!t) return;
      s.deliverSlack(t.id);
      bus.emit('slack', t.messages[0].from);
      const first = t.messages[0];
      const who = NAMES[first.from] ?? 'Slackbot';
      const text = first.en.length > 60 ? `${first.en.slice(0, 57)}…` : first.en;
      s.toast(`💬 ${channelLabel(t, NAMES)} · ${who}: ${text}`, 'info');
      if (s.settings.ambience !== false) notifyPing(); // tiếng "ting" đi theo tiếng nền văn phòng (bật/tắt, âm lượng)
    }, 1000);
    return () => clearInterval(id);
  }, []);
}
