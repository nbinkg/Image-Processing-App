// A liveness signal, never proof of progress. Heartbeats do not reset silence.
if (process.send) {
  const beat = () => {
    if (process.connected) process.send({ qaBeat: process.pid });
  };
  beat();
  setInterval(beat, 10000).unref();
}
