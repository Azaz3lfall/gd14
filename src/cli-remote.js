#!/usr/bin/env node
/**
 * Remote CLI Tool for JT/T 808 Server Commands
 * Connects to a remote server to send commands to devices
 */

import dgram from 'dgram';
import http from 'http';
import { ServerCommands } from './protocol/commands.mjs';
import readline from 'readline';

// Default server configuration
const DEFAULT_SERVER_HOST = process.env.JT808_SERVER_HOST || '50.30.32.171';
const DEFAULT_SERVER_PORT = parseInt(process.env.JT808_SERVER_PORT || '7611');
const DEFAULT_API_PORT = parseInt(process.env.JT808_API_PORT || '7612');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

class RemoteCLI {
  constructor(serverHost, serverPort, apiPort) {
    this.serverHost = serverHost;
    this.serverPort = serverPort;
    this.apiPort = apiPort;
    this.apiBaseUrl = `http://${serverHost}:${apiPort}`;
    this.udpSocket = dgram.createSocket('udp4');
    this.commands = new ServerCommands(this.udpSocket, serverHost, serverPort);
    this.deviceInfo = new Map(); // phone -> {address, port, lastSeen}
  }

  /**
   * Fetch devices from server API
   */
  async fetchDevices() {
    return new Promise((resolve, reject) => {
      const url = `${this.apiBaseUrl}/api/devices`;
      http.get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (json.success && json.devices) {
              resolve(json.devices);
            } else {
              reject(new Error(json.error || 'Failed to fetch devices'));
            }
          } catch (error) {
            reject(error);
          }
        });
      }).on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * Connect to server and auto-register devices
   */
  async connect() {
    console.log(`Connecting to JT/T 808 server at ${this.serverHost}:${this.serverPort}...`);
    console.log(`API endpoint: ${this.apiBaseUrl}\n`);
    
    try {
      const devices = await this.fetchDevices();
      if (devices.length === 0) {
        console.log('No devices connected yet.');
        console.log('Waiting for devices to connect...\n');
        return;
      }
      
      console.log(`Found ${devices.length} device(s):`);
      devices.forEach((device, index) => {
        console.log(`  ${index + 1}. ${device.phone} at ${device.address}:${device.port} (${device.protocol})`);
        // Auto-register devices
        if (device.protocol === 'UDP') {
          this.registerDevice(device.phone, device.address, device.port);
        }
      });
      console.log('');
    } catch (error) {
      console.log(`Warning: Could not fetch devices from API: ${error.message}`);
      console.log('You can manually register devices with: register <phone> <address> <port>\n');
    }
  }

  /**
   * Register a device manually (you need to get this info from server)
   */
  registerDevice(phone, address, port) {
    this.commands.registerDevice(phone, address, port);
    this.deviceInfo.set(phone, { address, port, lastSeen: new Date() });
    console.log(`Registered device ${phone} at ${address}:${port}`);
  }

  /**
   * List registered devices
   */
  listDevices() {
    const devices = Array.from(this.deviceInfo.keys());
    if (devices.length === 0) {
      console.log('No devices registered. Use "register <phone> <address> <port>" first.');
      return [];
    }
    console.log(`Registered devices (${devices.length}):`);
    devices.forEach((phone, index) => {
      const info = this.deviceInfo.get(phone);
      console.log(`  ${index + 1}. ${phone} at ${info.address}:${info.port}`);
    });
    return devices;
  }

  /**
   * Get first device or prompt for selection
   */
  async getDevice(devicePhone = null) {
    const devices = this.listDevices();
    if (devices.length === 0) {
      return null;
    }
    if (devicePhone) {
      if (devices.includes(devicePhone)) {
        return devicePhone;
      } else {
        console.error(`Device ${devicePhone} not found.`);
        return null;
      }
    }
    return devices[0];
  }

  /**
   * Query videos from device
   */
  async queryVideos(devicePhone, channelId = 0xFF, days = 1) {
    const device = await this.getDevice(devicePhone);
    if (!device) return;

    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - days * 24 * 60 * 60 * 1000);
    
    console.log(`Querying videos from device ${device}...`);
    console.log(`  Channel: ${channelId === 0xFF ? 'All' : channelId}`);
    console.log(`  Time range: Last ${days} day(s)`);
    
    try {
      this.commands.queryVideos(device, channelId, startTime, endTime);
      console.log('Query sent successfully.');
    } catch (error) {
      console.error(`Error: ${error.message}`);
    }
  }

  /**
   * Query all media
   */
  async queryMedia(devicePhone, mediaType = 0xFF, channelId = 0xFF, days = 1) {
    const device = await this.getDevice(devicePhone);
    if (!device) return;

    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - days * 24 * 60 * 60 * 1000);
    
    console.log(`Querying media from device ${device}...`);
    console.log(`  Type: ${mediaType === 0xFF ? 'All' : mediaType === 0 ? 'Image' : mediaType === 1 ? 'Audio' : 'Video'}`);
    console.log(`  Channel: ${channelId === 0xFF ? 'All' : channelId}`);
    
    try {
      this.commands.queryMedia(device, mediaType, channelId, startTime, endTime);
      console.log('Query sent successfully.');
    } catch (error) {
      console.error(`Error: ${error.message}`);
    }
  }

  /**
   * Request video upload
   */
  async requestVideoUpload(devicePhone, mediaId, channelId = 1) {
    const device = await this.getDevice(devicePhone);
    if (!device) return;

    console.log(`Requesting video upload: Media ID ${mediaId}, Channel ${channelId}`);
    
    try {
      this.commands.requestVideoUpload(device, mediaId, channelId);
      console.log('Request sent successfully.');
    } catch (error) {
      console.error(`Error: ${error.message}`);
    }
  }

  /**
   * Delete media
   */
  async deleteMedia(devicePhone, mediaIds) {
    const device = await this.getDevice(devicePhone);
    if (!device) return;

    console.log(`Deleting media: ${mediaIds.join(', ')}`);
    
    try {
      this.commands.deleteMedia(device, mediaIds);
      console.log('Delete command sent successfully.');
    } catch (error) {
      console.error(`Error: ${error.message}`);
    }
  }

  /**
   * Query location
   */
  async queryLocation(devicePhone) {
    const device = await this.getDevice(devicePhone);
    if (!device) return;

    console.log(`Querying location from device ${device}...`);
    
    try {
      this.commands.queryLocation(device);
      console.log('Query sent successfully.');
    } catch (error) {
      console.error(`Error: ${error.message}`);
    }
  }

  /**
   * Fetch and display media list from server
   */
  async fetchMedia(phone) {
    return new Promise((resolve, reject) => {
      const url = `${this.apiBaseUrl}/api/media?phone=${phone}`;
      http.get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (json.success) {
              resolve(json);
            } else {
              reject(new Error(json.error || 'Failed to fetch media'));
            }
          } catch (error) {
            reject(error);
          }
        });
      }).on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * Set device parameters to enable automatic data upload
   */
  async setParameters(devicePhone) {
    const device = await this.getDevice(devicePhone);
    if (!device) return;

    console.log(`Configuring device ${device} to automatically upload data...`);
    console.log('Setting parameters:');
    console.log('  - Location upload interval: 30 seconds');
    console.log('  - Heartbeat interval: 30 seconds');
    console.log('  - Media upload: Enabled');
    console.log('  - Location batch upload: Enabled');
    
    try {
      this.commands.setParameters(device, {
        locationInterval: 30,      // Upload location every 30 seconds
        heartbeatInterval: 30,    // Send heartbeat every 30 seconds
        mediaUploadEnabled: 1,     // Enable automatic media upload
        locationBatchEnabled: 1    // Enable location batch upload
      });
      console.log('Parameters sent successfully.');
      console.log('Device will now automatically upload location and media data.');
    } catch (error) {
      console.error(`Error: ${error.message}`);
    }
  }

  /**
   * List media for device
   */
  async listMedia(devicePhone) {
    const device = devicePhone || await this.getDevice(null);
    if (!device) {
      console.error('No device specified. Use: list-media <phone>');
      return;
    }

    console.log(`Fetching media list for device ${device}...`);
    
    try {
      const result = await this.fetchMedia(device);
      if (!result.media || result.media.length === 0) {
        console.log(`No media found for device ${device}.`);
        console.log('Make sure you sent a query-videos command and the device responded.');
        return;
      }

      console.log(`\nMedia list for device ${device} (${result.media.length} items):`);
      console.log(`Last updated: ${new Date(result.timestamp).toLocaleString()}\n`);
      
      result.media.forEach((media, index) => {
        const typeStr = media.mediaType === 0 ? 'Image' : media.mediaType === 1 ? 'Audio' : 'Video';
        const timeStr = new Date(media.time).toLocaleString();
        console.log(`  [${index + 1}] ID: ${media.mediaId}`);
        console.log(`      Type: ${typeStr}`);
        console.log(`      Channel: ${media.channelId}`);
        console.log(`      Event: ${media.eventCode}`);
        console.log(`      Time: ${timeStr}`);
        console.log('');
      });
    } catch (error) {
      console.error(`Error fetching media: ${error.message}`);
      console.log('Make sure the device has responded to a query-videos command.');
    }
  }

  /**
   * Handle command
   */
  async handleCommand(command, args) {
    switch (command) {
      case 'register':
        if (args.length < 3) {
          console.error('Usage: register <phone> <address> <port>');
          console.log('Example: register 13800138000 192.168.1.100 7611');
          return;
        }
        const phone = args[0];
        const address = args[1];
        const port = parseInt(args[2]);
        this.registerDevice(phone, address, port);
        break;

      case 'devices':
      case 'list-devices':
        // Refresh devices from server
        try {
          const devices = await this.fetchDevices();
          if (devices.length === 0) {
            console.log('No devices connected on server.');
            return;
          }
          console.log(`Devices on server (${devices.length}):`);
          devices.forEach((device, index) => {
            console.log(`  ${index + 1}. ${device.phone} at ${device.address}:${device.port} (${device.protocol})`);
            // Auto-register if UDP
            if (device.protocol === 'UDP' && !this.deviceInfo.has(device.phone)) {
              this.registerDevice(device.phone, device.address, device.port);
            }
          });
        } catch (error) {
          console.error(`Error fetching devices: ${error.message}`);
          this.listDevices(); // Fallback to local list
        }
        break;

      case 'query-videos':
      case 'videos':
        const channelId = args[0] ? parseInt(args[0]) : 0xFF;
        const days = args[1] ? parseInt(args[1]) : 1;
        await this.queryVideos(null, channelId, days);
        break;

      case 'query-media':
      case 'media':
        const mediaType = args[0] ? parseInt(args[0]) : 0xFF;
        const mediaChannelId = args[1] ? parseInt(args[1]) : 0xFF;
        const mediaDays = args[2] ? parseInt(args[2]) : 1;
        await this.queryMedia(null, mediaType, mediaChannelId, mediaDays);
        break;

      case 'request-video':
        if (!args[0]) {
          console.error('Error: Media ID required');
          console.log('Usage: request-video <mediaId> [channelId]');
          return;
        }
        const mediaId = parseInt(args[0]);
        const reqChannelId = args[1] ? parseInt(args[1]) : 1;
        await this.requestVideoUpload(null, mediaId, reqChannelId);
        break;

      case 'delete-media':
        if (!args[0]) {
          console.error('Error: Media IDs required');
          console.log('Usage: delete-media <id1> [id2] [id3] ...');
          return;
        }
        const mediaIds = args.map(id => parseInt(id));
        await this.deleteMedia(null, mediaIds);
        break;

      case 'query-location':
      case 'location':
        await this.queryLocation(null);
        break;

      case 'list-media':
      case 'media-list':
        const mediaPhone = args[0] || null;
        await this.listMedia(mediaPhone);
        break;

      case 'set-params':
      case 'configure':
        await this.setParameters(null);
        break;

      case 'help':
        this.showHelp();
        break;

      default:
        console.error(`Unknown command: ${command}`);
        this.showHelp();
    }
  }

  showHelp() {
    console.log('\nJT/T 808 Remote CLI Commands:\n');
    console.log('  register <phone> <address> <port>  Register a device (get info from server logs)');
    console.log('  list-devices                       List registered devices');
    console.log('  query-videos [channel] [days]      Query videos (default: all channels, last 1 day)');
    console.log('  query-media [type] [channel] [days] Query all media (0=Image, 1=Audio, 2=Video, 255=All)');
    console.log('  request-video <mediaId> [channel]   Request specific video upload');
    console.log('  delete-media <id1> [id2] ...       Delete media files');
    console.log('  query-location                     Query device location');
    console.log('  list-media [phone]                  List media from device (after query-videos)');
    console.log('  set-params                         Configure device to auto-upload data (location, media)');
    console.log('  help                               Show this help\n');
    console.log('Examples:');
    console.log('  node src/cli-remote.js register 13800138000 50.30.32.171 7611');
    console.log('  node src/cli-remote.js query-videos');
    console.log('  node src/cli-remote.js query-videos 1 7    # Channel 1, last 7 days');
    console.log('  node src/cli-remote.js list-media          # Show video list after query');
    console.log('  node src/cli-remote.js query-media 2       # Query videos only');
    console.log('\nNote: You need to register devices first with their phone number and address.');
    console.log('Get device info from server logs or use server CLI.\n');
  }

  async run() {
    const args = process.argv.slice(2);
    const command = args[0];

    // Auto-refresh devices on startup
    await this.connect();

    if (command) {
      // Command mode
      await this.handleCommand(command, args.slice(1));
      rl.close();
      this.udpSocket.close();
      process.exit(0);
    } else {
      // Interactive mode
      console.log('Interactive mode. Type "help" for commands, "exit" to quit.\n');

      while (true) {
        const input = await question('> ');
        const parts = input.trim().split(/\s+/);
        const cmd = parts[0];

        if (cmd === 'exit' || cmd === 'quit') {
          break;
        }

        if (cmd === 'help') {
          this.showHelp();
          continue;
        }

        await this.handleCommand(cmd, parts.slice(1));
        console.log(''); // Empty line
      }

      rl.close();
      this.udpSocket.close();
      process.exit(0);
    }
  }
}

// Handle Ctrl+C gracefully
process.on('SIGINT', () => {
  console.log('\n\nShutting down...');
  rl.close();
  process.exit(0);
});

// Main
const serverHost = process.env.JT808_SERVER_HOST || DEFAULT_SERVER_HOST;
const serverPort = parseInt(process.env.JT808_SERVER_PORT || DEFAULT_SERVER_PORT);
const apiPort = parseInt(process.env.JT808_API_PORT || DEFAULT_API_PORT);

const cli = new RemoteCLI(serverHost, serverPort, apiPort);
cli.run().catch(console.error);

