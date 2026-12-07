// Works out where the Express REST API is running.

import Constants from 'expo-constants';

/** The port the server listens on (server/index.js). */
export const API_PORT = 3000;

/**
 * Picks the API's base URL.
 *
 * 1. `EXPO_PUBLIC_API_URL`, when it is set, always wins (e.g. a hosted server).
 * 2. Otherwise, during development, the computer running `expo start`: the
 *    phone loaded the app from it, so Expo knows its current address
 *    (`hostUri`, e.g. "153.106.83.152:8081"). The server runs on the same
 *    computer, so the app uses that address with port 3000. This follows the
 *    laptop when the Wi-Fi gives it a new address; just restart Expo.
 * 3. Otherwise `http://localhost:3000`.
 *
 * @param envUrl The value of EXPO_PUBLIC_API_URL, if any.
 * @param hostUri Expo's dev-server address, if any.
 */
export function resolveApiUrl(envUrl: string | undefined, hostUri: string | undefined): string {
  const fromEnv = envUrl?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');

  const host = hostUri?.trim().split('/')[0].replace(/:\d+$/, '');
  if (host) return `http://${host}:${API_PORT}`;

  return `http://localhost:${API_PORT}`;
}

export const API_URL = resolveApiUrl(process.env.EXPO_PUBLIC_API_URL, Constants.expoConfig?.hostUri);
