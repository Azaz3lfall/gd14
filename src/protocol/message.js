/**
 * JT/T 808 Protocol Message Structure
 * Handles message encoding/decoding, checksum calculation
 */

import crypto from 'crypto';

export class JT808Message {
  constructor() {
    this.head = 0x7E;
    this.messageId = 0;
    this.messageBodyProperty = 0;
    this.terminalPhone = '';
    this.messageSerialNumber = 0;
    this.messageBody = null;
    this.checkCode = 0;
  }

  /**
   * Encode message to buffer
   */
  encode() {
    const bodyBuffer = this.messageBody ? Buffer.from(this.messageBody) : Buffer.alloc(0);
    const bodyLength = bodyBuffer.length;
    
    // Message Body Property: bit 0-9 = length, bit 10-12 = encryption, bit 13 = sub-packet, bit 14-15 = reserved
    this.messageBodyProperty = bodyLength & 0x3FF;
    
    // Build message header
    const header = Buffer.alloc(12);
    header.writeUInt16BE(this.messageId, 0);
    header.writeUInt16BE(this.messageBodyProperty, 2);
    
    // Terminal phone number (6 bytes BCD)
    const phoneBuffer = this.phoneToBCD(this.terminalPhone);
    phoneBuffer.copy(header, 4, 0, 6);
    
    header.writeUInt16BE(this.messageSerialNumber, 10);
    
    // Combine header and body
    let message = Buffer.concat([header, bodyBuffer]);
    
    // Calculate checksum (XOR of all bytes except head and tail)
    this.checkCode = this.calculateChecksum(message);
    message = Buffer.concat([message, Buffer.from([this.checkCode])]);
    
    // Escape special bytes (0x7E -> 0x7D 0x02, 0x7D -> 0x7D 0x01)
    message = this.escapeMessage(message);
    
    // Add head and tail
    return Buffer.concat([Buffer.from([this.head]), message, Buffer.from([this.head])]);
  }

  /**
   * Decode buffer to message
   */
  static decode(buffer) {
    // Remove head and tail
    let message = buffer.slice(1, buffer.length - 1);
    
    // Unescape message
    message = JT808Message.unescapeMessage(message);
    
    // Extract check code
    const checkCode = message[message.length - 1];
    const data = message.slice(0, message.length - 1);
    
    // Verify checksum
    const calculatedCheck = JT808Message.calculateChecksum(data);
    if (checkCode !== calculatedCheck) {
      throw new Error('Checksum verification failed');
    }
    
    // Parse header
    const msg = new JT808Message();
    msg.messageId = data.readUInt16BE(0);
    msg.messageBodyProperty = data.readUInt16BE(2);
    msg.terminalPhone = JT808Message.BCDToPhone(data.slice(4, 10));
    msg.messageSerialNumber = data.readUInt16BE(10);
    
    // Extract body
    const bodyLength = msg.messageBodyProperty & 0x3FF;
    if (bodyLength > 0) {
      msg.messageBody = data.slice(12, 12 + bodyLength);
    }
    
    msg.checkCode = checkCode;
    
    return msg;
  }

  /**
   * Convert phone number to BCD format
   */
  phoneToBCD(phone) {
    const buffer = Buffer.alloc(6);
    const digits = phone.replace(/\D/g, '').padStart(12, '0').slice(0, 12);
    
    for (let i = 0; i < 6; i++) {
      const high = parseInt(digits[i * 2] || '0', 10);
      const low = parseInt(digits[i * 2 + 1] || '0', 10);
      buffer[i] = (high << 4) | low;
    }
    
    return buffer;
  }

  /**
   * Convert BCD to phone number
   */
  static BCDToPhone(buffer) {
    let phone = '';
    for (let i = 0; i < buffer.length; i++) {
      const high = (buffer[i] >> 4) & 0x0F;
      const low = buffer[i] & 0x0F;
      phone += high.toString();
      if (low !== 0x0F) {
        phone += low.toString();
      }
    }
    return phone.replace(/^0+/, '');
  }

  /**
   * Calculate checksum (XOR of all bytes)
   */
  calculateChecksum(buffer) {
    let checksum = 0;
    for (let i = 0; i < buffer.length; i++) {
      checksum ^= buffer[i];
    }
    return checksum;
  }

  static calculateChecksum(buffer) {
    let checksum = 0;
    for (let i = 0; i < buffer.length; i++) {
      checksum ^= buffer[i];
    }
    return checksum;
  }

  /**
   * Escape special bytes in message
   */
  escapeMessage(buffer) {
    const result = [];
    for (let i = 0; i < buffer.length; i++) {
      if (buffer[i] === 0x7E) {
        result.push(0x7D, 0x02);
      } else if (buffer[i] === 0x7D) {
        result.push(0x7D, 0x01);
      } else {
        result.push(buffer[i]);
      }
    }
    return Buffer.from(result);
  }

  /**
   * Unescape message
   */
  static unescapeMessage(buffer) {
    const result = [];
    for (let i = 0; i < buffer.length; i++) {
      if (buffer[i] === 0x7D && i + 1 < buffer.length) {
        if (buffer[i + 1] === 0x02) {
          result.push(0x7E);
          i++;
        } else if (buffer[i + 1] === 0x01) {
          result.push(0x7D);
          i++;
        } else {
          result.push(buffer[i]);
        }
      } else {
        result.push(buffer[i]);
      }
    }
    return Buffer.from(result);
  }
}

