/**
 * Basic Usage Examples
 * Demonstrates how to use the JT/T 808 protocol implementation
 */

import { JT808Message, GPSLocation, MediaInfo, MEDIA_TYPE_IMAGE } from '../src/index.js';

// Example 1: Create a location report
console.log('=== Example 1: Location Report ===');
const location = new GPSLocation({
  latitude: 39.9042,      // Beijing
  longitude: 116.4074,
  altitude: 50,
  speed: 600,              // 60 km/h (in 0.1 km/h units)
  direction: 90,           // East
  time: new Date(),
  status: 0x0003          // ACC ON + Located
});

const locationMsg = GPSLocation.createLocationReport(
  '13800138000',
  1,
  location
);

const encoded = locationMsg.encode();
console.log(`Encoded message length: ${encoded.length} bytes`);
console.log(`Message ID: 0x${locationMsg.messageId.toString(16).padStart(4, '0')}`);

// Example 2: Decode a location message
console.log('\n=== Example 2: Decode Location ===');
const decoded = JT808Message.decode(encoded);
const decodedLocation = GPSLocation.decode(decoded.messageBody);
console.log(`Latitude: ${decodedLocation.latitude}`);
console.log(`Longitude: ${decodedLocation.longitude}`);
console.log(`Speed: ${decodedLocation.speed / 10} km/h`);
console.log(`Time: ${decodedLocation.time.toISOString()}`);

// Example 3: Create a media upload message
console.log('\n=== Example 3: Media Upload ===');
const imageData = Buffer.from('FAKE_IMAGE_DATA_FOR_TESTING');
const mediaInfo = new MediaInfo({
  mediaId: 12345,
  mediaType: MEDIA_TYPE_IMAGE,
  channelId: 1,
  eventCode: 1,
  data: imageData,
  size: imageData.length,
  location: location
});

const mediaMsg = MediaInfo.createImageUpload(
  '13800138000',
  2,
  mediaInfo
);

const mediaEncoded = mediaMsg.encode();
console.log(`Encoded media message length: ${mediaEncoded.length} bytes`);
console.log(`Message ID: 0x${mediaMsg.messageId.toString(16).padStart(4, '0')}`);
console.log(`Media ID: ${mediaInfo.mediaId}`);
console.log(`Media Size: ${mediaInfo.size} bytes`);

// Example 4: Batch location upload
console.log('\n=== Example 4: Batch Location Upload ===');
const locations = [
  new GPSLocation({ latitude: 39.9042, longitude: 116.4074, time: new Date() }),
  new GPSLocation({ latitude: 39.9050, longitude: 116.4080, time: new Date() }),
  new GPSLocation({ latitude: 39.9060, longitude: 116.4090, time: new Date() })
];

const batchMsg = GPSLocation.createLocationBatch(
  '13800138000',
  3,
  locations
);

console.log(`Batch message contains ${locations.length} locations`);
console.log(`Encoded batch message length: ${batchMsg.encode().length} bytes`);

console.log('\n=== Examples Complete ===');

