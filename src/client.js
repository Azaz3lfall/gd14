/**
 * JT/T 808 Protocol Client Simulator
 * Simulates a GPS tracking device
 */

import dgram from 'dgram';
import { JT808Message } from './protocol/message.mjs';
import { DeviceAuth } from './protocol/auth.mjs';
import { GPSLocation } from './protocol/gps.mjs';
import { MediaInfo } from './protocol/media.mjs';
import {
  MSG_ID_REGISTER,
  MSG_ID_HEARTBEAT,
  MSG_ID_LOCATION_REPORT,
  MSG_ID_MEDIA_UPLOAD,
  MSG_ID_MEDIA_QUERY,
  MSG_ID_MEDIA_QUERY_RESP,
  MSG_ID_MEDIA_DELETE,
  MSG_ID_IMAGE_UPLOAD,
  MSG_ID_AUDIO_UPLOAD,
  MSG_ID_VIDEO_UPLOAD,
  MEDIA_TYPE_IMAGE,
  MEDIA_TYPE_AUDIO,
  MEDIA_TYPE_VIDEO,
  STATUS_ACC_ON,
  STATUS_LOCATED
} from './protocol/constants.mjs';
import fs from 'fs';

class JT808Client {
  constructor(serverHost = 'localhost', serverPort = 7611) {
    this.serverHost = serverHost;
    this.serverPort = serverPort;
    this.client = dgram.createSocket('udp4');
    this.terminalPhone = '13800138000';
    this.messageSerialNumber = 0;
    this.authToken = null;
    this.isRegistered = false;

    this.setupHandlers();
  }

  setupHandlers() {
    this.client.on('message', (msg, rinfo) => {
      this.handleResponse(msg, rinfo);
    });

    this.client.on('error', (err) => {
      console.error('Client error:', err);
    });
  }

  handleResponse(buffer, rinfo) {
    try {
      const message = JT808Message.decode(buffer);
      console.log(`[${new Date().toISOString()}] Received response:`);
      console.log(`  Message ID: 0x${message.messageId.toString(16).padStart(4, '0')}`);
      console.log(`  Serial: ${message.messageSerialNumber}`);

      if (message.messageId === 0x8100) {
        // Registration response
        if (message.messageBody && message.messageBody.length >= 3) {
          const result = message.messageBody[0];
          if (result === 0) {
            this.authToken = message.messageBody.readUInt16BE(1);
            this.isRegistered = true;
            console.log(`  Registration successful! Auth Token: ${this.authToken}`);
          } else {
            console.log(`  Registration failed: ${result}`);
          }
        }
      } else if (message.messageId === 0x8001) {
        // Heartbeat response
        console.log(`  Heartbeat acknowledged`);
      } else if (message.messageId === 0x8800) {
        // Media upload response
        if (message.messageBody && message.messageBody.length >= 5) {
          const mediaId = message.messageBody.readUInt32BE(0);
          const result = message.messageBody[4];
          console.log(`  Media upload response: ID=${mediaId}, Result=${result}`);
        }
      } else if (message.messageId === MSG_ID_MEDIA_QUERY) {
        // Media query command from server
        console.log(`  Media query command received`);
        this.handleMediaQuery(message);
      } else if (message.messageId === MSG_ID_MEDIA_DELETE) {
        // Media delete command from server
        console.log(`  Media delete command received`);
        this.handleMediaDelete(message);
      } else if (message.messageId === 0x8201) {
        // Location query command from server
        console.log(`  Location query command received`);
        this.handleLocationQuery(message);
      }
    } catch (error) {
      console.error('Error handling response:', error);
    }
  }

  sendMessage(message) {
    const buffer = message.encode();
    this.client.send(buffer, this.serverPort, this.serverHost, (err) => {
      if (err) {
        console.error('Error sending message:', err);
      }
    });
    this.messageSerialNumber++;
  }

  register() {
    console.log('Registering device...');
    const msg = new JT808Message();
    msg.messageId = MSG_ID_REGISTER;
    msg.terminalPhone = this.terminalPhone;
    msg.messageSerialNumber = this.messageSerialNumber;

    // Registration body
    const body = Buffer.alloc(37);
    body.writeUInt16BE(1100, 0); // Province ID (Beijing)
    body.writeUInt16BE(1100, 2); // City ID
    body.write('TESTM', 0, 5, 4); // Manufacturer ID
    body.write('Test Terminal Model    ', 9, 20, 'ascii'); // Terminal Model
    body.write('TEST001', 29, 7, 'ascii'); // Terminal ID
    body[36] = 1; // License Plate Color (Yellow)

    msg.messageBody = body;
    this.sendMessage(msg);
  }

  sendHeartbeat() {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_HEARTBEAT;
    msg.terminalPhone = this.terminalPhone;
    msg.messageSerialNumber = this.messageSerialNumber;
    msg.messageBody = null;
    this.sendMessage(msg);
  }

  sendLocationReport(latitude, longitude, speed = 0, altitude = 0) {
    const location = new GPSLocation({
      latitude,
      longitude,
      altitude,
      speed: speed * 10, // Convert to 0.1 km/h
      direction: Math.floor(Math.random() * 360),
      time: new Date(),
      status: STATUS_ACC_ON | STATUS_LOCATED
    });

    const msg = GPSLocation.createLocationReport(
      this.terminalPhone,
      this.messageSerialNumber,
      location
    );
    this.sendMessage(msg);
  }

  sendImageUpload(imagePath, channelId = 1, eventCode = 1) {
    try {
      const imageData = fs.readFileSync(imagePath);
      const mediaInfo = new MediaInfo({
        mediaId: Date.now(),
        mediaType: MEDIA_TYPE_IMAGE,
        channelId,
        eventCode,
        data: imageData,
        size: imageData.length,
        location: new GPSLocation({
          latitude: 39.9042,
          longitude: 116.4074,
          time: new Date()
        })
      });

      const msg = MediaInfo.createImageUpload(
        this.terminalPhone,
        this.messageSerialNumber,
        mediaInfo
      );
      this.sendMessage(msg);
      console.log(`Sending image: ${imagePath} (${imageData.length} bytes)`);
    } catch (error) {
      console.error('Error reading image file:', error);
    }
  }

  sendAudioUpload(audioPath, channelId = 1, eventCode = 1) {
    try {
      const audioData = fs.readFileSync(audioPath);
      const mediaInfo = new MediaInfo({
        mediaId: Date.now(),
        mediaType: MEDIA_TYPE_AUDIO,
        channelId,
        eventCode,
        data: audioData,
        size: audioData.length,
        location: new GPSLocation({
          latitude: 39.9042,
          longitude: 116.4074,
          time: new Date()
        })
      });

      const msg = MediaInfo.createAudioUpload(
        this.terminalPhone,
        this.messageSerialNumber,
        mediaInfo
      );
      this.sendMessage(msg);
      console.log(`Sending audio: ${audioPath} (${audioData.length} bytes)`);
    } catch (error) {
      console.error('Error reading audio file:', error);
    }
  }

  sendVideoUpload(videoPath, channelId = 1, eventCode = 1) {
    try {
      const videoData = fs.readFileSync(videoPath);
      const mediaInfo = new MediaInfo({
        mediaId: Date.now(),
        mediaType: MEDIA_TYPE_VIDEO,
        channelId,
        eventCode,
        data: videoData,
        size: videoData.length,
        location: new GPSLocation({
          latitude: 39.9042,
          longitude: 116.4074,
          time: new Date()
        })
      });

      const msg = MediaInfo.createVideoUpload(
        this.terminalPhone,
        this.messageSerialNumber,
        mediaInfo
      );
      this.sendMessage(msg);
      console.log(`Sending video: ${videoPath} (${videoData.length} bytes)`);
    } catch (error) {
      console.error('Error reading video file:', error);
    }
  }

  start() {
    // Register first
    this.register();

    // Wait a bit then start sending periodic updates
    setTimeout(() => {
      if (this.isRegistered) {
        console.log('Starting periodic updates...');
        
        // Send heartbeat every 30 seconds
        setInterval(() => {
          this.sendHeartbeat();
        }, 30000);

        // Send location report every 10 seconds
        setInterval(() => {
          // Simulate movement
          const baseLat = 39.9042;
          const baseLon = 116.4074;
          const offset = Math.random() * 0.01;
          this.sendLocationReport(
            baseLat + (Math.random() - 0.5) * offset,
            baseLon + (Math.random() - 0.5) * offset,
            Math.random() * 100, // Speed 0-100 km/h
            Math.random() * 100 // Altitude 0-100 m
          );
        }, 10000);
      }
    }, 2000);
  }

  handleMediaQuery(message) {
    // Parse query parameters
    const body = message.messageBody;
    if (!body || body.length < 14) return;
    
    const mediaType = body[0];
    const channelId = body[1];
    const startTime = GPSLocation.decodeTime(body.slice(2, 8));
    const endTime = GPSLocation.decodeTime(body.slice(8, 14));
    
    console.log(`    Query: Type=${mediaType}, Channel=${channelId}`);
    console.log(`    Time Range: ${startTime.toISOString()} to ${endTime.toISOString()}`);
    
    // In a real device, this would query local storage and respond with media list
    // For demo, send empty response
    const mediaList = [];
    
    const resp = MediaInfo.createMediaQueryResponse(
      this.terminalPhone,
      message.messageSerialNumber,
      mediaList
    );
    
    this.sendMessage(resp);
    console.log(`    Sent media query response with ${mediaList.length} items`);
  }

  handleMediaDelete(message) {
    const body = message.messageBody;
    if (!body || body.length < 2) return;
    
    const count = body.readUInt16BE(0);
    const mediaIds = [];
    
    for (let i = 0; i < count; i++) {
      if (body.length >= 2 + (i + 1) * 4) {
        mediaIds.push(body.readUInt32BE(2 + i * 4));
      }
    }
    
    console.log(`    Delete request: ${mediaIds.length} media IDs`);
    mediaIds.forEach(id => console.log(`      - Media ID: ${id}`));
    
    // In a real device, delete files and respond
    const results = mediaIds.map(() => 0); // All success
    
    const resp = MediaInfo.createMediaDeleteResponse(
      this.terminalPhone,
      message.messageSerialNumber,
      mediaIds,
      results
    );
    
    this.sendMessage(resp);
    console.log(`    Sent media delete response`);
  }

  handleLocationQuery(message) {
    // Respond with current location
    const location = new GPSLocation({
      latitude: 39.9042,
      longitude: 116.4074,
      altitude: 50,
      speed: 600,
      direction: 90,
      time: new Date(),
      status: STATUS_ACC_ON | STATUS_LOCATED
    });
    
    const resp = GPSLocation.createLocationQueryResponse(
      this.terminalPhone,
      message.messageSerialNumber,
      location
    );
    
    this.sendMessage(resp);
    console.log(`    Sent location query response`);
  }

  close() {
    this.client.close();
  }
}

// Demo usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const client = new JT808Client('localhost', 7611);
  client.start();

  // Demo: Send location reports
  setTimeout(() => {
    console.log('\nSending location report...');
    client.sendLocationReport(39.9042, 116.4074, 60, 50);
  }, 3000);

  // Demo: Send media uploads (if files exist)
  setTimeout(() => {
    console.log('\nSending media uploads...');
    // Create sample media files for testing
    const testImage = Buffer.from('FAKE_IMAGE_DATA');
    fs.writeFileSync('/tmp/test_image.jpg', testImage);
    client.sendImageUpload('/tmp/test_image.jpg');
  }, 5000);

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log('\nShutting down client...');
    client.close();
    process.exit(0);
  });
}

export default JT808Client;

