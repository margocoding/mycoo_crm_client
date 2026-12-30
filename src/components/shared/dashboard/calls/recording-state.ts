import type { LiveMeeting } from "@/types/meetings.types";

export const noRecordingMedia =
  "Пока никто не передаёт звук или видео. Включите микрофон, камеру или демонстрацию экрана и начните запись.";

export function hasRecordingMedia(
  tracks: ReadonlyArray<{ publication?: unknown }>,
) {
  // LiveKit can subscribe to a muted track, but not a camera placeholder.
  return tracks.some(({ publication }) => Boolean(publication));
}

export function recordingState(
  recordings: LiveMeeting["recordings"],
  mediaAvailable = true,
) {
  const pending = recordings.find((r) =>
    ["starting", "recording", "stopping"].includes(r.status),
  );
  const latest = pending || recordings[recordings.length - 1];
  const error =
    latest?.error ||
    (latest?.status === "failed" ? "Не удалось обработать запись." : "");
  const capturing = latest?.status === "recording" && !error;
  const saved = latest?.downloadable && latest.status === "failed";
  const labels: Record<string, string> = {
    starting: mediaAvailable ? "Запись запускается" : "Ждём звук или видео",
    recording: "Идёт запись",
    stopping: "Сохраняем запись",
    transcribing: "Запись сохранена · распознаём речь",
    ready: "Запись сохранена",
  };
  return {
    pending: !!pending,
    pendingId: pending?.id,
    stopping: pending?.status === "stopping",
    capturing,
    error,
    label: error
      ? saved ? "Запись сохранена · ошибка расшифровки" : "Ошибка записи"
      : labels[latest?.status || ""] || "Запись выключена",
    description: saved ? "Запись можно открыть. Расшифровка не готова." : error
      ? "Статус записи не подтверждён. Проверьте сообщение об ошибке."
      : latest?.status === "starting" && !mediaAvailable
        ? "Включите микрофон, камеру или демонстрацию экрана."
        : capturing
          ? "Идёт запись встречи"
          : labels[latest?.status || ""] || "Запись выключена",
  };
}
