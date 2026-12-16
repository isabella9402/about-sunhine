// Lớp học buổi tối sau giờ làm (thuần, có test): mỗi tối một buổi, hai lớp xen kẽ, chứng chỉ theo số bài đã học.
import { DAYS, EVENING_TRACKS } from '../content';
import type { Mission } from '../content/types';
import type { EveningState, Track } from '../store/gameStore';

export const TRACK_INFO: Record<Track, { name: string; name_vi: string; place: string; teacher: string; icon: string }> = {
  elite: { name: 'The Ivory Room', name_vi: 'Tiếng Anh thượng lưu & EQ', place: 'Phòng trà tầng thượng khách sạn Saigon Riverside', teacher: 'celeste', icon: '🥂' },
  mc: { name: 'Stage & Mic', name_vi: 'MC song ngữ Hàn–Anh', place: 'Studio sự kiện Stage & Mic', teacher: 'seoyeon', icon: '🎤' },
};

export const CERTS: Record<Track, { at: number; name: string; name_vi: string }[]> = {
  elite: [
    { at: 4, name: 'Graceful Conversationalist', name_vi: 'Người trò chuyện duyên dáng' },
    { at: 8, name: 'Gala-Ready', name_vi: 'Sẵn sàng dự tiệc gala' },
    { at: 12, name: 'Diplomat-Level EQ', name_vi: 'EQ cấp nhà ngoại giao' },
  ],
  mc: [
    { at: 4, name: 'Bilingual MC: Rookie', name_vi: 'MC song ngữ: Tân binh' },
    { at: 8, name: 'Event MC: Pro', name_vi: 'MC sự kiện: Chuyên nghiệp' },
    { at: 12, name: 'Award Show MC', name_vi: 'MC lễ trao giải' },
  ],
};

export const doneIn = (ev: EveningState, track: Track) => EVENING_TRACKS[track].filter((m) => ev.done.includes(m.id)).length;

/** Chứng chỉ đã đạt của một lớp */
export const certsOf = (ev: EveningState, track: Track) => CERTS[track].filter((c) => doneIn(ev, track) >= c.at);

/** Bài tiếp theo của một lớp (null nếu đã học hết) */
export const nextLesson = (ev: EveningState, track: Track): Mission | null => EVENING_TRACKS[track].find((m) => !ev.done.includes(m.id)) ?? null;

/** Lớp tối nay: ngày lẻ học lớp thượng lưu, ngày chẵn học lớp MC; lớp đó học hết rồi thì sang lớp kia */
export function tonight(ev: EveningState, day: number): { track: Track; lesson: Mission } | null {
  const first: Track = day % 2 === 1 ? 'elite' : 'mc';
  for (const track of [first, first === 'elite' ? 'mc' : 'elite'] as Track[]) {
    const lesson = nextLesson(ev, track);
    if (lesson) return { track, lesson };
  }
  return null;
}

const LAST_DAY = Math.max(...DAYS.map((d) => d.day));
const ALL_LESSONS = EVENING_TRACKS.elite.length + EVENING_TRACKS.mc.length;

/** Tối nay đã đi học rồi chưa. Mỗi tối một bài, trừ khi số bài còn lại nhiều hơn số tối còn lại
 *  (save cũ đã đi xa, hoặc đã hết 50 ngày): khi đó cho học bù để vẫn tốt nghiệp được */
export function wentTonight(ev: EveningState, day: number) {
  if (ev.night !== day) return false;
  const left = ALL_LESSONS - ev.done.length;
  return left <= Math.max(0, LAST_DAY - day);
}

/** Chứng chỉ vừa đạt được khi học xong bài `id` (để chúc mừng), hoặc null */
export function newCert(before: EveningState, after: EveningState, track: Track) {
  const a = doneIn(before, track), b = doneIn(after, track);
  return CERTS[track].find((c) => a < c.at && b >= c.at) ?? null;
}
