import { describe, it, expect } from 'vitest'
import { renderTemplate } from '../../src/mail/templates2'

describe('renderTemplate', () => {
  it('renders the otp template with code interpolated', () => {
    const { subject, text } = renderTemplate('otp', { code: '123456' })
    expect(subject).toBe('Your Traceable login code')
    expect(text).toContain('123456')
    expect(text).not.toContain('{{code}}')
  })

  it('renders the welcome template with email interpolated', () => {
    const { subject, text } = renderTemplate('welcome', { email: 'alice@example.com' })
    expect(subject).toBe('Welcome to Traceable')
    expect(text).toContain('alice@example.com')
    expect(text).not.toContain('{{email}}')
  })

  it('throws for an unknown template name', () => {
    expect(() => renderTemplate('unknown', {})).toThrow('Unknown email template: "unknown"')
  })

  it('leaves unresolved placeholders intact when data key is missing', () => {
    const { text } = renderTemplate('otp', {})
    expect(text).toContain('{{code}}')
  })
})
