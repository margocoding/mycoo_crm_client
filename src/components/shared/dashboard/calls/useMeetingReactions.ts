import { useCallback, useEffect, useRef, useState } from 'react';
import type { Room } from 'livekit-client';
import { connectMeetingReactions, type MeetingEmoji, type MeetingReaction } from './meeting-reactions';

export function useMeetingReactions(room: Room) {
  const [reactions, setReactions] = useState<MeetingReaction[]>([]);
  const connection = useRef<ReturnType<typeof connectMeetingReactions>>();
  useEffect(() => {
    setReactions([]);
    const current = connectMeetingReactions(room, setReactions);
    connection.current = current;
    return () => { current.dispose(); connection.current = undefined; };
  }, [room]);
  const sendReaction = useCallback(async (emoji: MeetingEmoji) => {
    if (!connection.current) throw new Error('Дождитесь подключения к встрече.');
    await connection.current.send(emoji);
  }, []);
  return { reactions, sendReaction };
}
