/**
 * JT/T 808 Protocol Server
 * Handles incoming connections and message processing
 */

import dgram from 'dgram';
import net from 'net';
import http from 'http';
import { JT808Message } from './protocol/message.mjs';
import { DeviceAuth } from './protocol/auth.mjs';
import { GPSLocation } from './protocol/gps.mjs';
import { MediaInfo } from './protocol/media.mjs';
import { ServerCommands } from './protocol/commands.mjs';
import { JT1078Parser, detectCameraModel } from './protocol/jt1078.mjs';
import {
  MSG_ID_REGISTER,
  MSG_ID_HEARTBEAT,
  MSG_ID_LOCATION_REPORT,
  MSG_ID_LOCATION_QUERY,
  MSG_ID_LOCATION_BATCH,
  MSG_ID_MEDIA_UPLOAD,
  MSG_ID_MEDIA_QUERY,
  MSG_ID_MEDIA_QUERY_RESP,
  MSG_ID_MEDIA_DELETE,
  MSG_ID_JT1078_REALTIME_REQ,
  MSG_ID_JT1078_REALTIME_STOP,
  MSG_ID_JT1078_PLAYBACK_REQ,
  MSG_ID_JT1078_PLAYBACK_CTRL,
  MSG_ID_JT1078_RESOURCE_QUERY,
  MSG_ID_JT1078_FILE_UPLOAD_CMD,
  MSG_ID_JT1078_FILE_UPLOAD_CTRL,
  MSG_ID_JT1078_RESOURCE_LIST,
  MSG_ID_JT1078_FILE_UPLOAD_DONE,
  MSG_ID_JT1078_FILE_UPLOAD_CTRL_RESP,
  RESULT_SUCCESS,
  RESULT_FAILURE,
  STORAGE_SD,
  CTRL_STOP,
  CTRL_PAUSE,
  CTRL_RESUME,
  PLAYBACK_SPEED_1X,
} from './protocol/constants.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { URL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Logging helper for PM2 - ensures logs are visible
function log(...args) {
  const msg = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)).join(' ') + '\n';
  // Write to stderr for PM2 - PM2 captures stderr better
  process.stderr.write(msg);
  // Also write to stdout if TTY
  if (process.stdout.isTTY) {
    process.stdout.write(msg);
  }
}

/**
 * Read and parse JSON body from an HTTP request
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => { data += chunk; });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch (e) { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

class JT808Server {
  constructor(port = 7611, apiPort = 7612) {
    this.port = port;
    this.apiPort = apiPort;
    this.udpServer = dgram.createSocket('udp4');
    this.tcpServer = net.createServer();
    this.apiServer = null;
    this.auth = new DeviceAuth();
    this.messageSerialNumber = 0;
    this.mediaStoragePath = path.join(__dirname, '../media');
    this.deviceAddresses = new Map(); // phone -> {address, port, protocol, model, capabilities}
    this.tcpConnections = new Map(); // socket -> {phone, address, port}
    this.deviceResponses = new Map(); // phone -> [{type, data, timestamp}]
    this.sdCardFiles = new Map();     // phone -> [{channelId, startTime, endTime, fileSize, ...}]
    this.activeStreams = new Map();   // phone -> {channelId, serial, startedAt}
    this.activeUploads = new Map();   // phone -> {serial, startedAt, opts}
    
    // Create media storage directory
    if (!fs.existsSync(this.mediaStoragePath)) {
      fs.mkdirSync(this.mediaStoragePath, { recursive: true });
    }

    // Initialize command sender (UDP for now, TCP support can be added)
    this.commands = new ServerCommands(this.udpServer, '0.0.0.0', this.port);

    this.setupUDPHandlers();
    this.setupTCPHandlers();
    this.setupAPI();
  }

  setupUDPHandlers() {
    this.udpServer.on('message', (msg, rinfo) => {
      // Log raw packet for debugging - ALWAYS log, even before decode
      log(`\n[UDP PACKET] ${new Date().toISOString()}`);
      log(`  Protocol: UDP`);
      log(`  From: ${rinfo.address}:${rinfo.port}`);
      log(`  Size: ${msg.length} bytes`);
      log(`  Hex: ${msg.toString('hex')}`);
      log(`  First byte: 0x${msg[0].toString(16)}, Last byte: 0x${msg[msg.length-1].toString(16)}`);
      
      this.handleMessage(msg, rinfo, 'UDP');
    });

    this.udpServer.on('error', (err) => {
      log(`[UDP] Server error: ${err}`);
    });

    this.udpServer.on('listening', () => {
      const address = this.udpServer.address();
      log(`[UDP] JT/T 808 Server listening on ${address.address}:${address.port}`);
    });
  }

  setupTCPHandlers() {
    this.tcpServer.on('connection', (socket) => {
      const clientInfo = `${socket.remoteAddress}:${socket.remotePort}`;
      log(`\n[TCP] New connection from ${clientInfo}`);
      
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
          log(`\n[TCP PACKET] ${new Date().toISOString()}`);
          log(`  Protocol: TCP`);
          log(`  From: ${clientInfo}`);
          log(`  Size: ${message.length} bytes`);
          log(`  Hex: ${message.toString('hex')}`);
          log(`  First byte: 0x${message[0].toString(16)}, Last byte: 0x${message[message.length-1].toString(16)}`);
          
          // Handle message
          this.handleMessage(message, {
            address: socket.remoteAddress,
            port: socket.remotePort,
            socket: socket
          }, 'TCP');
        }
      });
      
      socket.on('error', (err) => {
        log(`[TCP] Socket error from ${clientInfo}: ${err}`);
      });
      
      socket.on('close', () => {
        log(`[TCP] Connection closed: ${clientInfo}`);
        this.tcpConnections.delete(socket);
      });
      
      this.tcpConnections.set(socket, {
        phone: null,
        address: socket.remoteAddress,
        port: socket.remotePort
      });
    });
    
    this.tcpServer.on('error', (err) => {
      log(`[TCP] Server error: ${err}`);
    });
    
    this.tcpServer.on('listening', () => {
      const address = this.tcpServer.address();
      log(`[TCP] JT/T 808 Server listening on ${address.address}:${address.port}`);
    });
  }

  async handleMessage(buffer, rinfo, protocol = 'UDP') {
    try {
      // Decode message
      log(`[DEBUG] Attempting to decode ${buffer.length} bytes (${protocol})...`);
      const message = JT808Message.decode(buffer);
      log(`[DEBUG] Successfully decoded message ID: 0x${message.messageId.toString(16)} (${protocol})`);
      
      // Register/update device address for sending commands (preserve existing model/capabilities)
      const existing = this.deviceAddresses.get(message.terminalPhone) || {};
      this.deviceAddresses.set(message.terminalPhone, {
        ...existing,
        address: rinfo.address,
        port: rinfo.port,
        protocol: protocol,
        socket: rinfo.socket || null,
        lastSeen: new Date(),
      });
      
      // Register device for sending commands (both UDP and TCP)
      if (protocol === 'UDP') {
        this.commands.registerDevice(message.terminalPhone, rinfo.address, rinfo.port, 'UDP');
      } else if (protocol === 'TCP' && rinfo.socket) {
        this.commands.registerDevice(message.terminalPhone, rinfo.address, rinfo.port, 'TCP', rinfo.socket);
        const conn = this.tcpConnections.get(rinfo.socket);
        if (conn) conn.phone = message.terminalPhone;
      }
      
      log(`[${new Date().toISOString()}] Received message from ${message.terminalPhone}:`);
      log(`  Protocol: ${protocol}`);
      log(`  Message ID: 0x${message.messageId.toString(16).padStart(4, '0')}`);
      log(`  Serial: ${message.messageSerialNumber}`);
      log(`  From: ${rinfo.address}:${rinfo.port}`);

      let response = null;

      // Route message by ID
      switch (message.messageId) {
        case MSG_ID_REGISTER:
          response = this.auth.handleRegister(message);
          if (response) {
            this._updateDeviceModel(message);
            const info = this.auth.getDeviceInfo(message.terminalPhone);
            log(`  Device registered: ${message.terminalPhone} model=${info?.terminalModel} mfr=${info?.manufacturerId}`);
          }
          break;

        case MSG_ID_HEARTBEAT:
          response = this.auth.handleHeartbeat(message);
          log(`  Heartbeat from: ${message.terminalPhone}`);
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
          response = await this.handleMediaUpload(message);
          break;

        case MSG_ID_MEDIA_QUERY:
          response = await this.handleMediaQuery(message);
          break;

        case MSG_ID_MEDIA_QUERY_RESP:
          await this.handleMediaQueryResponse(message);
          break;

        case MSG_ID_MEDIA_DELETE:
          response = await this.handleMediaDelete(message);
          break;

        // ── JT/T 1078 device → server responses ──────────────────────────────
        case MSG_ID_JT1078_RESOURCE_LIST:
          await this.handleJT1078ResourceList(message);
          break;

        case MSG_ID_JT1078_FILE_UPLOAD_DONE:
          await this.handleJT1078FileUploadDone(message);
          break;

        case MSG_ID_JT1078_FILE_UPLOAD_CTRL_RESP:
          await this.handleJT1078FileUploadCtrlResp(message);
          break;

        default:
          log(`  Unknown message ID: 0x${message.messageId.toString(16).padStart(4, '0')}`);
          break;
      }

      // Send response if available
      if (response) {
        const responseBuffer = response.encode();
        
        if (protocol === 'UDP') {
          this.udpServer.send(responseBuffer, rinfo.port, rinfo.address, (err) => {
        if (err) {
          log(`[UDP] Error sending response: ${err}`);
        } else {
          log(`[UDP] Response sent to ${rinfo.address}:${rinfo.port}`);
        }
          });
        } else if (protocol === 'TCP' && rinfo.socket) {
          rinfo.socket.write(responseBuffer, (err) => {
            if (err) {
              log(`[TCP] Error sending response: ${err}`);
            } else {
              log(`[TCP] Response sent to ${rinfo.address}:${rinfo.port}`);
            }
          });
        }
      }
    } catch (error) {
      log(`Error handling message: ${error.message}`);
      log(`Stack: ${error.stack}`);
    }
  }

  /**
   * Decode alarm flags to human-readable strings
   */
  decodeAlarmFlags(alarm) {
    const flags = [];
    if (alarm & 0x0001) flags.push('Emergency');
    if (alarm & 0x0002) flags.push('Overspeed');
    if (alarm & 0x0004) flags.push('Fatigue');
    if (alarm & 0x0008) flags.push('Danger');
    if (alarm & 0x0010) flags.push('GNSS_Fault');
    if (alarm & 0x0020) flags.push('GNSS_Antenna_Fault');
    if (alarm & 0x0040) flags.push('Power_Undervoltage');
    if (alarm & 0x0080) flags.push('Power_Down');
    if (alarm & 0x0100) flags.push('LCD_Fault');
    if (alarm & 0x0200) flags.push('TTS_Fault');
    if (alarm & 0x0400) flags.push('Camera_Fault');
    if (alarm & 0x0800) flags.push('IC_Card_Fault');
    if (alarm & 0x1000) flags.push('Overspeed_Warning');
    if (alarm & 0x2000) flags.push('Fatigue_Warning');
    return flags.length > 0 ? flags.join(', ') : 'None';
  }

  /**
   * Decode status flags to human-readable strings
   */
  decodeStatusFlags(status) {
    const flags = [];
    if (status & 0x0001) flags.push('ACC_ON');
    if (status & 0x0002) flags.push('Located');
    if (status & 0x0004) flags.push('South_Latitude');
    if (status & 0x0008) flags.push('West_Longitude');
    if (status & 0x0010) flags.push('Parking');
    if (status & 0x0020) flags.push('Encrypted');
    return flags.length > 0 ? flags.join(', ') : 'None';
  }

  async handleLocationReport(message) {
    const location = GPSLocation.decode(message.messageBody);
    
    log(`  Location Report:`);
    log(`    Coordinates: ${location.latitude.toFixed(6)}°N, ${location.longitude.toFixed(6)}°E`);
    log(`    Speed: ${(location.speed / 10).toFixed(1)} km/h`);
    log(`    Heading: ${location.direction}°`);
    log(`    Altitude: ${location.altitude} m`);
    log(`    Time: ${location.time.toISOString()}`);
    log(`    Alarm Flags: 0x${location.alarm.toString(16).padStart(8, '0')} (${this.decodeAlarmFlags(location.alarm)})`);
    log(`    Status Flags: 0x${location.status.toString(16).padStart(8, '0')} (${this.decodeStatusFlags(location.status)})`);
    
    // Extended fields
    if (location.mileage > 0) {
      log(`    Mileage: ${location.mileage.toFixed(1)} km`);
    }
    if (location.fuel > 0) {
      log(`    Fuel: ${location.fuel.toFixed(1)} L`);
    }
    if (location.drivingSpeed > 0) {
      log(`    Driving Speed: ${(location.drivingSpeed / 10).toFixed(1)} km/h`);
    }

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

    log(`  Location Batch: ${locations.length} locations`);
    locations.forEach((loc, idx) => {
      log(`    [${idx + 1}] ${loc.latitude.toFixed(6)}°N, ${loc.longitude.toFixed(6)}°E`);
      log(`        Speed: ${(loc.speed / 10).toFixed(1)} km/h, Heading: ${loc.direction}°, Alt: ${loc.altitude}m`);
      log(`        Time: ${loc.time.toISOString()}`);
      if (loc.alarm > 0) {
        log(`        Alarms: ${this.decodeAlarmFlags(loc.alarm)}`);
      }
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
    
    log(`  Media Upload:`);
    log(`    ID: ${mediaInfo.mediaId}`);
    log(`    Type: ${mediaInfo.mediaType === 0 ? 'Image' : mediaInfo.mediaType === 1 ? 'Audio' : 'Video'}`);
    log(`    Size: ${mediaInfo.size} bytes`);
    log(`    Channel: ${mediaInfo.channelId}`);

    // Save media file
    if (mediaInfo.data) {
      const ext = mediaInfo.mediaType === 0 ? 'jpg' : mediaInfo.mediaType === 1 ? 'mp3' : 'mp4';
      const filename = `${message.terminalPhone}_${mediaInfo.mediaId}.${ext}`;
      const filepath = path.join(this.mediaStoragePath, filename);
      
      fs.writeFileSync(filepath, mediaInfo.data);
      log(`    Saved to: ${filepath}`);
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

    log(`  Media Query:`);
    log(`    Type: ${mediaType}, Channel: ${channelId}`);
    log(`    Time Range: ${startTime.toISOString()} - ${endTime.toISOString()}`);

    // In production, query from database
    // For demo, return empty list
    const mediaList = [];

    return MediaInfo.createMediaQueryResponse(
      message.terminalPhone,
      message.messageSerialNumber,
      mediaList
    );
  }

  async handleMediaQueryResponse(message) {
    const body = message.messageBody;
    if (!body || body.length < 2) {
      log(`  Media Query Response: Invalid body`);
      return;
    }

    const count = body.readUInt16BE(0);
    const mediaList = [];
    
    let offset = 2;
    for (let i = 0; i < count && offset + 13 <= body.length; i++) {
      const mediaId = body.readUInt32BE(offset);
      const mediaType = body[offset + 4];
      const channelId = body[offset + 5];
      const eventCode = body[offset + 6];
      const time = GPSLocation.decodeTime(body.slice(offset + 7, offset + 13));
      
      mediaList.push({
        mediaId: mediaId,
        mediaType: mediaType,
        channelId: channelId,
        eventCode: eventCode,
        time: time
      });
      
      offset += 13;
    }

    log(`  Media Query Response from ${message.terminalPhone}:`);
    log(`    Found ${mediaList.length} media item(s)`);
    mediaList.forEach((media, idx) => {
      const typeStr = media.mediaType === 0 ? 'Image' : media.mediaType === 1 ? 'Audio' : 'Video';
      log(`    [${idx + 1}] ID: ${media.mediaId}, Type: ${typeStr}, Channel: ${media.channelId}, Time: ${media.time.toISOString()}`);
    });

    // Store response for API access
    if (!this.deviceResponses.has(message.terminalPhone)) {
      this.deviceResponses.set(message.terminalPhone, []);
    }
    const responses = this.deviceResponses.get(message.terminalPhone);
    responses.push({
      type: 'media_query',
      data: mediaList,
      timestamp: new Date()
    });
    // Keep only last 100 responses per device
    if (responses.length > 100) {
      responses.shift();
    }
  }

  async handleMediaDelete(message) {
    const body = message.messageBody;
    const count = body.readUInt16BE(0);
    const mediaIds = [];

    for (let i = 0; i < count; i++) {
      mediaIds.push(body.readUInt32BE(2 + i * 4));
    }

    log(`  Media Delete: ${mediaIds.length} items`);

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

  // ─── JT/T 1078 Handlers ───────────────────────────────────────────────────

  /**
   * Update stored device model from registration info
   */
  _updateDeviceModel(message) {
    const info = this.auth.getDeviceInfo(message.terminalPhone);
    if (!info) return;
    const model = detectCameraModel(info.terminalModel, info.manufacturerId);
    const existing = this.deviceAddresses.get(message.terminalPhone) || {};
    this.deviceAddresses.set(message.terminalPhone, { ...existing, model, registeredAt: new Date() });
  }

  /**
   * 0x1205 - SD card resource list (response to 0x9205 query)
   */
  async handleJT1078ResourceList(message) {
    const parsed = JT1078Parser.parseResourceList(message.messageBody);
    const phone = message.terminalPhone;

    log(`  [JT1078] SD Card Resource List from ${phone}:`);
    log(`    Files found: ${parsed.fileCount}`);
    parsed.files.forEach((f, i) => {
      log(`    [${i + 1}] ch=${f.channelId} ${f.startTime.toISOString()} -> ${f.endTime.toISOString()} size=${f.fileSize}B alarm=0x${f.alarmFlag.toString(16)}`);
    });

    // Store file list for API access
    this.sdCardFiles.set(phone, {
      files: parsed.files,
      querySerial: parsed.respSerial,
      timestamp: new Date(),
    });

    // Also push into deviceResponses for backward compat
    this._pushResponse(phone, 'jt1078_resource_list', parsed);
  }

  /**
   * 0x1206 - File upload complete notification (response to 0x9206)
   */
  async handleJT1078FileUploadDone(message) {
    const parsed = JT1078Parser.parseFileUploadDone(message.messageBody);
    const phone = message.terminalPhone;

    const resultStr = parsed?.result === 0 ? 'SUCCESS' : `FAILED(${parsed?.result})`;
    log(`  [JT1078] File upload complete from ${phone}: serial=${parsed?.uploadMsgSerial} result=${resultStr}`);

    this.activeUploads.delete(phone);
    this._pushResponse(phone, 'jt1078_file_upload_done', parsed);
  }

  /**
   * 0x1207 - File upload control response
   */
  async handleJT1078FileUploadCtrlResp(message) {
    const parsed = JT1078Parser.parseFileUploadCtrlResp(message.messageBody);
    const phone = message.terminalPhone;

    log(`  [JT1078] File upload control response from ${phone}: serial=${parsed?.uploadMsgSerial} result=${parsed?.result}`);
    this._pushResponse(phone, 'jt1078_file_upload_ctrl_resp', parsed);
  }

  /**
   * Push a response entry for API access
   */
  _pushResponse(phone, type, data) {
    if (!this.deviceResponses.has(phone)) {
      this.deviceResponses.set(phone, []);
    }
    const responses = this.deviceResponses.get(phone);
    responses.push({ type, data, timestamp: new Date() });
    if (responses.length > 100) responses.shift();
  }

  start() {
    // Start UDP server
    this.udpServer.bind(this.port, '0.0.0.0');
    
    // Start TCP server
    this.tcpServer.listen(this.port, '0.0.0.0', () => {
      log(`\nJT/T 808 Server ready - Listening on TCP and UDP port ${this.port}`);
      log('Waiting for messages...\n');
    });

    // Start API server
    if (this.apiServer) {
      this.apiServer.listen(this.apiPort, '0.0.0.0', () => {
        log(`[API] HTTP API server listening on 0.0.0.0:${this.apiPort}`);
        log(`[API] Endpoints: http://0.0.0.0:${this.apiPort}/api/devices`);
      });
    }
  }

  stop() {
    this.udpServer.close();
    this.tcpServer.close();
    if (this.apiServer) {
      this.apiServer.close();
    }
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
   * Set server parameters for device
   * Configures device to automatically upload location, media, etc.
   */
  setParameters(phone, params) {
    return this.commands.setParameters(phone, params);
  }

  /**
   * Get list of registered devices
   * @returns {string[]} Array of device phone numbers
   */
  getRegisteredDevices() {
    return Array.from(this.deviceAddresses.keys());
  }

  // ─── JT1078 public methods ───────────────────────────────────────────────

  /** Start live stream from device to server RTP endpoint */
  startLiveStream(phone, opts = {}) {
    return this.commands.startLiveStream(phone, opts);
  }

  /** Stop live stream */
  stopLiveStream(phone, channelId = 0xFF) {
    return this.commands.stopLiveStream(phone, channelId);
  }

  /** Start playback of recorded video from device SD card via RTP */
  startPlayback(phone, opts = {}) {
    return this.commands.startPlayback(phone, opts);
  }

  /** Control active playback (pause/resume/stop/jump) */
  controlPlayback(phone, channelId, action, speed, jumpTo) {
    return this.commands.controlPlayback(phone, channelId, action, speed, jumpTo);
  }

  /** Query list of files on device SD card (device responds with 0x1205) */
  querySDCardFiles(phone, opts = {}) {
    return this.commands.querySDCardFiles(phone, opts);
  }

  /** Request device to upload file from SD card */
  requestFileUpload(phone, opts = {}) {
    const serial = this.commands.requestFileUpload(phone, opts);
    this.activeUploads.set(phone, { serial, startedAt: new Date(), opts });
    return serial;
  }

  /** Pause/resume/stop an active file upload */
  controlFileUpload(phone, uploadMsgSerial, action) {
    return this.commands.controlFileUpload(phone, uploadMsgSerial, action);
  }

  /** Get cached SD card file list for a device */
  getSDCardFiles(phone) {
    return this.sdCardFiles.get(phone) || null;
  }

  // ─── Device info ─────────────────────────────────────────────────────────

  /**
   * Get detailed device information including model
   * @returns {Array} Array of device objects with phone, address, port, protocol, model
   */
  getDeviceDetails() {
    const devices = [];
    for (const [phone, info] of this.deviceAddresses.entries()) {
      const regInfo = this.auth.getDeviceInfo(phone);
      devices.push({
        phone,
        address: info.address,
        port: info.port,
        protocol: info.protocol,
        model: info.model || 'UNKNOWN',
        lastSeen: info.lastSeen,
        registeredAt: info.registeredAt,
        manufacturerId: regInfo?.manufacturerId,
        terminalModel: regInfo?.terminalModel,
        terminalId: regInfo?.terminalId,
        licensePlate: regInfo?.licensePlate,
      });
    }
    return devices;
  }

  /**
   * Setup HTTP API for remote CLI access
   */
  setupAPI() {
    this.apiServer = http.createServer(async (req, res) => {
      // Enable CORS
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Content-Type', 'application/json');

      if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
      }

      const url = new URL(req.url, `http://${req.headers.host}`);
      const pathname = url.pathname;

      try {
        if (pathname === '/api/devices' && req.method === 'GET') {
          // Get all devices
          const devices = this.getDeviceDetails();
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, devices: devices }));
        } else if (pathname === '/api/responses' && req.method === 'GET') {
          // Get device responses
          const phone = url.searchParams.get('phone');
          if (phone) {
            // Get responses for specific device
            const responses = this.deviceResponses.get(phone) || [];
            res.writeHead(200);
            res.end(JSON.stringify({ success: true, phone: phone, responses: responses }));
          } else {
            // Get all responses
            const allResponses = {};
            for (const [phone, responses] of this.deviceResponses.entries()) {
              allResponses[phone] = responses;
            }
            res.writeHead(200);
            res.end(JSON.stringify({ success: true, responses: allResponses }));
          }
        } else if (pathname === '/api/media' && req.method === 'GET') {
          // Get media list for device (latest media query response)
          const phone = url.searchParams.get('phone');
          if (!phone) {
            res.writeHead(400);
            res.end(JSON.stringify({ success: false, error: 'Phone parameter required' }));
            return;
          }
          const responses = this.deviceResponses.get(phone) || [];
          const mediaResponse = responses.filter(r => r.type === 'media_query').pop();
          if (!mediaResponse) {
            res.writeHead(404);
            res.end(JSON.stringify({ success: false, error: 'No media query response found' }));
            return;
          }
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, phone: phone, media: mediaResponse.data, timestamp: mediaResponse.timestamp }));
        } else if (pathname === '/api/device' && req.method === 'GET') {
          const phone = url.searchParams.get('phone');
          if (!phone) { res.writeHead(400); res.end(JSON.stringify({ success: false, error: 'Phone required' })); return; }
          const device = this.deviceAddresses.get(phone);
          if (!device) { res.writeHead(404); res.end(JSON.stringify({ success: false, error: 'Device not found' })); return; }
          const regInfo = this.auth.getDeviceInfo(phone);
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, device: { phone, ...device, ...regInfo } }));

        // ── JT1078 endpoints ─────────────────────────────────────────────────

        } else if (pathname === '/api/jt1078/sd-files' && req.method === 'GET') {
          // Get cached SD card file list
          const phone = url.searchParams.get('phone');
          if (!phone) { res.writeHead(400); res.end(JSON.stringify({ success: false, error: 'Phone required' })); return; }
          const cached = this.getSDCardFiles(phone);
          if (!cached) { res.writeHead(404); res.end(JSON.stringify({ success: false, error: 'No SD file list. Send query-sd-files first.' })); return; }
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, phone, ...cached }));

        } else if (pathname === '/api/jt1078/query-sd-files' && req.method === 'POST') {
          // 0x9205 - Trigger SD card file query
          const body = await readBody(req);
          const { phone, channelId, startTime, endTime, mediaType, storageType } = body;
          if (!phone) { res.writeHead(400); res.end(JSON.stringify({ success: false, error: 'Phone required' })); return; }
          const serial = this.querySDCardFiles(phone, {
            channelId: channelId ?? 0xFF,
            startTime: startTime ? new Date(startTime) : undefined,
            endTime: endTime ? new Date(endTime) : undefined,
            mediaType,
            storageType,
          });
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, phone, serial, message: 'SD file query sent. Poll /api/jt1078/sd-files for results.' }));

        } else if (pathname === '/api/jt1078/live' && req.method === 'POST') {
          // 0x9101/0x9102 - Start or stop live stream
          const body = await readBody(req);
          const { phone, action, channelId, serverIp, tcpPort, udpPort, dataType, streamType } = body;
          if (!phone) { res.writeHead(400); res.end(JSON.stringify({ success: false, error: 'Phone required' })); return; }
          let serial;
          if (action === 'stop') {
            serial = this.stopLiveStream(phone, channelId ?? 0xFF);
          } else {
            serial = this.startLiveStream(phone, { channelId, serverIp, tcpPort, udpPort, dataType, streamType });
          }
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, phone, action: action || 'start', serial }));

        } else if (pathname === '/api/jt1078/playback' && req.method === 'POST') {
          // 0x9201 - Start playback (stream recorded video to server via RTP)
          const body = await readBody(req);
          const { phone, channelId, serverIp, tcpPort, udpPort, mediaType, storageType,
                  playbackMode, playbackSpeed, startTime, endTime } = body;
          if (!phone) { res.writeHead(400); res.end(JSON.stringify({ success: false, error: 'Phone required' })); return; }
          const serial = this.startPlayback(phone, {
            channelId, serverIp, tcpPort, udpPort, mediaType, storageType,
            playbackMode, playbackSpeed,
            startTime: startTime ? new Date(startTime) : undefined,
            endTime: endTime ? new Date(endTime) : undefined,
          });
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, phone, serial, message: 'Playback started. Device will stream to specified RTP endpoint.' }));

        } else if (pathname === '/api/jt1078/playback-ctrl' && req.method === 'POST') {
          // 0x9202 - Control playback
          const body = await readBody(req);
          const { phone, channelId, action, speed, jumpTo } = body;
          if (!phone) { res.writeHead(400); res.end(JSON.stringify({ success: false, error: 'Phone required' })); return; }
          const serial = this.controlPlayback(phone, channelId ?? 0x01, action ?? CTRL_STOP, speed ?? PLAYBACK_SPEED_1X, jumpTo ? new Date(jumpTo) : null);
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, phone, serial }));

        } else if (pathname === '/api/jt1078/upload-file' && req.method === 'POST') {
          // 0x9206 - Request SD card file upload
          const body = await readBody(req);
          const { phone, channelId, serverIp, tcpPort, udpPort, mediaType, storageType,
                  playbackMode, playbackSpeed, startTime, endTime, alarmFlag } = body;
          if (!phone) { res.writeHead(400); res.end(JSON.stringify({ success: false, error: 'Phone required' })); return; }
          const serial = this.requestFileUpload(phone, {
            channelId, serverIp, tcpPort, udpPort, mediaType, storageType,
            playbackMode, playbackSpeed, alarmFlag,
            startTime: startTime ? new Date(startTime) : undefined,
            endTime: endTime ? new Date(endTime) : undefined,
          });
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, phone, serial, message: 'File upload requested. Device will upload file.' }));

        } else if (pathname === '/api/jt1078/upload-ctrl' && req.method === 'POST') {
          // 0x9207 - Control file upload (pause/resume/stop)
          const body = await readBody(req);
          const { phone, uploadMsgSerial, action } = body;
          if (!phone || uploadMsgSerial === undefined) { res.writeHead(400); res.end(JSON.stringify({ success: false, error: 'Phone and uploadMsgSerial required' })); return; }
          const serial = this.controlFileUpload(phone, uploadMsgSerial, action ?? CTRL_STOP);
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, phone, serial }));

        } else if (pathname === '/api/health' && req.method === 'GET') {
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, status: 'running', port: this.port }));

        } else {
          res.writeHead(404);
          res.end(JSON.stringify({ success: false, error: 'Not found' }));
        }
      } catch (error) {
        res.writeHead(500);
        res.end(JSON.stringify({ success: false, error: error.message }));
      }
    });

    this.apiServer.on('error', (err) => {
      log(`[API] Server error: ${err}`);
    });
  }
}

// Start server if run directly (check if this is main module)
const isMainModule = process.argv[1] && 
                     (import.meta.url === `file://${process.argv[1]}` || 
                      import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/')));

if (isMainModule) {
  const server = new JT808Server(7611);
  server.start();

  // Graceful shutdown
  process.on('SIGINT', () => {
    log('\nShutting down server...');
    server.stop();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    log('\nShutting down server (SIGTERM)...');
    server.stop();
    process.exit(0);
  });
}

export default JT808Server;

