#!/usr/bin/env node
/**
 * Simple UDP listener to test if packets are arriving
 * This will show ANY UDP packet on port 7611, even if not JT/T 808 format
 */

const SERVER_IP = '50.30.32.171';
const SERVER_PORT = 7611;

import dgram from 'dgram';

const server = dgram.createSocket('udp4');

server.on('message', (msg, rinfo) => {
  console.log(`\n=== UDP PACKET RECEIVED ===`);
  console.log(`Time: ${new Date().toISOString()}`);
  console.log(`From: ${rinfo.address}:${rinfo.port}`);
  console.log(`Size: ${msg.length} bytes`);
  console.log(`Hex: ${msg.toString('hex')}`);
  console.log(`ASCII: ${msg.toString('ascii').replace(/[^\x20-\x7E]/g, '.')}`);
  console.log(`First 10 bytes:`, Array.from(msg.slice(0, 10)).map(b => `0x${b.toString(16).padStart(2, '0')}`).join(' '));
  console.log(`================================\n`);
});

server.on('error', (err) => {
  console.error('UDP Listener error:', err);
});

server.on('listening', () => {
  const address = server.address();
  console.log(`Simple UDP Listener listening on ${address.address}:${address.port}`);
  console.log('This will show ANY UDP packet, even invalid ones\n');
});

server.bind(SERVER_PORT);

process.on('SIGINT', () => {
  console.log('\nShutting down...');
  server.close();
  process.exit(0);
});

