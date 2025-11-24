/**
 * GPS Location Features
 * Handles location reporting, querying, and batch upload
 */

import { JT808Message } from './message.mjs';
import {
  MSG_ID_LOCATION_REPORT,
  MSG_ID_LOCATION_QUERY,
  MSG_ID_LOCATION_QUERY_RESP,
  MSG_ID_LOCATION_BATCH,
  MSG_ID_LOCATION_BATCH_RESP,
  ALARM_EMERGENCY,
  ALARM_OVERSPEED,
  STATUS_ACC_ON,
  STATUS_LOCATED
} from './constants.mjs';

export class GPSLocation {
  constructor(data = {}) {
    this.alarm = data.alarm || 0;
    this.status = data.status || 0;
    this.latitude = data.latitude || 0;      // WGS84 latitude in degrees * 1000000
    this.longitude = data.longitude || 0;    // WGS84 longitude in degrees * 1000000
    this.altitude = data.altitude || 0;     // Altitude in meters
    this.speed = data.speed || 0;            // Speed in 0.1 km/h
    this.direction = data.direction || 0;    // Direction in degrees
    this.time = data.time || new Date();     // Time
    this.mileage = data.mileage || 0;        // Mileage in 0.1 km
    this.fuel = data.fuel || 0;             // Fuel in 0.1 L
    this.drivingSpeed = data.drivingSpeed || 0; // Driving speed in 0.1 km/h
    this.needLocationInfo = data.needLocationInfo || false;
    this.needDriverInfo = data.needDriverInfo || false;
  }

  /**
   * Encode location data to buffer
   */
  encode() {
    const buffer = Buffer.alloc(28);
    
    // Alarm flag (4 bytes)
    buffer.writeUInt32BE(this.alarm, 0);
    
    // Status flag (4 bytes)
    buffer.writeUInt32BE(this.status, 4);
    
    // Latitude (4 bytes, degrees * 1000000)
    buffer.writeUInt32BE(Math.floor(this.latitude * 1000000), 8);
    
    // Longitude (4 bytes, degrees * 1000000)
    buffer.writeUInt32BE(Math.floor(this.longitude * 1000000), 12);
    
    // Altitude (2 bytes, meters)
    buffer.writeUInt16BE(this.altitude, 16);
    
    // Speed (2 bytes, 0.1 km/h)
    buffer.writeUInt16BE(this.speed, 18);
    
    // Direction (2 bytes, degrees)
    buffer.writeUInt16BE(this.direction, 20);
    
    // Time (6 bytes, BCD format: YYMMDDHHmmss)
    const timeBuffer = this.encodeTime(this.time);
    timeBuffer.copy(buffer, 22);
    
    return buffer;
  }

  /**
   * Decode location data from buffer
   */
  static decode(buffer) {
    const location = new GPSLocation();
    
    location.alarm = buffer.readUInt32BE(0);
    location.status = buffer.readUInt32BE(4);
    location.latitude = buffer.readUInt32BE(8) / 1000000;
    location.longitude = buffer.readUInt32BE(12) / 1000000;
    location.altitude = buffer.readUInt16BE(16);
    location.speed = buffer.readUInt16BE(18);
    location.direction = buffer.readUInt16BE(20);
    location.time = GPSLocation.decodeTime(buffer.slice(22, 28));
    
    // Extended fields if available
    if (buffer.length > 28) {
      let offset = 28;
      
      // Mileage (4 bytes, 0.1 km)
      if (buffer.length >= offset + 4) {
        location.mileage = buffer.readUInt32BE(offset) / 10;
        offset += 4;
      }
      
      // Fuel (2 bytes, 0.1 L)
      if (buffer.length >= offset + 2) {
        location.fuel = buffer.readUInt16BE(offset) / 10;
        offset += 2;
      }
      
      // Driving speed (2 bytes, 0.1 km/h)
      if (buffer.length >= offset + 2) {
        location.drivingSpeed = buffer.readUInt16BE(offset) / 10;
      }
    }
    
    return location;
  }

  /**
   * Encode time to BCD format (YYMMDDHHmmss)
   */
  encodeTime(date) {
    const buffer = Buffer.alloc(6);
    const year = date.getFullYear() % 100;
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hour = date.getHours();
    const minute = date.getMinutes();
    const second = date.getSeconds();
    
    buffer[0] = ((year / 10) << 4) | (year % 10);
    buffer[1] = ((month / 10) << 4) | (month % 10);
    buffer[2] = ((day / 10) << 4) | (day % 10);
    buffer[3] = ((hour / 10) << 4) | (hour % 10);
    buffer[4] = ((minute / 10) << 4) | (minute % 10);
    buffer[5] = ((second / 10) << 4) | (second % 10);
    
    return buffer;
  }

  /**
   * Decode time from BCD format
   */
  static decodeTime(buffer) {
    const year = 2000 + ((buffer[0] >> 4) * 10 + (buffer[0] & 0x0F));
    const month = ((buffer[1] >> 4) * 10 + (buffer[1] & 0x0F)) - 1;
    const day = (buffer[2] >> 4) * 10 + (buffer[2] & 0x0F);
    const hour = (buffer[3] >> 4) * 10 + (buffer[3] & 0x0F);
    const minute = (buffer[4] >> 4) * 10 + (buffer[4] & 0x0F);
    const second = (buffer[5] >> 4) * 10 + (buffer[5] & 0x0F);
    
    return new Date(year, month, day, hour, minute, second);
  }

  /**
   * Create location report message
   */
  static createLocationReport(terminalPhone, serialNumber, location) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_LOCATION_REPORT;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    msg.messageBody = location.encode();
    return msg;
  }

  /**
   * Create location query response
   */
  static createLocationQueryResponse(terminalPhone, serialNumber, location) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_LOCATION_QUERY_RESP;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    msg.messageBody = location.encode();
    return msg;
  }

  /**
   * Create location batch upload
   */
  static createLocationBatch(terminalPhone, serialNumber, locations) {
    const msg = new JT808Message();
    msg.messageId = MSG_ID_LOCATION_BATCH;
    msg.terminalPhone = terminalPhone;
    msg.messageSerialNumber = serialNumber;
    
    // Batch format: count (2 bytes) + locations
    const count = locations.length;
    const buffers = [Buffer.alloc(2)];
    buffers[0].writeUInt16BE(count, 0);
    
    locations.forEach(loc => {
      buffers.push(loc.encode());
    });
    
    msg.messageBody = Buffer.concat(buffers);
    return msg;
  }
}

