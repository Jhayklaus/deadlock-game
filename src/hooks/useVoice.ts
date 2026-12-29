import { useEffect, useState } from 'react';
import { voiceManager } from '../lib/voice';
import type { VoiceStatus } from '../lib/voice';

/** Where in-app voice is up to. */
export function useVoice(): VoiceStatus {
  const [status, setStatus] = useState(voiceManager.getStatus());
  useEffect(() => voiceManager.subscribe(setStatus), []);
  return status;
}

/** Whether this server does voice at all, for screens that offer settings for it. */
export function useVoiceAvailable(): boolean {
  const { available } = useVoice();
  useEffect(() => { void voiceManager.checkAvailability(); }, []);
  return available;
}
