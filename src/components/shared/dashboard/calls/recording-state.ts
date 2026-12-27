import type { LiveMeeting } from "@/types/meetings.types";

export function recordingState(recordings: LiveMeeting["recordings"]) {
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
    starting: "Запись запускается",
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
    description: error
      ? saved
        ? "Запись можно открыть. Расшифровка не готова."
        : "Статус записи не подтверждён. Проверьте сообщение об ошибке."
      : capturing
        ? "Аудио записывается для подготовки протокола"
        : labels[latest?.status || ""] || "Запись выключена",
  };
}
