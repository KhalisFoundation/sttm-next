// The phone's side of local network sync: the browser connects straight to
// the desktop on the same Wi-Fi over WebRTC, with no sync server. The
// desktop's QR code / link carries its address and certificate fingerprint.
export * from './channel';
export * from './link';
export { connectDirect, type DirectChannelOptions } from './browser-channel';
