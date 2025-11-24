/**
 * Test Script
 * Tests basic protocol functionality
 */

import { JT808Message, GPSLocation, MediaInfo, MEDIA_TYPE_IMAGE } from './index.js';

console.log('=== JT/T 808 Protocol Test ===\n');

// Test 1: Message encoding/decoding
console.log('Test 1: Message Encoding/Decoding');
try {
  const msg = new JT808Message();
  msg.messageId = 0x0200;
  msg.terminalPhone = '13800138000';
  msg.messageSerialNumber = 1;
  msg.messageBody = Buffer.from('test data');

  const encoded = msg.encode();
  const decoded = JT808Message.decode(encoded);

  if (decoded.messageId === msg.messageId &&
      decoded.terminalPhone === msg.terminalPhone &&
      decoded.messageSerialNumber === msg.messageSerialNumber) {
    console.log('✓ Message encoding/decoding: PASSED');
  } else {
    console.log('✗ Message encoding/decoding: FAILED');
  }
} catch (error) {
  console.log('✗ Message encoding/decoding: FAILED -', error.message);
}

// Test 2: GPS Location encoding/decoding
console.log('\nTest 2: GPS Location Encoding/Decoding');
try {
  const location = new GPSLocation({
    latitude: 39.9042,
    longitude: 116.4074,
    altitude: 50,
    speed: 600,
    direction: 90,
    time: new Date()
  });

  const encoded = location.encode();
  const decoded = GPSLocation.decode(encoded);

  if (Math.abs(decoded.latitude - location.latitude) < 0.000001 &&
      Math.abs(decoded.longitude - location.longitude) < 0.000001 &&
      decoded.altitude === location.altitude) {
    console.log('✓ GPS Location encoding/decoding: PASSED');
  } else {
    console.log('✗ GPS Location encoding/decoding: FAILED');
  }
} catch (error) {
  console.log('✗ GPS Location encoding/decoding: FAILED -', error.message);
}

// Test 3: Media Info encoding/decoding
console.log('\nTest 3: Media Info Encoding/Decoding');
try {
  const mediaData = Buffer.from('test image data');
  const location = new GPSLocation({
    latitude: 39.9042,
    longitude: 116.4074,
    time: new Date()
  });

  const mediaInfo = new MediaInfo({
    mediaId: 12345,
    mediaType: MEDIA_TYPE_IMAGE,
    channelId: 1,
    eventCode: 1,
    data: mediaData,
    size: mediaData.length,
    location: location
  });

  const encoded = mediaInfo.encodeUploadBody();
  const decoded = MediaInfo.decodeUploadBody(encoded);

  if (decoded.mediaId === mediaInfo.mediaId &&
      decoded.mediaType === mediaInfo.mediaType &&
      decoded.size === mediaInfo.size) {
    console.log('✓ Media Info encoding/decoding: PASSED');
  } else {
    console.log('✗ Media Info encoding/decoding: FAILED');
  }
} catch (error) {
  console.log('✗ Media Info encoding/decoding: FAILED -', error.message);
}

// Test 4: Phone number BCD conversion
console.log('\nTest 4: Phone Number BCD Conversion');
try {
  const msg = new JT808Message();
  const phone = '13800138000';
  const bcd = msg.phoneToBCD(phone);
  const decodedPhone = JT808Message.BCDToPhone(bcd);

  if (decodedPhone === phone) {
    console.log('✓ Phone number BCD conversion: PASSED');
  } else {
    console.log('✗ Phone number BCD conversion: FAILED');
    console.log(`  Expected: ${phone}, Got: ${decodedPhone}`);
  }
} catch (error) {
  console.log('✗ Phone number BCD conversion: FAILED -', error.message);
}

// Test 5: Checksum calculation
console.log('\nTest 5: Checksum Calculation');
try {
  const data = Buffer.from([0x01, 0x02, 0x03, 0x04, 0x05]);
  const checksum1 = JT808Message.calculateChecksum(data);
  const checksum2 = JT808Message.calculateChecksum(data);

  if (checksum1 === checksum2) {
    console.log('✓ Checksum calculation: PASSED');
  } else {
    console.log('✗ Checksum calculation: FAILED');
  }
} catch (error) {
  console.log('✗ Checksum calculation: FAILED -', error.message);
}

console.log('\n=== Test Complete ===');

