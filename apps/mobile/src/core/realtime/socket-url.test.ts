import { socketOriginFromBaseUrl, socketUrl } from './socket-url';

describe('socketOriginFromBaseUrl', () => {
  it('turns https into wss and keeps the host', () => {
    expect(socketOriginFromBaseUrl('https://api.example.com')).toBe('wss://api.example.com');
  });

  it('turns http into ws and keeps the port', () => {
    expect(socketOriginFromBaseUrl('http://localhost:8000')).toBe('ws://localhost:8000');
    expect(socketOriginFromBaseUrl('http://10.0.2.2:8000')).toBe('ws://10.0.2.2:8000');
  });

  it('drops any path, since the socket lives at the root of the origin', () => {
    expect(socketOriginFromBaseUrl('https://api.example.com/api/')).toBe('wss://api.example.com');
  });

  it('refuses any other scheme', () => {
    expect(() => socketOriginFromBaseUrl('ftp://api.example.com')).toThrow();
  });

  it('accepts only https in a release build, so a plain socket never ships', () => {
    expect(socketOriginFromBaseUrl('https://api.example.com', false)).toBe('wss://api.example.com');
    expect(() => socketOriginFromBaseUrl('http://localhost:8000', false)).toThrow();
  });

  it('accepts http in a development build', () => {
    expect(socketOriginFromBaseUrl('http://localhost:8000', true)).toBe('ws://localhost:8000');
  });
});

describe('socketUrl', () => {
  it('builds the Pusher protocol 7 address for the app key', () => {
    expect(socketUrl('wss://api.example.com', 'key123')).toBe(
      'wss://api.example.com/app/key123?protocol=7&client=taybah&version=1',
    );
  });

  it('removes a trailing slash from the origin', () => {
    expect(socketUrl('ws://localhost:8000/', 'k')).toBe('ws://localhost:8000/app/k?protocol=7&client=taybah&version=1');
  });
});
