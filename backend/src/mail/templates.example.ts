// NOT USED IN PRODUCTION
// Example of Option B: typed HTML tagged template literals.
// Each template is a typed function returning { subject, html, text }.
// Trade-off: type-safe data, supports HTML, but template name can't be stored
// as a plain string without a registry lookup.

type TemplateResult = { subject: string; html: string; text: string }

export const otpTemplate = (data: { code: string }): TemplateResult => ({
  subject: 'Your Traceable login code',
  html: `
    <p>Your login code is: <strong>${data.code}</strong></p>
    <p>It expires in 10 minutes.</p>
    <p>If you did not request this, ignore this email.</p>
  `,
  text: `Your login code is: ${data.code}\n\nIt expires in 10 minutes.\n\nIf you did not request this, ignore this email.`,
})

export const welcomeTemplate = (data: { email: string }): TemplateResult => ({
  subject: 'Welcome to Traceable',
  html: `<p>Hi ${data.email},</p><p>Your account is ready. Start tracking tasks at Traceable.</p>`,
  text: `Hi ${data.email},\n\nYour account is ready. Start tracking tasks at Traceable.`,
})
