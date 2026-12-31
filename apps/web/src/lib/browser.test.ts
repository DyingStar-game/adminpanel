import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { copyText, newUuid } from './browser';

afterEach(() => vi.unstubAllGlobals());

it('makes UUIDs and copies without HTTPS', async () => {
  const { getRandomValues } = crypto;
  vi.stubGlobal('crypto', { getRandomValues: getRandomValues.bind(crypto) });
  vi.stubGlobal('navigator', {});
  const made = Array.from({ length: 200 }, newUuid);
  expect(made.every((id) => z.uuidv4().safeParse(id).success)).toBe(true);
  expect(new Set(made).size).toBe(200);
  const copied = vi.fn(() => true);
  document.execCommand = copied;
  await copyText('a');
  expect(copied).toHaveBeenCalledWith('copy');
  expect(document.querySelector('textarea')).toBeNull();
});
