/**
 * JT/T 808 Protocol Server
 * Handles incoming connections and message processing
 */

import dgram from 'dgram';
import net from 'net';
import { JT808Message } from './protocol/message.js';
import { DeviceAuth } from './protocol/auth.js';
import { GPSLocation } from './protocol/gps.js';
import { MediaInfo } from './protocol/media.js';
import { ServerCommands } from './protocol/commands.js';
import {
  MSG_ID_REGISTER,
  MSG_ID_HEARTBEAT,
  MSG_ID_LOCATION_REPORT,
  MSG_ID_LOCATION_QUERY,
  MSG_ID_LOCATION_BATCH,
  MSG_ID_MEDIA_UPLOAD,
  MSG_ID_MEDIA_QUERY,
  MSG_ID_MEDIA_DELETE,
  MSG_ID_VIDEO_UPLOAD,
  MSG_ID_AUDIO_UPLOAD,
  MSG_ID_IMAGE_UPLOAD,
  RESULT_SUCCESS,
  RESULT_FAILURE
} from './protocol/constants.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class JT808Server {
  constructor(port = 7611) {
    this.port = port;
    this.udpServer = dgram.createSocket('udp4');
    this.tcpServer = net.createServer();
    this.auth = new DeviceAuth();
    this.messageSerialNumber = 0;
    this.mediaStoragePath = path.join(__dirname, '../media');
    this.deviceAddresses = new Map(); // phone -> {address, port, protocol}
    this.tcpConnections = new Map(); // socket -> {phone, address, port}
    
    // Create media storage directory
    if (!fs.existsSync(this.mediaStoragePath)) {
      fs.mkdirSync(this.mediaStoragePath, { recursive: true });
    }

    // Initialize command sender (UDP for now, TCP support can be added)
    this.commands = new ServerCommands(this.udpServer, '0.0.0.0', this.port);

    this.setupUDPHandlers();
    this.setupTCPHandlers();
  }

  setupUDPHandlers() {
    this.udpServer.on('message', (msg, rinfo) => {
      // Log raw packet for debugging - ALWAYS log, even before decode
      console.log(`\n[UDP PACKET] ${new Date().toISOString()}`);
      console.log(`  Protocol: UDP`);
      console.log(`  From: ${rinfo.address}:${rinfo.port}`);
      console.log(`  Size: ${msg.length} bytes`);
      console.log(`  Hex: ${msg.toString('hex')}`);
      console.log(`  First byte: 0x${msg[0].toString(16)}, Last byte: 0x${msg[msg.length-1].toString(16)}`);
      
      this.handleMessage(msg, rinfo, 'UDP');
    });

    this.udpServer.on('error', (err) => {
      console.error('[UDP] Server error:', err);
    });

    this.udpServer.on('listening', () => {
      const address = this.udpServer.address();
      console.log(`[UDP] JT/T 808 Server listening on ${address.address}:${address.port}`);
    });
  }

  setupTCPHandlers() {
    this.tcpServer.on('connection', (socket) => {
      const clientInfo = `${socket.remoteAddress}:${socket.remotePort}`;
      console.log(`\n[TCP] New connection from ${clientInfo}`);
      
      let buffer = Buffer.alloc(0);
      
      socket.on('data', (data) => {
        buffer = Buffer.concat([buffer, data]);
        
        // Try to find complete messages (JT/T 808 messages start and end with 0x7E)
        while (buffer.length > 0) {
          const startIdx = buffer.indexOf(0x7E);
          if (startIdx === -1) {
            // No start marker, clear buffer
            buffer = Buffer.alloc(0);
            break;
          }
          
          // Remove data before start marker
          if (startIdx > 0) {
            buffer = buffer.slice(startIdx);
          }
          
          // Find end marker
          const endIdx = buffer.indexOf(0x7E, 1);
          if (endIdx === -1) {
            // Incomplete message, wait for more data
            break;
          }
          
          // Extract complete message
          const message = buffer.slice(0, endIdx + 1);
          buffer = buffer.slice(endIdx + 1);
          
          // Log raw packet
          console.log(`\n[TCP PACKET] ${new Date().toISOString()}`);
          console.log(`  Protocol: TCP`);
          console.log(`  From: ${clientInfo}`);
          console.log(`  Size: ${message.length} bytes`);
          console.log(`  Hex: ${message.toString('hex')}`);
          console.log(`  First byte: 0x${message[0].toString(16)}, Last byte: 0x${message[message.length-1].toString(16)}`);
          
          // Handle message
          this.handleMessage(message, {
            address: socket.remoteAddress,
            port: socket.remotePort,
            socket: socket
          }, 'TCP');
        }
      });
      
      socket.on('error', (err) => {
        console.error(`[TCP] Socket error from ${clientInfo}:`, err);
      });
      
      socket.on('close', () => {
        console.log(`[TCP] Connection closed: ${clientInfo}`);
        this.tcpConnections.delete(socket);
      });
      
      this.tcpConnections.set(socket, {
        phone: null,
        address: socket.remoteAddress,
        port: socket.remotePort
      });
    });
    
    this.tcpServer.on('error', (err) => {
      console.error('[TCP] Server error:', err);
    });
    
    this.tcpServer.on('listening', () => {
      const address = this.tcpServer.address();
      console.log(`[TCP] JT/T 808 Server listening on ${address.address}:${address.port}`);
    });
  }

  async handleMessage(buffer, rinfo, protocol = 'UDP') {
    try {
      // Decode message
      console.log(`[DEBUG] Attempting to decode ${buffer.length} bytes (${protocol})...`);
      const message = JT808Message.decode(buffer);
      console.log(`[DEBUG] Successfully decoded message ID: 0x${message.messageId.toString(16)} (${protocol})`);
      
      // Register/update device address for sending commands
      this.deviceAddresses.set(message.terminalPhone, {
        address: rinfo.address,
        port: rinfo.port,
        protocol: protocol,
        socket: rinfo.socket || null
      });
      
      // Register for UDP commands (TCP command support can be added later)
      if (protocol === 'UDP') {
        this.commands.registerDevice(message.terminalPhone, rinfo.address, rinfo.port);
      } else if (protocol === 'TCP' && rinfo.socket) {
        // Store TCP socket for this device
        const conn = this.tcpConnections.get(rinfo.socket);
        if (conn) {
          conn.phone = message.terminalPhone;
        }
      }
      
      console.log(`[${new Date().toISOString()}] Received message from ${message.terminalPhone}:`);
      console.log(`  Protocol: ${protocol}`);
      console.log(`  Message ID: 0x${message.messageId.toString(16).padStart(4, '0')}`);
      console.log(`  Serial: ${message.messageSerialNumber}`);
      console.log(`  From: ${rinfo.address}:${rinfo.port}`);

      let response = null;

      // Route message by ID
      switch (message.messageId) {
        case MSG_ID_REGISTER:
          response = this.auth.handleRegister(message);
          if (response) {
            console.log(`  Device registered: ${message.terminalPhone}`);
          }
          break;

        case MSG_ID_HEARTBEAT:
          response = this.auth.handleHeartbeat(message);
          console.log(`  Heartbeat from: ${message.terminalPhone}`);
          break;

        case MSG_ID_LOCATION_REPORT:
          response = await this.handleLocationReport(message);
          break;

        case MSG_ID_LOCATION_QUERY:
          response = await this.handleLocationQuery(message);
          break;

        case MSG_ID_LOCATION_BATCH:
          response = await this.handleLocationBatch(message);
          break;

        case MSG_ID_MEDIA_UPLOAD:
        case MSG_ID_VIDEO_UPLOAD:
        case MSG_ID_AUDIO_UPLOAD:
        case MSG_ID_IMAGE_UPLOAD:
          response = await this.handleMediaUpload(message);
          break;

        case MSG_ID_MEDIA_QUERY:
          response = await this.handleMediaQuery(message);
          break;

        case MSG_ID_MEDIA_DELETE:
          response = await this.handleMediaDelete(message);
          break;

        default:
          console.log(`  Unknown message ID: 0x${message.messageId.toString(16)}`);
          break;
      }

      // Send response if available
      if (response) {
        const responseBuffer = response.encode();
        
        if (protocol === 'UDP') {
          this.udpServer.send(responseBuffer, rinfo.port, rinfo.address, (err) => {
            if (err) {
              console.error(`[UDP] Error sending response:`, err);
            } else {
              console.log(`[UDP] Response sent to ${rinfo.address}:${rinfo.port}`);
            }
          });
        } else if (protocol === 'TCP' && rinfo.socket) {
          rinfo.socket.write(responseBuffer, (err) => {
            if (err) {
              console.error(`[TCP] Error sending response:`, err);
            } else {
              console.log(`[TCP] Response sent to ${rinfo.address}:${rinfo.port}`);
            }
          });
        }
      }
    } catch (error) {
      console.error('Error handling message:', error);
    }
  }

  async handleLocationReport(message) {
    const location = GPSLocation.decode(message.messageBody);
    console.log(`  Location Report:`);
    console.log(`    Lat: ${location.latitude}, Lon: ${location.longitude}`);
    console.log(`    Speed: ${location.speed / 10} km/h`);
    console.log(`    Altitude: ${location.altitude} m`);
    console.log(`    Time: ${location.time.toISOString()}`);

    // Store location data (in production, save to database)
    // For now, just acknowledge
    const resp = new JT808Message();
    resp.messageId = 0x8001; // General response
    resp.terminalPhone = message.terminalPhone;
    resp.messageSerialNumber = message.messageSerialNumber;
    
    const respBody = Buffer.alloc(2);
    respBody.writeUInt16BE(message.messageId, 0);
    respBody[2] = RESULT_SUCCESS;
    resp.messageBody = respBody;
    
    return resp;
  }

  async handleLocationQuery(message) {
    // Query current location - in real scenario, get from database
    // For demo, return a sample location
    const location = new GPSLocation({
      latitude: 39.9042,
      longitude: 116.4074,
      altitude: 50,
      speed: 600, // 60 km/h
      direction: 90,
      time: new Date()
    });

    return GPSLocation.createLocationQueryResponse(
      message.terminalPhone,
      message.messageSerialNumber,
      location
    );
  }

  async handleLocationBatch(message) {
    const body = message.messageBody;
    const count = body.readUInt16BE(0);
    const locations = [];
    
    let offset = 2;
    for (let i = 0; i < count; i++) {
      if (body.length >= offset + 28) {
        const loc = GPSLocation.decode(body.slice(offset, offset + 28));
        locations.push(loc);
        offset += 28;
      }
    }

    console.log(`  Location Batch: ${locations.length} locations`);
    locations.forEach((loc, idx) => {
      console.log(`    [${idx + 1}] Lat: ${loc.latitude}, Lon: ${loc.longitude}`);
    });

    // Acknowledge
    const resp = new JT808Message();
    resp.messageId = 0x8704;
    resp.terminalPhone = message.terminalPhone;
    resp.messageSerialNumber = message.messageSerialNumber;
    resp.messageBody = Buffer.from([RESULT_SUCCESS]);
    
    return resp;
  }

  async handleMediaUpload(message) {
    const mediaInfo = MediaInfo.decodeUploadBody(message.messageBody);
    
    console.log(`  Media Upload:`);
    console.log(`    ID: ${mediaInfo.mediaId}`);
    console.log(`    Type: ${mediaInfo.mediaType === 0 ? 'Image' : mediaInfo.mediaType === 1 ? 'Audio' : 'Video'}`);
    console.log(`    Size: ${mediaInfo.size} bytes`);
    console.log(`    Channel: ${mediaInfo.channelId}`);

    // Save media file
    if (mediaInfo.data) {
      const ext = mediaInfo.mediaType === 0 ? 'jpg' : mediaInfo.mediaType === 1 ? 'mp3' : 'mp4';
      const filename = `${message.terminalPhone}_${mediaInfo.mediaId}.${ext}`;
      const filepath = path.join(this.mediaStoragePath, filename);
      
      fs.writeFileSync(filepath, mediaInfo.data);
      console.log(`    Saved to: ${filepath}`);
    }

    return MediaInfo.createMediaUploadResponse(
      message.terminalPhone,
      message.messageSerialNumber,
      mediaInfo.mediaId,
      RESULT_SUCCESS
    );
  }

  async handleMediaQuery(message) {
    const body = message.messageBody;
    const mediaType = body[0];
    const channelId = body[1];
    
    // Parse time range
    const startTime = GPSLocation.decodeTime(body.slice(2, 8));
    const endTime = GPSLocation.decodeTime(body.slice(8, 14));

    console.log(`  Media Query:`);
    console.log(`    Type: ${mediaType}, Channel: ${channelId}`);
    console.log(`    Time Range: ${startTime.toISOString()} - ${endTime.toISOString()}`);

    // In production, query from database
    // For demo, return empty list
    const mediaList = [];

    return MediaInfo.createMediaQueryResponse(
      message.terminalPhone,
      message.messageSerialNumber,
      mediaList
    );
  }

  async handleMediaDelete(message) {
    const body = message.messageBody;
    const count = body.readUInt16BE(0);
    const mediaIds = [];
    
    for (let i = 0; i < count; i++) {
      mediaIds.push(body.readUInt32BE(2 + i * 4));
    }

    console.log(`  Media Delete: ${mediaIds.length} items`);

    // Delete files
    const results = mediaIds.map(mediaId => {
      try {
        const files = fs.readdirSync(this.mediaStoragePath);
        const file = files.find(f => f.includes(`_${mediaId}.`));
        if (file) {
          fs.unlinkSync(path.join(this.mediaStoragePath, file));
          return RESULT_SUCCESS;
        }
        return RESULT_FAILURE;
      } catch (error) {
        return RESULT_FAILURE;
      }
    });

    return MediaInfo.createMediaDeleteResponse(
      message.terminalPhone,
      message.messageSerialNumber,
      mediaIds,
      results
    );
  }

  start() {
    // Start UDP server
    this.udpServer.bind(this.port, '0.0.0.0');
    
    // Start TCP server
    this.tcpServer.listen(this.port, '0.0.0.0', () => {
      console.log(`\nJT/T 808 Server ready - Listening on TCP and UDP port ${this.port}`);
      console.log('Waiting for messages...\n');
    });
  }

  stop() {
    this.udpServer.close();
    this.tcpServer.close();
  }

  /**
   * Query videos from device
   * @param {string} phone - Device phone number
   * @param {number} channelId - Channel ID (0xFF for all)
   * @param {Date} startTime - Start time (optional)
   * @param {Date} endTime - End time (optional)
   */
  queryVideos(phone, channelId = 0xFF, startTime = null, endTime = null) {
    return this.commands.queryVideos(phone, channelId, startTime, endTime);
  }

  /**
   * Query all media from device
   * @param {string} phone - Device phone number
   * @param {number} mediaType - Media type (0x00=Image, 0x01=Audio, 0x02=Video, 0xFF=All)
   * @param {number} channelId - Channel ID (0xFF for all)
   * @param {Date} startTime - Start time (optional)
   * @param {Date} endTime - End time (optional)
   */
  queryMedia(phone, mediaType = 0xFF, channelId = 0xFF, startTime = null, endTime = null) {
    return this.commands.queryMedia(phone, mediaType, channelId, startTime, endTime);
  }

  /**
   * Request device to upload specific video
   * @param {string} phone - Device phone number
   * @param {number} mediaId - Media ID to request
   * @param {number} channelId - Channel ID
   */
  requestVideoUpload(phone, mediaId, channelId = 1) {
    return this.commands.requestVideoUpload(phone, mediaId, channelId);
  }

  /**
   * Delete media from device
   * @param {string} phone - Device phone number
   * @param {number[]} mediaIds - Array of media IDs to delete
   */
  deleteMedia(phone, mediaIds) {
    return this.commands.deleteMedia(phone, mediaIds);
  }

  /**
   * Query device location
   * @param {string} phone - Device phone number
   */
  queryLocation(phone) {
    return this.commands.queryLocation(phone);
  }

  /**
   * Get list of registered devices
   * @returns {string[]} Array of device phone numbers
   */
  getRegisteredDevices() {
    return Array.from(this.deviceAddresses.keys());
  }
}

// Start server if run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const server = new JT808Server(7611);
  server.start();

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log('\nShutting down server...');
    server.stop();
    process.exit(0);
  });
}

export default JT808Server;

