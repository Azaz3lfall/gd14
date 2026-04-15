/**
 * JT/T 1078 Video Extension Protocol
 * Handles real-time video streaming and SD card playback for vehicle cameras
 * including Jimi JC181, JC400, JC200, JC261 and compatible devices
 */

import { JT808Message } from './message.mjs';
import { GPSLocation } from './gps.mjs';
import {
  MSG_ID_JT1078_REALTIME_REQ,
  MSG_ID_JT1078_REALTIME_STOP,
  MSG_ID_JT1078_PLAYBACK_REQ,
  MSG_ID_JT1078_PLAYBACK_CTRL,
  MSG_ID_JT1078_RESOURCE_QUERY,
  MSG_ID_JT1078_FILE_UPLOAD_CMD,
  MSG_ID_JT1078_FILE_UPLOAD_CTRL,
  MSG_ID_JT1078_RESOURCE_LIST,
  MSG_ID_JT1078_FILE_UPLOAD_DONE,
  JT1078_RESOURCE_AV,
  STORAGE_SD,
  PLAYBACK_NORMAL,
  PLAYBACK_SPEED_1X,
  CTRL_STOP,
} from './constants.mjs';

/**
 * Encode an IPv4 address string to 4 bytes
 */
function encodeIPv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4) throw new Error(`Invalid IPv4 address: ${ip}`);
  return Buffer.from(parts);
}

/**
 * Build a JT808 message with given ID and body
 */
function buildMsg(msgId, phone, serial, body) {
  const msg = new JT808Message();
  msg.messageId = msgId;
  msg.terminalPhone = phone;
  msg.messageSerialNumber = serial;
  msg.messageBody = body || null;
  return msg;
}

export class JT1078Commands {
  /**
   * 0x9101 - Start real-time audio/video (live stream)
   * Device will open an RTP/RTSP stream to the specified server.
   *
   * @param {string} phone
   * @param {number} serial
   * @param {object} opts
   * @param {string}  opts.serverIp    - Server IP to stream to
   * @param {number}  opts.tcpPort     - TCP port for RTP
   * @param {number}  opts.udpPort     - UDP port for RTP (0 = TCP only)
   * @param {number}  opts.channelId   - Logical channel (1-5, 0xFF = all)
   * @param {number}  opts.dataType    - 0=AV, 1=audio, 2=video, 3=all
   * @param {number}  opts.streamType  - 0=main, 1=sub-stream
   */
  static buildRealtimeReq(phone, serial, opts = {}) {
    const {
      serverIp = '0.0.0.0',
      tcpPort = 6000,
      udpPort = 0,
      channelId = 0x01,
      dataType = 0x00,
      streamType = 0x00,
    } = opts;

    const body = Buffer.alloc(12);
    encodeIPv4(serverIp).copy(body, 0);
    body.writeUInt16BE(tcpPort, 4);
    body.writeUInt16BE(udpPort, 6);
    body[8] = channelId;
    body[9] = dataType;
    body[10] = streamType;
    // byte 11 reserved

    return buildMsg(MSG_ID_JT1078_REALTIME_REQ, phone, serial, body);
  }

  /**
   * 0x9102 - Stop real-time audio/video
   *
   * @param {string} phone
   * @param {number} serial
   * @param {number} channelId
   * @param {number} closeType - 0=close stream, 1=switch sub-stream
   */
  static buildRealtimeStop(phone, serial, channelId = 0xFF, closeType = 0x00) {
    const body = Buffer.from([channelId, closeType]);
    return buildMsg(MSG_ID_JT1078_REALTIME_STOP, phone, serial, body);
  }

  /**
   * 0x9201 - Playback request (stream a recorded file to server via RTP)
   *
   * @param {string} phone
   * @param {number} serial
   * @param {object} opts
   * @param {string}  opts.serverIp      - Server IP to stream to
   * @param {number}  opts.tcpPort       - TCP port
   * @param {number}  opts.udpPort       - UDP port (0 = TCP)
   * @param {number}  opts.channelId     - Channel ID
   * @param {number}  opts.mediaType     - 0=AV, 1=audio, 2=video
   * @param {number}  opts.storageType   - 0=primary, 1=SD, 2=USB
   * @param {number}  opts.playbackMode  - PLAYBACK_* constant
   * @param {number}  opts.playbackSpeed - PLAYBACK_SPEED_* constant
   * @param {Date}    opts.startTime
   * @param {Date}    opts.endTime
   */
  static buildPlaybackReq(phone, serial, opts = {}) {
    const {
      serverIp = '0.0.0.0',
      tcpPort = 6000,
      udpPort = 0,
      channelId = 0x01,
      mediaType = JT1078_RESOURCE_AV,
      storageType = STORAGE_SD,
      playbackMode = PLAYBACK_NORMAL,
      playbackSpeed = PLAYBACK_SPEED_1X,
      startTime = new Date(Date.now() - 3600000),
      endTime = new Date(),
    } = opts;

    const body = Buffer.alloc(26);
    encodeIPv4(serverIp).copy(body, 0);
    body.writeUInt16BE(tcpPort, 4);
    body.writeUInt16BE(udpPort, 6);
    body[8] = channelId;
    body[9] = mediaType;
    body[10] = storageType;
    body[11] = playbackMode;
    body[12] = playbackSpeed;

    const loc = new GPSLocation();
    loc.encodeTime(startTime).copy(body, 13);
    loc.encodeTime(endTime).copy(body, 19);

    return buildMsg(MSG_ID_JT1078_PLAYBACK_REQ, phone, serial, body);
  }

  /**
   * 0x9202 - Playback control
   *
   * @param {string} phone
   * @param {number} serial
   * @param {number} channelId
   * @param {number} action  - CTRL_* constant
   * @param {number} speed   - PLAYBACK_SPEED_* (used when action = CTRL_FAST_FORWARD/REWIND)
   * @param {Date}   jumpTo  - Target time (used when action = CTRL_JUMP_TO_TIME)
   */
  static buildPlaybackCtrl(phone, serial, channelId, action = CTRL_STOP, speed = PLAYBACK_SPEED_1X, jumpTo = null) {
    const body = Buffer.alloc(9);
    body[0] = channelId;
    body[1] = action;
    body[2] = speed;

    const loc = new GPSLocation();
    const t = jumpTo || new Date();
    loc.encodeTime(t).copy(body, 3);

    return buildMsg(MSG_ID_JT1078_PLAYBACK_CTRL, phone, serial, body);
  }

  /**
   * 0x9205 - Query resource list on SD card
   * Device responds with 0x1205 containing the file list.
   *
   * @param {string} phone
   * @param {number} serial
   * @param {object} opts
   * @param {Date}   opts.startTime
   * @param {Date}   opts.endTime
   * @param {number} opts.channelId   - Channel ID (0xFF = all)
   * @param {number} opts.mediaType   - JT1078_RESOURCE_* constant
   * @param {number} opts.storageType - STORAGE_* constant
   * @param {number} opts.alarmFlag   - 0 = no filter
   */
  static buildResourceQuery(phone, serial, opts = {}) {
    const {
      startTime = new Date(Date.now() - 86400000),
      endTime = new Date(),
      channelId = 0xFF,
      mediaType = JT1078_RESOURCE_AV,
      storageType = STORAGE_SD,
      alarmFlag = 0x00,
    } = opts;

    const body = Buffer.alloc(16);
    const loc = new GPSLocation();
    loc.encodeTime(startTime).copy(body, 0);
    loc.encodeTime(endTime).copy(body, 6);
    body[12] = channelId;
    body[13] = mediaType;
    body[14] = storageType;
    body[15] = alarmFlag;

    return buildMsg(MSG_ID_JT1078_RESOURCE_QUERY, phone, serial, body);
  }

  /**
   * 0x9206 - File upload command
   * Instructs device to upload a specific file (from SD card) to an FTP server.
   *
   * @param {string} phone
   * @param {number} serial
   * @param {object} opts
   * @param {string}  opts.serverIp    - FTP/upload server IP
   * @param {number}  opts.tcpPort     - Upload TCP port
   * @param {number}  opts.udpPort     - Upload UDP port
   * @param {number}  opts.channelId   - Channel ID
   * @param {number}  opts.mediaType
   * @param {number}  opts.storageType
   * @param {number}  opts.playbackMode
   * @param {number}  opts.playbackSpeed
   * @param {Date}    opts.startTime
   * @param {Date}    opts.endTime
   * @param {number}  opts.alarmFlag   - Alarm filter (0 = no filter)
   */
  static buildFileUploadCmd(phone, serial, opts = {}) {
    const {
      serverIp = '0.0.0.0',
      tcpPort = 6000,
      udpPort = 0,
      channelId = 0x01,
      mediaType = JT1078_RESOURCE_AV,
      storageType = STORAGE_SD,
      playbackMode = PLAYBACK_NORMAL,
      playbackSpeed = PLAYBACK_SPEED_1X,
      startTime = new Date(Date.now() - 3600000),
      endTime = new Date(),
      alarmFlag = 0x00,
    } = opts;

    // IP(4) + TCPPort(2) + UDPPort(2) + ch(1) + media(1) + storage(1) + mode(1) + speed(1) + start(6) + end(6) + alarm(4) = 29
    const body = Buffer.alloc(29);
    encodeIPv4(serverIp).copy(body, 0);
    body.writeUInt16BE(tcpPort, 4);
    body.writeUInt16BE(udpPort, 6);
    body[8] = channelId;
    body[9] = mediaType;
    body[10] = storageType;
    body[11] = playbackMode;
    body[12] = playbackSpeed;

    const loc = new GPSLocation();
    loc.encodeTime(startTime).copy(body, 13);
    loc.encodeTime(endTime).copy(body, 19);
    body.writeUInt32BE(alarmFlag, 25);

    return buildMsg(MSG_ID_JT1078_FILE_UPLOAD_CMD, phone, serial, body);
  }

  /**
   * 0x9207 - File upload control (pause/resume/stop an ongoing upload)
   *
   * @param {string} phone
   * @param {number} serial
   * @param {number} uploadMsgSerial - Serial number of the original 0x9206 command
   * @param {number} action          - CTRL_* constant
   */
  static buildFileUploadCtrl(phone, serial, uploadMsgSerial, action = CTRL_STOP) {
    const body = Buffer.alloc(3);
    body.writeUInt16BE(uploadMsgSerial, 0);
    body[2] = action;
    return buildMsg(MSG_ID_JT1078_FILE_UPLOAD_CTRL, phone, serial, body);
  }
}

export class JT1078Parser {
  /**
   * Parse 0x1205 - Resource list from device
   * Returns array of file descriptor objects
   */
  static parseResourceList(body) {
    if (!body || body.length < 6) return { respSerial: 0, files: [] };

    const respSerial = body.readUInt16BE(0);
    const fileCount = body.readUInt32BE(2);
    const files = [];

    let offset = 6;
    for (let i = 0; i < fileCount; i++) {
      // Each entry: channelId(1) + startTime(6) + endTime(6) + alarmFlag(4) + fileSize(4) = 21 bytes
      if (offset + 21 > body.length) break;

      const channelId = body[offset];
      const startTime = GPSLocation.decodeTime(body.slice(offset + 1, offset + 7));
      const endTime = GPSLocation.decodeTime(body.slice(offset + 7, offset + 13));
      const alarmFlag = body.readUInt32BE(offset + 13);
      const fileSize = body.readUInt32BE(offset + 17);

      files.push({ channelId, startTime, endTime, alarmFlag, fileSize });
      offset += 21;
    }

    return { respSerial, fileCount, files };
  }

  /**
   * Parse 0x1206 - File upload complete notification
   */
  static parseFileUploadDone(body) {
    if (!body || body.length < 2) return null;
    const uploadMsgSerial = body.readUInt16BE(0);
    const result = body.length > 2 ? body[2] : 0;
    return { uploadMsgSerial, result };
  }

  /**
   * Parse 0x1207 - File upload control response
   */
  static parseFileUploadCtrlResp(body) {
    if (!body || body.length < 3) return null;
    const uploadMsgSerial = body.readUInt16BE(0);
    const result = body[2];
    return { uploadMsgSerial, result };
  }
}

/**
 * Detect camera model from registration data
 * Returns a normalized model string (e.g. 'JC181', 'JC400', 'GENERIC')
 */
export function detectCameraModel(terminalModel, manufacturerId) {
  if (!terminalModel) return 'GENERIC';

  const model = terminalModel.trim().toUpperCase();

  // Jimi IoT models
  if (model.includes('JC181')) return 'JC181';
  if (model.includes('JC400')) return 'JC400';
  if (model.includes('JC200')) return 'JC200';
  if (model.includes('JC261')) return 'JC261';
  if (model.includes('JC450')) return 'JC450';
  if (model.includes('JC300')) return 'JC300';

  // Other known manufacturers (extend as needed)
  if (model.includes('GD14') || model.includes('GT')) return 'GD14';
  if (model.includes('TK')) return 'TK-SERIES';

  return 'GENERIC';
}

const CAP_MAP = {
  JC181: 0x07,   // JT1078 + SD_PLAYBACK + LIVE_STREAM
  JC400: 0x0F,   // all capabilities
  JC200: 0x07,
  JC261: 0x0F,
  JC450: 0x0F,
  JC300: 0x07,
  GD14: 0x00,
  GENERIC: 0x00,
};

/**
 * Return capability flags for a given model string
 */
export function getCameraCapabilities(modelString) {
  return CAP_MAP[modelString] ?? 0x00;
}

export function hasCapability(modelString, capFlag) {
  return ((CAP_MAP[modelString] ?? 0x00) & capFlag) !== 0;
}
