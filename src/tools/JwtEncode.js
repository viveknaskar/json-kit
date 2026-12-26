/* ============================================
   JwtEncode.js — Sign JWTs with the Web Crypto API
   ============================================ */

import { copyToClipboard } from '../core/Utils.js'
import { parseJson, stringifyJson } from '../core/Json.js'

const EXPIRY_PRESETS = { '15m': 900, '1h': 3600, '1d': 86400, '7d': 604800 }

export function init() {
  const input    = document.getElementById('je-input')
  const output   = document.getElementById('je-output')
  const status   = document.getElementById('je-status')
  const algEl    = document.getElementById('je-alg')
  const expEl    = document.getElementById('je-exp')
  const keyEl    = document.getElementById('je-key')
  const keyLabel = document.getElementById('je-key-label')
  const b64El    = document.getElementById('je-key-b64')

  if (!input) return

  algEl.addEventListener('change', updateKeyField)
  updateKeyField()

  document.getElementById('je-btn').addEventListener('click', run)

  ;[input, keyEl].forEach(el => {
    el.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run()
    })
  })

  document.getElementById('je-clear').addEventListener('click', () => {
    input.value = ''
    keyEl.value = ''
    clearOutput()
    setStatus('', '')
  })

  document.getElementById('je-copy').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) copyToClipboard(text)
  })

  function updateKeyField() {
    const isSecret = algEl.value.startsWith('HS')
    keyLabel.textContent = isSecret ? 'Secret' : 'Private key (PKCS#8 PEM or JWK)'
    keyEl.placeholder = isSecret ? 'your-256-bit-secret' : '-----BEGIN PRIVATE KEY-----'
    b64El.parentElement.style.display = isSecret ? '' : 'none'
  }

  async function run() {
    const raw = input.value.trim()
    if (!raw) { setStatus('Enter a JSON payload to sign.', 'info'); return }

    let payload
    try {
      payload = parseJson(raw)
    } catch (e) {
      clearOutput()
      setStatus(`✕ Invalid payload JSON: ${e.message}`, 'error')
      return
    }

    try {
      const alg = algEl.value
      const ttl = EXPIRY_PRESETS[expEl.value]
      if (ttl && isPlainObject(payload)) {
        const now = Math.floor(Date.now() / 1000)
        payload = { ...payload, iat: now, exp: now + ttl }
      }

      // Pasted secrets often bring a trailing line break along
      const key = keyEl.value.replace(/[\r\n]+$/, '')
      const token = await signJwt(payload, key, { alg, secretIsBase64: b64El.checked })
      output.textContent = token
      output.className = 'output-area'
      output.dataset.raw = token
      setStatus(`✓ Signed with ${alg}`, 'success')
    } catch (e) {
      clearOutput()
      setStatus(`✕ ${e.message}`, 'error')
    }
  }

  function clearOutput() {
    output.textContent = ''
    output.className = 'output-area empty'
    output.dataset.raw = ''
  }

  function setStatus(msg, type) {
    status.textContent = msg
    status.className = `status-message${msg ? ' show ' + type : ''}`
  }
}

// ---- Core signer ----

const FAMILIES = {
  HS: bits => ({ key: { name: 'HMAC', hash: `SHA-${bits}` },              sign: { name: 'HMAC' } }),
  RS: bits => ({ key: { name: 'RSASSA-PKCS1-v1_5', hash: `SHA-${bits}` }, sign: { name: 'RSASSA-PKCS1-v1_5' } }),
  PS: bits => ({ key: { name: 'RSA-PSS', hash: `SHA-${bits}` },           sign: { name: 'RSA-PSS', saltLength: bits / 8 } }),
  ES: bits => ({ key: { name: 'ECDSA', namedCurve: `P-${bits}` },         sign: { name: 'ECDSA', hash: `SHA-${bits}` } }),
}

function algorithmFor(alg) {
  if (alg === 'EdDSA') return { key: { name: 'Ed25519' }, sign: { name: 'Ed25519' } }
  const m = /^(HS|RS|PS|ES)(256|384|512)$/.exec(alg)
  // ES512 uses the P-521 curve, which breaks the pattern above and is rarely used
  if (!m || alg === 'ES512') throw new Error(`Unsupported algorithm: ${alg}`)
  return FAMILIES[m[1]](Number(m[2]))
}

/**
 * Create a signed JWT.
 * @param {object} payload
 * @param {string} key  Shared secret for HS*, otherwise a PKCS#8 PEM or JWK private key
 * @param {{ alg?: string, secretIsBase64?: boolean }} [options]
 * @returns {Promise<string>}
 */
export async function signJwt(payload, key, { alg = 'HS256', secretIsBase64 = false } = {}) {
  if (!isPlainObject(payload)) throw new Error('Payload must be a JSON object')

  const algorithm = algorithmFor(alg)
  if (!key.trim()) throw new Error(alg.startsWith('HS') ? 'Enter a secret' : 'Enter a private key')

  const cryptoKey = alg.startsWith('HS')
    ? await importSecret(key, algorithm.key, secretIsBase64)
    : await importPrivateKey(key.trim(), algorithm.key, alg)

  const encode = obj => toBase64Url(new TextEncoder().encode(stringifyJson(obj)))
  const signingInput = `${encode({ alg, typ: 'JWT' })}.${encode(payload)}`
  const signature = await crypto.subtle.sign(algorithm.sign, cryptoKey, new TextEncoder().encode(signingInput))
  return `${signingInput}.${toBase64Url(new Uint8Array(signature))}`
}

function importSecret(secret, algorithm, isBase64) {
  let bytes
  try {
    bytes = isBase64 ? fromBase64(secret) : new TextEncoder().encode(secret)
  } catch {
    throw new Error('Secret is not valid Base64')
  }
  return crypto.subtle.importKey('raw', bytes, algorithm, false, ['sign'])
}

async function importPrivateKey(text, algorithm, alg) {
  if (/BEGIN (RSA|EC) PRIVATE KEY/.test(text)) {
    throw new Error('This key is in the older PKCS#1/SEC1 format. Convert it with: openssl pkcs8 -topk8 -nocrypt -in key.pem')
  }
  if (/BEGIN ENCRYPTED PRIVATE KEY/.test(text)) {
    throw new Error('Password-protected keys are not supported. Decrypt the key first')
  }

  try {
    if (text.startsWith('{')) {
      // Drop metadata that would make Web Crypto reject an otherwise usable key
      const { alg: _alg, use: _use, key_ops: _ops, ext: _ext, ...jwk } = JSON.parse(text)
      return await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['sign'])
    }
    const der = fromBase64(text.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, ''))
    return await crypto.subtle.importKey('pkcs8', der, algorithm, false, ['sign'])
  } catch (e) {
    if (e.name === 'NotSupportedError') throw new Error(`This browser does not support ${alg}`)
    throw new Error(`Could not read the private key. It must be a PKCS#8 PEM or JWK private key that matches ${alg}`)
  }
}

// ---- Helpers ----

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
}

function toBase64Url(bytes) {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Decode Base64 or Base64URL, ignoring whitespace. */
function fromBase64(str) {
  const base64 = str.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0))
}
