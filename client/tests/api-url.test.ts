// Tests how the app finds the REST API (src/services/api-url.ts).

import { resolveApiUrl } from '@/services/api-url';

describe('resolveApiUrl', () => {

  test('uses the laptop address Expo was started on, with the server port', () => {
    expect(resolveApiUrl(undefined, '153.106.83.152:8081')).toBe('http://153.106.83.152:3000');
  });

  test('follows the laptop to a new address', () => {
    expect(resolveApiUrl(undefined, '10.0.0.7:8081')).toBe('http://10.0.0.7:3000');
  });

  test('ignores a path after the address', () => {
    expect(resolveApiUrl(undefined, '153.106.83.152:8081/--/home')).toBe('http://153.106.83.152:3000');
  });

  test('EXPO_PUBLIC_API_URL wins when set, without a trailing slash', () => {
    expect(resolveApiUrl('https://api.example.com/', '153.106.83.152:8081')).toBe('https://api.example.com');
  });

  test('a blank EXPO_PUBLIC_API_URL is ignored', () => {
    expect(resolveApiUrl('  ', '153.106.83.152:8081')).toBe('http://153.106.83.152:3000');
  });

  test('falls back to localhost when nothing is known', () => {
    expect(resolveApiUrl(undefined, undefined)).toBe('http://localhost:3000');
  });

});
