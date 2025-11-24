#!/usr/bin/env node
/**
 * Test JT/T 808 messages over TCP
 */

const SERVER_IP = '50.30.32.171';
const SERVER_PORT = 7611;

import net from 'net';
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
      speed: 600,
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
    
    const body = Buffer.alloc(37);
    body.writeUInt16BE(1100, 0);
    body.writeUInt16BE(1100, 2);
    body.write('TESTM', 0, 5, 4);
    body.write('Test Terminal Model    ', 9, 20, 'ascii');
    body.write('TEST001', 29, 7, 'ascii');
    body[36] = 1;
    
    message.messageBody = body;
    break;

  default:
    console.error('Unknown message type:', messageType);
    console.error('Available types: heartbeat, location, register');
    process.exit(1);
}

const buffer = message.encode();

const client = new net.Socket();

client.connect(SERVER_PORT, SERVER_IP, () => {
  console.log(`[TCP] Connected to ${SERVER_IP}:${SERVER_PORT}`);
  console.log(`[TCP] Sending ${messageType} message (${buffer.length} bytes)...`);
  client.write(buffer);
});

client.on('data', (data) => {
  console.log(`[TCP] Received response: ${data.length} bytes`);
  console.log(`[TCP] Hex: ${data.toString('hex')}`);
  try {
    const response = JT808Message.decode(data);
    console.log(`[TCP] Decoded response - Message ID: 0x${response.messageId.toString(16)}`);
  } catch (err) {
    console.log(`[TCP] Could not decode response: ${err.message}`);
  }
  client.destroy();
});

client.on('error', (err) => {
  console.error(`[TCP] Error:`, err.message);
  process.exit(1);
});

client.on('close', () => {
  console.log('[TCP] Connection closed');
});

