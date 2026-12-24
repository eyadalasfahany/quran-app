/** Thrown by `authorize` when the server refuses the channel (401 or 403). The client does not retry it. */
export class SocketAuthorizeRefused extends Error {
  constructor(message = 'The channel authorization was refused.') {
    super(message);
    this.name = 'SocketAuthorizeRefused';
    Object.setPrototypeOf(this, SocketAuthorizeRefused.prototype);
  }
}
