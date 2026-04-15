/**
 * JT/T 808 + JT/T 1078 Protocol Implementation
 * Main entry point and exports
 */

export { JT808Message } from './protocol/message.mjs';
export { GPSLocation } from './protocol/gps.mjs';
export { MediaInfo } from './protocol/media.mjs';
export { DeviceAuth } from './protocol/auth.mjs';
export { ServerCommands } from './protocol/commands.mjs';
export { JT1078Commands, JT1078Parser, detectCameraModel, hasCapability } from './protocol/jt1078.mjs';
export { default as JT808Server } from './server.mjs';
export { default as JT808Client } from './client.js';
export * from './protocol/constants.mjs';

