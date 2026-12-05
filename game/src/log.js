// The discovery log: every survey find, in order, with the mission clock beside it.
// The renderer shows the latest entries; the whole log is kept for the end-of-mission panel.
export function createLog() {
  const entries = [];

  function add(clock, text) {
    const minutes = Math.floor(clock / 60);
    const seconds = Math.floor(clock % 60);
    const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    entries.push({ stamp, text });
    return entries[entries.length - 1];
  }

  function latest(count) {
    return entries.slice(-count);
  }

  return { entries, add, latest };
}
