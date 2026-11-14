export type NotebookEnvironment = 'morning' | 'evening';

export const environmentConfig = {
  morningHour: 6,
  eveningHour: 18,
  clockCheckMs: 30_000,
  audio: {
    morning: '/landing/audio/morning-birds-audible-loop.mp3',
    evening: '/landing/audio/evening-ambient-loop.mp3',
  },
};

// Device-local hours: no geolocation, stored override, or time-zone service.
export function getEnvironment(date = new Date()): NotebookEnvironment {
  const hour = date.getHours();
  return hour >= environmentConfig.morningHour && hour < environmentConfig.eveningHour
    ? 'morning' : 'evening';
}
