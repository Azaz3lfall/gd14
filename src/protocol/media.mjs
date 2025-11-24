/**
 * Media Features
 * Handles video, audio, and image uploads and queries
 */

import { JT808Message } from './message.mjs';
import { GPSLocation } from './gps.mjs';
import {
  MSG_ID_MEDIA_UPLOAD,
  MSG_ID_MEDIA_UPLOAD_RESP,
  MSG_ID_MEDIA_QUERY,
  MSG_ID_MEDIA_QUERY_RESP,
  MSG_ID_MEDIA_DELETE,
  MSG_ID_MEDIA_DELETE_RESP,
  MSG_ID_VIDEO_UPLOAD,
  MSG_ID_AUDIO_UPLOAD,
  MSG_ID_IMAGE_UPLOAD,
  MEDIA_TYPE_IMAGE,
  MEDIA_TYPE_AUDIO,
  MEDIA_TYPE_VIDEO,
  RESULT_SUCCESS,
  RESULT_FAILURE
} from './constants.mjs';

export class MediaInfo {
  constructor(data = {}) {
    this.mediaId = data.mediaId || 0;
    this.mediaType = data.mediaType || MEDIA_TYPE_IMAGE;
    this.channelId = data.channelId || 0;
    this.eventCode = data.eventCode || 0;
    this.location = data.location || null;
    this.data = data.data || null;
    this.size = data.size || 0;
    this.format = data.format || '';
    this.time = data.time || new Date();
  }

  /**
   * Encode media upload message body
   */
  encodeUploadBody() {
    const buffers = [];
    
    // Media ID (4 bytes)
    const idBuffer = Buffer.alloc(4);
    idBuffer.writeUInt32BE(this.mediaId, 0);
    buffers.push(idBuffer);
    
    // Media Type (1 byte)
    buffers.push(Buffer.from([this.mediaType]));
    
    // Channel ID (1 byte)
    buffers.push(Buffer.from([this.channelId]));
    
    // Event Code (1 byte)
    buffers.push(Buffer.from([this.eventCode]));
    
    // Location (28 bytes) - same format as GPS location
    if (this.location) {
      buffers.push(this.location.encode());
    } else {
      buffers.push(Buffer.alloc(28));
    }
    
    // Media data length (4 bytes)
    const dataLength = this.data ? this.data.length : 0;
    const lengthBuffer = Buffer.alloc(4);
    lengthBuffer.writeUInt32BE(dataLength, 0);
    buffers.push(lengthBuffer);
    
    // Media data
    if (this.data) {
      buffers.push(Buffer.from(this.data));
    }
    
    return Buffer.concat(buffers);
  }

  /**
   * Decode media upload message body
   */
  static decodeUploadBody(buffer) {
    const media = new MediaInfo();
    let offset = 0;
    
    // Media ID
    media.mediaId = buffer.readUInt32BE(offset);
    offset += 4;
    
    // Media Type
    media.mediaType = buffer[offset];
    offset += 1;
    
    // Channel ID
    media.channelId = buffer[offset];
    offset += 1;
    
    // Event Code
    media.eventCode = buffer[offset];
    offset += 1;
    
    // Location (28 bytes)
    if (buffer.length >= offset + 28) {
      media.location = GPSLocation.decode(buffer.slice(offset, offset + 28));
      offset += 28;
    }
    
    // Media data length
    if (buffer.length >= offset + 4) {
      const dataLength = buffer.readUInt32BE(offset);
      offset += 4;
      
      // Media data
      if (buffer.length >= offset + dataLength) {
        media.data = buffer.slice(offset, offset + dataLength);
        media.size = dataLength;
      }
    }
    
    return media;
  }

  /**
   * Create media upload message
   */
  static createMediaUpload(terminalPhone, serialNumber, mediaInfo) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_MEDIA_UPLOAD;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    msg.messageBody = mediaInfo.encodeUploadBody();
    return msg;
  }

  /**
   * Create media upload response
   */
  static createMediaUploadResponse(terminalPhone, serialNumber, mediaId, result) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_MEDIA_UPLOAD_RESP;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    
    // Response body: Media ID (4 bytes) + Result (1 byte)
    const body = Buffer.alloc(5);
    body.writeUInt32BE(mediaId, 0);
    body[4] = result;
    msg.messageBody = body;
    
    return msg;
  }

  /**
   * Create media query message
   */
  static createMediaQuery(terminalPhone, serialNumber, mediaType, channelId, startTime, endTime) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_MEDIA_QUERY;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    
    // Query body: Media Type (1) + Channel ID (1) + Start Time (6) + End Time (6)
    const body = Buffer.alloc(14);
    body[0] = mediaType;
    body[1] = channelId;
    
    // Use GPSLocation for time encoding
    const loc = new GPSLocation();
    loc.time = startTime;
    loc.encodeTime(startTime).copy(body, 2);
    loc.encodeTime(endTime).copy(body, 8);
    
    msg.messageBody = body;
    return msg;
  }

  /**
   * Create media query response
   */
  static createMediaQueryResponse(terminalPhone, serialNumber, mediaList) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_MEDIA_QUERY_RESP;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    
    // Response body: Count (2 bytes) + Media Info List
    const count = mediaList.length;
    const buffers = [Buffer.alloc(2)];
    buffers[0].writeUInt16BE(count, 0);
    
    mediaList.forEach(media => {
      // Each media info: ID (4) + Type (1) + Channel (1) + Event (1) + Time (6)
      const info = Buffer.alloc(13);
      info.writeUInt32BE(media.mediaId, 0);
      info[4] = media.mediaType;
      info[5] = media.channelId;
      info[6] = media.eventCode;
      
      // Use GPSLocation for time encoding
      const loc = new GPSLocation();
      loc.time = media.time;
      loc.encodeTime(media.time).copy(info, 7);
      
      buffers.push(info);
    });
    
    msg.messageBody = Buffer.concat(buffers);
    return msg;
  }

  /**
   * Create media delete message
   */
  static createMediaDelete(terminalPhone, serialNumber, mediaIdList) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_MEDIA_DELETE;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    
    // Delete body: Count (2 bytes) + Media ID List (4 bytes each)
    const count = mediaIdList.length;
    const body = Buffer.alloc(2 + count * 4);
    body.writeUInt16BE(count, 0);
    
    mediaIdList.forEach((mediaId, index) => {
      body.writeUInt32BE(mediaId, 2 + index * 4);
    });
    
    msg.messageBody = body;
    return msg;
  }

  /**
   * Create media delete response
   */
  static createMediaDeleteResponse(terminalPhone, serialNumber, mediaIdList, results) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_MEDIA_DELETE_RESP;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    
    // Response body: Count (2 bytes) + (Media ID (4) + Result (1)) for each
    const count = mediaIdList.length;
    const body = Buffer.alloc(2 + count * 5);
    body.writeUInt16BE(count, 0);
    
    mediaIdList.forEach((mediaId, index) => {
      body.writeUInt32BE(mediaId, 2 + index * 5);
      body[2 + index * 5 + 4] = results[index] || RESULT_FAILURE;
    });
    
    msg.messageBody = body;
    return msg;
  }

  /**
   * Create video upload message
   */
  static createVideoUpload(terminalPhone, serialNumber, mediaInfo) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_VIDEO_UPLOAD;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    msg.messageBody = mediaInfo.encodeUploadBody();
    return msg;
  }

  /**
   * Create audio upload message
   */
  static createAudioUpload(terminalPhone, serialNumber, mediaInfo) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_AUDIO_UPLOAD;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    msg.messageBody = mediaInfo.encodeUploadBody();
    return msg;
  }

  /**
   * Create image upload message
   */
  static createImageUpload(terminalPhone, serialNumber, mediaInfo) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_IMAGE_UPLOAD;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    msg.messageBody = mediaInfo.encodeUploadBody();
    return msg;
  }
}

