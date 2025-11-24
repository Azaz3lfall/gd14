/**
 * Authentication and Device Registration
 */

import { JT808Message } from './message.mjs';
import {
  MSG_ID_REGISTER,
  MSG_ID_REGISTER_RESP,
  MSG_ID_HEARTBEAT,
  MSG_ID_HEARTBEAT_RESP,
  RESULT_SUCCESS,
  RESULT_FAILURE
} from './constants.mjs';

export class DeviceAuth {
  constructor() {
    this.registeredDevices = new Map(); // phone -> device info
    this.authTokens = new Map(); // phone -> auth token
  }

  /**
   * Handle device registration
   */
  handleRegister(message) {
    const body = message.messageBody;
    if (!body || body.length < 37) {
      return null;
    }

    // Parse registration data
    // Province ID (2 bytes) + City ID (2 bytes) + Manufacturer ID (5 bytes) + 
    // Terminal Model (20 bytes) + Terminal ID (7 bytes) + License Plate Color (1 byte) + License Plate (variable)
    const provinceId = body.readUInt16BE(0);
    const cityId = body.readUInt16BE(2);
    const manufacturerId = body.slice(4, 9).toString('ascii');
    const terminalModel = body.slice(9, 29).toString('ascii').replace(/\0/g, '');
    const terminalId = body.slice(29, 36).toString('ascii').replace(/\0/g, '');
    const licensePlateColor = body[36];
    const licensePlate = body.length > 37 ? body.slice(37).toString('utf8').replace(/\0/g, '') : '';

    const deviceInfo = {
      phone: message.terminalPhone,
      provinceId,
      cityId,
      manufacturerId,
      terminalModel,
      terminalId,
      licensePlateColor,
      licensePlate,
      registerTime: new Date()
    };

    // Generate auth token
    const authToken = this.generateAuthToken(message.terminalPhone);
    
    // Store device info
    this.registeredDevices.set(message.terminalPhone, deviceInfo);
    this.authTokens.set(message.terminalPhone, authToken);

    // Create response
    const resp = new JT808Message();
    resp.messageId = MSG_ID_REGISTER_RESP;
    resp.terminalPhone = message.terminalPhone;
    resp.messageSerialNumber = message.messageSerialNumber;

    // Response body: Result (1 byte) + Auth Token (2 bytes)
    const respBody = Buffer.alloc(3);
    respBody[0] = RESULT_SUCCESS;
    respBody.writeUInt16BE(authToken, 1);
    resp.messageBody = respBody;

    return resp;
  }

  /**
   * Handle heartbeat
   */
  handleHeartbeat(message) {
    const resp = new JT808Message();
    resp.messageId = MSG_ID_HEARTBEAT_RESP;
    resp.terminalPhone = message.terminalPhone;
    resp.messageSerialNumber = message.messageSerialNumber;
    // Heartbeat response has no body
    resp.messageBody = null;
    return resp;
  }

  /**
   * Verify device is registered
   */
  isRegistered(phone) {
    return this.registeredDevices.has(phone);
  }

  /**
   * Get device info
   */
  getDeviceInfo(phone) {
    return this.registeredDevices.get(phone);
  }

  /**
   * Generate auth token
   */
  generateAuthToken(phone) {
    // Simple token generation (in production, use more secure method)
    const timestamp = Date.now();
    const hash = phone.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return (hash + timestamp) % 65536;
  }

  /**
   * Verify auth token
   */
  verifyAuthToken(phone, token) {
    const storedToken = this.authTokens.get(phone);
    return storedToken === token;
  }
}

