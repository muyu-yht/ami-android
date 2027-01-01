'use strict';

var fflate = require('fflate');

function inflateRawSync(buf) {
  return Buffer.from(fflate.inflateSync(new Uint8Array(buf)));
}

function unzipSync(buf) {
  return fflate.unzipSync(new Uint8Array(buf));
}

module.exports = { inflateRawSync: inflateRawSync, unzipSync: unzipSync };
