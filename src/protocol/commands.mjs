/**
 * Server-to-Device Commands
 * Commands that the server sends to devices
 */

import { JT808Message } from './message.mjs';
import { GPSLocation } from './gps.mjs';
import { MediaInfo } from './media.mjs';
import {
  MSG_ID_MEDIA_QUERY,
  MSG_ID_MEDIA_DELETE,
  MSG_ID_LOCATION_QUERY,
  MSG_ID_PARAM_SETTING,
  MEDIA_TYPE_VIDEO,
  MEDIA_TYPE_AUDIO,
  MEDIA_TYPE_IMAGE
} from './constants.mjs';

export class ServerCommands {
  constructor(serverSocket, serverAddress, serverPort) {
    this.socket = serverSocket;
    this.serverAddress = serverAddress;
    this.serverPort = serverPort;
    this.messageSerialNumber = 0;
    this.deviceAddresses = new Map(); // phone -> {address, port}
  }

  /**
   * Register device address for sending commands
   */
  registerDevice(phone, address, port) {
    this.deviceAddresses.set(phone, { address, port });
  }

  /**
   * Get next message serial number
   */
  getNextSerialNumber() {
    this.messageSerialNumber = (this.messageSerialNumber + 1) % 65536;
    return this.messageSerialNumber;
  }

  /**
   * Send command to device
   */
  sendCommand(phone, message) {
    const device = this.deviceAddresses.get(phone);
    if (!device) {
      throw new Error(`Device ${phone} not found. Device must be registered first.`);
    }

    const buffer = message.encode();
    this.socket.send(buffer, device.port, device.address, (err) => {
      if (err) {
        console.error(`Error sending command to ${phone}:`, err);
        throw err;
      } else {
        console.log(`Command sent to device ${phone} at ${device.address}:${device.port}`);
      }
    });
  }

  /**
   * Query videos from device
   * @param {string} phone - Device phone number
   * @param {number} channelId - Channel ID (0xFF for all channels)
   * @param {Date} startTime - Start time for query (default: last 24 hours)
   * @param {Date} endTime - End time for query (default: now)
   * @returns {number} Message serial number
   */
  queryVideos(phone, channelId = 0xFF, startTime = null, endTime = null) {
    if (!startTime) {
      startTime = new Date(Date.now() - 24 * 60 * 60 * 1000); // Last 24 hours
    }
    if (!endTime) {
      endTime = new Date();
    }

    const msg = MediaInfo.createMediaQuery(
      phone,
      this.getNextSerialNumber(),
      MEDIA_TYPE_VIDEO,
      channelId,
      startTime,
      endTime
    );

    this.sendCommand(phone, msg);
    console.log(`Query videos command sent to ${phone}: channel=${channelId}, time range: ${startTime.toISOString()} to ${endTime.toISOString()}`);
    return msg.messageSerialNumber;
  }

  /**
   * Query all media (videos, audio, images) from device
   * @param {string} phone - Device phone number
   * @param {number} mediaType - Media type (0x00=Image, 0x01=Audio, 0x02=Video, 0xFF=All)
   * @param {number} channelId - Channel ID (0xFF for all channels)
   * @param {Date} startTime - Start time for query
   * @param {Date} endTime - End time for query
   */
  queryMedia(phone, mediaType = 0xFF, channelId = 0xFF, startTime = null, endTime = null) {
    if (!startTime) {
      startTime = new Date(Date.now() - 24 * 60 * 60 * 1000); // Last 24 hours
    }
    if (!endTime) {
      endTime = new Date();
    }

    const msg = MediaInfo.createMediaQuery(
      phone,
      this.getNextSerialNumber(),
      mediaType,
      channelId,
      startTime,
      endTime
    );

    this.sendCommand(phone, msg);
    return msg.messageSerialNumber;
  }

  /**
   * Request device to upload specific video by media ID
   * Note: In JT/T 808, devices typically upload media automatically after query.
   * This command triggers a query that will cause the device to upload.
   * @param {string} phone - Device phone number
   * @param {number} mediaId - Media ID to request
   * @param {number} channelId - Channel ID
   */
  requestVideoUpload(phone, mediaId, channelId = 1) {
    // Query for the specific media ID by querying recent videos
    // The device should respond with media info and then upload
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000); // Last 7 days
    
    const msg = MediaInfo.createMediaQuery(
      phone,
      this.getNextSerialNumber(),
      MEDIA_TYPE_VIDEO,
      channelId,
      startTime,
      endTime
    );

    this.sendCommand(phone, msg);
    console.log(`Requested video upload for media ID ${mediaId} from device ${phone}`);
    return msg.messageSerialNumber;
  }

  /**
   * Delete media from device
   * @param {string} phone - Device phone number
   * @param {number[]} mediaIds - Array of media IDs to delete
   */
  deleteMedia(phone, mediaIds) {
    const msg = MediaInfo.createMediaDelete(
      phone,
      this.getNextSerialNumber(),
      mediaIds
    );

    this.sendCommand(phone, msg);
    return msg.messageSerialNumber;
  }

  /**
   * Query device location
   * @param {string} phone - Device phone number
   */
  queryLocation(phone) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_LOCATION_QUERY;
    msg.terminalPhone = phone;
    msg.messageSerialNumber = this.getNextSerialNumber();
    msg.messageBody = null; // Location query has no body

    this.sendCommand(phone, msg);
    return msg.messageSerialNumber;
  }

  /**
   * Set server parameters to configure device behavior
   * This configures the device to automatically upload location, media, etc.
   * @param {string} phone - Device phone number
   * @param {Object} params - Parameter object
   * @param {number} params.locationInterval - Location upload interval in seconds (default: 30)
   * @param {number} params.heartbeatInterval - Heartbeat interval in seconds (default: 30)
   * @param {number} params.mediaUploadEnabled - Enable automatic media upload (1=enabled, 0=disabled)
   * @param {number} params.locationBatchEnabled - Enable location batch upload (1=enabled, 0=disabled)
   */
  setParameters(phone, params = {}) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_PARAM_SETTING;
    msg.terminalPhone = phone;
    msg.messageSerialNumber = this.getNextSerialNumber();

    // Build parameter body
    // Format: Parameter ID (1 byte) + Parameter Length (1 byte) + Parameter Value (variable)
    const buffers = [];

    // Parameter 0x0001: Location upload interval (4 bytes, seconds)
    if (params.locationInterval !== undefined) {
      buffers.push(Buffer.from([0x00, 0x01, 0x04])); // ID + Length
      const intervalBuf = Buffer.alloc(4);
      intervalBuf.writeUInt32BE(params.locationInterval, 0);
      buffers.push(intervalBuf);
    }

    // Parameter 0x0002: Heartbeat interval (4 bytes, seconds)
    if (params.heartbeatInterval !== undefined) {
      buffers.push(Buffer.from([0x00, 0x02, 0x04])); // ID + Length
      const intervalBuf = Buffer.alloc(4);
      intervalBuf.writeUInt32BE(params.heartbeatInterval, 0);
      buffers.push(intervalBuf);
    }

    // Parameter 0x0030: Media upload enabled (1 byte, 0=disabled, 1=enabled)
    if (params.mediaUploadEnabled !== undefined) {
      buffers.push(Buffer.from([0x00, 0x30, 0x01])); // ID + Length
      buffers.push(Buffer.from([params.mediaUploadEnabled ? 1 : 0]));
    }

    // Parameter 0x0031: Location batch upload enabled (1 byte, 0=disabled, 1=enabled)
    if (params.locationBatchEnabled !== undefined) {
      buffers.push(Buffer.from([0x00, 0x31, 0x01])); // ID + Length
      buffers.push(Buffer.from([params.locationBatchEnabled ? 1 : 0]));
    }

    if (buffers.length === 0) {
      throw new Error('At least one parameter must be set');
    }

    msg.messageBody = Buffer.concat(buffers);
    this.sendCommand(phone, msg);
    console.log(`Parameter setting command sent to ${phone}:`, params);
    return msg.messageSerialNumber;
  }
}

