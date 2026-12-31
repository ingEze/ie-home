import { z } from 'zod';
import type { Advisor } from './types';

const responseSchema = z.object({ advice: z.array(z.string().min(1).max(600)).max(8) });

export function httpAdvisor(url: string): Advisor {
  return {
    source: 'ai',
    async advise(context, signal) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(context),
        signal,
      });
      if (!response.ok) throw new Error(`Advisor ${response.status}`);
      return responseSchema.parse(await response.json()).advice;
    },
  };
}
