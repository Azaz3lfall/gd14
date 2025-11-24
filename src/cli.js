#!/usr/bin/env node
/**
 * CLI Tool for JT/T 808 Server Commands
 * Allows sending commands to devices from command line
 */

import JT808Server from './server.mjs';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  // Start server
  const server = new JT808Server(7611);
  server.start();

  console.log('JT/T 808 Server started on port 7611');
  console.log('Waiting for devices to connect...\n');

  // Wait a bit for devices to register
  await new Promise(resolve => setTimeout(resolve, 2000));

  const devices = server.getRegisteredDevices();

  if (devices.length === 0) {
    console.log('No devices connected yet.');
    console.log('Make sure devices are connected and registered.\n');
    console.log('Press Ctrl+C to exit.');
    
    // Keep checking for devices
    const checkInterval = setInterval(() => {
      const newDevices = server.getRegisteredDevices();
      if (newDevices.length > 0) {
        clearInterval(checkInterval);
        console.log(`\nDevice connected: ${newDevices[0]}`);
        handleCommands(server, newDevices[0]);
      }
    }, 2000);

    return;
  }

  const devicePhone = devices[0];
  console.log(`Device connected: ${devicePhone}\n`);

  // Handle command line arguments
  if (command) {
    await handleCommand(server, devicePhone, command, args.slice(1));
    rl.close();
    server.stop();
    process.exit(0);
  } else {
    // Interactive mode
    await handleCommands(server, devicePhone);
  }
}

async function handleCommand(server, devicePhone, command, args) {
  switch (command) {
    case 'query-videos':
    case 'videos':
      console.log(`Querying videos from device ${devicePhone}...`);
      const channelId = args[0] ? parseInt(args[0]) : 0xFF;
      const days = args[1] ? parseInt(args[1]) : 1;
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - days * 24 * 60 * 60 * 1000);
      server.queryVideos(devicePhone, channelId, startTime, endTime);
      console.log(`Query sent. Channel: ${channelId === 0xFF ? 'All' : channelId}, Time range: Last ${days} day(s)`);
      break;

    case 'query-media':
    case 'media':
      console.log(`Querying all media from device ${devicePhone}...`);
      const mediaType = args[0] ? parseInt(args[0]) : 0xFF;
      const mediaChannelId = args[1] ? parseInt(args[1]) : 0xFF;
      const mediaDays = args[2] ? parseInt(args[2]) : 1;
      const mediaEndTime = new Date();
      const mediaStartTime = new Date(mediaEndTime.getTime() - mediaDays * 24 * 60 * 60 * 1000);
      server.queryMedia(devicePhone, mediaType, mediaChannelId, mediaStartTime, mediaEndTime);
      console.log(`Query sent. Type: ${mediaType === 0xFF ? 'All' : mediaType}, Channel: ${mediaChannelId === 0xFF ? 'All' : mediaChannelId}`);
      break;

    case 'request-video':
      if (!args[0]) {
        console.error('Error: Media ID required');
        console.log('Usage: node src/cli.js request-video <mediaId> [channelId]');
        return;
      }
      const mediaId = parseInt(args[0]);
      const reqChannelId = args[1] ? parseInt(args[1]) : 1;
      console.log(`Requesting video upload: Media ID ${mediaId}, Channel ${reqChannelId}`);
      server.requestVideoUpload(devicePhone, mediaId, reqChannelId);
      break;

    case 'delete-media':
      if (!args[0]) {
        console.error('Error: Media IDs required');
        console.log('Usage: node src/cli.js delete-media <id1> [id2] [id3] ...');
        return;
      }
      const mediaIds = args.map(id => parseInt(id));
      console.log(`Deleting media: ${mediaIds.join(', ')}`);
      server.deleteMedia(devicePhone, mediaIds);
      break;

    case 'query-location':
    case 'location':
      console.log(`Querying location from device ${devicePhone}...`);
      server.queryLocation(devicePhone);
      break;

    case 'list-devices':
    case 'devices':
      const deviceList = server.getRegisteredDevices();
      console.log(`Connected devices (${deviceList.length}):`);
      deviceList.forEach((phone, index) => {
        console.log(`  ${index + 1}. ${phone}`);
      });
      break;

    case 'help':
    default:
      console.log('JT/T 808 Server CLI Commands:\n');
      console.log('  query-videos [channelId] [days]     Query videos (default: all channels, last 1 day)');
      console.log('  query-media [type] [channel] [days] Query all media (0=Image, 1=Audio, 2=Video, 255=All)');
      console.log('  request-video <mediaId> [channel]   Request specific video upload');
      console.log('  delete-media <id1> [id2] ...        Delete media files');
      console.log('  query-location                      Query device location');
      console.log('  list-devices                        List connected devices');
      console.log('  help                                Show this help\n');
      console.log('Examples:');
      console.log('  node src/cli.js query-videos');
      console.log('  node src/cli.js query-videos 1 7    # Channel 1, last 7 days');
      console.log('  node src/cli.js query-media 2       # Query videos only');
      console.log('  node src/cli.js request-video 12345');
      break;
  }
}

async function handleCommands(server, devicePhone) {
  console.log('Interactive mode. Type "help" for commands, "exit" to quit.\n');

  while (true) {
    const input = await question('> ');
    const parts = input.trim().split(/\s+/);
    const command = parts[0];

    if (command === 'exit' || command === 'quit') {
      break;
    }

    if (command === 'help') {
      await handleCommand(server, devicePhone, 'help', []);
      continue;
    }

    await handleCommand(server, devicePhone, command, parts.slice(1));
    console.log(''); // Empty line for readability
  }

  rl.close();
  server.stop();
  process.exit(0);
}

// Handle Ctrl+C gracefully
process.on('SIGINT', () => {
  console.log('\n\nShutting down...');
  rl.close();
  process.exit(0);
});

main().catch(console.error);

