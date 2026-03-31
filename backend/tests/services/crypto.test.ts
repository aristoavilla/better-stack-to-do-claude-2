import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword } from '../../src/utils/crypto'

describe('crypto utils', () => {
  it('hashes a password to a non-empty string', async () => {
    const hash = await hashPassword('secret123')
    expect(hash).toBeTruthy()
    expect(hash).not.toBe('secret123')
  })

  it('verifies the correct password', async () => {
    const hash = await hashPassword('correct-password')
    const result = await verifyPassword('correct-password', hash)
    expect(result).toBe(true)
  })

  it('rejects the wrong password', async () => {
    const hash = await hashPassword('correct-password')
    const result = await verifyPassword('wrong-password', hash)
    expect(result).toBe(false)
  })

  it('produces different hashes for the same password', async () => {
    const hash1 = await hashPassword('same')
    const hash2 = await hashPassword('same')
    expect(hash1).not.toBe(hash2)
  })
})
