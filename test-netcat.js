#!/usr/bin/env node
/**
 * Generate JT/T 808 test messages for netcat
 * Usage: node test-netcat.js [message-type] | nc -u server_ip 7611
 */

const SERVER_IP = '50.30.32.171';
const SERVER_PORT = 7611;

import { JT808Message } from './src/protocol/message.mjs';
import { GPSLocation } from './src/protocol/gps.mjs';
import {
  MSG_ID_HEARTBEAT,
  MSG_ID_LOCATION_REPORT,
  MSG_ID_REGISTER
} from './src/protocol/constants.mjs';

const messageType = process.argv[2] || 'heartbeat';
const terminalPhone = process.argv[3] || '13800138000';

let message;

switch (messageType.toLowerCase()) {
  case 'heartbeat':
  case 'hb':
    message = new JT808Message();
    message.messageId = MSG_ID_HEARTBEAT;
    message.terminalPhone = terminalPhone;
    message.messageSerialNumber = 1;
    message.messageBody = null;
    break;

  case 'location':
  case 'loc':
    const location = new GPSLocation({
      latitude: 39.9042,
      longitude: 116.4074,
      altitude: 50,
      speed: 600, // 60 km/h
      direction: 90,
      time: new Date()
    });
    message = GPSLocation.createLocationReport(terminalPhone, 1, location);
    break;

  case 'register':
  case 'reg':
    message = new JT808Message();
    message.messageId = MSG_ID_REGISTER;
    message.terminalPhone = terminalPhone;
    message.messageSerialNumber = 1;
    
    // Registration body
    const body = Buffer.alloc(37);
    body.writeUInt16BE(1100, 0); // Province ID
    body.writeUInt16BE(1100, 2); // City ID
    body.write('TESTM', 0, 5, 4); // Manufacturer ID
    body.write('Test Terminal Model    ', 9, 20, 'ascii');
    body.write('TEST001', 29, 7, 'ascii');
    body[36] = 1; // License Plate Color
    
    message.messageBody = body;
    break;

  default:
    console.error('Unknown message type:', messageType);
    console.error('Available types: heartbeat, location, register');
    process.exit(1);
}

const buffer = message.encode();

// Output binary directly to stdout (for piping to netcat)
process.stdout.write(buffer);

// Handle EPIPE errors gracefully (when pipe closes)
process.stdout.on('error', (err) => {
  if (err.code !== 'EPIPE') {
    throw err;
  }
  // EPIPE is normal when piping to commands that close early
  process.exit(0);
});

