"use strict";
(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function __require2() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // node_modules/base64-js/index.js
  var require_base64_js = __commonJS({
    "node_modules/base64-js/index.js"(exports) {
      "use strict";
      init_inject();
      exports.byteLength = byteLength;
      exports.toByteArray = toByteArray;
      exports.fromByteArray = fromByteArray;
      var lookup = [];
      var revLookup = [];
      var Arr = typeof Uint8Array !== "undefined" ? Uint8Array : Array;
      var code = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
      for (i = 0, len = code.length; i < len; ++i) {
        lookup[i] = code[i];
        revLookup[code.charCodeAt(i)] = i;
      }
      var i;
      var len;
      revLookup["-".charCodeAt(0)] = 62;
      revLookup["_".charCodeAt(0)] = 63;
      function getLens(b64) {
        var len2 = b64.length;
        if (len2 % 4 > 0) {
          throw new Error("Invalid string. Length must be a multiple of 4");
        }
        var validLen = b64.indexOf("=");
        if (validLen === -1) validLen = len2;
        var placeHoldersLen = validLen === len2 ? 0 : 4 - validLen % 4;
        return [validLen, placeHoldersLen];
      }
      function byteLength(b64) {
        var lens = getLens(b64);
        var validLen = lens[0];
        var placeHoldersLen = lens[1];
        return (validLen + placeHoldersLen) * 3 / 4 - placeHoldersLen;
      }
      function _byteLength(b64, validLen, placeHoldersLen) {
        return (validLen + placeHoldersLen) * 3 / 4 - placeHoldersLen;
      }
      function toByteArray(b64) {
        var tmp;
        var lens = getLens(b64);
        var validLen = lens[0];
        var placeHoldersLen = lens[1];
        var arr = new Arr(_byteLength(b64, validLen, placeHoldersLen));
        var curByte = 0;
        var len2 = placeHoldersLen > 0 ? validLen - 4 : validLen;
        var i2;
        for (i2 = 0; i2 < len2; i2 += 4) {
          tmp = revLookup[b64.charCodeAt(i2)] << 18 | revLookup[b64.charCodeAt(i2 + 1)] << 12 | revLookup[b64.charCodeAt(i2 + 2)] << 6 | revLookup[b64.charCodeAt(i2 + 3)];
          arr[curByte++] = tmp >> 16 & 255;
          arr[curByte++] = tmp >> 8 & 255;
          arr[curByte++] = tmp & 255;
        }
        if (placeHoldersLen === 2) {
          tmp = revLookup[b64.charCodeAt(i2)] << 2 | revLookup[b64.charCodeAt(i2 + 1)] >> 4;
          arr[curByte++] = tmp & 255;
        }
        if (placeHoldersLen === 1) {
          tmp = revLookup[b64.charCodeAt(i2)] << 10 | revLookup[b64.charCodeAt(i2 + 1)] << 4 | revLookup[b64.charCodeAt(i2 + 2)] >> 2;
          arr[curByte++] = tmp >> 8 & 255;
          arr[curByte++] = tmp & 255;
        }
        return arr;
      }
      function tripletToBase64(num) {
        return lookup[num >> 18 & 63] + lookup[num >> 12 & 63] + lookup[num >> 6 & 63] + lookup[num & 63];
      }
      function encodeChunk(uint8, start, end) {
        var tmp;
        var output = [];
        for (var i2 = start; i2 < end; i2 += 3) {
          tmp = (uint8[i2] << 16 & 16711680) + (uint8[i2 + 1] << 8 & 65280) + (uint8[i2 + 2] & 255);
          output.push(tripletToBase64(tmp));
        }
        return output.join("");
      }
      function fromByteArray(uint8) {
        var tmp;
        var len2 = uint8.length;
        var extraBytes = len2 % 3;
        var parts = [];
        var maxChunkLength = 16383;
        for (var i2 = 0, len22 = len2 - extraBytes; i2 < len22; i2 += maxChunkLength) {
          parts.push(encodeChunk(uint8, i2, i2 + maxChunkLength > len22 ? len22 : i2 + maxChunkLength));
        }
        if (extraBytes === 1) {
          tmp = uint8[len2 - 1];
          parts.push(
            lookup[tmp >> 2] + lookup[tmp << 4 & 63] + "=="
          );
        } else if (extraBytes === 2) {
          tmp = (uint8[len2 - 2] << 8) + uint8[len2 - 1];
          parts.push(
            lookup[tmp >> 10] + lookup[tmp >> 4 & 63] + lookup[tmp << 2 & 63] + "="
          );
        }
        return parts.join("");
      }
    }
  });

  // node_modules/ieee754/index.js
  var require_ieee754 = __commonJS({
    "node_modules/ieee754/index.js"(exports) {
      init_inject();
      exports.read = function(buffer, offset, isLE, mLen, nBytes) {
        var e, m;
        var eLen = nBytes * 8 - mLen - 1;
        var eMax = (1 << eLen) - 1;
        var eBias = eMax >> 1;
        var nBits = -7;
        var i = isLE ? nBytes - 1 : 0;
        var d = isLE ? -1 : 1;
        var s = buffer[offset + i];
        i += d;
        e = s & (1 << -nBits) - 1;
        s >>= -nBits;
        nBits += eLen;
        for (; nBits > 0; e = e * 256 + buffer[offset + i], i += d, nBits -= 8) {
        }
        m = e & (1 << -nBits) - 1;
        e >>= -nBits;
        nBits += mLen;
        for (; nBits > 0; m = m * 256 + buffer[offset + i], i += d, nBits -= 8) {
        }
        if (e === 0) {
          e = 1 - eBias;
        } else if (e === eMax) {
          return m ? NaN : (s ? -1 : 1) * Infinity;
        } else {
          m = m + Math.pow(2, mLen);
          e = e - eBias;
        }
        return (s ? -1 : 1) * m * Math.pow(2, e - mLen);
      };
      exports.write = function(buffer, value, offset, isLE, mLen, nBytes) {
        var e, m, c;
        var eLen = nBytes * 8 - mLen - 1;
        var eMax = (1 << eLen) - 1;
        var eBias = eMax >> 1;
        var rt = mLen === 23 ? Math.pow(2, -24) - Math.pow(2, -77) : 0;
        var i = isLE ? 0 : nBytes - 1;
        var d = isLE ? 1 : -1;
        var s = value < 0 || value === 0 && 1 / value < 0 ? 1 : 0;
        value = Math.abs(value);
        if (isNaN(value) || value === Infinity) {
          m = isNaN(value) ? 1 : 0;
          e = eMax;
        } else {
          e = Math.floor(Math.log(value) / Math.LN2);
          if (value * (c = Math.pow(2, -e)) < 1) {
            e--;
            c *= 2;
          }
          if (e + eBias >= 1) {
            value += rt / c;
          } else {
            value += rt * Math.pow(2, 1 - eBias);
          }
          if (value * c >= 2) {
            e++;
            c /= 2;
          }
          if (e + eBias >= eMax) {
            m = 0;
            e = eMax;
          } else if (e + eBias >= 1) {
            m = (value * c - 1) * Math.pow(2, mLen);
            e = e + eBias;
          } else {
            m = value * Math.pow(2, eBias - 1) * Math.pow(2, mLen);
            e = 0;
          }
        }
        for (; mLen >= 8; buffer[offset + i] = m & 255, i += d, m /= 256, mLen -= 8) {
        }
        e = e << mLen | m;
        eLen += mLen;
        for (; eLen > 0; buffer[offset + i] = e & 255, i += d, e /= 256, eLen -= 8) {
        }
        buffer[offset + i - d] |= s * 128;
      };
    }
  });

  // node_modules/buffer/index.js
  var require_buffer = __commonJS({
    "node_modules/buffer/index.js"(exports) {
      "use strict";
      init_inject();
      var base64 = require_base64_js();
      var ieee754 = require_ieee754();
      var customInspectSymbol = typeof Symbol === "function" && typeof Symbol["for"] === "function" ? Symbol["for"]("nodejs.util.inspect.custom") : null;
      exports.Buffer = Buffer3;
      exports.SlowBuffer = SlowBuffer;
      exports.INSPECT_MAX_BYTES = 50;
      var K_MAX_LENGTH = 2147483647;
      exports.kMaxLength = K_MAX_LENGTH;
      Buffer3.TYPED_ARRAY_SUPPORT = typedArraySupport();
      if (!Buffer3.TYPED_ARRAY_SUPPORT && typeof console !== "undefined" && typeof console.error === "function") {
        console.error(
          "This browser lacks typed array (Uint8Array) support which is required by `buffer` v5.x. Use `buffer` v4.x if you require old browser support."
        );
      }
      function typedArraySupport() {
        try {
          const arr = new Uint8Array(1);
          const proto = { foo: function() {
            return 42;
          } };
          Object.setPrototypeOf(proto, Uint8Array.prototype);
          Object.setPrototypeOf(arr, proto);
          return arr.foo() === 42;
        } catch (e) {
          return false;
        }
      }
      Object.defineProperty(Buffer3.prototype, "parent", {
        enumerable: true,
        get: function() {
          if (!Buffer3.isBuffer(this)) return void 0;
          return this.buffer;
        }
      });
      Object.defineProperty(Buffer3.prototype, "offset", {
        enumerable: true,
        get: function() {
          if (!Buffer3.isBuffer(this)) return void 0;
          return this.byteOffset;
        }
      });
      function createBuffer(length) {
        if (length > K_MAX_LENGTH) {
          throw new RangeError('The value "' + length + '" is invalid for option "size"');
        }
        const buf = new Uint8Array(length);
        Object.setPrototypeOf(buf, Buffer3.prototype);
        return buf;
      }
      function Buffer3(arg, encodingOrOffset, length) {
        if (typeof arg === "number") {
          if (typeof encodingOrOffset === "string") {
            throw new TypeError(
              'The "string" argument must be of type string. Received type number'
            );
          }
          return allocUnsafe(arg);
        }
        return from(arg, encodingOrOffset, length);
      }
      Buffer3.poolSize = 8192;
      function from(value, encodingOrOffset, length) {
        if (typeof value === "string") {
          return fromString(value, encodingOrOffset);
        }
        if (ArrayBuffer.isView(value)) {
          return fromArrayView(value);
        }
        if (value == null) {
          throw new TypeError(
            "The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof value
          );
        }
        if (isInstance(value, ArrayBuffer) || value && isInstance(value.buffer, ArrayBuffer)) {
          return fromArrayBuffer(value, encodingOrOffset, length);
        }
        if (typeof SharedArrayBuffer !== "undefined" && (isInstance(value, SharedArrayBuffer) || value && isInstance(value.buffer, SharedArrayBuffer))) {
          return fromArrayBuffer(value, encodingOrOffset, length);
        }
        if (typeof value === "number") {
          throw new TypeError(
            'The "value" argument must not be of type number. Received type number'
          );
        }
        const valueOf = value.valueOf && value.valueOf();
        if (valueOf != null && valueOf !== value) {
          return Buffer3.from(valueOf, encodingOrOffset, length);
        }
        const b = fromObject(value);
        if (b) return b;
        if (typeof Symbol !== "undefined" && Symbol.toPrimitive != null && typeof value[Symbol.toPrimitive] === "function") {
          return Buffer3.from(value[Symbol.toPrimitive]("string"), encodingOrOffset, length);
        }
        throw new TypeError(
          "The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof value
        );
      }
      Buffer3.from = function(value, encodingOrOffset, length) {
        return from(value, encodingOrOffset, length);
      };
      Object.setPrototypeOf(Buffer3.prototype, Uint8Array.prototype);
      Object.setPrototypeOf(Buffer3, Uint8Array);
      function assertSize(size) {
        if (typeof size !== "number") {
          throw new TypeError('"size" argument must be of type number');
        } else if (size < 0) {
          throw new RangeError('The value "' + size + '" is invalid for option "size"');
        }
      }
      function alloc(size, fill, encoding) {
        assertSize(size);
        if (size <= 0) {
          return createBuffer(size);
        }
        if (fill !== void 0) {
          return typeof encoding === "string" ? createBuffer(size).fill(fill, encoding) : createBuffer(size).fill(fill);
        }
        return createBuffer(size);
      }
      Buffer3.alloc = function(size, fill, encoding) {
        return alloc(size, fill, encoding);
      };
      function allocUnsafe(size) {
        assertSize(size);
        return createBuffer(size < 0 ? 0 : checked(size) | 0);
      }
      Buffer3.allocUnsafe = function(size) {
        return allocUnsafe(size);
      };
      Buffer3.allocUnsafeSlow = function(size) {
        return allocUnsafe(size);
      };
      function fromString(string, encoding) {
        if (typeof encoding !== "string" || encoding === "") {
          encoding = "utf8";
        }
        if (!Buffer3.isEncoding(encoding)) {
          throw new TypeError("Unknown encoding: " + encoding);
        }
        const length = byteLength(string, encoding) | 0;
        let buf = createBuffer(length);
        const actual = buf.write(string, encoding);
        if (actual !== length) {
          buf = buf.slice(0, actual);
        }
        return buf;
      }
      function fromArrayLike(array) {
        const length = array.length < 0 ? 0 : checked(array.length) | 0;
        const buf = createBuffer(length);
        for (let i = 0; i < length; i += 1) {
          buf[i] = array[i] & 255;
        }
        return buf;
      }
      function fromArrayView(arrayView) {
        if (isInstance(arrayView, Uint8Array)) {
          const copy = new Uint8Array(arrayView);
          return fromArrayBuffer(copy.buffer, copy.byteOffset, copy.byteLength);
        }
        return fromArrayLike(arrayView);
      }
      function fromArrayBuffer(array, byteOffset, length) {
        if (byteOffset < 0 || array.byteLength < byteOffset) {
          throw new RangeError('"offset" is outside of buffer bounds');
        }
        if (array.byteLength < byteOffset + (length || 0)) {
          throw new RangeError('"length" is outside of buffer bounds');
        }
        let buf;
        if (byteOffset === void 0 && length === void 0) {
          buf = new Uint8Array(array);
        } else if (length === void 0) {
          buf = new Uint8Array(array, byteOffset);
        } else {
          buf = new Uint8Array(array, byteOffset, length);
        }
        Object.setPrototypeOf(buf, Buffer3.prototype);
        return buf;
      }
      function fromObject(obj) {
        if (Buffer3.isBuffer(obj)) {
          const len = checked(obj.length) | 0;
          const buf = createBuffer(len);
          if (buf.length === 0) {
            return buf;
          }
          obj.copy(buf, 0, 0, len);
          return buf;
        }
        if (obj.length !== void 0) {
          if (typeof obj.length !== "number" || numberIsNaN(obj.length)) {
            return createBuffer(0);
          }
          return fromArrayLike(obj);
        }
        if (obj.type === "Buffer" && Array.isArray(obj.data)) {
          return fromArrayLike(obj.data);
        }
      }
      function checked(length) {
        if (length >= K_MAX_LENGTH) {
          throw new RangeError("Attempt to allocate Buffer larger than maximum size: 0x" + K_MAX_LENGTH.toString(16) + " bytes");
        }
        return length | 0;
      }
      function SlowBuffer(length) {
        if (+length != length) {
          length = 0;
        }
        return Buffer3.alloc(+length);
      }
      Buffer3.isBuffer = function isBuffer(b) {
        return b != null && b._isBuffer === true && b !== Buffer3.prototype;
      };
      Buffer3.compare = function compare(a, b) {
        if (isInstance(a, Uint8Array)) a = Buffer3.from(a, a.offset, a.byteLength);
        if (isInstance(b, Uint8Array)) b = Buffer3.from(b, b.offset, b.byteLength);
        if (!Buffer3.isBuffer(a) || !Buffer3.isBuffer(b)) {
          throw new TypeError(
            'The "buf1", "buf2" arguments must be one of type Buffer or Uint8Array'
          );
        }
        if (a === b) return 0;
        let x = a.length;
        let y = b.length;
        for (let i = 0, len = Math.min(x, y); i < len; ++i) {
          if (a[i] !== b[i]) {
            x = a[i];
            y = b[i];
            break;
          }
        }
        if (x < y) return -1;
        if (y < x) return 1;
        return 0;
      };
      Buffer3.isEncoding = function isEncoding(encoding) {
        switch (String(encoding).toLowerCase()) {
          case "hex":
          case "utf8":
          case "utf-8":
          case "ascii":
          case "latin1":
          case "binary":
          case "base64":
          case "ucs2":
          case "ucs-2":
          case "utf16le":
          case "utf-16le":
            return true;
          default:
            return false;
        }
      };
      Buffer3.concat = function concat(list, length) {
        if (!Array.isArray(list)) {
          throw new TypeError('"list" argument must be an Array of Buffers');
        }
        if (list.length === 0) {
          return Buffer3.alloc(0);
        }
        let i;
        if (length === void 0) {
          length = 0;
          for (i = 0; i < list.length; ++i) {
            length += list[i].length;
          }
        }
        const buffer = Buffer3.allocUnsafe(length);
        let pos = 0;
        for (i = 0; i < list.length; ++i) {
          let buf = list[i];
          if (isInstance(buf, Uint8Array)) {
            if (pos + buf.length > buffer.length) {
              if (!Buffer3.isBuffer(buf)) buf = Buffer3.from(buf);
              buf.copy(buffer, pos);
            } else {
              Uint8Array.prototype.set.call(
                buffer,
                buf,
                pos
              );
            }
          } else if (!Buffer3.isBuffer(buf)) {
            throw new TypeError('"list" argument must be an Array of Buffers');
          } else {
            buf.copy(buffer, pos);
          }
          pos += buf.length;
        }
        return buffer;
      };
      function byteLength(string, encoding) {
        if (Buffer3.isBuffer(string)) {
          return string.length;
        }
        if (ArrayBuffer.isView(string) || isInstance(string, ArrayBuffer)) {
          return string.byteLength;
        }
        if (typeof string !== "string") {
          throw new TypeError(
            'The "string" argument must be one of type string, Buffer, or ArrayBuffer. Received type ' + typeof string
          );
        }
        const len = string.length;
        const mustMatch = arguments.length > 2 && arguments[2] === true;
        if (!mustMatch && len === 0) return 0;
        let loweredCase = false;
        for (; ; ) {
          switch (encoding) {
            case "ascii":
            case "latin1":
            case "binary":
              return len;
            case "utf8":
            case "utf-8":
              return utf8ToBytes(string).length;
            case "ucs2":
            case "ucs-2":
            case "utf16le":
            case "utf-16le":
              return len * 2;
            case "hex":
              return len >>> 1;
            case "base64":
              return base64ToBytes(string).length;
            default:
              if (loweredCase) {
                return mustMatch ? -1 : utf8ToBytes(string).length;
              }
              encoding = ("" + encoding).toLowerCase();
              loweredCase = true;
          }
        }
      }
      Buffer3.byteLength = byteLength;
      function slowToString(encoding, start, end) {
        let loweredCase = false;
        if (start === void 0 || start < 0) {
          start = 0;
        }
        if (start > this.length) {
          return "";
        }
        if (end === void 0 || end > this.length) {
          end = this.length;
        }
        if (end <= 0) {
          return "";
        }
        end >>>= 0;
        start >>>= 0;
        if (end <= start) {
          return "";
        }
        if (!encoding) encoding = "utf8";
        while (true) {
          switch (encoding) {
            case "hex":
              return hexSlice(this, start, end);
            case "utf8":
            case "utf-8":
              return utf8Slice(this, start, end);
            case "ascii":
              return asciiSlice(this, start, end);
            case "latin1":
            case "binary":
              return latin1Slice(this, start, end);
            case "base64":
              return base64Slice(this, start, end);
            case "ucs2":
            case "ucs-2":
            case "utf16le":
            case "utf-16le":
              return utf16leSlice(this, start, end);
            default:
              if (loweredCase) throw new TypeError("Unknown encoding: " + encoding);
              encoding = (encoding + "").toLowerCase();
              loweredCase = true;
          }
        }
      }
      Buffer3.prototype._isBuffer = true;
      function swap(b, n, m) {
        const i = b[n];
        b[n] = b[m];
        b[m] = i;
      }
      Buffer3.prototype.swap16 = function swap16() {
        const len = this.length;
        if (len % 2 !== 0) {
          throw new RangeError("Buffer size must be a multiple of 16-bits");
        }
        for (let i = 0; i < len; i += 2) {
          swap(this, i, i + 1);
        }
        return this;
      };
      Buffer3.prototype.swap32 = function swap32() {
        const len = this.length;
        if (len % 4 !== 0) {
          throw new RangeError("Buffer size must be a multiple of 32-bits");
        }
        for (let i = 0; i < len; i += 4) {
          swap(this, i, i + 3);
          swap(this, i + 1, i + 2);
        }
        return this;
      };
      Buffer3.prototype.swap64 = function swap64() {
        const len = this.length;
        if (len % 8 !== 0) {
          throw new RangeError("Buffer size must be a multiple of 64-bits");
        }
        for (let i = 0; i < len; i += 8) {
          swap(this, i, i + 7);
          swap(this, i + 1, i + 6);
          swap(this, i + 2, i + 5);
          swap(this, i + 3, i + 4);
        }
        return this;
      };
      Buffer3.prototype.toString = function toString() {
        const length = this.length;
        if (length === 0) return "";
        if (arguments.length === 0) return utf8Slice(this, 0, length);
        return slowToString.apply(this, arguments);
      };
      Buffer3.prototype.toLocaleString = Buffer3.prototype.toString;
      Buffer3.prototype.equals = function equals(b) {
        if (!Buffer3.isBuffer(b)) throw new TypeError("Argument must be a Buffer");
        if (this === b) return true;
        return Buffer3.compare(this, b) === 0;
      };
      Buffer3.prototype.inspect = function inspect() {
        let str = "";
        const max = exports.INSPECT_MAX_BYTES;
        str = this.toString("hex", 0, max).replace(/(.{2})/g, "$1 ").trim();
        if (this.length > max) str += " ... ";
        return "<Buffer " + str + ">";
      };
      if (customInspectSymbol) {
        Buffer3.prototype[customInspectSymbol] = Buffer3.prototype.inspect;
      }
      Buffer3.prototype.compare = function compare(target, start, end, thisStart, thisEnd) {
        if (isInstance(target, Uint8Array)) {
          target = Buffer3.from(target, target.offset, target.byteLength);
        }
        if (!Buffer3.isBuffer(target)) {
          throw new TypeError(
            'The "target" argument must be one of type Buffer or Uint8Array. Received type ' + typeof target
          );
        }
        if (start === void 0) {
          start = 0;
        }
        if (end === void 0) {
          end = target ? target.length : 0;
        }
        if (thisStart === void 0) {
          thisStart = 0;
        }
        if (thisEnd === void 0) {
          thisEnd = this.length;
        }
        if (start < 0 || end > target.length || thisStart < 0 || thisEnd > this.length) {
          throw new RangeError("out of range index");
        }
        if (thisStart >= thisEnd && start >= end) {
          return 0;
        }
        if (thisStart >= thisEnd) {
          return -1;
        }
        if (start >= end) {
          return 1;
        }
        start >>>= 0;
        end >>>= 0;
        thisStart >>>= 0;
        thisEnd >>>= 0;
        if (this === target) return 0;
        let x = thisEnd - thisStart;
        let y = end - start;
        const len = Math.min(x, y);
        const thisCopy = this.slice(thisStart, thisEnd);
        const targetCopy = target.slice(start, end);
        for (let i = 0; i < len; ++i) {
          if (thisCopy[i] !== targetCopy[i]) {
            x = thisCopy[i];
            y = targetCopy[i];
            break;
          }
        }
        if (x < y) return -1;
        if (y < x) return 1;
        return 0;
      };
      function bidirectionalIndexOf(buffer, val, byteOffset, encoding, dir) {
        if (buffer.length === 0) return -1;
        if (typeof byteOffset === "string") {
          encoding = byteOffset;
          byteOffset = 0;
        } else if (byteOffset > 2147483647) {
          byteOffset = 2147483647;
        } else if (byteOffset < -2147483648) {
          byteOffset = -2147483648;
        }
        byteOffset = +byteOffset;
        if (numberIsNaN(byteOffset)) {
          byteOffset = dir ? 0 : buffer.length - 1;
        }
        if (byteOffset < 0) byteOffset = buffer.length + byteOffset;
        if (byteOffset >= buffer.length) {
          if (dir) return -1;
          else byteOffset = buffer.length - 1;
        } else if (byteOffset < 0) {
          if (dir) byteOffset = 0;
          else return -1;
        }
        if (typeof val === "string") {
          val = Buffer3.from(val, encoding);
        }
        if (Buffer3.isBuffer(val)) {
          if (val.length === 0) {
            return -1;
          }
          return arrayIndexOf(buffer, val, byteOffset, encoding, dir);
        } else if (typeof val === "number") {
          val = val & 255;
          if (typeof Uint8Array.prototype.indexOf === "function") {
            if (dir) {
              return Uint8Array.prototype.indexOf.call(buffer, val, byteOffset);
            } else {
              return Uint8Array.prototype.lastIndexOf.call(buffer, val, byteOffset);
            }
          }
          return arrayIndexOf(buffer, [val], byteOffset, encoding, dir);
        }
        throw new TypeError("val must be string, number or Buffer");
      }
      function arrayIndexOf(arr, val, byteOffset, encoding, dir) {
        let indexSize = 1;
        let arrLength = arr.length;
        let valLength = val.length;
        if (encoding !== void 0) {
          encoding = String(encoding).toLowerCase();
          if (encoding === "ucs2" || encoding === "ucs-2" || encoding === "utf16le" || encoding === "utf-16le") {
            if (arr.length < 2 || val.length < 2) {
              return -1;
            }
            indexSize = 2;
            arrLength /= 2;
            valLength /= 2;
            byteOffset /= 2;
          }
        }
        function read(buf, i2) {
          if (indexSize === 1) {
            return buf[i2];
          } else {
            return buf.readUInt16BE(i2 * indexSize);
          }
        }
        let i;
        if (dir) {
          let foundIndex = -1;
          for (i = byteOffset; i < arrLength; i++) {
            if (read(arr, i) === read(val, foundIndex === -1 ? 0 : i - foundIndex)) {
              if (foundIndex === -1) foundIndex = i;
              if (i - foundIndex + 1 === valLength) return foundIndex * indexSize;
            } else {
              if (foundIndex !== -1) i -= i - foundIndex;
              foundIndex = -1;
            }
          }
        } else {
          if (byteOffset + valLength > arrLength) byteOffset = arrLength - valLength;
          for (i = byteOffset; i >= 0; i--) {
            let found = true;
            for (let j = 0; j < valLength; j++) {
              if (read(arr, i + j) !== read(val, j)) {
                found = false;
                break;
              }
            }
            if (found) return i;
          }
        }
        return -1;
      }
      Buffer3.prototype.includes = function includes(val, byteOffset, encoding) {
        return this.indexOf(val, byteOffset, encoding) !== -1;
      };
      Buffer3.prototype.indexOf = function indexOf(val, byteOffset, encoding) {
        return bidirectionalIndexOf(this, val, byteOffset, encoding, true);
      };
      Buffer3.prototype.lastIndexOf = function lastIndexOf(val, byteOffset, encoding) {
        return bidirectionalIndexOf(this, val, byteOffset, encoding, false);
      };
      function hexWrite(buf, string, offset, length) {
        offset = Number(offset) || 0;
        const remaining = buf.length - offset;
        if (!length) {
          length = remaining;
        } else {
          length = Number(length);
          if (length > remaining) {
            length = remaining;
          }
        }
        const strLen = string.length;
        if (length > strLen / 2) {
          length = strLen / 2;
        }
        let i;
        for (i = 0; i < length; ++i) {
          const parsed = parseInt(string.substr(i * 2, 2), 16);
          if (numberIsNaN(parsed)) return i;
          buf[offset + i] = parsed;
        }
        return i;
      }
      function utf8Write(buf, string, offset, length) {
        return blitBuffer(utf8ToBytes(string, buf.length - offset), buf, offset, length);
      }
      function asciiWrite(buf, string, offset, length) {
        return blitBuffer(asciiToBytes(string), buf, offset, length);
      }
      function base64Write(buf, string, offset, length) {
        return blitBuffer(base64ToBytes(string), buf, offset, length);
      }
      function ucs2Write(buf, string, offset, length) {
        return blitBuffer(utf16leToBytes(string, buf.length - offset), buf, offset, length);
      }
      Buffer3.prototype.write = function write(string, offset, length, encoding) {
        if (offset === void 0) {
          encoding = "utf8";
          length = this.length;
          offset = 0;
        } else if (length === void 0 && typeof offset === "string") {
          encoding = offset;
          length = this.length;
          offset = 0;
        } else if (isFinite(offset)) {
          offset = offset >>> 0;
          if (isFinite(length)) {
            length = length >>> 0;
            if (encoding === void 0) encoding = "utf8";
          } else {
            encoding = length;
            length = void 0;
          }
        } else {
          throw new Error(
            "Buffer.write(string, encoding, offset[, length]) is no longer supported"
          );
        }
        const remaining = this.length - offset;
        if (length === void 0 || length > remaining) length = remaining;
        if (string.length > 0 && (length < 0 || offset < 0) || offset > this.length) {
          throw new RangeError("Attempt to write outside buffer bounds");
        }
        if (!encoding) encoding = "utf8";
        let loweredCase = false;
        for (; ; ) {
          switch (encoding) {
            case "hex":
              return hexWrite(this, string, offset, length);
            case "utf8":
            case "utf-8":
              return utf8Write(this, string, offset, length);
            case "ascii":
            case "latin1":
            case "binary":
              return asciiWrite(this, string, offset, length);
            case "base64":
              return base64Write(this, string, offset, length);
            case "ucs2":
            case "ucs-2":
            case "utf16le":
            case "utf-16le":
              return ucs2Write(this, string, offset, length);
            default:
              if (loweredCase) throw new TypeError("Unknown encoding: " + encoding);
              encoding = ("" + encoding).toLowerCase();
              loweredCase = true;
          }
        }
      };
      Buffer3.prototype.toJSON = function toJSON() {
        return {
          type: "Buffer",
          data: Array.prototype.slice.call(this._arr || this, 0)
        };
      };
      function base64Slice(buf, start, end) {
        if (start === 0 && end === buf.length) {
          return base64.fromByteArray(buf);
        } else {
          return base64.fromByteArray(buf.slice(start, end));
        }
      }
      function utf8Slice(buf, start, end) {
        end = Math.min(buf.length, end);
        const res = [];
        let i = start;
        while (i < end) {
          const firstByte = buf[i];
          let codePoint = null;
          let bytesPerSequence = firstByte > 239 ? 4 : firstByte > 223 ? 3 : firstByte > 191 ? 2 : 1;
          if (i + bytesPerSequence <= end) {
            let secondByte, thirdByte, fourthByte, tempCodePoint;
            switch (bytesPerSequence) {
              case 1:
                if (firstByte < 128) {
                  codePoint = firstByte;
                }
                break;
              case 2:
                secondByte = buf[i + 1];
                if ((secondByte & 192) === 128) {
                  tempCodePoint = (firstByte & 31) << 6 | secondByte & 63;
                  if (tempCodePoint > 127) {
                    codePoint = tempCodePoint;
                  }
                }
                break;
              case 3:
                secondByte = buf[i + 1];
                thirdByte = buf[i + 2];
                if ((secondByte & 192) === 128 && (thirdByte & 192) === 128) {
                  tempCodePoint = (firstByte & 15) << 12 | (secondByte & 63) << 6 | thirdByte & 63;
                  if (tempCodePoint > 2047 && (tempCodePoint < 55296 || tempCodePoint > 57343)) {
                    codePoint = tempCodePoint;
                  }
                }
                break;
              case 4:
                secondByte = buf[i + 1];
                thirdByte = buf[i + 2];
                fourthByte = buf[i + 3];
                if ((secondByte & 192) === 128 && (thirdByte & 192) === 128 && (fourthByte & 192) === 128) {
                  tempCodePoint = (firstByte & 15) << 18 | (secondByte & 63) << 12 | (thirdByte & 63) << 6 | fourthByte & 63;
                  if (tempCodePoint > 65535 && tempCodePoint < 1114112) {
                    codePoint = tempCodePoint;
                  }
                }
            }
          }
          if (codePoint === null) {
            codePoint = 65533;
            bytesPerSequence = 1;
          } else if (codePoint > 65535) {
            codePoint -= 65536;
            res.push(codePoint >>> 10 & 1023 | 55296);
            codePoint = 56320 | codePoint & 1023;
          }
          res.push(codePoint);
          i += bytesPerSequence;
        }
        return decodeCodePointsArray(res);
      }
      var MAX_ARGUMENTS_LENGTH = 4096;
      function decodeCodePointsArray(codePoints) {
        const len = codePoints.length;
        if (len <= MAX_ARGUMENTS_LENGTH) {
          return String.fromCharCode.apply(String, codePoints);
        }
        let res = "";
        let i = 0;
        while (i < len) {
          res += String.fromCharCode.apply(
            String,
            codePoints.slice(i, i += MAX_ARGUMENTS_LENGTH)
          );
        }
        return res;
      }
      function asciiSlice(buf, start, end) {
        let ret = "";
        end = Math.min(buf.length, end);
        for (let i = start; i < end; ++i) {
          ret += String.fromCharCode(buf[i] & 127);
        }
        return ret;
      }
      function latin1Slice(buf, start, end) {
        let ret = "";
        end = Math.min(buf.length, end);
        for (let i = start; i < end; ++i) {
          ret += String.fromCharCode(buf[i]);
        }
        return ret;
      }
      function hexSlice(buf, start, end) {
        const len = buf.length;
        if (!start || start < 0) start = 0;
        if (!end || end < 0 || end > len) end = len;
        let out = "";
        for (let i = start; i < end; ++i) {
          out += hexSliceLookupTable[buf[i]];
        }
        return out;
      }
      function utf16leSlice(buf, start, end) {
        const bytes = buf.slice(start, end);
        let res = "";
        for (let i = 0; i < bytes.length - 1; i += 2) {
          res += String.fromCharCode(bytes[i] + bytes[i + 1] * 256);
        }
        return res;
      }
      Buffer3.prototype.slice = function slice(start, end) {
        const len = this.length;
        start = ~~start;
        end = end === void 0 ? len : ~~end;
        if (start < 0) {
          start += len;
          if (start < 0) start = 0;
        } else if (start > len) {
          start = len;
        }
        if (end < 0) {
          end += len;
          if (end < 0) end = 0;
        } else if (end > len) {
          end = len;
        }
        if (end < start) end = start;
        const newBuf = this.subarray(start, end);
        Object.setPrototypeOf(newBuf, Buffer3.prototype);
        return newBuf;
      };
      function checkOffset(offset, ext, length) {
        if (offset % 1 !== 0 || offset < 0) throw new RangeError("offset is not uint");
        if (offset + ext > length) throw new RangeError("Trying to access beyond buffer length");
      }
      Buffer3.prototype.readUintLE = Buffer3.prototype.readUIntLE = function readUIntLE(offset, byteLength2, noAssert) {
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) checkOffset(offset, byteLength2, this.length);
        let val = this[offset];
        let mul = 1;
        let i = 0;
        while (++i < byteLength2 && (mul *= 256)) {
          val += this[offset + i] * mul;
        }
        return val;
      };
      Buffer3.prototype.readUintBE = Buffer3.prototype.readUIntBE = function readUIntBE(offset, byteLength2, noAssert) {
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) {
          checkOffset(offset, byteLength2, this.length);
        }
        let val = this[offset + --byteLength2];
        let mul = 1;
        while (byteLength2 > 0 && (mul *= 256)) {
          val += this[offset + --byteLength2] * mul;
        }
        return val;
      };
      Buffer3.prototype.readUint8 = Buffer3.prototype.readUInt8 = function readUInt8(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 1, this.length);
        return this[offset];
      };
      Buffer3.prototype.readUint16LE = Buffer3.prototype.readUInt16LE = function readUInt16LE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 2, this.length);
        return this[offset] | this[offset + 1] << 8;
      };
      Buffer3.prototype.readUint16BE = Buffer3.prototype.readUInt16BE = function readUInt16BE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 2, this.length);
        return this[offset] << 8 | this[offset + 1];
      };
      Buffer3.prototype.readUint32LE = Buffer3.prototype.readUInt32LE = function readUInt32LE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return (this[offset] | this[offset + 1] << 8 | this[offset + 2] << 16) + this[offset + 3] * 16777216;
      };
      Buffer3.prototype.readUint32BE = Buffer3.prototype.readUInt32BE = function readUInt32BE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return this[offset] * 16777216 + (this[offset + 1] << 16 | this[offset + 2] << 8 | this[offset + 3]);
      };
      Buffer3.prototype.readBigUInt64LE = defineBigIntMethod(function readBigUInt64LE(offset) {
        offset = offset >>> 0;
        validateNumber(offset, "offset");
        const first = this[offset];
        const last = this[offset + 7];
        if (first === void 0 || last === void 0) {
          boundsError(offset, this.length - 8);
        }
        const lo = first + this[++offset] * 2 ** 8 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 24;
        const hi = this[++offset] + this[++offset] * 2 ** 8 + this[++offset] * 2 ** 16 + last * 2 ** 24;
        return BigInt(lo) + (BigInt(hi) << BigInt(32));
      });
      Buffer3.prototype.readBigUInt64BE = defineBigIntMethod(function readBigUInt64BE(offset) {
        offset = offset >>> 0;
        validateNumber(offset, "offset");
        const first = this[offset];
        const last = this[offset + 7];
        if (first === void 0 || last === void 0) {
          boundsError(offset, this.length - 8);
        }
        const hi = first * 2 ** 24 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 8 + this[++offset];
        const lo = this[++offset] * 2 ** 24 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 8 + last;
        return (BigInt(hi) << BigInt(32)) + BigInt(lo);
      });
      Buffer3.prototype.readIntLE = function readIntLE(offset, byteLength2, noAssert) {
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) checkOffset(offset, byteLength2, this.length);
        let val = this[offset];
        let mul = 1;
        let i = 0;
        while (++i < byteLength2 && (mul *= 256)) {
          val += this[offset + i] * mul;
        }
        mul *= 128;
        if (val >= mul) val -= Math.pow(2, 8 * byteLength2);
        return val;
      };
      Buffer3.prototype.readIntBE = function readIntBE(offset, byteLength2, noAssert) {
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) checkOffset(offset, byteLength2, this.length);
        let i = byteLength2;
        let mul = 1;
        let val = this[offset + --i];
        while (i > 0 && (mul *= 256)) {
          val += this[offset + --i] * mul;
        }
        mul *= 128;
        if (val >= mul) val -= Math.pow(2, 8 * byteLength2);
        return val;
      };
      Buffer3.prototype.readInt8 = function readInt8(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 1, this.length);
        if (!(this[offset] & 128)) return this[offset];
        return (255 - this[offset] + 1) * -1;
      };
      Buffer3.prototype.readInt16LE = function readInt16LE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 2, this.length);
        const val = this[offset] | this[offset + 1] << 8;
        return val & 32768 ? val | 4294901760 : val;
      };
      Buffer3.prototype.readInt16BE = function readInt16BE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 2, this.length);
        const val = this[offset + 1] | this[offset] << 8;
        return val & 32768 ? val | 4294901760 : val;
      };
      Buffer3.prototype.readInt32LE = function readInt32LE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return this[offset] | this[offset + 1] << 8 | this[offset + 2] << 16 | this[offset + 3] << 24;
      };
      Buffer3.prototype.readInt32BE = function readInt32BE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return this[offset] << 24 | this[offset + 1] << 16 | this[offset + 2] << 8 | this[offset + 3];
      };
      Buffer3.prototype.readBigInt64LE = defineBigIntMethod(function readBigInt64LE(offset) {
        offset = offset >>> 0;
        validateNumber(offset, "offset");
        const first = this[offset];
        const last = this[offset + 7];
        if (first === void 0 || last === void 0) {
          boundsError(offset, this.length - 8);
        }
        const val = this[offset + 4] + this[offset + 5] * 2 ** 8 + this[offset + 6] * 2 ** 16 + (last << 24);
        return (BigInt(val) << BigInt(32)) + BigInt(first + this[++offset] * 2 ** 8 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 24);
      });
      Buffer3.prototype.readBigInt64BE = defineBigIntMethod(function readBigInt64BE(offset) {
        offset = offset >>> 0;
        validateNumber(offset, "offset");
        const first = this[offset];
        const last = this[offset + 7];
        if (first === void 0 || last === void 0) {
          boundsError(offset, this.length - 8);
        }
        const val = (first << 24) + // Overflow
        this[++offset] * 2 ** 16 + this[++offset] * 2 ** 8 + this[++offset];
        return (BigInt(val) << BigInt(32)) + BigInt(this[++offset] * 2 ** 24 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 8 + last);
      });
      Buffer3.prototype.readFloatLE = function readFloatLE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return ieee754.read(this, offset, true, 23, 4);
      };
      Buffer3.prototype.readFloatBE = function readFloatBE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return ieee754.read(this, offset, false, 23, 4);
      };
      Buffer3.prototype.readDoubleLE = function readDoubleLE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 8, this.length);
        return ieee754.read(this, offset, true, 52, 8);
      };
      Buffer3.prototype.readDoubleBE = function readDoubleBE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 8, this.length);
        return ieee754.read(this, offset, false, 52, 8);
      };
      function checkInt(buf, value, offset, ext, max, min) {
        if (!Buffer3.isBuffer(buf)) throw new TypeError('"buffer" argument must be a Buffer instance');
        if (value > max || value < min) throw new RangeError('"value" argument is out of bounds');
        if (offset + ext > buf.length) throw new RangeError("Index out of range");
      }
      Buffer3.prototype.writeUintLE = Buffer3.prototype.writeUIntLE = function writeUIntLE(value, offset, byteLength2, noAssert) {
        value = +value;
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) {
          const maxBytes = Math.pow(2, 8 * byteLength2) - 1;
          checkInt(this, value, offset, byteLength2, maxBytes, 0);
        }
        let mul = 1;
        let i = 0;
        this[offset] = value & 255;
        while (++i < byteLength2 && (mul *= 256)) {
          this[offset + i] = value / mul & 255;
        }
        return offset + byteLength2;
      };
      Buffer3.prototype.writeUintBE = Buffer3.prototype.writeUIntBE = function writeUIntBE(value, offset, byteLength2, noAssert) {
        value = +value;
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) {
          const maxBytes = Math.pow(2, 8 * byteLength2) - 1;
          checkInt(this, value, offset, byteLength2, maxBytes, 0);
        }
        let i = byteLength2 - 1;
        let mul = 1;
        this[offset + i] = value & 255;
        while (--i >= 0 && (mul *= 256)) {
          this[offset + i] = value / mul & 255;
        }
        return offset + byteLength2;
      };
      Buffer3.prototype.writeUint8 = Buffer3.prototype.writeUInt8 = function writeUInt8(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 1, 255, 0);
        this[offset] = value & 255;
        return offset + 1;
      };
      Buffer3.prototype.writeUint16LE = Buffer3.prototype.writeUInt16LE = function writeUInt16LE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 2, 65535, 0);
        this[offset] = value & 255;
        this[offset + 1] = value >>> 8;
        return offset + 2;
      };
      Buffer3.prototype.writeUint16BE = Buffer3.prototype.writeUInt16BE = function writeUInt16BE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 2, 65535, 0);
        this[offset] = value >>> 8;
        this[offset + 1] = value & 255;
        return offset + 2;
      };
      Buffer3.prototype.writeUint32LE = Buffer3.prototype.writeUInt32LE = function writeUInt32LE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 4, 4294967295, 0);
        this[offset + 3] = value >>> 24;
        this[offset + 2] = value >>> 16;
        this[offset + 1] = value >>> 8;
        this[offset] = value & 255;
        return offset + 4;
      };
      Buffer3.prototype.writeUint32BE = Buffer3.prototype.writeUInt32BE = function writeUInt32BE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 4, 4294967295, 0);
        this[offset] = value >>> 24;
        this[offset + 1] = value >>> 16;
        this[offset + 2] = value >>> 8;
        this[offset + 3] = value & 255;
        return offset + 4;
      };
      function wrtBigUInt64LE(buf, value, offset, min, max) {
        checkIntBI(value, min, max, buf, offset, 7);
        let lo = Number(value & BigInt(4294967295));
        buf[offset++] = lo;
        lo = lo >> 8;
        buf[offset++] = lo;
        lo = lo >> 8;
        buf[offset++] = lo;
        lo = lo >> 8;
        buf[offset++] = lo;
        let hi = Number(value >> BigInt(32) & BigInt(4294967295));
        buf[offset++] = hi;
        hi = hi >> 8;
        buf[offset++] = hi;
        hi = hi >> 8;
        buf[offset++] = hi;
        hi = hi >> 8;
        buf[offset++] = hi;
        return offset;
      }
      function wrtBigUInt64BE(buf, value, offset, min, max) {
        checkIntBI(value, min, max, buf, offset, 7);
        let lo = Number(value & BigInt(4294967295));
        buf[offset + 7] = lo;
        lo = lo >> 8;
        buf[offset + 6] = lo;
        lo = lo >> 8;
        buf[offset + 5] = lo;
        lo = lo >> 8;
        buf[offset + 4] = lo;
        let hi = Number(value >> BigInt(32) & BigInt(4294967295));
        buf[offset + 3] = hi;
        hi = hi >> 8;
        buf[offset + 2] = hi;
        hi = hi >> 8;
        buf[offset + 1] = hi;
        hi = hi >> 8;
        buf[offset] = hi;
        return offset + 8;
      }
      Buffer3.prototype.writeBigUInt64LE = defineBigIntMethod(function writeBigUInt64LE(value, offset = 0) {
        return wrtBigUInt64LE(this, value, offset, BigInt(0), BigInt("0xffffffffffffffff"));
      });
      Buffer3.prototype.writeBigUInt64BE = defineBigIntMethod(function writeBigUInt64BE(value, offset = 0) {
        return wrtBigUInt64BE(this, value, offset, BigInt(0), BigInt("0xffffffffffffffff"));
      });
      Buffer3.prototype.writeIntLE = function writeIntLE(value, offset, byteLength2, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) {
          const limit = Math.pow(2, 8 * byteLength2 - 1);
          checkInt(this, value, offset, byteLength2, limit - 1, -limit);
        }
        let i = 0;
        let mul = 1;
        let sub = 0;
        this[offset] = value & 255;
        while (++i < byteLength2 && (mul *= 256)) {
          if (value < 0 && sub === 0 && this[offset + i - 1] !== 0) {
            sub = 1;
          }
          this[offset + i] = (value / mul >> 0) - sub & 255;
        }
        return offset + byteLength2;
      };
      Buffer3.prototype.writeIntBE = function writeIntBE(value, offset, byteLength2, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) {
          const limit = Math.pow(2, 8 * byteLength2 - 1);
          checkInt(this, value, offset, byteLength2, limit - 1, -limit);
        }
        let i = byteLength2 - 1;
        let mul = 1;
        let sub = 0;
        this[offset + i] = value & 255;
        while (--i >= 0 && (mul *= 256)) {
          if (value < 0 && sub === 0 && this[offset + i + 1] !== 0) {
            sub = 1;
          }
          this[offset + i] = (value / mul >> 0) - sub & 255;
        }
        return offset + byteLength2;
      };
      Buffer3.prototype.writeInt8 = function writeInt8(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 1, 127, -128);
        if (value < 0) value = 255 + value + 1;
        this[offset] = value & 255;
        return offset + 1;
      };
      Buffer3.prototype.writeInt16LE = function writeInt16LE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 2, 32767, -32768);
        this[offset] = value & 255;
        this[offset + 1] = value >>> 8;
        return offset + 2;
      };
      Buffer3.prototype.writeInt16BE = function writeInt16BE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 2, 32767, -32768);
        this[offset] = value >>> 8;
        this[offset + 1] = value & 255;
        return offset + 2;
      };
      Buffer3.prototype.writeInt32LE = function writeInt32LE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 4, 2147483647, -2147483648);
        this[offset] = value & 255;
        this[offset + 1] = value >>> 8;
        this[offset + 2] = value >>> 16;
        this[offset + 3] = value >>> 24;
        return offset + 4;
      };
      Buffer3.prototype.writeInt32BE = function writeInt32BE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 4, 2147483647, -2147483648);
        if (value < 0) value = 4294967295 + value + 1;
        this[offset] = value >>> 24;
        this[offset + 1] = value >>> 16;
        this[offset + 2] = value >>> 8;
        this[offset + 3] = value & 255;
        return offset + 4;
      };
      Buffer3.prototype.writeBigInt64LE = defineBigIntMethod(function writeBigInt64LE(value, offset = 0) {
        return wrtBigUInt64LE(this, value, offset, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
      });
      Buffer3.prototype.writeBigInt64BE = defineBigIntMethod(function writeBigInt64BE(value, offset = 0) {
        return wrtBigUInt64BE(this, value, offset, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
      });
      function checkIEEE754(buf, value, offset, ext, max, min) {
        if (offset + ext > buf.length) throw new RangeError("Index out of range");
        if (offset < 0) throw new RangeError("Index out of range");
      }
      function writeFloat(buf, value, offset, littleEndian, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) {
          checkIEEE754(buf, value, offset, 4, 34028234663852886e22, -34028234663852886e22);
        }
        ieee754.write(buf, value, offset, littleEndian, 23, 4);
        return offset + 4;
      }
      Buffer3.prototype.writeFloatLE = function writeFloatLE(value, offset, noAssert) {
        return writeFloat(this, value, offset, true, noAssert);
      };
      Buffer3.prototype.writeFloatBE = function writeFloatBE(value, offset, noAssert) {
        return writeFloat(this, value, offset, false, noAssert);
      };
      function writeDouble(buf, value, offset, littleEndian, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) {
          checkIEEE754(buf, value, offset, 8, 17976931348623157e292, -17976931348623157e292);
        }
        ieee754.write(buf, value, offset, littleEndian, 52, 8);
        return offset + 8;
      }
      Buffer3.prototype.writeDoubleLE = function writeDoubleLE(value, offset, noAssert) {
        return writeDouble(this, value, offset, true, noAssert);
      };
      Buffer3.prototype.writeDoubleBE = function writeDoubleBE(value, offset, noAssert) {
        return writeDouble(this, value, offset, false, noAssert);
      };
      Buffer3.prototype.copy = function copy(target, targetStart, start, end) {
        if (!Buffer3.isBuffer(target)) throw new TypeError("argument should be a Buffer");
        if (!start) start = 0;
        if (!end && end !== 0) end = this.length;
        if (targetStart >= target.length) targetStart = target.length;
        if (!targetStart) targetStart = 0;
        if (end > 0 && end < start) end = start;
        if (end === start) return 0;
        if (target.length === 0 || this.length === 0) return 0;
        if (targetStart < 0) {
          throw new RangeError("targetStart out of bounds");
        }
        if (start < 0 || start >= this.length) throw new RangeError("Index out of range");
        if (end < 0) throw new RangeError("sourceEnd out of bounds");
        if (end > this.length) end = this.length;
        if (target.length - targetStart < end - start) {
          end = target.length - targetStart + start;
        }
        const len = end - start;
        if (this === target && typeof Uint8Array.prototype.copyWithin === "function") {
          this.copyWithin(targetStart, start, end);
        } else {
          Uint8Array.prototype.set.call(
            target,
            this.subarray(start, end),
            targetStart
          );
        }
        return len;
      };
      Buffer3.prototype.fill = function fill(val, start, end, encoding) {
        if (typeof val === "string") {
          if (typeof start === "string") {
            encoding = start;
            start = 0;
            end = this.length;
          } else if (typeof end === "string") {
            encoding = end;
            end = this.length;
          }
          if (encoding !== void 0 && typeof encoding !== "string") {
            throw new TypeError("encoding must be a string");
          }
          if (typeof encoding === "string" && !Buffer3.isEncoding(encoding)) {
            throw new TypeError("Unknown encoding: " + encoding);
          }
          if (val.length === 1) {
            const code = val.charCodeAt(0);
            if (encoding === "utf8" && code < 128 || encoding === "latin1") {
              val = code;
            }
          }
        } else if (typeof val === "number") {
          val = val & 255;
        } else if (typeof val === "boolean") {
          val = Number(val);
        }
        if (start < 0 || this.length < start || this.length < end) {
          throw new RangeError("Out of range index");
        }
        if (end <= start) {
          return this;
        }
        start = start >>> 0;
        end = end === void 0 ? this.length : end >>> 0;
        if (!val) val = 0;
        let i;
        if (typeof val === "number") {
          for (i = start; i < end; ++i) {
            this[i] = val;
          }
        } else {
          const bytes = Buffer3.isBuffer(val) ? val : Buffer3.from(val, encoding);
          const len = bytes.length;
          if (len === 0) {
            throw new TypeError('The value "' + val + '" is invalid for argument "value"');
          }
          for (i = 0; i < end - start; ++i) {
            this[i + start] = bytes[i % len];
          }
        }
        return this;
      };
      var errors = {};
      function E(sym, getMessage, Base) {
        errors[sym] = class NodeError extends Base {
          constructor() {
            super();
            Object.defineProperty(this, "message", {
              value: getMessage.apply(this, arguments),
              writable: true,
              configurable: true
            });
            this.name = `${this.name} [${sym}]`;
            this.stack;
            delete this.name;
          }
          get code() {
            return sym;
          }
          set code(value) {
            Object.defineProperty(this, "code", {
              configurable: true,
              enumerable: true,
              value,
              writable: true
            });
          }
          toString() {
            return `${this.name} [${sym}]: ${this.message}`;
          }
        };
      }
      E(
        "ERR_BUFFER_OUT_OF_BOUNDS",
        function(name) {
          if (name) {
            return `${name} is outside of buffer bounds`;
          }
          return "Attempt to access memory outside buffer bounds";
        },
        RangeError
      );
      E(
        "ERR_INVALID_ARG_TYPE",
        function(name, actual) {
          return `The "${name}" argument must be of type number. Received type ${typeof actual}`;
        },
        TypeError
      );
      E(
        "ERR_OUT_OF_RANGE",
        function(str, range, input) {
          let msg = `The value of "${str}" is out of range.`;
          let received = input;
          if (Number.isInteger(input) && Math.abs(input) > 2 ** 32) {
            received = addNumericalSeparator(String(input));
          } else if (typeof input === "bigint") {
            received = String(input);
            if (input > BigInt(2) ** BigInt(32) || input < -(BigInt(2) ** BigInt(32))) {
              received = addNumericalSeparator(received);
            }
            received += "n";
          }
          msg += ` It must be ${range}. Received ${received}`;
          return msg;
        },
        RangeError
      );
      function addNumericalSeparator(val) {
        let res = "";
        let i = val.length;
        const start = val[0] === "-" ? 1 : 0;
        for (; i >= start + 4; i -= 3) {
          res = `_${val.slice(i - 3, i)}${res}`;
        }
        return `${val.slice(0, i)}${res}`;
      }
      function checkBounds(buf, offset, byteLength2) {
        validateNumber(offset, "offset");
        if (buf[offset] === void 0 || buf[offset + byteLength2] === void 0) {
          boundsError(offset, buf.length - (byteLength2 + 1));
        }
      }
      function checkIntBI(value, min, max, buf, offset, byteLength2) {
        if (value > max || value < min) {
          const n = typeof min === "bigint" ? "n" : "";
          let range;
          if (byteLength2 > 3) {
            if (min === 0 || min === BigInt(0)) {
              range = `>= 0${n} and < 2${n} ** ${(byteLength2 + 1) * 8}${n}`;
            } else {
              range = `>= -(2${n} ** ${(byteLength2 + 1) * 8 - 1}${n}) and < 2 ** ${(byteLength2 + 1) * 8 - 1}${n}`;
            }
          } else {
            range = `>= ${min}${n} and <= ${max}${n}`;
          }
          throw new errors.ERR_OUT_OF_RANGE("value", range, value);
        }
        checkBounds(buf, offset, byteLength2);
      }
      function validateNumber(value, name) {
        if (typeof value !== "number") {
          throw new errors.ERR_INVALID_ARG_TYPE(name, "number", value);
        }
      }
      function boundsError(value, length, type) {
        if (Math.floor(value) !== value) {
          validateNumber(value, type);
          throw new errors.ERR_OUT_OF_RANGE(type || "offset", "an integer", value);
        }
        if (length < 0) {
          throw new errors.ERR_BUFFER_OUT_OF_BOUNDS();
        }
        throw new errors.ERR_OUT_OF_RANGE(
          type || "offset",
          `>= ${type ? 1 : 0} and <= ${length}`,
          value
        );
      }
      var INVALID_BASE64_RE = /[^+/0-9A-Za-z-_]/g;
      function base64clean(str) {
        str = str.split("=")[0];
        str = str.trim().replace(INVALID_BASE64_RE, "");
        if (str.length < 2) return "";
        while (str.length % 4 !== 0) {
          str = str + "=";
        }
        return str;
      }
      function utf8ToBytes(string, units) {
        units = units || Infinity;
        let codePoint;
        const length = string.length;
        let leadSurrogate = null;
        const bytes = [];
        for (let i = 0; i < length; ++i) {
          codePoint = string.charCodeAt(i);
          if (codePoint > 55295 && codePoint < 57344) {
            if (!leadSurrogate) {
              if (codePoint > 56319) {
                if ((units -= 3) > -1) bytes.push(239, 191, 189);
                continue;
              } else if (i + 1 === length) {
                if ((units -= 3) > -1) bytes.push(239, 191, 189);
                continue;
              }
              leadSurrogate = codePoint;
              continue;
            }
            if (codePoint < 56320) {
              if ((units -= 3) > -1) bytes.push(239, 191, 189);
              leadSurrogate = codePoint;
              continue;
            }
            codePoint = (leadSurrogate - 55296 << 10 | codePoint - 56320) + 65536;
          } else if (leadSurrogate) {
            if ((units -= 3) > -1) bytes.push(239, 191, 189);
          }
          leadSurrogate = null;
          if (codePoint < 128) {
            if ((units -= 1) < 0) break;
            bytes.push(codePoint);
          } else if (codePoint < 2048) {
            if ((units -= 2) < 0) break;
            bytes.push(
              codePoint >> 6 | 192,
              codePoint & 63 | 128
            );
          } else if (codePoint < 65536) {
            if ((units -= 3) < 0) break;
            bytes.push(
              codePoint >> 12 | 224,
              codePoint >> 6 & 63 | 128,
              codePoint & 63 | 128
            );
          } else if (codePoint < 1114112) {
            if ((units -= 4) < 0) break;
            bytes.push(
              codePoint >> 18 | 240,
              codePoint >> 12 & 63 | 128,
              codePoint >> 6 & 63 | 128,
              codePoint & 63 | 128
            );
          } else {
            throw new Error("Invalid code point");
          }
        }
        return bytes;
      }
      function asciiToBytes(str) {
        const byteArray = [];
        for (let i = 0; i < str.length; ++i) {
          byteArray.push(str.charCodeAt(i) & 255);
        }
        return byteArray;
      }
      function utf16leToBytes(str, units) {
        let c, hi, lo;
        const byteArray = [];
        for (let i = 0; i < str.length; ++i) {
          if ((units -= 2) < 0) break;
          c = str.charCodeAt(i);
          hi = c >> 8;
          lo = c % 256;
          byteArray.push(lo);
          byteArray.push(hi);
        }
        return byteArray;
      }
      function base64ToBytes(str) {
        return base64.toByteArray(base64clean(str));
      }
      function blitBuffer(src, dst, offset, length) {
        let i;
        for (i = 0; i < length; ++i) {
          if (i + offset >= dst.length || i >= src.length) break;
          dst[i + offset] = src[i];
        }
        return i;
      }
      function isInstance(obj, type) {
        return obj instanceof type || obj != null && obj.constructor != null && obj.constructor.name != null && obj.constructor.name === type.name;
      }
      function numberIsNaN(obj) {
        return obj !== obj;
      }
      var hexSliceLookupTable = (function() {
        const alphabet = "0123456789abcdef";
        const table = new Array(256);
        for (let i = 0; i < 16; ++i) {
          const i16 = i * 16;
          for (let j = 0; j < 16; ++j) {
            table[i16 + j] = alphabet[i] + alphabet[j];
          }
        }
        return table;
      })();
      function defineBigIntMethod(fn) {
        return typeof BigInt === "undefined" ? BufferBigIntNotDefined : fn;
      }
      function BufferBigIntNotDefined() {
        throw new Error("BigInt not supported");
      }
    }
  });

  // shims/inject.js
  var import_buffer, process;
  var init_inject = __esm({
    "shims/inject.js"() {
      import_buffer = __toESM(require_buffer());
      process = {
        platform: "android",
        env: {},
        versions: {},
        cwd: () => "/ami-data",
        nextTick: (fn, ...args) => Promise.resolve().then(() => fn(...args))
      };
    }
  });

  // shims/path.js
  var require_path = __commonJS({
    "shims/path.js"(exports, module) {
      "use strict";
      init_inject();
      var sep = "/";
      function normalize(p) {
        var s = String(p == null ? "" : p).replace(/\\/g, "/");
        var abs = s.charAt(0) === "/";
        var parts = s.split("/");
        var out = [];
        for (var i = 0; i < parts.length; i++) {
          var part = parts[i];
          if (!part || part === ".") continue;
          if (part === "..") {
            if (out.length && out[out.length - 1] !== "..") out.pop();
            else if (!abs) out.push("..");
          } else out.push(part);
        }
        var res = out.join("/");
        if (abs) res = "/" + res;
        return res || (abs ? "/" : ".");
      }
      function join() {
        var parts = [];
        for (var i = 0; i < arguments.length; i++) {
          var a = arguments[i];
          if (a == null || a === "") continue;
          parts.push(String(a));
        }
        return normalize(parts.join("/"));
      }
      function resolve() {
        var parts = [];
        for (var i = 0; i < arguments.length; i++) {
          var a = arguments[i];
          if (a == null || a === "") continue;
          parts.push(String(a));
        }
        var joined = parts.join("/");
        if (joined.charAt(0) !== "/") joined = "/ami-data/" + joined;
        return normalize(joined);
      }
      function basename(p, ext) {
        var s = String(p == null ? "" : p).replace(/\\/g, "/").replace(/\/+$/, "");
        var b = s.substring(s.lastIndexOf("/") + 1);
        if (ext && b.slice(-ext.length) === ext) b = b.slice(0, -ext.length);
        return b;
      }
      function dirname(p) {
        var s = String(p == null ? "" : p).replace(/\\/g, "/");
        var i = s.lastIndexOf("/");
        if (i < 0) return ".";
        if (i === 0) return "/";
        return s.slice(0, i);
      }
      function extname(p) {
        var b = basename(p);
        var i = b.lastIndexOf(".");
        if (i <= 0) return "";
        return b.slice(i);
      }
      module.exports = { sep, normalize, join, resolve, basename, dirname, extname };
    }
  });

  // shims/native.js
  var require_native = __commonJS({
    "shims/native.js"(exports, module) {
      "use strict";
      init_inject();
      var native2 = function() {
        if (!window.AmiNative) throw new Error("原生桥接不可用");
        return window.AmiNative;
      };
      function parseEnvelope(raw, fallbackError) {
        var r;
        try {
          r = JSON.parse(raw);
        } catch (e) {
          throw new Error((fallbackError || "原生返回格式错误") + "：" + String(raw).slice(0, 120));
        }
        if (!r || !r.ok) {
          var err = new Error(r && r.error || fallbackError || "原生操作失败");
          err.code = "ENATIVE";
          throw err;
        }
        return r;
      }
      function fsCall(op, a, b) {
        var raw;
        try {
          raw = native2().fsOp(op, String(a == null ? "" : a), String(b == null ? "" : b));
        } catch (e) {
          throw new Error(e && e.message || "文件操作失败");
        }
        var r = JSON.parse(raw);
        if (!r || !r.ok) {
          var err = new Error(r && r.error || "文件操作失败");
          err.code = "ENOENT";
          throw err;
        }
        return r;
      }
      function appInfo() {
        return JSON.parse(native2().appInfo());
      }
      function secretEnc(plain) {
        return parseEnvelope(native2().secretEnc(String(plain == null ? "" : plain)), "加密失败").data;
      }
      function secretDec(stored) {
        var raw = native2().secretDec(String(stored == null ? "" : stored));
        var r = JSON.parse(raw);
        if (!r || !r.ok) throw new Error(r && r.error || "解密失败");
        return r.data;
      }
      function log(level, msg) {
        try {
          native2().log(String(level || "info"), String(msg == null ? "" : msg).slice(0, 4e3));
        } catch (e) {
        }
      }
      var callSeq = 0;
      var callPending = {};
      window.__amiNativeResolve = function(callbackId, ok, payloadJson) {
        var p = callPending[callbackId];
        if (!p) return;
        delete callPending[callbackId];
        clearTimeout(p.timer);
        var data = {};
        try {
          data = payloadJson ? JSON.parse(payloadJson) : {};
        } catch (e) {
          data = { ok: false, error: "原生返回格式错误" };
        }
        if (ok) p.resolve(data);
        else {
          var err = new Error(data && data.error || "原生操作失败");
          err.code = "ENATIVE";
          p.reject(err);
        }
      };
      function callNative(method, payload, timeoutMs) {
        return new Promise(function(resolve, reject) {
          var id = "c_" + ++callSeq + "_" + Date.now();
          var timer = setTimeout(function() {
            if (callPending[id]) {
              delete callPending[id];
              reject(new Error("等待用户操作或原生响应超时"));
            }
          }, timeoutMs || 18e4);
          callPending[id] = { resolve, reject, timer };
          try {
            native2().call(id, String(method), JSON.stringify(payload || {}));
          } catch (e) {
            clearTimeout(timer);
            delete callPending[id];
            reject(e);
          }
        });
      }
      var httpSeq = 0;
      var httpPending = {};
      window.__amiHttpEvent = function(requestId, eventJson) {
        var entry = httpPending[requestId];
        if (!entry || entry.settled) return;
        var ev;
        try {
          ev = JSON.parse(eventJson);
        } catch (e) {
          return;
        }
        if (ev.type === "head") {
          entry.status = Number(ev.status) || 0;
          var h = {};
          var src = ev.headers || {};
          for (var k in src) {
            if (Object.prototype.hasOwnProperty.call(src, k)) h[String(k).toLowerCase()] = src[k];
          }
          entry.headers = h;
          if (entry.onHead) {
            try {
              entry.onHead({ status: entry.status, headers: h });
            } catch (e) {
              log("error", "onHead error: " + (e && e.message));
            }
          }
        } else if (ev.type === "chunk") {
          var text = String(ev.text == null ? "" : ev.text);
          entry.chunks.push(text);
          if (entry.onChunk) {
            try {
              entry.onChunk(text);
            } catch (e) {
              log("error", "onChunk error: " + (e && e.message));
            }
          }
        } else if (ev.type === "end") {
          entry.settled = true;
          delete httpPending[requestId];
          var full = entry.chunks.join("");
          entry.resolve({ status: entry.status, headers: entry.headers, text: full, body: import_buffer.Buffer.from(full, "utf8") });
        } else if (ev.type === "error") {
          entry.settled = true;
          delete httpPending[requestId];
          var msg = String(ev.message || "网络请求失败");
          var err = new Error(/timeout/i.test(msg) ? "请求超时，请检查网络或稍后重试" : msg);
          err.code = "ENET";
          entry.reject(err);
        }
      };
      function nativeHttp(opts) {
        return new Promise(function(resolve, reject) {
          var reqId = "h_" + ++httpSeq + "_" + Date.now();
          var body = opts.body;
          var b64 = "";
          if (body != null) {
            if (import_buffer.Buffer.isBuffer(body)) b64 = body.toString("base64");
            else if (body instanceof Uint8Array) b64 = import_buffer.Buffer.from(body).toString("base64");
            else if (typeof body === "string") b64 = import_buffer.Buffer.from(body, "utf8").toString("base64");
            else b64 = import_buffer.Buffer.from(JSON.stringify(body), "utf8").toString("base64");
          }
          var entry = {
            settled: false,
            status: 0,
            headers: {},
            chunks: [],
            resolve,
            reject,
            onHead: opts.onHead,
            onChunk: opts.onChunk
          };
          httpPending[reqId] = entry;
          var signal = opts.signal;
          if (signal && signal.aborted) {
            delete httpPending[reqId];
            entry.settled = true;
            var ae = new Error("已取消");
            ae.code = "ECANCEL";
            reject(ae);
            return;
          }
          var onAbort = function() {
            if (entry.settled) return;
            entry.settled = true;
            delete httpPending[reqId];
            try {
              native2().httpAbort(reqId);
            } catch (e) {
            }
            var ce = new Error("已取消");
            ce.code = "ECANCEL";
            reject(ce);
          };
          if (signal) signal.addEventListener("abort", onAbort, { once: true });
          try {
            native2().httpStart(
              reqId,
              JSON.stringify({
                url: String(opts.url || ""),
                method: String(opts.method || "GET").toUpperCase(),
                headers: opts.headers || {},
                bodyBase64: b64,
                timeoutMs: Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 6e4
              })
            );
          } catch (e) {
            entry.settled = true;
            delete httpPending[reqId];
            reject(e);
          }
        });
      }
      globalThis.__amiHttpBuffered = async function(url, opts) {
        opts = opts || {};
        var res = await nativeHttp({
          url,
          method: opts.method || "GET",
          headers: opts.headers || {},
          timeoutMs: opts.timeoutMs || 8e3
        });
        return { status: res.status, headers: res.headers, body: res.body };
      };
      module.exports = {
        fsCall,
        appInfo,
        secretEnc,
        secretDec,
        log,
        callNative,
        nativeHttp
      };
    }
  });

  // shims/fs.js
  var require_fs = __commonJS({
    "shims/fs.js"(exports, module) {
      "use strict";
      init_inject();
      var native2 = require_native();
      function assetName(p) {
        var s = String(p).replace(/\\/g, "/");
        if (s.indexOf("/assets/") === 0) return s.slice("/assets/".length);
        return null;
      }
      function isUtf8Enc(enc) {
        return typeof enc === "string" && /^utf-?8$/i.test(enc);
      }
      function readFileSync(file, opts) {
        var p = String(file);
        var an = assetName(p);
        var enc = typeof opts === "string" ? opts : opts && opts.encoding;
        if (an != null) {
          var a = native2.fsCall("readAssetUtf8", an, "");
          return enc ? a.data : import_buffer.Buffer.from(a.data, "utf8");
        }
        if (enc) {
          if (!isUtf8Enc(enc)) throw new Error("仅支持 utf8 编码读取");
          return native2.fsCall("readUtf8", p, "").data;
        }
        var b = native2.fsCall("readB64", p, "");
        return import_buffer.Buffer.from(b.data || "", "base64");
      }
      function writeFileSync(file, data, opts) {
        var p = String(file);
        var enc = typeof opts === "string" ? opts : opts && opts.encoding;
        if (typeof data === "string") {
          native2.fsCall("writeUtf8", p, data);
        } else if (import_buffer.Buffer.isBuffer(data)) {
          native2.fsCall("writeB64", p, data.toString("base64"));
        } else if (data instanceof Uint8Array) {
          native2.fsCall("writeB64", p, import_buffer.Buffer.from(data).toString("base64"));
        } else {
          native2.fsCall("writeUtf8", p, String(data == null ? "" : data));
        }
      }
      function existsSync(p) {
        var an = assetName(p);
        if (an != null) {
          try {
            native2.fsCall("readAssetUtf8", an, "");
            return true;
          } catch (e) {
            return false;
          }
        }
        try {
          return !!native2.fsCall("exists", p, "").data;
        } catch (e) {
          return false;
        }
      }
      function mkdirSync(p, opts) {
        try {
          native2.fsCall("mkdirs", p, "");
        } catch (e) {
          if (!(opts && opts.recursive) && existsSync(p)) return;
          throw e;
        }
      }
      function renameSync(from, to) {
        native2.fsCall("rename", from, to);
      }
      function unlinkSync(p) {
        native2.fsCall("remove", p, "");
      }
      function rmSync(p, opts) {
        try {
          native2.fsCall("remove", p, "");
        } catch (e) {
          if (opts && opts.force) return;
          throw e;
        }
      }
      function readdirSync(p) {
        return native2.fsCall("list", p, "").data || [];
      }
      function copyFileSync(from, to) {
        var buf = readFileSync(from);
        writeFileSync(to, buf);
      }
      function statSync(p) {
        var r = native2.fsCall("stat", p, "");
        var d = r.data || {};
        return {
          size: Number(d.size) || 0,
          mtimeMs: Number(d.mtimeMs) || 0,
          isFile: function() {
            return !!d.isFile;
          },
          isDirectory: function() {
            return !!d.isDir;
          }
        };
      }
      module.exports = {
        readFileSync,
        writeFileSync,
        existsSync,
        mkdirSync,
        renameSync,
        unlinkSync,
        rmSync,
        readdirSync,
        copyFileSync,
        statSync
      };
    }
  });

  // node_modules/js-sha256/build/sha256.cjs
  var require_sha256 = __commonJS({
    "node_modules/js-sha256/build/sha256.cjs"(exports, module) {
      "use strict";
      init_inject();
      var INPUT_ERROR = "input is invalid type";
      var FINALIZE_ERROR = "finalize already called";
      var ARRAY_BUFFER = typeof ArrayBuffer !== "undefined";
      var formatMessage = function(message) {
        var type = typeof message;
        if (type === "string") {
          return [message, true];
        }
        if (Array.isArray(message)) {
          return [message, false];
        }
        if (ARRAY_BUFFER && message) {
          if (message.constructor === ArrayBuffer) {
            return [new Uint8Array(message), false];
          } else if (ArrayBuffer.isView(message)) {
            return [new Uint8Array(message.buffer, message.byteOffset, message.byteLength), false];
          }
        }
        throw new Error(INPUT_ERROR);
      };
      var HEX_CHARS = "0123456789abcdef".split("");
      var EXTRA = [-2147483648, 8388608, 32768, 128];
      var SHIFT = [24, 16, 8, 0];
      var K = [
        1116352408,
        1899447441,
        3049323471,
        3921009573,
        961987163,
        1508970993,
        2453635748,
        2870763221,
        3624381080,
        310598401,
        607225278,
        1426881987,
        1925078388,
        2162078206,
        2614888103,
        3248222580,
        3835390401,
        4022224774,
        264347078,
        604807628,
        770255983,
        1249150122,
        1555081692,
        1996064986,
        2554220882,
        2821834349,
        2952996808,
        3210313671,
        3336571891,
        3584528711,
        113926993,
        338241895,
        666307205,
        773529912,
        1294757372,
        1396182291,
        1695183700,
        1986661051,
        2177026350,
        2456956037,
        2730485921,
        2820302411,
        3259730800,
        3345764771,
        3516065817,
        3600352804,
        4094571909,
        275423344,
        430227734,
        506948616,
        659060556,
        883997877,
        958139571,
        1322822218,
        1537002063,
        1747873779,
        1955562222,
        2024104815,
        2227730452,
        2361852424,
        2428436474,
        2756734187,
        3204031479,
        3329325298
      ];
      var OUTPUT_TYPES = ["hex", "array", "digest", "arrayBuffer"];
      var blocks = [];
      var createOutputMethod = function(outputType, is224) {
        return function(message) {
          return new Sha256(is224, true).update(message)[outputType]();
        };
      };
      var createMethod = function(is224) {
        var method = createOutputMethod("hex", is224);
        method.create = function() {
          return new Sha256(is224);
        };
        method.update = function(message) {
          return method.create().update(message);
        };
        for (var i = 0; i < OUTPUT_TYPES.length; ++i) {
          var type = OUTPUT_TYPES[i];
          method[type] = createOutputMethod(type, is224);
        }
        return method;
      };
      var createHmacOutputMethod = function(outputType, is224) {
        return function(key, message) {
          return new HmacSha256(key, is224, true).update(message)[outputType]();
        };
      };
      var createHmacMethod = function(is224) {
        var method = createHmacOutputMethod("hex", is224);
        method.create = function(key) {
          return new HmacSha256(key, is224);
        };
        method.update = function(key, message) {
          return method.create(key).update(message);
        };
        for (var i = 0; i < OUTPUT_TYPES.length; ++i) {
          var type = OUTPUT_TYPES[i];
          method[type] = createHmacOutputMethod(type, is224);
        }
        return method;
      };
      function Sha256(is224, sharedMemory) {
        if (sharedMemory) {
          blocks[0] = blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;
          this.blocks = blocks;
        } else {
          this.blocks = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        }
        if (is224) {
          this.h0 = 3238371032;
          this.h1 = 914150663;
          this.h2 = 812702999;
          this.h3 = 4144912697;
          this.h4 = 4290775857;
          this.h5 = 1750603025;
          this.h6 = 1694076839;
          this.h7 = 3204075428;
        } else {
          this.h0 = 1779033703;
          this.h1 = 3144134277;
          this.h2 = 1013904242;
          this.h3 = 2773480762;
          this.h4 = 1359893119;
          this.h5 = 2600822924;
          this.h6 = 528734635;
          this.h7 = 1541459225;
        }
        this.block = this.start = this.bytes = this.hBytes = 0;
        this.finalized = this.hashed = false;
        this.first = true;
        this.is224 = is224;
      }
      Sha256.prototype.update = function(message) {
        if (this.finalized) {
          throw new Error(FINALIZE_ERROR);
        }
        var result = formatMessage(message);
        message = result[0];
        var isString = result[1];
        var code, code2, index = 0, i, length = message.length, blocks2 = this.blocks;
        while (index < length) {
          if (this.hashed) {
            this.hashed = false;
            blocks2[0] = this.block;
            this.block = blocks2[16] = blocks2[1] = blocks2[2] = blocks2[3] = blocks2[4] = blocks2[5] = blocks2[6] = blocks2[7] = blocks2[8] = blocks2[9] = blocks2[10] = blocks2[11] = blocks2[12] = blocks2[13] = blocks2[14] = blocks2[15] = 0;
          }
          if (isString) {
            for (i = this.start; index < length && i < 64; ++index) {
              code = message.charCodeAt(index);
              if (code < 128) {
                blocks2[i >>> 2] |= code << SHIFT[i++ & 3];
              } else if (code < 2048) {
                blocks2[i >>> 2] |= (192 | code >>> 6) << SHIFT[i++ & 3];
                blocks2[i >>> 2] |= (128 | code & 63) << SHIFT[i++ & 3];
              } else if (code < 55296 || code >= 57344) {
                blocks2[i >>> 2] |= (224 | code >>> 12) << SHIFT[i++ & 3];
                blocks2[i >>> 2] |= (128 | code >>> 6 & 63) << SHIFT[i++ & 3];
                blocks2[i >>> 2] |= (128 | code & 63) << SHIFT[i++ & 3];
              } else if (code < 56320 && (code2 = message.charCodeAt(index + 1)) >= 56320 && code2 < 57344) {
                ++index;
                code = 65536 + ((code & 1023) << 10 | code2 & 1023);
                blocks2[i >>> 2] |= (240 | code >>> 18) << SHIFT[i++ & 3];
                blocks2[i >>> 2] |= (128 | code >>> 12 & 63) << SHIFT[i++ & 3];
                blocks2[i >>> 2] |= (128 | code >>> 6 & 63) << SHIFT[i++ & 3];
                blocks2[i >>> 2] |= (128 | code & 63) << SHIFT[i++ & 3];
              } else {
                blocks2[i >>> 2] |= 239 << SHIFT[i++ & 3];
                blocks2[i >>> 2] |= 191 << SHIFT[i++ & 3];
                blocks2[i >>> 2] |= 189 << SHIFT[i++ & 3];
              }
            }
          } else {
            for (i = this.start; index < length && i < 64; ++index) {
              blocks2[i >>> 2] |= message[index] << SHIFT[i++ & 3];
            }
          }
          this.lastByteIndex = i;
          this.bytes += i - this.start;
          if (i >= 64) {
            this.block = blocks2[16];
            this.start = i - 64;
            this.hash();
            this.hashed = true;
          } else {
            this.start = i;
          }
        }
        if (this.bytes > 4294967295) {
          this.hBytes += this.bytes / 4294967296 << 0;
          this.bytes = this.bytes % 4294967296;
        }
        return this;
      };
      Sha256.prototype.finalize = function() {
        if (this.finalized) {
          return;
        }
        this.finalized = true;
        var blocks2 = this.blocks, i = this.lastByteIndex;
        blocks2[16] = this.block;
        blocks2[i >>> 2] |= EXTRA[i & 3];
        this.block = blocks2[16];
        if (i >= 56) {
          if (!this.hashed) {
            this.hash();
          }
          blocks2[0] = this.block;
          blocks2[16] = blocks2[1] = blocks2[2] = blocks2[3] = blocks2[4] = blocks2[5] = blocks2[6] = blocks2[7] = blocks2[8] = blocks2[9] = blocks2[10] = blocks2[11] = blocks2[12] = blocks2[13] = blocks2[14] = blocks2[15] = 0;
        }
        blocks2[14] = this.hBytes << 3 | this.bytes >>> 29;
        blocks2[15] = this.bytes << 3;
        this.hash();
      };
      Sha256.prototype.hash = function() {
        var a = this.h0, b = this.h1, c = this.h2, d = this.h3, e = this.h4, f = this.h5, g = this.h6, h = this.h7, blocks2 = this.blocks, j, s0, s1, maj, t1, t2, ch, ab, da, cd, bc;
        for (j = 16; j < 64; ++j) {
          t1 = blocks2[j - 15];
          s0 = (t1 >>> 7 | t1 << 25) ^ (t1 >>> 18 | t1 << 14) ^ t1 >>> 3;
          t1 = blocks2[j - 2];
          s1 = (t1 >>> 17 | t1 << 15) ^ (t1 >>> 19 | t1 << 13) ^ t1 >>> 10;
          blocks2[j] = blocks2[j - 16] + s0 + blocks2[j - 7] + s1 << 0;
        }
        bc = b & c;
        for (j = 0; j < 64; j += 4) {
          if (this.first) {
            if (this.is224) {
              ab = 300032;
              t1 = blocks2[0] - 1413257819;
              h = t1 - 150054599 << 0;
              d = t1 + 24177077 << 0;
            } else {
              ab = 704751109;
              t1 = blocks2[0] - 210244248;
              h = t1 - 1521486534 << 0;
              d = t1 + 143694565 << 0;
            }
            this.first = false;
          } else {
            s0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10);
            s1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7);
            ab = a & b;
            maj = ab ^ a & c ^ bc;
            ch = e & f ^ ~e & g;
            t1 = h + s1 + ch + K[j] + blocks2[j];
            t2 = s0 + maj;
            h = d + t1 << 0;
            d = t1 + t2 << 0;
          }
          s0 = (d >>> 2 | d << 30) ^ (d >>> 13 | d << 19) ^ (d >>> 22 | d << 10);
          s1 = (h >>> 6 | h << 26) ^ (h >>> 11 | h << 21) ^ (h >>> 25 | h << 7);
          da = d & a;
          maj = da ^ d & b ^ ab;
          ch = h & e ^ ~h & f;
          t1 = g + s1 + ch + K[j + 1] + blocks2[j + 1];
          t2 = s0 + maj;
          g = c + t1 << 0;
          c = t1 + t2 << 0;
          s0 = (c >>> 2 | c << 30) ^ (c >>> 13 | c << 19) ^ (c >>> 22 | c << 10);
          s1 = (g >>> 6 | g << 26) ^ (g >>> 11 | g << 21) ^ (g >>> 25 | g << 7);
          cd = c & d;
          maj = cd ^ c & a ^ da;
          ch = g & h ^ ~g & e;
          t1 = f + s1 + ch + K[j + 2] + blocks2[j + 2];
          t2 = s0 + maj;
          f = b + t1 << 0;
          b = t1 + t2 << 0;
          s0 = (b >>> 2 | b << 30) ^ (b >>> 13 | b << 19) ^ (b >>> 22 | b << 10);
          s1 = (f >>> 6 | f << 26) ^ (f >>> 11 | f << 21) ^ (f >>> 25 | f << 7);
          bc = b & c;
          maj = bc ^ b & d ^ cd;
          ch = f & g ^ ~f & h;
          t1 = e + s1 + ch + K[j + 3] + blocks2[j + 3];
          t2 = s0 + maj;
          e = a + t1 << 0;
          a = t1 + t2 << 0;
          this.chromeBugWorkAround = true;
        }
        this.h0 = this.h0 + a << 0;
        this.h1 = this.h1 + b << 0;
        this.h2 = this.h2 + c << 0;
        this.h3 = this.h3 + d << 0;
        this.h4 = this.h4 + e << 0;
        this.h5 = this.h5 + f << 0;
        this.h6 = this.h6 + g << 0;
        this.h7 = this.h7 + h << 0;
      };
      Sha256.prototype.hex = function() {
        this.finalize();
        var h0 = this.h0, h1 = this.h1, h2 = this.h2, h3 = this.h3, h4 = this.h4, h5 = this.h5, h6 = this.h6, h7 = this.h7;
        var hex = HEX_CHARS[h0 >>> 28 & 15] + HEX_CHARS[h0 >>> 24 & 15] + HEX_CHARS[h0 >>> 20 & 15] + HEX_CHARS[h0 >>> 16 & 15] + HEX_CHARS[h0 >>> 12 & 15] + HEX_CHARS[h0 >>> 8 & 15] + HEX_CHARS[h0 >>> 4 & 15] + HEX_CHARS[h0 & 15] + HEX_CHARS[h1 >>> 28 & 15] + HEX_CHARS[h1 >>> 24 & 15] + HEX_CHARS[h1 >>> 20 & 15] + HEX_CHARS[h1 >>> 16 & 15] + HEX_CHARS[h1 >>> 12 & 15] + HEX_CHARS[h1 >>> 8 & 15] + HEX_CHARS[h1 >>> 4 & 15] + HEX_CHARS[h1 & 15] + HEX_CHARS[h2 >>> 28 & 15] + HEX_CHARS[h2 >>> 24 & 15] + HEX_CHARS[h2 >>> 20 & 15] + HEX_CHARS[h2 >>> 16 & 15] + HEX_CHARS[h2 >>> 12 & 15] + HEX_CHARS[h2 >>> 8 & 15] + HEX_CHARS[h2 >>> 4 & 15] + HEX_CHARS[h2 & 15] + HEX_CHARS[h3 >>> 28 & 15] + HEX_CHARS[h3 >>> 24 & 15] + HEX_CHARS[h3 >>> 20 & 15] + HEX_CHARS[h3 >>> 16 & 15] + HEX_CHARS[h3 >>> 12 & 15] + HEX_CHARS[h3 >>> 8 & 15] + HEX_CHARS[h3 >>> 4 & 15] + HEX_CHARS[h3 & 15] + HEX_CHARS[h4 >>> 28 & 15] + HEX_CHARS[h4 >>> 24 & 15] + HEX_CHARS[h4 >>> 20 & 15] + HEX_CHARS[h4 >>> 16 & 15] + HEX_CHARS[h4 >>> 12 & 15] + HEX_CHARS[h4 >>> 8 & 15] + HEX_CHARS[h4 >>> 4 & 15] + HEX_CHARS[h4 & 15] + HEX_CHARS[h5 >>> 28 & 15] + HEX_CHARS[h5 >>> 24 & 15] + HEX_CHARS[h5 >>> 20 & 15] + HEX_CHARS[h5 >>> 16 & 15] + HEX_CHARS[h5 >>> 12 & 15] + HEX_CHARS[h5 >>> 8 & 15] + HEX_CHARS[h5 >>> 4 & 15] + HEX_CHARS[h5 & 15] + HEX_CHARS[h6 >>> 28 & 15] + HEX_CHARS[h6 >>> 24 & 15] + HEX_CHARS[h6 >>> 20 & 15] + HEX_CHARS[h6 >>> 16 & 15] + HEX_CHARS[h6 >>> 12 & 15] + HEX_CHARS[h6 >>> 8 & 15] + HEX_CHARS[h6 >>> 4 & 15] + HEX_CHARS[h6 & 15];
        if (!this.is224) {
          hex += HEX_CHARS[h7 >>> 28 & 15] + HEX_CHARS[h7 >>> 24 & 15] + HEX_CHARS[h7 >>> 20 & 15] + HEX_CHARS[h7 >>> 16 & 15] + HEX_CHARS[h7 >>> 12 & 15] + HEX_CHARS[h7 >>> 8 & 15] + HEX_CHARS[h7 >>> 4 & 15] + HEX_CHARS[h7 & 15];
        }
        return hex;
      };
      Sha256.prototype.toString = Sha256.prototype.hex;
      Sha256.prototype.digest = function() {
        this.finalize();
        var h0 = this.h0, h1 = this.h1, h2 = this.h2, h3 = this.h3, h4 = this.h4, h5 = this.h5, h6 = this.h6, h7 = this.h7;
        var arr = [
          h0 >>> 24 & 255,
          h0 >>> 16 & 255,
          h0 >>> 8 & 255,
          h0 & 255,
          h1 >>> 24 & 255,
          h1 >>> 16 & 255,
          h1 >>> 8 & 255,
          h1 & 255,
          h2 >>> 24 & 255,
          h2 >>> 16 & 255,
          h2 >>> 8 & 255,
          h2 & 255,
          h3 >>> 24 & 255,
          h3 >>> 16 & 255,
          h3 >>> 8 & 255,
          h3 & 255,
          h4 >>> 24 & 255,
          h4 >>> 16 & 255,
          h4 >>> 8 & 255,
          h4 & 255,
          h5 >>> 24 & 255,
          h5 >>> 16 & 255,
          h5 >>> 8 & 255,
          h5 & 255,
          h6 >>> 24 & 255,
          h6 >>> 16 & 255,
          h6 >>> 8 & 255,
          h6 & 255
        ];
        if (!this.is224) {
          arr.push(h7 >>> 24 & 255, h7 >>> 16 & 255, h7 >>> 8 & 255, h7 & 255);
        }
        return arr;
      };
      Sha256.prototype.array = Sha256.prototype.digest;
      Sha256.prototype.arrayBuffer = function() {
        this.finalize();
        var buffer = new ArrayBuffer(this.is224 ? 28 : 32);
        var dataView = new DataView(buffer);
        dataView.setUint32(0, this.h0);
        dataView.setUint32(4, this.h1);
        dataView.setUint32(8, this.h2);
        dataView.setUint32(12, this.h3);
        dataView.setUint32(16, this.h4);
        dataView.setUint32(20, this.h5);
        dataView.setUint32(24, this.h6);
        if (!this.is224) {
          dataView.setUint32(28, this.h7);
        }
        return buffer;
      };
      function HmacSha256(key, is224, sharedMemory) {
        var i, result = formatMessage(key);
        key = result[0];
        if (result[1]) {
          var bytes = [], length = key.length, index = 0, code, code2;
          for (i = 0; i < length; ++i) {
            code = key.charCodeAt(i);
            if (code < 128) {
              bytes[index++] = code;
            } else if (code < 2048) {
              bytes[index++] = 192 | code >>> 6;
              bytes[index++] = 128 | code & 63;
            } else if (code < 55296 || code >= 57344) {
              bytes[index++] = 224 | code >>> 12;
              bytes[index++] = 128 | code >>> 6 & 63;
              bytes[index++] = 128 | code & 63;
            } else if (code < 56320 && (code2 = key.charCodeAt(i + 1)) >= 56320 && code2 < 57344) {
              ++i;
              code = 65536 + ((code & 1023) << 10 | code2 & 1023);
              bytes[index++] = 240 | code >>> 18;
              bytes[index++] = 128 | code >>> 12 & 63;
              bytes[index++] = 128 | code >>> 6 & 63;
              bytes[index++] = 128 | code & 63;
            } else {
              bytes[index++] = 239;
              bytes[index++] = 191;
              bytes[index++] = 189;
            }
          }
          key = bytes;
        }
        if (key.length > 64) {
          key = new Sha256(is224, true).update(key).array();
        }
        var oKeyPad = [], iKeyPad = [];
        for (i = 0; i < 64; ++i) {
          var b = key[i] || 0;
          oKeyPad[i] = 92 ^ b;
          iKeyPad[i] = 54 ^ b;
        }
        Sha256.call(this, is224, sharedMemory);
        this.update(iKeyPad);
        this.oKeyPad = oKeyPad;
        this.inner = true;
        this.sharedMemory = sharedMemory;
      }
      HmacSha256.prototype = new Sha256();
      HmacSha256.prototype.finalize = function() {
        Sha256.prototype.finalize.call(this);
        if (this.inner) {
          this.inner = false;
          var innerHash = this.array();
          Sha256.call(this, this.is224, this.sharedMemory);
          this.update(this.oKeyPad);
          this.update(innerHash);
          Sha256.prototype.finalize.call(this);
        }
      };
      var sha256 = createMethod();
      var sha224 = createMethod(true);
      sha256.sha256 = sha256;
      sha256.sha224 = sha224;
      sha256.hmac = createHmacMethod();
      sha224.hmac = createHmacMethod(true);
      module.exports = sha256;
    }
  });

  // shims/crypto.js
  var require_crypto = __commonJS({
    "shims/crypto.js"(exports, module) {
      "use strict";
      init_inject();
      var jsSha256 = require_sha256();
      var native2 = require_native();
      function randomBytes(n) {
        var len = Number(n) || 0;
        var out = import_buffer.Buffer.alloc(len);
        var g = typeof globalThis !== "undefined" && globalThis.crypto;
        if (g && typeof g.getRandomValues === "function") {
          var view = new Uint8Array(len);
          var step = 65536;
          for (var i = 0; i < len; i += step) {
            g.getRandomValues(view.subarray(i, Math.min(len, i + step)));
          }
          for (var j = 0; j < len; j++) out[j] = view[j];
          return out;
        }
        for (var k = 0; k < len; k++) out[k] = Math.floor(Math.random() * 256) & 255;
        return out;
      }
      function randomUUID() {
        var b = randomBytes(16);
        b[6] = b[6] & 15 | 64;
        b[8] = b[8] & 63 | 128;
        var hex = b.toString("hex");
        return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
      }
      function createHash(alg) {
        if (!/^sha-?256$/i.test(String(alg || "").replace("-", ""))) throw new Error("仅支持 sha256");
        var parts = [];
        return {
          update: function(data) {
            if (import_buffer.Buffer.isBuffer(data)) parts.push(data);
            else if (data instanceof Uint8Array) parts.push(import_buffer.Buffer.from(data));
            else parts.push(import_buffer.Buffer.from(String(data == null ? "" : data), "utf8"));
            return this;
          },
          digest: function(enc) {
            var all = import_buffer.Buffer.concat(parts);
            var hex = jsSha256(new Uint8Array(all));
            if (enc === "hex" || !enc) return hex;
            return import_buffer.Buffer.from(hex, "hex");
          }
        };
      }
      module.exports = { randomUUID, randomBytes, createHash };
    }
  });

  // vendor-lib/store.js
  var require_store = __commonJS({
    "vendor-lib/store.js"(exports, module) {
      "use strict";
      init_inject();
      var fs2 = require_fs();
      var path2 = require_path();
      var crypto2 = require_crypto();
      function ensureDir(dir) {
        fs2.mkdirSync(dir, { recursive: true });
      }
      function readJson(file, fallback) {
        try {
          return JSON.parse(fs2.readFileSync(file, "utf8"));
        } catch {
          return fallback;
        }
      }
      function writeJsonAtomic(file, data) {
        const tmp = file + ".tmp";
        fs2.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
        fs2.renameSync(tmp, file);
      }
      var Collection = class {
        constructor(file) {
          this.file = file;
        }
        all() {
          const v = readJson(this.file, []);
          return Array.isArray(v) ? v : [];
        }
        _write(list) {
          writeJsonAtomic(this.file, list);
        }
        find(id) {
          return this.all().find((x) => x.id === id) || null;
        }
        add(item) {
          const list = this.all();
          list.push(item);
          this._write(list);
          return item;
        }
        update(id, patch) {
          const list = this.all();
          const i = list.findIndex((x) => x.id === id);
          if (i < 0) return null;
          list[i] = { ...list[i], ...patch, id };
          this._write(list);
          return list[i];
        }
        remove(id) {
          const list = this.all();
          const next = list.filter((x) => x.id !== id);
          if (next.length !== list.length) this._write(next);
          return next.length !== list.length;
        }
        replace(list) {
          this._write(Array.isArray(list) ? list : []);
        }
      };
      var SettingsStore = class {
        constructor(file, defaults) {
          this.file = file;
          this.defaults = defaults;
        }
        get() {
          const stored = readJson(this.file, {});
          return {
            ...this.defaults,
            ...stored,
            modelRoles: { ...this.defaults.modelRoles, ...stored && stored.modelRoles },
            transcribe: { ...this.defaults.transcribe, ...stored && stored.transcribe },
            semantic: { ...this.defaults.semantic, ...stored && stored.semantic },
            ocr: { ...this.defaults.ocr, ...stored && stored.ocr }
          };
        }
        set(patch) {
          const next = this.get();
          const p = patch || {};
          for (const k of Object.keys(p)) {
            if (k === "modelRoles" && p.modelRoles && typeof p.modelRoles === "object") {
              next.modelRoles = { ...next.modelRoles, ...p.modelRoles };
            } else if (["transcribe", "semantic", "ocr"].includes(k) && p[k] && typeof p[k] === "object") {
              next[k] = { ...next[k], ...p[k] };
            } else {
              next[k] = p[k];
            }
          }
          writeJsonAtomic(this.file, next);
          return next;
        }
        replace(obj) {
          const o = { ...obj || {} };
          o.modelRoles = { ...this.defaults.modelRoles, ...obj && obj.modelRoles || {} };
          o.transcribe = { ...this.defaults.transcribe, ...obj && obj.transcribe || {} };
          o.semantic = { ...this.defaults.semantic, ...obj && obj.semantic || {} };
          o.ocr = { ...this.defaults.ocr, ...obj && obj.ocr || {} };
          writeJsonAtomic(this.file, { ...this.defaults, ...o });
        }
      };
      var ObjectStore = class {
        constructor(file) {
          this.file = file;
        }
        get() {
          const v = readJson(this.file, {});
          return v && typeof v === "object" && !Array.isArray(v) ? v : {};
        }
        set(obj) {
          writeJsonAtomic(this.file, obj || {});
        }
      };
      var DEFAULT_SETTINGS = {
        userName: "",
        assistantName: "阿秘",
        // v1.4.7：秘书头像（预设 id 或 custom + 相册裁切后的 256px JPEG data URL；随 settings.json 进入导出备份）
        assistantAvatar: "seal",
        assistantAvatarData: "",
        shortcut: "CommandOrControl+Shift+Space",
        autoLaunch: true,
        remindBefore: 15,
        briefTime: "08:30",
        autoMemory: true,
        // v1.5.0：消息发送时间戳（设置 → 通用）。关闭时不占位；开启后按 A/B 阈值与首条/跨天必显规则计算
        msgTimeShow: false,
        msgTimeHideMin: 1,
        // A 短间隔隐藏阈值：0–10 分钟，0=不隐藏
        msgTimeForceMin: 5,
        // B 强制显示上限：1–60 分钟，必须大于 A
        // v1.7.0：腾讯会议个人会议号（10 位数字；普通设置项，随 settings.json 进入导出备份）
        tencentPersonalMeeting: "",
        modelRoles: { chat: null, fast: null, smart: null },
        transcribe: { providerId: "", model: "whisper-1" },
        // v1.3.0：语义检索（OpenAI 兼容 /embeddings；留空 providerId 即不启用）
        semantic: { providerId: "", model: "", threshold: 0.35 },
        // v1.3.0：图片识别兜底策略：auto=对话模型视觉优先，失败自动用本机离线 OCR；vision=仅视觉；system=仅本机 OCR
        // v1.9.0：本机 OCR 语言：auto=多语言自动判断；zh=简体中文（含英文）；ja=日语；ko=韩语；deva=天城文 / 印地语等
        ocr: { mode: "auto", lang: "auto" }
      };
      function createDb2(dataDir) {
        ensureDir(dataDir);
        const chatsDir = path2.join(dataDir, "chats");
        ensureDir(chatsDir);
        const db2 = {
          dir: dataDir,
          chatsDir,
          settings: new SettingsStore(path2.join(dataDir, "settings.json"), DEFAULT_SETTINGS),
          providers: new Collection(path2.join(dataDir, "providers.json")),
          schedules: new Collection(path2.join(dataDir, "schedules.json")),
          todos: new Collection(path2.join(dataDir, "todos.json")),
          docs: new Collection(path2.join(dataDir, "docs.json")),
          meetings: new Collection(path2.join(dataDir, "meetings.json")),
          memories: new Collection(path2.join(dataDir, "memories.json")),
          contacts: new Collection(path2.join(dataDir, "contacts.json")),
          conversations: new Collection(path2.join(dataDir, "conversations.json")),
          fired: new ObjectStore(path2.join(dataDir, "fired.json")),
          snoozed: new ObjectStore(path2.join(dataDir, "snoozed.json"))
        };
        db2.newId = (prefix) => `${prefix}_${crypto2.randomUUID().slice(0, 8)}`;
        db2.chatPath = (id) => path2.join(chatsDir, `${id}.json`);
        db2.listConversations = () => db2.conversations.all().slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
        db2.getConversation = (id) => readJson(db2.chatPath(id), null);
        db2.saveConversation = (convo) => {
          if (!convo || !convo.id) return null;
          convo.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          writeJsonAtomic(db2.chatPath(convo.id), convo);
          const list = db2.conversations.all();
          const i = list.findIndex((x) => x.id === convo.id);
          const meta = {
            id: convo.id,
            title: convo.title || "新对话",
            createdAt: convo.createdAt,
            updatedAt: convo.updatedAt,
            count: (convo.messages || []).length
          };
          if (i < 0) list.push(meta);
          else list[i] = { ...list[i], ...meta };
          db2.conversations.replace(list);
          return meta;
        };
        db2.deleteConversation = (id) => {
          try {
            fs2.rmSync(db2.chatPath(id), { force: true });
          } catch {
          }
          db2.conversations.replace(db2.conversations.all().filter((x) => x.id !== id));
        };
        return db2;
      }
      module.exports = { createDb: createDb2, DEFAULT_SETTINGS, readJson, writeJsonAtomic };
    }
  });

  // shims/electron.js
  var require_electron = __commonJS({
    "shims/electron.js"(exports, module) {
      "use strict";
      init_inject();
      var native2 = require_native();
      var safeStorage = {
        isEncryptionAvailable: function() {
          return true;
        },
        encryptString: function(plain) {
          var enc = native2.secretEnc(String(plain == null ? "" : plain));
          return import_buffer.Buffer.from(enc, "utf8");
        },
        decryptString: function(buf) {
          var enc = import_buffer.Buffer.isBuffer(buf) ? buf.toString("utf8") : String(buf);
          return native2.secretDec(enc);
        }
      };
      module.exports = { safeStorage };
    }
  });

  // vendor-lib/secrets.js
  var require_secrets = __commonJS({
    "vendor-lib/secrets.js"(exports, module) {
      "use strict";
      init_inject();
      var { safeStorage } = require_electron();
      function encryptSecret2(plain) {
        if (!plain) return "";
        try {
          if (safeStorage.isEncryptionAvailable()) {
            return "enc:" + safeStorage.encryptString(String(plain)).toString("base64");
          }
        } catch {
        }
        return "b64:" + import_buffer.Buffer.from(String(plain), "utf8").toString("base64");
      }
      function decryptSecret2(stored) {
        if (!stored) return "";
        try {
          if (stored.startsWith("enc:")) {
            return safeStorage.decryptString(import_buffer.Buffer.from(stored.slice(4), "base64"));
          }
          if (stored.startsWith("b64:")) {
            return import_buffer.Buffer.from(stored.slice(4), "base64").toString("utf8");
          }
          return stored;
        } catch {
          return "";
        }
      }
      module.exports = { encryptSecret: encryptSecret2, decryptSecret: decryptSecret2 };
    }
  });

  // vendor-lib/presets.js
  var require_presets = __commonJS({
    "vendor-lib/presets.js"(exports, module) {
      "use strict";
      init_inject();
      var FREE_PRESETS2 = [
        {
          id: "zhipu",
          name: "智谱 GLM",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://open.bigmodel.cn/api/paas/v4",
          hint: "glm-4.7-flash 长期免费，粘贴 Key 即用",
          freeNote: "glm-4.7-flash 免费",
          freeModels: ["glm-4.7-flash"],
          signup: "https://open.bigmodel.cn",
          docs: "https://docs.bigmodel.cn/cn/guide/models/free/glm-4.7-flash"
        },
        {
          id: "agnes",
          name: "Agnes AI",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://api.agnes-ai.cn/v1",
          hint: "agnes-3.0-flash 当前免费；国际站 apihub.agnes-ai.com/v1",
          freeNote: "agnes-3.0-flash 当前免费",
          freeModels: ["agnes-3.0-flash"],
          signup: "https://platform.agnes-ai.cn",
          docs: "https://wiki.agnes-ai.cn/zh-Hans/docs/pricing"
        },
        {
          id: "siliconflow",
          name: "硅基流动",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://api.siliconflow.cn/v1",
          hint: "部分开源模型标「免费」，如 DeepSeek-R1 蒸馏版、Qwen2.5-7B",
          freeNote: "多款开源模型免费",
          freeModels: ["deepseek-ai/DeepSeek-R1-0528-Qwen3-8B", "Qwen/Qwen2.5-7B-Instruct"],
          signup: "https://cloud.siliconflow.cn",
          docs: "https://docs.siliconflow.com/quickstart/models"
        },
        {
          id: "modelscope",
          name: "魔搭 ModelScope",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://api-inference.modelscope.cn/v1",
          hint: "每天领魔粒免费推理；Key 填访问令牌（ms- 开头）",
          freeNote: "每日魔粒免费推理",
          freeModels: [],
          signup: "https://modelscope.cn",
          docs: "https://modelscope.cn"
        },
        {
          id: "qianfan",
          name: "百度千帆 · 文心",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://qianfan.baidubce.com/v2",
          hint: "ERNIE Speed / Lite 系列长期免费（需实名）",
          freeNote: "ERNIE Speed / Lite 免费",
          freeModels: [],
          signup: "https://console.bce.baidu.com/qianfan",
          docs: "https://cloud.baidu.com"
        },
        {
          id: "spark",
          name: "讯飞星火 Lite",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://spark-api-open.xf-yun.com/v1",
          hint: "Lite 免费；Key 填控制台的 APIPassword",
          freeNote: "Spark Lite 免费",
          freeModels: ["lite"],
          signup: "https://console.xfyun.cn",
          docs: "https://www.xfyun.cn"
        },
        {
          id: "openrouter",
          name: "OpenRouter",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://openrouter.ai/api/v1",
          hint: "免费模型以 :free 结尾，openrouter/free 自动路由",
          freeNote: ":free 模型免费（限速）",
          freeModels: ["openrouter/free"],
          signup: "https://openrouter.ai",
          docs: "https://openrouter.ai/collections/free-models"
        },
        {
          id: "gemini",
          name: "Google Gemini",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
          hint: "AI Studio 免费档（有速率限制，国内网络需自备访问条件）",
          freeNote: "AI Studio 免费档",
          freeModels: [],
          signup: "https://aistudio.google.com",
          docs: "https://ai.google.dev/gemini-api/docs/openai"
        },
        {
          id: "groq",
          name: "Groq",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://api.groq.com/openai/v1",
          hint: "免费档含 gpt-oss-120b / gpt-oss-20b（每日限额）",
          freeNote: "gpt-oss 系列免费档",
          freeModels: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
          signup: "https://console.groq.com/keys",
          docs: "https://console.groq.com/docs/rate-limits"
        },
        {
          id: "nvidia",
          name: "NVIDIA NIM",
          badge: "免费",
          protocol: "openai",
          baseUrl: "https://integrate.api.nvidia.com/v1",
          hint: "官方称全部模型有免费试用额度，需注册并获取 Key（实测以官网为准）",
          freeNote: "开发者免费试用额度",
          freeModels: [],
          signup: "https://build.nvidia.com/settings/api-keys",
          docs: "https://build.nvidia.com"
        }
      ];
      var OTHER_PRESETS2 = [
        // ---- 常用（默认展开）----
        {
          id: "deepseek",
          name: "DeepSeek",
          common: true,
          protocol: "openai",
          baseUrl: "https://api.deepseek.com/v1",
          hint: "常用模型：deepseek-chat、deepseek-reasoner",
          docs: "https://platform.deepseek.com"
        },
        {
          id: "doubao",
          name: "豆包 · 火山方舟",
          common: true,
          protocol: "openai",
          baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
          hint: "模型名填方舟控制台的模型 ID / 接入点 ID（如 doubao-seed-…）",
          docs: "https://ark.volcengine.com"
        },
        {
          id: "qwen",
          name: "通义千问 · 阿里百炼",
          common: true,
          protocol: "openai",
          baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
          hint: "旧共享域名或 2026 业务空间专属域名均可，详见使用说明",
          docs: "https://bailian.console.aliyun.com"
        },
        {
          id: "kimi",
          name: "Kimi · 月之暗面",
          common: true,
          protocol: "openai",
          baseUrl: "https://api.moonshot.cn/v1",
          hint: "常用模型：kimi-k2、moonshot-v1 系列",
          docs: "https://platform.moonshot.cn"
        },
        {
          id: "openai",
          name: "OpenAI",
          common: true,
          protocol: "openai",
          baseUrl: "https://api.openai.com/v1",
          hint: "GPT 系列模型，模型名以控制台为准；国内网络需自备访问条件",
          docs: "https://platform.openai.com"
        },
        {
          id: "claude",
          name: "Anthropic Claude",
          common: true,
          protocol: "anthropic",
          baseUrl: "https://api.anthropic.com",
          hint: "走原生 Messages 协议（非 OpenAI 兼容）",
          docs: "https://platform.claude.com"
        },
        {
          id: "custom",
          name: "自定义（OpenAI 兼容）",
          common: true,
          protocol: "openai",
          baseUrl: "",
          hint: "填写任意 OpenAI Chat Completions 兼容接口（含 /v1）",
          docs: ""
        },
        // ---- 更多（默认折叠，可搜索 / 展开）----
        {
          id: "tokenhub",
          name: "腾讯云 TokenHub（混元等）",
          protocol: "openai",
          baseUrl: "https://tokenhub.tencentmaas.com/v1",
          hint: "聚合混元、DeepSeek、GLM、Kimi 等；广州地域接入点，国际站 tokenhub-intl.tencentmaas.com",
          docs: "https://cloud.tencent.com/document/product/1823/130058"
        },
        {
          id: "minimax",
          name: "MiniMax",
          protocol: "openai",
          baseUrl: "https://api.minimax.cn/v1",
          hint: "常用模型 MiniMax-M3 / M2.7 等；国际站 api.minimax.io/v1",
          docs: "https://platform.minimaxi.com"
        },
        {
          id: "stepfun",
          name: "阶跃星辰 StepFun",
          protocol: "openai",
          baseUrl: "https://api.stepfun.com/v1",
          hint: "常用模型 step-5、step-3.5-flash 等；国际站 api.stepfun.ai/v1",
          docs: "https://platform.stepfun.com"
        },
        {
          id: "sensenova",
          name: "商汤日日新",
          protocol: "openai",
          baseUrl: "https://token.sensenova.cn/v1",
          hint: "Token Plan 接入点；模型名如 sensenova-6.x-flash 等，以控制台为准",
          docs: "https://platform.sensenova.cn"
        },
        {
          id: "baichuan",
          name: "百川智能",
          protocol: "openai",
          baseUrl: "https://api.baichuan-ai.com/v1",
          hint: "常用模型 Baichuan-M3、Baichuan4-Turbo 等",
          docs: "https://platform.baichuan-ai.com"
        },
        {
          id: "yi",
          name: "零一万物",
          protocol: "openai",
          baseUrl: "https://api.lingyiwanwu.com/v1",
          hint: "常用模型 yi-lightning",
          docs: "https://platform.lingyiwanwu.com"
        },
        {
          id: "xai",
          name: "xAI Grok",
          protocol: "openai",
          baseUrl: "https://api.x.ai/v1",
          hint: "Grok 系列模型（以官网为准）；国内网络需自备访问条件",
          docs: "https://console.x.ai"
        },
        {
          id: "mistral",
          name: "Mistral",
          protocol: "openai",
          baseUrl: "https://api.mistral.ai/v1",
          hint: "常用模型 mistral-large / mistral-small 系列",
          docs: "https://console.mistral.ai"
        },
        {
          id: "cohere",
          name: "Cohere",
          protocol: "openai",
          baseUrl: "https://api.cohere.ai/compatibility/v1",
          hint: "走官方 OpenAI 兼容端点；常用模型 command 系列",
          docs: "https://dashboard.cohere.com"
        },
        {
          id: "cerebras",
          name: "Cerebras",
          protocol: "openai",
          baseUrl: "https://api.cerebras.ai/v1",
          hint: "高速开源模型托管：gpt-oss-120b、Qwen 系列等",
          docs: "https://cloud.cerebras.ai"
        }
      ];
      var LOCAL_PRESETS2 = [
        {
          id: "ollama",
          name: "Ollama（本机）",
          badge: "离线",
          protocol: "openai",
          baseUrl: "http://127.0.0.1:11434/v1",
          hint: "默认端口 11434；无 Key，表单已替你填好占位",
          freeNote: "装完 Ollama 并拉取模型后即可用",
          download: "https://ollama.com/download",
          library: "https://ollama.com/library"
        },
        {
          id: "lmstudio",
          name: "LM Studio（本机）",
          badge: "离线",
          protocol: "openai",
          baseUrl: "http://127.0.0.1:1234/v1",
          hint: "默认端口 1234；需在 LM Studio 里开启 Local Server",
          freeNote: "图形界面下载并运行 GGUF 模型",
          download: "https://lmstudio.ai",
          library: "https://lmstudio.ai"
        },
        {
          id: "llamacpp",
          name: "llama.cpp（本机）",
          badge: "离线",
          protocol: "openai",
          baseUrl: "http://127.0.0.1:8080/v1",
          hint: "先运行 llama-server（默认端口 8080），适合加载 GGUF 模型",
          freeNote: "进阶玩家，直接用 GGUF 文件",
          download: "https://github.com/ggml-org/llama.cpp",
          library: "https://huggingface.co/models?library=gguf"
        }
      ];
      var OFFLINE_GUIDE2 = {
        intro: "阿秘不内置离线模型（模型动辄数 GB，内置会拖慢更新）。想断网也能用：自己装一个本机推理引擎并下载模型，再回来点一下就能接入。",
        steps: [
          "① 装引擎：Ollama 最简单（装完即用）；LM Studio 有图形界面；llama.cpp 适合直接加载 GGUF 文件",
          "② 下模型：推荐中文能力好的 7B–14B 量化版（如 Qwen、DeepSeek-R1 蒸馏、GLM 系列），显存越充足可选越大",
          "③ 回这里点「检测本机离线服务」，识别到引擎后一键接入并自动分配模型档位"
        ],
        links: [
          { id: "ollama-dl", name: "Ollama 下载", desc: "Windows / macOS / Linux 安装包", url: "https://ollama.com/download" },
          { id: "ollama-lib", name: "Ollama 模型库", desc: "一条命令拉取，如 ollama pull qwen3:8b", url: "https://ollama.com/library" },
          { id: "lmstudio", name: "LM Studio", desc: "图形化下载、运行 GGUF 模型", url: "https://lmstudio.ai" },
          { id: "llamacpp", name: "llama.cpp", desc: "llama-server 默认端口 8080", url: "https://github.com/ggml-org/llama.cpp" },
          { id: "modelscope", name: "魔搭 ModelScope", desc: "国内直连，站内搜索 GGUF 量化模型", url: "https://modelscope.cn/models" },
          { id: "hf-gguf", name: "Hugging Face（GGUF）", desc: "GGUF 量化模型集合", url: "https://huggingface.co/models?library=gguf" }
        ]
      };
      var PROVIDER_PRESETS = [...FREE_PRESETS2, ...OTHER_PRESETS2, ...LOCAL_PRESETS2];
      function findPreset(id) {
        return PROVIDER_PRESETS.find((p) => p.id === id) || null;
      }
      module.exports = {
        FREE_PRESETS: FREE_PRESETS2,
        OTHER_PRESETS: OTHER_PRESETS2,
        LOCAL_PRESETS: LOCAL_PRESETS2,
        OFFLINE_GUIDE: OFFLINE_GUIDE2,
        PROVIDER_PRESETS,
        findPreset
      };
    }
  });

  // vendor-lib/modelcap.js
  var require_modelcap = __commonJS({
    "vendor-lib/modelcap.js"(exports, module) {
      "use strict";
      init_inject();
      var fs2 = require_fs();
      var path2 = require_path();
      var presets = require_presets();
      var OVERRIDE_FILE = "model-profiles.local.json";
      var REMOTE_FILE = "model-profiles.remote.json";
      var BUILTIN_PATH = path2.join("/lib", "..", "assets", "model-profiles.json");
      var DIM_KEYS = ["writing", "following", "reasoning", "longContext", "tool", "speed", "cost"];
      var DIMENSIONS = {
        writing: "中文写作与文书",
        following: "指令遵循与结构化输出",
        reasoning: "推理与分析",
        longContext: "长上下文",
        tool: "工具调用与稳定性",
        speed: "速度",
        cost: "成本（越高越省）"
      };
      var ROLE_KEYS = ["smart", "fast", "chat"];
      var ROLE_NAMES = { chat: "默认对话", fast: "轻量", smart: "高质量" };
      var ROLE_FOCUS = {
        chat: "中文写作 23% · 指令遵循 20% · 推理分析 27% · 长上下文 5% · 工具 5% · 速度 5% · 成本 15%",
        fast: "指令遵循 45% · 速度 25% · 成本 20% · 工具 5% · 写作 5%",
        smart: "中文写作 40% · 指令遵循 20% · 长上下文 15% · 推理分析 15% · 工具 5% · 成本 5%"
      };
      var ROLE_WEIGHTS = {
        chat: { writing: 23, following: 20, reasoning: 27, longContext: 5, tool: 5, speed: 5, cost: 15 },
        fast: { writing: 5, following: 45, reasoning: 0, longContext: 0, tool: 5, speed: 25, cost: 20 },
        smart: { writing: 40, following: 20, reasoning: 15, longContext: 15, tool: 5, speed: 0, cost: 5 }
      };
      var NEUTRAL_CAP = { writing: 3, following: 3.3, reasoning: 3, longContext: 3, tool: 2.8, speed: 3.5, cost: 3 };
      var NON_CHAT_RE = /(embed|rerank|whisper|tts|asr|ocr|audio|speech|moderation|guard|transcrib|dall[-_ ]?e|flux|sdxl|stable[-_ ]?diffusion|midjourney|imagen|recraft|sora|veo|seedance|kling|cogvideo|wanx|wan2\.|image[-_ ]?gen|video[-_ ]?gen)/i;
      var LOCAL_URL_RE = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/i;
      var PRESET_META = null;
      function presetMeta() {
        if (PRESET_META) return PRESET_META;
        const map = /* @__PURE__ */ new Map();
        const add = (list, group) => {
          (list || []).forEach((p) => map.set(p.id, { ...p, group }));
        };
        add(presets.FREE_PRESETS, "free");
        add(presets.OTHER_PRESETS, "other");
        add(presets.LOCAL_PRESETS, "local");
        PRESET_META = map;
        return map;
      }
      function getPreset(provider) {
        if (!provider) return null;
        const map = presetMeta();
        if (provider.presetId && map.has(provider.presetId)) return map.get(provider.presetId);
        const base = String(provider.baseUrl || "").replace(/\/+$/, "").toLowerCase();
        if (base) {
          for (const p of map.values()) {
            if (String(p.baseUrl || "").replace(/\/+$/, "").toLowerCase() === base) return p;
          }
        }
        return null;
      }
      function clampCap(v, fallback) {
        const n = Number(v);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(1, Math.min(5, Math.round(n * 10) / 10));
      }
      function normalizeCap(partial, base) {
        const b = base || {};
        const out = {};
        for (const k of DIM_KEYS) out[k] = clampCap(partial && partial[k] !== void 0 ? partial[k] : b[k], b[k] !== void 0 ? b[k] : 3);
        return out;
      }
      function compareAsOf(a, b) {
        const x = String(a || "");
        const y = String(b || "");
        if (x === y) return 0;
        return x < y ? -1 : 1;
      }
      function validateSnapshotObject(raw) {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
          return { ok: false, error: "快照顶层必须是 JSON 对象", errors: ["快照顶层必须是 JSON 对象"] };
        }
        const errors = [];
        if (Number(raw.schema) !== 1) errors.push("schema 必须为 1");
        const asOf = typeof raw.asOf === "string" ? raw.asOf : "";
        const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(asOf) && !Number.isNaN(Date.parse(asOf + "T00:00:00Z")) && (/* @__PURE__ */ new Date(asOf + "T00:00:00Z")).toISOString().slice(0, 10) === asOf;
        if (!dateOk) errors.push("asOf 必须是有效的 YYYY-MM-DD 日期");
        if (!Array.isArray(raw.profiles) || raw.profiles.length === 0) {
          errors.push("profiles 必须是非空数组");
        } else if (raw.profiles.length > 2e3) {
          errors.push("profiles 数量超出上限（2000）");
        } else {
          const ids = /* @__PURE__ */ new Set();
          for (let i = 0; i < raw.profiles.length; i += 1) {
            if (errors.length >= 12) break;
            const p = raw.profiles[i];
            const tag = `profiles[${i}]`;
            if (!p || typeof p !== "object" || Array.isArray(p)) {
              errors.push(`${tag} 必须是对象`);
              continue;
            }
            const id = typeof p.id === "string" ? p.id.trim() : "";
            if (!id) errors.push(`${tag} 缺少 id`);
            else if (ids.has(id)) errors.push(`画像 id 重复：${id}`);
            else ids.add(id);
            const pats = Array.isArray(p.match) ? p.match : typeof p.match === "string" ? [p.match] : [];
            if (!pats.length) errors.push(`画像 ${id || tag} 缺少 match`);
            else {
              for (const src of pats) {
                if (typeof src !== "string" || !src.trim()) {
                  errors.push(`画像 ${id || tag} 的 match 含空值`);
                  continue;
                }
                try {
                  new RegExp(src, "i");
                } catch {
                  errors.push(`画像 ${id || tag} 的正则无效：${String(src).slice(0, 60)}`);
                }
              }
            }
            if (!p.cap || typeof p.cap !== "object" || Array.isArray(p.cap)) {
              errors.push(`画像 ${id || tag} 缺少 cap`);
            } else {
              for (const k of DIM_KEYS) {
                const n = p.cap[k];
                if (typeof n !== "number" || !Number.isFinite(n) || n < 1 || n > 5) {
                  errors.push(`画像 ${id || tag} 的 ${k} 必须是 1–5 的数字`);
                }
              }
            }
            if (!["high", "medium", "low"].includes(p.confidence)) errors.push(`画像 ${id || tag} 的 confidence 无效`);
            if (typeof p.label !== "string" || !p.label.trim()) errors.push(`画像 ${id || tag} 缺少 label`);
          }
        }
        if (errors.length) {
          return { ok: false, error: errors.slice(0, 3).join("；"), errors };
        }
        return { ok: true, error: null, errors: [] };
      }
      function compileProfiles(list, origin, fallbackAsOf, errors) {
        const out = [];
        for (const raw of Array.isArray(list) ? list : []) {
          if (!raw || typeof raw !== "object") continue;
          const patterns = Array.isArray(raw.match) ? raw.match : typeof raw.match === "string" ? [raw.match] : [];
          const regexes = [];
          for (const src of patterns) {
            try {
              regexes.push(new RegExp(String(src), "i"));
            } catch (err) {
              if (errors) errors.push(`正则无效（${raw.id || "未命名"}）：${src}`);
            }
          }
          if (!regexes.length) continue;
          const id = String(raw.id || "").trim();
          if (!id) continue;
          const cap = normalizeCap(raw.cap, origin === "override" ? NEUTRAL_CAP : null);
          const conf = ["high", "medium", "low"].includes(raw.confidence) ? raw.confidence : "low";
          out.push({
            id,
            regexes,
            patterns,
            vendor: String(raw.vendor || (origin === "override" ? "自定义" : "")).slice(0, 40) || "未知",
            label: String(raw.label || id).slice(0, 80),
            cap,
            confidence: conf,
            basis: String(raw.basis || "").slice(0, 400),
            sourceNote: String(raw.sourceNote || (origin === "override" ? "本地覆盖表" : "")).slice(0, 120),
            sources: Array.isArray(raw.sources) ? raw.sources.filter((x) => typeof x === "string" && x.trim()).slice(0, 6) : [],
            asOf: String(raw.asOf || fallbackAsOf || "").slice(0, 20),
            origin
          });
        }
        return out;
      }
      function loadCatalog(dataDir, opts = {}) {
        const builtinPath = opts.builtinPath || BUILTIN_PATH;
        const builtinSnapshot = JSON.parse(fs2.readFileSync(builtinPath, "utf8"));
        const builtinErrors = [];
        const builtinProfiles = compileProfiles(builtinSnapshot.profiles, "builtin", builtinSnapshot.asOf, builtinErrors);
        const remoteFile = dataDir ? path2.join(dataDir, REMOTE_FILE) : null;
        const remoteInfo = {
          file: remoteFile,
          exists: false,
          loaded: false,
          applied: false,
          error: null,
          asOf: null,
          profileCount: 0,
          fetchedAt: null,
          sourceName: null,
          sourceUrl: null,
          sha256: null,
          bytes: null
        };
        let remoteSnapshot = null;
        let remoteProfiles = [];
        const remoteErrors = [];
        if (remoteFile && fs2.existsSync(remoteFile)) {
          remoteInfo.exists = true;
          try {
            const raw = JSON.parse(fs2.readFileSync(remoteFile, "utf8"));
            const check = validateSnapshotObject(raw);
            if (!check.ok) throw new Error(check.error);
            remoteSnapshot = raw;
            remoteInfo.asOf = raw.asOf;
            const meta = raw._meta && typeof raw._meta === "object" && !Array.isArray(raw._meta) ? raw._meta : {};
            remoteInfo.fetchedAt = typeof meta.fetchedAt === "string" ? meta.fetchedAt.slice(0, 40) : null;
            remoteInfo.sourceName = typeof meta.sourceName === "string" ? meta.sourceName.slice(0, 40) : null;
            remoteInfo.sourceUrl = typeof meta.sourceUrl === "string" ? meta.sourceUrl.slice(0, 300) : null;
            remoteInfo.sha256 = typeof meta.sha256 === "string" ? meta.sha256.slice(0, 64) : null;
            remoteInfo.bytes = Number.isFinite(Number(meta.bytes)) ? Number(meta.bytes) : null;
            remoteProfiles = compileProfiles(raw.profiles, "remote", raw.asOf, remoteErrors);
            if (remoteErrors.length) throw new Error(remoteErrors.slice(0, 3).join("；"));
            remoteInfo.profileCount = remoteProfiles.length;
            remoteInfo.loaded = true;
          } catch (err) {
            remoteInfo.loaded = false;
            remoteInfo.error = String(err && err.message || err).slice(0, 200);
            remoteSnapshot = null;
            remoteProfiles = [];
          }
        }
        if (remoteInfo.loaded && remoteInfo.asOf && compareAsOf(remoteInfo.asOf, builtinSnapshot.asOf) >= 0) {
          remoteInfo.applied = true;
        }
        const activeSource = remoteInfo.applied ? "remote" : "builtin";
        const activeSnapshot = remoteInfo.applied ? remoteSnapshot : builtinSnapshot;
        const activeProfiles = remoteInfo.applied ? remoteProfiles : builtinProfiles;
        const overrideFile = dataDir ? path2.join(dataDir, OVERRIDE_FILE) : null;
        const overrideInfo = {
          file: overrideFile,
          exists: false,
          loaded: false,
          error: null,
          asOf: null,
          profileCount: 0,
          overrideCount: 0
        };
        let localProfiles = [];
        let overridesById = {};
        const overrideErrors = [];
        if (overrideFile && fs2.existsSync(overrideFile)) {
          overrideInfo.exists = true;
          try {
            const raw = JSON.parse(fs2.readFileSync(overrideFile, "utf8"));
            if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("JSON 顶层必须是对象");
            overrideInfo.asOf = raw.asOf ? String(raw.asOf).slice(0, 20) : activeSnapshot.asOf;
            localProfiles = compileProfiles(raw.profiles, "override", overrideInfo.asOf, overrideErrors);
            if (raw.overrides && typeof raw.overrides === "object" && !Array.isArray(raw.overrides)) {
              for (const id of Object.keys(raw.overrides)) {
                const ov = raw.overrides[id];
                if (!ov || typeof ov !== "object") continue;
                const cap = {};
                if (ov.cap && typeof ov.cap === "object") {
                  for (const k of DIM_KEYS) {
                    if (ov.cap[k] !== void 0) {
                      const n = Number(ov.cap[k]);
                      if (Number.isFinite(n)) cap[k] = Math.max(1, Math.min(5, Math.round(n * 10) / 10));
                    }
                  }
                }
                overridesById[id] = {
                  cap,
                  basis: ov.basis ? String(ov.basis).slice(0, 400) : "",
                  confidence: ["high", "medium", "low"].includes(ov.confidence) ? ov.confidence : "",
                  sources: Array.isArray(ov.sources) ? ov.sources.filter((x) => typeof x === "string" && x.trim()).slice(0, 6) : [],
                  asOf: ov.asOf ? String(ov.asOf).slice(0, 20) : ""
                };
              }
            }
            overrideInfo.loaded = true;
          } catch (err) {
            overrideInfo.error = String(err && err.message || err).slice(0, 200);
          }
        }
        overrideInfo.profileCount = localProfiles.length;
        overrideInfo.overrideCount = Object.keys(overridesById).length;
        const issues = builtinErrors.concat(overrideErrors);
        if (issues.length) overrideInfo.error = (overrideInfo.error ? overrideInfo.error + "；" : "") + issues.slice(0, 3).join("；");
        return {
          snapshot: activeSnapshot,
          activeSource,
          activeProfiles,
          builtinSnapshot,
          builtin: builtinProfiles,
          remoteSnapshot,
          remoteProfiles,
          remoteInfo,
          localProfiles,
          overridesById,
          overrideInfo,
          builtinIssues: builtinErrors
        };
      }
      function getCatalogInfo(dataDir, opts = {}) {
        const cat = loadCatalog(dataDir, opts);
        return {
          snapshotAsOf: cat.snapshot.asOf,
          activeSource: cat.activeSource,
          builtinAsOf: cat.builtinSnapshot.asOf,
          builtinProfiles: cat.builtin.length,
          remoteFile: REMOTE_FILE,
          remoteFileExists: cat.remoteInfo.exists,
          remoteLoaded: cat.remoteInfo.loaded,
          remoteApplied: cat.remoteInfo.applied,
          remoteAsOf: cat.remoteInfo.asOf,
          remoteProfiles: cat.remoteInfo.profileCount,
          remoteError: cat.remoteInfo.error,
          remoteFetchedAt: cat.remoteInfo.fetchedAt,
          remoteSourceName: cat.remoteInfo.sourceName,
          remoteSourceUrl: cat.remoteInfo.sourceUrl,
          overrideFile: OVERRIDE_FILE,
          overrideFileExists: cat.overrideInfo.exists,
          overrideLoaded: cat.overrideInfo.loaded,
          overrideAsOf: cat.overrideInfo.asOf,
          overrideProfiles: cat.overrideInfo.profileCount,
          overrideOverrides: cat.overrideInfo.overrideCount,
          overrideError: cat.overrideInfo.error
        };
      }
      function ensureOverrideTemplate(dataDir, opts = {}) {
        if (!dataDir) return { ok: false, error: "数据目录不可用" };
        const file = path2.join(dataDir, OVERRIDE_FILE);
        if (fs2.existsSync(file)) return { ok: true, created: false, path: file };
        let snapshot = null;
        try {
          snapshot = loadCatalog(dataDir, opts).snapshot;
        } catch {
        }
        const tpl = {
          schema: 1,
          asOf: snapshot && snapshot.asOf || "2026-12-28",
          note: "阿秘本地模型能力覆盖表：profiles 里的条目优先于内置画像匹配（match 为正则数组，匹配模型名）；overrides 按画像 id 局部调整 cap（每项 1–5 级）。保存后重新点「智能分配」即生效。示例见 _examples（不会被读取）。",
          profiles: [],
          overrides: {},
          _examples: {
            profiles: [
              {
                id: "my-model",
                match: ["^my-model$"],
                label: "我的模型",
                vendor: "自定义",
                cap: { writing: 4.5, following: 4.2, reasoning: 4.2, longContext: 4, tool: 4.1, speed: 4, cost: 4 },
                confidence: "high",
                basis: "我的实测：中文文书与结构化输出稳定"
              }
            ],
            overrides: {
              "agnes-3.0-flash": { cap: { writing: 4.3 }, basis: "我的实测补充：中文写作比默认画像好" }
            }
          }
        };
        try {
          fs2.mkdirSync(dataDir, { recursive: true });
          const tmp = file + ".tmp";
          fs2.writeFileSync(tmp, JSON.stringify(tpl, null, 2), "utf8");
          fs2.renameSync(tmp, file);
          return { ok: true, created: true, path: file };
        } catch (err) {
          return { ok: false, error: String(err && err.message || err) };
        }
      }
      function isChatModel(model) {
        const m = String(model || "").trim();
        if (!m) return false;
        return !NON_CHAT_RE.test(m);
      }
      function isLocalProvider(provider, preset) {
        const p = preset || getPreset(provider);
        if (p && p.group === "local") return true;
        return LOCAL_URL_RE.test(String(provider && provider.baseUrl || "").trim());
      }
      function freeStatus(provider, model, preset) {
        const lower = String(model || "").trim().toLowerCase();
        const meta = preset || getPreset(provider);
        if (isLocalProvider(provider, meta)) {
          return { free: true, definite: false, freeTier: false, local: true, note: "本机离线推理（无 API 费用）" };
        }
        let definite = false;
        if (lower.endsWith(":free") || lower === "openrouter/free") definite = true;
        const fm = meta && Array.isArray(meta.freeModels) && meta.freeModels || [];
        if (fm.some((x) => String(x).trim().toLowerCase() === lower)) definite = true;
        if (meta && meta.id === "qianfan" && /ernie[-_ ]?(speed|lite)/i.test(lower)) definite = true;
        const FREE_TIER_PLATFORMS = /* @__PURE__ */ new Set(["modelscope", "gemini", "nvidia"]);
        const freeTier = !definite && !!(meta && FREE_TIER_PLATFORMS.has(meta.id));
        return {
          free: definite,
          definite,
          freeTier,
          local: false,
          note: definite ? "预设免费档（以平台实时为准）" : freeTier ? "所在平台有免费额度（以平台实时为准）" : ""
        };
      }
      function localFamily(model) {
        const m = String(model || "").toLowerCase();
        if (/deepseek/.test(m)) return "deepseek";
        if (/qwen|qwq/.test(m)) return "qwen";
        if (/glm|chatglm/.test(m)) return "glm";
        if (/llama/.test(m)) return "llama";
        if (/gemma/.test(m)) return "gemma";
        if (/mistral|mixtral/.test(m)) return "mistral";
        if (/phi/.test(m)) return "phi";
        if (/yi[-_ ]/.test(m)) return "yi";
        if (/doubao/.test(m)) return "doubao";
        if (/kimi|moonshot/.test(m)) return "kimi";
        if (/minimax/.test(m)) return "minimax";
        if (/hunyuan/.test(m)) return "hunyuan";
        return null;
      }
      function localHeuristic(model) {
        const m = String(model || "");
        const lower = m.toLowerCase();
        const matches = [...lower.matchAll(/(\d+(?:\.\d+)?)\s*b(?![a-z])/g)];
        const paramB = matches.length ? Number(matches[matches.length - 1][1]) : 7;
        let cap;
        if (paramB <= 4) cap = { writing: 2.8, following: 3.2, reasoning: 2.8, longContext: 3, tool: 2.6, speed: 4.8, cost: 5 };
        else if (paramB <= 9) cap = { writing: 3.2, following: 3.5, reasoning: 3.2, longContext: 3.5, tool: 3, speed: 4.4, cost: 5 };
        else if (paramB <= 16) cap = { writing: 3.5, following: 3.8, reasoning: 3.6, longContext: 3.9, tool: 3.3, speed: 4, cost: 5 };
        else if (paramB <= 32) cap = { writing: 3.8, following: 4, reasoning: 3.9, longContext: 4.2, tool: 3.6, speed: 3.5, cost: 5 };
        else if (paramB <= 70) cap = { writing: 4.1, following: 4.2, reasoning: 4.2, longContext: 4.5, tool: 4, speed: 3, cost: 5 };
        else cap = { writing: 4.3, following: 4.4, reasoning: 4.5, longContext: 4.7, tool: 4.3, speed: 2.6, cost: 5 };
        const fam = localFamily(model);
        if (["qwen", "glm", "deepseek", "doubao", "hunyuan", "kimi", "yi", "minimax"].includes(fam)) cap.writing += 0.3;
        if (["llama", "mistral", "gemma", "phi"].includes(fam)) cap.writing -= 0.2;
        if (/(reasoner|thinking|r1[-_.:]|\br1\b)/i.test(lower)) {
          cap.reasoning += 0.5;
          cap.speed -= 0.4;
          cap.following -= 0.2;
        }
        if (/(coder|code)/i.test(lower)) {
          cap.tool += 0.4;
          cap.writing -= 0.3;
        }
        cap = normalizeCap(cap, NEUTRAL_CAP);
        const famLabel = fam ? `，家族近似 ${fam}` : "";
        return {
          id: `local-heuristic-${paramB}b`,
          label: `${m || "本机模型"}（本机离线）`,
          vendor: "本机离线",
          cap,
          confidence: fam ? "medium" : "low",
          basis: `本机离线模型（约 ${paramB}B${famLabel}）：按参数规模与家族保守估算，实际表现取决于量化精度与硬件；可在本地覆盖表中写实测值。`,
          sourceNote: "Ollama 模型库 + 参数规模启发式",
          sources: ["https://ollama.com/library"],
          asOf: ""
        };
      }
      function resolveProfile(provider, model, catalog) {
        const preset = getPreset(provider);
        const local = isLocalProvider(provider, preset);
        const free = freeStatus(provider, model, preset);
        const verified = !!(provider && provider.lastTest && provider.lastTest.ok === true);
        const modelStr = String(model || "").trim();
        let entry;
        let matchedBy;
        let overridden = false;
        const explicit = catalog.localProfiles.find((p) => p.regexes.some((re) => re.test(modelStr.toLowerCase())));
        if (explicit) {
          entry = { ...explicit, cap: { ...explicit.cap }, sources: explicit.sources.slice() };
          matchedBy = "override";
          overridden = true;
        } else if (local) {
          entry = localHeuristic(modelStr);
          entry.asOf = catalog.overrideInfo.asOf || catalog.snapshot.asOf;
          matchedBy = "local-heuristic";
        } else {
          const hit = catalog.activeProfiles.find((p) => p.regexes.some((re) => re.test(modelStr.toLowerCase())));
          if (hit) {
            entry = { ...hit, cap: { ...hit.cap }, sources: hit.sources.slice() };
            matchedBy = catalog.activeSource === "remote" ? "remote" : "builtin";
            const ov = catalog.overridesById[hit.id];
            if (ov) {
              entry.cap = { ...entry.cap, ...ov.cap };
              if (ov.basis) entry.basis = ov.basis;
              else entry.basis = (entry.basis || "") + "（已由本地覆盖表调整）";
              if (ov.confidence) entry.confidence = ov.confidence;
              if (ov.sources && ov.sources.length) entry.sources = ov.sources.slice();
              if (ov.asOf) entry.asOf = ov.asOf;
              matchedBy = "override";
              overridden = true;
            }
          } else {
            entry = {
              id: `unknown:${modelStr.toLowerCase()}`,
              label: modelStr,
              vendor: "未知",
              cap: { ...NEUTRAL_CAP },
              confidence: "low",
              basis: "内置画像暂未收录该模型：按中性能力保守估计并降低置信度；可在本地覆盖表补充实测画像。",
              sourceNote: "保守推断（未收录）",
              sources: [],
              asOf: catalog.overrideInfo.asOf || catalog.snapshot.asOf
            };
            matchedBy = "unknown";
          }
        }
        let cap = { ...entry.cap };
        if (local) cap.cost = 5;
        else if (free.definite) cap.cost = 5;
        else if (free.freeTier) cap.cost = Math.max(cap.cost, 4.2);
        cap = normalizeCap(cap, NEUTRAL_CAP);
        const flags = {
          verified,
          free: free.local || free.definite,
          definiteFree: free.definite,
          freeTier: free.freeTier,
          local: free.local
        };
        return {
          profileId: entry.id,
          label: entry.label || modelStr,
          vendor: entry.vendor || "未知",
          cap,
          confidence: entry.confidence || "low",
          basis: entry.basis || "",
          sourceNote: entry.sourceNote || "",
          sources: entry.sources || [],
          asOf: entry.asOf || catalog.snapshot.asOf,
          matchedBy,
          overridden,
          freeNote: free.note,
          flags,
          presetId: preset ? preset.id : provider && provider.presetId ? provider.presetId : null,
          providerGroup: preset ? preset.group : local ? "local" : "other"
        };
      }
      function weightedScore(cap, role) {
        const weights = ROLE_WEIGHTS[role];
        if (!weights) return 0;
        let sum = 0;
        for (const k of DIM_KEYS) sum += (weights[k] || 0) * (Number(cap[k]) || 0) / 5;
        return Math.round(Math.min(100, Math.max(0, sum)) * 10) / 10;
      }
      function scoreCandidate(c, role) {
        let s = weightedScore(c.cap, role);
        if (c.flags && c.flags.verified) s += 3;
        if (c.matchedBy === "unknown") s -= 8;
        else if (c.confidence === "low") s -= 3;
        if (c.matchedBy === "local-heuristic") s -= 1;
        return Math.round(Math.min(100, Math.max(0, s)) * 10) / 10;
      }
      function buildReason(c, role, score) {
        const weights = ROLE_WEIGHTS[role] || {};
        const picked = DIM_KEYS.filter((k) => (weights[k] || 0) >= 10 || role === "smart" && k === "cost" && (weights[k] || 0) > 0);
        const parts = picked.map((k) => `${DIMENSIONS[k].replace(/（.*）/, "")} ${Number(c.cap[k]).toFixed(1)}`);
        const tags = [];
        if (c.flags && c.flags.verified) tags.push("已测试通过");
        if (c.freeNote) tags.push(c.freeNote);
        if (c.overridden) tags.push("本地覆盖画像");
        else if (c.matchedBy === "unknown") tags.push("未收录·保守推断");
        else if (c.matchedBy === "local-heuristic") tags.push("本机估算");
        else if (c.matchedBy === "remote") tags.push("远端快照画像");
        return `契合「${ROLE_NAMES[role]}」权重（${ROLE_FOCUS[role]}）：` + parts.join("、") + `；综合 ${score} 分` + (tags.length ? "，" + tags.join("，") : "");
      }
      function confidenceLabel(conf) {
        return conf === "high" ? "高" : conf === "medium" ? "中" : "低";
      }
      function compactRec(item) {
        return {
          key: item.key,
          providerId: item.providerId,
          providerName: item.providerName,
          model: item.model,
          profileId: item.profileId,
          label: item.label,
          vendor: item.vendor,
          score: item.score,
          confidence: item.confidence,
          confidenceLabel: confidenceLabel(item.confidence),
          matchedBy: item.matchedBy,
          overridden: item.overridden,
          flags: item.flags,
          cap: item.cap,
          basis: item.basis,
          reason: item.reason,
          sourceNote: item.sourceNote,
          sources: item.sources,
          asOf: item.asOf,
          freeNote: item.freeNote
        };
      }
      function tieBreak(a, b) {
        const av = a.flags && a.flags.verified ? 1 : 0;
        const bv = b.flags && b.flags.verified ? 1 : 0;
        if (av !== bv) return bv - av;
        const af = a.flags && a.flags.free ? 1 : 0;
        const bf = b.flags && b.flags.free ? 1 : 0;
        if (af !== bf) return bf - af;
        const cr = { high: 3, medium: 2, low: 1 };
        const ac = cr[a.confidence] || 0;
        const bc = cr[b.confidence] || 0;
        if (ac !== bc) return bc - ac;
        return String(a.key).localeCompare(String(b.key));
      }
      function buildPlan(input = {}) {
        const providers = Array.isArray(input.providers) ? input.providers : [];
        const currentRoles = input.roles || {};
        const catalog = loadCatalog(input.dataDir, input.builtinPath ? { builtinPath: input.builtinPath } : {});
        const candidates = [];
        let skippedNoKey = 0;
        let skippedNonChat = 0;
        let providersWithoutModels = 0;
        for (const p of providers) {
          if (!p || !p.id) continue;
          if (p.hasKey === false) {
            skippedNoKey += 1;
            continue;
          }
          const models = Array.isArray(p.models) ? p.models : [];
          if (!models.length) {
            providersWithoutModels += 1;
            continue;
          }
          for (const raw of models) {
            const model = String(raw || "").trim();
            if (!model) continue;
            if (!isChatModel(model)) {
              skippedNonChat += 1;
              continue;
            }
            const prof = resolveProfile(p, model, catalog);
            candidates.push({
              key: `${p.id}::${model}`,
              providerId: p.id,
              providerName: p.name || "未命名服务商",
              model,
              ...prof
            });
          }
        }
        const meta = {
          asOf: catalog.snapshot.asOf,
          activeSource: catalog.activeSource,
          builtinAsOf: catalog.builtinSnapshot.asOf,
          builtinProfiles: catalog.builtin.length,
          remoteFile: REMOTE_FILE,
          remoteLoaded: catalog.remoteInfo.loaded,
          remoteApplied: catalog.remoteInfo.applied,
          remoteAsOf: catalog.remoteInfo.asOf,
          remoteProfiles: catalog.remoteInfo.profileCount,
          remoteError: catalog.remoteInfo.error,
          remoteSourceName: catalog.remoteInfo.sourceName,
          remoteFetchedAt: catalog.remoteInfo.fetchedAt,
          overrideFile: OVERRIDE_FILE,
          overrideLoaded: catalog.overrideInfo.loaded,
          overrideAsOf: catalog.overrideInfo.asOf,
          overrideProfiles: catalog.overrideInfo.profileCount,
          overrideOverrides: catalog.overrideInfo.overrideCount,
          overrideError: catalog.overrideInfo.error,
          providerCount: providers.length,
          candidateCount: candidates.length,
          skippedNoKey,
          skippedNonChat,
          providersWithoutModels
        };
        const warnings = [];
        if (catalog.remoteInfo.exists && !catalog.remoteInfo.loaded) {
          warnings.push("远端画像缓存读取失败（已忽略，使用内置快照）：" + (catalog.remoteInfo.error || "未知错误"));
        } else if (catalog.remoteInfo.loaded && !catalog.remoteInfo.applied) {
          warnings.push("远端画像缓存日期（" + catalog.remoteInfo.asOf + "）旧于内置快照（" + catalog.builtinSnapshot.asOf + "），已忽略并使用内置快照。");
        }
        if (catalog.overrideInfo.error) warnings.push("本地覆盖表读取失败（已忽略）：" + catalog.overrideInfo.error);
        const unknownCount = candidates.filter((c) => c.matchedBy === "unknown").length;
        if (unknownCount) warnings.push(`有 ${unknownCount} 个模型不在内置画像中，已按中性能力保守推断（低置信度），可在本地覆盖表补充。`);
        if (!candidates.length) {
          let message2 = "还没有可分配的对话模型：请先在「模型接入」里添加服务商并拉取或填写模型清单。";
          if (skippedNonChat > 0 && providersWithoutModels === 0) {
            message2 = "已接入的模型里没有可用于文本对话的模型（向量/语音/图像/视频等已自动排除），请补充对话模型。";
          } else if (skippedNoKey > 0 && providersWithoutModels === 0) {
            message2 = "已接入的服务商缺少 API Key，无法分配模型。";
          }
          return {
            ok: true,
            status: "none",
            message: message2,
            roles: { chat: null, fast: null, smart: null },
            meta,
            warnings,
            changed: false
          };
        }
        const ranked = {};
        for (const role of ["chat", "fast", "smart"]) {
          ranked[role] = candidates.map((c) => {
            const score = scoreCandidate(c, role);
            return { ...c, score, reason: buildReason(c, role, score) };
          }).sort((a, b) => b.score - a.score || tieBreak(a, b));
        }
        const mapByKey = new Map(candidates.map((c) => [c.key, c]));
        const viewFor = (role, chosenKey) => {
          const list = ranked[role];
          const chosen = list.find((x) => x.key === chosenKey) || list[0];
          const pool = list.slice(0, 8);
          if (!pool.some((x) => x.key === chosen.key)) pool.unshift(chosen);
          return {
            ...compactRec(chosen),
            role,
            reason: chosen.reason,
            ranked: pool.map(compactRec)
          };
        };
        const unsetView = (role, why) => ({
          unset: true,
          role,
          key: "",
          providerId: null,
          providerName: "",
          model: "",
          reason: why,
          ranked: []
        });
        let chatKey, fastKey, smartKey;
        let status = "multi";
        let message = "";
        if (candidates.length === 1) {
          status = "single";
          chatKey = ranked.chat[0].key;
          fastKey = null;
          smartKey = null;
          message = "只有 1 个可用模型：只设置「默认对话」，轻量与高质量自动回退到默认对话，不再把三档都硬填成同一个模型。";
        } else {
          const topSmart = ranked.smart[0];
          smartKey = topSmart.key;
          const fastDistinct = ranked.fast.find((x) => x.key !== smartKey);
          fastKey = (fastDistinct || ranked.fast[0]).key;
          let topChat = ranked.chat[0];
          if (topChat.key === fastKey) {
            const alt = ranked.chat.find((x) => x.key !== fastKey && x.score >= topChat.score - 5);
            if (alt) topChat = alt;
          }
          chatKey = topChat.key;
          const distinctCount = (/* @__PURE__ */ new Set([chatKey, fastKey, smartKey])).size;
          message = distinctCount === 3 ? "已按能力画像把三档分配给 3 个不同模型：专业的事交给专业的人。" : distinctCount === 2 ? "当前可用模型中，三档分配落在 2 个模型上（强模型兼顾高质量/对话，另一个偏快或偏省）。" : "当前只有 2 个可用模型且综合表现接近，三档暂按综合最优分配；接入更多模型后会自动错开。";
        }
        const rolesOut = {
          chat: viewFor("chat", chatKey),
          fast: fastKey ? viewFor("fast", fastKey) : unsetView("fast", "不单独设置：自动回退到默认对话模型"),
          smart: smartKey ? viewFor("smart", smartKey) : unsetView("smart", "不单独设置：自动回退到默认对话模型")
        };
        const curKey = (role) => {
          const cur = currentRoles && currentRoles[role];
          return cur && cur.providerId && cur.model ? `${cur.providerId}::${cur.model}` : "";
        };
        const planKey = (role) => rolesOut[role] && !rolesOut[role].unset ? rolesOut[role].key : "";
        const changes = {
          chat: curKey("chat") !== planKey("chat"),
          fast: curKey("fast") !== planKey("fast"),
          smart: curKey("smart") !== planKey("smart")
        };
        return {
          ok: true,
          status,
          message,
          roles: rolesOut,
          meta: { ...meta, distinctCount: new Set([chatKey, fastKey, smartKey].filter(Boolean)).size },
          warnings,
          changes,
          changed: !!(changes.chat || changes.fast || changes.smart),
          currentRoles: { chat: curKey("chat"), fast: curKey("fast"), smart: curKey("smart") }
        };
      }
      module.exports = {
        OVERRIDE_FILE,
        REMOTE_FILE,
        BUILTIN_PATH,
        DIM_KEYS,
        DIMENSIONS,
        ROLE_KEYS,
        ROLE_NAMES,
        ROLE_FOCUS,
        ROLE_WEIGHTS,
        NEUTRAL_CAP,
        compareAsOf,
        validateSnapshotObject,
        isChatModel,
        loadCatalog,
        getCatalogInfo,
        ensureOverrideTemplate,
        resolveProfile,
        weightedScore,
        scoreCandidate,
        buildPlan
      };
    }
  });

  // shims/http.js
  var require_http = __commonJS({
    "shims/http.js"(exports, module) {
      "use strict";
      init_inject();
      var native2 = require_native();
      function request() {
        throw new Error("http 模块在 Android 端不可直接使用，请通过 nativeHttp");
      }
      module.exports = { request, get: request };
    }
  });

  // vendor-lib/modelupdate.js
  var require_modelupdate = __commonJS({
    "vendor-lib/modelupdate.js"(exports, module) {
      "use strict";
      init_inject();
      var fs2 = require_fs();
      var path2 = require_path();
      var crypto2 = require_crypto();
      var http = require_http();
      var https = require_http();
      var modelcap2 = require_modelcap();
      var DEFAULT_SOURCES = [
        {
          id: "github-raw",
          name: "GitHub raw",
          url: "https://raw.githubusercontent.com/muyu-yht/ami-profiles/main/model-profiles.json"
        },
        {
          id: "jsdelivr",
          name: "jsDelivr",
          url: "https://cdn.jsdelivr.net/gh/muyu-yht/ami-profiles@main/model-profiles.json"
        }
      ];
      var MAX_BYTES = 2 * 1024 * 1024;
      var TIMEOUT_MS = 8e3;
      var MAX_REDIRECTS = 3;
      var CHECK_CACHE_TTL_MS = 10 * 60 * 1e3;
      function getSources() {
        const raw = String(process.env.AMI_MODEL_PROFILES_URLS || "").trim();
        if (!raw) return DEFAULT_SOURCES.map((s) => ({ ...s }));
        const urls = raw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4);
        if (!urls.length) return DEFAULT_SOURCES.map((s) => ({ ...s }));
        return urls.map((url, i) => ({
          id: i === 0 ? "github-raw" : i === 1 ? "jsdelivr" : `backup-${i}`,
          name: i === 0 ? "GitHub raw" : i === 1 ? "jsDelivr" : `备用源 ${i}`,
          url
        }));
      }
      function clampText(v, max) {
        return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max || 160);
      }
      function describeError(err) {
        const code = err && err.code;
        const msg = clampText(err && err.message || err || "未知错误");
        if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "域名解析失败";
        if (code === "ECONNREFUSED") return "连接被拒绝";
        if (code === "ECONNRESET") return "连接被重置";
        if (code === "ETIMEDOUT" || /timeout|超时/i.test(msg)) return "连接超时";
        return msg || "未知错误";
      }
      async function fetchBufferOnce(urlString, opts, redirectsLeft) {
        const native2 = require_native();
        let current = String(urlString || "");
        let left = redirectsLeft;
        for (; ; ) {
          let u;
          try {
            u = new URL(current);
          } catch {
            throw new Error("更新源地址无效");
          }
          if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("仅支持 http/https 更新源");
          const res = await native2.nativeHttp({
            url: u.toString(),
            method: "GET",
            headers: {
              Accept: "application/json, text/plain, */*",
              "Accept-Encoding": "identity",
              "Cache-Control": "no-cache",
              Pragma: "no-cache",
              "User-Agent": "AmiProfileUpdater/1.0.8"
            },
            timeoutMs: opts.timeoutMs
          });
          const status = res.status || 0;
          const headers = res.headers || {};
          if (status >= 300 && status < 400 && headers.location) {
            if (left <= 0) throw new Error("重定向次数过多");
            let next;
            try {
              next = new URL(headers.location, u).toString();
            } catch {
              throw new Error("重定向地址无效");
            }
            current = next;
            left -= 1;
            continue;
          }
          if (status !== 200) throw new Error("HTTP " + status);
          const buf = import_buffer.Buffer.isBuffer(res.body) ? res.body : import_buffer.Buffer.from(String(res.text || ""), "utf8");
          if (buf.length > opts.maxBytes) throw new Error("响应超过大小上限（2 MB）");
          return buf;
        }
      }
      async function fetchFromSources(sources, opts) {
        const attempts = [];
        for (const src of sources) {
          const t0 = Date.now();
          try {
            const buf = await fetchBufferOnce(src.url, opts, MAX_REDIRECTS);
            let raw;
            try {
              const text = buf.toString("utf8").replace(/^\uFEFF/, "");
              raw = JSON.parse(text);
            } catch {
              throw new Error("返回内容不是合法 JSON");
            }
            const check = modelcap2.validateSnapshotObject(raw);
            if (!check.ok) throw new Error("快照校验失败：" + check.error);
            const sha256 = crypto2.createHash("sha256").update(buf).digest("hex");
            attempts.push({
              id: src.id,
              name: src.name,
              ok: true,
              ms: Date.now() - t0,
              bytes: buf.length,
              sha256
            });
            return {
              ok: true,
              snapshot: raw,
              source: { id: src.id, name: src.name, url: src.url },
              bytes: buf.length,
              sha256,
              attempts
            };
          } catch (err) {
            attempts.push({
              id: src.id,
              name: src.name,
              ok: false,
              ms: Date.now() - t0,
              error: describeError(err)
            });
          }
        }
        return {
          ok: false,
          attempts,
          error: "已尝试全部更新源，均无法获取有效快照：" + attempts.map((a) => `${a.name}（${a.error}）`).join("；")
        };
      }
      function normalizeMatch(match) {
        if (Array.isArray(match)) return match.map((x) => String(x));
        if (typeof match === "string" && match.trim()) return [match];
        return [];
      }
      function canonicalProfile(p) {
        const cap = {};
        for (const k of modelcap2.DIM_KEYS) {
          const n = Number(p && p.cap ? p.cap[k] : 3);
          cap[k] = Math.round(Math.max(1, Math.min(5, Number.isFinite(n) ? n : 3)) * 10) / 10;
        }
        return JSON.stringify({
          id: String(p && p.id || "").trim(),
          match: normalizeMatch(p && p.match),
          label: String(p && p.label || "").trim(),
          vendor: String(p && p.vendor || "").trim(),
          cap,
          confidence: p && p.confidence || "low",
          basis: String(p && p.basis || "").trim(),
          sourceNote: String(p && p.sourceNote || "").trim(),
          sources: Array.isArray(p && p.sources) ? p.sources.map((x) => String(x)) : [],
          asOf: String(p && p.asOf || "").trim()
        });
      }
      function profileMap(snapshot) {
        const map = /* @__PURE__ */ new Map();
        for (const p of Array.isArray(snapshot && snapshot.profiles) ? snapshot.profiles : []) {
          const id = p && typeof p.id === "string" ? p.id.trim() : "";
          if (id && !map.has(id)) map.set(id, p);
        }
        return map;
      }
      function diffSnapshots(activeSnapshot, newSnapshot) {
        const oldMap = profileMap(activeSnapshot);
        const newMap = profileMap(newSnapshot);
        const added = [];
        const removed = [];
        const changed = [];
        for (const [id, p] of newMap) {
          if (!oldMap.has(id)) added.push(p.label || id);
          else if (canonicalProfile(oldMap.get(id)) !== canonicalProfile(p)) changed.push(p.label || id);
        }
        for (const [id, p] of oldMap) {
          if (!newMap.has(id)) removed.push(p.label || id);
        }
        return {
          added: added.length,
          removed: removed.length,
          changed: changed.length,
          unchanged: Math.max(0, newMap.size - added.length - changed.length),
          addedLabels: added.slice(0, 6),
          removedLabels: removed.slice(0, 6),
          changedLabels: changed.slice(0, 6)
        };
      }
      function publicAttempt(a) {
        return {
          id: a.id,
          name: a.name,
          ok: !!a.ok,
          ms: Number(a.ms) || 0,
          bytes: Number(a.bytes) || 0,
          error: a.ok ? null : clampText(a.error, 160)
        };
      }
      async function checkForUpdate(opts = {}) {
        const dataDir = opts.dataDir || "";
        const sources = Array.isArray(opts.sources) && opts.sources.length ? opts.sources : getSources();
        const timeoutMs = Number.isFinite(Number(opts.timeoutMs)) ? Math.max(500, Number(opts.timeoutMs)) : TIMEOUT_MS;
        const maxBytes = Number.isFinite(Number(opts.maxBytes)) ? Math.max(1024, Number(opts.maxBytes)) : MAX_BYTES;
        const cat = modelcap2.loadCatalog(dataDir, opts.builtinPath ? { builtinPath: opts.builtinPath } : {});
        const activeSnapshot = cat.snapshot;
        const active = {
          asOf: activeSnapshot.asOf,
          source: cat.activeSource,
          profileCount: cat.activeSource === "remote" ? cat.remoteProfiles.length : cat.builtin.length,
          builtinProfiles: cat.builtin.length,
          remoteProfiles: cat.remoteProfiles.length
        };
        const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
        const fetched = await fetchFromSources(sources, { timeoutMs, maxBytes });
        if (!fetched.ok) {
          return { ok: false, error: fetched.error, attempts: fetched.attempts, active, checkedAt };
        }
        const snapshot = fetched.snapshot;
        const diff = diffSnapshots(activeSnapshot, snapshot);
        const cmp = modelcap2.compareAsOf(snapshot.asOf, activeSnapshot.asOf);
        const hasDiff = diff.added + diff.removed + diff.changed > 0;
        let status;
        if (cmp < 0) status = "older";
        else if (cmp > 0) status = "available";
        else status = hasDiff ? "available" : "up_to_date";
        const failedBefore = fetched.attempts.filter((a) => !a.ok).map(publicAttempt);
        return {
          ok: true,
          status,
          asOf: snapshot.asOf,
          profileCount: snapshot.profiles.length,
          active,
          diff,
          sameDateRevision: cmp === 0 && status === "available",
          source: { id: fetched.source.id, name: fetched.source.name, url: fetched.source.url },
          fallbackUsed: failedBefore.length > 0,
          failedAttempts: failedBefore,
          attempts: fetched.attempts.map(publicAttempt),
          checkedAt,
          snapshot,
          sha256: fetched.sha256,
          bytes: fetched.bytes
        };
      }
      function toPublicResult(res) {
        if (!res) return { ok: false, error: "检查更新未返回结果" };
        if (!res.ok) {
          return {
            ok: false,
            error: clampText(res.error, 260),
            attempts: Array.isArray(res.attempts) ? res.attempts.map(publicAttempt) : [],
            active: res.active || null,
            checkedAt: res.checkedAt || null
          };
        }
        return {
          ok: true,
          status: res.status,
          asOf: res.asOf,
          profileCount: res.profileCount,
          active: res.active,
          diff: res.diff,
          sameDateRevision: !!res.sameDateRevision,
          source: res.source,
          fallbackUsed: !!res.fallbackUsed,
          failedAttempts: res.failedAttempts || [],
          attempts: res.attempts || [],
          checkedAt: res.checkedAt
        };
      }
      function applyUpdate(input = {}) {
        const dataDir = input.dataDir || "";
        const check = input.check || null;
        if (!dataDir) return { ok: false, error: "数据目录不可用" };
        if (!check || !check.ok) return { ok: false, error: check && check.error || "没有可用的更新检查结果" };
        if (check.status !== "available") {
          return {
            ok: false,
            code: check.status,
            error: check.status === "up_to_date" ? "当前已是最新能力画像快照，无需更新" : "远端快照比当前快照旧，已忽略，不会覆盖"
          };
        }
        const verify = modelcap2.validateSnapshotObject(check.snapshot);
        if (!verify.ok) return { ok: false, error: "快照校验失败：" + verify.error };
        let current;
        try {
          current = modelcap2.loadCatalog(dataDir);
        } catch (err) {
          return { ok: false, error: "读取当前能力画像失败：" + String(err && err.message || err) };
        }
        const cmp = modelcap2.compareAsOf(check.snapshot.asOf, current.snapshot.asOf);
        if (cmp < 0) return { ok: false, code: "older", error: "本地当前快照已比待更新快照更新，已取消更新" };
        if (cmp === 0) {
          const nowDiff = diffSnapshots(current.snapshot, check.snapshot);
          if (nowDiff.added + nowDiff.removed + nowDiff.changed === 0) {
            return { ok: false, code: "up_to_date", error: "当前已是最新能力画像快照，无需更新" };
          }
        }
        const fetchedAt = new Date(Number.isFinite(Number(input.now)) ? Number(input.now) : Date.now()).toISOString();
        const payload = JSON.parse(JSON.stringify(check.snapshot));
        payload._meta = {
          format: 1,
          source: check.source && check.source.id || "",
          sourceName: check.source && check.source.name || "",
          sourceUrl: check.source && check.source.url || "",
          fetchedAt,
          checkedAt: check.checkedAt || fetchedAt,
          sha256: check.sha256 || null,
          bytes: check.bytes || null
        };
        const file = path2.join(dataDir, modelcap2.REMOTE_FILE);
        const tmp = file + ".tmp";
        try {
          fs2.mkdirSync(dataDir, { recursive: true });
          fs2.writeFileSync(tmp, JSON.stringify(payload, null, 2), "utf8");
          fs2.renameSync(tmp, file);
        } catch (err) {
          try {
            fs2.rmSync(tmp, { force: true });
          } catch {
          }
          return { ok: false, error: "写入远端快照缓存失败：" + String(err && err.message || err) };
        }
        let info;
        try {
          info = modelcap2.getCatalogInfo(dataDir);
        } catch (err) {
          return { ok: false, error: "写入完成但重新读取失败：" + String(err && err.message || err) };
        }
        return {
          ok: true,
          applied: {
            asOf: payload.asOf,
            profileCount: payload.profiles.length,
            source: check.source,
            fetchedAt,
            fallbackUsed: !!check.fallbackUsed,
            diff: check.diff
          },
          info
        };
      }
      module.exports = {
        DEFAULT_SOURCES,
        MAX_BYTES,
        TIMEOUT_MS,
        CHECK_CACHE_TTL_MS,
        getSources,
        diffSnapshots,
        fetchFromSources,
        checkForUpdate,
        toPublicResult,
        applyUpdate
      };
    }
  });

  // backend/llm.js
  var require_llm = __commonJS({
    "backend/llm.js"(exports, module) {
      "use strict";
      init_inject();
      var crypto2 = require_crypto();
      var native2 = require_native();
      var LlmError = class extends Error {
        constructor(message, { status = 0, detail = "" } = {}) {
          super(message);
          this.name = "LlmError";
          this.status = status;
          this.detail = detail;
          this.userMessage = message;
        }
      };
      function trimBase(baseUrl) {
        let b = String(baseUrl || "").trim();
        while (b.endsWith("/")) b = b.slice(0, -1);
        return b;
      }
      function endpoints(provider) {
        const base = trimBase(provider.baseUrl);
        if (provider.protocol === "anthropic") {
          const root = base.endsWith("/v1") ? base : `${base}/v1`;
          return { chat: `${root}/messages`, models: `${root}/models` };
        }
        return { chat: `${base}/chat/completions`, models: `${base}/models`, embeddings: `${base}/embeddings` };
      }
      function authHeaders(provider, apiKey) {
        if (provider.protocol === "anthropic") {
          return { "x-api-key": apiKey, "anthropic-version": "2023-06-01" };
        }
        return { Authorization: `Bearer ${apiKey}` };
      }
      function mapNetError(e) {
        if (e instanceof LlmError) return e;
        const msg = String(e && e.message || e || "");
        if (msg === "已取消" || e && e.code === "ECANCEL") return new LlmError("已取消", { status: -2 });
        if (/timeout|请求超时|超时/i.test(msg)) return new LlmError("请求超时，请检查网络或稍后重试");
        return new LlmError(`网络请求失败：${msg}`);
      }
      async function doRequest({ url, method = "POST", headers = {}, body = null, rawBody = null, timeoutMs = 18e4, signal, onHead, onChunk }) {
        let payload = null;
        if (rawBody != null) payload = import_buffer.Buffer.isBuffer(rawBody) ? rawBody : import_buffer.Buffer.from(String(rawBody));
        else if (body) payload = import_buffer.Buffer.from(JSON.stringify(body), "utf8");
        const h = { ...headers };
        if (payload) {
          if (!h["Content-Type"] && !h["content-type"]) h["Content-Type"] = "application/json";
          h["Content-Length"] = payload.length;
        }
        try {
          return await native2.nativeHttp({
            url: String(url),
            method,
            headers: h,
            body: payload,
            timeoutMs,
            signal,
            onHead,
            onChunk
          });
        } catch (e) {
          throw mapNetError(e);
        }
      }
      function extractErrorDetail(text) {
        try {
          const j = JSON.parse(text);
          const d = j.error && (j.error.message || (typeof j.error === "string" ? j.error : "")) || j.message || j.msg || j.error_description || "";
          if (d) return String(d).slice(0, 400);
        } catch {
        }
        return String(text || "").replace(/\s+/g, " ").slice(0, 300);
      }
      function friendlyHttpError(status, text) {
        const detail = extractErrorDetail(text);
        const tail = detail ? ` · ${detail}` : "";
        if (status === 401 || status === 403) return `鉴权失败（${status}）：API Key 无效或无权限${tail}`;
        if (status === 404) return `接口或模型不存在（404）：请检查 Base URL 与模型名${tail}`;
        if (status === 429) return `触发限流或额度不足（429），请稍后再试或检查余额${tail}`;
        if (status >= 500) return `服务商服务异常（${status}），请稍后再试${tail}`;
        if ((status === 400 || status === 422) && detail && !/context[_ ]length|上下文/i.test(detail) && /max_tokens|max_completion_tokens|max_output_tokens|max output token|output (?:length|tokens?) (?:limit|exceed)|最大输出|输出上限/i.test(detail)) {
          return `所选模型不支持本次请求的输出长度（${detail}）：请缩短篇幅或「目标字数」，或更换输出上限更高的模型`;
        }
        return `请求失败（${status}）${tail || "：未知错误"}`;
      }
      function contentForOpenAI(content) {
        if (!Array.isArray(content)) return String(content ?? "");
        const out = [];
        for (const part of content) {
          if (!part || typeof part !== "object") continue;
          if (part.type === "text") out.push({ type: "text", text: String(part.text || "") });
          else if (part.type === "image" && part.data) {
            out.push({ type: "image_url", image_url: { url: `data:${part.mediaType || "image/png"};base64,${part.data}` } });
          }
        }
        return out;
      }
      function contentToAnthropicBlocks(content) {
        if (Array.isArray(content)) {
          const blocks = [];
          for (const part of content) {
            if (!part || typeof part !== "object") continue;
            if (part.type === "text") blocks.push({ type: "text", text: String(part.text || "") });
            else if (part.type === "image" && part.data) {
              blocks.push({
                type: "image",
                source: { type: "base64", media_type: part.mediaType || "image/png", data: String(part.data) }
              });
            }
          }
          return blocks;
        }
        return [{ type: "text", text: String(content ?? "") }];
      }
      function buildOpenAIBody(model, messages, opts) {
        const body = {
          model,
          messages: (messages || []).map((m) => ({ role: m.role, content: contentForOpenAI(m.content) })),
          stream: !!opts.stream
        };
        if (opts.maxTokens) body.max_tokens = opts.maxTokens;
        if (typeof opts.temperature === "number") body.temperature = opts.temperature;
        return body;
      }
      function buildAnthropicBody(model, messages, opts) {
        const system = (messages || []).filter((m) => m.role === "system").map((m) => String(m.content ?? "")).join("\n\n");
        const msgs = [];
        for (const m of messages || []) {
          if (m.role === "system") continue;
          const role = m.role === "assistant" ? "assistant" : "user";
          const blocks = contentToAnthropicBlocks(m.content);
          if (msgs.length && msgs[msgs.length - 1].role === role) {
            msgs[msgs.length - 1].content = msgs[msgs.length - 1].content.concat(blocks);
          } else {
            msgs.push({ role, content: blocks });
          }
        }
        if (!msgs.length || msgs[0].role !== "user") msgs.unshift({ role: "user", content: [{ type: "text", text: "（对话开始）" }] });
        const body = {
          model,
          max_tokens: opts.maxTokens || 2048,
          messages: msgs,
          stream: !!opts.stream
        };
        if (system) body.system = system;
        if (typeof opts.temperature === "number") body.temperature = opts.temperature;
        return body;
      }
      async function chatCompletion(provider, model, opts = {}) {
        const apiKey = opts.apiKey != null ? opts.apiKey : provider.apiKey;
        if (!provider || !provider.baseUrl) throw new LlmError("未配置 Base URL，请到「设置 → 模型接入」完善");
        if (!apiKey) throw new LlmError("未配置 API Key，请到「设置 → 模型接入」完善");
        if (!model) throw new LlmError("未指定模型，请到「设置 → 模型分配」选择");
        const ep = endpoints(provider);
        const isAnthropic = provider.protocol === "anthropic";
        const stream = !!opts.stream;
        const body = isAnthropic ? buildAnthropicBody(model, opts.messages, opts) : buildOpenAIBody(model, opts.messages, opts);
        const headers = { ...authHeaders(provider, apiKey) };
        if (stream) headers.Accept = "text/event-stream";
        if (!stream) {
          const res2 = await doRequest({ url: ep.chat, method: "POST", headers, body, timeoutMs: opts.timeoutMs || 18e4, signal: opts.signal });
          if (res2.status >= 400) {
            throw new LlmError(friendlyHttpError(res2.status, res2.text), { status: res2.status, detail: res2.text });
          }
          const text = res2.text;
          let j;
          try {
            j = JSON.parse(text);
          } catch {
            throw new LlmError("响应不是合法 JSON：" + text.slice(0, 200));
          }
          if (j.error) throw new LlmError("服务返回错误：" + (j.error.message || JSON.stringify(j.error)));
          const content2 = isAnthropic ? Array.isArray(j.content) ? j.content.filter((c) => c.type === "text").map((c) => c.text).join("") : "" : j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || "";
          return { content: String(content2 || ""), usage: j.usage || null };
        }
        let content = "";
        let usage = null;
        let rawAll = "";
        let buf = "";
        let status = 0;
        let streamError = null;
        const onDelta = typeof opts.onDelta === "function" ? opts.onDelta : () => {
        };
        function handleLine(line) {
          if (!line || line.startsWith(":") || !line.startsWith("data:")) return;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") return;
          let j;
          try {
            j = JSON.parse(data);
          } catch {
            return;
          }
          if (isAnthropic) {
            if (j.type === "content_block_delta" && j.delta && j.delta.type === "text_delta" && j.delta.text) {
              content += j.delta.text;
              onDelta(j.delta.text);
            } else if (j.type === "message_delta" && j.usage) {
              usage = j.usage;
            } else if (j.type === "error") {
              streamError = new LlmError("服务返回错误：" + (j.error && j.error.message || JSON.stringify(j)));
            }
          } else {
            if (j.error) {
              streamError = new LlmError("服务返回错误：" + (j.error.message || JSON.stringify(j.error)));
              return;
            }
            const delta = j.choices && j.choices[0] && j.choices[0].delta ? j.choices[0].delta.content : null;
            let txt = "";
            if (typeof delta === "string") txt = delta;
            else if (Array.isArray(delta)) txt = delta.map((p) => p && p.text || "").join("");
            if (txt) {
              content += txt;
              onDelta(txt);
            }
            if (j.usage) usage = j.usage;
          }
        }
        const res = await doRequest({
          url: ep.chat,
          method: "POST",
          headers,
          body,
          timeoutMs: opts.timeoutMs || 18e4,
          signal: opts.signal,
          onHead: (head) => {
            status = head.status || 0;
          },
          onChunk: (chunk) => {
            if (status >= 400) return;
            rawAll += chunk;
            buf += chunk;
            let idx;
            while ((idx = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, idx).replace(/\r$/, "").trim();
              buf = buf.slice(idx + 1);
              handleLine(line);
            }
          }
        });
        if (res.status >= 400) {
          throw new LlmError(friendlyHttpError(res.status, res.text), { status: res.status, detail: res.text });
        }
        if (buf.trim()) handleLine(buf.trim());
        if (streamError) throw streamError;
        if (!content && rawAll.trim()) {
          try {
            const j = JSON.parse(rawAll);
            const c = isAnthropic ? Array.isArray(j.content) ? j.content.filter((x) => x.type === "text").map((x) => x.text).join("") : "" : j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || "";
            if (c) {
              content = c;
              onDelta(c);
            }
          } catch {
          }
        }
        return { content, usage };
      }
      async function transcribeAudio2(provider, model, opts = {}) {
        const apiKey = provider && provider.apiKey;
        if (!provider || !provider.baseUrl) throw new LlmError("未配置语音转写服务商，请到「设置 → 语音转文字」选择");
        if (provider.protocol === "anthropic") {
          throw new LlmError("当前语音转写仅支持 OpenAI 兼容协议服务商（需提供 /audio/transcriptions 接口）");
        }
        if (!apiKey) throw new LlmError("未配置语音转写服务商的 API Key");
        if (!model) throw new LlmError("未配置语音转写模型名（如 whisper-1）");
        const buf = opts.buffer;
        if (!import_buffer.Buffer.isBuffer(buf) || !buf.length) throw new LlmError("音频内容为空");
        if (buf.length > 25 * 1024 * 1024) throw new LlmError("音频超过 25 MB 上限，请压缩或分段后再试");
        const boundary = "----AmiAudio" + crypto2.randomBytes(10).toString("hex");
        const chunks = [];
        const field = (name, value) => {
          chunks.push(import_buffer.Buffer.from(`--${boundary}\r
Content-Disposition: form-data; name="${name}"\r
\r
${value}\r
`, "utf8"));
        };
        field("model", String(model));
        if (opts.language) field("language", String(opts.language).slice(0, 12));
        const filename = String(opts.filename || "audio.webm").replace(/[^\w.\-()\u4e00-\u9fa5]+/g, "_").slice(-80) || "audio.webm";
        const mime = String(opts.mime || "application/octet-stream");
        chunks.push(
          import_buffer.Buffer.from(
            `--${boundary}\r
Content-Disposition: form-data; name="file"; filename="${filename}"\r
Content-Type: ${mime}\r
\r
`,
            "utf8"
          )
        );
        chunks.push(buf);
        chunks.push(import_buffer.Buffer.from(`\r
--${boundary}--\r
`, "utf8"));
        const rawBody = import_buffer.Buffer.concat(chunks);
        const endpoint = `${trimBase(provider.baseUrl)}/audio/transcriptions`;
        const res = await doRequest({
          url: endpoint,
          method: "POST",
          headers: {
            ...authHeaders(provider, apiKey),
            "Content-Type": `multipart/form-data; boundary=${boundary}`
          },
          rawBody,
          timeoutMs: opts.timeoutMs || 18e4,
          signal: opts.signal
        });
        const text = res.text;
        if (res.status >= 400) {
          throw new LlmError(friendlyHttpError(res.status, text) + "（该服务商可能未开放语音转写接口）", {
            status: res.status,
            detail: text
          });
        }
        const ct = String(res.headers && res.headers["content-type"] || "");
        if (ct.includes("application/json")) {
          try {
            const j = JSON.parse(text);
            if (j && j.error) throw new LlmError("语音转写失败：" + (j.error.message || JSON.stringify(j.error)));
            if (j && typeof j.text === "string") return { text: j.text.trim() };
          } catch (e) {
            if (e instanceof LlmError) throw e;
          }
        }
        return { text: String(text || "").trim() };
      }
      async function embedTexts2(provider, model, texts, opts = {}) {
        const apiKey = provider && provider.apiKey;
        if (!provider || !provider.baseUrl) throw new LlmError("未配置语义检索服务商，请到「设置 → 语义检索」选择");
        if (provider.protocol === "anthropic") {
          throw new LlmError("语义检索仅支持 OpenAI 兼容协议服务商（需提供 /embeddings 接口）");
        }
        if (!apiKey) throw new LlmError("未配置语义检索服务商的 API Key");
        if (!model) throw new LlmError("未填写嵌入模型名（如 text-embedding-3-small / bge-m3）");
        const input = (Array.isArray(texts) ? texts : [texts]).map((t) => String(t == null ? "" : t));
        if (!input.length || input.some((t) => !t.trim())) throw new LlmError("没有可生成向量的文本");
        if (input.length > 64) throw new LlmError("单次最多生成 64 条向量，请分批调用");
        const endpoint = `${trimBase(provider.baseUrl)}/embeddings`;
        const res = await doRequest({
          url: endpoint,
          method: "POST",
          headers: authHeaders(provider, apiKey),
          body: { model: String(model), input },
          timeoutMs: opts.timeoutMs || 6e4,
          signal: opts.signal
        });
        const raw = res.text;
        if (res.status >= 400) {
          throw new LlmError(friendlyHttpError(res.status, raw) + "（该服务商可能未开放 /embeddings 接口）", {
            status: res.status,
            detail: raw
          });
        }
        let j;
        try {
          j = JSON.parse(raw);
        } catch {
          throw new LlmError("嵌入接口返回的不是有效 JSON");
        }
        if (j && j.error) throw new LlmError("嵌入接口返回错误：" + (j.error.message || JSON.stringify(j.error)).slice(0, 300));
        let data = j && Array.isArray(j.data) ? j.data.slice() : null;
        if (!data && j && Array.isArray(j.embeddings)) data = j.embeddings.map((embedding, index) => ({ index, embedding }));
        if (!data || data.length !== input.length) {
          throw new LlmError(`嵌入接口返回条数不符（期望 ${input.length}，实际 ${data ? data.length : 0}）`);
        }
        if (data.every((x) => x && typeof x.index === "number")) data.sort((a, b) => a.index - b.index);
        const out = [];
        let dims = 0;
        for (const item of data) {
          const vec = item && item.embedding;
          if (!Array.isArray(vec) || !vec.length) throw new LlmError("嵌入接口返回了空向量");
          const arr = new Array(vec.length);
          for (let i = 0; i < vec.length; i++) {
            const n = Number(vec[i]);
            if (!Number.isFinite(n)) throw new LlmError("嵌入接口返回的向量包含非法数值");
            arr[i] = n;
          }
          if (!dims) dims = arr.length;
          else if (arr.length !== dims) throw new LlmError("嵌入接口返回的向量维度不一致");
          out.push(arr);
        }
        return { embeddings: out, model: j && j.model || String(model), usage: j && j.usage || null };
      }
      async function listModels2(provider, opts = {}) {
        const apiKey = provider.apiKey;
        if (!provider.baseUrl) throw new LlmError("未配置 Base URL");
        const ep = endpoints(provider);
        const res = await doRequest({
          url: ep.models,
          method: "GET",
          headers: authHeaders(provider, apiKey),
          timeoutMs: Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 2e4
        });
        const text = res.text;
        if (res.status >= 400) throw new LlmError(friendlyHttpError(res.status, text), { status: res.status });
        let j;
        try {
          j = JSON.parse(text);
        } catch {
          throw new LlmError("模型列表响应不是合法 JSON");
        }
        const arr = Array.isArray(j.data) ? j.data : Array.isArray(j.models) ? j.models : [];
        const ids = arr.map((x) => x.id || x.name || x.model).filter(Boolean);
        return [...new Set(ids)].sort();
      }
      function classifyTestError(err) {
        const status = err && err.status ? err.status : 0;
        const msg = err && (err.userMessage || err.message) || String(err || "");
        if (status === 401 || status === 403 || status === 404) return "config";
        if (/未配置|接口地址格式不正确|请填写 Base URL|请填写 API Key/.test(msg)) return "config";
        return "transient";
      }
      function testFailResult(err) {
        return {
          ok: false,
          kind: classifyTestError(err),
          status: err && err.status || 0,
          message: err && (err.userMessage || err.message) || String(err)
        };
      }
      async function testConnection2(provider) {
        const started = Date.now();
        try {
          const models = await listModels2(provider);
          return {
            ok: true,
            latency: Date.now() - started,
            models,
            message: `连接成功，共 ${models.length} 个模型`
          };
        } catch (e1) {
          const first = (provider.models || [])[0];
          if (first) {
            try {
              await chatCompletion(provider, first, {
                messages: [{ role: "user", content: "你好" }],
                maxTokens: 8,
                timeoutMs: 3e4
              });
              return {
                ok: true,
                latency: Date.now() - started,
                models: provider.models,
                message: "连接成功（该服务不支持模型列表接口，已用对话验证）"
              };
            } catch (e2) {
              return testFailResult(e2);
            }
          }
          return testFailResult(e1);
        }
      }
      module.exports = { LlmError, chatCompletion, transcribeAudio: transcribeAudio2, embedTexts: embedTexts2, listModels: listModels2, testConnection: testConnection2, endpoints, trimBase };
    }
  });

  // vendor-lib/llm.js
  var require_llm2 = __commonJS({
    "vendor-lib/llm.js"(exports, module) {
      "use strict";
      init_inject();
      var crypto2 = require_crypto();
      var native2 = require_native();
      var LlmError = class extends Error {
        constructor(message, { status = 0, detail = "" } = {}) {
          super(message);
          this.name = "LlmError";
          this.status = status;
          this.detail = detail;
          this.userMessage = message;
        }
      };
      function trimBase(baseUrl) {
        let b = String(baseUrl || "").trim();
        while (b.endsWith("/")) b = b.slice(0, -1);
        return b;
      }
      function endpoints(provider) {
        const base = trimBase(provider.baseUrl);
        if (provider.protocol === "anthropic") {
          const root = base.endsWith("/v1") ? base : `${base}/v1`;
          return { chat: `${root}/messages`, models: `${root}/models` };
        }
        return { chat: `${base}/chat/completions`, models: `${base}/models`, embeddings: `${base}/embeddings` };
      }
      function authHeaders(provider, apiKey) {
        if (provider.protocol === "anthropic") {
          return { "x-api-key": apiKey, "anthropic-version": "2023-06-01" };
        }
        return { Authorization: `Bearer ${apiKey}` };
      }
      function mapNetError(e) {
        if (e instanceof LlmError) return e;
        const msg = String(e && e.message || e || "");
        if (msg === "已取消" || e && e.code === "ECANCEL") return new LlmError("已取消", { status: -2 });
        if (/timeout|请求超时|超时/i.test(msg)) return new LlmError("请求超时，请检查网络或稍后重试");
        return new LlmError(`网络请求失败：${msg}`);
      }
      async function doRequest({ url, method = "POST", headers = {}, body = null, rawBody = null, timeoutMs = 18e4, signal, onHead, onChunk }) {
        let payload = null;
        if (rawBody != null) payload = import_buffer.Buffer.isBuffer(rawBody) ? rawBody : import_buffer.Buffer.from(String(rawBody));
        else if (body) payload = import_buffer.Buffer.from(JSON.stringify(body), "utf8");
        const h = { ...headers };
        if (payload) {
          if (!h["Content-Type"] && !h["content-type"]) h["Content-Type"] = "application/json";
          h["Content-Length"] = payload.length;
        }
        try {
          return await native2.nativeHttp({
            url: String(url),
            method,
            headers: h,
            body: payload,
            timeoutMs,
            signal,
            onHead,
            onChunk
          });
        } catch (e) {
          throw mapNetError(e);
        }
      }
      function extractErrorDetail(text) {
        try {
          const j = JSON.parse(text);
          const d = j.error && (j.error.message || (typeof j.error === "string" ? j.error : "")) || j.message || j.msg || j.error_description || "";
          if (d) return String(d).slice(0, 400);
        } catch {
        }
        return String(text || "").replace(/\s+/g, " ").slice(0, 300);
      }
      function friendlyHttpError(status, text) {
        const detail = extractErrorDetail(text);
        const tail = detail ? ` · ${detail}` : "";
        if (status === 401 || status === 403) return `鉴权失败（${status}）：API Key 无效或无权限${tail}`;
        if (status === 404) return `接口或模型不存在（404）：请检查 Base URL 与模型名${tail}`;
        if (status === 429) return `触发限流或额度不足（429），请稍后再试或检查余额${tail}`;
        if (status >= 500) return `服务商服务异常（${status}），请稍后再试${tail}`;
        if ((status === 400 || status === 422) && detail && !/context[_ ]length|上下文/i.test(detail) && /max_tokens|max_completion_tokens|max_output_tokens|max output token|output (?:length|tokens?) (?:limit|exceed)|最大输出|输出上限/i.test(detail)) {
          return `所选模型不支持本次请求的输出长度（${detail}）：请缩短篇幅或「目标字数」，或更换输出上限更高的模型`;
        }
        return `请求失败（${status}）${tail || "：未知错误"}`;
      }
      function contentForOpenAI(content) {
        if (!Array.isArray(content)) return String(content ?? "");
        const out = [];
        for (const part of content) {
          if (!part || typeof part !== "object") continue;
          if (part.type === "text") out.push({ type: "text", text: String(part.text || "") });
          else if (part.type === "image" && part.data) {
            out.push({ type: "image_url", image_url: { url: `data:${part.mediaType || "image/png"};base64,${part.data}` } });
          }
        }
        return out;
      }
      function contentToAnthropicBlocks(content) {
        if (Array.isArray(content)) {
          const blocks = [];
          for (const part of content) {
            if (!part || typeof part !== "object") continue;
            if (part.type === "text") blocks.push({ type: "text", text: String(part.text || "") });
            else if (part.type === "image" && part.data) {
              blocks.push({
                type: "image",
                source: { type: "base64", media_type: part.mediaType || "image/png", data: String(part.data) }
              });
            }
          }
          return blocks;
        }
        return [{ type: "text", text: String(content ?? "") }];
      }
      function buildOpenAIBody(model, messages, opts) {
        const body = {
          model,
          messages: (messages || []).map((m) => ({ role: m.role, content: contentForOpenAI(m.content) })),
          stream: !!opts.stream
        };
        if (opts.maxTokens) body.max_tokens = opts.maxTokens;
        if (typeof opts.temperature === "number") body.temperature = opts.temperature;
        return body;
      }
      function buildAnthropicBody(model, messages, opts) {
        const system = (messages || []).filter((m) => m.role === "system").map((m) => String(m.content ?? "")).join("\n\n");
        const msgs = [];
        for (const m of messages || []) {
          if (m.role === "system") continue;
          const role = m.role === "assistant" ? "assistant" : "user";
          const blocks = contentToAnthropicBlocks(m.content);
          if (msgs.length && msgs[msgs.length - 1].role === role) {
            msgs[msgs.length - 1].content = msgs[msgs.length - 1].content.concat(blocks);
          } else {
            msgs.push({ role, content: blocks });
          }
        }
        if (!msgs.length || msgs[0].role !== "user") msgs.unshift({ role: "user", content: [{ type: "text", text: "（对话开始）" }] });
        const body = {
          model,
          max_tokens: opts.maxTokens || 2048,
          messages: msgs,
          stream: !!opts.stream
        };
        if (system) body.system = system;
        if (typeof opts.temperature === "number") body.temperature = opts.temperature;
        return body;
      }
      async function chatCompletion(provider, model, opts = {}) {
        const apiKey = opts.apiKey != null ? opts.apiKey : provider.apiKey;
        if (!provider || !provider.baseUrl) throw new LlmError("未配置 Base URL，请到「设置 → 模型接入」完善");
        if (!apiKey) throw new LlmError("未配置 API Key，请到「设置 → 模型接入」完善");
        if (!model) throw new LlmError("未指定模型，请到「设置 → 模型分配」选择");
        const ep = endpoints(provider);
        const isAnthropic = provider.protocol === "anthropic";
        const stream = !!opts.stream;
        const body = isAnthropic ? buildAnthropicBody(model, opts.messages, opts) : buildOpenAIBody(model, opts.messages, opts);
        const headers = { ...authHeaders(provider, apiKey) };
        if (stream) headers.Accept = "text/event-stream";
        if (!stream) {
          const res2 = await doRequest({ url: ep.chat, method: "POST", headers, body, timeoutMs: opts.timeoutMs || 18e4, signal: opts.signal });
          if (res2.status >= 400) {
            throw new LlmError(friendlyHttpError(res2.status, res2.text), { status: res2.status, detail: res2.text });
          }
          const text = res2.text;
          let j;
          try {
            j = JSON.parse(text);
          } catch {
            throw new LlmError("响应不是合法 JSON：" + text.slice(0, 200));
          }
          if (j.error) throw new LlmError("服务返回错误：" + (j.error.message || JSON.stringify(j.error)));
          const content2 = isAnthropic ? Array.isArray(j.content) ? j.content.filter((c) => c.type === "text").map((c) => c.text).join("") : "" : j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || "";
          return { content: String(content2 || ""), usage: j.usage || null };
        }
        let content = "";
        let usage = null;
        let rawAll = "";
        let buf = "";
        let status = 0;
        let streamError = null;
        const onDelta = typeof opts.onDelta === "function" ? opts.onDelta : () => {
        };
        function handleLine(line) {
          if (!line || line.startsWith(":") || !line.startsWith("data:")) return;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") return;
          let j;
          try {
            j = JSON.parse(data);
          } catch {
            return;
          }
          if (isAnthropic) {
            if (j.type === "content_block_delta" && j.delta && j.delta.type === "text_delta" && j.delta.text) {
              content += j.delta.text;
              onDelta(j.delta.text);
            } else if (j.type === "message_delta" && j.usage) {
              usage = j.usage;
            } else if (j.type === "error") {
              streamError = new LlmError("服务返回错误：" + (j.error && j.error.message || JSON.stringify(j)));
            }
          } else {
            if (j.error) {
              streamError = new LlmError("服务返回错误：" + (j.error.message || JSON.stringify(j.error)));
              return;
            }
            const delta = j.choices && j.choices[0] && j.choices[0].delta ? j.choices[0].delta.content : null;
            let txt = "";
            if (typeof delta === "string") txt = delta;
            else if (Array.isArray(delta)) txt = delta.map((p) => p && p.text || "").join("");
            if (txt) {
              content += txt;
              onDelta(txt);
            }
            if (j.usage) usage = j.usage;
          }
        }
        const res = await doRequest({
          url: ep.chat,
          method: "POST",
          headers,
          body,
          timeoutMs: opts.timeoutMs || 18e4,
          signal: opts.signal,
          onHead: (head) => {
            status = head.status || 0;
          },
          onChunk: (chunk) => {
            if (status >= 400) return;
            rawAll += chunk;
            buf += chunk;
            let idx;
            while ((idx = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, idx).replace(/\r$/, "").trim();
              buf = buf.slice(idx + 1);
              handleLine(line);
            }
          }
        });
        if (res.status >= 400) {
          throw new LlmError(friendlyHttpError(res.status, res.text), { status: res.status, detail: res.text });
        }
        if (buf.trim()) handleLine(buf.trim());
        if (streamError) throw streamError;
        if (!content && rawAll.trim()) {
          try {
            const j = JSON.parse(rawAll);
            const c = isAnthropic ? Array.isArray(j.content) ? j.content.filter((x) => x.type === "text").map((x) => x.text).join("") : "" : j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || "";
            if (c) {
              content = c;
              onDelta(c);
            }
          } catch {
          }
        }
        return { content, usage };
      }
      async function transcribeAudio2(provider, model, opts = {}) {
        const apiKey = provider && provider.apiKey;
        if (!provider || !provider.baseUrl) throw new LlmError("未配置语音转写服务商，请到「设置 → 语音转文字」选择");
        if (provider.protocol === "anthropic") {
          throw new LlmError("当前语音转写仅支持 OpenAI 兼容协议服务商（需提供 /audio/transcriptions 接口）");
        }
        if (!apiKey) throw new LlmError("未配置语音转写服务商的 API Key");
        if (!model) throw new LlmError("未配置语音转写模型名（如 whisper-1）");
        const buf = opts.buffer;
        if (!import_buffer.Buffer.isBuffer(buf) || !buf.length) throw new LlmError("音频内容为空");
        if (buf.length > 25 * 1024 * 1024) throw new LlmError("音频超过 25 MB 上限，请压缩或分段后再试");
        const boundary = "----AmiAudio" + crypto2.randomBytes(10).toString("hex");
        const chunks = [];
        const field = (name, value) => {
          chunks.push(import_buffer.Buffer.from(`--${boundary}\r
Content-Disposition: form-data; name="${name}"\r
\r
${value}\r
`, "utf8"));
        };
        field("model", String(model));
        if (opts.language) field("language", String(opts.language).slice(0, 12));
        const filename = String(opts.filename || "audio.webm").replace(/[^\w.\-()\u4e00-\u9fa5]+/g, "_").slice(-80) || "audio.webm";
        const mime = String(opts.mime || "application/octet-stream");
        chunks.push(
          import_buffer.Buffer.from(
            `--${boundary}\r
Content-Disposition: form-data; name="file"; filename="${filename}"\r
Content-Type: ${mime}\r
\r
`,
            "utf8"
          )
        );
        chunks.push(buf);
        chunks.push(import_buffer.Buffer.from(`\r
--${boundary}--\r
`, "utf8"));
        const rawBody = import_buffer.Buffer.concat(chunks);
        const endpoint = `${trimBase(provider.baseUrl)}/audio/transcriptions`;
        const res = await doRequest({
          url: endpoint,
          method: "POST",
          headers: {
            ...authHeaders(provider, apiKey),
            "Content-Type": `multipart/form-data; boundary=${boundary}`
          },
          rawBody,
          timeoutMs: opts.timeoutMs || 18e4,
          signal: opts.signal
        });
        const text = res.text;
        if (res.status >= 400) {
          throw new LlmError(friendlyHttpError(res.status, text) + "（该服务商可能未开放语音转写接口）", {
            status: res.status,
            detail: text
          });
        }
        const ct = String(res.headers && res.headers["content-type"] || "");
        if (ct.includes("application/json")) {
          try {
            const j = JSON.parse(text);
            if (j && j.error) throw new LlmError("语音转写失败：" + (j.error.message || JSON.stringify(j.error)));
            if (j && typeof j.text === "string") return { text: j.text.trim() };
          } catch (e) {
            if (e instanceof LlmError) throw e;
          }
        }
        return { text: String(text || "").trim() };
      }
      async function embedTexts2(provider, model, texts, opts = {}) {
        const apiKey = provider && provider.apiKey;
        if (!provider || !provider.baseUrl) throw new LlmError("未配置语义检索服务商，请到「设置 → 语义检索」选择");
        if (provider.protocol === "anthropic") {
          throw new LlmError("语义检索仅支持 OpenAI 兼容协议服务商（需提供 /embeddings 接口）");
        }
        if (!apiKey) throw new LlmError("未配置语义检索服务商的 API Key");
        if (!model) throw new LlmError("未填写嵌入模型名（如 text-embedding-3-small / bge-m3）");
        const input = (Array.isArray(texts) ? texts : [texts]).map((t) => String(t == null ? "" : t));
        if (!input.length || input.some((t) => !t.trim())) throw new LlmError("没有可生成向量的文本");
        if (input.length > 64) throw new LlmError("单次最多生成 64 条向量，请分批调用");
        const endpoint = `${trimBase(provider.baseUrl)}/embeddings`;
        const res = await doRequest({
          url: endpoint,
          method: "POST",
          headers: authHeaders(provider, apiKey),
          body: { model: String(model), input },
          timeoutMs: opts.timeoutMs || 6e4,
          signal: opts.signal
        });
        const raw = res.text;
        if (res.status >= 400) {
          throw new LlmError(friendlyHttpError(res.status, raw) + "（该服务商可能未开放 /embeddings 接口）", {
            status: res.status,
            detail: raw
          });
        }
        let j;
        try {
          j = JSON.parse(raw);
        } catch {
          throw new LlmError("嵌入接口返回的不是有效 JSON");
        }
        if (j && j.error) throw new LlmError("嵌入接口返回错误：" + (j.error.message || JSON.stringify(j.error)).slice(0, 300));
        let data = j && Array.isArray(j.data) ? j.data.slice() : null;
        if (!data && j && Array.isArray(j.embeddings)) data = j.embeddings.map((embedding, index) => ({ index, embedding }));
        if (!data || data.length !== input.length) {
          throw new LlmError(`嵌入接口返回条数不符（期望 ${input.length}，实际 ${data ? data.length : 0}）`);
        }
        if (data.every((x) => x && typeof x.index === "number")) data.sort((a, b) => a.index - b.index);
        const out = [];
        let dims = 0;
        for (const item of data) {
          const vec = item && item.embedding;
          if (!Array.isArray(vec) || !vec.length) throw new LlmError("嵌入接口返回了空向量");
          const arr = new Array(vec.length);
          for (let i = 0; i < vec.length; i++) {
            const n = Number(vec[i]);
            if (!Number.isFinite(n)) throw new LlmError("嵌入接口返回的向量包含非法数值");
            arr[i] = n;
          }
          if (!dims) dims = arr.length;
          else if (arr.length !== dims) throw new LlmError("嵌入接口返回的向量维度不一致");
          out.push(arr);
        }
        return { embeddings: out, model: j && j.model || String(model), usage: j && j.usage || null };
      }
      async function listModels2(provider, opts = {}) {
        const apiKey = provider.apiKey;
        if (!provider.baseUrl) throw new LlmError("未配置 Base URL");
        const ep = endpoints(provider);
        const res = await doRequest({
          url: ep.models,
          method: "GET",
          headers: authHeaders(provider, apiKey),
          timeoutMs: Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 2e4
        });
        const text = res.text;
        if (res.status >= 400) throw new LlmError(friendlyHttpError(res.status, text), { status: res.status });
        let j;
        try {
          j = JSON.parse(text);
        } catch {
          throw new LlmError("模型列表响应不是合法 JSON");
        }
        const arr = Array.isArray(j.data) ? j.data : Array.isArray(j.models) ? j.models : [];
        const ids = arr.map((x) => x.id || x.name || x.model).filter(Boolean);
        return [...new Set(ids)].sort();
      }
      function classifyTestError(err) {
        const status = err && err.status ? err.status : 0;
        const msg = err && (err.userMessage || err.message) || String(err || "");
        if (status === 401 || status === 403 || status === 404) return "config";
        if (/未配置|接口地址格式不正确|请填写 Base URL|请填写 API Key/.test(msg)) return "config";
        return "transient";
      }
      function testFailResult(err) {
        return {
          ok: false,
          kind: classifyTestError(err),
          status: err && err.status || 0,
          message: err && (err.userMessage || err.message) || String(err)
        };
      }
      async function testConnection2(provider) {
        const started = Date.now();
        try {
          const models = await listModels2(provider);
          return {
            ok: true,
            latency: Date.now() - started,
            models,
            message: `连接成功，共 ${models.length} 个模型`
          };
        } catch (e1) {
          const first = (provider.models || [])[0];
          if (first) {
            try {
              await chatCompletion(provider, first, {
                messages: [{ role: "user", content: "你好" }],
                maxTokens: 8,
                timeoutMs: 3e4
              });
              return {
                ok: true,
                latency: Date.now() - started,
                models: provider.models,
                message: "连接成功（该服务不支持模型列表接口，已用对话验证）"
              };
            } catch (e2) {
              return testFailResult(e2);
            }
          }
          return testFailResult(e1);
        }
      }
      module.exports = { LlmError, chatCompletion, transcribeAudio: transcribeAudio2, embedTexts: embedTexts2, listModels: listModels2, testConnection: testConnection2, endpoints, trimBase };
    }
  });

  // vendor-lib/timeutil.js
  var require_timeutil = __commonJS({
    "vendor-lib/timeutil.js"(exports, module) {
      "use strict";
      init_inject();
      var WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
      function pad2(n) {
        return String(n).padStart(2, "0");
      }
      function parseLocalDT(s) {
        if (!s) return null;
        if (s instanceof Date) return Number.isNaN(s.getTime()) ? null : s;
        const m = String(s).trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{2}))?/);
        if (!m) return null;
        return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), 0, 0);
      }
      function fmtDT(d) {
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      }
      function fmtDate(d) {
        return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      }
      function startOfDay(d) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
      }
      function addDays(d, n) {
        const x = new Date(d.getTime());
        x.setDate(x.getDate() + n);
        return x;
      }
      function nowText(now = /* @__PURE__ */ new Date()) {
        return `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${WEEKDAYS[now.getDay()]} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
      }
      function normalizeDT(v) {
        const d = parseLocalDT(v);
        return d ? fmtDT(d) : null;
      }
      function expandSchedules(list, from, to) {
        const out = [];
        const fromMs = from.getTime();
        const toMs = to.getTime();
        for (const s of list || []) {
          const sStart = parseLocalDT(s.start);
          if (!sStart) continue;
          const sEnd = parseLocalDT(s.end);
          const durMs = sEnd ? Math.max(0, sEnd.getTime() - sStart.getTime()) : 0;
          const rep = s.repeat || "none";
          const push = (occStart) => {
            if (occStart.getTime() < fromMs || occStart.getTime() > toMs) return;
            const occEnd = durMs > 0 ? new Date(occStart.getTime() + durMs) : null;
            out.push({
              occKey: `${s.id}|${fmtDT(occStart)}`,
              id: s.id,
              title: s.title,
              note: s.note || "",
              allDay: !!s.allDay,
              repeat: rep,
              remindBefore: typeof s.remindBefore === "number" ? s.remindBefore : null,
              start: fmtDT(occStart),
              end: occEnd ? fmtDT(occEnd) : null,
              startMs: occStart.getTime(),
              endMs: occEnd ? occEnd.getTime() : null
            });
          };
          if (rep === "none") {
            push(sStart);
            continue;
          }
          const begin = startOfDay(new Date(Math.max(fromMs, sStart.getTime())));
          const limit = startOfDay(to);
          let d = new Date(begin.getTime());
          while (d.getTime() <= limit.getTime()) {
            const occStart = new Date(
              d.getFullYear(),
              d.getMonth(),
              d.getDate(),
              sStart.getHours(),
              sStart.getMinutes(),
              0,
              0
            );
            if (occStart.getTime() >= sStart.getTime()) {
              const matched = rep === "daily" || rep === "weekly" && occStart.getDay() === sStart.getDay() || rep === "monthly" && occStart.getDate() === sStart.getDate() || rep === "yearly" && occStart.getMonth() === sStart.getMonth() && occStart.getDate() === sStart.getDate();
              if (matched) push(occStart);
            }
            d = addDays(d, 1);
          }
        }
        out.sort((a, b) => a.startMs - b.startMs);
        return out;
      }
      function daysUntilDate(dateStr, now = /* @__PURE__ */ new Date()) {
        const s = String(dateStr || "").trim();
        const today = startOfDay(now);
        let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        if (m) {
          const d = new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0, 0);
          return Math.round((d.getTime() - today.getTime()) / 864e5);
        }
        m = s.match(/^(\d{1,2})-(\d{1,2})$/);
        if (m) {
          const mm = +m[1];
          const dd = +m[2];
          let d = new Date(today.getFullYear(), mm - 1, dd, 0, 0, 0, 0);
          if (d.getTime() < today.getTime()) d = new Date(today.getFullYear() + 1, mm - 1, dd, 0, 0, 0, 0);
          return Math.round((d.getTime() - today.getTime()) / 864e5);
        }
        return null;
      }
      function nextTodoDue(due, repeat) {
        const d = parseLocalDT(due);
        if (!d) return null;
        const rep = String(repeat || "none");
        if (rep === "none") return null;
        if (rep === "daily") return fmtDT(addDays(d, 1));
        if (rep === "weekly") return fmtDT(addDays(d, 7));
        if (rep === "monthly") {
          const day = d.getDate();
          const target = new Date(d.getFullYear(), d.getMonth() + 1, 1, d.getHours(), d.getMinutes(), 0, 0);
          const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
          target.setDate(Math.min(day, lastDay));
          return fmtDT(target);
        }
        if (rep === "yearly") {
          const target = new Date(d.getFullYear() + 1, d.getMonth(), 1, d.getHours(), d.getMinutes(), 0, 0);
          const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
          target.setDate(Math.min(d.getDate(), lastDay));
          return fmtDT(target);
        }
        return null;
      }
      function startOfWeek(d) {
        const s = startOfDay(d);
        const wd = s.getDay();
        return addDays(s, wd === 0 ? -6 : 1 - wd);
      }
      module.exports = {
        WEEKDAYS,
        pad2,
        parseLocalDT,
        fmtDT,
        fmtDate,
        startOfDay,
        addDays,
        startOfWeek,
        nowText,
        normalizeDT,
        expandSchedules,
        daysUntilDate,
        nextTodoDue
      };
    }
  });

  // vendor-lib/memorygov.js
  var require_memorygov = __commonJS({
    "vendor-lib/memorygov.js"(exports, module) {
      "use strict";
      init_inject();
      var T2 = require_timeutil();
      var KINDS = ["preference", "fact", "contact", "date"];
      var KIND_LABEL = { preference: "偏好", fact: "事实", contact: "联系人", date: "重要日期" };
      function normalizeDatePortable(s) {
        const m = String(s == null ? "" : s).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        if (!m) return null;
        return `${m[1]}-${T2.pad2(+m[2])}-${T2.pad2(+m[3])}`;
      }
      function normalizeDateField(v) {
        const s = String(v == null ? "" : v).trim();
        if (!s) return null;
        if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
          const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
          return `${m[1]}-${T2.pad2(+m[2])}-${T2.pad2(+m[3])}`;
        }
        if (/^\d{1,2}-\d{1,2}$/.test(s)) {
          const m = s.match(/^(\d{1,2})-(\d{1,2})$/);
          return `${T2.pad2(+m[1])}-${T2.pad2(+m[2])}`;
        }
        return null;
      }
      function normalizeMemory(m) {
        const src = m && typeof m === "object" ? m : {};
        const createdAt = String(src.createdAt || "");
        const rawExp = String(src.expiresAt || "").trim();
        return {
          ...src,
          id: src.id || "",
          kind: KINDS.includes(src.kind) ? src.kind : "fact",
          text: String(src.text || ""),
          date: src.date ? String(src.date) : null,
          pinned: !!src.pinned,
          expiresAt: /^\d{4}-\d{1,2}-\d{1,2}$/.test(rawExp) ? normalizeDatePortable(rawExp) : null,
          source: src.source === "chat" || src.source === "manual" ? src.source : src.source ? String(src.source) : "manual",
          createdAt,
          updatedAt: String(src.updatedAt || createdAt)
        };
      }
      function normalizeDatePortable(s) {
        const m = String(s || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        if (!m) return null;
        return `${m[1]}-${T2.pad2(+m[2])}-${T2.pad2(+m[3])}`;
      }
      function isExpired(m, now = /* @__PURE__ */ new Date()) {
        const exp = normalizeDatePortable(m && m.expiresAt);
        if (!exp) return false;
        return exp < T2.fmtDate(now);
      }
      function normalizeText(s) {
        return String(s == null ? "" : s).toLowerCase().replace(/^(用户|本人)/g, "").replace(/[\s\p{P}\p{S}]+/gu, "");
      }
      function bigrams(s) {
        const out = [];
        if (s.length <= 1) return s ? [s] : [];
        for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
        return out;
      }
      function similarity(a, b) {
        const x = normalizeText(a);
        const y = normalizeText(b);
        if (!x || !y) return 0;
        if (x === y) return 1;
        const bx = bigrams(x);
        const by = bigrams(y);
        if (!bx.length || !by.length) return 0;
        const map = /* @__PURE__ */ new Map();
        for (const g of bx) map.set(g, (map.get(g) || 0) + 1);
        let hit = 0;
        for (const g of by) {
          const n = map.get(g) || 0;
          if (n > 0) {
            hit++;
            map.set(g, n - 1);
          }
        }
        return 2 * hit / (bx.length + by.length);
      }
      function pickKeeper(group) {
        return group.slice().sort((a, b) => {
          if (!!b.pinned !== !!a.pinned) return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
          if (b.text.length !== a.text.length) return b.text.length - a.text.length;
          return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
        })[0];
      }
      function findDuplicateGroups(list, opts = {}) {
        const threshold = Number.isFinite(Number(opts.threshold)) ? Number(opts.threshold) : 0.82;
        const all = (Array.isArray(list) ? list : []).map(normalizeMemory).filter((m) => m.id && m.text.trim());
        const groups = [];
        const used = /* @__PURE__ */ new Set();
        for (let i = 0; i < all.length; i++) {
          if (used.has(all[i].id)) continue;
          const group = [all[i]];
          for (let j = i + 1; j < all.length; j++) {
            if (used.has(all[j].id)) continue;
            if (all[j].kind !== all[i].kind) continue;
            if (similarity(all[i].text, all[j].text) >= threshold) {
              group.push(all[j]);
              used.add(all[j].id);
            }
          }
          if (group.length >= 2) {
            used.add(all[i].id);
            const keeper = pickKeeper(group);
            const longest = group.slice().sort((a, b) => b.text.length - a.text.length)[0];
            const dateItem = group.find((x) => x.date);
            const expItem = group.find((x) => x.expiresAt);
            const sorted = group.slice().sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
            groups.push({
              keepId: keeper.id,
              removeIds: group.filter((x) => x.id !== keeper.id).map((x) => x.id),
              mergedText: longest.text,
              mergedDate: keeper.date || dateItem && dateItem.date || null,
              mergedExpiresAt: keeper.expiresAt || expItem && expItem.expiresAt || null,
              pinned: group.some((x) => x.pinned),
              kind: keeper.kind,
              items: sorted
            });
          }
        }
        return groups;
      }
      function queryTerms(query) {
        const q = String(query == null ? "" : query).toLowerCase();
        const parts = q.split(/[\s,，。、；;:：!?！？()（）【】\[\]"“”'‘’<>《》/\\|]+/).map((x) => x.trim()).filter((x) => x.length >= 2);
        const terms = new Set(parts);
        for (const p of parts) {
          if (/^[\u3400-\u9fff]+$/.test(p) && p.length >= 3) {
            for (let i = 0; i < p.length - 1; i++) terms.add(p.slice(i, i + 2));
          }
        }
        if (q.trim().length >= 2 && q.trim().length <= 24) terms.add(q.trim());
        return [...terms].slice(0, 24);
      }
      function selectForContext(list, query, opts = {}) {
        const limit = Number.isFinite(Number(opts.limit)) ? Math.max(1, Number(opts.limit)) : 16;
        const now = opts.now || /* @__PURE__ */ new Date();
        const active = (Array.isArray(list) ? list : []).map(normalizeMemory).filter((m) => m.text.trim() && !isExpired(m, now));
        const terms = queryTerms(query);
        const pinned = active.filter((m) => m.pinned).sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
        const rest = active.filter((m) => !m.pinned);
        const score = (m) => {
          if (!terms.length) return 0;
          const t = m.text.toLowerCase();
          let s = 0;
          for (const term of terms) {
            if (t.includes(term)) s += Math.min(4, term.length);
          }
          return s;
        };
        const matched = rest.map((m) => ({ m, s: score(m) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || String(b.m.updatedAt || "").localeCompare(String(a.m.updatedAt || ""))).map((x) => x.m);
        const recent = rest.slice().sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")));
        const out = [];
        const seen = /* @__PURE__ */ new Set();
        for (const arr of [pinned, matched, recent]) {
          for (const m of arr) {
            if (seen.has(m.id)) continue;
            seen.add(m.id);
            out.push(m);
            if (out.length >= limit) return out;
          }
        }
        return out;
      }
      module.exports = {
        KINDS,
        KIND_LABEL,
        normalizeMemory,
        normalizeExpiresAt: normalizeDatePortable,
        normalizeDateField,
        isExpired,
        normalizeText,
        similarity,
        findDuplicateGroups,
        queryTerms,
        selectForContext
      };
    }
  });

  // vendor-lib/limits.js
  var require_limits = __commonJS({
    "vendor-lib/limits.js"(exports, module) {
      "use strict";
      init_inject();
      var TEXT_LIMITS2 = Object.freeze({
        todoTitle: 120,
        todoNote: 1e4,
        todoSource: 30,
        subtaskText: 120,
        subtaskCount: 30,
        scheduleTitle: 120,
        scheduleNote: 1e4,
        memoryText: 500,
        meetingRaw: 1e5
      });
      module.exports = { TEXT_LIMITS: TEXT_LIMITS2 };
    }
  });

  // vendor-lib/todoops.js
  var require_todoops = __commonJS({
    "vendor-lib/todoops.js"(exports, module) {
      "use strict";
      init_inject();
      var T2 = require_timeutil();
      var { TEXT_LIMITS: TEXT_LIMITS2 } = require_limits();
      var TODO_REPEATS = ["none", "daily", "weekly", "monthly", "yearly"];
      function nowIso() {
        return (/* @__PURE__ */ new Date()).toISOString();
      }
      function normalizeSubtasks(db2, list) {
        if (!Array.isArray(list)) return [];
        const out = [];
        for (const raw of list.slice(0, TEXT_LIMITS2.subtaskCount)) {
          if (raw == null) continue;
          const text = String(typeof raw === "string" ? raw : raw.text || "").trim().slice(0, TEXT_LIMITS2.subtaskText);
          if (!text) continue;
          out.push({
            id: raw && raw.id ? String(raw.id) : db2.newId("st"),
            text,
            done: !!(raw && raw.done)
          });
        }
        return out;
      }
      function normalizeRepeat2(v) {
        return TODO_REPEATS.includes(v) ? v : "none";
      }
      function addTodo(db2, data = {}) {
        const title = String(data.title || "").trim().slice(0, TEXT_LIMITS2.todoTitle);
        if (!title) return null;
        const due = T2.normalizeDT(data.due) || null;
        let repeat = normalizeRepeat2(data.repeat);
        if (!due) repeat = "none";
        const now = nowIso();
        const item = {
          id: db2.newId("t"),
          title,
          due,
          priority: [1, 2, 3].includes(Number(data.priority)) ? Number(data.priority) : 2,
          done: false,
          doneAt: null,
          note: String(data.note || "").slice(0, TEXT_LIMITS2.todoNote),
          source: String(data.source || "手动").slice(0, TEXT_LIMITS2.todoSource),
          repeat,
          subtasks: normalizeSubtasks(db2, data.subtasks),
          createdAt: now,
          updatedAt: now
        };
        db2.todos.add(item);
        return item;
      }
      function updateTodo(db2, id, data = {}) {
        const before = db2.todos.find(id);
        if (!before) return null;
        const patch = {};
        if (data.title !== void 0) {
          const t = String(data.title).trim().slice(0, TEXT_LIMITS2.todoTitle);
          if (t) patch.title = t;
        }
        if (data.due !== void 0) patch.due = T2.normalizeDT(data.due) || null;
        if (data.priority !== void 0) {
          patch.priority = [1, 2, 3].includes(Number(data.priority)) ? Number(data.priority) : 2;
        }
        if (data.note !== void 0) patch.note = String(data.note).slice(0, TEXT_LIMITS2.todoNote);
        if (data.repeat !== void 0) patch.repeat = normalizeRepeat2(data.repeat);
        if (data.subtasks !== void 0) patch.subtasks = normalizeSubtasks(db2, data.subtasks);
        if (data.done !== void 0) {
          patch.done = !!data.done;
          patch.doneAt = patch.done ? nowIso() : null;
        }
        const nextDue = patch.due !== void 0 ? patch.due : before.due || null;
        const nextRepeat = patch.repeat !== void 0 ? normalizeRepeat2(patch.repeat) : normalizeRepeat2(before.repeat);
        if (!nextDue) patch.repeat = "none";
        else if (patch.repeat !== void 0) patch.repeat = nextRepeat;
        patch.updatedAt = nowIso();
        const updated = db2.todos.update(id, patch);
        let spawnedNext = null;
        const becameDone = patch.done === true && !before.done;
        if (becameDone && updated && nextRepeat !== "none" && updated.due) {
          const existingNext = before.generatedNextId ? db2.todos.find(before.generatedNextId) : null;
          if (!existingNext) {
            const dueNext = T2.nextTodoDue(updated.due, nextRepeat);
            if (dueNext) {
              const now = nowIso();
              spawnedNext = {
                id: db2.newId("t"),
                title: updated.title,
                due: dueNext,
                priority: updated.priority || 2,
                done: false,
                doneAt: null,
                note: updated.note || "",
                source: "重复",
                repeat: nextRepeat,
                subtasks: (updated.subtasks || []).map((st) => ({
                  id: db2.newId("st"),
                  text: st.text,
                  done: false
                })),
                repeatFromId: updated.id,
                createdAt: now,
                updatedAt: now
              };
              db2.todos.add(spawnedNext);
              const again = db2.todos.update(updated.id, { generatedNextId: spawnedNext.id });
              if (again) return { item: again, spawnedNext };
            }
          }
        }
        return { item: updated, spawnedNext };
      }
      module.exports = { TODO_REPEATS, normalizeSubtasks, normalizeRepeat: normalizeRepeat2, addTodo, updateTodo };
    }
  });

  // vendor-lib/search.js
  var require_search = __commonJS({
    "vendor-lib/search.js"(exports, module) {
      "use strict";
      init_inject();
      var T2 = require_timeutil();
      var memorygov2 = require_memorygov();
      var TYPE_ORDER = ["todo", "schedule", "doc", "meeting", "memory", "chat"];
      var TYPE_LABEL = {
        todo: "待办",
        schedule: "日程",
        doc: "文书",
        meeting: "纪要",
        memory: "记忆",
        chat: "对话"
      };
      var PAGE = {
        todo: "todo",
        schedule: "schedule",
        doc: "write",
        meeting: "minutes",
        memory: "memory",
        chat: "chat"
      };
      var STOP_WORDS = [
        "帮我",
        "请问",
        "一下",
        "查一下",
        "找一下",
        "看看",
        "告诉我",
        "是什么",
        "有什么",
        "有哪些",
        "怎么样",
        "怎么回事",
        "上次",
        "之前",
        "以前",
        "关于",
        "我的",
        "我在",
        "我想",
        "我们",
        "哪些",
        "什么",
        "怎么",
        "哪里",
        "哪天",
        "是否",
        "有没有",
        "那个",
        "这个",
        "那个"
      ].sort((a, b) => b.length - a.length);
      function norm(s) {
        return String(s == null ? "" : s).toLowerCase();
      }
      function stripStopWords(q) {
        let s = norm(q);
        for (const w of STOP_WORDS) s = s.split(w).join(" ");
        return s;
      }
      function deriveTerms(query) {
        const cleaned = stripStopWords(query).replace(/[\s\p{P}\p{S}]+/gu, " ").trim();
        const isQuestion = cleaned.length >= 8 && /[的了吗呢什么怎么哪些哪次]|我|上次|之前|帮我/.test(cleaned);
        let q = cleaned;
        if (isQuestion) {
          q = cleaned.split(/[的了吗呢啊吧呀我你他她它是在和与把被就给对从都也很还又请说写]+/).filter(Boolean).join(" ");
        }
        const out = /* @__PURE__ */ new Set();
        const parts = q ? q.split(/\s+/).filter(Boolean) : [];
        for (const part of parts) {
          if (part.length < 2) continue;
          out.add(part);
          if (/^[\u3400-\u9fff]+$/.test(part) && part.length >= 3) {
            for (let i = 0; i < part.length - 1; i++) out.add(part.slice(i, i + 2));
          }
        }
        const whole = norm(query).trim();
        if (!isQuestion && whole.length >= 2 && whole.length <= 30) out.add(whole);
        return [...out].filter((t) => t.length >= 2).slice(0, 24);
      }
      function resultText(result) {
        if (!result) return "";
        if (typeof result === "string") return result;
        const bits = [];
        if (result.summary) bits.push(String(result.summary));
        if (Array.isArray(result.topics)) {
          for (const t of result.topics) {
            if (!t) continue;
            const pts = Array.isArray(t.points) ? t.points.join("；") : "";
            bits.push(`${t.topic || ""}${pts ? "：" + pts : ""}`);
          }
        }
        if (Array.isArray(result.decisions) && result.decisions.length) bits.push("决议：" + result.decisions.join("；"));
        if (Array.isArray(result.actions) && result.actions.length) {
          bits.push(
            "行动项：" + result.actions.map((a) => `${a.owner || ""}${a.owner ? " " : ""}${a.title || a.name || ""}${a.due ? "（" + a.due + "）" : ""}`).join("；")
          );
        }
        return bits.join("\n");
      }
      function yn(v) {
        return v ? "已完成" : "未完成";
      }
      function collectRecords(db2) {
        const out = [];
        for (const t of db2.todos.all()) {
          const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
          const subText = subs.map((s) => `${s.done ? "✓" : "○"} ${s.text}`).join("；");
          out.push({
            type: "todo",
            id: t.id,
            title: t.title || "",
            body: [t.title, t.note, subText, t.source].filter(Boolean).join("\n"),
            date: t.due || t.createdAt || "",
            meta: `${t.due ? "截止 " + String(t.due).replace("T", " ") : "无截止时间"} · ${yn(t.done)}`
          });
        }
        for (const s of db2.schedules.all()) {
          const repeatLabel = { daily: "每天", weekly: "每周", monthly: "每月", yearly: "每年" }[s.repeat] || "";
          out.push({
            type: "schedule",
            id: s.id,
            title: s.title || "",
            body: [s.title, s.note].filter(Boolean).join("\n"),
            date: s.start || s.createdAt || "",
            meta: `${String(s.start || "").replace("T", " ")}${repeatLabel ? " · " + repeatLabel : ""}`
          });
        }
        for (const d of db2.docs.all()) {
          out.push({
            type: "doc",
            id: d.id,
            title: d.title || "未命名文书",
            body: String(d.content || ""),
            date: d.updatedAt || d.createdAt || "",
            meta: `文书 · ${String(d.content || "").length} 字`
          });
        }
        for (const m of db2.meetings.all()) {
          out.push({
            type: "meeting",
            id: m.id,
            title: m.title || "未命名会议",
            body: [m.title, m.attendees, m.raw, resultText(m.result)].filter(Boolean).join("\n"),
            date: m.date || m.updatedAt || m.createdAt || "",
            meta: `会议纪要${m.attendees ? " · " + m.attendees : ""}`
          });
        }
        for (const m of db2.memories.all()) {
          const mm = memorygov2.normalizeMemory(m);
          if (memorygov2.isExpired(mm)) continue;
          out.push({
            type: "memory",
            id: mm.id,
            title: mm.text,
            body: [mm.text, memorygov2.KIND_LABEL[mm.kind] || "记忆", mm.date || ""].filter(Boolean).join("\n"),
            date: mm.updatedAt || mm.createdAt || "",
            meta: `${memorygov2.KIND_LABEL[mm.kind] || "记忆"}${mm.date ? " · " + mm.date : ""}${mm.pinned ? " · 置顶" : ""}`
          });
        }
        for (const meta of db2.conversations.all()) {
          const detail = db2.getConversation(meta.id);
          const msgs = detail && Array.isArray(detail.messages) && detail.messages || [];
          const transcript = msgs.filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content).map((m) => `${m.role === "user" ? "我" : "助手"}：${String(m.content)}`).join("\n");
          out.push({
            type: "chat",
            id: meta.id,
            title: meta.title || "新对话",
            body: [meta.title, transcript].filter(Boolean).join("\n"),
            date: meta.updatedAt || meta.createdAt || "",
            meta: `对话 · ${Math.max(0, msgs.length)} 条消息`
          });
        }
        return out;
      }
      function scoreRecord(rec, terms, rawQuery) {
        const title = norm(rec.title);
        const body = norm(rec.body);
        const q = norm(rawQuery).trim();
        let score = 0;
        let matched = 0;
        if (q && title.includes(q)) score += 18;
        if (q && body.includes(q)) score += 8;
        for (const term of terms) {
          const inTitle = title.split(term).length - 1;
          const inBody = body.split(term).length - 1;
          if (inTitle || inBody) matched += 1;
          score += inTitle * (6 + Math.min(4, term.length)) + Math.min(4, inBody) * (2 + Math.min(3, term.length));
        }
        return { score, matched };
      }
      function makeSnippet(rec, terms) {
        const raw = String(rec.body || rec.title || "").replace(/\r/g, "");
        const flat = raw.replace(/\s+/g, " ").trim();
        if (!flat) return "";
        const lower = flat.toLowerCase();
        let first = -1;
        for (const term of terms) {
          const i = lower.indexOf(term);
          if (i >= 0 && (first < 0 || i < first)) first = i;
        }
        const maxLen = 150;
        if (flat.length <= maxLen) return flat;
        if (first < 0) return flat.slice(0, maxLen) + "…";
        const start = Math.max(0, first - 46);
        const end = Math.min(flat.length, start + maxLen);
        return (start > 0 ? "…" : "") + flat.slice(start, end) + (end < flat.length ? "…" : "");
      }
      function clipFlat(text, maxLen = 150) {
        const flat = String(text || "").replace(/\r/g, "").replace(/\s+/g, " ").trim();
        if (!flat) return "";
        if (flat.length <= maxLen) return flat;
        return flat.slice(0, maxLen - 1) + "…";
      }
      function keyOfRec(rec) {
        return rec.type + ":" + rec.id;
      }
      function searchLibrary(db2, query, opts = {}) {
        const q = String(query == null ? "" : query).trim();
        const type = opts.type && TYPE_ORDER.includes(opts.type) ? opts.type : "";
        const terms = deriveTerms(q);
        const semActive = !!opts.semanticScores && typeof opts.semanticScores.get === "function";
        const base = { ok: true, query: q, terms, total: 0, items: [], groups: [], semanticUsed: semActive };
        if (!q) return base;
        const records = collectRecords(db2).filter((r) => type ? r.type === type : true);
        let scored = [];
        for (const rec of records) {
          const sc = scoreRecord(rec, terms, q);
          if (!sc.score || !sc.matched) continue;
          scored.push({ rec, score: sc.score, matched: sc.matched });
        }
        if (semActive) {
          const kwKeys = new Set(scored.map((x) => keyOfRec(x.rec)));
          const merged = scored.map((x) => {
            const sem = opts.semanticScores.get(keyOfRec(x.rec));
            return {
              rec: x.rec,
              score: x.score + (sem ? sem.sim * 30 : 0),
              matched: x.matched,
              semantic: !!sem,
              semanticSim: sem ? sem.sim : 0,
              semanticSnippet: sem ? sem.snippet : ""
            };
          });
          if (opts.semanticScores.size > 0) {
            for (const rec of records) {
              const key = keyOfRec(rec);
              if (kwKeys.has(key)) continue;
              const sem = opts.semanticScores.get(key);
              if (!sem) continue;
              merged.push({
                rec,
                score: sem.sim * 30,
                matched: 0,
                semantic: true,
                semanticSim: sem.sim,
                semanticSnippet: sem.snippet || ""
              });
            }
          }
          merged.sort((a, b) => b.score - a.score || String(b.rec.date || "").localeCompare(String(a.rec.date || "")));
          scored = merged;
        } else {
          scored.sort((a, b) => b.score - a.score || String(b.rec.date || "").localeCompare(String(a.rec.date || "")));
        }
        const limited = scored.slice(0, 120);
        const items = limited.map(({ rec, score, matched, semantic, semanticSim, semanticSnippet }) => ({
          type: rec.type,
          typeLabel: TYPE_LABEL[rec.type],
          id: rec.id,
          title: rec.title,
          snippet: semantic && !matched ? clipFlat(semanticSnippet) : makeSnippet(rec, terms),
          date: rec.date ? String(rec.date).slice(0, 16).replace("T", " ") : "",
          meta: rec.meta || "",
          page: PAGE[rec.type],
          score,
          ...semantic ? { semantic: true, semanticSim: Number((semanticSim || 0).toFixed(3)) } : {}
        }));
        const groups = [];
        for (const tp of TYPE_ORDER) {
          const arr = items.filter((x) => x.type === tp);
          if (arr.length) groups.push({ type: tp, label: TYPE_LABEL[tp], count: arr.length, items: arr });
        }
        return { ...base, total: items.length, items, groups };
      }
      function buildQuestionContext(db2, question, opts = {}) {
        const limit = Number.isFinite(Number(opts.limit)) ? Math.max(1, Number(opts.limit)) : 6;
        const res = searchLibrary(db2, question, {
          semanticScores: opts.semanticScores
        });
        const hits = [];
        const seen = /* @__PURE__ */ new Set();
        const pushHit = (item, queryTerm) => {
          const key = item.type + ":" + item.id;
          if (seen.has(key) || hits.length >= limit) return;
          seen.add(key);
          hits.push({
            index: hits.length + 1,
            type: item.type,
            typeLabel: item.typeLabel || TYPE_LABEL[item.type] || "资料",
            id: item.id,
            title: item.title,
            snippet: item.snippet,
            date: item.date || "",
            meta: item.meta || "",
            page: PAGE[item.type] || "todo",
            queryTerm: queryTerm || ""
          });
        };
        for (const item of res.items) pushHit(item, "");
        if (hits.length < limit) {
          const mems = memorygov2.selectForContext(db2.memories.all(), question, { limit: 6 });
          for (const m of mems) {
            pushHit(
              {
                type: "memory",
                typeLabel: TYPE_LABEL.memory,
                id: m.id,
                title: m.text,
                snippet: m.text,
                date: m.date || "",
                meta: `${memorygov2.KIND_LABEL[m.kind] || "记忆"}${m.pinned ? " · 置顶" : ""}`,
                page: "memory"
              },
              ""
            );
          }
        }
        return { query: String(question || "").trim(), terms: res.terms, hits, total: res.total };
      }
      function formatHitContext(hits) {
        if (!hits || !hits.length) return "（本地资料中没有检索到直接相关的内容）";
        return hits.map((h) => `[${h.index}] 类型：${h.typeLabel}｜标题：${h.title}｜日期：${h.date || "未知"}
内容：${h.snippet}`).join("\n\n");
      }
      module.exports = {
        TYPE_ORDER,
        TYPE_LABEL,
        PAGE,
        collectRecords,
        deriveTerms,
        searchLibrary,
        buildQuestionContext,
        formatHitContext
      };
    }
  });

  // vendor-lib/agent.js
  var require_agent = __commonJS({
    "vendor-lib/agent.js"(exports, module) {
      "use strict";
      init_inject();
      var { chatCompletion } = require_llm2();
      var { decryptSecret: decryptSecret2 } = require_secrets();
      var T2 = require_timeutil();
      var memorygov2 = require_memorygov();
      var todoops2 = require_todoops();
      var { TEXT_LIMITS: TEXT_LIMITS2 } = require_limits();
      var searchLib2 = require_search();
      var ROLE_FALLBACK = {
        chat: ["chat", "smart", "fast"],
        fast: ["fast", "chat", "smart"],
        smart: ["smart", "chat", "fast"]
      };
      var MEMORY_KINDS = ["preference", "fact", "contact", "date"];
      var PRIORITY_LABEL = { 1: "高", 2: "中", 3: "低" };
      var REPEAT_LABEL = { none: "不重复", daily: "每天", weekly: "每周", monthly: "每月", yearly: "每年" };
      function findBalanced(s, openIdx) {
        const open = s[openIdx];
        const close = open === "{" ? "}" : "]";
        let depth = 0;
        let inStr = false;
        let esc = false;
        for (let i = openIdx; i < s.length; i++) {
          const c = s[i];
          if (inStr) {
            if (esc) esc = false;
            else if (c === "\\") esc = true;
            else if (c === '"') inStr = false;
            continue;
          }
          if (c === '"') {
            inStr = true;
            continue;
          }
          if (c === open) depth++;
          else if (c === close) {
            depth--;
            if (depth === 0) return s.slice(openIdx, i + 1);
          }
        }
        return null;
      }
      function extractJson(text) {
        if (!text) return null;
        const s = String(text).replace(/^\s*```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
        const tries = [s];
        for (const opener of ["{", "["]) {
          const i = s.indexOf(opener);
          if (i >= 0) {
            const seg = findBalanced(s, i);
            if (seg) tries.push(seg);
          }
        }
        for (const t of tries) {
          try {
            return JSON.parse(t);
          } catch {
          }
        }
        return null;
      }
      function normalizeDateStr(v) {
        const s = String(v || "").trim();
        if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s) || /^\d{1,2}-\d{1,2}$/.test(s)) return memorygov2.normalizeDateField(s) || s;
        return null;
      }
      function createAgent2({ db: db2 }) {
        function withKey(provider) {
          return { ...provider, apiKey: decryptSecret2(provider.apiKeyEnc) };
        }
        function resolveRole(role) {
          const settings = db2.settings.get();
          const order = ROLE_FALLBACK[role] || ROLE_FALLBACK.chat;
          const providers = db2.providers.all();
          for (const r of order) {
            const sel = settings.modelRoles && settings.modelRoles[r];
            if (!sel || !sel.providerId || !sel.model) continue;
            const p = providers.find((x) => x.id === sel.providerId);
            if (p) {
              return {
                roleUsed: r,
                model: sel.model,
                provider: withKey(p),
                providerId: p.id,
                providerName: p.name
              };
            }
          }
          return null;
        }
        async function callRole(role, messages, opts = {}) {
          const r = resolveRole(role);
          if (!r) {
            const err = new Error("未接入模型：请先到「设置 → 模型接入」添加服务商并分配模型");
            err.code = "NO_PROVIDER";
            throw err;
          }
          const res = await chatCompletion(r.provider, r.model, { ...opts, messages });
          return { ...res, providerName: r.providerName, model: r.model };
        }
        function buildContextDigest(now = /* @__PURE__ */ new Date(), query = "") {
          const out = [];
          const todayStart = T2.startOfDay(now);
          const todayEnd = new Date(todayStart.getTime() + 864e5 - 1);
          const occ = T2.expandSchedules(db2.schedules.all(), todayStart, todayEnd);
          if (occ.length) out.push("今日日程：" + occ.map((o) => `${o.allDay ? "全天" : o.start.slice(11, 16)} ${o.title}`).join("；"));
          else out.push("今日暂无日程。");
          const openTodos = db2.todos.all().filter((t) => !t.done);
          const horizon = new Date(todayStart.getTime() + 3 * 864e5);
          const soon = openTodos.filter((t) => !t.due || T2.parseLocalDT(t.due) <= horizon).sort((a, b) => {
            const da = a.due ? T2.parseLocalDT(a.due).getTime() : Infinity;
            const dbb = b.due ? T2.parseLocalDT(b.due).getTime() : Infinity;
            return da - dbb;
          }).slice(0, 6);
          if (soon.length) {
            out.push(
              "近期待办：" + soon.map((t) => `${t.title}${t.due ? `（${String(t.due).replace("T", " ")} 截止）` : ""}`).join("；")
            );
          }
          const mems = memorygov2.selectForContext(db2.memories.all(), query, { limit: 16, now });
          if (mems.length) {
            out.push("长期记忆：" + mems.map((m) => `${m.pinned ? "[置顶] " : ""}${m.text}`).join("；"));
          }
          if (query) {
            const qc = searchLib2.buildQuestionContext(db2, query, { limit: 5 });
            if (qc.hits.length) {
              out.push("本地资料摘录（回答时若引用请标注编号，如 [1]）：\n" + searchLib2.formatHitContext(qc.hits));
            }
          }
          return out.join("\n");
        }
        function buildChatSystem(query = "") {
          const s = db2.settings.get();
          const assistantName = s.assistantName || "阿秘";
          const now = /* @__PURE__ */ new Date();
          const lines = [];
          lines.push(`你是「${assistantName}」，${s.userName ? `用户「${s.userName}」` : "用户"}的私人 AI 秘书。`);
          if (assistantName !== "阿秘") {
            lines.push(`用户习惯叫你「${assistantName}」：需要自称或署名时用这个名字，但不必每句都带，保持自然。`);
          }
          lines.push("你的职业榜样是顶级高管秘书：守时、准确、简洁、有分寸、提前预判。");
          lines.push("行为准则：");
          lines.push("1. 先给结论，再给必要细节；不寒暄、不说空话。");
          lines.push("2. 回答时结合下方「当前情形」与「本地资料摘录」中真实的日程、待办、记忆、文书与纪要，不编造不存在的数据；引用资料时用 [1] 这样的编号标明出处。");
          lines.push("3. 不知道就直说；涉及对外发送、删除、付款等动作，先提醒用户确认。");
          lines.push("4. 默认用中文回答，除非用户要求其他语言。");
          lines.push(`当前时间：${T2.nowText(now)}。`);
          const ctx = buildContextDigest(now, query);
          if (ctx) lines.push("", "【当前情形】", ctx);
          return lines.join("\n");
        }
        function buildCommandSnapshot(now) {
          const lines = [];
          const todos = db2.todos.all().slice().sort((a, b) => {
            if (!!a.done !== !!b.done) return a.done ? 1 : -1;
            const da = a.due ? T2.parseLocalDT(a.due).getTime() : Infinity;
            const dbb = b.due ? T2.parseLocalDT(b.due).getTime() : Infinity;
            return da - dbb;
          }).slice(0, 80);
          if (todos.length) {
            lines.push("【可操作待办】");
            for (const t of todos) {
              lines.push(
                `id=${t.id} | 标题=${t.title} | 截止=${t.due || "无"} | 优先级=${PRIORITY_LABEL[t.priority] || "中"} | 状态=${t.done ? "已完成" : "未完成"} | 重复=${REPEAT_LABEL[t.repeat] || "不重复"}`
              );
            }
          }
          const schedules = db2.schedules.all().slice().sort((a, b) => String(b.start || "").localeCompare(String(a.start || ""))).slice(0, 80);
          if (schedules.length) {
            lines.push("【可操作日程】");
            for (const s of schedules) {
              lines.push(
                `id=${s.id} | 标题=${s.title} | 开始=${s.start || "无"} | 结束=${s.end || "无"} | 全天=${s.allDay ? "是" : "否"} | 重复=${REPEAT_LABEL[s.repeat] || "不重复"} | 备注=${String(s.note || "").slice(0, 60)}`
              );
            }
          }
          const memories = db2.memories.all().map(memorygov2.normalizeMemory).filter((m) => m.text && !memorygov2.isExpired(m, now)).slice(-80);
          if (memories.length) {
            lines.push("【可操作记忆】");
            for (const m of memories) {
              lines.push(
                `id=${m.id} | 类型=${memorygov2.KIND_LABEL[m.kind] || "事实"} | 内容=${m.text} | 日期=${m.date || "无"} | 有效期至=${m.expiresAt || "长期"}`
              );
            }
          }
          return lines.join("\n") || "（当前没有可操作的待办、日程或记忆）";
        }
        function intentSystem(now, mode = "create") {
          const assistantName = db2.settings.get().assistantName || "阿秘";
          const isCommand = mode === "command";
          const lines = [];
          lines.push("【指令解析器】");
          lines.push(`现在时间：${T2.nowText(now)}。`);
          lines.push(`你是「${assistantName}」秘书助手的指令解析器。判断用户的话里是否包含要记入系统的新事项，或者要对已有事项做的修改。`);
          lines.push("只输出严格 JSON（不要解释、不要 markdown 代码块）。");
          if (!isCommand) {
            lines.push('格式：{"items":[]}');
          } else {
            lines.push('格式：{"items":[],"ops":[]}');
          }
          lines.push("items 每个元素只能是以下三种之一：");
          lines.push('- {"type":"todo","title":"事项","due":"YYYY-MM-DD HH:mm" 或 null,"priority":1,"note":"","repeat":"none|daily|weekly|monthly|yearly"}   priority：1 高 / 2 中 / 3 低');
          lines.push('- {"type":"schedule","title":"事项","start":"YYYY-MM-DD HH:mm","end":null 或 "YYYY-MM-DD HH:mm","note":"","remindBefore":15}');
          lines.push('- {"type":"memory","kind":"preference|fact|contact|date","text":"内容","date":null 或 "MM-DD"}');
          lines.push("规则：");
          lines.push("1. 普通闲聊、提问、知识问答 → 输出空列表；");
          lines.push("2. 时间必须结合“现在时间”换算成绝对日期；没说时间的待办 due 为 null；无法确定日期时间的安排不要输出 schedule；");
          lines.push("3. “提醒我…要做某事” → todo；有明确日期时间点的会议/约会/安排 → schedule；明确要求“记住…”或透露值得长期记住的个人信息 → memory；");
          lines.push("4. 只提取明确表达的内容，不臆测。");
          if (isCommand) {
            lines.push("5. 只有在用户明确要求“新建/记一下/提醒我/记住/安排”时才放进 items；如果是在查询、完成、修改、延期、删除已有事项，只能用 ops，不要重复新建。");
            lines.push("ops 每个元素必须是以下之一，id 必须原样取自下方清单，不确定或找不到匹配项时不要输出该 op：");
            lines.push('- {"action":"complete_todo","id":"t_xxx"}');
            lines.push('- {"action":"update_todo","id":"t_xxx","title":"可选","due":"YYYY-MM-DD HH:mm 可选","priority":1,"note":"可选"}');
            lines.push('- {"action":"delete_todo","id":"t_xxx"}');
            lines.push('- {"action":"update_schedule","id":"s_xxx","title":"可选","start":"YYYY-MM-DD HH:mm 可选","end":"可选","note":"可选","remindBefore":15}');
            lines.push('- {"action":"delete_schedule","id":"s_xxx"}');
            lines.push('- {"action":"update_memory","id":"m_xxx","text":"可选","kind":"可选","date":"可选"}');
            lines.push('- {"action":"delete_memory","id":"m_xxx"}');
            lines.push("6. 修改日程时要同时给出修改后的 start（或 end）；重复日程改时间会影响整个重复系列。");
            lines.push("7. 删除类 op 会交给用户在界面上二次确认，你只需要给出目标 id。");
            lines.push("");
            lines.push(buildCommandSnapshot(now));
          }
          return lines.join("\n");
        }
        function sanitizeTodo(it) {
          const todo = todoops2.addTodo(db2, {
            title: it.title,
            due: it.due,
            priority: it.priority,
            note: it.note,
            repeat: it.repeat,
            source: "对话"
          });
          return todo;
        }
        function sanitizeSchedule(it) {
          const title = String(it.title || "").trim().slice(0, TEXT_LIMITS2.scheduleTitle);
          const start = T2.normalizeDT(it.start);
          if (!title || !start) return null;
          const schedule = {
            id: db2.newId("s"),
            title,
            start,
            end: T2.normalizeDT(it.end) || null,
            allDay: !!it.allDay,
            repeat: "none",
            remindBefore: Number.isFinite(Number(it.remindBefore)) ? Number(it.remindBefore) : 15,
            note: String(it.note || "").slice(0, TEXT_LIMITS2.scheduleNote),
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          db2.schedules.add(schedule);
          return schedule;
        }
        function sanitizeMemory(it) {
          const text = String(it.text || "").trim().slice(0, TEXT_LIMITS2.memoryText);
          if (!text) return null;
          const kind = MEMORY_KINDS.includes(it.kind) ? it.kind : "fact";
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const memory = {
            id: db2.newId("m"),
            kind,
            text,
            date: kind === "date" ? normalizeDateStr(it.date) : null,
            pinned: false,
            expiresAt: null,
            source: "chat",
            createdAt: now,
            updatedAt: now
          };
          db2.memories.add(memory);
          return memory;
        }
        function formatChangedLine(change) {
          const dueText = change.due ? `，截止 ${String(change.due).replace("T", " ")}` : "";
          const startText = change.start ? `，开始 ${String(change.start).replace("T", " ")}` : "";
          return `${change.action}${change.typeLabel}「${change.title}」${dueText}${startText}`;
        }
        function applyOp(op, out) {
          if (!op || typeof op !== "object") return;
          const action = String(op.action || "").trim();
          const id = String(op.id || "").trim();
          if (!action || !id) return;
          if (action === "complete_todo" || action === "update_todo") {
            const before = db2.todos.find(id);
            if (!before) return;
            const patch = {};
            if (action === "complete_todo") {
              patch.done = true;
            } else {
              if (op.title !== void 0 && String(op.title).trim()) patch.title = op.title;
              if (Object.prototype.hasOwnProperty.call(op, "due")) {
                if (op.due === null || op.due === "") patch.due = null;
                else {
                  const nd = T2.normalizeDT(op.due);
                  if (nd) patch.due = nd;
                }
              }
              if (op.priority !== void 0 && [1, 2, 3].includes(Number(op.priority))) patch.priority = Number(op.priority);
              if (op.note !== void 0) patch.note = op.note;
              if (op.done !== void 0) patch.done = !!op.done;
            }
            if (!Object.keys(patch).length) return;
            const res = todoops2.updateTodo(db2, id, patch);
            if (!res) return;
            const change = {
              type: "todo",
              typeLabel: "待办",
              action: action === "complete_todo" ? "已完成" : "已更新",
              id,
              title: res.item.title,
              due: action === "update_todo" && res.item.due ? res.item.due : null
            };
            if (res.spawnedNext) change.spawnedNext = { id: res.spawnedNext.id, title: res.spawnedNext.title, due: res.spawnedNext.due };
            out.changed.push(change);
            return;
          }
          if (action === "update_schedule") {
            const before = db2.schedules.find(id);
            if (!before) return;
            const patch = {};
            if (op.title !== void 0 && String(op.title).trim()) patch.title = String(op.title).trim().slice(0, TEXT_LIMITS2.scheduleTitle);
            if (op.start !== void 0) {
              const ns = T2.normalizeDT(op.start);
              if (ns) patch.start = ns;
            }
            if (op.end !== void 0) {
              if (op.end === null || op.end === "") patch.end = null;
              else {
                const ne = T2.normalizeDT(op.end);
                if (ne) patch.end = ne;
              }
            }
            if (op.note !== void 0) patch.note = String(op.note).slice(0, TEXT_LIMITS2.scheduleNote);
            if (op.remindBefore !== void 0 && Number.isFinite(Number(op.remindBefore))) patch.remindBefore = Number(op.remindBefore);
            if (!Object.keys(patch).length) return;
            const updated = db2.schedules.update(id, patch);
            if (!updated) return;
            out.changed.push({
              type: "schedule",
              typeLabel: "日程",
              action: "已更新",
              id,
              title: updated.title,
              start: updated.start
            });
            return;
          }
          if (action === "update_memory") {
            const before = db2.memories.find(id);
            if (!before) return;
            const patch = {};
            if (op.text !== void 0 && String(op.text).trim()) patch.text = String(op.text).trim().slice(0, TEXT_LIMITS2.memoryText);
            if (op.kind !== void 0 && MEMORY_KINDS.includes(op.kind)) patch.kind = op.kind;
            if (op.date !== void 0) patch.date = normalizeDateStr(op.date);
            if (op.expiresAt !== void 0) patch.expiresAt = op.expiresAt ? memorygov2.normalizeExpiresAt(op.expiresAt) : null;
            if (!Object.keys(patch).length) return;
            if (patch.kind && patch.kind !== "date") patch.date = null;
            patch.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
            const updated = db2.memories.update(id, patch);
            if (!updated) return;
            out.changed.push({
              type: "memory",
              typeLabel: "记忆",
              action: "已更新",
              id,
              title: updated.text
            });
            return;
          }
          if (action === "delete_todo" || action === "delete_schedule" || action === "delete_memory") {
            const type = action === "delete_todo" ? "todo" : action === "delete_schedule" ? "schedule" : "memory";
            const typeLabel = { todo: "待办", schedule: "日程", memory: "记忆" }[type];
            const target = type === "todo" ? db2.todos.find(id) : type === "schedule" ? db2.schedules.find(id) : db2.memories.find(id);
            if (!target) return;
            out.pending.push({
              action,
              id,
              type,
              typeLabel,
              title: String(target.title || target.text || "未命名").slice(0, 80)
            });
          }
        }
        function executeOps(ops = []) {
          const deleted = [];
          for (const op of Array.isArray(ops) ? ops : []) {
            if (!op || typeof op !== "object") continue;
            const action = String(op.action || "").trim();
            const id = String(op.id || "").trim();
            if (!id) continue;
            if (action === "delete_todo") {
              const t = db2.todos.find(id);
              if (!t) continue;
              db2.todos.remove(id);
              deleted.push({ type: "todo", typeLabel: "待办", id, title: t.title });
            } else if (action === "delete_schedule") {
              const s = db2.schedules.find(id);
              if (!s) continue;
              db2.schedules.remove(id);
              deleted.push({ type: "schedule", typeLabel: "日程", id, title: s.title });
            } else if (action === "delete_memory") {
              const m = db2.memories.find(id);
              if (!m) continue;
              db2.memories.remove(id);
              deleted.push({ type: "memory", typeLabel: "记忆", id, title: m.text || "未命名记忆" });
            }
          }
          return { ok: true, deleted };
        }
        async function runIntent(text, opts = {}) {
          const mode = opts && opts.mode === "command" ? "command" : "create";
          const now = /* @__PURE__ */ new Date();
          let out;
          try {
            out = await callRole(
              "fast",
              [
                { role: "system", content: intentSystem(now, mode) },
                { role: "user", content: String(text || "") }
              ],
              { maxTokens: mode === "command" ? 1400 : 800, temperature: 0.1 }
            );
          } catch (e) {
            if (e.code === "NO_PROVIDER") return { ok: false, code: "NO_PROVIDER", created: [], changed: [], pending: [] };
            return { ok: false, error: e.userMessage || e.message || String(e), created: [], changed: [], pending: [] };
          }
          const obj = extractJson(out.content);
          const items = Array.isArray(obj) ? obj : obj && Array.isArray(obj.items) ? obj.items : [];
          const ops = mode === "command" && obj && Array.isArray(obj.ops) ? obj.ops : [];
          const created = [];
          for (const it of items) {
            if (!it || typeof it !== "object") continue;
            if (it.type === "todo") {
              const t = sanitizeTodo(it);
              if (t) created.push({ type: "todo", id: t.id, title: t.title, due: t.due, priority: t.priority, repeat: t.repeat });
            } else if (it.type === "schedule") {
              const s = sanitizeSchedule(it);
              if (s) created.push({ type: "schedule", id: s.id, title: s.title, start: s.start, end: s.end });
            } else if (it.type === "memory") {
              const m = sanitizeMemory(it);
              if (m) created.push({ type: "memory", id: m.id, text: m.text, kind: m.kind });
            }
          }
          const outOps = { changed: [], pending: [] };
          for (const op of ops) applyOp(op, outOps);
          return { ok: true, created, changed: outOps.changed, pending: outOps.pending };
        }
        const MEMORY_SYSTEM = `【记忆提取】
从下面的对话中，提取用户值得长期记住的信息：个人偏好（preference）、常用事实（fact）、联系人与人物信息（contact）、重要日期（date，如生日、纪念日）。
只输出严格 JSON 数组，不要解释、不要 markdown：
[{"kind":"preference|fact|contact|date","text":"……","date":null 或 "MM-DD"}]
要求：没有可记的就输出 []；每条 text 自足、简短（不超过 60 字）、用第三人称陈述（如“用户喜欢简短直接的汇报”）；不要记录一次性事务（如“明天要开会”）。`;
        async function extractMemories(history) {
          const exists = resolveRole("fast") || resolveRole("chat");
          if (!exists) return { ok: false, added: [] };
          const payload = (history || []).slice(-6).map((m) => `${m.role === "user" ? "用户" : "助手"}：${m.content}`).join("\n");
          let out;
          try {
            out = await callRole(
              "fast",
              [
                { role: "system", content: MEMORY_SYSTEM },
                { role: "user", content: payload }
              ],
              { maxTokens: 500, temperature: 0.1 }
            );
          } catch {
            return { ok: false, added: [] };
          }
          const arr = extractJson(out.content);
          const list = Array.isArray(arr) ? arr : [];
          const now = /* @__PURE__ */ new Date();
          const seen = new Set(
            db2.memories.all().map(memorygov2.normalizeMemory).filter((m) => !memorygov2.isExpired(m, now)).map((m) => memorygov2.normalizeText(m.text)).filter(Boolean)
          );
          const added = [];
          for (const it of list) {
            if (!it || !it.text) continue;
            const text = String(it.text).trim().slice(0, TEXT_LIMITS2.memoryText);
            const key = memorygov2.normalizeText(text);
            if (!text || !key || seen.has(key)) continue;
            seen.add(key);
            const kind = MEMORY_KINDS.includes(it.kind) ? it.kind : "fact";
            const iso = (/* @__PURE__ */ new Date()).toISOString();
            const memory = {
              id: db2.newId("m"),
              kind,
              text,
              date: kind === "date" ? normalizeDateStr(it.date) : null,
              pinned: false,
              expiresAt: null,
              source: "chat",
              createdAt: iso,
              updatedAt: iso
            };
            db2.memories.add(memory);
            added.push(memory);
          }
          return { ok: true, added };
        }
        const IMAGE_SYSTEM = `【图片理解】
你是「阿秘」秘书，正在帮用户识别图片内容。
要求：
1. 先完整提取图片中可辨认的文字（保留标题、列表、表格等结构，用 Markdown 表达）；
2. 如果用户给了额外指令（如总结、提炼待办、改写），在提取文字之后按要求处理；
3. 看不清或不确定的地方明确标注「[看不清]」，不要编造；
4. 纯照片 / 截图没有文字时，客观描述画面要点。`;
        async function analyzeImage({ mediaType = "image/png", data = "", prompt = "", filename = "" } = {}) {
          const b64 = String(data || "").trim();
          if (!b64) return { ok: false, code: "EMPTY", error: "图片内容为空" };
          const r = resolveRole("chat");
          if (!r) return { ok: false, code: "NO_PROVIDER", error: "未接入模型：请先到「设置 → 模型接入」添加服务商并分配对话模型" };
          const extra = String(prompt || "").trim().slice(0, 2e3);
          const userPrompt = (extra ? `用户指令：${extra}

` : "") + (filename ? `图片文件名：${filename}

` : "") + "请处理这张图片：先提取图片中的文字，再按上面的指令输出。";
          let out;
          try {
            out = await callRole(
              "chat",
              [
                { role: "system", content: IMAGE_SYSTEM },
                {
                  role: "user",
                  content: [
                    { type: "text", text: userPrompt },
                    { type: "image", mediaType, data: b64 }
                  ]
                }
              ],
              { maxTokens: 2e3, temperature: 0.2, timeoutMs: 12e4 }
            );
          } catch (e) {
            const raw = e.userMessage || e.message || String(e);
            const looksUnsupported = e.code === "NO_PROVIDER" || /(image|vision|visual|multimodal|image_url|图片|视觉|多模态|unsupported|not support|不支持|invalid.*content|content.*type)/i.test(raw) || [400, 404, 415, 422].includes(Number(e.status));
            return {
              ok: false,
              code: e.code || null,
              error: looksUnsupported ? `当前对话模型（${r.model}）可能不支持图片理解，请在「设置 → 模型分档」把对话模型换成支持视觉的模型后重试。
原始错误：${raw}` : raw
            };
          }
          const text = String(out.content || "").trim();
          if (!text) return { ok: false, code: "EMPTY", error: "模型没有返回图片识别结果" };
          return { ok: true, text, model: out.model, providerName: out.providerName };
        }
        const ANSWER_SYSTEM = `【本地资料问答】
你是「阿秘」秘书的本地资料问答助手。只能依据给定的「本地资料摘录」和「当前情形」回答用户问题，不得编造未提供的数据、日期、人名或文书内容。
要求：
1. 先给直接结论，再列出必要依据；
2. 引用资料时在句末标注对应编号，如 [1]；不要引用不存在的编号；
3. 如果本地资料没有直接依据，明确说“本地资料里没有找到直接相关内容”，可以再给出不带事实断言的建议；
4. 用中文简洁回答，必要时用列表。`;
        async function answerFromLibrary(question, opts = {}) {
          const q = String(question || "").trim();
          if (!q) return { ok: false, code: "EMPTY", error: "请先输入问题" };
          const now = /* @__PURE__ */ new Date();
          const ctx = searchLib2.buildQuestionContext(db2, q, { limit: 6, semanticScores: opts.semanticScores });
          const digest = buildContextDigest(now, "");
          const userContent = [
            `问题：${q}`,
            "",
            "【本地资料摘录】",
            searchLib2.formatHitContext(ctx.hits),
            "",
            "【当前情形】",
            digest
          ].join("\n");
          let out;
          try {
            out = await callRole(
              "chat",
              [
                { role: "system", content: ANSWER_SYSTEM },
                { role: "user", content: userContent }
              ],
              { maxTokens: 1600, temperature: 0.2 }
            );
          } catch (e) {
            return {
              ok: false,
              code: e.code || null,
              error: e.userMessage || e.message || String(e),
              sources: ctx.hits
            };
          }
          const answer = String(out.content || "").trim();
          if (!answer) return { ok: false, code: "EMPTY", error: "模型返回为空", sources: ctx.hits };
          return { ok: true, answer, sources: ctx.hits, model: out.model, providerName: out.providerName };
        }
        const OUTLINE_SYSTEM = `【思维导图大纲】
你是顶级秘书，需要把一段内容提炼成便于汇报的思维导图大纲。
只输出严格 JSON（不要 markdown 代码块、不要任何解释），格式：
{"title":"中心主题（不超过 16 字）","children":[{"text":"一级分支","children":[{"text":"要点","children":[]}]}]}
要求：
1. 最多 4 层；一级分支 3–6 个；全文节点不超过 40 个；
2. 每个节点 text 不超过 18 字，用简洁名词短语，不要整句；
3. 只依据原文，不编造；中心主题优先使用给定标题；
4. 同级要点按重要程度排序。`;
        async function generateOutline({ title = "", text = "" } = {}) {
          const clean = String(text || "").trim().slice(0, 8e3);
          if (!clean) return { ok: false, code: "EMPTY", error: "内容为空，无法生成导图" };
          let out;
          try {
            out = await callRole(
              "fast",
              [
                { role: "system", content: OUTLINE_SYSTEM },
                { role: "user", content: `标题：${String(title || "").trim() || "（未指定）"}

内容：
${clean}` }
              ],
              { maxTokens: 1800, temperature: 0.2 }
            );
          } catch (e) {
            return { ok: false, code: e.code || null, error: e.userMessage || e.message || String(e) };
          }
          const obj = extractJson(out.content);
          if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
            return { ok: false, code: "BAD_FORMAT", error: "模型未返回有效的导图大纲" };
          }
          return { ok: true, outline: obj, model: out.model, providerName: out.providerName };
        }
        function reportSystem(period) {
          const isMonth = period === "month";
          return `【${isMonth ? "工作月报" : "工作周报"}】
你是顶级秘书，正在为老板撰写${isMonth ? "月度" : "周度"}工作汇报。只依据给定的本地数据统计撰写，不得编造未提供的数字、事项或人员。
输出 Markdown，结构固定：
# ${isMonth ? "月度工作汇报" : "本周工作汇报"}
## 一、总体概览
（3–4 条要点，包含关键数字：新增 / 完成待办、会议纪要、文书、日程等）
## 二、完成事项
（只列数据中给出的已完成事项；没有就写“本阶段暂无已完成的待办”）
## 三、未完成与风险
（列出逾期 / 未完成与临近截止事项；没有就如实说明）
## 四、${isMonth ? "下月" : "下周"}重点建议
（2–4 条可执行建议，紧扣上面的风险与未完成事项）
要求：正式、简洁、先结论；可用列表、加粗与简单表格；不要客套话。`;
        }
        async function generateReport({ period = "week", digest } = {}) {
          const p = period === "month" ? "month" : "week";
          let user = "";
          try {
            user = JSON.stringify(digest || {}, null, 2);
          } catch {
            user = String(digest || "");
          }
          if (user.length > 9e3) user = user.slice(0, 9e3) + "\n…（已截断）";
          let out;
          try {
            out = await callRole(
              "smart",
              [
                { role: "system", content: reportSystem(p) },
                { role: "user", content: `以下是本地统计与事项摘要（JSON）：
${user}` }
              ],
              { maxTokens: 1800, temperature: 0.3 }
            );
          } catch (e) {
            return { ok: false, code: e.code || null, error: e.userMessage || e.message || String(e) };
          }
          const content = String(out.content || "").trim();
          if (!content) return { ok: false, code: "EMPTY", error: "模型返回为空" };
          return { ok: true, content, model: out.model, providerName: out.providerName };
        }
        function getBrief(now = /* @__PURE__ */ new Date()) {
          const todayStart = T2.startOfDay(now);
          const tomorrowStart = T2.addDays(todayStart, 1);
          const todayEnd = new Date(tomorrowStart.getTime() - 1);
          const allSchedules = db2.schedules.all();
          const todaySchedules = T2.expandSchedules(allSchedules, todayStart, todayEnd);
          const upcomingSchedules = T2.expandSchedules(
            allSchedules,
            tomorrowStart,
            new Date(T2.addDays(tomorrowStart, 7).getTime() - 1)
          ).slice(0, 8);
          const todos = db2.todos.all();
          const open = todos.filter((t) => !t.done);
          const byDue = (a, b) => T2.parseLocalDT(a.due).getTime() - T2.parseLocalDT(b.due).getTime();
          const overdueTodos = open.filter((t) => t.due && T2.parseLocalDT(t.due) < now).sort(byDue);
          const todayTodos = open.filter((t) => t.due && T2.parseLocalDT(t.due) >= now && T2.parseLocalDT(t.due) <= todayEnd).sort(byDue);
          const restTodos = open.filter((t) => !t.due || T2.parseLocalDT(t.due) > todayEnd).sort((a, b) => {
            const da = a.due ? T2.parseLocalDT(a.due).getTime() : Infinity;
            const dbb = b.due ? T2.parseLocalDT(b.due).getTime() : Infinity;
            return da - dbb;
          }).slice(0, 6);
          const importantDates = db2.memories.all().map(memorygov2.normalizeMemory).filter((m) => m.kind === "date" && m.date && !memorygov2.isExpired(m, now)).map((m) => ({ ...m, daysUntil: T2.daysUntilDate(m.date, now) })).filter((x) => x.daysUntil != null && x.daysUntil >= 0 && x.daysUntil <= 30).sort((a, b) => a.daysUntil - b.daysUntil);
          const doneToday = todos.filter(
            (t) => t.done && t.doneAt && T2.parseLocalDT(t.doneAt) && T2.parseLocalDT(t.doneAt) >= todayStart
          ).length;
          const followUpLimit = new Date(now.getTime() + 24 * 60 * 60 * 1e3);
          const followUpTodos = open.filter((t) => t.followUp && t.due && T2.parseLocalDT(t.due) && T2.parseLocalDT(t.due) <= followUpLimit).sort(byDue);
          return {
            now: now.getTime(),
            todaySchedules,
            upcomingSchedules,
            overdueTodos,
            todayTodos,
            restTodos,
            followUpTodos,
            importantDates,
            stats: {
              todayCount: todaySchedules.length,
              openCount: open.length,
              overdueCount: overdueTodos.length,
              doneToday
            }
          };
        }
        return {
          resolveRole,
          callRole,
          buildChatSystem,
          buildContextDigest,
          runIntent,
          executeOps,
          extractMemories,
          answerFromLibrary,
          analyzeImage,
          generateOutline,
          generateReport,
          getBrief
        };
      }
      module.exports = { createAgent: createAgent2, extractJson, MEMORY_KINDS };
    }
  });

  // vendor-lib/scheduler.js
  var require_scheduler = __commonJS({
    "vendor-lib/scheduler.js"(exports, module) {
      "use strict";
      init_inject();
      var T2 = require_timeutil();
      var memorygov2 = require_memorygov();
      function createScheduler2({ db: db2, getBrief, notify, nowProvider }) {
        let timer = null;
        let startupTimer = null;
        function markFired(fired, key, nowMs) {
          fired[key] = nowMs;
          const cutoff = nowMs - 5 * 864e5;
          for (const k of Object.keys(fired)) {
            if (typeof fired[k] === "number" && fired[k] < cutoff) delete fired[k];
          }
        }
        function briefMsOf(now, settings) {
          const parts = String(settings.briefTime || "08:30").split(":");
          const hh = Number(parts[0]);
          const mm = Number(parts[1]);
          return new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate(),
            Number.isFinite(hh) ? hh : 8,
            Number.isFinite(mm) ? mm : 30,
            0,
            0
          ).getTime();
        }
        function check() {
          const now = nowProvider ? nowProvider() : /* @__PURE__ */ new Date();
          const nowMs = now.getTime();
          const fired = db2.fired.get();
          const snoozed = db2.snoozed.get();
          let dirty = false;
          let snoozedDirty = false;
          for (const k of Object.keys(snoozed)) {
            const until = snoozed[k] && T2.parseLocalDT(snoozed[k].until);
            if (!until || until.getTime() < nowMs - 5 * 864e5) {
              delete snoozed[k];
              snoozedDirty = true;
            }
          }
          const settings = db2.settings.get();
          const defaultBefore = Number(settings.remindBefore ?? 15);
          const briefAt = briefMsOf(now, settings);
          const todayStart = T2.startOfDay(now);
          const horizon = new Date(todayStart.getTime() + 2 * 864e5);
          const occ = T2.expandSchedules(db2.schedules.all(), todayStart, horizon);
          for (const o of occ) {
            const snoozeKey = `schedule|${o.occKey}`;
            const sn = snoozed[snoozeKey];
            if (sn && T2.parseLocalDT(sn.until)) {
              const untilMs = T2.parseLocalDT(sn.until).getTime();
              if (nowMs >= untilMs && nowMs < untilMs + 10 * 6e4) {
                const key = `snooze-sched|${o.occKey}|${sn.until}`;
                if (!fired[key]) {
                  notify({
                    title: "日程稍后提醒",
                    body: `${o.start.slice(11, 16)} ${o.title}`,
                    page: "schedule"
                  });
                  markFired(fired, key, nowMs);
                  dirty = true;
                }
              }
              continue;
            }
            if (o.allDay) {
              if (o.start.slice(0, 10) !== T2.fmtDate(now)) continue;
              const beforeMin2 = o.remindBefore != null ? Number(o.remindBefore) : defaultBefore;
              if (beforeMin2 < 0) continue;
              if (nowMs >= briefAt) {
                const key = `sched-allday|${o.occKey}`;
                if (!fired[key]) {
                  notify({ title: "全天日程", body: `今天：${o.title}`, page: "schedule" });
                  markFired(fired, key, nowMs);
                  dirty = true;
                }
              }
              continue;
            }
            const beforeMin = o.remindBefore != null ? Number(o.remindBefore) : defaultBefore;
            if (beforeMin < 0) continue;
            const beforeMs = beforeMin * 6e4;
            const remindAt = o.startMs - beforeMs;
            if (nowMs >= remindAt && nowMs < o.startMs + 6e4) {
              const key = `sched|${o.occKey}|${beforeMs}`;
              if (!fired[key]) {
                notify({
                  title: "日程提醒",
                  body: `${o.start.slice(11, 16)} ${o.title}${beforeMin > 0 ? `（${beforeMin} 分钟后开始）` : "（现在开始）"}`,
                  page: "schedule"
                });
                markFired(fired, key, nowMs);
                dirty = true;
              }
            }
          }
          for (const t of db2.todos.all()) {
            if (t.done || !t.due) continue;
            const due = T2.parseLocalDT(t.due);
            if (!due) continue;
            const dueMs = due.getTime();
            const snoozeKey = `todo|${t.id}|${t.due}`;
            const sn = snoozed[snoozeKey];
            if (sn && T2.parseLocalDT(sn.until)) {
              const untilMs = T2.parseLocalDT(sn.until).getTime();
              if (nowMs >= untilMs && nowMs < untilMs + 10 * 6e4) {
                const key = `snooze-todo|${t.id}|${t.due}|${sn.until}`;
                if (!fired[key]) {
                  notify({
                    title: "待办稍后提醒",
                    body: `${t.title}（${String(t.due).replace("T", " ")} 截止）`,
                    page: "todo"
                  });
                  markFired(fired, key, nowMs);
                  dirty = true;
                }
              }
              continue;
            }
            if (nowMs >= dueMs && nowMs < dueMs + 10 * 6e4) {
              const key = `todo|${t.id}|${t.due}`;
              if (!fired[key]) {
                notify({
                  title: "待办到期",
                  body: `${t.title}（${String(t.due).replace("T", " ")}）`,
                  page: "todo"
                });
                markFired(fired, key, nowMs);
                dirty = true;
              }
            }
          }
          const advanceDays = [7, 3, 1, 0];
          for (const raw of db2.memories.all()) {
            const m = memorygov2.normalizeMemory(raw);
            if (m.kind !== "date" || !m.date || memorygov2.isExpired(m, now)) continue;
            const days = T2.daysUntilDate(m.date, now);
            if (days == null || !advanceDays.includes(days)) continue;
            const key = `date|${m.id}|${T2.fmtDate(now)}|${days}`;
            if (!fired[key]) {
              notify({
                title: days === 0 ? "重要日子" : "重要日子提醒",
                body: days === 0 ? `今天是「${m.text}」` : `还有 ${days} 天是「${m.text}」（${m.date}）`,
                page: "memory"
              });
              markFired(fired, key, nowMs);
              dirty = true;
            }
          }
          if (nowMs >= briefAt) {
            const key = `brief|${T2.fmtDate(now)}`;
            if (!fired[key]) {
              try {
                const b = getBrief();
                const bits = [];
                bits.push(`今日日程 ${b.stats.todayCount} 个`);
                bits.push(`待办 ${b.stats.openCount} 项${b.stats.overdueCount ? `（已逾期 ${b.stats.overdueCount} 项）` : ""}`);
                if (b.todaySchedules.length) {
                  const first = b.todaySchedules[0];
                  bits.push(`第一项：${first.allDay ? "全天" : first.start.slice(11, 16)} ${first.title}`);
                }
                notify({ title: "今日简报", body: bits.join(" · "), page: "today" });
              } catch (e) {
                console.error("brief notify failed", e);
              }
              markFired(fired, key, nowMs);
              dirty = true;
            }
            const followKey = `followup|${T2.fmtDate(now)}`;
            if (!fired[followKey]) {
              const followLimit = nowMs + 24 * 60 * 60 * 1e3;
              const dueFollow = db2.todos.all().filter((t) => {
                if (t.done || !t.followUp || !t.due) return false;
                const d = T2.parseLocalDT(t.due);
                return !!d && d.getTime() <= followLimit;
              }).sort((a, b) => T2.parseLocalDT(a.due).getTime() - T2.parseLocalDT(b.due).getTime());
              if (dueFollow.length) {
                const names = dueFollow.slice(0, 3).map((t) => t.title);
                notify({
                  title: "行动项跟进",
                  body: `${dueFollow.length} 项会议行动项待跟进：${names.join("、")}${dueFollow.length > 3 ? " 等" : ""}`,
                  page: "todo"
                });
              }
              markFired(fired, followKey, nowMs);
              dirty = true;
            }
          }
          if (dirty) db2.fired.set(fired);
          if (snoozedDirty) db2.snoozed.set(snoozed);
        }
        function start() {
          if (timer) return;
          startupTimer = setTimeout(() => {
            startupTimer = null;
            try {
              check();
            } catch (e) {
              console.error("scheduler check failed", e);
            }
          }, 4e3);
          timer = setInterval(() => {
            try {
              check();
            } catch (e) {
              console.error("scheduler check failed", e);
            }
          }, 2e4);
        }
        function stop() {
          if (startupTimer) {
            clearTimeout(startupTimer);
            startupTimer = null;
          }
          if (timer) {
            clearInterval(timer);
            timer = null;
          }
        }
        return { start, stop, check };
      }
      module.exports = { createScheduler: createScheduler2 };
    }
  });

  // vendor-lib/stats.js
  var require_stats = __commonJS({
    "vendor-lib/stats.js"(exports, module) {
      "use strict";
      init_inject();
      var T2 = require_timeutil();
      function startOfDay(d) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
      }
      function addDays(d, n) {
        const x = new Date(d.getTime());
        x.setDate(x.getDate() + n);
        return x;
      }
      function mondayStart(d) {
        const s = startOfDay(d);
        const wd = s.getDay();
        const diff = wd === 0 ? -6 : 1 - wd;
        return addDays(s, diff);
      }
      function toMs(v) {
        if (!v) return NaN;
        const d = v instanceof Date ? v : T2.parseLocalDT(v);
        if (d) return d.getTime();
        const t = new Date(v).getTime();
        return Number.isNaN(t) ? NaN : t;
      }
      function inRange(ms, fromMs, toMsV) {
        return Number.isFinite(ms) && ms >= fromMs && ms <= toMsV;
      }
      function pct(done, total) {
        if (!total) return null;
        return Math.round(done / total * 100);
      }
      function createStats2(db2) {
        function rawData() {
          return {
            todos: db2.todos.all(),
            schedules: db2.schedules.all(),
            meetings: db2.meetings.all(),
            docs: db2.docs.all(),
            memories: db2.memories.all(),
            conversations: db2.conversations.all()
          };
        }
        function countRange(data, fromMs, toMsV) {
          let todosCreated = 0;
          let todosDone = 0;
          for (const t of data.todos) {
            if (inRange(toMs(t.createdAt), fromMs, toMsV)) todosCreated++;
            if (t.done && inRange(toMs(t.doneAt), fromMs, toMsV)) todosDone++;
          }
          const schedules = T2.expandSchedules(data.schedules, new Date(fromMs), new Date(toMsV)).length;
          let meetings = 0;
          for (const m of data.meetings) {
            const ms = toMs(m.date) || toMs(m.updatedAt) || toMs(m.createdAt);
            if (inRange(ms, fromMs, toMsV)) meetings++;
          }
          let docs = 0;
          for (const d of data.docs) {
            const ms = toMs(d.updatedAt) || toMs(d.createdAt);
            if (inRange(ms, fromMs, toMsV)) docs++;
          }
          let chats = 0;
          for (const c of data.conversations) {
            const ms = toMs(c.updatedAt) || toMs(c.createdAt);
            if (inRange(ms, fromMs, toMsV)) chats++;
          }
          return {
            fromMs,
            toMs: toMsV,
            todosCreated,
            todosDone,
            schedules,
            meetings,
            docs,
            chats
          };
        }
        function computeStats(now = /* @__PURE__ */ new Date()) {
          const data = rawData();
          const nowMs = now.getTime();
          const todayStart = startOfDay(now).getTime();
          const tomorrowStart = addDays(startOfDay(now), 1).getTime();
          const thisMonday = mondayStart(now);
          const weeks = [];
          for (let k = 11; k >= 0; k--) {
            const ws = addDays(thisMonday, -7 * k);
            const we = addDays(ws, 7);
            const fromMs = ws.getTime();
            const toMsV = we.getTime() - 1;
            let created = 0;
            let completed = 0;
            for (const t of data.todos) {
              if (inRange(toMs(t.createdAt), fromMs, toMsV)) created++;
              if (t.done && inRange(toMs(t.doneAt), fromMs, toMsV)) completed++;
            }
            weeks.push({
              label: ws.getMonth() + 1 + "/" + ws.getDate(),
              startMs: fromMs,
              endMs: toMsV,
              created,
              completed,
              schedules: T2.expandSchedules(data.schedules, ws, new Date(toMsV)).length
            });
          }
          const todos = data.todos;
          const done = todos.filter((t) => t.done);
          const open = todos.filter((t) => !t.done);
          const overdue = open.filter((t) => t.due && toMs(t.due) < nowMs);
          const doing = open.length - overdue.length;
          const priorityCounts = [0, 0, 0];
          todos.forEach((t) => {
            const p = [1, 2, 3].includes(Number(t.priority)) ? Number(t.priority) : 2;
            priorityCounts[p - 1]++;
          });
          const actionTodos = todos.filter((t) => t.source === "纪要" || /^来自会议纪要/.test(String(t.note || "")));
          const actionDone = actionTodos.filter((t) => t.done).length;
          const w12Start = addDays(thisMonday, -7 * 11);
          const w12End = new Date(addDays(thisMonday, 7).getTime() - 1);
          const occ = T2.expandSchedules(data.schedules, w12Start, w12End);
          const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
          occ.forEach((o) => {
            const d = T2.parseLocalDT(o.start);
            if (!d) return;
            const wd = d.getDay();
            weekdayCounts[wd === 0 ? 6 : wd - 1]++;
          });
          const w4Start = addDays(thisMonday, -7 * 3).getTime();
          const w12StartMs = w12Start.getTime();
          const weekEnd = w12End.getTime();
          const d7Start = startOfDay(addDays(now, -6)).getTime();
          const d30Start = startOfDay(addDays(now, -29)).getTime();
          return {
            generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
            nowMs,
            overview: {
              todosTotal: todos.length,
              todosDone: done.length,
              todosOpen: open.length,
              todosOverdue: overdue.length,
              todoRate: pct(done.length, todos.length),
              actionTotal: actionTodos.length,
              actionDone,
              actionRate: pct(actionDone, actionTodos.length),
              meetingsTotal: data.meetings.length,
              docsTotal: data.docs.length,
              memoriesTotal: data.memories.length,
              conversationsTotal: data.conversations.length
            },
            weeks,
            weekdayCounts,
            priorityCounts,
            statusCounts: { done: done.length, doing: Math.max(0, doing), overdue: overdue.length },
            ranges: {
              w4: countRange(data, w4Start, nowMs),
              w12: countRange(data, w12StartMs, weekEnd),
              d7: countRange(data, d7Start, nowMs),
              d30: countRange(data, d30Start, nowMs)
            },
            today: {
              schedules: T2.expandSchedules(data.schedules, new Date(todayStart), new Date(tomorrowStart - 1)).length,
              doneTodos: todos.filter((t) => t.done && inRange(toMs(t.doneAt), todayStart, tomorrowStart - 1)).length
            }
          };
        }
        function buildReportDigest(period = "week", now = /* @__PURE__ */ new Date()) {
          const isMonth = period === "month";
          const data = rawData();
          const stats = computeStats(now);
          const nowMs = now.getTime();
          const range = isMonth ? stats.ranges.d30 : stats.ranges.d7;
          const fromMs = range.fromMs;
          const toMsV = range.toMs;
          const doneTodos = data.todos.filter((t) => t.done && inRange(toMs(t.doneAt), fromMs, toMsV)).sort((a, b) => (toMs(b.doneAt) || 0) - (toMs(a.doneAt) || 0)).slice(0, 20).map((t) => ({ title: t.title, doneAt: String(t.doneAt || "").slice(0, 10) }));
          const overdueTodos = data.todos.filter((t) => !t.done && t.due && toMs(t.due) < nowMs).sort((a, b) => (toMs(a.due) || 0) - (toMs(b.due) || 0)).slice(0, 12).map((t) => ({ title: t.title, due: String(t.due).replace("T", " "), priority: t.priority || 2 }));
          const openTodos = data.todos.filter((t) => !t.done);
          const highOpen = openTodos.filter((t) => Number(t.priority) === 1).slice(0, 10).map((t) => t.title);
          const weekEnd = addDays(startOfDay(now), 8);
          const upcomingSchedules = T2.expandSchedules(data.schedules, startOfDay(now), weekEnd).slice(0, 12).map((o) => ({
            title: o.title,
            start: String(o.start).replace("T", " "),
            allDay: !!o.allDay
          }));
          const meetings = data.meetings.filter((m) => inRange(toMs(m.date) || toMs(m.updatedAt) || toMs(m.createdAt), fromMs, toMsV)).slice(0, 10).map((m) => ({
            title: m.title,
            date: m.date || "",
            actions: m.result && Array.isArray(m.result.actions) ? m.result.actions.length : 0
          }));
          const docs = data.docs.filter((d) => inRange(toMs(d.updatedAt) || toMs(d.createdAt), fromMs, toMsV)).slice(0, 10).map((d) => ({ title: d.title, updatedAt: String(d.updatedAt || "").slice(0, 10) }));
          const fmt = (d) => T2.fmtDate(d);
          return {
            period: isMonth ? "month" : "week",
            periodLabel: isMonth ? "近 30 天" : "近 7 天",
            fromDate: fmt(new Date(fromMs)),
            toDate: fmt(now),
            range,
            overview: stats.overview,
            todoStats: {
              total: stats.overview.todosTotal,
              done: stats.overview.todosDone,
              open: stats.overview.todosOpen,
              overdue: stats.overview.todosOverdue,
              rate: stats.overview.todoRate
            },
            actionTodos: { total: stats.overview.actionTotal, done: stats.overview.actionDone, rate: stats.overview.actionRate },
            doneTodos,
            overdueTodos,
            highOpen,
            upcomingSchedules,
            meetings,
            docs,
            recentWeeks: stats.weeks.slice(-4).map((w) => ({
              week: w.label,
              created: w.created,
              completed: w.completed,
              schedules: w.schedules
            })),
            weekdayCounts: stats.weekdayCounts,
            priorityCounts: stats.priorityCounts
          };
        }
        return { computeStats, buildReportDigest };
      }
      module.exports = { createStats: createStats2, startOfDay, mondayStart };
    }
  });

  // node_modules/fflate/lib/browser.cjs
  var require_browser = __commonJS({
    "node_modules/fflate/lib/browser.cjs"(exports) {
      "use strict";
      init_inject();
      exports.deflate = deflate;
      exports.deflateSync = deflateSync;
      exports.inflate = inflate;
      exports.inflateSync = inflateSync;
      exports.gzip = gzip;
      exports.compress = gzip;
      exports.gzipSync = gzipSync;
      exports.compressSync = gzipSync;
      exports.gunzip = gunzip;
      exports.gunzipSync = gunzipSync;
      exports.zlib = zlib;
      exports.zlibSync = zlibSync;
      exports.unzlib = unzlib;
      exports.unzlibSync = unzlibSync;
      exports.gzip = gzip;
      exports.compress = gzip;
      exports.decompress = decompress;
      exports.decompressSync = decompressSync;
      exports.strToU8 = strToU8;
      exports.strFromU8 = strFromU8;
      exports.zip = zip;
      exports.zipSync = zipSync;
      exports.unzip = unzip;
      exports.unzipSync = unzipSync;
      var ch2 = {};
      var node_worker_1 = {};
      node_worker_1["default"] = (function(c, id, msg, cb) {
        var w = new Worker(ch2[id] || (ch2[id] = URL.createObjectURL(new Blob([
          c + ';addEventListener("error",function(e){e=e.error;postMessage({$e$:[e.message,e.code,e.stack]})})'
        ], { type: "text/javascript" }))));
        w.onmessage = function(e) {
          var d = e.data, ed = d.$e$;
          if (ed) {
            var err2 = new Error(ed[0]);
            err2["code"] = ed[1];
            err2.stack = ed[2];
            cb(err2, null);
          } else
            cb(null, d);
        };
        w.postMessage(msg);
        return w;
      });
      var u8 = Uint8Array;
      var u16 = Uint16Array;
      var i32 = Int32Array;
      var fleb = new u8([
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        1,
        1,
        1,
        1,
        2,
        2,
        2,
        2,
        3,
        3,
        3,
        3,
        4,
        4,
        4,
        4,
        5,
        5,
        5,
        5,
        0,
        /* unused */
        0,
        0,
        /* impossible */
        0
      ]);
      var fdeb = new u8([
        0,
        0,
        0,
        0,
        1,
        1,
        2,
        2,
        3,
        3,
        4,
        4,
        5,
        5,
        6,
        6,
        7,
        7,
        8,
        8,
        9,
        9,
        10,
        10,
        11,
        11,
        12,
        12,
        13,
        13,
        /* unused */
        0,
        0
      ]);
      var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
      var freb = function(eb, start) {
        var b = new u16(31);
        for (var i2 = 0; i2 < 31; ++i2) {
          b[i2] = start += 1 << eb[i2 - 1];
        }
        var r = new i32(b[30]);
        for (var i2 = 1; i2 < 30; ++i2) {
          for (var j = b[i2]; j < b[i2 + 1]; ++j) {
            r[j] = j - b[i2] << 5 | i2;
          }
        }
        return { b, r };
      };
      var _a = freb(fleb, 2);
      var fl = _a.b;
      var revfl = _a.r;
      fl[28] = 258, revfl[258] = 28;
      var _b = freb(fdeb, 0);
      var fd = _b.b;
      var revfd = _b.r;
      var rev = new u16(32768);
      for (i = 0; i < 32768; ++i) {
        x = (i & 43690) >> 1 | (i & 21845) << 1;
        x = (x & 52428) >> 2 | (x & 13107) << 2;
        x = (x & 61680) >> 4 | (x & 3855) << 4;
        rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
      }
      var x;
      var i;
      var hMap = (function(cd, mb, r) {
        var s = cd.length;
        var i2 = 0;
        var l = new u16(mb);
        for (; i2 < s; ++i2) {
          if (cd[i2])
            ++l[cd[i2] - 1];
        }
        var le = new u16(mb);
        for (i2 = 1; i2 < mb; ++i2) {
          le[i2] = le[i2 - 1] + l[i2 - 1] << 1;
        }
        var co;
        if (r) {
          co = new u16(1 << mb);
          var rvb = 15 - mb;
          for (i2 = 0; i2 < s; ++i2) {
            if (cd[i2]) {
              var sv = i2 << 4 | cd[i2];
              var r_1 = mb - cd[i2];
              var v = le[cd[i2] - 1]++ << r_1;
              for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
                co[rev[v] >> rvb] = sv;
              }
            }
          }
        } else {
          co = new u16(s);
          for (i2 = 0; i2 < s; ++i2) {
            if (cd[i2]) {
              co[i2] = rev[le[cd[i2] - 1]++] >> 15 - cd[i2];
            }
          }
        }
        return co;
      });
      var flt = new u8(288);
      for (i = 0; i < 144; ++i)
        flt[i] = 8;
      var i;
      for (i = 144; i < 256; ++i)
        flt[i] = 9;
      var i;
      for (i = 256; i < 280; ++i)
        flt[i] = 7;
      var i;
      for (i = 280; i < 288; ++i)
        flt[i] = 8;
      var i;
      var fdt = new u8(32);
      for (i = 0; i < 32; ++i)
        fdt[i] = 5;
      var i;
      var flm = /* @__PURE__ */ hMap(flt, 9, 0);
      var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
      var fdm = /* @__PURE__ */ hMap(fdt, 5, 0);
      var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
      var max = function(a) {
        var m = a[0];
        for (var i2 = 1; i2 < a.length; ++i2) {
          if (a[i2] > m)
            m = a[i2];
        }
        return m;
      };
      var bits = function(d, p, m) {
        var o = p / 8 | 0;
        return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
      };
      var bits16 = function(d, p) {
        var o = p / 8 | 0;
        return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
      };
      var shft = function(p) {
        return (p + 7) / 8 | 0;
      };
      var slc = function(v, s, e) {
        if (s == null || s < 0)
          s = 0;
        if (e == null || e > v.length)
          e = v.length;
        return new u8(v.subarray(s, e));
      };
      exports.FlateErrorCode = {
        UnexpectedEOF: 0,
        InvalidBlockType: 1,
        InvalidLengthLiteral: 2,
        InvalidDistance: 3,
        StreamFinished: 4,
        NoStreamHandler: 5,
        InvalidHeader: 6,
        NoCallback: 7,
        InvalidUTF8: 8,
        InvalidExtraField: 9,
        InvalidDate: 10,
        FilenameTooLong: 11,
        StreamFinishing: 12,
        InvalidZipData: 13,
        UnknownCompressionMethod: 14,
        CommentTooLong: 15
      };
      var ec = [
        "unexpected EOF",
        "invalid block type",
        "invalid length/literal",
        "invalid distance",
        "stream finished",
        "no stream handler",
        ,
        // determined by compression function
        "no callback",
        "invalid UTF-8 data",
        "invalid extra field",
        "date not in range 1980-2099",
        "filename too long",
        "stream finishing",
        "invalid zip data",
        // determined by unknown compression method
        "comment too long"
      ];
      var err = function(ind, msg, nt) {
        var e = new Error(msg || ec[ind]);
        e.code = ind;
        if (Error.captureStackTrace)
          Error.captureStackTrace(e, err);
        if (!nt)
          throw e;
        return e;
      };
      var inflt = function(dat, st, buf, dict) {
        var sl = dat.length, dl = dict ? dict.length : 0, tbts = sl * 8;
        var noBuf = !buf, fst = st.i;
        var resize = noBuf || fst != 2;
        var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
        if (!sl || final && !lm)
          return noBuf ? new u8(0) : buf.subarray(0, st.b || 0);
        if (noBuf)
          buf = new u8(sl * 3);
        var cbuf = function(l2) {
          var bl = buf.length;
          if (l2 > bl) {
            var nbuf = new u8(Math.max(bl * 2, l2));
            nbuf.set(buf);
            buf = nbuf;
          }
        };
        do {
          if (!lm) {
            final = bits(dat, pos, 1);
            var type = bits(dat, pos + 1, 3);
            pos += 3;
            if (!type) {
              var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
              if (t > sl) {
                if (fst)
                  err(0);
                break;
              }
              if (resize)
                cbuf(bt + l);
              buf.set(dat.subarray(s, Math.min(t, s + buf.length - bt)), bt);
              st.b = bt += l, st.p = pos = t * 8, st.f = final;
              continue;
            } else if (type == 1)
              lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
            else if (type == 2) {
              var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
              var tl = hLit + bits(dat, pos + 5, 31) + 1;
              pos += 14;
              var ldt = new u8(tl);
              var clt = new u8(19);
              for (var i2 = 0; i2 < hcLen; ++i2) {
                clt[clim[i2]] = bits(dat, pos + i2 * 3, 7);
              }
              pos += hcLen * 3;
              var clb = max(clt), clbmsk = (1 << clb) - 1;
              var clm = hMap(clt, clb, 1);
              for (var i2 = 0; i2 < tl; ) {
                var r = clm[bits(dat, pos, clbmsk)];
                pos += r & 15;
                var s = r >> 4;
                if (s < 16) {
                  ldt[i2++] = s;
                } else {
                  var c = 0, n = 0;
                  if (s == 16)
                    n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i2 - 1];
                  else if (s == 17)
                    n = 3 + bits(dat, pos, 7), pos += 3;
                  else if (s == 18)
                    n = 11 + bits(dat, pos, 127), pos += 7;
                  while (n--)
                    ldt[i2++] = c;
                }
              }
              var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
              lbt = max(lt);
              dbt = max(dt);
              lm = hMap(lt, lbt, 1);
              dm = hMap(dt, dbt, 1);
            } else
              err(1);
            if (pos > tbts) {
              if (fst)
                err(0);
              break;
            }
          }
          if (resize)
            cbuf(bt + 131072);
          var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
          var lpos = pos;
          for (; ; lpos = pos) {
            var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
            pos += c & 15;
            if (pos > tbts) {
              if (fst)
                err(0);
              break;
            }
            if (!c)
              err(2);
            if (sym < 256)
              buf[bt++] = sym;
            else if (sym == 256) {
              lpos = pos, lm = null;
              break;
            } else {
              var add = sym - 254;
              if (sym > 264) {
                var i2 = sym - 257, b = fleb[i2];
                add = bits(dat, pos, (1 << b) - 1) + fl[i2];
                pos += b;
              }
              var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
              if (!d)
                err(3);
              pos += d & 15;
              var dt = fd[dsym];
              if (dsym > 3) {
                var b = fdeb[dsym];
                dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
              }
              if (pos > tbts) {
                if (fst)
                  err(0);
                break;
              }
              if (resize)
                cbuf(bt + 131072);
              var end = bt + add;
              if (bt < dt) {
                var shift = dl - dt, dend = Math.min(dt, end);
                if (shift + bt < 0)
                  err(3);
                for (; bt < dend; ++bt)
                  buf[bt] = dict[shift + bt];
              }
              for (; bt < end; ++bt)
                buf[bt] = buf[bt - dt];
            }
          }
          st.l = lm, st.p = lpos, st.b = bt, st.f = final;
          if (lm)
            final = 1, st.m = lbt, st.d = dm, st.n = dbt;
        } while (!final && (resize || bt < buf.length));
        return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
      };
      var wbits = function(d, p, v) {
        v <<= p & 7;
        var o = p / 8 | 0;
        d[o] |= v;
        d[o + 1] |= v >> 8;
      };
      var wbits16 = function(d, p, v) {
        v <<= p & 7;
        var o = p / 8 | 0;
        d[o] |= v;
        d[o + 1] |= v >> 8;
        d[o + 2] |= v >> 16;
      };
      var hTree = function(d, mb) {
        var t = [];
        for (var i2 = 0; i2 < d.length; ++i2) {
          if (d[i2])
            t.push({ s: i2, f: d[i2] });
        }
        var s = t.length;
        var t2 = t.slice();
        if (s <= 1) {
          var c = s && t[0].s;
          var v = new u8(c + 1);
          v[c] = 1;
          return { t: v, l: 1 };
        }
        t.sort(function(a, b) {
          return a.f - b.f;
        });
        t.push({ s: -1, f: 25001 });
        var l = t[0], r = t[1], i0 = 0, i1 = 1, i22 = 2;
        t[0] = { s: -1, f: l.f + r.f, l, r };
        while (i1 != s - 1) {
          l = t[t[i0].f < t[i22].f ? i0++ : i22++];
          r = t[i0 != i1 && t[i0].f < t[i22].f ? i0++ : i22++];
          t[i1++] = { s: -1, f: l.f + r.f, l, r };
        }
        var maxSym = t2[0].s;
        for (var i2 = 1; i2 < s; ++i2) {
          if (t2[i2].s > maxSym)
            maxSym = t2[i2].s;
        }
        var tr = new u16(maxSym + 1);
        var mbt = ln(t[i1 - 1], tr, 0);
        if (mbt > mb) {
          var i2 = 0, dt = 0;
          var lft = mbt - mb, cst = 1 << lft;
          t2.sort(function(a, b) {
            return tr[b.s] - tr[a.s] || a.f - b.f;
          });
          for (; i2 < s; ++i2) {
            var i2_1 = t2[i2].s;
            if (tr[i2_1] > mb) {
              dt += cst - (1 << mbt - tr[i2_1]);
              tr[i2_1] = mb;
            } else
              break;
          }
          dt >>= lft;
          while (dt > 0) {
            var i2_2 = t2[i2].s;
            if (tr[i2_2] < mb)
              dt -= 1 << mb - tr[i2_2]++ - 1;
            else
              ++i2;
          }
          for (; i2 >= 0 && dt; --i2) {
            var i2_3 = t2[i2].s;
            if (tr[i2_3] == mb) {
              --tr[i2_3];
              ++dt;
            }
          }
          mbt = mb;
        }
        return { t: new u8(tr), l: mbt };
      };
      var ln = function(n, l, d) {
        return n.s == -1 ? Math.max(ln(n.l, l, d + 1), ln(n.r, l, d + 1)) : l[n.s] = d;
      };
      var lc = function(c) {
        var s = c.length;
        while (s && !c[--s])
          ;
        var cl = new u16(++s);
        var cli = 0, cln = c[0], cls = 1;
        var w = function(v) {
          cl[cli++] = v;
        };
        for (var i2 = 1; i2 <= s; ++i2) {
          if (c[i2] == cln && i2 != s)
            ++cls;
          else {
            if (!cln && cls > 2) {
              for (; cls > 138; cls -= 138)
                w(32754);
              if (cls > 2) {
                w(cls > 10 ? cls - 11 << 5 | 28690 : cls - 3 << 5 | 12305);
                cls = 0;
              }
            } else if (cls > 3) {
              w(cln), --cls;
              for (; cls > 6; cls -= 6)
                w(8304);
              if (cls > 2)
                w(cls - 3 << 5 | 8208), cls = 0;
            }
            while (cls--)
              w(cln);
            cls = 1;
            cln = c[i2];
          }
        }
        return { c: cl.subarray(0, cli), n: s };
      };
      var clen = function(cf, cl) {
        var l = 0;
        for (var i2 = 0; i2 < cl.length; ++i2)
          l += cf[i2] * cl[i2];
        return l;
      };
      var wfblk = function(out, pos, dat) {
        var s = dat.length;
        var o = shft(pos + 2);
        out[o] = s;
        out[o + 1] = s >> 8;
        out[o + 2] = out[o] ^ 255;
        out[o + 3] = out[o + 1] ^ 255;
        for (var i2 = 0; i2 < s; ++i2)
          out[o + i2 + 4] = dat[i2];
        return (o + 4 + s) * 8;
      };
      var wblk = function(dat, out, final, syms, lf, df, eb, li, bs, bl, p) {
        wbits(out, p++, final);
        ++lf[256];
        var _a2 = hTree(lf, 15), dlt = _a2.t, mlb = _a2.l;
        var _b2 = hTree(df, 15), ddt = _b2.t, mdb = _b2.l;
        var _c = lc(dlt), lclt = _c.c, nlc = _c.n;
        var _d = lc(ddt), lcdt = _d.c, ndc = _d.n;
        var lcfreq = new u16(19);
        for (var i2 = 0; i2 < lclt.length; ++i2)
          ++lcfreq[lclt[i2] & 31];
        for (var i2 = 0; i2 < lcdt.length; ++i2)
          ++lcfreq[lcdt[i2] & 31];
        var _e = hTree(lcfreq, 7), lct = _e.t, mlcb = _e.l;
        var nlcc = 19;
        for (; nlcc > 4 && !lct[clim[nlcc - 1]]; --nlcc)
          ;
        var flen = bl + 5 << 3;
        var ftlen = clen(lf, flt) + clen(df, fdt) + eb;
        var dtlen = clen(lf, dlt) + clen(df, ddt) + eb + 14 + 3 * nlcc + clen(lcfreq, lct) + 2 * lcfreq[16] + 3 * lcfreq[17] + 7 * lcfreq[18];
        if (bs >= 0 && flen <= ftlen && flen <= dtlen)
          return wfblk(out, p, dat.subarray(bs, bs + bl));
        var lm, ll, dm, dl;
        wbits(out, p, 1 + (dtlen < ftlen)), p += 2;
        if (dtlen < ftlen) {
          lm = hMap(dlt, mlb, 0), ll = dlt, dm = hMap(ddt, mdb, 0), dl = ddt;
          var llm = hMap(lct, mlcb, 0);
          wbits(out, p, nlc - 257);
          wbits(out, p + 5, ndc - 1);
          wbits(out, p + 10, nlcc - 4);
          p += 14;
          for (var i2 = 0; i2 < nlcc; ++i2)
            wbits(out, p + 3 * i2, lct[clim[i2]]);
          p += 3 * nlcc;
          var lcts = [lclt, lcdt];
          for (var it = 0; it < 2; ++it) {
            var clct = lcts[it];
            for (var i2 = 0; i2 < clct.length; ++i2) {
              var len = clct[i2] & 31;
              wbits(out, p, llm[len]), p += lct[len];
              if (len > 15)
                wbits(out, p, clct[i2] >> 5 & 127), p += clct[i2] >> 12;
            }
          }
        } else {
          lm = flm, ll = flt, dm = fdm, dl = fdt;
        }
        for (var i2 = 0; i2 < li; ++i2) {
          var sym = syms[i2];
          if (sym > 255) {
            var len = sym >> 18 & 31;
            wbits16(out, p, lm[len + 257]), p += ll[len + 257];
            if (len > 7)
              wbits(out, p, sym >> 23 & 31), p += fleb[len];
            var dst = sym & 31;
            wbits16(out, p, dm[dst]), p += dl[dst];
            if (dst > 3)
              wbits16(out, p, sym >> 5 & 8191), p += fdeb[dst];
          } else {
            wbits16(out, p, lm[sym]), p += ll[sym];
          }
        }
        wbits16(out, p, lm[256]);
        return p + ll[256];
      };
      var deo = /* @__PURE__ */ new i32([65540, 131080, 131088, 131104, 262176, 1048704, 1048832, 2114560, 2117632]);
      var et = /* @__PURE__ */ new u8(0);
      var dflt = function(dat, lvl, plvl, pre, post, st) {
        var s = st.z == null ? dat.length : st.z;
        var o = new u8(pre + s + 5 * (1 + Math.ceil(s / 7e3)) + post);
        var w = o.subarray(pre, o.length - post);
        var lst = st.l;
        var pos = (st.r || 0) & 7, wi = st.w || 0;
        if (lvl) {
          if (pos)
            w[0] = st.r >> 3;
          var opt = deo[lvl - 1];
          var n = opt >> 13, c = opt & 8191;
          var msk_1 = (1 << plvl) - 1;
          var prev = st.p || new u16(32768), head = st.h || new u16(msk_1 + 1);
          var bs1_1 = Math.ceil(plvl / 3), bs2_1 = 2 * bs1_1;
          var hsh = function(i3) {
            return (dat[i3] ^ dat[i3 + 1] << bs1_1 ^ dat[i3 + 2] << bs2_1) & msk_1;
          };
          var syms = new i32(25e3);
          var lf = new u16(288), df = new u16(32);
          var lc_1 = 0, eb = 0, i2 = st.i || 0, li = 0, bs = wi;
          for (; i2 + 2 < s; ++i2) {
            var hv = hsh(i2);
            var imod = i2 & 32767, pimod = head[hv];
            prev[imod] = pimod;
            head[hv] = imod;
            if (wi <= i2) {
              var rem = s - i2;
              if ((lc_1 > 7e3 || li > 24576) && (rem > 423 || !lst)) {
                pos = wblk(dat, w, 0, syms, lf, df, eb, li, bs, i2 - bs, pos);
                li = lc_1 = eb = 0, bs = i2;
                for (var j = 0; j < 286; ++j)
                  lf[j] = 0;
                for (var j = 0; j < 30; ++j)
                  df[j] = 0;
              }
              var l = 2, d = 0, ch_1 = c, dif = imod - pimod & 32767;
              if (rem > 2 && hv == hsh(i2 - dif)) {
                var maxn = Math.min(n, rem) - 1;
                var maxd = Math.min(32767, i2);
                var ml = Math.min(258, rem);
                while (dif <= maxd && --ch_1 && imod != pimod) {
                  if (dat[i2 + l] == dat[i2 + l - dif]) {
                    var nl = 0;
                    for (; nl < ml && dat[i2 + nl] == dat[i2 + nl - dif]; ++nl)
                      ;
                    if (nl > l) {
                      l = nl, d = dif;
                      if (nl > maxn)
                        break;
                      var mmd = Math.min(dif, nl - 2);
                      var md = 0;
                      for (var j = 0; j < mmd; ++j) {
                        var ti = i2 - dif + j & 32767;
                        var pti = prev[ti];
                        var cd = ti - pti & 32767;
                        if (cd > md)
                          md = cd, pimod = ti;
                      }
                    }
                  }
                  imod = pimod, pimod = prev[imod];
                  dif += imod - pimod & 32767;
                }
              }
              if (d) {
                syms[li++] = 268435456 | revfl[l] << 18 | revfd[d];
                var lin = revfl[l] & 31, din = revfd[d] & 31;
                eb += fleb[lin] + fdeb[din];
                ++lf[257 + lin];
                ++df[din];
                wi = i2 + l;
                ++lc_1;
              } else {
                syms[li++] = dat[i2];
                ++lf[dat[i2]];
              }
            }
          }
          for (i2 = Math.max(i2, wi); i2 < s; ++i2) {
            syms[li++] = dat[i2];
            ++lf[dat[i2]];
          }
          pos = wblk(dat, w, lst, syms, lf, df, eb, li, bs, i2 - bs, pos);
          if (!lst) {
            st.r = pos & 7 | w[pos / 8 | 0] << 3;
            pos -= 7;
            st.h = head, st.p = prev, st.i = i2;
          }
        } else {
          var z = Math.max(s, wi + lst);
          for (var i2 = wi; i2 < z; i2 += 65535) {
            var e = i2 + 65535;
            if (e >= s) {
              w[pos / 8 | 0] = lst;
              e = s;
            }
            pos = wfblk(w, pos + 1, dat.subarray(i2, e));
          }
          st.i = s;
        }
        return slc(o, 0, pre + shft(pos) + post);
      };
      var crct = /* @__PURE__ */ (function() {
        var t = new Int32Array(256);
        for (var i2 = 0; i2 < 256; ++i2) {
          var c = i2, k = 9;
          while (--k)
            c = (c & 1 && -306674912) ^ c >>> 1;
          t[i2] = c;
        }
        return t;
      })();
      var crc = function() {
        var c = -1;
        return {
          p: function(d) {
            var cr = c;
            for (var i2 = 0; i2 < d.length; ++i2)
              cr = crct[cr & 255 ^ d[i2]] ^ cr >>> 8;
            c = cr;
          },
          d: function() {
            return ~c;
          }
        };
      };
      var adler = function() {
        var a = 1, b = 0;
        return {
          p: function(d) {
            var n = a, m = b;
            var l = d.length | 0;
            for (var i2 = 0; i2 != l; ) {
              var e = Math.min(i2 + 2655, l);
              for (; i2 < e; ++i2)
                m += n += d[i2];
              n = (n & 65535) + 15 * (n >> 16), m = (m & 65535) + 15 * (m >> 16);
            }
            a = n, b = m;
          },
          d: function() {
            a %= 65521, b %= 65521;
            return (a & 255) << 24 | (a & 65280) << 8 | (b & 255) << 8 | b >> 8;
          }
        };
      };
      var dopt = function(dat, opt, pre, post, st) {
        if (!st) {
          st = { l: 1 };
          if (opt.dictionary) {
            var dict = opt.dictionary.subarray(-32768);
            var newDat = new u8(dict.length + dat.length);
            newDat.set(dict);
            newDat.set(dat, dict.length);
            dat = newDat;
            st.w = dict.length;
          }
        }
        return dflt(dat, opt.level == null ? 6 : opt.level, opt.mem == null ? st.l ? Math.ceil(Math.max(8, Math.min(13, Math.log(dat.length))) * 1.5) : 20 : 12 + opt.mem, pre, post, st);
      };
      var mrg = function(a, b) {
        var o = {};
        for (var k in a)
          o[k] = a[k];
        for (var k in b)
          o[k] = b[k];
        return o;
      };
      var wcln = function(fn, fnStr, td2) {
        var dt = fn();
        var st = fn.toString();
        var ks = st.slice(st.indexOf("[") + 1, st.lastIndexOf("]")).replace(/\s+/g, "").split(",");
        for (var i2 = 0; i2 < dt.length; ++i2) {
          var v = dt[i2], k = ks[i2];
          if (typeof v == "function") {
            fnStr += ";" + k + "=";
            var st_1 = v.toString();
            if (v.prototype) {
              if (st_1.indexOf("[native code]") != -1) {
                var spInd = st_1.indexOf(" ", 8) + 1;
                fnStr += st_1.slice(spInd, st_1.indexOf("(", spInd));
              } else {
                fnStr += st_1;
                for (var t in v.prototype)
                  fnStr += ";" + k + ".prototype." + t + "=" + v.prototype[t].toString();
              }
            } else
              fnStr += st_1;
          } else
            td2[k] = v;
        }
        return fnStr;
      };
      var ch = [];
      var wrkr = function(fns, init, exec, id, cb) {
        if (!ch[id]) {
          var fnStr = "", td_1 = {};
          for (var i2 = 0; i2 < fns.length; ++i2)
            fnStr = wcln(fns[i2], fnStr, td_1);
          ch[id] = { c: fnStr, e: td_1 };
        }
        var td2 = mrg({}, ch[id].e);
        return (0, node_worker_1.default)(ch[id].c + ";$x$=" + exec.toString() + ";onmessage=function(e){for(var k in e.data)self[k]=e.data[k];" + init + "}", id, td2, cb);
      };
      var bInflt = function() {
        return [u8, u16, i32, fleb, fdeb, clim, fl, fd, flrm, fdrm, rev, ec, hMap, max, bits, bits16, shft, slc, err, inflt, inflateSync, pbf, gopt];
      };
      var bDflt = function() {
        return [u8, u16, i32, fleb, fdeb, clim, revfl, revfd, flm, flt, fdm, fdt, rev, deo, et, hMap, wbits, wbits16, hTree, ln, lc, clen, wfblk, wblk, shft, slc, dflt, dopt, deflateSync, pbf];
      };
      var gze = function() {
        return [gzh, gzhl, wbytes, crc, crct];
      };
      var guze = function() {
        return [gzs, gzl];
      };
      var zle = function() {
        return [zlh, wbytes, adler];
      };
      var zule = function() {
        return [zls];
      };
      var pbf = function(msg) {
        return postMessage(msg, [msg.buffer]);
      };
      var gopt = function(o) {
        return o && {
          out: o.size && new u8(o.size),
          dictionary: o.dictionary
        };
      };
      var cbify = function(dat, opts, fns, exec, id, cb) {
        var w = wrkr(fns, "onmessage=$x$", exec, id, function(err2, dat2) {
          w.terminate();
          cb(err2, dat2);
        });
        w.postMessage([dat, opts], opts.consume ? [dat.buffer] : []);
        return function() {
          w.terminate();
        };
      };
      var astrmify = function(fns, strm, opts, mkstrm, id, flush, ext) {
        var t = 0;
        var w = wrkr(
          fns,
          // unfortunately necessary to avoid minifier mangling $x$
          "var s;onmessage=function(e){var m=e.data;Array.isArray(m)?m[0]?(s.push(m[0],m[1]),postMessage([m[0].length])):s.flush(m[1]):(s=$x$(m)).ondata=function(d,f){postMessage([d,f],[d.buffer])}}",
          mkstrm,
          id,
          function(e, dat) {
            if (!strm.ondata)
              err(5);
            if (e)
              w.terminate(), strm.ondata(e, null, null);
            else if (!Array.isArray(dat))
              ext(dat);
            else if (dat.length == 1) {
              strm.queuedSize -= dat[0];
              if (strm.ondrain)
                strm.ondrain(dat[0]);
              if (t == 3 && !strm.queuedSize)
                w.terminate();
            } else {
              if (dat[1])
                t |= 2;
              strm.ondata(e, dat[0], dat[1]);
            }
          }
        );
        w.postMessage(opts);
        strm.queuedSize = 0;
        strm.push = function(d, f) {
          if (!strm.ondata)
            err(5);
          if (t)
            strm.ondata(err(4, 0, 1), null, null);
          strm.queuedSize += d.length;
          if (f)
            t |= 1;
          w.postMessage([d, f], Object.prototype.toString.call(d.buffer) == "[object ArrayBuffer]" ? [d.buffer] : []);
        };
        strm.terminate = function() {
          w.terminate();
        };
        if (flush) {
          strm.flush = function(sync) {
            w.postMessage([0, sync]);
          };
        }
      };
      var b2 = function(d, b) {
        return d[b] | d[b + 1] << 8;
      };
      var b4 = function(d, b) {
        return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
      };
      var b8 = function(d, b) {
        return b4(d, b) + b4(d, b + 4) * 4294967296;
      };
      var wbytes = function(d, b, v) {
        for (; v; ++b)
          d[b] = v, v >>>= 8;
      };
      var wbytes8 = function(d, b, v) {
        for (; v; ++b)
          v -= d[b] = v % 256, v /= 256;
      };
      var gzh = function(c, o) {
        var fn = o.filename;
        c[0] = 31, c[1] = 139, c[2] = 8, c[8] = o.level < 2 ? 4 : o.level == 9 ? 2 : 0, c[9] = 3;
        if (o.mtime != 0)
          wbytes(c, 4, Math.floor(new Date(o.mtime || Date.now()) / 1e3));
        if (fn) {
          c[3] = 8;
          for (var i2 = 0; i2 <= fn.length; ++i2)
            c[i2 + 10] = fn.charCodeAt(i2);
        }
      };
      var gzs = function(d) {
        if (d[0] != 31 || d[1] != 139 || d[2] != 8)
          err(6, "invalid gzip data");
        var flg = d[3];
        var st = 10;
        if (flg & 4)
          st += (d[10] | d[11] << 8) + 2;
        for (var zs = (flg >> 3 & 1) + (flg >> 4 & 1); zs > 0; zs -= !d[st++])
          ;
        return st + (flg & 2);
      };
      var gzl = function(d) {
        var l = d.length;
        return (d[l - 4] | d[l - 3] << 8 | d[l - 2] << 16 | d[l - 1] << 24) >>> 0;
      };
      var gzhl = function(o) {
        return 10 + (o.filename ? o.filename.length + 1 : 0);
      };
      var zlh = function(c, o) {
        var lv = o.level, fl2 = lv == 0 ? 0 : lv < 6 ? 1 : lv == 9 ? 3 : 2;
        c[0] = 120, c[1] = fl2 << 6 | (o.dictionary && 32);
        c[1] |= 31 - (c[0] << 8 | c[1]) % 31;
        if (o.dictionary) {
          var h = adler();
          h.p(o.dictionary);
          wbytes(c, 2, h.d());
        }
      };
      var zls = function(d, dict) {
        if ((d[0] & 15) != 8 || d[0] >> 4 > 7 || (d[0] << 8 | d[1]) % 31)
          err(6, "invalid zlib data");
        if ((d[1] >> 5 & 1) == +!dict)
          err(6, "invalid zlib data: " + (d[1] & 32 ? "need" : "unexpected") + " dictionary");
        return (d[1] >> 3 & 4) + 2;
      };
      function StrmOpt(opts, cb) {
        if (typeof opts == "function")
          cb = opts, opts = {};
        this.ondata = cb;
        return opts;
      }
      var Deflate = /* @__PURE__ */ (function() {
        function Deflate2(opts, cb) {
          if (typeof opts == "function")
            cb = opts, opts = {};
          this.ondata = cb;
          this.o = opts || {};
          this.s = { l: 0, z: 0 };
          this.b = new u8(98304);
          if (this.o.dictionary) {
            var dict = this.o.dictionary.subarray(-32768);
            this.b.set(dict);
            this.s.z = this.s.w = dict.length;
          }
        }
        Deflate2.prototype.p = function(c, f) {
          this.ondata(dopt(c, this.o, 0, 0, this.s), f);
        };
        Deflate2.prototype.push = function(chunk, final) {
          if (!this.ondata)
            err(5);
          if (this.s.l)
            err(4);
          var endLen = chunk.length + this.s.z;
          if (endLen > this.b.length) {
            if (endLen > 2 * this.b.length - 32768) {
              var newBuf = new u8(endLen & -32768);
              newBuf.set(this.b.subarray(0, this.s.z));
              this.b = newBuf;
            }
            var split = this.b.length - this.s.z;
            this.b.set(chunk.subarray(0, split), this.s.z);
            this.s.z = this.b.length;
            this.p(this.b, false);
            this.b.set(this.b.subarray(-32768));
            this.b.set(chunk.subarray(split), 32768);
            this.s.z = chunk.length - split + 32768;
            this.s.i = 32766, this.s.w = 32768;
          } else {
            this.b.set(chunk, this.s.z);
            this.s.z += chunk.length;
          }
          this.s.l = final & 1;
          if (this.s.z > this.s.w + 8191 || final) {
            this.p(this.b, final || false);
            this.s.w = this.s.i, this.s.i -= 2;
          }
          if (final) {
            this.s = this.o = { l: 1 };
            this.b = et;
          }
        };
        Deflate2.prototype.flush = function(sync) {
          if (!this.ondata)
            err(5);
          if (this.s.l)
            err(4);
          this.p(this.b, false);
          this.s.w = this.s.i, this.s.i -= 2;
          if (sync) {
            var c = new u8(6);
            c[0] = this.s.r >> 3;
            var ep = wfblk(c, (this.s.r & 7) + 1, et);
            this.s.r = 0;
            this.ondata(c.subarray(0, ep >> 3), false);
          }
        };
        return Deflate2;
      })();
      exports.Deflate = Deflate;
      var AsyncDeflate = /* @__PURE__ */ (function() {
        function AsyncDeflate2(opts, cb) {
          astrmify([
            bDflt,
            function() {
              return [Deflate];
            }
          ], this, StrmOpt.call(this, opts, cb), function(o) {
            return new Deflate(o);
          }, 6, 1);
        }
        return AsyncDeflate2;
      })();
      exports.AsyncDeflate = AsyncDeflate;
      function deflate(data, opts, cb) {
        if (!cb)
          cb = opts, opts = {};
        if (typeof cb != "function")
          err(7);
        return cbify(data, opts, [
          bDflt
        ], function(ev) {
          return pbf(deflateSync(ev.data[0], ev.data[1]));
        }, 0, cb);
      }
      function deflateSync(data, opts) {
        return dopt(data, opts || {}, 0, 0);
      }
      var Inflate = /* @__PURE__ */ (function() {
        function Inflate2(opts, cb) {
          if (typeof opts == "function")
            cb = opts, opts = {};
          this.ondata = cb;
          var dict = opts && opts.dictionary && opts.dictionary.subarray(-32768);
          this.s = { i: 0, b: dict ? dict.length : 0 };
          this.o = new u8(32768);
          this.p = new u8(0);
          if (dict)
            this.o.set(dict);
        }
        Inflate2.prototype.e = function(c) {
          if (!this.ondata)
            err(5);
          if (this.d)
            err(4);
          if (!this.p.length)
            this.p = c;
          else if (c.length) {
            var n = new u8(this.p.length + c.length);
            n.set(this.p), n.set(c, this.p.length), this.p = n;
          }
        };
        Inflate2.prototype.c = function(final) {
          this.s.i = +(this.d = final || false);
          var bts = this.s.b;
          var dt = inflt(this.p, this.s, this.o);
          this.ondata(slc(dt, bts, this.s.b), this.d);
          this.o = new u8(dt.buffer, dt.byteOffset);
          if (this.s.b > 262144) {
            var w = this.o.subarray(this.s.b - 32768, this.s.b);
            if (this.o.length > 1048575)
              this.o = new u8(524288);
            this.o.set(w), this.s.b = 32768;
          }
          this.p = slc(this.p, this.s.p / 8 | 0), this.s.p &= 7;
        };
        Inflate2.prototype.push = function(chunk, final) {
          this.e(chunk), this.c(final);
        };
        return Inflate2;
      })();
      exports.Inflate = Inflate;
      var AsyncInflate = /* @__PURE__ */ (function() {
        function AsyncInflate2(opts, cb) {
          astrmify([
            bInflt,
            function() {
              return [Inflate];
            }
          ], this, StrmOpt.call(this, opts, cb), function(o) {
            return new Inflate(o);
          }, 7, 0);
        }
        return AsyncInflate2;
      })();
      exports.AsyncInflate = AsyncInflate;
      function inflate(data, opts, cb) {
        if (!cb)
          cb = opts, opts = {};
        if (typeof cb != "function")
          err(7);
        return cbify(data, opts, [
          bInflt
        ], function(ev) {
          return pbf(inflateSync(ev.data[0], gopt(ev.data[1])));
        }, 1, cb);
      }
      function inflateSync(data, opts) {
        return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
      }
      var Gzip = /* @__PURE__ */ (function() {
        function Gzip2(opts, cb) {
          this.c = crc();
          this.l = 0;
          this.v = 1;
          Deflate.call(this, opts, cb);
        }
        Gzip2.prototype.push = function(chunk, final) {
          this.c.p(chunk);
          this.l += chunk.length;
          Deflate.prototype.push.call(this, chunk, final);
        };
        Gzip2.prototype.p = function(c, f) {
          var raw = dopt(c, this.o, this.v && gzhl(this.o), f && 8, this.s);
          if (this.v)
            gzh(raw, this.o), this.v = 0;
          if (f)
            wbytes(raw, raw.length - 8, this.c.d()), wbytes(raw, raw.length - 4, this.l);
          this.ondata(raw, f);
        };
        Gzip2.prototype.flush = function(sync) {
          Deflate.prototype.flush.call(this, sync);
        };
        return Gzip2;
      })();
      exports.Gzip = Gzip;
      exports.Compress = Gzip;
      var AsyncGzip = /* @__PURE__ */ (function() {
        function AsyncGzip2(opts, cb) {
          astrmify([
            bDflt,
            gze,
            function() {
              return [Deflate, Gzip];
            }
          ], this, StrmOpt.call(this, opts, cb), function(o) {
            return new Gzip(o);
          }, 8, 1);
        }
        return AsyncGzip2;
      })();
      exports.AsyncGzip = AsyncGzip;
      exports.AsyncCompress = AsyncGzip;
      function gzip(data, opts, cb) {
        if (!cb)
          cb = opts, opts = {};
        if (typeof cb != "function")
          err(7);
        return cbify(data, opts, [
          bDflt,
          gze,
          function() {
            return [gzipSync];
          }
        ], function(ev) {
          return pbf(gzipSync(ev.data[0], ev.data[1]));
        }, 2, cb);
      }
      function gzipSync(data, opts) {
        if (!opts)
          opts = {};
        var c = crc(), l = data.length;
        c.p(data);
        var d = dopt(data, opts, gzhl(opts), 8), s = d.length;
        return gzh(d, opts), wbytes(d, s - 8, c.d()), wbytes(d, s - 4, l), d;
      }
      var Gunzip = /* @__PURE__ */ (function() {
        function Gunzip2(opts, cb) {
          this.v = 1;
          this.r = 0;
          Inflate.call(this, opts, cb);
        }
        Gunzip2.prototype.push = function(chunk, final) {
          for (; ; ) {
            Inflate.prototype.e.call(this, chunk);
            this.r += chunk.length;
            if (this.v) {
              var p = this.p.subarray(this.v - 1);
              var s = p.length > 3 ? gzs(p) : 4;
              if (s > p.length) {
                if (!final)
                  return;
              } else if (this.v > 1 && this.onmember) {
                this.onmember(this.r - p.length);
              }
              this.p = p.subarray(s), this.v = 0;
            }
            Inflate.prototype.c.call(this, 0);
            if (!this.s.f || this.s.l)
              break;
            this.v = shft(this.s.p) + 9;
            this.s = { i: 0 };
            this.o = new u8(0);
            chunk = new u8(0);
          }
          if (final) {
            Inflate.prototype.c.call(this, final);
          }
        };
        return Gunzip2;
      })();
      exports.Gunzip = Gunzip;
      var AsyncGunzip = /* @__PURE__ */ (function() {
        function AsyncGunzip2(opts, cb) {
          var _this = this;
          astrmify([
            bInflt,
            guze,
            function() {
              return [Inflate, Gunzip];
            }
          ], this, StrmOpt.call(this, opts, cb), function(o) {
            var strm = new Gunzip(o);
            strm.onmember = function(offset) {
              return postMessage(offset);
            };
            return strm;
          }, 9, 0, function(offset) {
            return _this.onmember && _this.onmember(offset);
          });
        }
        return AsyncGunzip2;
      })();
      exports.AsyncGunzip = AsyncGunzip;
      function gunzip(data, opts, cb) {
        if (!cb)
          cb = opts, opts = {};
        if (typeof cb != "function")
          err(7);
        return cbify(data, opts, [
          bInflt,
          guze,
          function() {
            return [gunzipSync];
          }
        ], function(ev) {
          return pbf(gunzipSync(ev.data[0], ev.data[1]));
        }, 3, cb);
      }
      function gunzipSync(data, opts) {
        var st = gzs(data), sc = data.length - st - 8, su = gzl(data);
        if (sc < 0 || su > sc * 1032)
          err(6, "invalid gzip data");
        return inflt(data.subarray(st, -8), { i: 2 }, opts && opts.out || new u8(su), opts && opts.dictionary);
      }
      var Zlib = /* @__PURE__ */ (function() {
        function Zlib2(opts, cb) {
          this.c = adler();
          this.v = 1;
          Deflate.call(this, opts, cb);
        }
        Zlib2.prototype.push = function(chunk, final) {
          this.c.p(chunk);
          Deflate.prototype.push.call(this, chunk, final);
        };
        Zlib2.prototype.p = function(c, f) {
          var raw = dopt(c, this.o, this.v && (this.o.dictionary ? 6 : 2), f && 4, this.s);
          if (this.v)
            zlh(raw, this.o), this.v = 0;
          if (f)
            wbytes(raw, raw.length - 4, this.c.d());
          this.ondata(raw, f);
        };
        Zlib2.prototype.flush = function(sync) {
          Deflate.prototype.flush.call(this, sync);
        };
        return Zlib2;
      })();
      exports.Zlib = Zlib;
      var AsyncZlib = /* @__PURE__ */ (function() {
        function AsyncZlib2(opts, cb) {
          astrmify([
            bDflt,
            zle,
            function() {
              return [Deflate, Zlib];
            }
          ], this, StrmOpt.call(this, opts, cb), function(o) {
            return new Zlib(o);
          }, 10, 1);
        }
        return AsyncZlib2;
      })();
      exports.AsyncZlib = AsyncZlib;
      function zlib(data, opts, cb) {
        if (!cb)
          cb = opts, opts = {};
        if (typeof cb != "function")
          err(7);
        return cbify(data, opts, [
          bDflt,
          zle,
          function() {
            return [zlibSync];
          }
        ], function(ev) {
          return pbf(zlibSync(ev.data[0], ev.data[1]));
        }, 4, cb);
      }
      function zlibSync(data, opts) {
        if (!opts)
          opts = {};
        var a = adler();
        a.p(data);
        var d = dopt(data, opts, opts.dictionary ? 6 : 2, 4);
        return zlh(d, opts), wbytes(d, d.length - 4, a.d()), d;
      }
      var Unzlib = /* @__PURE__ */ (function() {
        function Unzlib2(opts, cb) {
          Inflate.call(this, opts, cb);
          this.v = opts && opts.dictionary ? 2 : 1;
        }
        Unzlib2.prototype.push = function(chunk, final) {
          Inflate.prototype.e.call(this, chunk);
          if (this.v) {
            if (this.p.length < 6 && !final)
              return;
            this.p = this.p.subarray(zls(this.p, this.v - 1)), this.v = 0;
          }
          if (final) {
            if (this.p.length < 4)
              err(6, "invalid zlib data");
            this.p = this.p.subarray(0, -4);
          }
          Inflate.prototype.c.call(this, final);
        };
        return Unzlib2;
      })();
      exports.Unzlib = Unzlib;
      var AsyncUnzlib = /* @__PURE__ */ (function() {
        function AsyncUnzlib2(opts, cb) {
          astrmify([
            bInflt,
            zule,
            function() {
              return [Inflate, Unzlib];
            }
          ], this, StrmOpt.call(this, opts, cb), function(o) {
            return new Unzlib(o);
          }, 11, 0);
        }
        return AsyncUnzlib2;
      })();
      exports.AsyncUnzlib = AsyncUnzlib;
      function unzlib(data, opts, cb) {
        if (!cb)
          cb = opts, opts = {};
        if (typeof cb != "function")
          err(7);
        return cbify(data, opts, [
          bInflt,
          zule,
          function() {
            return [unzlibSync];
          }
        ], function(ev) {
          return pbf(unzlibSync(ev.data[0], gopt(ev.data[1])));
        }, 5, cb);
      }
      function unzlibSync(data, opts) {
        return inflt(data.subarray(zls(data, opts && opts.dictionary), -4), { i: 2 }, opts && opts.out, opts && opts.dictionary);
      }
      var Decompress = /* @__PURE__ */ (function() {
        function Decompress2(opts, cb) {
          this.o = StrmOpt.call(this, opts, cb) || {};
          this.G = Gunzip;
          this.I = Inflate;
          this.Z = Unzlib;
        }
        Decompress2.prototype.i = function() {
          var _this = this;
          this.s.ondata = function(dat, final) {
            _this.ondata(dat, final);
          };
        };
        Decompress2.prototype.push = function(chunk, final) {
          if (!this.ondata)
            err(5);
          if (!this.s) {
            if (this.p && this.p.length) {
              var n = new u8(this.p.length + chunk.length);
              n.set(this.p), n.set(chunk, this.p.length);
              this.p = n;
            } else
              this.p = chunk;
            if (this.p.length > 2 || final) {
              this.s = this.p[0] == 31 && this.p[1] == 139 && this.p[2] == 8 ? new this.G(this.o) : (this.p[0] & 15) != 8 || this.p[0] >> 4 > 7 || (this.p[0] << 8 | this.p[1]) % 31 ? new this.I(this.o) : new this.Z(this.o);
              this.i();
              this.s.push(this.p, final);
              this.p = null;
            }
          } else
            this.s.push(chunk, final);
        };
        return Decompress2;
      })();
      exports.Decompress = Decompress;
      var AsyncDecompress = /* @__PURE__ */ (function() {
        function AsyncDecompress2(opts, cb) {
          Decompress.call(this, opts, cb);
          this.queuedSize = 0;
          this.G = AsyncGunzip;
          this.I = AsyncInflate;
          this.Z = AsyncUnzlib;
        }
        AsyncDecompress2.prototype.i = function() {
          var _this = this;
          this.s.ondata = function(err2, dat, final) {
            _this.ondata(err2, dat, final);
          };
          this.s.ondrain = function(size) {
            _this.queuedSize -= size;
            if (_this.ondrain)
              _this.ondrain(size);
          };
        };
        AsyncDecompress2.prototype.push = function(chunk, final) {
          this.queuedSize += chunk.length;
          Decompress.prototype.push.call(this, chunk, final);
        };
        return AsyncDecompress2;
      })();
      exports.AsyncDecompress = AsyncDecompress;
      function decompress(data, opts, cb) {
        if (!cb)
          cb = opts, opts = {};
        if (typeof cb != "function")
          err(7);
        return data[0] == 31 && data[1] == 139 && data[2] == 8 ? gunzip(data, opts, cb) : (data[0] & 15) != 8 || data[0] >> 4 > 7 || (data[0] << 8 | data[1]) % 31 ? inflate(data, opts, cb) : unzlib(data, opts, cb);
      }
      function decompressSync(data, opts) {
        return data[0] == 31 && data[1] == 139 && data[2] == 8 ? gunzipSync(data, opts) : (data[0] & 15) != 8 || data[0] >> 4 > 7 || (data[0] << 8 | data[1]) % 31 ? inflateSync(data, opts) : unzlibSync(data, opts);
      }
      var fltn = function(d, p, t, o) {
        for (var k in d) {
          var val = d[k], n = p + k, op = o;
          if (Array.isArray(val))
            op = mrg(o, val[1]), val = val[0];
          if (ArrayBuffer.isView(val))
            t[n] = [val, op];
          else {
            t[n += "/"] = [new u8(0), op];
            fltn(val, n, t, o);
          }
        }
      };
      var te = typeof TextEncoder != "undefined" && /* @__PURE__ */ new TextEncoder();
      var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
      var tds = 0;
      try {
        td.decode(et, { stream: true });
        tds = 1;
      } catch (e) {
      }
      var dutf8 = function(d) {
        for (var r = "", i2 = 0; ; ) {
          var c = d[i2++];
          var eb = (c > 127) + (c > 223) + (c > 239);
          if (i2 + eb > d.length)
            return { s: r, r: slc(d, i2 - 1) };
          if (!eb)
            r += String.fromCharCode(c);
          else if (eb == 3) {
            c = ((c & 15) << 18 | (d[i2++] & 63) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
          } else if (eb & 1)
            r += String.fromCharCode((c & 31) << 6 | d[i2++] & 63);
          else
            r += String.fromCharCode((c & 15) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63);
        }
      };
      var DecodeUTF8 = /* @__PURE__ */ (function() {
        function DecodeUTF82(cb) {
          this.ondata = cb;
          if (tds)
            this.t = new TextDecoder();
          else
            this.p = et;
        }
        DecodeUTF82.prototype.push = function(chunk, final) {
          if (!this.ondata)
            err(5);
          final = !!final;
          if (this.t) {
            this.ondata(this.t.decode(chunk, { stream: true }), final);
            if (final) {
              if (this.t.decode().length)
                err(8);
              this.t = null;
            }
            return;
          }
          if (!this.p)
            err(4);
          var dat = new u8(this.p.length + chunk.length);
          dat.set(this.p);
          dat.set(chunk, this.p.length);
          var _a2 = dutf8(dat), s = _a2.s, r = _a2.r;
          if (final) {
            if (r.length)
              err(8);
            this.p = null;
          } else
            this.p = r;
          this.ondata(s, final);
        };
        return DecodeUTF82;
      })();
      exports.DecodeUTF8 = DecodeUTF8;
      var EncodeUTF8 = /* @__PURE__ */ (function() {
        function EncodeUTF82(cb) {
          this.ondata = cb;
          this.p = "";
        }
        EncodeUTF82.prototype.push = function(chunk, final) {
          if (!this.ondata)
            err(5);
          if (this.d)
            err(4);
          chunk = this.p + chunk;
          if (chunk && !final) {
            var end = chunk.length - ((chunk.charCodeAt(chunk.length - 1) & 64512) == 55296);
            this.p = chunk.slice(end);
            chunk = chunk.slice(0, end);
          }
          this.ondata(strToU8(chunk), this.d = final || false);
        };
        return EncodeUTF82;
      })();
      exports.EncodeUTF8 = EncodeUTF8;
      function strToU8(str, latin1) {
        if (latin1) {
          var ar_1 = new u8(str.length);
          for (var i2 = 0; i2 < str.length; ++i2)
            ar_1[i2] = str.charCodeAt(i2);
          return ar_1;
        }
        if (te)
          return te.encode(str);
        var l = str.length;
        var ar = new u8(str.length + (str.length >> 1));
        var ai = 0;
        var w = function(v) {
          ar[ai++] = v;
        };
        for (var i2 = 0; i2 < l; ++i2) {
          if (ai + 5 > ar.length) {
            var n = new u8(ai + 8 + (l - i2 << 1));
            n.set(ar);
            ar = n;
          }
          var c = str.charCodeAt(i2);
          if (c < 128 || latin1)
            w(c);
          else if (c < 2048)
            w(192 | c >> 6), w(128 | c & 63);
          else if (c > 55295 && c < 57344)
            c = 65536 + ((c & 1023) << 10) | str.charCodeAt(++i2) & 1023, w(240 | c >> 18), w(128 | c >> 12 & 63), w(128 | c >> 6 & 63), w(128 | c & 63);
          else
            w(224 | c >> 12), w(128 | c >> 6 & 63), w(128 | c & 63);
        }
        return slc(ar, 0, ai);
      }
      function strFromU8(dat, latin1) {
        if (latin1) {
          var r = "";
          for (var i2 = 0; i2 < dat.length; i2 += 16384)
            r += String.fromCharCode.apply(null, dat.subarray(i2, i2 + 16384));
          return r;
        } else if (td) {
          return td.decode(dat);
        } else {
          var _a2 = dutf8(dat), s = _a2.s, r = _a2.r;
          if (r.length)
            err(8);
          return s;
        }
      }
      var dbf = function(l) {
        return l == 1 ? 3 : l < 6 ? 2 : l == 9 ? 1 : 0;
      };
      var slzh = function(d, b) {
        return b + 30 + b2(d, b + 26) + b2(d, b + 28);
      };
      var dzs = function(d, u, c) {
        return u ? strFromU8(d) : c ? c(d) : strFromU8(d, true);
      };
      var rzd = function(e) {
        return new Date((e >> 25) + 1980, (e >> 21 & 15) - 1, e >> 16 & 31, e >> 11 & 31, e >> 5 & 63, (e & 31) << 1);
      };
      var zh = function(d, b, c) {
        var fnl = b2(d, b + 28), efl = b2(d, b + 30), fn = dzs(d.subarray(b + 46, b + 46 + fnl), b2(d, b + 8) & 2048, c), es = b + 46 + fnl;
        var _a2 = z64hs(d, es, efl, b4(d, b + 20), b4(d, b + 24), b4(d, b + 42)), sc = _a2[0], su = _a2[1], off = _a2[2];
        return [b2(d, b + 10), rzd(b4(d, b + 12)), sc, su, fn, es + efl + b2(d, b + 32), b4(d, b + 38), off];
      };
      var z64hs = function(d, b, l, sc, su, off) {
        var nsc = sc == 4294967295, nsu = su == 4294967295, noff = off == 4294967295, e = b + l;
        var nf = nsc + nsu + noff;
        if (nf) {
          for (; b + 4 < e; b += 4 + b2(d, b + 2)) {
            if (b2(d, b) == 1) {
              return [
                nsc ? b8(d, b + 4 + 8 * nsu) : sc,
                nsu ? b8(d, b + 4) : su,
                noff ? b8(d, b + 4 + 8 * (nsu + nsc)) : off,
                1
              ];
            }
          }
        }
        return [sc, su, off, 0];
      };
      var exfl = function(ex) {
        var le = 0;
        if (ex) {
          for (var k in ex) {
            var l = ex[k].length;
            le += l + 4;
          }
        }
        if (le > 65535)
          err(9);
        return le;
      };
      var z64es = function(su, sc, lh) {
        return Math.max(su, sc, lh) > 4294967295 ? lh < 0 ? 20 : 28 : 0;
      };
      var wzh = function(d, b, f, fn, u, c, ce, co) {
        var fl2 = fn.length, col = co && co.length;
        var ex = f.extra, su = f.size;
        if (ex && ex[1])
          err(9);
        wbytes(d, b, ce >= 0 ? 33639248 : 67324752), b += 4;
        if (ce >= 0)
          d[b++] = 20, d[b++] = f.os;
        d[b] = 20, b += 2;
        d[b++] = f.flag << 1 | (c < 0 && 8), d[b++] = u && 8;
        d[b++] = f.compression, d[b++] = f.compression >> 8;
        var dt = new Date(f.mtime == null ? Date.now() : f.mtime), y = dt.getFullYear() - 1980;
        if (y < 0 || y > 119)
          err(10);
        wbytes(d, b, y << 25 | dt.getMonth() + 1 << 21 | dt.getDate() << 16 | dt.getHours() << 11 | dt.getMinutes() << 5 | dt.getSeconds() >> 1), b += 4;
        if (c >= 0) {
          var z64s = z64es(su, c, ce);
          if (z64s) {
            var z64e = new u8(z64s - 4);
            ex = mrg(ex || {}, { 1: z64e });
            wbytes8(z64e, 0, su);
            wbytes8(z64e, 8, c);
            if (ce >= 0) {
              wbytes8(z64e, 16, ce);
              ce = 4294967295;
            }
            su = c = 4294967295;
          }
          wbytes(d, b, f.crc);
          wbytes(d, b + 4, c);
          wbytes(d, b + 8, su);
        }
        wbytes(d, b + 12, fl2);
        wbytes(d, b + 14, exfl(ex)), b += 16;
        if (ce >= 0) {
          wbytes(d, b, col);
          wbytes(d, b + 6, f.attrs);
          wbytes(d, b + 10, ce), b += 14;
        }
        d.set(fn, b);
        b += fl2;
        for (var k in ex) {
          var exf = ex[k], l = exf.length;
          wbytes(d, b, +k);
          wbytes(d, b + 2, l);
          d.set(exf, b + 4), b += 4 + l;
        }
        if (col)
          d.set(co, b), b += col;
        return b;
      };
      var zfl = function(c, e) {
        return c > 65535 || e > 4294967295 ? 98 : 22;
      };
      var wzf = function(o, b, p, c, d, e) {
        if (c > 65535 || e > 4294967295) {
          wbytes(o, b, 101075792);
          o[b + 4] = 44;
          o[b + 12] = o[b + 14] = 45;
          wbytes8(o, b + 24, c);
          wbytes8(o, b + 32, c);
          wbytes8(o, b + 40, d);
          wbytes8(o, b + 48, e);
          wbytes(o, b + 56, 117853008);
          wbytes8(o, b + 64, b + p);
          o[b + 72] = 1;
          c = 65535, d = e = 4294967295, b += 76;
        }
        wbytes(o, b, 101010256);
        wbytes(o, b + 8, c);
        wbytes(o, b + 10, c);
        wbytes(o, b + 12, d);
        wbytes(o, b + 16, e);
      };
      var ZipPassThrough = /* @__PURE__ */ (function() {
        function ZipPassThrough2(filename) {
          this.filename = filename;
          this.c = crc();
          this.size = 0;
          this.compression = 0;
        }
        ZipPassThrough2.prototype.process = function(chunk, final) {
          this.ondata(null, chunk, final);
        };
        ZipPassThrough2.prototype.push = function(chunk, final) {
          if (!this.ondata)
            err(5);
          this.c.p(chunk);
          this.size += chunk.length;
          if (final)
            this.crc = this.c.d();
          this.process(chunk, final || false);
        };
        return ZipPassThrough2;
      })();
      exports.ZipPassThrough = ZipPassThrough;
      var ZipDeflate = /* @__PURE__ */ (function() {
        function ZipDeflate2(filename, opts) {
          var _this = this;
          if (!opts)
            opts = {};
          ZipPassThrough.call(this, filename);
          this.d = new Deflate(opts, function(dat, final) {
            _this.ondata(null, dat, final);
          });
          this.compression = 8;
          this.flag = dbf(opts.level);
        }
        ZipDeflate2.prototype.process = function(chunk, final) {
          try {
            this.d.push(chunk, final);
          } catch (e) {
            this.ondata(e, null, null);
          }
        };
        ZipDeflate2.prototype.push = function(chunk, final) {
          ZipPassThrough.prototype.push.call(this, chunk, final);
        };
        return ZipDeflate2;
      })();
      exports.ZipDeflate = ZipDeflate;
      var AsyncZipDeflate = /* @__PURE__ */ (function() {
        function AsyncZipDeflate2(filename, opts) {
          var _this = this;
          if (!opts)
            opts = {};
          ZipPassThrough.call(this, filename);
          this.d = new AsyncDeflate(opts, function(err2, dat, final) {
            _this.ondata(err2, dat, final);
          });
          this.compression = 8;
          this.flag = dbf(opts.level);
          this.terminate = this.d.terminate;
        }
        AsyncZipDeflate2.prototype.process = function(chunk, final) {
          this.d.push(chunk, final);
        };
        AsyncZipDeflate2.prototype.push = function(chunk, final) {
          ZipPassThrough.prototype.push.call(this, chunk, final);
        };
        return AsyncZipDeflate2;
      })();
      exports.AsyncZipDeflate = AsyncZipDeflate;
      var Zip = /* @__PURE__ */ (function() {
        function Zip2(cb) {
          this.ondata = cb;
          this.u = [];
          this.d = 1;
        }
        Zip2.prototype.add = function(file) {
          var _this = this;
          if (!this.ondata)
            err(5);
          try {
            if (this.d & 2)
              err(4 + (this.d & 1) * 8);
            var f = strToU8(file.filename), fl_1 = f.length;
            var com = file.comment, o = com && strToU8(com), ol = o ? o.length : 0;
            var u = fl_1 != file.filename.length || o && com.length != ol;
            var hl_1 = fl_1 + exfl(file.extra) + 30;
            if (fl_1 > 65535)
              err(11);
            if (ol > 65535)
              err(15);
            var header = new u8(hl_1);
            wzh(header, 0, file, f, u, -1, -1);
            var chks_1 = [header];
            var pAll_1 = function() {
              for (var _i = 0, chks_2 = chks_1; _i < chks_2.length; _i++) {
                var chk = chks_2[_i];
                _this.ondata(null, chk, false);
              }
              chks_1 = [];
            };
            var tr_1 = this.d;
            this.d = 0;
            var ind_1 = this.u.length;
            var uf_1 = mrg(file, {
              f,
              u,
              o,
              t: function() {
                if (file.terminate)
                  file.terminate();
              },
              r: function() {
                pAll_1();
                if (tr_1) {
                  var nxt = _this.u[ind_1 + 1];
                  if (nxt)
                    mt(nxt.r);
                  else
                    _this.d = 1;
                }
                tr_1 = 1;
              }
            });
            var cl_1 = 0;
            file.ondata = function(err2, dat, final) {
              if (err2) {
                _this.ondata(err2, dat, final);
                _this.terminate();
              } else {
                cl_1 += dat.length;
                chks_1.push(dat);
                if (final) {
                  var z64 = Math.max(cl_1, file.size) > 4294967295;
                  var dd = new u8(z64 ? 24 : 16);
                  wbytes(dd, 0, 134695760);
                  wbytes(dd, 4, file.crc);
                  wbytes8(dd, 8, cl_1);
                  wbytes8(dd, z64 ? 16 : 12, file.size);
                  chks_1.push(dd);
                  uf_1.c = cl_1, uf_1.b = hl_1 + cl_1 + dd.length, uf_1.crc = file.crc, uf_1.size = file.size;
                  if (tr_1)
                    uf_1.r();
                  tr_1 = 1;
                } else if (tr_1)
                  pAll_1();
              }
            };
            this.u.push(uf_1);
          } catch (e) {
            this.ondata(e, null, null);
          }
        };
        Zip2.prototype.end = function() {
          var _this = this;
          if (this.d & 2) {
            this.ondata(err(4 + (this.d & 1) * 8, 0, 1), null, null);
            return;
          }
          if (this.d)
            this.e();
          else
            this.u.push({
              r: function() {
                if (!(_this.d & 1))
                  return;
                _this.u.splice(-1, 1);
                _this.e();
              },
              t: function() {
              }
            });
          this.d = 3;
        };
        Zip2.prototype.e = function() {
          var bt = 0, l = 0, tl = 0, p = 0;
          for (var _i = 0, _a2 = this.u; _i < _a2.length; _i++) {
            var f = _a2[_i];
            tl += 46 + f.f.length + exfl(f.extra) + z64es(f.size, f.c, p) + (f.o ? f.o.length : 0), p += f.b;
          }
          var out = new u8(tl + zfl(this.u.length, p));
          for (var _b2 = 0, _c = this.u; _b2 < _c.length; _b2++) {
            var f = _c[_b2];
            bt = wzh(out, bt, f, f.f, f.u, f.c, l, f.o), l += f.b;
          }
          wzf(out, bt, p, this.u.length, tl, l);
          this.ondata(null, out, true);
          this.d = 2;
        };
        Zip2.prototype.terminate = function() {
          for (var _i = 0, _a2 = this.u; _i < _a2.length; _i++) {
            var f = _a2[_i];
            f.t();
          }
          this.d = 2;
        };
        return Zip2;
      })();
      exports.Zip = Zip;
      function zip(data, opts, cb) {
        if (!cb)
          cb = opts, opts = {};
        if (typeof cb != "function")
          err(7);
        var r = /* @__PURE__ */ Object.create(null);
        fltn(data, "", r, opts);
        var k = Object.keys(r);
        var lft = k.length, o = 0, tot = 0;
        var slft = lft, files = new Array(lft);
        var term = [];
        var tAll = function() {
          for (var i3 = 0; i3 < term.length; ++i3)
            term[i3]();
        };
        var cbd = function(a, b) {
          mt(function() {
            cb(a, b);
          });
        };
        mt(function() {
          cbd = cb;
        });
        var cbf = function() {
          var out = new u8(tot + zfl(slft, o)), oe = o, cdl = tot - o;
          for (var i3 = 0; i3 < slft; ++i3) {
            var f = files[i3];
            try {
              out.set(f.c, wzh(out, f.o, f, f.f, f.u, f.c.length, -1));
              o = wzh(out, o, f, f.f, f.u, f.c.length, f.o, f.m);
            } catch (e) {
              return cbd(e, null);
            }
          }
          wzf(out, o, 0, files.length, cdl, oe);
          cbd(null, out);
        };
        if (!lft)
          cbf();
        var _loop_1 = function(i3) {
          var fn = k[i3];
          var _a2 = r[fn], file = _a2[0], p = _a2[1];
          var c = crc(), size = file.length;
          c.p(file);
          var f = strToU8(fn), s = f.length;
          var com = p.comment, m = com && strToU8(com), ms = m ? m.length : 0;
          var exl;
          var compression = p.level == 0 ? 0 : 8;
          var cbl = function(e, d) {
            if (e) {
              i3 = slft;
              tAll();
              cbd(e, null);
            } else {
              var l = d.length;
              files[i3] = mrg(p, {
                size,
                crc: c.d(),
                c: d,
                f,
                m,
                u: s != fn.length || m && com.length != ms,
                o,
                compression
              });
              var linc = 30 + s + exl + z64es(size, l, -1) + l;
              tot += linc + 46 + s + exl + z64es(size, l, o) + ms;
              o += linc;
              if (!--lft)
                cbf();
            }
          };
          try {
            exl = exfl(p.extra);
            if (s > 65535)
              err(11);
            if (ms > 65535)
              err(15);
            if (!compression)
              cbl(null, file);
            else if (size < 16e4)
              mt(function() {
                try {
                  cbl(null, deflateSync(file, p));
                } catch (e) {
                  cbl(e, null);
                }
              });
            else
              term.push(deflate(file, p, cbl));
          } catch (e) {
            cbl(e, null);
          }
          out_i_1 = i3;
        };
        var out_i_1;
        for (var i2 = 0; i2 < slft; ++i2) {
          _loop_1(i2);
          i2 = out_i_1;
        }
        return tAll;
      }
      function zipSync(data, opts) {
        if (!opts)
          opts = {};
        var r = /* @__PURE__ */ Object.create(null);
        var files = [];
        fltn(data, "", r, opts);
        var o = 0;
        var tot = 0;
        for (var fn in r) {
          var _a2 = r[fn], file = _a2[0], p = _a2[1];
          var compression = p.level == 0 ? 0 : 8;
          var f = strToU8(fn), s = f.length;
          var com = p.comment, m = com && strToU8(com), ms = m ? m.length : 0;
          var exl = exfl(p.extra);
          if (s > 65535)
            err(11);
          if (ms > 65535)
            err(15);
          var d = compression ? deflateSync(file, p) : file, l = d.length;
          var c = crc();
          c.p(file);
          files.push(mrg(p, {
            size: file.length,
            crc: c.d(),
            c: d,
            f,
            m,
            u: s != fn.length || m && com.length != ms,
            o,
            compression
          }));
          var linc = 30 + s + exl + z64es(file.length, l, -1) + l;
          tot += linc + 46 + s + exl + z64es(file.length, l, o) + ms;
          o += linc;
        }
        var out = new u8(tot + zfl(files.length, o)), oe = o, cdl = tot - o;
        for (var i2 = 0; i2 < files.length; ++i2) {
          var f = files[i2];
          out.set(f.c, wzh(out, f.o, f, f.f, f.u, f.c.length, -1));
          o = wzh(out, o, f, f.f, f.u, f.c.length, f.o, f.m);
        }
        wzf(out, o, 0, files.length, cdl, oe);
        return out;
      }
      var UnzipPassThrough = /* @__PURE__ */ (function() {
        function UnzipPassThrough2() {
        }
        UnzipPassThrough2.prototype.push = function(chunk, final) {
          this.ondata(null, chunk, final);
        };
        UnzipPassThrough2.compression = 0;
        return UnzipPassThrough2;
      })();
      exports.UnzipPassThrough = UnzipPassThrough;
      var UnzipInflate = /* @__PURE__ */ (function() {
        function UnzipInflate2() {
          var _this = this;
          this.i = new Inflate(function(dat, final) {
            _this.ondata(null, dat, final);
          });
        }
        UnzipInflate2.prototype.push = function(chunk, final) {
          try {
            this.i.push(chunk, final);
          } catch (e) {
            this.ondata(e, null, null);
          }
        };
        UnzipInflate2.compression = 8;
        return UnzipInflate2;
      })();
      exports.UnzipInflate = UnzipInflate;
      var AsyncUnzipInflate = /* @__PURE__ */ (function() {
        function AsyncUnzipInflate2(_, sz) {
          var _this = this;
          if (sz < 32e4) {
            this.i = new Inflate(function(dat, final) {
              _this.ondata(null, dat, final);
            });
          } else {
            this.i = new AsyncInflate(function(err2, dat, final) {
              _this.ondata(err2, dat, final);
            });
            this.terminate = this.i.terminate;
          }
        }
        AsyncUnzipInflate2.prototype.push = function(chunk, final) {
          if (this.i.terminate)
            chunk = slc(chunk, 0);
          try {
            this.i.push(chunk, final);
          } catch (e) {
            this.ondata(e, null, null);
          }
        };
        AsyncUnzipInflate2.compression = 8;
        return AsyncUnzipInflate2;
      })();
      exports.AsyncUnzipInflate = AsyncUnzipInflate;
      var Unzip = /* @__PURE__ */ (function() {
        function Unzip2(cb) {
          this.onfile = cb;
          this.k = [[]];
          this.o = {
            0: UnzipPassThrough
          };
          this.c = 0;
          this.p = et;
        }
        Unzip2.prototype.push = function(chunk, final) {
          var _this = this;
          if (!this.onfile)
            err(5);
          if (!this.p)
            err(4);
          for (; ; ) {
            if (this.c > 0) {
              var len = Math.min(this.c, chunk.length);
              var toAdd = chunk.subarray(0, len);
              this.c -= len;
              if (this.d)
                this.d.push(toAdd, !this.c);
              else
                this.k[0].push(toAdd);
              chunk = chunk.subarray(len);
              if (!chunk.length)
                break;
            } else {
              var f = 0, i2 = 0, is = void 0, buf = void 0;
              if (!this.p.length)
                buf = chunk;
              else if (!chunk.length)
                buf = this.p;
              else {
                buf = new u8(this.p.length + chunk.length);
                buf.set(this.p), buf.set(chunk, this.p.length);
              }
              var l = buf.length, oc = this.c, add = oc && this.d;
              var _loop_2 = function() {
                var sig = b4(buf, i2);
                if (sig == 67324752) {
                  f = 1, is = i2;
                  this_1.d = null;
                  this_1.c = 0;
                  var bf = b2(buf, i2 + 6), cmp_1 = b2(buf, i2 + 8), u = bf & 2048, dd = bf & 8, fnl = b2(buf, i2 + 26), es = b2(buf, i2 + 28);
                  if (l > i2 + 30 + fnl + es) {
                    var chks_3 = [];
                    this_1.k[1] = this_1.k[0];
                    this_1.k[0] = chks_3;
                    f = 2;
                    var mtm = rzd(b4(buf, i2 + 10)), lsc = b4(buf, i2 + 18), lsu = b4(buf, i2 + 22);
                    var fn_1 = dzs(buf.subarray(i2 + 30, i2 += 30 + fnl), u, this_1.filenameDecoder);
                    var _a2 = z64hs(buf, i2, es, lsc, lsu, 0), sc_1 = _a2[0], su_1 = _a2[1], z64 = _a2[3];
                    if (dd)
                      sc_1 = -1 - z64;
                    i2 += es;
                    this_1.c = sc_1;
                    var d_1;
                    var file_1 = {
                      name: fn_1,
                      compression: cmp_1,
                      mtime: mtm,
                      start: function() {
                        if (!file_1.ondata)
                          err(5);
                        if (!sc_1)
                          file_1.ondata(null, et, true);
                        else {
                          var ctr = _this.o[cmp_1];
                          if (!ctr)
                            file_1.ondata(err(14, "unknown compression type " + cmp_1, 1), null, null);
                          d_1 = sc_1 < 0 ? new ctr(fn_1) : new ctr(fn_1, sc_1, su_1);
                          d_1.ondata = function(err2, dat3, final2) {
                            file_1.ondata(err2, dat3, final2);
                          };
                          for (var _i = 0, chks_4 = chks_3; _i < chks_4.length; _i++) {
                            var dat2 = chks_4[_i];
                            d_1.push(dat2, false);
                          }
                          if (_this.k[0] == chks_3 && _this.c)
                            _this.d = d_1;
                          else
                            d_1.push(et, true);
                        }
                      },
                      terminate: function() {
                        if (d_1 && d_1.terminate)
                          d_1.terminate();
                      }
                    };
                    if (sc_1 >= 0)
                      file_1.size = sc_1, file_1.originalSize = su_1;
                    this_1.onfile(file_1);
                  }
                  return "break";
                } else if (oc) {
                  if (sig == 134695760) {
                    is = i2 += 12 + (oc == -2 && 8), f = 3, this_1.c = 0;
                    return "break";
                  } else if (sig == 33639248) {
                    is = i2, f = 3, this_1.c = 0;
                    return "break";
                  }
                }
              };
              var this_1 = this;
              for (; i2 < l - 4; ++i2) {
                var state_1 = _loop_2();
                if (state_1 === "break")
                  break;
              }
              this.p = et;
              if (oc < 0) {
                var dat = f ? buf.subarray(0, is - 12 - (oc == -2 && 8) - (b4(buf, is - 16) == 134695760 && 4)) : buf.subarray(0, i2);
                if (add)
                  add.push(dat, !!f);
                else
                  this.k[+(f == 2)].push(dat);
              }
              chunk = buf.subarray(i2);
              if (f < 2) {
                this.p = chunk;
                break;
              }
            }
          }
          if (final) {
            if (this.c)
              err(13);
            this.p = null;
          }
        };
        Unzip2.prototype.register = function(decoder) {
          this.o[decoder.compression] = decoder;
        };
        return Unzip2;
      })();
      exports.Unzip = Unzip;
      var mt = typeof queueMicrotask == "function" ? queueMicrotask : typeof setTimeout == "function" ? setTimeout : function(fn) {
        fn();
      };
      function unzip(data, opts, cb) {
        if (!cb)
          cb = opts, opts = {};
        if (typeof cb != "function")
          err(7);
        var term = [];
        var tAll = function() {
          for (var i3 = 0; i3 < term.length; ++i3)
            term[i3]();
        };
        var files = /* @__PURE__ */ Object.create(null);
        var cbd = function(a, b) {
          mt(function() {
            cb(a, b);
          });
        };
        mt(function() {
          cbd = cb;
        });
        var l = data.length;
        var e = l - 22;
        for (; b4(data, e) != 101010256; --e) {
          if (e < 0 || l - e > 65558) {
            cbd(err(13, 0, 1), null);
            return tAll;
          }
        }
        ;
        var lft = b2(data, e + 8);
        var o = b4(data, e + 16);
        if (b4(data, e - 20) == 117853008) {
          var ze = b8(data, e - 12);
          if (b4(data, ze) == 101075792) {
            lft = b4(data, ze + 32);
            o = b8(data, ze + 48);
          }
        }
        if (lft) {
          var slft_1 = lft;
          var fltr = opts && opts.filter;
          var fnd = opts && opts.filenameDecoder;
          var _loop_3 = function(i3) {
            var fn;
            var cbl = function(e2, d) {
              if (e2) {
                i3 = slft_1;
                tAll();
                cbd(e2, null);
              } else {
                if (d)
                  files[fn] = d;
                if (!--lft)
                  cbd(null, files);
              }
            };
            try {
              var _a2 = zh(data, o, fnd), c = _a2[0], mtm = _a2[1], sc_2 = _a2[2], su_2 = _a2[3], tfn = _a2[4], no = _a2[5], ea = _a2[6], off = _a2[7], b_1 = slzh(data, off);
              fn = tfn;
              o = no;
              if (o > l || b_1 + sc_2 > l || c == 8 && su_2 > sc_2 * 1032)
                err(13);
              if (!fltr || fltr({
                name: fn,
                compression: c,
                mtime: mtm,
                attrs: ea,
                size: sc_2,
                originalSize: su_2
              })) {
                if (!c)
                  cbl(null, slc(data, b_1, b_1 + sc_2));
                else if (c == 8) {
                  if (su_2 < 524288 || sc_2 > 0.8 * su_2)
                    mt(function() {
                      try {
                        cbl(null, inflateSync(data.subarray(b_1, b_1 + sc_2), { out: new u8(su_2) }));
                      } catch (e2) {
                        cbl(e2, null);
                      }
                    });
                  else
                    term.push(inflate(slc(data, b_1, b_1 + sc_2), { size: su_2, consume: true }, cbl));
                } else
                  err(14, "unknown compression type " + c);
              } else
                cbl(null, null);
            } catch (e2) {
              cbl(e2, null);
            }
            out_i_2 = i3;
          };
          var out_i_2;
          for (var i2 = 0; i2 < slft_1; ++i2) {
            _loop_3(i2);
            i2 = out_i_2;
          }
        } else
          cbd(null, files);
        return tAll;
      }
      function unzipSync(data, opts) {
        var files = /* @__PURE__ */ Object.create(null);
        var l = data.length;
        var e = l - 22;
        for (; b4(data, e) != 101010256; --e) {
          if (e < 0 || l - e > 65558)
            err(13);
        }
        ;
        var c = b2(data, e + 8);
        var o = b4(data, e + 16);
        if (b4(data, e - 20) == 117853008) {
          var ze = b8(data, e - 12);
          if (b4(data, ze) == 101075792) {
            c = b4(data, ze + 32);
            o = b8(data, ze + 48);
          }
        }
        if (!c)
          return files;
        var fltr = opts && opts.filter;
        var fnd = opts && opts.filenameDecoder;
        for (var i2 = 0; i2 < c; ++i2) {
          var _a2 = zh(data, o, fnd), c_1 = _a2[0], mtm = _a2[1], sc = _a2[2], su = _a2[3], fn = _a2[4], no = _a2[5], ea = _a2[6], off = _a2[7], b = slzh(data, off);
          o = no;
          if (o > l || b + sc > l || c_1 == 8 && su > sc * 1032)
            err(13);
          if (!fltr || fltr({
            name: fn,
            compression: c_1,
            mtime: mtm,
            attrs: ea,
            size: sc,
            originalSize: su
          })) {
            if (!c_1)
              files[fn] = slc(data, b, b + sc);
            else if (c_1 == 8)
              files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
            else
              err(14, "unknown compression type " + c_1);
          }
        }
        return files;
      }
    }
  });

  // shims/zlib.js
  var require_zlib = __commonJS({
    "shims/zlib.js"(exports, module) {
      "use strict";
      init_inject();
      var fflate = require_browser();
      function inflateRawSync(buf) {
        return import_buffer.Buffer.from(fflate.inflateSync(new Uint8Array(buf)));
      }
      function unzipSync(buf) {
        return fflate.unzipSync(new Uint8Array(buf));
      }
      module.exports = { inflateRawSync, unzipSync };
    }
  });

  // vendor-lib/docimport.js
  var require_docimport = __commonJS({
    "vendor-lib/docimport.js"(exports, module) {
      "use strict";
      init_inject();
      var fs2 = require_fs();
      var path2 = require_path();
      var zlib = require_zlib();
      var MAX_FILE_BYTES = 25 * 1024 * 1024;
      var MAX_TEXT_CHARS = 2e5;
      function clipText(s) {
        const t = String(s == null ? "" : s).replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
        if (t.length <= MAX_TEXT_CHARS) return { text: t, clipped: false };
        return { text: t.slice(0, MAX_TEXT_CHARS) + "\n…（内容过长，已截断）", clipped: true };
      }
      function decodeXmlEntities(s) {
        return String(s || "").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
          try {
            return String.fromCodePoint(parseInt(h, 16));
          } catch {
            return "";
          }
        }).replace(/&#(\d+);/g, (_, d) => {
          try {
            return String.fromCodePoint(parseInt(d, 10));
          } catch {
            return "";
          }
        }).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
      }
      function readZipEntry(buf, entryName) {
        if (!buf || buf.length < 22) throw new Error("DOCX 文件损坏（文件过短）");
        const minPos = Math.max(0, buf.length - 65557);
        let eocd = -1;
        for (let i = buf.length - 22; i >= minPos; i--) {
          if (buf.readUInt32LE(i) === 101010256) {
            eocd = i;
            break;
          }
        }
        if (eocd < 0) throw new Error("DOCX 文件损坏（找不到 ZIP 目录）");
        const total = buf.readUInt16LE(eocd + 10);
        const cdOffset = buf.readUInt32LE(eocd + 16);
        if (cdOffset === 4294967295 || total === 65535) throw new Error("暂不支持 ZIP64 格式的超大 DOCX，请拆分后再导入");
        let p = cdOffset;
        for (let n = 0; n < total; n++) {
          if (p + 46 > buf.length || buf.readUInt32LE(p) !== 33639248) break;
          const method = buf.readUInt16LE(p + 10);
          const compSize = buf.readUInt32LE(p + 20);
          const nameLen = buf.readUInt16LE(p + 28);
          const extraLen = buf.readUInt16LE(p + 30);
          const commentLen = buf.readUInt16LE(p + 32);
          const localOffset = buf.readUInt32LE(p + 42);
          const name = buf.slice(p + 46, p + 46 + nameLen).toString("utf8");
          p += 46 + nameLen + extraLen + commentLen;
          if (name !== entryName) continue;
          if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 67324752) {
            throw new Error("DOCX 文件损坏（条目头非法）");
          }
          const lNameLen = buf.readUInt16LE(localOffset + 26);
          const lExtraLen = buf.readUInt16LE(localOffset + 28);
          const dataStart = localOffset + 30 + lNameLen + lExtraLen;
          const compressed = buf.slice(dataStart, dataStart + compSize);
          if (compressed.length < compSize) throw new Error("DOCX 文件损坏（数据不完整）");
          if (method === 0) return compressed;
          if (method === 8) return zlib.inflateRawSync(compressed);
          throw new Error("DOCX 使用了不支持的压缩方式（method=" + method + "）");
        }
        return null;
      }
      function docxXmlToText(xml) {
        let s = String(xml || "");
        s = s.replace(/<w:instrText[^>]*>[\s\S]*?<\/w:instrText>/g, "");
        s = s.replace(/<w:tab\/>/g, "	");
        s = s.replace(/<w:br[^>]*\/>/g, "\n");
        s = s.replace(/<w:cr[^>]*\/>/g, "\n");
        s = s.replace(/<\/w:tc>/g, "	");
        s = s.replace(/<\/w:tr>/g, "\n");
        s = s.replace(/<\/w:p>/g, "\n");
        s = s.replace(/<[^>]+>/g, "");
        return decodeXmlEntities(s);
      }
      function extractDocx(buf) {
        const xml = readZipEntry(buf, "word/document.xml");
        if (!xml) throw new Error("这不是有效的 Word(.docx) 文档（缺少 word/document.xml）");
        const raw = docxXmlToText(xml.toString("utf8"));
        return clipText(raw);
      }
      async function extractPdf(buf) {
        const vendorDir = path2.join("/lib", "..", "vendor", "pdfjs");
        const pdfjsPath = path2.join(vendorDir, "build", "pdf.min.js");
        if (!fs2.existsSync(pdfjsPath)) throw new Error("缺少内置 PDF 解析组件，无法导入 PDF");
        const origWarn = console.warn;
        let pdfjsLib;
        try {
          console.warn = function(...args) {
            if (String(args[0] || "").indexOf("Cannot polyfill") >= 0) return;
            origWarn.apply(console, args);
          };
          pdfjsLib = __require(pdfjsPath);
        } finally {
          console.warn = origWarn;
        }
        try {
          if (pdfjsLib.GlobalWorkerOptions) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = path2.join(vendorDir, "build", "pdf.worker.min.js");
          }
        } catch {
        }
        const task = pdfjsLib.getDocument({
          data: new Uint8Array(buf),
          cMapUrl: path2.join(vendorDir, "cmaps") + path2.sep,
          cMapPacked: true,
          standardFontDataUrl: path2.join(vendorDir, "standard_fonts") + path2.sep,
          useWorkerFetch: false,
          isEvalSupported: false,
          disableFontFace: true
        });
        const doc = await task.promise;
        try {
          const pages = [];
          const pageCount = Math.min(doc.numPages, 200);
          for (let i = 1; i <= pageCount; i++) {
            const page = await doc.getPage(i);
            const content = await page.getTextContent();
            let text = "";
            let prevAsciiWord = false;
            let lastY = null;
            for (const it of content.items || []) {
              const str = String(it && it.str || "");
              if (!str) continue;
              const y = it && it.transform && it.transform.length >= 6 ? Number(it.transform[5]) : null;
              if (text && y != null && lastY != null && Math.abs(y - lastY) > 2 && !/\n$/.test(text)) {
                text += "\n";
              }
              if (text && prevAsciiWord && /^[A-Za-z0-9]/.test(str) && /[A-Za-z0-9.,;:!?)]$/.test(text.slice(-1))) {
                text += " ";
              }
              text += str;
              if (it.hasEOL) text += "\n";
              prevAsciiWord = /[A-Za-z0-9]$/.test(str);
              if (y != null) lastY = y;
            }
            pages.push(text.trim());
            try {
              page.cleanup();
            } catch {
            }
          }
          const joined = pages.join("\n\n");
          const out = clipText(joined);
          if (doc.numPages > pageCount) out.text += `
…（共 ${doc.numPages} 页，仅提取前 ${pageCount} 页）`;
          return out;
        } finally {
          try {
            await doc.destroy();
          } catch {
          }
        }
      }
      function extractTextFile(buf) {
        let text;
        if (buf.length >= 2 && buf[0] === 255 && buf[1] === 254) {
          text = buf.slice(2).toString("utf16le");
        } else {
          text = buf.slice(0, 3).toString("hex") === "efbbbf" ? buf.slice(3).toString("utf8") : buf.toString("utf8");
        }
        return clipText(text);
      }
      function safeBaseName(filePath) {
        try {
          return path2.basename(filePath).replace(/\.[^.]+$/, "");
        } catch {
          return "导入文档";
        }
      }
      async function importDocument(filePath) {
        const fp = String(filePath || "").trim();
        if (!fp) return { ok: false, error: "缺少文件路径" };
        let st;
        try {
          st = fs2.statSync(fp);
        } catch {
          return { ok: false, error: "文件不存在或无法读取" };
        }
        if (!st.isFile()) return { ok: false, error: "请选择文件" };
        if (st.size > MAX_FILE_BYTES) return { ok: false, error: "文件超过 25 MB 上限，请拆分后再导入" };
        const ext = path2.extname(fp).toLowerCase();
        let buf;
        try {
          buf = fs2.readFileSync(fp);
        } catch (e) {
          return { ok: false, error: "读取文件失败：" + String(e && e.message || e) };
        }
        try {
          let res;
          let kind = ext.replace(".", "");
          if (ext === ".docx") res = extractDocx(buf);
          else if (ext === ".pdf") {
            return { ok: false, error: "手机端暂不支持直接导入 PDF，请转成 Word / TXT 后导入，或截图后按图片识别" };
          } else if (ext === ".txt" || ext === ".md" || ext === ".markdown") {
            res = extractTextFile(buf);
            kind = ext === ".txt" ? "txt" : "md";
          } else {
            return { ok: false, error: "暂不支持该文件类型：仅支持 .docx / .pdf / .txt / .md" };
          }
          if (!res || !String(res.text || "").trim()) {
            return {
              ok: false,
              error: ext === ".pdf" ? "PDF 中没有提取到可复制文字（可能是扫描件或图片型 PDF，可尝试截图后按图片导入）" : "文档中没有可读取的文字内容"
            };
          }
          return {
            ok: true,
            kind,
            title: safeBaseName(fp),
            text: res.text,
            chars: res.text.length,
            clipped: !!res.clipped
          };
        } catch (e) {
          return { ok: false, error: "解析文档失败：" + String(e && e.message || e) };
        }
      }
      module.exports = {
        MAX_FILE_BYTES,
        MAX_TEXT_CHARS,
        decodeXmlEntities,
        docxXmlToText,
        extractDocx,
        extractPdf,
        extractTextFile,
        importDocument
      };
    }
  });

  // vendor-lib/contactutil.js
  var require_contactutil = __commonJS({
    "vendor-lib/contactutil.js"(exports, module) {
      "use strict";
      init_inject();
      var crypto2 = require_crypto();
      var T2 = require_timeutil();
      var ROLES = ["客户", "同事", "上级", "下属", "供应商", "合作伙伴", "朋友", "其他"];
      function clean(v, max) {
        return String(v == null ? "" : v).trim().slice(0, max);
      }
      function normalizeContact(data = {}) {
        const rawRole = clean(data.role, 20);
        return {
          name: clean(data.name, 60),
          company: clean(data.company, 100),
          title: clean(data.title, 80),
          role: ROLES.includes(rawRole) ? rawRole : rawRole ? "其他" : "",
          phone: clean(data.phone, 40),
          email: clean(data.email, 120).toLowerCase(),
          birthday: clean(data.birthday, 10),
          note: clean(data.note, 500)
        };
      }
      function validateContact(data) {
        const v = normalizeContact(data);
        if (!v.name) return { ok: false, error: "请填写联系人姓名", value: v };
        if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) {
          return { ok: false, error: "邮箱格式不正确，请检查后重试", value: v };
        }
        if (v.birthday && !/^\d{1,2}-\d{1,2}$|^\d{4}-\d{1,2}-\d{1,2}$/.test(v.birthday)) {
          return { ok: false, error: "生日格式请写 MM-DD 或 YYYY-MM-DD", value: v };
        }
        if (v.birthday) v.birthday = /^\d{4}-/.test(v.birthday) ? v.birthday.replace(/^(\d{4})-(\d)-/, "$1-0$2-").replace(/-(\d)$/, "-0$1") : v.birthday.replace(/^(\d)-/, "0$1-").replace(/-(\d)$/, "-0$1");
        return { ok: true, value: v };
      }
      function buildMailtoUrl({ to, subject = "", body = "", cc = "" } = {}) {
        const addr = String(to || "").trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr)) return { ok: false, error: "收件人邮箱格式不正确" };
        const params = [];
        const subj = String(subject || "").trim().slice(0, 200);
        const text = String(body || "").slice(0, 12e3);
        params.push("subject=" + encodeURIComponent(subj));
        params.push("body=" + encodeURIComponent(text));
        const c = String(cc || "").trim();
        if (c && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) params.push("cc=" + encodeURIComponent(c));
        return { ok: true, url: "mailto:" + encodeURIComponent(addr).replace(/%40/g, "@") + "?" + params.join("&") };
      }
      function icsEscape(s) {
        return String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
      }
      function foldLine(line) {
        const s = String(line || "");
        if (s.length <= 60) return s;
        const parts = [];
        for (let i = 0; i < s.length; i += 60) parts.push(s.slice(i, i + 60));
        return parts.join("\r\n ");
      }
      function compactDate(dateStr) {
        const m = String(dateStr || "").trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        if (!m) return null;
        return `${m[1]}${T2.pad2(+m[2])}${T2.pad2(+m[3])}`;
      }
      function compactTime(timeStr) {
        const m = String(timeStr || "").trim().match(/^(\d{1,2}):(\d{2})/);
        if (!m) return null;
        const hh = +m[1];
        const mm = +m[2];
        if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
        return `${T2.pad2(hh)}${T2.pad2(mm)}00`;
      }
      function toUtcStamp(d = /* @__PURE__ */ new Date()) {
        const p = (n) => String(n).padStart(2, "0");
        return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
      }
      function buildIcs(opts = {}) {
        const title = clean(opts.title, 160) || "会议邀请";
        const date = compactDate(opts.date);
        const start = compactTime(opts.start || "09:00");
        let end = compactTime(opts.end || "");
        if (!date) return { ok: false, error: "请选择会议日期" };
        if (!start) return { ok: false, error: "请填写有效的开始时间（HH:mm）" };
        if (opts.end && !end) return { ok: false, error: "结束时间格式应为 HH:mm" };
        const startMin = +String(opts.start || "09:00").slice(0, 2) * 60 + +String(opts.start || "09:00").slice(3, 5);
        let endMin = end ? +String(opts.end).slice(0, 2) * 60 + +String(opts.end).slice(3, 5) : startMin + 60;
        if (endMin <= startMin) return { ok: false, error: "结束时间要晚于开始时间" };
        const eh = Math.floor(endMin / 60);
        const em = endMin % 60;
        if (eh > 23) return { ok: false, error: "会议结束时间不能跨天" };
        const endCompact = `${T2.pad2(eh)}${T2.pad2(em)}00`;
        const now = opts.now || /* @__PURE__ */ new Date();
        const uid = opts.uid || crypto2.randomUUID() + "@ami.local";
        const lines = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//yht制作//阿秘 AI 秘书//ZH",
          "CALSCALE:GREGORIAN",
          "METHOD:REQUEST",
          "BEGIN:VEVENT",
          "UID:" + uid,
          "DTSTAMP:" + toUtcStamp(now),
          `DTSTART:${date}T${start}`,
          `DTEND:${date}T${endCompact}`,
          "SUMMARY:" + icsEscape(title)
        ];
        if (opts.location) lines.push("LOCATION:" + icsEscape(clean(opts.location, 200)));
        let desc = String(opts.description || "").trim().slice(0, 4e3);
        if (opts.attendeeName && !desc.includes(opts.attendeeName)) desc = (desc ? desc + "\n" : "") + "参会人：" + opts.attendeeName;
        if (desc) lines.push("DESCRIPTION:" + icsEscape(desc));
        if (opts.organizerName) lines.push("ORGANIZER;CN=" + icsEscape(clean(opts.organizerName, 60)) + ":mailto:ami@localhost");
        if (opts.attendeeEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(opts.attendeeEmail).trim())) {
          lines.push(
            "ATTENDEE;CN=" + icsEscape(clean(opts.attendeeName || opts.attendeeEmail, 80)) + ";ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:" + opts.attendeeEmail.trim()
          );
        }
        lines.push("STATUS:CONFIRMED", "SEQUENCE:0", "END:VEVENT", "END:VCALENDAR");
        return { ok: true, content: lines.map(foldLine).join("\r\n") + "\r\n", uid };
      }
      function buildInviteText(opts = {}) {
        const lines = [];
        lines.push("会议邀请：" + (clean(opts.title, 160) || "会议"));
        if (opts.date) lines.push("时间：" + opts.date + (opts.start ? " " + opts.start : "") + (opts.end ? " - " + opts.end : ""));
        if (opts.location) lines.push("地点：" + clean(opts.location, 200));
        if (opts.attendeeName) lines.push("参会人：" + clean(opts.attendeeName, 80));
        if (opts.description) lines.push("", String(opts.description).trim().slice(0, 2e3));
        return lines.join("\n");
      }
      module.exports = {
        ROLES,
        normalizeContact,
        validateContact,
        buildMailtoUrl,
        buildIcs,
        buildInviteText,
        icsEscape,
        foldLine
      };
    }
  });

  // vendor-lib/tencentmeeting.js
  var require_tencentmeeting = __commonJS({
    "vendor-lib/tencentmeeting.js"(exports, module) {
      "use strict";
      init_inject();
      var MCP_ENDPOINT = "https://mcp.meeting.tencent.com/mcp/wemeet-open/v1";
      var MCP_PROTOCOL_VERSION = "2025-03-26";
      var MCP_SKILL_VERSION = "1.1.3";
      var CLIENT_INFO = { os: "Android", agent: "Ami", model: "Ami Android" };
      function clean(raw) {
        return String(raw == null ? "" : raw).trim();
      }
      function normalizeToken(raw) {
        const token = clean(raw);
        if (!token) return { ok: false, error: "请先粘贴腾讯会议 Token" };
        if (/[\r\n\t]/.test(token) || /\s/.test(token)) return { ok: false, error: "Token 格式不正确：应为一行、不能包含空格或换行" };
        if (token.length < 16 || token.length > 200) return { ok: false, error: "Token 格式不正确：长度不在合理范围内，请重新从官方页面复制" };
        return { ok: true, token };
      }
      function validDate(s) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
        const y = Number(s.slice(0, 4));
        const m = Number(s.slice(5, 7));
        const d = Number(s.slice(8, 10));
        if (y < 2e3 || m < 1 || m > 12 || d < 1 || d > 31) return false;
        const dt = new Date(y, m - 1, d);
        return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
      }
      function validTime(s) {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) return false;
        return true;
      }
      function toCstIso(date, time) {
        return date + "T" + time + ":00+08:00";
      }
      function validateMeetingInput(payload = {}) {
        const subject = clean(payload.subject);
        if (!subject) return { ok: false, error: "请填写会议主题" };
        if (subject.length > 160) return { ok: false, error: "会议主题不能超过 160 个字" };
        const date = clean(payload.date);
        const start = clean(payload.start);
        const end = clean(payload.end);
        if (!validDate(date)) return { ok: false, error: "请选择有效的会议日期" };
        if (!validTime(start)) return { ok: false, error: "开始时间格式应为 HH:mm" };
        if (!validTime(end)) return { ok: false, error: "结束时间格式应为 HH:mm" };
        if (end <= start) return { ok: false, error: "结束时间要晚于开始时间（暂不支持跨天会议）" };
        const startTime = toCstIso(date, start);
        const endTime = toCstIso(date, end);
        const startMs = Date.parse(startTime);
        if (Number.isFinite(startMs) && startMs < Date.now() - 60 * 1e3) {
          return { ok: false, error: "会议开始时间已经过去，请选择晚于当前的时间" };
        }
        let description = clean(payload.description);
        if (description) description = description.slice(0, 2e3);
        return {
          ok: true,
          value: { subject, startTime, endTime, timeZone: "Asia/Shanghai", description }
        };
      }
      function parseRpcText(raw) {
        let text = String(raw == null ? "" : raw).trim();
        if (!text) throw mcpError("EMPTY", "腾讯会议返回了空响应");
        if (text[0] === "{" || text[0] === "[") {
          try {
            return JSON.parse(text);
          } catch {
            throw mcpError("BAD_JSON", "腾讯会议返回格式异常");
          }
        }
        let last = "";
        text.split(/\r?\n/).forEach((line) => {
          const m = line.match(/^data:[ \t]?(.*)$/);
          if (m && m[1]) last = m[1];
        });
        if (last) {
          try {
            return JSON.parse(last);
          } catch {
            throw mcpError("BAD_JSON", "腾讯会议返回格式异常");
          }
        }
        throw mcpError("BAD_JSON", "腾讯会议返回格式异常");
      }
      function mcpError(code, message, extra) {
        const err = new Error(message || "腾讯会议请求失败");
        err.code = code || "MCP_ERROR";
        if (extra && typeof extra === "object") Object.assign(err, extra);
        return err;
      }
      function extractErrorMessage(obj) {
        if (!obj) return "";
        if (typeof obj === "string") return obj;
        if (typeof obj.error === "string") return obj.error;
        if (obj.error && typeof obj.error === "object") {
          return String(obj.error.message || obj.error.msg || obj.error.error || "");
        }
        if (typeof obj.msg === "string") return obj.msg;
        if (typeof obj.message === "string") return obj.message;
        return "";
      }
      function tidyServerMessage(raw) {
        let s = clean(raw);
        if (!s) return "";
        s = s.replace(/^type:[ \t]*[\w-]+[ \t]*,[ \t]*code:[ \t]*[^,]+,[ \t]*msg:[ \t]*/i, "").trim();
        s = s.replace(/^type:[ \t]*[\w-]+[ \t]*,[ \t]*code:[ \t]*[^,]+,[ \t]*message:[ \t]*/i, "").trim();
        return s.slice(0, 300);
      }
      function mapError(rawMessage, status, fallback) {
        const cleaned = tidyServerMessage(rawMessage);
        const lower = cleaned.toLowerCase();
        if (status === 401 || status === 403 || /token\s*not\s*found|invalid\s*token|token.*(无效|失效|过期)|未登录|not\s*login/.test(lower)) {
          return mcpError("TOKEN_INVALID", "腾讯会议 Token 无效或已失效，请到设置 → 腾讯会议 重新填写");
        }
        if (/quota|rate\s*limit|too\s*many|限流|频率|频繁|超出.*(上限|额度)|额度.*用完/.test(lower)) {
          return mcpError("QUOTA", "腾讯会议调用已达上限或被限流，请稍后再试" + (cleaned ? "（" + cleaned + "）" : ""));
        }
        return mcpError("TENCENT_API", cleaned ? "腾讯会议：" + cleaned : fallback || "腾讯会议调用失败");
      }
      function parseRpcBody(text, status) {
        if (status && (status < 200 || status >= 300)) {
          let rawMsg = "";
          try {
            const j = parseRpcText(text);
            rawMsg = extractErrorMessage(j) || extractErrorMessage(j && j.error) || "";
          } catch {
          }
          throw mapError(rawMsg || text, status, "腾讯会议服务暂时不可用（HTTP " + status + "）");
        }
        const rpc = parseRpcText(text);
        if (rpc && rpc.error) {
          const rawMsg = extractErrorMessage(rpc.error) || extractErrorMessage(rpc);
          throw mapError(rawMsg, 0, "腾讯会议调用失败");
        }
        return rpc;
      }
      function unwrapToolResult(rpc) {
        const result = rpc && rpc.result;
        if (!result) throw mcpError("EMPTY", "腾讯会议返回缺少结果");
        const items = Array.isArray(result.content) ? result.content : [];
        const textItem = items.find((x) => x && x.type === "text" && typeof x.text === "string");
        const rawText = textItem ? textItem.text : "";
        if (result.isError) {
          let msg = rawText || "腾讯会议工具调用失败";
          try {
            const j = JSON.parse(rawText);
            msg = extractErrorMessage(j) || extractErrorMessage(j && j.error) || msg;
          } catch {
          }
          throw mapError(msg, 0, "腾讯会议工具调用失败");
        }
        if (!rawText) {
          if (result.structuredContent && typeof result.structuredContent === "object") {
            return { outer: result.structuredContent, inner: result.structuredContent, body: result.structuredContent, status: 200 };
          }
          throw mcpError("EMPTY", "腾讯会议返回内容为空");
        }
        let outer;
        try {
          outer = JSON.parse(rawText);
        } catch {
          return { outer: null, inner: null, body: null, status: 200, rawText };
        }
        if (!outer || typeof outer !== "object") return { outer: null, inner: null, body: outer, status: 200, rawText };
        let inner = outer;
        if (outer.data && typeof outer.data === "object" && !Array.isArray(outer.data)) inner = outer.data;
        let body = inner.body;
        if (typeof body === "string") {
          try {
            body = JSON.parse(body);
          } catch {
          }
        }
        const statusNum = Number(inner.status_code != null ? inner.status_code : outer.status_code);
        if (Number.isFinite(statusNum) && statusNum >= 400) {
          const rawMsg = extractErrorMessage(body) || extractErrorMessage(inner) || extractErrorMessage(outer);
          throw mapError(rawMsg, statusNum, "腾讯会议调用失败（" + statusNum + "）");
        }
        if (body && typeof body === "object" && body.error && !body.meeting_info_list && !body.meeting_info) {
          const rawMsg = extractErrorMessage(body);
          throw mapError(rawMsg, 0, "腾讯会议调用失败");
        }
        if (!inner.body && inner.error && !inner.status_code) {
          const rawMsg = extractErrorMessage(inner);
          throw mapError(rawMsg, 0, "腾讯会议调用失败");
        }
        return { outer, inner, body, status: Number.isFinite(statusNum) ? statusNum : 200 };
      }
      function makeHttpPost(fetchImpl) {
        return async function httpPost(url, headers, payload, timeoutMs) {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), timeoutMs || 3e4);
          try {
            const res = await fetchImpl(url, {
              method: "POST",
              headers,
              body: JSON.stringify(payload),
              signal: ctrl.signal
            });
            const text = await res.text();
            return { status: res.status, headers: {}, text };
          } finally {
            clearTimeout(timer);
          }
        };
      }
      function createClient(opts = {}) {
        const token = clean(opts.token);
        const endpoint = opts.endpoint || MCP_ENDPOINT;
        const skillVersion = opts.skillVersion || MCP_SKILL_VERSION;
        const httpPost = opts.httpPost;
        if (!token) throw mcpError("NO_TOKEN", "未配置腾讯会议 Token");
        if (typeof httpPost !== "function") throw mcpError("NO_HTTP", "缺少网络请求实现");
        let sessionId = "";
        let rpcSeq = 0;
        function baseHeaders(includeSession) {
          const h = {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
            "X-Tencent-Meeting-Token": token,
            "X-Skill-Version": skillVersion,
            "MCP-Protocol-Version": MCP_PROTOCOL_VERSION
          };
          if (includeSession && sessionId) h["Mcp-Session-Id"] = sessionId;
          return h;
        }
        async function send2(payload) {
          let res;
          try {
            res = await httpPost(endpoint, baseHeaders(!!sessionId), payload, 3e4);
          } catch (err) {
            const msg = String(err && err.message || err || "");
            if (/timeout|超时|abort/i.test(msg)) throw mcpError("NETWORK", "连接腾讯会议超时，请检查网络后重试");
            throw mcpError("NETWORK", "无法连接腾讯会议，请检查网络后重试");
          }
          const h = res && res.headers || {};
          for (const k of Object.keys(h)) {
            if (String(k).toLowerCase() === "mcp-session-id" && h[k]) sessionId = String(h[k]);
          }
          const text = res && res.text != null ? res.text : res && res.body ? String(res.body) : "";
          return { rpc: parseRpcBody(text, Number(res && res.status) || 0), text };
        }
        async function rpc(method, params) {
          rpcSeq += 1;
          const payload = { jsonrpc: "2.0", id: rpcSeq, method, params: params || {} };
          const { rpc: data } = await send2(payload);
          return data;
        }
        async function notify(method, params) {
          const payload = { jsonrpc: "2.0", method, params: params || {} };
          try {
            await send2(payload);
          } catch {
          }
        }
        async function initialize() {
          const data = await rpc("initialize", {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: {},
            clientInfo: { name: "Ami Android", version: "1.6.0" }
          });
          if (data && data.error) {
            const rawMsg = extractErrorMessage(data.error);
            throw mapError(rawMsg, 0, "腾讯会议初始化失败");
          }
          await notify("notifications/initialized", {});
          return data;
        }
        async function callTool(name, args) {
          await initialize();
          const data = await rpc("tools/call", { name, arguments: args || {} });
          return unwrapToolResult(data);
        }
        return { initialize, callTool, rpc };
      }
      function extractMeeting(payload) {
        const body = payload && payload.body && typeof payload.body === "object" ? payload.body : null;
        if (!body) return null;
        let info = null;
        if (Array.isArray(body.meeting_info_list) && body.meeting_info_list.length) info = body.meeting_info_list[0];
        else if (body.meeting_info && typeof body.meeting_info === "object") info = body.meeting_info;
        else if (Array.isArray(body.meeting_info) && body.meeting_info.length) info = body.meeting_info[0];
        if (!info) return null;
        const meetingId = clean(info.meeting_id);
        const meetingCode = clean(info.meeting_code);
        const joinUrl = clean(info.join_url);
        if (!meetingId && !meetingCode && !joinUrl) return null;
        return {
          meetingId,
          meetingCode,
          joinUrl,
          subject: clean(info.subject),
          startTime: clean(info.start_time),
          endTime: clean(info.end_time)
        };
      }
      function wrapNetworkError(err) {
        if (err && err.code && /^(TOKEN_INVALID|QUOTA|TENCENT_API|NETWORK|BAD_JSON|EMPTY|MCP_ERROR|NO_TOKEN|NO_HTTP|INVALID_INPUT|PARSE)$/.test(err.code)) {
          return { ok: false, error: err.message || "腾讯会议调用失败", code: err.code };
        }
        const msg = String(err && err.message || err || "腾讯会议调用失败");
        return { ok: false, error: /fetch|network|failed/i.test(msg) ? "无法连接腾讯会议，请检查网络后重试" : msg, code: "UNKNOWN" };
      }
      async function testConnection2(opts = {}) {
        try {
          const nt = normalizeToken(opts.token);
          if (!nt.ok) return { ok: false, error: nt.error, code: "INVALID_TOKEN_FORMAT" };
          const client = createClient({ ...opts, token: nt.token });
          await client.callTool("get_user_meetings", {
            _client_info: CLIENT_INFO,
            is_compact: true,
            page_size: 1
          });
          return { ok: true };
        } catch (err) {
          return wrapNetworkError(err);
        }
      }
      async function createMeeting(opts = {}) {
        try {
          const nt = normalizeToken(opts.token);
          if (!nt.ok) return { ok: false, error: nt.error, code: "INVALID_TOKEN_FORMAT" };
          const v = validateMeetingInput(opts);
          if (!v.ok) return { ok: false, error: v.error, code: "INVALID_INPUT" };
          const client = createClient({ ...opts, token: nt.token });
          const args = {
            _client_info: CLIENT_INFO,
            subject: v.value.subject,
            start_time: v.value.startTime,
            end_time: v.value.endTime,
            time_zone: v.value.timeZone
          };
          if (v.value.description) args.description = v.value.description;
          const payload = await client.callTool("schedule_meeting", args);
          const meeting = extractMeeting(payload);
          if (!meeting || !meeting.meetingCode || !meeting.joinUrl) {
            return { ok: false, error: "腾讯会议未返回完整的会议号或入会链接，请稍后重试", code: "PARSE" };
          }
          return { ok: true, meeting };
        } catch (err) {
          return wrapNetworkError(err);
        }
      }
      async function updateMeeting(opts = {}) {
        try {
          const nt = normalizeToken(opts.token);
          if (!nt.ok) return { ok: false, error: nt.error, code: "INVALID_TOKEN_FORMAT" };
          const meetingId = clean(opts.meetingId);
          if (!/^\d{1,24}$/.test(meetingId)) return { ok: false, error: "缺少有效的腾讯会议会议 ID，请重新创建腾讯会议", code: "INVALID_INPUT" };
          const v = validateMeetingInput(opts);
          if (!v.ok) return { ok: false, error: v.error, code: "INVALID_INPUT" };
          const client = createClient({ ...opts, token: nt.token });
          const args = {
            _client_info: CLIENT_INFO,
            meeting_id: meetingId,
            subject: v.value.subject,
            start_time: v.value.startTime,
            end_time: v.value.endTime,
            time_zone: v.value.timeZone
          };
          args.description = v.value.description || "";
          const payload = await client.callTool("update_meeting", args);
          let meeting = extractMeeting(payload);
          if (!meeting || !meeting.meetingCode || !meeting.joinUrl) {
            if (opts.fallbackMeeting && opts.fallbackMeeting.meetingCode && opts.fallbackMeeting.joinUrl) {
              meeting = {
                meetingId,
                meetingCode: clean(opts.fallbackMeeting.meetingCode),
                joinUrl: clean(opts.fallbackMeeting.joinUrl),
                subject: v.value.subject,
                startTime: v.value.startTime,
                endTime: v.value.endTime
              };
            } else {
              return { ok: false, error: "腾讯会议未返回更新后的会议信息，请重新创建会议", code: "PARSE" };
            }
          }
          if (!meeting.meetingId) meeting.meetingId = meetingId;
          return { ok: true, meeting };
        } catch (err) {
          return wrapNetworkError(err);
        }
      }
      function halfWidthDigits(raw) {
        return String(raw == null ? "" : raw).replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 65248)).replace(/[－—–]/g, "-").replace(/\u00a0/g, " ");
      }
      function normalizePersonalCode(raw) {
        let s = halfWidthDigits(raw).trim();
        if (!s) return { ok: true, code: "" };
        s = s.replace(/[【】\[\]（）()]/g, " ").replace(/^[#＃][ \t]*/, " ").trim();
        let m = s.match(/(?:腾讯会议|个人会议号|会议号|会议[ \t]*ID)[ \t]*[:：]?[ \t]*([0-9][0-9 \t\-]*[0-9])/i);
        let digits = "";
        if (m) digits = m[1].replace(/[^0-9]/g, "");
        if (!digits) {
          const compact = s.replace(/[ \t\-]/g, "");
          if (/^\d+$/.test(compact)) digits = compact;
        }
        if (!digits) return { ok: false, error: "个人会议号应为 10 位数字，例如 123-456-7890" };
        if (digits.length === 9) return { ok: false, error: "这是 9 位普通会议号；个人会议号是 10 位数字，请在腾讯会议 App「个人会议室」中查看" };
        if (digits.length !== 10) return { ok: false, error: "个人会议号应为 10 位数字，例如 123-456-7890" };
        return { ok: true, code: digits };
      }
      function personalJoinUrl(code) {
        const c = String(code == null ? "" : code).replace(/[^0-9]/g, "");
        if (!/^\d{10}$/.test(c)) return "";
        return "https://meeting.tencent.com/p/" + c;
      }
      function parseInviteText(raw) {
        const text = halfWidthDigits(raw).slice(0, 8e3).trim();
        if (!text) return { ok: false, error: "剪贴板里没有文字，请先在腾讯会议里点「邀请 → 复制邀请信息」" };
        let joinUrl = "";
        const lm = text.match(/(?:https?:\/\/)?(?:meeting\.tencent\.com|meeting\.qq\.com)\/[A-Za-z0-9_?=&%#\/.\-]+/i);
        if (lm) {
          const path2 = lm[0].replace(/^https?:\/\//i, "").replace(/[.,;!?，。；！？）)】\]}>]+$/g, "");
          const candidate = "https://" + path2;
          if (candidate.length <= 500 && /^https:\/\/meeting\.(?:tencent|qq)\.com\/[A-Za-z0-9_?=&%#\/.\-]+$/i.test(candidate)) {
            joinUrl = candidate;
          }
        }
        let digits = "";
        const cm = text.match(/(?:腾讯会议|会议号|会议[ \t]*ID)[ \t]*[:：]?[ \t]*([0-9][0-9 \t\-]{7,18}[0-9])/i);
        if (cm) digits = cm[1].replace(/[^0-9]/g, "");
        if (digits && digits.length !== 9 && digits.length !== 10) digits = "";
        if (!digits) {
          const pm = text.match(/meeting\.(?:tencent|qq)\.com\/p\/(\d{10})(?:$|[?#\/])/i);
          if (pm) digits = pm[1];
        }
        if (digits.length === 10 && !joinUrl) joinUrl = personalJoinUrl(digits);
        if (!digits && !joinUrl) {
          return { ok: false, error: "没有识别到腾讯会议信息：请在腾讯会议中点「邀请 → 复制邀请信息」后再试" };
        }
        return {
          ok: true,
          meetingCode: digits,
          joinUrl,
          isPersonal: /\/p\/\d{10}/i.test(joinUrl) || digits.length === 10
        };
      }
      module.exports = {
        MCP_ENDPOINT,
        MCP_PROTOCOL_VERSION,
        MCP_SKILL_VERSION,
        normalizeToken,
        normalizePersonalCode,
        personalJoinUrl,
        parseInviteText,
        validateMeetingInput,
        parseRpcBody,
        unwrapToolResult,
        extractMeeting,
        createClient,
        makeHttpPost,
        testConnection: testConnection2,
        createMeeting,
        updateMeeting
      };
    }
  });

  // vendor-lib/semantic.js
  var require_semantic = __commonJS({
    "vendor-lib/semantic.js"(exports, module) {
      "use strict";
      init_inject();
      var fs2 = require_fs();
      var path2 = require_path();
      var crypto2 = require_crypto();
      var INDEX_FILE = "semantic-index.json";
      var INDEX_VERSION = 1;
      var DEFAULT_THRESHOLD = 0.35;
      var CHUNK_SIZE = 480;
      var CHUNK_OVERLAP = 60;
      var MAX_CHUNKS_PER_RECORD = 12;
      var EMBED_BATCH = 16;
      function indexPathOf(dataDir) {
        return path2.join(String(dataDir || "."), INDEX_FILE);
      }
      function modelKeyOf(providerId, model) {
        return String(providerId || "") + "|" + String(model || "");
      }
      function hashText(s) {
        return crypto2.createHash("sha256").update(String(s == null ? "" : s)).digest("hex").slice(0, 24);
      }
      function normalizeVector(vec) {
        const arr = vec instanceof Float32Array ? vec : Float32Array.from(vec || []);
        let sum = 0;
        for (let i = 0; i < arr.length; i++) sum += arr[i] * arr[i];
        const norm = Math.sqrt(sum);
        if (!norm) return arr;
        for (let i = 0; i < arr.length; i++) arr[i] /= norm;
        return arr;
      }
      function toBase64Float32(f32) {
        const b = import_buffer.Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength);
        return b.toString("base64");
      }
      function fromBase64Float32(b64) {
        try {
          const buf = import_buffer.Buffer.from(String(b64 || ""), "base64");
          if (!buf.length || buf.length % 4 !== 0) return null;
          const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
          return new Float32Array(ab);
        } catch {
          return null;
        }
      }
      function cosine(a, b) {
        if (!a || !b || a.length !== b.length || !a.length) return 0;
        let s = 0;
        for (let i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
      }
      function chunkText(text, opts = {}) {
        const size = opts.size || CHUNK_SIZE;
        const overlap = opts.overlap == null ? CHUNK_OVERLAP : opts.overlap;
        const maxChunks = opts.maxChunks || MAX_CHUNKS_PER_RECORD;
        const raw = String(text == null ? "" : text).replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
        if (!raw) return [];
        if (raw.length <= size) return [raw];
        const out = [];
        let start = 0;
        while (start < raw.length && out.length < maxChunks) {
          let end = Math.min(raw.length, start + size);
          if (end < raw.length) {
            const from = start + Math.floor(size * 0.6);
            let cut = -1;
            for (let i = end; i >= from; i--) {
              const ch = raw[i];
              if (ch === "\n" || "。！？；.!?;".includes(ch)) {
                cut = i + 1;
                break;
              }
            }
            if (cut > start) end = cut;
          }
          const piece = raw.slice(start, end).trim();
          if (piece) out.push(piece);
          if (end >= raw.length) break;
          start = Math.max(start + 1, end - overlap);
        }
        return out;
      }
      function recordKey(rec) {
        return `${rec.type}:${rec.id}`;
      }
      function recordText(rec) {
        return [rec.title || "", rec.body || ""].filter(Boolean).join("\n");
      }
      function cleanRawEntry(raw) {
        if (!raw || typeof raw !== "object") return null;
        const entries = {};
        let dims = Number(raw.dims) || 0;
        for (const key of Object.keys(raw.entries || {})) {
          const e = raw.entries[key];
          if (!e || !Array.isArray(e.chunks)) continue;
          const chunks = [];
          for (const c of e.chunks) {
            if (!c || typeof c.text !== "string" || !c.vec) continue;
            chunks.push({ text: c.text, vec: String(c.vec) });
          }
          entries[key] = { hash: String(e.hash || ""), title: String(e.title || ""), chunks };
        }
        return {
          version: Number(raw.version) || 0,
          modelKey: String(raw.modelKey || ""),
          dims,
          updatedAt: String(raw.updatedAt || ""),
          stats: raw.stats && typeof raw.stats === "object" ? raw.stats : null,
          entries
        };
      }
      function readRawIndex(dataDir) {
        try {
          const j = JSON.parse(fs2.readFileSync(indexPathOf(dataDir), "utf8"));
          return cleanRawEntry(j);
        } catch {
          return null;
        }
      }
      function loadIndex(dataDir) {
        const raw = readRawIndex(dataDir);
        if (!raw || raw.version !== INDEX_VERSION || !raw.modelKey || !raw.dims) return null;
        const entries = /* @__PURE__ */ new Map();
        let chunkCount = 0;
        for (const key of Object.keys(raw.entries)) {
          const e = raw.entries[key];
          const chunks = [];
          for (const c of e.chunks) {
            const vec = fromBase64Float32(c.vec);
            if (!vec || vec.length !== raw.dims) continue;
            chunks.push({ text: c.text, vec });
            chunkCount += 1;
          }
          if (chunks.length) entries.set(key, { hash: e.hash, title: e.title, chunks });
        }
        if (!entries.size) return null;
        return {
          modelKey: raw.modelKey,
          dims: raw.dims,
          updatedAt: raw.updatedAt,
          records: entries.size,
          chunks: chunkCount,
          entries
        };
      }
      function statusOfIndex(dataDir, providerId, model) {
        const raw = readRawIndex(dataDir);
        if (!raw || raw.version !== INDEX_VERSION) {
          return { exists: false, updatedAt: "", records: 0, chunks: 0, dims: 0, modelKey: "", modelKeyMatches: false };
        }
        let records = 0;
        let chunks = 0;
        for (const key of Object.keys(raw.entries)) {
          const cs = raw.entries[key].chunks || [];
          if (cs.length) {
            records += 1;
            chunks += cs.length;
          }
        }
        const want = modelKeyOf(providerId, model);
        return {
          exists: records > 0,
          updatedAt: raw.updatedAt || "",
          records,
          chunks,
          dims: raw.dims || 0,
          modelKey: raw.modelKey,
          modelKeyMatches: !!providerId && !!model && raw.modelKey === want
        };
      }
      function clearIndex(dataDir) {
        try {
          const fp = indexPathOf(dataDir);
          if (fs2.existsSync(fp)) fs2.unlinkSync(fp);
          return { ok: true };
        } catch (err) {
          return { ok: false, error: String(err && err.message || err) };
        }
      }
      async function buildIndex(opts = {}) {
        const dataDir = String(opts.dataDir || "");
        const providerId = String(opts.providerId || "");
        const model = String(opts.model || "");
        const records = Array.isArray(opts.records) ? opts.records : [];
        const embed = opts.embed;
        if (!dataDir) throw new Error("缺少数据目录");
        if (!providerId || !model) throw new Error("请先配置语义检索服务商与嵌入模型");
        if (typeof embed !== "function") throw new Error("缺少向量生成函数");
        const modelKey = modelKeyOf(providerId, model);
        const oldRaw = readRawIndex(dataDir);
        const canReuse = oldRaw && oldRaw.version === INDEX_VERSION && oldRaw.modelKey === modelKey && oldRaw.dims > 0;
        const oldEntries = canReuse ? oldRaw.entries : {};
        let dims = canReuse ? oldRaw.dims : 0;
        const nextEntries = {};
        const pending = [];
        let reusedChunks = 0;
        let order = [];
        for (const rec of records) {
          const key = recordKey(rec);
          const text = recordText(rec);
          const hash = hashText(text);
          const old = oldEntries[key];
          if (old && old.hash === hash && old.chunks && old.chunks.length) {
            const chunks = [];
            for (const c of old.chunks) {
              const vec = fromBase64Float32(c.vec);
              if (!vec || vec.length !== dims) continue;
              chunks.push({ text: c.text, vec: c.vec });
            }
            if (chunks.length) {
              nextEntries[key] = { hash, title: String(rec.title || ""), chunks };
              reusedChunks += chunks.length;
              order.push(key);
              continue;
            }
          }
          const parts = chunkText(text);
          if (!parts.length) continue;
          nextEntries[key] = { hash, title: String(rec.title || ""), chunks: [] };
          order.push(key);
          for (const part of parts) pending.push({ key, text: part });
        }
        const totalPending = pending.length;
        for (let i = 0; i < totalPending; i += EMBED_BATCH) {
          if (opts.signal && opts.signal.aborted) throw new Error("已取消");
          const batch = pending.slice(i, i + EMBED_BATCH);
          const vecs = await embed(
            batch.map((x) => x.text),
            { signal: opts.signal }
          );
          if (!Array.isArray(vecs) || vecs.length !== batch.length) {
            throw new Error("嵌入接口返回条数不符");
          }
          for (let j = 0; j < batch.length; j++) {
            const norm = normalizeVector(vecs[j]);
            if (!norm.length) throw new Error("嵌入接口返回了空向量");
            if (!dims) dims = norm.length;
            else if (norm.length !== dims) throw new Error("嵌入接口返回的向量维度不一致（与已有索引 / 同批不一致）");
            nextEntries[batch[j].key].chunks.push({ text: batch[j].text, vec: toBase64Float32(norm) });
          }
          if (typeof opts.onProgress === "function") {
            try {
              opts.onProgress({ done: Math.min(totalPending, i + batch.length), total: totalPending, chunks: totalPending, records: order.length });
            } catch {
            }
          }
        }
        let chunkCount = 0;
        for (const key of Object.keys(nextEntries)) {
          const cs = nextEntries[key].chunks;
          if (!cs.length) delete nextEntries[key];
          else chunkCount += cs.length;
        }
        const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        const stored = {
          version: INDEX_VERSION,
          modelKey,
          dims,
          updatedAt,
          stats: {
            records: Object.keys(nextEntries).length,
            chunks: chunkCount,
            embedded: totalPending,
            reused: reusedChunks
          },
          entries: nextEntries
        };
        const fp = indexPathOf(dataDir);
        fs2.mkdirSync(dataDir, { recursive: true });
        const tmp = fp + ".tmp";
        fs2.writeFileSync(tmp, JSON.stringify(stored), "utf8");
        fs2.renameSync(tmp, fp);
        return {
          ok: true,
          modelKey,
          dims,
          updatedAt,
          records: stored.stats.records,
          chunks: stored.stats.chunks,
          embedded: stored.stats.embedded,
          reused: stored.stats.reused,
          indexPath: fp
        };
      }
      function scoreIndex(index, queryVec, opts = {}) {
        const threshold = Number.isFinite(Number(opts.threshold)) ? Number(opts.threshold) : DEFAULT_THRESHOLD;
        if (!index || !queryVec || !index.entries || queryVec.length !== index.dims) return /* @__PURE__ */ new Map();
        const q = normalizeVector(queryVec);
        const out = /* @__PURE__ */ new Map();
        for (const [key, entry] of index.entries) {
          let best = -1;
          let bestText = "";
          for (const c of entry.chunks) {
            const sim = cosine(q, c.vec);
            if (sim > best) {
              best = sim;
              bestText = c.text;
            }
          }
          if (best >= threshold) out.set(key, { sim: best, snippet: bestText || entry.title || "" });
        }
        return out;
      }
      module.exports = {
        INDEX_FILE,
        INDEX_VERSION,
        DEFAULT_THRESHOLD,
        CHUNK_SIZE,
        CHUNK_OVERLAP,
        MAX_CHUNKS_PER_RECORD,
        EMBED_BATCH,
        indexPathOf,
        modelKeyOf,
        hashText,
        normalizeVector,
        toBase64Float32,
        fromBase64Float32,
        cosine,
        chunkText,
        recordKey,
        recordText,
        loadIndex,
        statusOfIndex,
        clearIndex,
        buildIndex,
        scoreIndex
      };
    }
  });

  // vendor-lib/mdmini.js
  var require_mdmini = __commonJS({
    "vendor-lib/mdmini.js"(exports, module) {
      "use strict";
      init_inject();
      function escHtml(s) {
        return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      }
      function parseInline(text) {
        const s = String(text == null ? "" : text);
        const runs = [];
        const re = /\*\*([^*]+)\*\*|`([^`]+)`/g;
        let last = 0;
        let m;
        while (m = re.exec(s)) {
          if (m.index > last) runs.push({ text: s.slice(last, m.index) });
          if (m[1] != null) {
            runs.push({ text: m[1].replace(/`/g, ""), bold: true });
          } else if (m[2] != null) {
            runs.push({ text: m[2], code: true });
          }
          last = m.index + m[0].length;
        }
        if (last < s.length) runs.push({ text: s.slice(last) });
        return runs.filter((r) => r.text !== "");
      }
      function inlinePlain(text) {
        return parseInline(text).map((r) => r.text).join("");
      }
      function splitTableRow(line) {
        let t = String(line || "").trim();
        if (t.startsWith("|")) t = t.slice(1);
        if (t.endsWith("|")) t = t.slice(0, -1);
        return t.split("|").map((c) => c.trim());
      }
      var TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/;
      function isTableSep(line) {
        return TABLE_SEP_RE.test(String(line || ""));
      }
      function mdToBlocks(md) {
        const src = String(md == null ? "" : md).replace(/\r\n?/g, "\n");
        const lines = src.split("\n");
        const blocks = [];
        let i = 0;
        while (i < lines.length) {
          const raw = lines[i];
          const line = raw.trim();
          if (!line) {
            i++;
            continue;
          }
          if (/^```/.test(line)) {
            const buf2 = [];
            i++;
            while (i < lines.length && !/^```/.test(lines[i].trim())) {
              buf2.push(lines[i]);
              i++;
            }
            i++;
            blocks.push({ type: "code", text: buf2.join("\n") });
            continue;
          }
          if (line.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
            const header = splitTableRow(line);
            const aligns = splitTableRow(lines[i + 1]).map((c) => {
              const l = c.startsWith(":");
              const r = c.endsWith(":");
              return l && r ? "center" : r ? "right" : "left";
            });
            i += 2;
            const rows = [];
            while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
              rows.push(splitTableRow(lines[i]));
              i++;
            }
            const cols = Math.max(header.length, ...rows.map((r) => r.length));
            blocks.push({
              type: "table",
              header: header.concat(new Array(Math.max(0, cols - header.length)).fill("")),
              rows: rows.map((r) => r.concat(new Array(Math.max(0, cols - r.length)).fill(""))),
              aligns: aligns.concat(new Array(Math.max(0, cols - aligns.length)).fill("left"))
            });
            continue;
          }
          let m = line.match(/^(#{1,4})\s+(.*)$/);
          if (m) {
            blocks.push({ type: "heading", level: m[1].length, text: m[2].trim() });
            i++;
            continue;
          }
          if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
            blocks.push({ type: "hr" });
            i++;
            continue;
          }
          if (/^>\s?/.test(line)) {
            const buf2 = [];
            while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
              buf2.push(lines[i].trim().replace(/^>\s?/, ""));
              i++;
            }
            blocks.push({ type: "quote", text: buf2.join("\n") });
            continue;
          }
          m = raw.match(/^(\s*)[-*+•·]\s+(.*)$/);
          if (m) {
            const level = Math.min(3, Math.floor(m[1].replace(/\t/g, "  ").length / 2));
            blocks.push({ type: "li", ordered: false, level, text: m[2].trim() });
            i++;
            continue;
          }
          m = raw.match(/^(\s*)(\d+)[.、)]\s+(.*)$/);
          if (m) {
            const level = Math.min(3, Math.floor(m[1].replace(/\t/g, "  ").length / 2));
            blocks.push({ type: "li", ordered: true, level, num: m[2], text: m[3].trim() });
            i++;
            continue;
          }
          const buf = [line];
          i++;
          while (i < lines.length) {
            const l = lines[i].trim();
            if (!l) break;
            if (/^(#{1,4}\s|```|>\s?|[-*+•·]\s|\d+[.、)]\s)/.test(l)) break;
            if (l.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) break;
            if (/^(-{3,}|\*{3,}|_{3,})$/.test(l)) break;
            buf.push(l);
            i++;
          }
          blocks.push({ type: "p", text: buf.join("\n") });
        }
        return blocks;
      }
      function inlineHtml(text) {
        return parseInline(text).map((r) => {
          const t = escHtml(r.text).replace(/\n/g, "<br/>");
          if (r.bold) return "<strong>" + t + "</strong>";
          if (r.code) return "<code>" + t + "</code>";
          return t;
        }).join("");
      }
      function mdToHtmlBody(md) {
        const blocks = mdToBlocks(md);
        let html = "";
        let listOpen = null;
        const closeList = () => {
          if (listOpen) {
            html += "</" + listOpen.tag + ">";
            listOpen = null;
          }
        };
        for (const b of blocks) {
          if (b.type !== "li") closeList();
          if (b.type === "heading") {
            const lv = Math.min(4, Math.max(1, b.level));
            html += `<h${lv}>${inlineHtml(b.text)}</h${lv}>`;
          } else if (b.type === "p") {
            html += "<p>" + inlineHtml(b.text) + "</p>";
          } else if (b.type === "li") {
            const tag = b.ordered ? "ol" : "ul";
            if (!listOpen || listOpen.tag !== tag) {
              closeList();
              html += "<" + tag + ">";
              listOpen = { tag };
            }
            html += "<li>" + inlineHtml(b.text) + "</li>";
          } else if (b.type === "quote") {
            html += "<blockquote>" + inlineHtml(b.text) + "</blockquote>";
          } else if (b.type === "code") {
            html += "<pre><code>" + escHtml(b.text) + "</code></pre>";
          } else if (b.type === "hr") {
            html += "<hr/>";
          } else if (b.type === "table") {
            html += '<table class="tbl"><thead><tr>';
            b.header.forEach((c, idx) => {
              html += `<th style="text-align:${b.aligns[idx] || "left"}">${inlineHtml(c)}</th>`;
            });
            html += "</tr></thead><tbody>";
            b.rows.forEach((row) => {
              html += "<tr>";
              row.forEach((c, idx) => {
                html += `<td style="text-align:${b.aligns[idx] || "left"}">${inlineHtml(c)}</td>`;
              });
              html += "</tr>";
            });
            html += "</tbody></table>";
          }
        }
        closeList();
        return html;
      }
      function mdToPlain(md) {
        const blocks = mdToBlocks(md);
        const out = [];
        for (const b of blocks) {
          if (b.type === "heading") out.push(inlinePlain(b.text));
          else if (b.type === "p") out.push(inlinePlain(b.text));
          else if (b.type === "li") out.push((b.ordered ? b.num + ". " : "• ") + "  ".repeat(b.level) + inlinePlain(b.text));
          else if (b.type === "quote") out.push(inlinePlain(b.text));
          else if (b.type === "code") out.push(b.text);
          else if (b.type === "hr") out.push("————————");
          else if (b.type === "table") {
            out.push(b.header.map(inlinePlain).join(" | "));
            out.push(b.header.map(() => "---").join(" | "));
            b.rows.forEach((r) => out.push(r.map(inlinePlain).join(" | ")));
          }
        }
        return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
      }
      module.exports = { mdToBlocks, mdToHtmlBody, mdToPlain, parseInline, inlinePlain, escHtml, isTableSep, splitTableRow };
    }
  });

  // vendor-lib/docx.js
  var require_docx = __commonJS({
    "vendor-lib/docx.js"(exports, module) {
      "use strict";
      init_inject();
      var mdmini2 = require_mdmini();
      function escXml(s) {
        return String(s == null ? "" : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
      }
      var CRC_TABLE = (() => {
        const t = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
          let c = n;
          for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
          t[n] = c >>> 0;
        }
        return t;
      })();
      function crc32(buf) {
        let c = 4294967295;
        for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ c >>> 8;
        return (c ^ 4294967295) >>> 0;
      }
      function dosDateTime(d) {
        const time = (d.getHours() & 31) << 11 | (d.getMinutes() & 63) << 5 | Math.floor(d.getSeconds() / 2) & 31;
        const date = (d.getFullYear() - 1980 & 127) << 9 | (d.getMonth() + 1 & 15) << 5 | d.getDate() & 31;
        return { time, date };
      }
      function zipStore(entries) {
        const now = dosDateTime(/* @__PURE__ */ new Date());
        const chunks = [];
        const central = [];
        let offset = 0;
        for (const ent of entries) {
          const nameBuf = import_buffer.Buffer.from(ent.name, "utf8");
          const data = import_buffer.Buffer.isBuffer(ent.data) ? ent.data : import_buffer.Buffer.from(String(ent.data), "utf8");
          const crc = crc32(data);
          const local = import_buffer.Buffer.alloc(30);
          local.writeUInt32LE(67324752, 0);
          local.writeUInt16LE(20, 4);
          local.writeUInt16LE(2048, 6);
          local.writeUInt16LE(0, 8);
          local.writeUInt16LE(now.time, 10);
          local.writeUInt16LE(now.date, 12);
          local.writeUInt32LE(crc, 14);
          local.writeUInt32LE(data.length, 18);
          local.writeUInt32LE(data.length, 22);
          local.writeUInt16LE(nameBuf.length, 26);
          local.writeUInt16LE(0, 28);
          chunks.push(local, nameBuf, data);
          const cd = import_buffer.Buffer.alloc(46);
          cd.writeUInt32LE(33639248, 0);
          cd.writeUInt16LE(20, 4);
          cd.writeUInt16LE(20, 6);
          cd.writeUInt16LE(2048, 8);
          cd.writeUInt16LE(0, 10);
          cd.writeUInt16LE(now.time, 12);
          cd.writeUInt16LE(now.date, 14);
          cd.writeUInt32LE(crc, 16);
          cd.writeUInt32LE(data.length, 20);
          cd.writeUInt32LE(data.length, 24);
          cd.writeUInt16LE(nameBuf.length, 28);
          cd.writeUInt16LE(0, 30);
          cd.writeUInt16LE(0, 32);
          cd.writeUInt16LE(0, 34);
          cd.writeUInt16LE(0, 36);
          cd.writeUInt32LE(0, 38);
          cd.writeUInt32LE(offset, 42);
          central.push(cd, nameBuf);
          offset += local.length + nameBuf.length + data.length;
        }
        const cdBuf = import_buffer.Buffer.concat(central);
        const eocd = import_buffer.Buffer.alloc(22);
        eocd.writeUInt32LE(101010256, 0);
        eocd.writeUInt16LE(0, 4);
        eocd.writeUInt16LE(0, 6);
        eocd.writeUInt16LE(entries.length, 8);
        eocd.writeUInt16LE(entries.length, 10);
        eocd.writeUInt32LE(cdBuf.length, 12);
        eocd.writeUInt32LE(offset, 16);
        eocd.writeUInt16LE(0, 20);
        return import_buffer.Buffer.concat([...chunks, cdBuf, eocd]);
      }
      var FONT = "微软雅黑";
      var INK = "2B2A26";
      var MUTED = "6B6459";
      var ACCENT = "B5432A";
      var PAGE_W = 11906;
      var PAGE_H = 16838;
      var MARGIN = 1440;
      var CONTENT_W = PAGE_W - MARGIN * 2;
      function runXml(text, opts = {}) {
        const sz = opts.sz || 21;
        const color = opts.color || INK;
        const parts = String(text == null ? "" : text).split("\n");
        const rPr = "<w:rPr>" + (opts.bold ? "<w:b/><w:bCs/>" : "") + (opts.code ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:eastAsia="' + FONT + '" w:cs="Consolas"/>' : '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="' + FONT + '" w:cs="Calibri"/>') + '<w:color w:val="' + color + '"/><w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr>';
        let out = "";
        parts.forEach((p, idx) => {
          if (idx > 0) out += "<w:r><w:br/></w:r>";
          out += "<w:r>" + rPr + '<w:t xml:space="preserve">' + escXml(p) + "</w:t></w:r>";
        });
        return out;
      }
      function inlineRunsXml(text, opts = {}) {
        const runs = mdmini2.parseInline(text);
        if (!runs.length) return runXml("", opts);
        return runs.map(
          (r) => runXml(r.text, {
            ...opts,
            bold: !!(opts.bold || r.bold),
            code: !!r.code,
            sz: r.code ? Math.max(16, (opts.sz || 21) - 2) : opts.sz,
            color: r.code ? ACCENT : opts.color
          })
        ).join("");
      }
      function paraXml(runsXml, opts = {}) {
        const pPr = "<w:pPr>" + (opts.keepNext ? "<w:keepNext/>" : "") + '<w:spacing w:before="' + (opts.before != null ? opts.before : 0) + '" w:after="' + (opts.after != null ? opts.after : 120) + '" w:line="' + (opts.line || 300) + '" w:lineRule="auto"/>' + (opts.indentLeft || opts.hanging ? '<w:ind w:left="' + (opts.indentLeft || 0) + '"' + (opts.hanging ? ' w:hanging="' + opts.hanging + '"' : "") + "/>" : "") + (opts.align ? '<w:jc w:val="' + opts.align + '"/>' : "") + (opts.bottomBorder ? '<w:pBdr><w:bottom w:val="single" w:sz="' + (opts.bottomBorder.sz || 8) + '" w:space="6" w:color="' + opts.bottomBorder.color + '"/></w:pBdr>' : "") + (opts.leftBorder ? '<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="' + ACCENT + '"/></w:pBdr>' : "") + (opts.shading ? '<w:shd w:val="clear" w:color="auto" w:fill="' + opts.shading + '"/>' : "") + "</w:pPr>";
        return "<w:p>" + pPr + (runsXml || "") + "</w:p>";
      }
      function tableXml(block) {
        const cols = Math.max(1, block.header.length);
        const total = CONTENT_W;
        const widths = [];
        for (let i = 0; i < cols; i++) widths.push(Math.floor(total / cols));
        const border = "<w:tblBorders>" + ["top", "left", "bottom", "right", "insideH", "insideV"].map((k) => "<w:" + k + ' w:val="single" w:sz="4" w:space="0" w:color="D9D1C2"/>').join("") + "</w:tblBorders>";
        let xml = '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/>' + border + '<w:tblCellMar><w:top w:w="70" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + widths.map((w) => '<w:gridCol w:w="' + w + '"/>').join("") + "</w:tblGrid>";
        const jcOf = (a) => a === "center" ? "center" : a === "right" ? "right" : "left";
        const cellXml = (text, idx, isHead, align) => {
          const shade = isHead ? '<w:shd w:val="clear" w:color="auto" w:fill="F3EEE2"/>' : "";
          return '<w:tc><w:tcPr><w:tcW w:w="' + widths[idx] + '" w:type="dxa"/>' + shade + '<w:vAlign w:val="center"/></w:tcPr>' + paraXml(inlineRunsXml(text, { bold: isHead, sz: 20 }), {
            before: 20,
            after: 20,
            line: 260,
            align: jcOf(align)
          }) + "</w:tc>";
        };
        xml += "<w:tr><w:trPr><w:tblHeader/></w:trPr>";
        block.header.forEach((c, idx) => xml += cellXml(c, idx, true, block.aligns[idx]));
        xml += "</w:tr>";
        for (const row of block.rows) {
          xml += "<w:tr>";
          for (let idx = 0; idx < cols; idx++) xml += cellXml(row[idx] != null ? row[idx] : "", idx, false, block.aligns[idx]);
          xml += "</w:tr>";
        }
        xml += "</w:tbl>";
        xml += paraXml("", { before: 0, after: 60, line: 200 });
        return xml;
      }
      function bodyXmlFromBlocks(blocks) {
        let xml = "";
        for (const b of blocks) {
          if (b.type === "heading") {
            const lv = Math.min(4, Math.max(1, b.level));
            const sz = lv === 1 ? 32 : lv === 2 ? 26 : lv === 3 ? 24 : 22;
            xml += paraXml(runXml(b.text, { bold: true, sz, color: INK }), {
              before: lv <= 2 ? 280 : 200,
              after: lv <= 2 ? 140 : 100,
              line: 300,
              keepNext: true
            });
          } else if (b.type === "p") {
            xml += paraXml(inlineRunsXml(b.text, { sz: 21 }), { before: 0, after: 120, line: 320 });
          } else if (b.type === "li") {
            const prefix = b.ordered ? (b.num || "1") + ". " : "• ";
            xml += paraXml(runXml(prefix, { sz: 21, color: ACCENT, bold: b.ordered }) + inlineRunsXml(b.text, { sz: 21 }), {
              before: 0,
              after: 70,
              line: 310,
              indentLeft: 420 + (b.level || 0) * 360,
              hanging: 300
            });
          } else if (b.type === "quote") {
            xml += paraXml(inlineRunsXml(b.text, { sz: 21, color: MUTED }), {
              before: 60,
              after: 140,
              line: 310,
              indentLeft: 360,
              leftBorder: true
            });
          } else if (b.type === "code") {
            xml += paraXml(runXml(b.text, { sz: 18, code: true, color: INK }), {
              before: 60,
              after: 160,
              line: 280,
              indentLeft: 220,
              shading: "F5F1E8"
            });
          } else if (b.type === "hr") {
            xml += paraXml("", { before: 60, after: 160, line: 200, bottomBorder: { sz: 6, color: "D9D1C2" } });
          } else if (b.type === "table") {
            xml += tableXml(b);
          }
        }
        return xml;
      }
      function stylesXml() {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="' + FONT + '" w:cs="Calibri"/><w:color w:val="' + INK + '"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
      }
      function buildDocx2({ title = "", markdown = "" }) {
        const blocks = mdmini2.mdToBlocks(String(markdown || ""));
        const titleText = String(title || "").trim();
        let body = "";
        if (titleText) {
          body += paraXml(runXml(titleText, { bold: true, sz: 36, color: INK }), {
            before: 0,
            after: 120,
            line: 340,
            align: "center"
          });
          body += paraXml("", { before: 0, after: 200, line: 200, bottomBorder: { sz: 12, color: ACCENT } });
        }
        body += bodyXmlFromBlocks(blocks);
        if (!body) body = paraXml(runXml("（空文档）", { sz: 21, color: MUTED }), {});
        const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' + body + '<w:sectPr><w:pgSz w:w="' + PAGE_W + '" w:h="' + PAGE_H + '"/><w:pgMar w:top="' + MARGIN + '" w:right="' + MARGIN + '" w:bottom="' + MARGIN + '" w:left="' + MARGIN + '" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>';
        const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>';
        const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>';
        const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
        const nowIso = (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d+Z$/, "Z");
        const coreXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + escXml(titleText || "阿秘文档") + '</dc:title><dc:creator>阿秘</dc:creator><cp:lastModifiedBy>阿秘</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">' + nowIso + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + nowIso + "</dcterms:modified></cp:coreProperties>";
        const appXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>阿秘</Application><Company></Company></Properties>';
        return zipStore([
          { name: "[Content_Types].xml", data: contentTypes },
          { name: "_rels/.rels", data: rootRels },
          { name: "word/document.xml", data: documentXml },
          { name: "word/styles.xml", data: stylesXml() },
          { name: "word/_rels/document.xml.rels", data: docRels },
          { name: "docProps/core.xml", data: coreXml },
          { name: "docProps/app.xml", data: appXml }
        ]);
      }
      module.exports = { buildDocx: buildDocx2, zipStore, crc32 };
    }
  });

  // backend/entry.js
  init_inject();
  var path = require_path();
  var fs = require_fs();
  var crypto = require_crypto();
  var native = require_native();
  var { createDb } = require_store();
  var { encryptSecret, decryptSecret } = require_secrets();
  var { FREE_PRESETS, OTHER_PRESETS, LOCAL_PRESETS, OFFLINE_GUIDE } = require_presets();
  var modelcap = require_modelcap();
  var modelupdate = require_modelupdate();
  var { listModels, testConnection, transcribeAudio, embedTexts } = require_llm();
  var { createAgent } = require_agent();
  var { createScheduler } = require_scheduler();
  var { createStats } = require_stats();
  var memorygov = require_memorygov();
  var todoops = require_todoops();
  var { TEXT_LIMITS } = require_limits();
  var searchLib = require_search();
  var docimport = require_docimport();
  var contactutil = require_contactutil();
  var tencentMeeting = require_tencentmeeting();
  var semanticLib = require_semantic();
  var mdmini = require_mdmini();
  var { buildDocx } = require_docx();
  var T = require_timeutil();
  var DATA_DIR = "/";
  var VERSION = (() => {
    try {
      return String(native.appInfo().version || "1.12.0-mobile.1");
    } catch (e) {
      return "1.12.0-mobile.1";
    }
  })();
  var db = null;
  var agent = null;
  var scheduler = null;
  var statsSvc = null;
  var pendingRequests = /* @__PURE__ */ new Map();
  var updateCheckCache = null;
  var semanticIndexCache = { dir: "", mtimeMs: 0, modelKey: "", index: null };
  var TM_AUTH_FILE = "/tencent-meeting-auth.json";
  function tmNormalizeLastTest(lt) {
    if (!lt || typeof lt !== "object") return null;
    return { ok: !!lt.ok, at: lt.at || null, message: String(lt.message || "").slice(0, 200) };
  }
  function tmReadAuth() {
    let rec = null;
    try {
      rec = JSON.parse(fs.readFileSync(TM_AUTH_FILE, "utf8"));
    } catch {
      return null;
    }
    if (!rec || typeof rec !== "object" || !rec.tokenEnc) return null;
    let token = "";
    try {
      token = decryptSecret(String(rec.tokenEnc));
    } catch {
      token = "";
    }
    return { rec, token: token || "", broken: !token };
  }
  function tmWriteAuth(rec) {
    const tmp = TM_AUTH_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(rec, null, 2), "utf8");
    fs.renameSync(tmp, TM_AUTH_FILE);
  }
  function tmPublicStatus() {
    const a = tmReadAuth();
    if (!a) return { configured: false, broken: false, savedAt: null, lastTest: null };
    const last = tmNormalizeLastTest(a.rec.lastTest);
    if (a.broken) {
      return {
        configured: false,
        broken: true,
        savedAt: a.rec.savedAt || null,
        lastTest: last || { ok: false, at: (/* @__PURE__ */ new Date()).toISOString(), message: "本机加密数据无法解密，请重新填写 Token" }
      };
    }
    return { configured: true, broken: false, savedAt: a.rec.savedAt || null, lastTest: last };
  }
  function tmPersonalPublic() {
    const s = db && db.settings && typeof db.settings.get === "function" ? db.settings.get() : {};
    const raw = String(s && s.tencentPersonalMeeting || "");
    if (!/^\d{10}$/.test(raw)) return { personalCode: "", personalJoinUrl: "" };
    return { personalCode: raw, personalJoinUrl: tencentMeeting.personalJoinUrl(raw) };
  }
  function tmUpdateLastTest(ok, message) {
    const a = tmReadAuth();
    if (!a) return;
    try {
      tmWriteAuth({
        ...a.rec,
        lastTest: { ok: !!ok, at: (/* @__PURE__ */ new Date()).toISOString(), message: String(message || "").slice(0, 200) }
      });
    } catch {
    }
  }
  async function tmHttpPost(url, headers, payload, timeoutMs) {
    const res = await native.nativeHttp({
      url,
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      timeoutMs: timeoutMs || 3e4
    });
    let text = "";
    if (typeof res.text === "string") text = res.text;
    else if (res.body) text = import_buffer.Buffer.from(res.body).toString("utf8");
    return { status: Number(res.status) || 0, headers: res.headers || {}, text };
  }
  var listeners = {};
  function send(channel, payload) {
    const list = listeners[channel];
    if (!list || !list.length) return;
    list.slice().forEach((cb) => {
      try {
        cb(payload);
      } catch (e) {
        console.error("[ami-backend] listener error on " + channel, e);
      }
    });
  }
  function publicProvider(p) {
    return {
      id: p.id,
      presetId: p.presetId || null,
      name: p.name,
      protocol: p.protocol,
      baseUrl: p.baseUrl,
      models: p.models || [],
      hasKey: !!p.apiKeyEnc,
      createdAt: p.createdAt || null,
      lastTest: p.lastTest || null
    };
  }
  function normalizeModelList(models) {
    const arr = Array.isArray(models) ? models : String(models || "").split(/[\n,，]/);
    return [...new Set(arr.map((s) => String(s).trim()).filter(Boolean))];
  }
  function normalizeLastTest(lt) {
    if (!lt || typeof lt !== "object") return void 0;
    const at = typeof lt.at === "string" && lt.at ? lt.at : (/* @__PURE__ */ new Date()).toISOString();
    return { ok: !!lt.ok, at, message: String(lt.message || "").slice(0, 300) };
  }
  function normalizeRepeat(r) {
    return ["none", "daily", "weekly", "monthly", "yearly"].includes(r) ? r : "none";
  }
  function safeName(name) {
    const s = String(name || "阿秘文档").replace(/[\\/:*?"<>|\r\n\t]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    return s || "阿秘文档";
  }
  function mimeForExt(ext) {
    const map = {
      json: "application/json",
      txt: "text/plain",
      md: "text/markdown",
      ics: "text/calendar",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      png: "image/png",
      svg: "image/svg+xml",
      csv: "text/csv",
      html: "text/html"
    };
    return map[ext] || "application/octet-stream";
  }
  async function saveBytesToUser({ name, mime, bytes }) {
    const b64 = import_buffer.Buffer.isBuffer(bytes) ? bytes.toString("base64") : import_buffer.Buffer.from(String(bytes || ""), "utf8").toString("base64");
    const res = await native.callNative("saveFile", { name, mime, base64: b64 }, 3e5);
    if (!res || !res.ok) return { ok: false, canceled: !!(res && res.canceled) };
    return { ok: true, uri: res.uri || "", name: res.name || name, bytes: import_buffer.Buffer.isBuffer(bytes) ? bytes.length : import_buffer.Buffer.byteLength(String(bytes || ""), "utf8") };
  }
  async function pickOneFile(mimeTypes) {
    const res = await native.callNative("pickFile", { mimeTypes }, 3e5);
    if (!res || !res.ok) return { ok: false, canceled: true };
    const f = res.files && res.files[0];
    if (!f || !f.path) return { ok: false, canceled: true };
    return { ok: true, filePath: f.path, name: f.name || "", size: f.size || 0, mime: f.mime || "" };
  }
  function semanticConfig() {
    const s = db.settings.get();
    const cfg = s.semantic || {};
    const th = Number(cfg.threshold);
    return {
      providerId: String(cfg.providerId || ""),
      model: String(cfg.model || "").trim(),
      threshold: Number.isFinite(th) ? Math.min(0.95, Math.max(0.05, th)) : semanticLib.DEFAULT_THRESHOLD
    };
  }
  function semanticResolvedProvider(cfg) {
    if (!cfg.providerId || !cfg.model) return null;
    const p = db.providers.find(cfg.providerId);
    if (!p || p.protocol === "anthropic") return null;
    return { ...p, apiKey: decryptSecret(p.apiKeyEnc) };
  }
  function loadSemanticIndexCached(cfg) {
    const wantKey = semanticLib.modelKeyOf(cfg.providerId, cfg.model);
    const fp = semanticLib.indexPathOf(db.dir);
    let mtimeMs = 0;
    try {
      mtimeMs = fs.statSync(fp).mtimeMs;
    } catch {
      semanticIndexCache = { dir: db.dir, mtimeMs: 0, modelKey: "", index: null };
      return { index: null, reason: "missing" };
    }
    if (semanticIndexCache.index && semanticIndexCache.dir === db.dir && semanticIndexCache.mtimeMs === mtimeMs && semanticIndexCache.modelKey === wantKey) {
      return { index: semanticIndexCache.index, reason: "" };
    }
    const index = semanticLib.loadIndex(db.dir);
    if (!index) {
      semanticIndexCache = { dir: db.dir, mtimeMs, modelKey: "", index: null };
      return { index: null, reason: "corrupt" };
    }
    semanticIndexCache = {
      dir: db.dir,
      mtimeMs,
      modelKey: index.modelKey === wantKey ? wantKey : "",
      index: index.modelKey === wantKey ? index : null
    };
    if (index.modelKey !== wantKey) return { index: null, reason: "model_mismatch" };
    return { index, reason: "" };
  }
  async function semanticScoresForQuery(query) {
    const cfg = semanticConfig();
    if (!cfg.providerId || !cfg.model) return { scores: null, note: "" };
    const provider = semanticResolvedProvider(cfg);
    if (!provider) {
      return { scores: null, note: "语义检索服务商不可用（已删除或不是 OpenAI 兼容协议），本次已使用关键词检索" };
    }
    const { index, reason } = loadSemanticIndexCached(cfg);
    if (!index) {
      const why = reason === "model_mismatch" ? "语义索引与当前嵌入模型不匹配" : reason === "corrupt" ? "语义索引文件损坏" : "语义索引尚未建立";
      return { scores: null, note: `${why}，本次已使用关键词检索；可到「设置 → 语义检索」重建索引` };
    }
    try {
      const res = await embedTexts(provider, cfg.model, [String(query || "").trim()], { timeoutMs: 2e4 });
      const scores = semanticLib.scoreIndex(index, res.embeddings[0], { threshold: cfg.threshold });
      return { scores, note: "" };
    } catch (err) {
      const msg = err && (err.userMessage || err.message) || String(err);
      return { scores: null, note: `语义检索暂不可用（${msg}），本次已使用关键词检索` };
    }
  }
  var alarmSyncTimer = null;
  function computeBriefMs(day, briefTime) {
    const parts = String(briefTime || "08:30").split(":");
    const hh = Number(parts[0]);
    const mm = Number(parts[1]);
    return new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      Number.isFinite(hh) ? hh : 8,
      Number.isFinite(mm) ? mm : 30,
      0,
      0
    ).getTime();
  }
  function isTencentMeetingNote(note, title) {
    return /腾讯会议|meeting\.tencent\.com|meeting\.qq\.com/i.test(String(note || "") + "\n" + String(title || ""));
  }
  function buildAlarms(now) {
    const nowMs = now.getTime();
    const settings = db.settings.get();
    const defaultBefore = Number(settings.remindBefore ?? 15);
    const briefTime = settings.briefTime || "08:30";
    const snoozed = db.snoozed.get() || {};
    const items = [];
    const snoozeKeysUsed = {};
    const push = (id, at, title, body, page, tencentMeeting2) => {
      if (!at || at <= nowMs + 500) return;
      if (at > nowMs + 30 * 864e5) return;
      const item = { id: String(id).slice(0, 80), at: Math.round(at), title: String(title).slice(0, 60), body: String(body || "").slice(0, 160), page: String(page || "today") };
      if (tencentMeeting2) item.tm = true;
      items.push(item);
    };
    try {
      const start = T.startOfDay(now);
      const end = new Date(start.getTime() + 30 * 864e5);
      const occ = T.expandSchedules(db.schedules.all(), start, end);
      for (const o of occ) {
        const snKey = `schedule|${o.occKey}`;
        const sn = snoozed[snKey];
        const tm = isTencentMeetingNote(o.note, o.title);
        if (sn && T.parseLocalDT(sn.until)) {
          snoozeKeysUsed[snKey] = true;
          push("snooze-sched|" + o.occKey, T.parseLocalDT(sn.until).getTime(), "日程稍后提醒", o.title, "schedule", tm || sn.tm === true);
          continue;
        }
        const beforeMin = o.remindBefore != null && Number.isFinite(Number(o.remindBefore)) ? Number(o.remindBefore) : defaultBefore;
        if (beforeMin < 0) continue;
        if (o.allDay) {
          const at = computeBriefMs(T.parseLocalDT(o.start.slice(0, 10) + "T00:00") || now, briefTime);
          push("sched-allday|" + o.occKey, at, "全天日程", "今天：" + o.title, "schedule", tm);
        } else {
          const at = o.startMs - beforeMin * 6e4;
          push("sched|" + o.occKey + "|" + beforeMin, at, "日程提醒", `${o.start.slice(11, 16)} ${o.title}${beforeMin > 0 ? `（${beforeMin} 分钟后开始）` : "（现在开始）"}`, "schedule", tm);
        }
      }
    } catch (e) {
      console.error("[ami-backend] build schedule alarms failed", e);
    }
    for (const key of Object.keys(snoozed)) {
      const sn = snoozed[key];
      if (!sn || sn.kind !== "schedule" || snoozeKeysUsed[key]) continue;
      const until = T.parseLocalDT(sn.until);
      if (until) push("snooze-sched|" + (sn.occKey || key), until.getTime(), "日程稍后提醒", sn.title || "日程提醒", "schedule", sn.tm === true || isTencentMeetingNote(sn.note));
    }
    for (const t of db.todos.all()) {
      if (t.done || !t.due) continue;
      const due = T.parseLocalDT(t.due);
      if (!due) continue;
      const snKey = `todo|${t.id}|${t.due}`;
      const sn = snoozed[snKey];
      if (sn && T.parseLocalDT(sn.until)) {
        push("snooze-todo|" + t.id + "|" + t.due, T.parseLocalDT(sn.until).getTime(), "待办稍后提醒", `${t.title}（${String(t.due).replace("T", " ")} 截止）`, "todo");
        continue;
      }
      push("todo|" + t.id + "|" + t.due, due.getTime(), "待办到期", `${t.title}（${String(t.due).replace("T", " ")}）`, "todo");
    }
    try {
      const advanceDays = [7, 3, 1, 0];
      const briefToday = computeBriefMs(now, briefTime);
      for (const raw of db.memories.all()) {
        const m = memorygov.normalizeMemory(raw);
        if (m.kind !== "date" || !m.date || memorygov.isExpired(m, now)) continue;
        const days = T.daysUntilDate(m.date, now);
        if (days == null || advanceDays.indexOf(days) < 0) continue;
        const title = days === 0 ? "重要日子" : "重要日子提醒";
        const body = days === 0 ? `今天是「${m.text}」` : `还有 ${days} 天是「${m.text}」（${m.date}）`;
        push(`date|${m.id}|${T.fmtDate(now)}|${days}`, briefToday, title, body, "memory");
      }
    } catch (e) {
      console.error("[ami-backend] build memory date alarms failed", e);
    }
    try {
      const followLimit = nowMs + 24 * 60 * 60 * 1e3;
      const dueFollow = db.todos.all().filter((t) => {
        if (t.done || !t.followUp || !t.due) return false;
        const d = T.parseLocalDT(t.due);
        return !!d && d.getTime() <= followLimit;
      }).sort((a, b) => T.parseLocalDT(a.due).getTime() - T.parseLocalDT(b.due).getTime());
      if (dueFollow.length) {
        const names = dueFollow.slice(0, 3).map((t) => t.title);
        push(
          `followup|${T.fmtDate(now)}`,
          computeBriefMs(now, briefTime),
          "行动项跟进",
          `${dueFollow.length} 项会议行动项待跟进：${names.join("、")}${dueFollow.length > 3 ? " 等" : ""}`,
          "todo"
        );
      }
    } catch (e) {
      console.error("[ami-backend] build followup alarms failed", e);
    }
    try {
      const allTodos = db.todos.all();
      const allSchedules = db.schedules.all();
      for (let i = 0; i < 14; i++) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
        const dayStart = T.startOfDay(day);
        const dayEnd = new Date(dayStart.getTime() + 864e5 - 1);
        let schedCount = 0;
        let todoCount = 0;
        try {
          schedCount = T.expandSchedules(allSchedules, dayStart, dayEnd).length;
        } catch (e) {
        }
        try {
          todoCount = allTodos.filter((t) => {
            if (t.done || !t.due) return false;
            const d = T.parseLocalDT(t.due);
            return !!d && d.getTime() >= dayStart.getTime() && d.getTime() <= dayEnd.getTime();
          }).length;
        } catch (e) {
        }
        const parts = [];
        if (schedCount > 0) parts.push(`${schedCount} 项日程`);
        if (todoCount > 0) parts.push(`${todoCount} 项待办到期`);
        const body = parts.length ? `今天有 ${parts.join("、")}，点开查看今天的安排` : "今天暂无日程与到期待办，打开阿秘看看其他安排";
        push("brief|" + T.fmtDate(day), computeBriefMs(day, briefTime), "今日简报", body, "today");
      }
    } catch (e) {
      console.error("[ami-backend] build brief alarms failed", e);
    }
    const seen = {};
    const uniq = [];
    for (const it of items.sort((a, b) => a.at - b.at)) {
      if (seen[it.id]) continue;
      seen[it.id] = true;
      uniq.push(it);
      if (uniq.length >= 96) break;
    }
    return uniq;
  }
  function syncNativeAlarmsNow() {
    try {
      if (!ddb()) return;
      const alarms = buildAlarms(/* @__PURE__ */ new Date());
      window.AmiNative.syncAlarms(JSON.stringify(alarms));
    } catch (e) {
      console.error("[ami-backend] syncAlarms failed", e);
    }
  }
  function ddb() {
    return db;
  }
  function scheduleAlarmSync() {
    if (alarmSyncTimer) clearTimeout(alarmSyncTimer);
    alarmSyncTimer = setTimeout(() => {
      alarmSyncTimer = null;
      syncNativeAlarmsNow();
    }, 700);
  }
  function prettyImportTitle(title) {
    const s = String(title || "").trim().replace(/^impp_\d+_[0-9a-f]+_/i, "");
    return s || "未命名文档";
  }
  function stripLeadingTitle(markdown, title) {
    const md = String(markdown || "").replace(/\r\n?/g, "\n").trim();
    const t = String(title || "").trim();
    if (!t) return md;
    const first = md.split("\n")[0] || "";
    const m = first.match(/^#\s+(.*)$/);
    if (m && m[1].trim() === t) return md.split("\n").slice(1).join("\n").replace(/^\n+/, "");
    return md;
  }
  async function exportDocument(payload) {
    const format = String(payload.format || "md").toLowerCase();
    const title = String(payload.title || "").trim().slice(0, 100);
    const markdown = String(payload.markdown == null ? "" : payload.markdown).slice(0, 4e5);
    if (!["docx", "md", "txt", "pdf"].includes(format)) return { ok: false, error: "不支持的导出格式：" + format };
    if (!markdown.trim() && !title) return { ok: false, error: "内容为空，没有可导出的内容" };
    const bodyMd = stripLeadingTitle(markdown, title);
    const fullMd = title && !/^#\s+/.test(bodyMd.trim()) ? "# " + title + "\n\n" + bodyMd.trim() : bodyMd.trim() || title;
    let bytes;
    const name = safeName(title || (format === "docx" ? "阿秘文档" : format === "pdf" ? "阿秘导出" : "阿秘导出")) + "." + format;
    if (format === "pdf") {
      const pdfPayload = bodyMd.trim() || title;
      const rendered = await native.callNative("makePdf", { title: title || "阿秘导出", text: pdfPayload }, 3e5);
      if (!rendered || !rendered.ok || !rendered.base64) {
        return { ok: false, error: rendered && rendered.error || "生成 PDF 失败" };
      }
      bytes = import_buffer.Buffer.from(String(rendered.base64), "base64");
    } else if (format === "md") bytes = import_buffer.Buffer.from(fullMd + "\n", "utf8");
    else if (format === "txt") bytes = import_buffer.Buffer.from(mdmini.mdToPlain(fullMd) + "\n", "utf8");
    else bytes = buildDocx({ title, markdown: bodyMd.trim() });
    const res = await saveBytesToUser({ name, mime: format === "pdf" ? "application/pdf" : mimeForExt(format), bytes });
    if (!res.ok) return { ok: false, canceled: !!res.canceled };
    return { ok: true, filePath: res.name || res.uri, uri: res.uri, format, bytes: bytes.length };
  }
  var handlers = {
    "app:info": () => ({
      name: "阿秘",
      version: VERSION,
      isPackaged: true,
      dataDir: "应用私有目录（不参与系统自动备份；卸载会清除，请用导出备份迁移）",
      defaultDataDir: "应用私有目录",
      dataDirIsCustom: false,
      dataDirSource: "android-private",
      dataDirMissing: null,
      platform: "android",
      capabilities: {
        offlineOcr: "mlkit-multi",
        offlineOcrLangs: ["zh-Hans", "en", "ja", "ko", "hi"],
        offlineOcrScripts: ["zh", "ja", "ko", "deva"],
        systemShare: true,
        systemShareKinds: ["text", "images", "document", "documents", "audio", "audios"],
        pdfExport: true,
        inAppRecording: true,
        recordingMaxMs: 90 * 60 * 1e3,
        diagnosticLog: true,
        notificationActions: true,
        photoCapture: true,
        exportOpenShare: true,
        notificationGuide: true,
        chatListSheet: true,
        scheduleMobileAgenda: true,
        avatarCustomize: true,
        mindmapPinchAnchor: true,
        scheduleQuickPicker: true,
        settingsDirectory: true,
        chatActionsTapReveal: true,
        settingsStableDecor: true,
        chatListTimeGroups: true,
        messageTimestamps: true,
        widgetPreviewImages: true,
        contactsResponsiveCards: true,
        tencentMeetingMcp: true,
        tencentMeetingPersonal: true,
        tencentMeetingClipboard: true,
        tencentMeetingOpenApp: true,
        appLock: true,
        widgets: ["today", "quick"],
        shortcuts: ["new_todo", "schedule", "ask"],
        audioFormats: ["amr", "3gp", "3gpp", "awb"],
        imageFormats: ["jpg", "png", "webp", "gif", "heic", "heif"],
        charLimitHints: true,
        textLimits: { ...TEXT_LIMITS }
      },
      presets: { free: FREE_PRESETS, other: OTHER_PRESETS, local: LOCAL_PRESETS, offline: OFFLINE_GUIDE }
    }),
    "settings:get": () => db.settings.get(),
    "settings:set": (patch = {}) => {
      const p = { ...patch || {} };
      if (Object.prototype.hasOwnProperty.call(p, "tencentPersonalMeeting")) {
        const np = tencentMeeting.normalizePersonalCode(p.tencentPersonalMeeting);
        if (!np.ok) return { ok: false, error: np.error };
        p.tencentPersonalMeeting = np.code;
      }
      if (Object.prototype.hasOwnProperty.call(p, "msgTimeShow")) {
        p.msgTimeShow = p.msgTimeShow === true;
      }
      const hasHideMin = Object.prototype.hasOwnProperty.call(p, "msgTimeHideMin");
      const hasForceMin = Object.prototype.hasOwnProperty.call(p, "msgTimeForceMin");
      if (hasHideMin || hasForceMin) {
        const cur = db.settings.get();
        const hideMin = Number(hasHideMin ? p.msgTimeHideMin : cur.msgTimeHideMin);
        const forceMin = Number(hasForceMin ? p.msgTimeForceMin : cur.msgTimeForceMin);
        if (!Number.isInteger(hideMin) || hideMin < 0 || hideMin > 10) {
          return { ok: false, error: "短间隔隐藏阈值需为 0–10 的整数分钟" };
        }
        if (!Number.isInteger(forceMin) || forceMin < 1 || forceMin > 60) {
          return { ok: false, error: "强制显示上限需为 1–60 的整数分钟" };
        }
        if (!(forceMin > hideMin)) {
          return { ok: false, error: "强制显示上限必须大于短间隔隐藏阈值，本次未保存" };
        }
        p.msgTimeHideMin = hideMin;
        p.msgTimeForceMin = forceMin;
      }
      if (Object.prototype.hasOwnProperty.call(p, "assistantAvatarData")) {
        const d = String(p.assistantAvatarData || "");
        const okData = d.length <= 56e4 && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/i.test(d);
        p.assistantAvatarData = okData ? d : "";
      }
      if (Object.prototype.hasOwnProperty.call(p, "assistantAvatar")) {
        const a = String(p.assistantAvatar || "seal");
        p.assistantAvatar = ["seal", "jade", "ink", "illustration", "custom"].includes(a) ? a : "seal";
        if (p.assistantAvatar !== "custom" && !Object.prototype.hasOwnProperty.call(p, "assistantAvatarData")) {
          p.assistantAvatarData = "";
        }
      }
      if (Object.prototype.hasOwnProperty.call(p, "ocr")) {
        if (!p.ocr || typeof p.ocr !== "object" || Array.isArray(p.ocr)) {
          return { ok: false, error: "图片识别设置格式不正确" };
        }
        const ocrPatch = { ...p.ocr };
        if (Object.prototype.hasOwnProperty.call(ocrPatch, "mode") && !["auto", "vision", "system"].includes(ocrPatch.mode)) {
          return { ok: false, error: "不支持的图片识别策略" };
        }
        if (Object.prototype.hasOwnProperty.call(ocrPatch, "lang") && !["auto", "zh", "ja", "ko", "deva"].includes(ocrPatch.lang)) {
          return { ok: false, error: "不支持的本机 OCR 语言" };
        }
        p.ocr = ocrPatch;
      }
      const next = db.settings.set(p);
      send("data:changed", { entity: "settings" });
      scheduleAlarmSync();
      return { ok: true, settings: next, shortcutOk: true };
    },
    "providers:list": () => db.providers.all().map(publicProvider),
    "providers:add": (data = {}) => {
      const name = String(data.name || "").trim();
      const baseUrl = String(data.baseUrl || "").trim();
      if (!name) return { ok: false, error: "请填写服务商名称" };
      if (!baseUrl) return { ok: false, error: "请填写 Base URL" };
      if (!data.apiKey) return { ok: false, error: "请填写 API Key" };
      const p = {
        id: "p_" + crypto.randomUUID().slice(0, 8),
        presetId: data.presetId || null,
        name,
        protocol: data.protocol === "anthropic" ? "anthropic" : "openai",
        baseUrl,
        apiKeyEnc: encryptSecret(String(data.apiKey).trim()),
        models: normalizeModelList(data.models),
        lastTest: normalizeLastTest(data.lastTest) || null,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.providers.add(p);
      send("data:changed", { entity: "providers" });
      return { ok: true, provider: publicProvider(p) };
    },
    "providers:update": (data = {}) => {
      const p = db.providers.find(data.id);
      if (!p) return { ok: false, error: "服务商不存在" };
      const patch = {};
      if (data.name !== void 0) patch.name = String(data.name).trim() || p.name;
      if (data.baseUrl !== void 0) patch.baseUrl = String(data.baseUrl).trim() || p.baseUrl;
      if (data.protocol !== void 0) patch.protocol = data.protocol === "anthropic" ? "anthropic" : "openai";
      if (data.models !== void 0) patch.models = normalizeModelList(data.models);
      if (data.apiKey) patch.apiKeyEnc = encryptSecret(String(data.apiKey).trim());
      const lt = normalizeLastTest(data.lastTest);
      if (lt) patch.lastTest = lt;
      const updated = db.providers.update(data.id, patch);
      send("data:changed", { entity: "providers" });
      return { ok: true, provider: publicProvider(updated) };
    },
    "providers:remove": ({ id } = {}) => {
      db.providers.remove(id);
      const s = db.settings.get();
      let dirty = false;
      for (const role of ["chat", "fast", "smart"]) {
        if (s.modelRoles && s.modelRoles[role] && s.modelRoles[role].providerId === id) {
          s.modelRoles[role] = null;
          dirty = true;
        }
      }
      if (s.transcribe && s.transcribe.providerId === id) {
        db.settings.set({ transcribe: { providerId: "", model: s.transcribe.model || "whisper-1" } });
      }
      if (s.semantic && s.semantic.providerId === id) {
        db.settings.set({ semantic: { providerId: "", model: s.semantic.model || "" } });
      }
      if (dirty) db.settings.set({ modelRoles: s.modelRoles });
      send("data:changed", { entity: "providers" });
      return { ok: true };
    },
    "providers:models": async (payload = {}) => {
      try {
        let provider;
        if (payload.id) {
          const p = db.providers.find(payload.id);
          if (!p) return { ok: false, error: "服务商不存在" };
          provider = {
            ...p,
            protocol: payload.protocol || p.protocol,
            baseUrl: payload.baseUrl || p.baseUrl,
            apiKey: payload.apiKey ? String(payload.apiKey).trim() : decryptSecret(p.apiKeyEnc)
          };
        } else {
          provider = { protocol: payload.protocol || "openai", baseUrl: payload.baseUrl, apiKey: payload.apiKey };
        }
        const models = await listModels(provider);
        return { ok: true, models };
      } catch (err) {
        return { ok: false, error: err.userMessage || err.message || String(err) };
      }
    },
    "providers:test": async ({ id } = {}) => {
      const p = db.providers.find(id);
      if (!p) return { ok: false, message: "服务商不存在" };
      const result = await testConnection({ ...p, apiKey: decryptSecret(p.apiKeyEnc) });
      db.providers.update(id, { lastTest: { ok: !!result.ok, at: (/* @__PURE__ */ new Date()).toISOString(), message: result.message || "" } });
      send("data:changed", { entity: "providers" });
      return result;
    },
    "providers:testDraft": async (data = {}) => {
      const baseUrl = String(data.baseUrl || "").trim();
      if (!baseUrl) return { ok: false, kind: "config", message: "请填写 Base URL" };
      let apiKey = data.apiKey ? String(data.apiKey).trim() : "";
      if (!apiKey && data.id) {
        const saved = db.providers.find(data.id);
        if (saved) apiKey = decryptSecret(saved.apiKeyEnc);
      }
      if (!apiKey) return { ok: false, kind: "config", message: "请填写 API Key" };
      const provider = {
        protocol: data.protocol === "anthropic" ? "anthropic" : "openai",
        baseUrl,
        apiKey,
        models: normalizeModelList(data.models)
      };
      try {
        return await testConnection(provider);
      } catch (err) {
        return { ok: false, kind: "transient", message: err && (err.userMessage || err.message) || String(err) };
      }
    },
    "providers:probeLocal": async () => ({
      results: LOCAL_PRESETS.map((lp) => ({
        id: lp.id,
        name: lp.name,
        baseUrl: lp.baseUrl,
        running: false,
        models: [],
        error: "手机端不探测本机离线推理服务（Ollama / LM Studio 等仅桌面端可用）"
      }))
    }),
    "modelcap:info": () => {
      try {
        return { ok: true, ...modelcap.getCatalogInfo(db.dir) };
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    "modelcap:plan": () => {
      try {
        const providers = db.providers.all().map(publicProvider);
        const settings = db.settings.get();
        return modelcap.buildPlan({ providers, roles: settings.modelRoles || {}, dataDir: db.dir });
      } catch (err) {
        return { ok: false, status: "error", message: String(err && err.message || err), roles: { chat: null, fast: null, smart: null }, meta: {}, warnings: [] };
      }
    },
    "modelcap:ensureOverride": () => {
      try {
        return modelcap.ensureOverrideTemplate(db.dir);
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    "modelcap:checkUpdate": async () => {
      try {
        const res = await modelupdate.checkForUpdate({ dataDir: db.dir });
        updateCheckCache = res && res.ok && res.status === "available" ? { at: Date.now(), dataDir: db.dir, result: res } : null;
        return modelupdate.toPublicResult(res);
      } catch (err) {
        updateCheckCache = null;
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    "modelcap:applyUpdate": async () => {
      try {
        let res = null;
        if (updateCheckCache && updateCheckCache.dataDir === db.dir && Date.now() - updateCheckCache.at <= modelupdate.CHECK_CACHE_TTL_MS) {
          res = updateCheckCache.result;
        }
        if (!res) {
          res = await modelupdate.checkForUpdate({ dataDir: db.dir });
          if (res && res.ok && res.status === "available") updateCheckCache = { at: Date.now(), dataDir: db.dir, result: res };
        }
        if (!res || !res.ok) return { ok: false, error: res && res.error || "检查更新失败" };
        if (res.status === "up_to_date") return { ok: false, code: "up_to_date", error: "当前已是最新能力画像快照，无需更新" };
        if (res.status === "older") return { ok: false, code: "older", error: "远端快照比当前快照旧，已忽略，不会覆盖" };
        const applied = modelupdate.applyUpdate({ dataDir: db.dir, check: res });
        if (applied && (applied.ok || applied.code === "up_to_date" || applied.code === "older")) updateCheckCache = null;
        return applied;
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    // ---- 日程 ----
    "schedules:list": () => db.schedules.all(),
    "schedules:add": (data = {}) => {
      const title = String(data.title || "").trim();
      const start = T.normalizeDT(data.start);
      if (!title) return { ok: false, error: "请填写日程标题" };
      if (!start) return { ok: false, error: "请选择开始时间" };
      const item = {
        id: db.newId("s"),
        title: title.slice(0, TEXT_LIMITS.scheduleTitle),
        start,
        end: T.normalizeDT(data.end),
        allDay: !!data.allDay,
        repeat: normalizeRepeat(data.repeat),
        remindBefore: Number.isFinite(Number(data.remindBefore)) ? Number(data.remindBefore) : db.settings.get().remindBefore,
        note: String(data.note || "").slice(0, TEXT_LIMITS.scheduleNote),
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.schedules.add(item);
      send("data:changed", { entity: "schedules" });
      scheduleAlarmSync();
      return { ok: true, item };
    },
    "schedules:update": (data = {}) => {
      if (!data.id) return { ok: false, error: "缺少 id" };
      const patch = {};
      if (data.title !== void 0) patch.title = String(data.title).trim().slice(0, TEXT_LIMITS.scheduleTitle);
      if (data.start !== void 0) patch.start = T.normalizeDT(data.start) || data.start;
      if (data.end !== void 0) patch.end = T.normalizeDT(data.end);
      if (data.allDay !== void 0) patch.allDay = !!data.allDay;
      if (data.repeat !== void 0) patch.repeat = normalizeRepeat(data.repeat);
      if (data.remindBefore !== void 0) patch.remindBefore = Number(data.remindBefore);
      if (data.note !== void 0) patch.note = String(data.note).slice(0, TEXT_LIMITS.scheduleNote);
      const item = db.schedules.update(data.id, patch);
      send("data:changed", { entity: "schedules" });
      scheduleAlarmSync();
      return item ? { ok: true, item } : { ok: false, error: "日程不存在" };
    },
    "schedules:remove": ({ id } = {}) => {
      db.schedules.remove(id);
      send("data:changed", { entity: "schedules" });
      scheduleAlarmSync();
      return { ok: true };
    },
    // ---- 待办 ----
    "todos:list": () => db.todos.all(),
    "todos:add": (data = {}) => {
      const title = String(data.title || "").trim();
      if (!title) return { ok: false, error: "请填写待办内容" };
      const item = todoops.addTodo(db, data);
      if (!item) return { ok: false, error: "请填写待办内容" };
      send("data:changed", { entity: "todos" });
      scheduleAlarmSync();
      return { ok: true, item };
    },
    "todos:update": (data = {}) => {
      if (!data.id) return { ok: false, error: "缺少 id" };
      const res = todoops.updateTodo(db, data.id, data);
      if (!res) return { ok: false, error: "待办不存在" };
      send("data:changed", { entity: "todos" });
      scheduleAlarmSync();
      return { ok: true, item: res.item, spawnedNext: res.spawnedNext || null };
    },
    "todos:remove": ({ id } = {}) => {
      db.todos.remove(id);
      send("data:changed", { entity: "todos" });
      scheduleAlarmSync();
      return { ok: true };
    },
    // ---- 文书 ----
    "docs:list": () => db.docs.all(),
    "docs:save": (data = {}) => {
      const content = String(data.content || "");
      if (!content.trim()) return { ok: false, error: "文书内容为空" };
      const title = String(data.title || "").trim().slice(0, 80) || "未命名文书";
      const now = (/* @__PURE__ */ new Date()).toISOString();
      let item;
      if (data.id && db.docs.find(data.id)) {
        item = db.docs.update(data.id, { type: data.type || "other", title, content, updatedAt: now });
      } else {
        item = { id: db.newId("d"), type: data.type || "other", title, content, createdAt: now, updatedAt: now };
        db.docs.add(item);
      }
      send("data:changed", { entity: "docs" });
      return { ok: true, item };
    },
    "docs:remove": ({ id } = {}) => {
      db.docs.remove(id);
      send("data:changed", { entity: "docs" });
      return { ok: true };
    },
    // ---- 会议纪要 ----
    "meetings:list": () => db.meetings.all(),
    "meetings:save": (data = {}) => {
      const title = String(data.title || "").trim().slice(0, 120) || "未命名会议";
      const raw = String(data.raw || "");
      if (raw.length > TEXT_LIMITS.meetingRaw) {
        return {
          ok: false,
          error: "会议记录最多 " + TEXT_LIMITS.meetingRaw + " 字，已超出 " + (raw.length - TEXT_LIMITS.meetingRaw) + " 字，请删减后再保存"
        };
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const record = {
        title,
        date: data.date || T.fmtDate(/* @__PURE__ */ new Date()),
        attendees: String(data.attendees || "").slice(0, 300),
        raw,
        result: data.result || null,
        updatedAt: now
      };
      let item;
      if (data.id && db.meetings.find(data.id)) item = db.meetings.update(data.id, record);
      else {
        item = { id: db.newId("mt"), ...record, createdAt: now };
        db.meetings.add(item);
      }
      send("data:changed", { entity: "meetings" });
      return { ok: true, item };
    },
    "meetings:remove": ({ id } = {}) => {
      db.meetings.remove(id);
      send("data:changed", { entity: "meetings" });
      return { ok: true };
    },
    "meetings:actionsToTodos": ({ actions = [], meetingTitle = "", meetingId = "" } = {}) => {
      const created = [];
      for (const a of actions) {
        const title = String(a && (a.title || a.name) || "").trim();
        if (!title) continue;
        const owner = String(a && a.owner || "").trim().slice(0, 40);
        const due = a && a.due ? T.normalizeDT(`${String(a.due).slice(0, 10)}T18:00`) : null;
        const item = {
          id: db.newId("t"),
          title: `${owner ? owner + "：" : ""}${title}`.slice(0, 120),
          due,
          priority: 2,
          done: false,
          note: meetingTitle ? `来自会议纪要：${meetingTitle}` : "来自会议纪要",
          source: "纪要",
          followUp: true,
          owner,
          meetingTitle: String(meetingTitle || "").slice(0, 120),
          meetingId: meetingId ? String(meetingId) : null,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        db.todos.add(item);
        created.push(item);
      }
      send("data:changed", { entity: "todos" });
      scheduleAlarmSync();
      return { ok: true, created };
    },
    // ---- 记忆 ----
    "memories:list": () => db.memories.all().map(memorygov.normalizeMemory),
    "memories:add": (data = {}) => {
      const text = String(data.text || "").trim();
      if (!text) return { ok: false, error: "请填写记忆内容" };
      const kind = ["preference", "fact", "contact", "date"].includes(data.kind) ? data.kind : "fact";
      const rawExp = data.expiresAt == null ? "" : String(data.expiresAt).trim();
      const expiresAt = rawExp ? memorygov.normalizeExpiresAt(rawExp) : null;
      if (rawExp && !expiresAt) return { ok: false, error: "有效期格式应为 YYYY-MM-DD" };
      const rawDate = String(data.date || "").trim();
      const date = kind === "date" && /^\d{1,2}-\d{1,2}$|^\d{4}-\d{1,2}-\d{1,2}$/.test(rawDate) ? memorygov.normalizeDateField(rawDate) : null;
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const item = {
        id: db.newId("m"),
        kind,
        text: text.slice(0, TEXT_LIMITS.memoryText),
        date,
        pinned: !!data.pinned,
        expiresAt,
        source: "manual",
        createdAt: now,
        updatedAt: now
      };
      db.memories.add(item);
      send("data:changed", { entity: "memories" });
      return { ok: true, item: memorygov.normalizeMemory(item) };
    },
    "memories:update": (data = {}) => {
      if (!data.id) return { ok: false, error: "缺少 id" };
      const before = db.memories.find(data.id);
      if (!before) return { ok: false, error: "记忆不存在" };
      const patch = {};
      if (data.text !== void 0) {
        const t = String(data.text).trim().slice(0, TEXT_LIMITS.memoryText);
        if (!t) return { ok: false, error: "记忆内容不能为空" };
        patch.text = t;
      }
      if (data.kind !== void 0) patch.kind = ["preference", "fact", "contact", "date"].includes(data.kind) ? data.kind : "fact";
      if (data.date !== void 0) {
        const rawDate = String(data.date || "").trim();
        patch.date = rawDate ? memorygov.normalizeDateField(rawDate) : null;
        if (rawDate && !patch.date) return { ok: false, error: "日期格式请写 MM-DD 或 YYYY-MM-DD" };
      }
      if (data.expiresAt !== void 0) {
        const rawExp = data.expiresAt == null ? "" : String(data.expiresAt).trim();
        patch.expiresAt = rawExp ? memorygov.normalizeExpiresAt(rawExp) : null;
        if (rawExp && !patch.expiresAt) return { ok: false, error: "有效期格式应为 YYYY-MM-DD" };
      }
      if (data.pinned !== void 0) patch.pinned = !!data.pinned;
      const nextKind = patch.kind !== void 0 ? patch.kind : before.kind;
      if (nextKind !== "date") patch.date = null;
      patch.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      const item = db.memories.update(data.id, patch);
      send("data:changed", { entity: "memories" });
      return item ? { ok: true, item: memorygov.normalizeMemory(item) } : { ok: false, error: "记忆不存在" };
    },
    "memories:remove": ({ id } = {}) => {
      db.memories.remove(id);
      send("data:changed", { entity: "memories" });
      return { ok: true };
    },
    "memories:findDuplicates": () => {
      try {
        const groups = memorygov.findDuplicateGroups(db.memories.all());
        return { ok: true, groups };
      } catch (err) {
        return { ok: false, error: String(err && err.message || err), groups: [] };
      }
    },
    "memories:merge": (data = {}) => {
      const keepId = String(data.keepId || "");
      const removeIds = Array.isArray(data.removeIds) ? data.removeIds.map(String).filter((x) => x && x !== keepId) : [];
      const keep = db.memories.find(keepId);
      if (!keep || !removeIds.length) return { ok: false, error: "合并目标不存在或没有可合并的重复项" };
      const others = removeIds.map((id) => db.memories.find(id)).filter(Boolean);
      if (!others.length) return { ok: false, error: "没有找到可合并的重复项" };
      const all = [memorygov.normalizeMemory(keep), ...others.map(memorygov.normalizeMemory)];
      const longest = all.slice().sort((a, b) => b.text.length - a.text.length)[0];
      const dateItem = all.find((x) => x.date);
      const expItem = all.find((x) => x.expiresAt);
      const patch = {
        text: longest.text,
        pinned: all.some((x) => x.pinned),
        date: all[0].date || dateItem && dateItem.date || null,
        expiresAt: all[0].expiresAt || expItem && expItem.expiresAt || null,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const merged = db.memories.update(keepId, patch);
      for (const id of removeIds) db.memories.remove(id);
      send("data:changed", { entity: "memories" });
      return { ok: true, item: memorygov.normalizeMemory(merged), removed: removeIds.length };
    },
    // ---- 联系人 / 邮件 / 会议邀请 ----
    "contacts:list": () => db.contacts.all().slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "zh-Hans-CN")),
    "contacts:add": (data = {}) => {
      const v = contactutil.validateContact(data);
      if (!v.ok) return { ok: false, error: v.error };
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const item = { id: db.newId("c"), ...v.value, createdAt: now, updatedAt: now };
      db.contacts.add(item);
      send("data:changed", { entity: "contacts" });
      return { ok: true, item };
    },
    "contacts:update": (data = {}) => {
      if (!data.id) return { ok: false, error: "缺少 id" };
      const before = db.contacts.find(data.id);
      if (!before) return { ok: false, error: "联系人不存在" };
      const merged = { ...before, ...data };
      const v = contactutil.validateContact(merged);
      if (!v.ok) return { ok: false, error: v.error };
      const item = db.contacts.update(data.id, { ...v.value, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
      send("data:changed", { entity: "contacts" });
      return item ? { ok: true, item } : { ok: false, error: "联系人不存在" };
    },
    "contacts:remove": ({ id } = {}) => {
      db.contacts.remove(id);
      send("data:changed", { entity: "contacts" });
      return { ok: true };
    },
    "contacts:mailto": (payload = {}) => contactutil.buildMailtoUrl(payload),
    "contacts:inviteText": (payload = {}) => ({ ok: true, text: contactutil.buildInviteText(payload) }),
    "contacts:saveIcs": async (payload = {}) => {
      const built = contactutil.buildIcs(payload);
      if (!built.ok) return built;
      const res = await saveBytesToUser({ name: safeName(payload.title || "会议邀请") + ".ics", mime: "text/calendar", bytes: import_buffer.Buffer.from(built.content, "utf8") });
      if (!res.ok) return { ok: false, canceled: !!res.canceled };
      return { ok: true, filePath: res.name || res.uri, uri: res.uri, uid: built.uid, bytes: import_buffer.Buffer.byteLength(built.content, "utf8") };
    },
    // ---- 腾讯会议个人 Token（v1.6.0；只返回状态，绝不回传 Token 或密文） ----
    // v1.7.0：status 附带已保存的个人会议号与固定链接，邀请弹窗一次调用即可决定快捷入口
    "tencentMeeting:status": () => ({ ok: true, ...tmPublicStatus(), ...tmPersonalPublic() }),
    // v1.7.0：解析剪贴板里的腾讯会议邀请文本（只识别官方域名链接与 9/10 位会议号）
    "tencentMeeting:parseInvite": ({ text } = {}) => tencentMeeting.parseInviteText(text),
    "tencentMeeting:saveToken": async ({ token } = {}) => {
      const nt = tencentMeeting.normalizeToken(token);
      if (!nt.ok) return { ok: false, code: "INVALID_TOKEN_FORMAT", error: nt.error, ...tmPublicStatus() };
      const tested = await tencentMeeting.testConnection({ token: nt.token, httpPost: tmHttpPost });
      if (!tested.ok) {
        return { ok: false, code: tested.code || "TEST_FAILED", error: tested.error || "连接测试失败，Token 未保存", ...tmPublicStatus() };
      }
      let enc = "";
      try {
        enc = encryptSecret(nt.token);
      } catch {
        enc = "";
      }
      if (!enc || !String(enc).startsWith("enc:")) {
        return { ok: false, code: "ENCRYPT_FAILED", error: "系统加密不可用，无法安全保存 Token", ...tmPublicStatus() };
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      try {
        tmWriteAuth({
          version: 1,
          tokenEnc: enc,
          savedAt: now,
          lastTest: { ok: true, at: now, message: "连接正常" }
        });
      } catch (err) {
        return { ok: false, code: "WRITE_FAILED", error: "保存 Token 失败：" + String(err && err.message || err), ...tmPublicStatus() };
      }
      return { ok: true, ...tmPublicStatus() };
    },
    "tencentMeeting:test": async ({ token } = {}) => {
      let useToken = "";
      let usingStored = false;
      const entered = token != null ? String(token).trim() : "";
      if (entered) {
        const nt = tencentMeeting.normalizeToken(entered);
        if (!nt.ok) return { ok: false, code: "INVALID_TOKEN_FORMAT", error: nt.error, ...tmPublicStatus() };
        useToken = nt.token;
      } else {
        const a = tmReadAuth();
        if (!a) return { ok: false, code: "NOT_CONFIGURED", error: "尚未配置腾讯会议 Token，请先粘贴 Token 并保存", ...tmPublicStatus() };
        if (a.broken) return { ok: false, code: "TOKEN_UNREADABLE", error: "本机保存的 Token 无法解密，请重新填写 Token", ...tmPublicStatus() };
        useToken = a.token;
        usingStored = true;
      }
      const r = await tencentMeeting.testConnection({ token: useToken, httpPost: tmHttpPost });
      if (usingStored) tmUpdateLastTest(r.ok, r.ok ? "连接正常" : r.error || "连接失败");
      if (!r.ok) return { ok: false, code: r.code || "TEST_FAILED", error: r.error || "连接失败", ...tmPublicStatus() };
      return { ok: true, testedSaved: usingStored, ...tmPublicStatus() };
    },
    "tencentMeeting:clear": () => {
      try {
        fs.rmSync(TM_AUTH_FILE, { force: true });
      } catch (err) {
        return { ok: false, error: "清除 Token 失败：" + String(err && err.message || err), ...tmPublicStatus() };
      }
      return { ok: true, ...tmPublicStatus() };
    },
    "tencentMeeting:create": async (payload = {}) => {
      const a = tmReadAuth();
      if (!a) return { ok: false, code: "NOT_CONFIGURED", error: "尚未配置腾讯会议 Token，请到设置 → 腾讯会议 配置后再试" };
      if (a.broken) return { ok: false, code: "TOKEN_UNREADABLE", error: "本机保存的 Token 无法解密，请到设置 → 腾讯会议 重新填写" };
      const r = await tencentMeeting.createMeeting({
        token: a.token,
        subject: payload.subject,
        date: payload.date,
        start: payload.start,
        end: payload.end,
        description: payload.description,
        httpPost: tmHttpPost
      });
      if (!r.ok) {
        if (r.code === "TOKEN_INVALID") tmUpdateLastTest(false, r.error);
        return { ok: false, code: r.code || "CREATE_FAILED", error: r.error || "创建腾讯会议失败" };
      }
      tmUpdateLastTest(true, "连接正常");
      return { ok: true, meeting: r.meeting };
    },
    "tencentMeeting:update": async (payload = {}) => {
      const a = tmReadAuth();
      if (!a) return { ok: false, code: "NOT_CONFIGURED", error: "尚未配置腾讯会议 Token，请到设置 → 腾讯会议 配置后再试" };
      if (a.broken) return { ok: false, code: "TOKEN_UNREADABLE", error: "本机保存的 Token 无法解密，请到设置 → 腾讯会议 重新填写" };
      const r = await tencentMeeting.updateMeeting({
        token: a.token,
        meetingId: payload.meetingId,
        subject: payload.subject,
        date: payload.date,
        start: payload.start,
        end: payload.end,
        description: payload.description,
        fallbackMeeting: payload.fallbackMeeting,
        httpPost: tmHttpPost
      });
      if (!r.ok) {
        if (r.code === "TOKEN_INVALID") tmUpdateLastTest(false, r.error);
        return { ok: false, code: r.code || "UPDATE_FAILED", error: r.error || "更新腾讯会议失败" };
      }
      tmUpdateLastTest(true, "连接正常");
      return { ok: true, meeting: r.meeting };
    },
    // ---- 文件导入 ----
    "files:pick": async ({ kind = "document" } = {}) => {
      const map = {
        document: [
          "application/pdf",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/msword",
          "application/vnd.ms-word",
          "application/wps-office.docx",
          "application/wps-office.doc",
          "text/plain",
          "text/markdown",
          "text/x-markdown",
          "application/octet-stream"
        ],
        // image/* 让系统选择器把 HEIC / HEIF / WebP / 截图等全部显示出来；具体能否解码由原生预处理兜底并给出明确提示
        image: ["image/*"],
        audio: ["audio/*", "audio/mpeg", "audio/mp4", "audio/wav", "audio/x-wav", "audio/webm", "audio/ogg", "audio/flac", "audio/aac", "audio/amr", "audio/amr-wb", "audio/3gpp", "application/octet-stream"],
        json: ["application/json", "text/plain", "application/octet-stream"]
      };
      const mimeTypes = map[kind] || map.document;
      const r = await pickOneFile(mimeTypes);
      if (!r.ok) return { ok: false, canceled: true };
      return { ok: true, filePath: r.filePath, name: r.name, size: r.size, mime: r.mime };
    },
    "files:importDocument": async ({ filePath } = {}) => {
      try {
        const r = await docimport.importDocument(filePath);
        if (r && r.ok && r.title) r.title = prettyImportTitle(r.title);
        return r;
      } catch (err) {
        return { ok: false, error: "解析文档失败：" + String(err && err.message || err) };
      }
    },
    "files:importImage": async ({ filePath, prompt = "", mode: modeOverride = "" } = {}) => {
      const fp = String(filePath || "").trim();
      if (!fp) return { ok: false, error: "缺少文件路径" };
      const IMAGE_EXT = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".heic", ".heif"];
      let st;
      try {
        st = fs.statSync(fp);
      } catch {
        return { ok: false, error: "图片不存在或无法读取" };
      }
      if (!st.isFile()) return { ok: false, error: "请选择图片文件" };
      const ext = path.extname(fp).toLowerCase();
      if (!IMAGE_EXT.includes(ext)) return { ok: false, error: "仅支持 JPG / PNG / WebP / GIF / HEIC / HEIF 图片" };
      if (st.size > 80 * 1024 * 1024) return { ok: false, error: "图片超过 80 MB 上限，请先压缩后再试" };
      const title = path.basename(fp).replace(/\.[^.]+$/, "").replace(/^impp_\d+_[0-9a-f]+_/i, "").trim() || "图片";
      let prep = null;
      try {
        if (window.AmiNative && typeof window.AmiNative.prepareImage === "function") {
          const raw = window.AmiNative.prepareImage(fp, 2048, 86);
          prep = JSON.parse(raw);
        }
      } catch (e) {
        prep = { ok: false, error: "图片预处理失败：" + String(e && e.message || e) };
      }
      if (prep && !prep.ok) {
        return { ok: false, error: prep.error || "图片解码失败（支持 JPG / PNG / WebP / GIF / HEIC / HEIF）", code: "IMAGE_DECODE_FAILED", engine: "none" };
      }
      const visionPath = prep && prep.ok && prep.path ? prep.path : fp;
      const visionMime = prep && prep.ok && prep.mime ? prep.mime : ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : ext === ".gif" ? "image/gif" : "image/jpeg";
      const s = db.settings.get();
      let mode = s.ocr && ["auto", "vision", "system"].includes(s.ocr.mode) ? s.ocr.mode : "auto";
      if (modeOverride && ["auto", "vision", "system"].includes(modeOverride)) mode = modeOverride;
      let visionError = "";
      let visionCode = null;
      if (mode !== "system") {
        let data;
        try {
          data = fs.readFileSync(visionPath).toString("base64");
        } catch (err) {
          visionError = "读取图片失败：" + String(err && err.message || err);
        }
        if (!visionError) {
          try {
            const res = await agent.analyzeImage({ mediaType: visionMime, data, prompt, filename: title + (visionMime === "image/png" ? ".png" : ".jpg") });
            if (res && res.ok) {
              return {
                ok: true,
                title,
                text: res.text,
                model: res.model,
                providerName: res.providerName,
                engine: "vision",
                chars: res.text.length,
                normalized: !!(prep && prep.ok),
                width: prep && prep.ok ? prep.width : void 0,
                height: prep && prep.ok ? prep.height : void 0
              };
            }
            visionError = res && res.error || "图片理解失败";
            visionCode = res && res.code || null;
          } catch (err) {
            visionError = String(err && err.message || err);
          }
        }
        if (mode === "vision") {
          return { ok: false, error: visionError || "图片理解失败", code: visionCode, engine: "vision" };
        }
      }
      const ocrLang = s.ocr && ["auto", "zh", "ja", "ko", "deva"].includes(s.ocr.lang) ? s.ocr.lang : "auto";
      let ocr;
      try {
        ocr = await native.callNative("ocrImage", { filePath: visionPath, lang: ocrLang }, 9e4);
      } catch (err) {
        ocr = { ok: false, error: String(err && err.message || err) };
      }
      const ocrText = ocr && ocr.ok ? String(ocr.text || "").trim() : "";
      if (ocrText) {
        return {
          ok: true,
          title,
          text: ocrText,
          engine: ocr.engine || "mlkit-zh",
          lang: ocr.lang || void 0,
          script: ocr.script || void 0,
          auto: !!ocr.auto,
          offline: true,
          chars: ocrText.length,
          blocks: ocr.blocks || void 0,
          lines: ocr.lines || void 0,
          normalized: !!(prep && prep.ok),
          width: prep && prep.ok ? prep.width : void 0,
          height: prep && prep.ok ? prep.height : void 0,
          fallbackFrom: visionError ? "vision" : void 0
        };
      }
      const ocrError = ocr && ocr.error || "没有识别到文字";
      const ocrEngineOnFail = ocr && ocr.engine || (ocrLang === "auto" ? "mlkit-multi" : "mlkit-" + ocrLang);
      if (mode === "system") {
        return { ok: false, error: ocrError, code: ocr && ocr.code || "OCR_FAILED", engine: ocrEngineOnFail };
      }
      return {
        ok: false,
        error: "视觉模型识别失败（" + (visionError || "未配置或调用失败") + "），本机 OCR 也未识别成功（" + ocrError + "）",
        code: "OCR_BOTH_FAILED",
        engine: "none"
      };
    },
    "files:transcribeAudio": async ({ filePath, language = "" } = {}) => {
      const fp = String(filePath || "").trim();
      if (!fp) return { ok: false, error: "缺少文件路径" };
      const AUDIO_MIME = {
        ".mp3": "audio/mpeg",
        ".m4a": "audio/mp4",
        ".mp4": "audio/mp4",
        ".wav": "audio/wav",
        ".webm": "audio/webm",
        ".ogg": "audio/ogg",
        ".opus": "audio/ogg",
        ".flac": "audio/flac",
        ".aac": "audio/aac",
        // 手机录音 / 通话录音常见格式（是否可转写取决于所选服务商是否支持该编码）
        ".amr": "audio/amr",
        ".3gp": "audio/3gpp",
        ".3gpp": "audio/3gpp",
        ".awb": "audio/amr-wb"
      };
      let st;
      try {
        st = fs.statSync(fp);
      } catch {
        return { ok: false, error: "音频文件不存在或无法读取" };
      }
      if (!st.isFile()) return { ok: false, error: "请选择音频文件" };
      const ext = path.extname(fp).toLowerCase();
      const mime = AUDIO_MIME[ext];
      if (!mime) return { ok: false, error: "暂不支持该音频格式：支持 MP3 / M4A / WAV / WebM / OGG / FLAC / AAC / OPUS / AMR / 3GP / AWB" };
      if (st.size > 25 * 1024 * 1024) return { ok: false, error: "音频超过 25 MB 上限，请压缩或分段后再试" };
      const settings = db.settings.get();
      const cfg = settings.transcribe || {};
      let provider = null;
      let providerName = "";
      let model = "";
      if (cfg.providerId) {
        const p = db.providers.find(cfg.providerId);
        if (p) {
          provider = { ...p, apiKey: decryptSecret(p.apiKeyEnc) };
          providerName = p.name;
          model = String(cfg.model || "whisper-1").trim() || "whisper-1";
        }
      }
      if (!provider) {
        for (const role of ["fast", "chat"]) {
          const sel = settings.modelRoles && settings.modelRoles[role];
          if (!sel || !sel.providerId) continue;
          const p = db.providers.find(sel.providerId);
          if (p && p.protocol !== "anthropic") {
            provider = { ...p, apiKey: decryptSecret(p.apiKeyEnc) };
            providerName = p.name;
            model = String(cfg.model || "whisper-1").trim() || "whisper-1";
            break;
          }
        }
      }
      if (!provider) {
        return { ok: false, error: "未配置语音转写服务商，请到「设置 → 语音转文字」选择支持 /audio/transcriptions 的服务商与模型" };
      }
      if (provider.protocol === "anthropic") {
        return { ok: false, error: "当前语音转写仅支持 OpenAI 兼容协议服务商（需提供 /audio/transcriptions 接口）" };
      }
      let buffer;
      try {
        buffer = fs.readFileSync(fp);
      } catch (err) {
        return { ok: false, error: "读取音频失败：" + String(err && err.message || err) };
      }
      try {
        const res = await transcribeAudio(provider, model, {
          buffer,
          filename: path.basename(fp),
          mime,
          language: String(language || "").trim().slice(0, 12),
          timeoutMs: 18e4
        });
        const text = String(res.text || "").trim();
        if (!text) return { ok: false, error: "转写结果为空，请检查音频内容或更换语音转写模型" };
        return { ok: true, title: prettyImportTitle(path.basename(fp).replace(/\.[^.]+$/, "")), text, chars: text.length, providerName, model };
      } catch (err) {
        return { ok: false, error: err.userMessage || err.message || String(err), code: err.code || null };
      }
    },
    // ---- 今日简报 / 对话 ----
    "brief:get": () => agent.getBrief(),
    "chat:list": () => db.listConversations(),
    "chat:load": ({ id } = {}) => db.getConversation(id),
    "chat:save": (convo) => {
      const meta = db.saveConversation(convo);
      send("data:changed", { entity: "chat" });
      return meta ? { ok: true, meta } : { ok: false, error: "保存失败" };
    },
    "chat:remove": ({ id } = {}) => {
      db.deleteConversation(id);
      send("data:changed", { entity: "chat" });
      return { ok: true };
    },
    "chat:stream": async ({ requestId, role = "chat", messages = [], maxTokens, temperature } = {}) => {
      const ac = new AbortController();
      pendingRequests.set(requestId, ac);
      let msgs = Array.isArray(messages) ? messages.slice() : [];
      try {
        if ((role || "chat") === "chat" && (!msgs.length || msgs[0].role !== "system")) {
          const lastUser = [...msgs].reverse().find((m) => m && m.role === "user");
          const q = lastUser ? String(lastUser.content || "") : "";
          msgs = [{ role: "system", content: agent.buildChatSystem(q) }, ...msgs];
        }
        const res = await agent.callRole(role || "chat", msgs, {
          stream: true,
          onDelta: (delta) => {
            try {
              send("llm:delta", { requestId, delta });
            } catch (e) {
            }
          },
          signal: ac.signal,
          maxTokens,
          temperature
        });
        return {
          ok: true,
          content: res.content,
          usage: res.usage || null,
          model: res.model,
          providerName: res.providerName
        };
      } catch (err) {
        return {
          ok: false,
          error: err.userMessage || err.message || String(err),
          aborted: err.status === -2 || err.code === "NO_PROVIDER",
          code: err.code || null
        };
      } finally {
        pendingRequests.delete(requestId);
      }
    },
    "chat:cancel": ({ requestId } = {}) => {
      const ac = pendingRequests.get(requestId);
      if (ac) {
        ac.abort();
        return { ok: true };
      }
      return { ok: false };
    },
    "agent:intent": async ({ text, mode } = {}) => {
      const res = await agent.runIntent(text, { mode });
      if (res.created && res.created.length || res.changed && res.changed.length) {
        send("data:changed", { entity: "intent" });
        scheduleAlarmSync();
      }
      return res;
    },
    "agent:executeOps": ({ ops = [] } = {}) => {
      const res = agent.executeOps(ops);
      if (res.deleted && res.deleted.length) {
        send("data:changed", { entity: "intent" });
        scheduleAlarmSync();
      }
      return res;
    },
    "agent:extractMemories": async ({ messages = [] } = {}) => {
      const res = await agent.extractMemories(messages);
      if (res.added && res.added.length) send("data:changed", { entity: "memories" });
      return res;
    },
    // ---- 全局搜索与本地资料问答 ----
    "search:query": async ({ query = "", type = "" } = {}) => {
      try {
        const sem = await semanticScoresForQuery(query);
        const res = searchLib.searchLibrary(db, query, { type, semanticScores: sem.scores });
        if (sem.note) res.semanticNote = sem.note;
        return res;
      } catch (err) {
        return { ok: false, error: String(err && err.message || err), query: String(query || ""), terms: [], total: 0, items: [], groups: [], semanticUsed: false };
      }
    },
    "search:ask": async ({ question = "" } = {}) => {
      try {
        const sem = await semanticScoresForQuery(question);
        const res = await agent.answerFromLibrary(question, { semanticScores: sem.scores });
        if (sem.note) res.semanticNote = sem.note;
        return res;
      } catch (err) {
        return { ok: false, error: String(err && err.message || err), code: err.code || null, sources: [] };
      }
    },
    // ---- 语义检索 ----
    "semantic:status": () => {
      try {
        const cfg = semanticConfig();
        const p = cfg.providerId ? db.providers.find(cfg.providerId) : null;
        const providerValid = !!p && p.protocol !== "anthropic";
        const st = semanticLib.statusOfIndex(db.dir, cfg.providerId, cfg.model);
        return {
          ok: true,
          enabled: !!(cfg.providerId && cfg.model && providerValid),
          configured: !!(cfg.providerId && cfg.model),
          providerId: cfg.providerId,
          providerName: p ? p.name : "",
          providerValid,
          model: cfg.model,
          threshold: cfg.threshold,
          index: st
        };
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    "semantic:rebuild": async () => {
      const cfg = semanticConfig();
      const provider = semanticResolvedProvider(cfg);
      if (!cfg.providerId || !cfg.model) return { ok: false, error: "请先在「设置 → 语义检索」选择服务商并填写嵌入模型" };
      if (!provider) return { ok: false, error: "语义检索服务商不可用：请选择 OpenAI 兼容协议服务商（需提供 /embeddings 接口）" };
      if (!provider.apiKey) return { ok: false, error: "所选服务商缺少 API Key，请先在「设置 → 模型接入」补充" };
      const records = searchLib.collectRecords(db);
      if (!records.length) return { ok: false, error: "本机暂无可建立索引的本地资料" };
      try {
        const stats = await semanticLib.buildIndex({
          dataDir: db.dir,
          records,
          providerId: cfg.providerId,
          model: cfg.model,
          embed: async (texts, { signal } = {}) => {
            const res = await embedTexts(provider, cfg.model, texts, { timeoutMs: 6e4, signal });
            return res.embeddings;
          },
          onProgress: (p) => {
            try {
              send("semantic:progress", p);
            } catch (e) {
            }
          }
        });
        semanticIndexCache = { dir: "", mtimeMs: 0, modelKey: "", index: null };
        try {
          send("data:changed", { entity: "semantic" });
        } catch (e) {
        }
        return { ...stats, ok: true };
      } catch (err) {
        return { ok: false, error: err && (err.userMessage || err.message) || String(err) };
      }
    },
    "semantic:clear": () => {
      const res = semanticLib.clearIndex(db.dir);
      semanticIndexCache = { dir: "", mtimeMs: 0, modelKey: "", index: null };
      return res;
    },
    // ---- Android 端：ML Kit 多语言 bundled 模型（中文+拉丁 / 日语 / 韩语 / 天城文），本机离线识别 ----
    "ocr:status": async () => ({
      ok: true,
      available: true,
      langs: ["zh-Hans", "en", "ja", "ko", "hi"],
      scripts: ["zh", "ja", "ko", "deva"],
      engines: ["mlkit-zh", "mlkit-ja", "mlkit-ko", "mlkit-deva"],
      displayLangs: "简体中文 / 英文 / 日语 / 韩语 / 天城文",
      engineLang: "multi",
      zh: true,
      ja: true,
      ko: true,
      deva: true,
      multi: true,
      engine: "mlkit-multi",
      offline: true,
      note: "ML Kit 多语言离线文字识别（简体中文、英文、日语、韩语、天城文 / 印地语等）"
    }),
    // ---- 稍后提醒 ----
    "reminders:list": () => db.snoozed.get(),
    "reminders:snooze": ({ kind, id, occKey, until } = {}) => {
      const untilNorm = T.normalizeDT(until);
      if (!untilNorm) return { ok: false, error: "请选择有效的提醒时间" };
      if (kind === "todo") {
        const t = db.todos.find(String(id || ""));
        if (!t) return { ok: false, error: "待办不存在" };
        if (t.done) return { ok: false, error: "已完成的待办不需要稍后提醒" };
        const key = `todo|${t.id}|${t.due || ""}`;
        const map = db.snoozed.get();
        map[key] = { until: untilNorm, at: (/* @__PURE__ */ new Date()).toISOString(), kind: "todo", id: t.id, title: t.title };
        db.snoozed.set(map);
        send("data:changed", { entity: "reminders" });
        scheduleAlarmSync();
        return { ok: true, key, until: untilNorm };
      }
      if (kind === "schedule") {
        const s = db.schedules.find(String(id || ""));
        if (!s) return { ok: false, error: "日程不存在" };
        const keyOcc = String(occKey || "").trim();
        if (!keyOcc || !keyOcc.startsWith(s.id + "|")) return { ok: false, error: "缺少日程发生实例" };
        const key = `schedule|${keyOcc}`;
        const map = db.snoozed.get();
        map[key] = { until: untilNorm, at: (/* @__PURE__ */ new Date()).toISOString(), kind: "schedule", id: s.id, occKey: keyOcc, title: s.title, tm: isTencentMeetingNote(s.note, s.title) };
        db.snoozed.set(map);
        send("data:changed", { entity: "reminders" });
        scheduleAlarmSync();
        return { ok: true, key, until: untilNorm };
      }
      return { ok: false, error: "不支持的提醒类型" };
    },
    // ---- 备份（JSON） ----
    "backup:export": async () => {
      const chats = {};
      for (const c of db.conversations.all()) {
        const detail = db.getConversation(c.id);
        if (detail) chats[c.id] = detail;
      }
      const data = {
        app: "阿秘",
        version: VERSION,
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        settings: db.settings.get(),
        providers: db.providers.all(),
        schedules: db.schedules.all(),
        todos: db.todos.all(),
        docs: db.docs.all(),
        meetings: db.meetings.all(),
        memories: db.memories.all(),
        contacts: db.contacts.all(),
        conversations: db.conversations.all(),
        chats,
        snoozed: db.snoozed.get()
      };
      const res = await saveBytesToUser({
        name: `阿秘备份-${T.fmtDate(/* @__PURE__ */ new Date())}.json`,
        mime: "application/json",
        bytes: import_buffer.Buffer.from(JSON.stringify(data, null, 2), "utf8")
      });
      if (!res.ok) return { ok: false, canceled: !!res.canceled };
      return { ok: true, filePath: res.name || res.uri, uri: res.uri };
    },
    "backup:import": async () => {
      const picked = await pickOneFile(["application/json", "text/plain", "application/octet-stream"]);
      if (!picked.ok) return { ok: false, canceled: true };
      try {
        const data = JSON.parse(fs.readFileSync(picked.filePath, "utf8"));
        if (data.settings) db.settings.replace(data.settings);
        if (Array.isArray(data.providers)) {
          const nowIso = (/* @__PURE__ */ new Date()).toISOString();
          const rekeyProviders = [];
          const sanitizedProviders = data.providers.map((p) => {
            const item = { ...p };
            if (item.apiKeyEnc) {
              let plain = "";
              try {
                plain = decryptSecret(item.apiKeyEnc);
              } catch (e) {
                plain = "";
              }
              if (!plain) {
                item.apiKeyEnc = "";
                item.lastTest = { ok: false, at: nowIso, message: "该备份来自其他设备（或重装前），API Key 无法在本机解密，请重新填写" };
                rekeyProviders.push(String(item.name || "未命名服务商"));
              }
            }
            return item;
          });
          db.providers.replace(sanitizedProviders);
          data.__rekeyProviders = rekeyProviders;
        }
        if (Array.isArray(data.schedules)) db.schedules.replace(data.schedules);
        if (Array.isArray(data.todos)) db.todos.replace(data.todos);
        if (Array.isArray(data.docs)) db.docs.replace(data.docs);
        if (Array.isArray(data.meetings)) db.meetings.replace(data.meetings);
        if (Array.isArray(data.memories)) db.memories.replace(data.memories);
        if (Array.isArray(data.contacts)) db.contacts.replace(data.contacts);
        if (data.snoozed && typeof data.snoozed === "object" && !Array.isArray(data.snoozed)) db.snoozed.set(data.snoozed);
        if (data.chats && typeof data.chats === "object") {
          for (const id of Object.keys(data.chats)) {
            const convo = data.chats[id];
            if (convo && convo.id) db.saveConversation(convo);
          }
        }
        semanticIndexCache = { dir: "", mtimeMs: 0, modelKey: "", index: null };
        send("data:changed", { entity: "settings" });
        send("data:changed", { entity: "chat" });
        scheduleAlarmSync();
        return { ok: true, rekeyProviders: Array.isArray(data.__rekeyProviders) ? data.__rekeyProviders : [] };
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    // ---- 桌面数据目录 / 窗口 / 重启等：Android 端明确不支持，返回可读提示 ----
    "dataDir:pick": () => ({ ok: false, error: "手机端数据保存在应用私有目录，不支持自定义数据目录；请用「备份 → 导出 / 导入」迁移数据" }),
    "dataDir:change": () => ({ ok: false, error: "手机端不支持更改数据目录，请使用备份导出 / 导入" }),
    "dataDir:resetDefault": () => ({ ok: false, error: "手机端始终使用应用私有目录，无需恢复默认" }),
    "dataDir:cleanupInfo": () => ({ ok: false, error: "手机端不提供桌面数据目录维护；缓存由系统管理" }),
    "dataDir:cleanBackups": () => ({ ok: false, error: "手机端不支持清理旧备份", removedBackups: [], removedOldCopies: [], skipped: [], errors: [], freedBytes: 0 }),
    "dataDir:cleanCache": () => ({ ok: false, error: "手机端不支持清理缓存", restart: false }),
    "app:relaunch": () => ({ ok: false, error: "手机端不支持自动重启，请手动重新打开阿秘" }),
    "app:openDataDir": () => ({ ok: false, error: "手机端数据位于应用私有目录，无法用文件管理器直接打开；请使用备份导出" }),
    "win:min": () => null,
    "win:max": () => null,
    "win:close": () => null,
    // ---- 导出 ----
    "export:save": async (payload = {}) => {
      try {
        return await exportDocument(payload || {});
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    "file:saveData": async (payload = {}) => {
      try {
        const ext = String(payload.ext || "txt").toLowerCase().replace(/[^a-z0-9]/g, "") || "txt";
        const defaultName = safeName(payload.defaultName || "阿秘导出");
        const raw = payload.data == null ? "" : String(payload.data);
        const bytes = payload.encoding === "base64" ? import_buffer.Buffer.from(raw, "base64") : import_buffer.Buffer.from(raw, "utf8");
        const res = await saveBytesToUser({ name: defaultName + "." + ext, mime: mimeForExt(ext), bytes });
        if (!res.ok) return { ok: false, canceled: !!res.canceled };
        return { ok: true, filePath: res.name || res.uri, uri: res.uri, bytes: bytes.length };
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    // ---- 思维导图 / 统计 / 报告 ----
    "mindmap:outline": async ({ title = "", text = "" } = {}) => {
      try {
        return await agent.generateOutline({ title, text });
      } catch (err) {
        return { ok: false, error: String(err && err.message || err), code: err && err.code || null };
      }
    },
    "stats:get": () => statsSvc.computeStats(/* @__PURE__ */ new Date()),
    "report:generate": async ({ period = "week" } = {}) => {
      const p = period === "month" ? "month" : "week";
      const digest = statsSvc.buildReportDigest(p, /* @__PURE__ */ new Date());
      try {
        const res = await agent.generateReport({ period: p, digest });
        return { ...res, period: p, digest };
      } catch (err) {
        return { ok: false, error: String(err && err.message || err), code: err && err.code || null, period: p, digest };
      }
    },
    // ---- 系统外壳 / 剪贴板 ----
    "shell:open": ({ url } = {}) => {
      const u = String(url || "");
      if (/^https?:\/\//i.test(u)) {
        try {
          window.AmiNative.openExternal(u);
        } catch (e) {
        }
      }
      return { ok: true };
    },
    "shell:openMailto": ({ url } = {}) => {
      const u = String(url || "");
      if (/^mailto:[^\s]+/i.test(u) && u.length <= 16e3) {
        try {
          window.AmiNative.openExternal(u);
        } catch (e) {
        }
        return { ok: true };
      }
      return { ok: false, error: "邮件链接格式不正确" };
    },
    "clipboard:write": ({ text } = {}) => {
      try {
        const ok = window.AmiNative.clipboardWrite(String(text == null ? "" : text));
        return { ok: !!ok };
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    // v1.7.0：读取剪贴板（仅用户在前台点击「从剪贴板识别」时调用；Android 10+ 由前台焦点保障）
    "clipboard:read": () => {
      try {
        if (!window.AmiNative || typeof window.AmiNative.clipboardRead !== "function") {
          return { ok: false, error: "当前环境不支持读取剪贴板" };
        }
        const raw = window.AmiNative.clipboardRead();
        let r = null;
        try {
          r = JSON.parse(String(raw == null ? "" : raw));
        } catch {
          return { ok: false, error: "读取剪贴板失败，请长按地点输入框手动粘贴" };
        }
        if (!r || !r.ok) return { ok: false, error: String(r && r.error || "读取剪贴板失败") };
        return { ok: true, text: String(r.text || "") };
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    },
    // v1.8.0：一键调起腾讯会议 App（仅用户点击邀请卡片「打开腾讯会议」时调用）
    "app:openTencentMeeting": () => {
      try {
        if (!window.AmiNative || typeof window.AmiNative.openTencentMeeting !== "function") {
          return { ok: false, error: "当前环境不支持打开腾讯会议 App" };
        }
        const raw = window.AmiNative.openTencentMeeting();
        let r = null;
        try {
          r = JSON.parse(String(raw == null ? "" : raw));
        } catch {
          return { ok: false, error: "打开腾讯会议失败，请手动打开腾讯会议 App" };
        }
        if (!r || !r.ok) {
          return { ok: false, error: String(r && r.error || "打开腾讯会议失败，请手动打开腾讯会议 App") };
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: String(err && err.message || err) };
      }
    }
  };
  async function invoke(channel, payload) {
    const fn = handlers[channel];
    if (typeof fn !== "function") {
      throw new Error("手机端暂未实现该操作：" + channel);
    }
    return await fn(payload);
  }
  window.ami = {
    invoke: function(channel, payload) {
      return invoke(channel, payload).catch((err) => {
        throw new Error(err && err.message || String(err));
      });
    },
    on: function(channel, cb) {
      if (typeof cb !== "function") return function() {
      };
      if (!listeners[channel]) listeners[channel] = [];
      listeners[channel].push(cb);
      return function() {
        const list = listeners[channel];
        if (!list) return;
        const i = list.indexOf(cb);
        if (i >= 0) list.splice(i, 1);
      };
    }
  };
  window.__amiNativeNavigate = function(page, quick) {
    send("navigate", { page: String(page || "today"), quick: quick ? String(quick) : "" });
  };
  window.__amiNativeAction = function(type, payloadJson) {
    try {
      let data = {};
      try {
        data = payloadJson ? JSON.parse(String(payloadJson)) : {};
      } catch (e) {
        data = {};
      }
      if (type === "todo_done") {
        const id = String(data.id || "");
        if (!id || !db) return;
        const t = db.todos.find(id);
        if (!t || t.done) return;
        const res = todoops.updateTodo(db, id, { done: true });
        if (res && res.item) {
          send("data:changed", { entity: "todos" });
          scheduleAlarmSync();
          try {
            native.callNative("refreshWidgets", {}, 5e3).catch(function() {
            });
          } catch (e) {
          }
        }
      }
    } catch (e) {
      console.error("[ami-backend] native action failed", e);
    }
  };
  window.amiMobileCall = native.callNative;
  function boot() {
    try {
      db = createDb(DATA_DIR);
      agent = createAgent({ db });
      statsSvc = createStats(db);
      scheduler = createScheduler({ db, getBrief: agent.getBrief, notify: function() {
      } });
      scheduler.start();
      syncNativeAlarmsNow();
      document.addEventListener("visibilitychange", function() {
        if (!document.hidden) scheduleAlarmSync();
      });
      window.addEventListener("focus", function() {
        scheduleAlarmSync();
      });
    } catch (e) {
      console.error("[ami-backend] boot failed", e);
      window.__amiBootError = String(e && e.message || e);
    }
  }
  if (document.readyState === "loading") boot();
  else boot();
})();
