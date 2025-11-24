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
}

