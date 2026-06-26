let wakeLockSentinel;

export function isScreenWakeLockSupported() {
  return Boolean(window.isSecureContext && 'wakeLock' in navigator);
}

export async function requestScreenWakeLock() {
  if (!isScreenWakeLockSupported()) return 'unsupported';
  if (wakeLockSentinel && !wakeLockSentinel.released) return 'active';

  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = undefined;
    });
    return 'active';
  } catch {
    wakeLockSentinel = undefined;
    return 'unavailable';
  }
}

export async function releaseScreenWakeLock() {
  if (!wakeLockSentinel) return;

  const sentinel = wakeLockSentinel;
  wakeLockSentinel = undefined;
  await sentinel.release().catch(() => {});
}
