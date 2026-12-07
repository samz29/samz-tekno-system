export interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: {
    readOnlyHint?: boolean;
  };
  execute: (
    args: Record<string, unknown>,
    client?: unknown
  ) => Promise<{
    content: Array<{ type: 'text'; text: string }>;
    isError?: boolean;
  }>;
}

export interface NavigatorModelContext {
  registerTool?: (tool: WebMcpToolDefinition) => void | Promise<void>;
  unregisterTool?: (name: string) => void | Promise<void>;
  provideContext?: (options: { tools: WebMcpToolDefinition[] }) => void | Promise<void>;
  clearContext?: () => void | Promise<void>;
}

declare module 'react' {
  interface FormHTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
    toolautosubmit?: string;
  }
  interface InputHTMLAttributes<T> {
    toolparamdescription?: string;
  }
  interface TextareaHTMLAttributes<T> {
    toolparamdescription?: string;
  }
}

const registeredContexts = new WeakSet<object>();

function buildPublicWebMcpTools(): WebMcpToolDefinition[] {
  return [
    {
      name: 'get_company_profile',
      description:
        'Retrieve official company profile, contact channels (email, phone, WhatsApp, address), vision, capabilities, and social profiles.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: async () => {
        const res = await fetch('/api/public/company-profile');
        const data = await res.json();
        return {
          content: [{ type: 'text', text: JSON.stringify(data.company || data) }],
          isError: !res.ok || !data?.ok,
        };
      },
    },
    {
      name: 'list_services',
      description:
        'List active corporate products and services offered by the company with unit pricing in IDR.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: async () => {
        const res = await fetch('/api/public/company-profile');
        const data = await res.json();
        return {
          content: [{ type: 'text', text: JSON.stringify(data.services || []) }],
          isError: !res.ok || !data?.ok,
        };
      },
    },
    {
      name: 'verify_document',
      description:
        'Verify the authenticity of an official PKWT employment contract, SK appointment decree, or BAST goods handover certificate using its verification code.',
      inputSchema: {
        type: 'object',
        properties: {
          code: {
            type: 'string',
            description: 'Official verification code or document number (e.g. FF-BAST-2026-...)',
          },
        },
        required: ['code'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: async (args) => {
        const code = String(args?.code || '').trim();
        if (!code) {
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({ ok: false, message: 'Verification code is required.' }),
              },
            ],
            isError: true,
          };
        }
        const res = await fetch(`/api/documents/verify/${encodeURIComponent(code)}`);
        const data = await res.json();
        return {
          content: [{ type: 'text', text: JSON.stringify(data) }],
          isError: !res.ok,
        };
      },
    },
    {
      name: 'submit_project_inquiry',
      description:
        'Submit a corporate project consultation inquiry or request for quotation to the company.',
      inputSchema: {
        type: 'object',
        properties: {
          fullName: { type: 'string', description: 'Sender full name' },
          companyName: { type: 'string', description: 'Sender organization or company name' },
          email: { type: 'string', description: 'Work email address' },
          phone: { type: 'string', description: 'Phone or WhatsApp number' },
          subject: { type: 'string', description: 'Inquiry topic or subject' },
          message: {
            type: 'string',
            description: 'Project scope, service requirements, and timeline (min 10 chars)',
          },
        },
        required: ['fullName', 'email', 'message'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false },
      execute: async (args) => {
        const res = await fetch('/api/public/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: String(args?.fullName || '').trim(),
            companyName: String(args?.companyName || '').trim(),
            email: String(args?.email || '').trim(),
            phone: String(args?.phone || '').trim(),
            subject: String(args?.subject || 'Permintaan Penawaran & Konsultasi').trim(),
            message: String(args?.message || '').trim(),
          }),
        });
        const data = await res.json();
        return {
          content: [{ type: 'text', text: JSON.stringify(data) }],
          isError: !res.ok || !data?.ok,
        };
      },
    },
  ];
}

export function registerWebMcpTools(): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & { modelContext?: NavigatorModelContext };
  const mc = nav.modelContext;
  if (!mc || typeof mc !== 'object') return;
  if (registeredContexts.has(mc)) return;

  const tools = buildPublicWebMcpTools();
  try {
    if (typeof mc.registerTool === 'function') {
      registeredContexts.add(mc);
      for (const tool of tools) {
        try {
          mc.registerTool(tool);
        } catch {
          // Ignore individual registration failure if tool already registered
        }
      }
      return;
    }

    if (typeof mc.provideContext === 'function') {
      registeredContexts.add(mc);
      mc.provideContext({ tools });
    }
  } catch {
    // Ignore restricted modelContext harness errors
  }
}

export function initWebMcpOnPageLoad(): void {
  registerWebMcpTools();
  if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', registerWebMcpTools, { once: true });
    window.addEventListener('load', registerWebMcpTools, { once: true });
  }
}
