type Template = { subject: string; text: string }

const registry: Record<string, Template> = {
  otp: {
    subject: 'Your Traceable login code',
    text: 'Your login code is: {{code}}\n\nIt expires in 10 minutes.\n\nIf you did not request this, ignore this email.',
  },
  welcome: {
    subject: 'Welcome to Traceable',
    text: 'Hi {{email}},\n\nYour account is ready. Start tracking tasks at Traceable.',
  },
}

function interpolate(str: string, data: Record<string, string>): string {
  return str.replace(/\{\{(\w+)\}\}/g, (_, key) => data[key] ?? `{{${key}}}`)
}

export function renderTemplate(name: string, data: Record<string, string>): Template {
  const template = registry[name]
  if (!template) throw new Error(`Unknown email template: "${name}"`)
  return {
    subject: interpolate(template.subject, data),
    text: interpolate(template.text, data),
  }
}
