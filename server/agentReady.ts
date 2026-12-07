import type express from 'express';
import { db, getSetting, type CompanyInternalConfig } from './db.ts';

export type PublicPageRoute =
  | '/'
  | '/tentang'
  | '/layanan'
  | '/kontak'
  | '/syarat-ketentuan'
  | '/kebijakan-privasi'
  | '/verifikasi'
  | '/portal';

export interface PublicServiceItem {
  id: string;
  name: string;
  description: string;
  unit: string;
  unitPrice: number;
}

export interface PublicCompanySnapshot {
  company: {
    name: string;
    email: string;
    phone: string;
    address: string;
    logoDataUrl: string;
    tagline: string;
    heroTitle: string;
    heroSubtitle: string;
    heroCtaLabel: string;
    aboutDescription: string;
    vision: string;
    foundedYear: string;
    city: string;
    pillars: Array<{ title: string; description: string }>;
    caseStudies: Array<{ sector: string; title: string; metric: string; detail: string }>;
    showServicesSection: boolean;
    showPortfolioSection: boolean;
    showVerifySection: boolean;
    showContactSection: boolean;
    footerNote: string;
    whatsappEnabled: boolean;
    whatsappNumber: string;
    whatsappLabel: string;
    whatsappDefaultMessage: string;
    socialLinks: string[];
  };
  services: PublicServiceItem[];
  highlights: {
    activeServicesCount: number;
    verifiedClientsCount: number;
    issuedDocumentsCount: number;
  };
  lastModifiedDate: string;
}

const DEFAULT_SOCIAL_LINKS = [
  'https://www.linkedin.com/company/samztekno',
  'https://www.instagram.com/samztekno',
  'https://github.com/samztekno',
];

const ROUTE_ALIAS_MAP: Record<string, PublicPageRoute> = {
  '/': '/',
  '/index.html': '/',
  '/tentang': '/tentang',
  '/about': '/tentang',
  '/layanan': '/layanan',
  '/services': '/layanan',
  '/kontak': '/kontak',
  '/contact': '/kontak',
  '/syarat-ketentuan': '/syarat-ketentuan',
  '/terms': '/syarat-ketentuan',
  '/terms-of-service': '/syarat-ketentuan',
  '/legal': '/syarat-ketentuan',
  '/kebijakan-privasi': '/kebijakan-privasi',
  '/privacy': '/kebijakan-privasi',
  '/verifikasi': '/verifikasi',
  '/verify': '/verifikasi',
  '/portal': '/portal',
};

const MARKDOWN_ALIAS_MAP: Record<string, PublicPageRoute> = {
  '/index.md': '/',
  '/tentang.md': '/tentang',
  '/about.md': '/tentang',
  '/layanan.md': '/layanan',
  '/services.md': '/layanan',
  '/kontak.md': '/kontak',
  '/contact.md': '/kontak',
  '/syarat-ketentuan.md': '/syarat-ketentuan',
  '/terms.md': '/syarat-ketentuan',
  '/legal.md': '/syarat-ketentuan',
  '/kebijakan-privasi.md': '/kebijakan-privasi',
  '/privacy.md': '/kebijakan-privasi',
  '/verifikasi.md': '/verifikasi',
  '/verify.md': '/verifikasi',
  '/portal.md': '/portal',
};

export function normalizePathname(rawPath: string): string {
  const clean = rawPath.split('?')[0].split('#')[0];
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean || '/';
}

export function resolvePublicRoute(rawPath: string): PublicPageRoute | null {
  const normalized = normalizePathname(rawPath).toLowerCase();
  return ROUTE_ALIAS_MAP[normalized] || null;
}

export function resolveMarkdownFileRoute(rawPath: string): PublicPageRoute | null {
  const normalized = normalizePathname(rawPath).toLowerCase();
  return MARKDOWN_ALIAS_MAP[normalized] || null;
}

export function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeSocialLinks(links?: unknown): string[] {
  if (!Array.isArray(links)) return DEFAULT_SOCIAL_LINKS;
  const valid = links
    .map((item) => sanitizeHttpUrl(String(item || '')))
    .filter((u): u is string => Boolean(u));
  return valid.length > 0 ? Array.from(new Set(valid)).slice(0, 10) : DEFAULT_SOCIAL_LINKS;
}

export function resolveSiteBaseUrl(req: express.Request): string {
  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim();
  const rawHost = forwardedHost || String(req.get('host') || '').trim();
  const safeHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : '';

  if (safeHost) {
    const isLocal =
      safeHost.startsWith('localhost') ||
      safeHost.startsWith('127.0.0.1') ||
      safeHost.startsWith('[::1]');
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const proto =
      forwardedProto === 'https' || forwardedProto === 'http'
        ? forwardedProto
        : isLocal
        ? 'http'
        : req.protocol || 'https';
    return `${proto}://${safeHost}`;
  }

  const appUrl = process.env.APP_URL;
  if (appUrl && !appUrl.includes('MY_APP_URL')) {
    return appUrl.replace(/\/$/, '');
  }

  return 'https://samztekno.my.id';
}

export function normalizeTelHref(phone: string): string {
  const cleaned = String(phone || '').replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('0')) return `+62${cleaned.slice(1)}`;
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

export function normalizeWaDigits(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

function formatIdrPlain(amount: number): string {
  return `Rp ${Math.round(amount || 0).toLocaleString('id-ID')}`;
}

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeJsonForHtmlScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function wantsMarkdown(req: express.Request): boolean {
  if (String(req.query?.format || '').toLowerCase() === 'markdown') {
    return true;
  }
  const accept = String(req.headers.accept || '').toLowerCase();
  if (!accept.includes('text/markdown') && !accept.includes('text/x-markdown')) {
    return false;
  }
  const mdMatch = /text\/(?:x-)?markdown(?:[^,]*?;\s*q=([0-9.]+))?/.exec(accept);
  const htmlMatch = /text\/html(?:[^,]*?;\s*q=([0-9.]+))?/.exec(accept);
  const mdQ = mdMatch ? (mdMatch[1] !== undefined ? Number(mdMatch[1]) : 1) : 0;
  const htmlQ = htmlMatch ? (htmlMatch[1] !== undefined ? Number(htmlMatch[1]) : 1) : 0;
  if (mdQ <= 0) return false;
  return mdQ >= htmlQ;
}

export function setDiscoveryHeaders(
  res: express.Response,
  routePath: PublicPageRoute,
  baseUrl: string
): void {
  const mdPath = routePath === '/' ? '/index.md' : `${routePath}.md`;
  res.setHeader(
    'Link',
    [
      `<${baseUrl}/llms.txt>; rel="alternate"; type="text/plain"; title="LLM Context"`,
      `<${baseUrl}${mdPath}>; rel="alternate"; type="text/markdown"`,
      `<${baseUrl}/sitemap.xml>; rel="sitemap"; type="application/xml"`,
      `<${baseUrl}/.well-known/mcp/server-card.json>; rel="describedby"; type="application/json"`,
    ].join(', ')
  );
  res.setHeader('Vary', 'Accept');
}

export function getPublicCompanySnapshot(): PublicCompanySnapshot {
  const rawCompany = getSetting<CompanyInternalConfig>('company');

  const activeProducts = (
    db
      .prepare(
        'SELECT id, name, description, unit, unit_price FROM products WHERE active = 1 ORDER BY name ASC LIMIT 12'
      )
      .all() as Array<Record<string, unknown>>
  ).map((row) => ({
    id: String(row.id || ''),
    name: String(row.name || ''),
    description: String(row.description || ''),
    unit: String(row.unit || 'Unit'),
    unitPrice: Number(row.unit_price || 0),
  }));

  const clientCount = (
    db.prepare('SELECT COUNT(*) as count FROM clients').get() as { count: number }
  ).count;
  const contractCount = (
    db
      .prepare("SELECT COUNT(*) as count FROM employee_contracts WHERE status = 'active'")
      .get() as { count: number }
  ).count;
  const handoverCount = (
    db
      .prepare("SELECT COUNT(*) as count FROM goods_handovers WHERE status != 'draft'")
      .get() as { count: number }
  ).count;
  const totalProductCount = (
    db.prepare('SELECT COUNT(*) as count FROM products WHERE active = 1').get() as {
      count: number;
    }
  ).count;

  const settingsRow = db
    .prepare("SELECT updated_at FROM settings WHERE key = 'company'")
    .get() as { updated_at?: string } | undefined;

  const defaultPillars = [
    {
      title: 'Sistem Penagihan & Rekonsiliasi Pembayaran',
      description:
        'Penerbitan faktur resmi, jadwal penagihan bulanan otomatis, serta pembayaran QRIS dan Virtual Account dengan pembaruan status transaksi secara langsung.',
    },
    {
      title: 'Administrasi SDM, Kontrak & BAST Berbarcode',
      description:
        'Pengelolaan kontrak PKWT, SK pengangkatan, penggajian PPh 21, dan Berita Acara Serah Terima Barang (BAST) yang seluruhnya dilengkapi verifikasi QR dan Code 128B.',
    },
  ];

  const defaultCaseStudies = [
    {
      sector: 'Logistik & Distribusi Nasional',
      title: 'Otomatisasi Penagihan & Rekonsiliasi Multi-Cabang',
      metric: '38% lebih cepat dalam rekonsiliasi bulanan',
      detail:
        'Menyatukan 140+ faktur langganan bulanan dengan kanal pembayaran Virtual Account dan notifikasi pelunasan otomatis.',
    },
    {
      sector: 'Ritel & Infrastruktur Perangkat',
      title: 'Digitalisasi Serah Terima Aset & Kontrak Karyawan',
      metric: '100% dokumen BAST & SK terverifikasi barcode',
      detail:
        'Setiap pengiriman perangkat dan surat pengangkatan tercatat dalam arsip resmi dengan kode verifikasi QR dan sidik jari SHA-256.',
    },
  ];

  const lastModRaw = settingsRow?.updated_at || new Date().toISOString();
  const lastModifiedDate = lastModRaw.slice(0, 10);

  return {
    company: {
      name: rawCompany?.name || 'PT Nusantara Digital Karya',
      email: rawCompany?.email || 'finance@nusantarakarya.co.id',
      phone: rawCompany?.phone || '+62 21 5082 4190',
      address:
        rawCompany?.address || 'Gedung Treasury Tower Lt. 18, SCBD Lot 28, Jakarta Selatan 12190',
      logoDataUrl: rawCompany?.logoDataUrl || '',
      tagline:
        rawCompany?.tagline ||
        'Solusi Infrastruktur Digital, Sistem Keuangan & Pengadaan Korporasi',
      heroTitle:
        rawCompany?.heroTitle ||
        'Mitra Strategis Infrastruktur Digital & Tata Kelola Bisnis Modern',
      heroSubtitle:
        rawCompany?.heroSubtitle ||
        'Kami merancang sistem cloud, integrasi pembayaran korporasi, serta penyediaan perangkat keras terkelola dengan standar dokumentasi resmi dan akuntabilitas penuh.',
      heroCtaLabel: rawCompany?.heroCtaLabel || 'Masuk Portal Karyawan',
      aboutDescription:
        rawCompany?.aboutDescription ||
        'Berdiri di kawasan bisnis SCBD Jakarta, kami membantu perusahaan skala menengah hingga enterprise menyatukan infrastruktur teknologi, kepatuhan administrasi, serta siklus penagihan dan serah terima aset dalam satu ekosistem terukur.',
      vision:
        rawCompany?.vision ||
        'Menjadi mitra teknologi dan operasional terpercaya bagi korporasi Indonesia melalui rekayasa sistem yang transparan, aman, dan berkelanjutan.',
      foundedYear: rawCompany?.foundedYear || '2019',
      city: rawCompany?.city || 'Jakarta Selatan',
      pillars:
        Array.isArray(rawCompany?.pillars) && rawCompany.pillars.length > 0
          ? rawCompany.pillars
          : defaultPillars,
      caseStudies:
        Array.isArray(rawCompany?.caseStudies) && rawCompany.caseStudies.length > 0
          ? rawCompany.caseStudies
          : defaultCaseStudies,
      showServicesSection: rawCompany?.showServicesSection !== false,
      showPortfolioSection: rawCompany?.showPortfolioSection !== false,
      showVerifySection: rawCompany?.showVerifySection !== false,
      showContactSection: rawCompany?.showContactSection !== false,
      footerNote: rawCompany?.footerNote || 'Portal Internal & Verifikasi Dokumen Resmi',
      whatsappEnabled: rawCompany?.whatsappEnabled !== false,
      whatsappNumber: rawCompany?.whatsappNumber ?? '+62 811 8842 2019',
      whatsappLabel: rawCompany?.whatsappLabel || 'Konsultasi WhatsApp',
      whatsappDefaultMessage:
        rawCompany?.whatsappDefaultMessage ||
        'Halo tim, saya ingin berkonsultasi mengenai layanan dan penawaran perusahaan.',
      socialLinks: sanitizeSocialLinks(rawCompany?.socialLinks),
    },
    services: activeProducts,
    highlights: {
      activeServicesCount: totalProductCount,
      verifiedClientsCount: clientCount,
      issuedDocumentsCount: contractCount + handoverCount,
    },
    lastModifiedDate,
  };
}

function getPageMetadata(
  routePath: PublicPageRoute,
  baseUrl: string,
  snap: PublicCompanySnapshot
): {
  title: string;
  description: string;
  canonicalUrl: string;
  markdownUrl: string;
  h1: string;
  breadcrumbName: string;
} {
  const c = snap.company;
  const canonicalUrl = routePath === '/' ? `${baseUrl}/` : `${baseUrl}${routePath}`;
  const markdownUrl = routePath === '/' ? `${baseUrl}/index.md` : `${baseUrl}${routePath}.md`;

  switch (routePath) {
    case '/tentang':
      return {
        title: `Tentang Perusahaan — ${c.name}`,
        description: `${c.aboutDescription.slice(0, 155)}`,
        canonicalUrl,
        markdownUrl,
        h1: `Tentang ${c.name}`,
        breadcrumbName: 'Tentang Kami',
      };
    case '/layanan':
      return {
        title: `Katalog Layanan & Solusi Korporasi — ${c.name}`,
        description: `Daftar layanan aktif, sistem penagihan otomatis, infrastruktur cloud, dan pengadaan perangkat resmi dari ${c.name}.`,
        canonicalUrl,
        markdownUrl,
        h1: `Layanan & Solusi Korporasi ${c.name}`,
        breadcrumbName: 'Layanan',
      };
    case '/kontak':
      return {
        title: `Hubungi Kami & Alamat Kantor — ${c.name}`,
        description: `Informasi kontak resmi, email (${c.email}), telepon (${c.phone}), WhatsApp konsultasi, dan alamat kantor ${c.name} di ${c.city}.`,
        canonicalUrl,
        markdownUrl,
        h1: `Hubungi ${c.name}`,
        breadcrumbName: 'Kontak',
      };
    case '/syarat-ketentuan':
      return {
        title: `Syarat & Ketentuan Layanan — ${c.name}`,
        description: `Ketentuan penggunaan layanan, penagihan elektronik, dokumen PKWT/SK/BAST berbarcode, dan hak kekayaan intelektual ${c.name}.`,
        canonicalUrl,
        markdownUrl,
        h1: `Syarat & Ketentuan — ${c.name}`,
        breadcrumbName: 'Syarat & Ketentuan',
      };
    case '/kebijakan-privasi':
      return {
        title: `Kebijakan Privasi & Perlindungan Data — ${c.name}`,
        description: `Kebijakan pengelolaan data pribadi, keamanan transaksi pembayaran, dan perlindungan data perusahaan sesuai regulasi Indonesia oleh ${c.name}.`,
        canonicalUrl,
        markdownUrl,
        h1: `Kebijakan Privasi — ${c.name}`,
        breadcrumbName: 'Kebijakan Privasi',
      };
    case '/verifikasi':
      return {
        title: `Verifikasi Keaslian Dokumen Resmi (PKWT, SK, BAST) — ${c.name}`,
        description: `Periksa keaslian kontrak kerja PKWT, Surat Keputusan Pengangkatan (SK), dan Bukti Serah Terima Barang (BAST) yang diterbitkan ${c.name}.`,
        canonicalUrl,
        markdownUrl,
        h1: `Verifikasi Dokumen Resmi ${c.name}`,
        breadcrumbName: 'Verifikasi Dokumen',
      };
    case '/portal':
      return {
        title: `Portal Internal & Dashboard — ${c.name}`,
        description: `Portal akses karyawan, keuangan, penagihan Midtrans, dan arsip dokumen BAST/HRD ${c.name}.`,
        canonicalUrl,
        markdownUrl,
        h1: `Portal Internal ${c.name}`,
        breadcrumbName: 'Portal Internal',
      };
    case '/':
    default:
      return {
        title: `${c.name} — ${c.tagline}`,
        description: `${c.heroSubtitle.slice(0, 158)}`,
        canonicalUrl: `${baseUrl}/`,
        markdownUrl: `${baseUrl}/index.md`,
        h1: c.heroTitle || c.name,
        breadcrumbName: 'Beranda',
      };
  }
}

export function buildJsonLdGraph(
  routePath: PublicPageRoute,
  baseUrl: string,
  snap: PublicCompanySnapshot
): Record<string, unknown> {
  const c = snap.company;
  const meta = getPageMetadata(routePath, baseUrl, snap);
  const tel = normalizeTelHref(c.phone);
  const logoUrl = `${baseUrl}/api/public/company-logo`;
  const orgId = `${baseUrl}/#organization`;
  const localBizId = `${baseUrl}/#localbusiness`;
  const websiteId = `${baseUrl}/#website`;

  const postalAddress = {
    '@type': 'PostalAddress',
    streetAddress: c.address,
    addressLocality: c.city || 'Jakarta Selatan',
    addressCountry: 'ID',
  };

  const contactPoint = {
    '@type': 'ContactPoint',
    telephone: tel || c.phone,
    email: c.email,
    contactType: 'customer service',
    areaServed: 'ID',
    availableLanguage: ['Indonesian', 'English'],
  };

  const breadcrumbItems =
    routePath === '/'
      ? [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Beranda',
            item: `${baseUrl}/`,
          },
        ]
      : [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Beranda',
            item: `${baseUrl}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: meta.breadcrumbName,
            item: meta.canonicalUrl,
          },
        ];

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: c.name,
      url: `${baseUrl}/`,
      logo: {
        '@type': 'ImageObject',
        url: logoUrl,
      },
      description: c.aboutDescription,
      slogan: c.tagline,
      foundingDate: c.foundedYear || '2019',
      email: c.email,
      telephone: tel || c.phone,
      address: postalAddress,
      contactPoint: [contactPoint],
      sameAs: c.socialLinks,
    },
    {
      '@type': 'LocalBusiness',
      '@id': localBizId,
      name: c.name,
      url: `${baseUrl}/`,
      image: logoUrl,
      description: c.tagline,
      email: c.email,
      telephone: tel || c.phone,
      priceRange: '$$',
      address: postalAddress,
      parentOrganization: { '@id': orgId },
      sameAs: c.socialLinks,
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      name: c.name,
      url: `${baseUrl}/`,
      inLanguage: 'id-ID',
      publisher: { '@id': orgId },
    },
    {
      '@type': 'WebPage',
      '@id': `${meta.canonicalUrl}#webpage`,
      url: meta.canonicalUrl,
      name: meta.title,
      description: meta.description,
      inLanguage: 'id-ID',
      isPartOf: { '@id': websiteId },
      about: { '@id': orgId },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: logoUrl,
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    },
  ];

  if (snap.services.length > 0) {
    graph.push({
      '@type': 'OfferCatalog',
      name: `Katalog Layanan ${c.name}`,
      url: `${baseUrl}/layanan`,
      itemListElement: snap.services.slice(0, 6).map((srv) => ({
        '@type': 'Service',
        name: srv.name,
        description: srv.description,
        provider: { '@id': orgId },
        offers: {
          '@type': 'Offer',
          price: srv.unitPrice,
          priceCurrency: 'IDR',
          url: `${baseUrl}/layanan`,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function renderSemanticBodyHtml(
  routePath: PublicPageRoute,
  baseUrl: string,
  snap: PublicCompanySnapshot
): string {
  const c = snap.company;
  const meta = getPageMetadata(routePath, baseUrl, snap);
  const telHref = normalizeTelHref(c.phone);
  const waDigits = normalizeWaDigits(c.whatsappNumber || c.phone);

  const navHtml = `<header>
  <p><a href="/">${escapeHtml(c.name)}</a> — ${escapeHtml(c.tagline)}</p>
  <nav aria-label="Navigasi Utama">
    <a href="/">Beranda</a> |
    <a href="/tentang">Tentang Kami</a> |
    <a href="/layanan">Layanan</a> |
    <a href="/verifikasi">Verifikasi Dokumen</a> |
    <a href="/kontak">Kontak</a>
  </nav>
</header>`;

  const footerHtml = `<footer>
  <p>${escapeHtml(c.name)} — ${escapeHtml(c.address)}</p>
  <p>Email: <a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a> | Telepon: <a href="tel:${escapeHtml(telHref)}">${escapeHtml(c.phone)}</a>${waDigits ? ` | <a href="https://wa.me/${escapeHtml(waDigits)}">WhatsApp Resmi</a>` : ''}</p>
  <p>
    <a href="/about">Tentang Kami (About)</a> |
    <a href="/layanan">Layanan</a> |
    <a href="/contact">Hubungi Kami (Contact)</a> |
    <a href="/terms">Syarat &amp; Ketentuan (Terms)</a> |
    <a href="/privacy">Kebijakan Privasi (Privacy)</a> |
    <a href="/verifikasi">Verifikasi Dokumen</a>
  </p>
  <p>Profil Resmi: ${c.socialLinks
    .map((url) => `<a href="${escapeHtml(url)}" rel="me noopener noreferrer">${escapeHtml(new URL(url).hostname)}</a>`)
    .join(' · ')}</p>
</footer>`;

  if (routePath === '/tentang') {
    return `${navHtml}
<main>
  <h1>${escapeHtml(meta.h1)}</h1>
  <p>${escapeHtml(c.aboutDescription)}</p>
  <section>
    <h2>Visi Perusahaan</h2>
    <p>${escapeHtml(c.vision)}</p>
    <p>Didirikan tahun ${escapeHtml(c.foundedYear)} di ${escapeHtml(c.city)}. Telah melayani ${snap.highlights.verifiedClientsCount}+ klien korporasi dengan ${snap.highlights.issuedDocumentsCount}+ arsip dokumen resmi terverifikasi.</p>
  </section>
  <section>
    <h2>Pilar Kapabilitas</h2>
    <ul>
      ${c.pillars.map((p) => `<li><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.description)}</p></li>`).join('\n      ')}
    </ul>
  </section>
</main>
${footerHtml}`;
  }

  if (routePath === '/layanan') {
    return `${navHtml}
<main>
  <h1>${escapeHtml(meta.h1)}</h1>
  <p>${escapeHtml(c.heroSubtitle)}</p>
  <section>
    <h2>Daftar Layanan &amp; Penawaran Aktif</h2>
    <ul>
      ${snap.services
        .map(
          (s) =>
            `<li><h3>${escapeHtml(s.name)}</h3><p>${escapeHtml(s.description)} — Estimasi: ${escapeHtml(formatIdrPlain(s.unitPrice))} / ${escapeHtml(s.unit)}</p></li>`
        )
        .join('\n      ')}
    </ul>
  </section>
  <section>
    <h2>Rekam Jejak Implementasi</h2>
    <ul>
      ${c.caseStudies
        .map(
          (cs) =>
            `<li><h3>${escapeHtml(cs.title)} (${escapeHtml(cs.sector)})</h3><p>${escapeHtml(cs.detail)} — Hasil: ${escapeHtml(cs.metric)}</p></li>`
        )
        .join('\n      ')}
    </ul>
  </section>
</main>
${footerHtml}`;
  }

  if (routePath === '/kontak') {
    return `${navHtml}
<main>
  <h1>${escapeHtml(meta.h1)}</h1>
  <p>Hubungi tim konsultan dan layanan pelanggan ${escapeHtml(c.name)} untuk permintaan penawaran proyek, demo sistem, maupun konfirmasi dokumen.</p>
  <section>
    <h2>Detail Kontak &amp; Alamat Kantor Pusat</h2>
    <address>
      <p><strong>Perusahaan:</strong> ${escapeHtml(c.name)}</p>
      <p><strong>Alamat:</strong> ${escapeHtml(c.address)}</p>
      <p><strong>Kota:</strong> ${escapeHtml(c.city)}</p>
      <p><strong>Email Resmi:</strong> <a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a></p>
      <p><strong>Telepon:</strong> <a href="tel:${escapeHtml(telHref)}">${escapeHtml(c.phone)}</a></p>
      ${waDigits ? `<p><strong>WhatsApp Konsultasi:</strong> <a href="https://wa.me/${escapeHtml(waDigits)}">${escapeHtml(c.whatsappNumber)}</a></p>` : ''}
    </address>
  </section>
</main>
${footerHtml}`;
  }

  if (routePath === '/syarat-ketentuan') {
    return `${navHtml}
<main>
  <h1>${escapeHtml(meta.h1)}</h1>
  <p>Ketentuan penggunaan situs web perusahaan, portal penagihan, dan sistem verifikasi dokumen resmi yang dikelola oleh ${escapeHtml(c.name)}.</p>
  <section>
    <h2>1. Ruang Lingkup Layanan</h2>
    <p>Seluruh layanan teknologi, sistem penagihan otomatis, serta pengadaan perangkat keras diatur berdasarkan kontrak kerja sama resmi atau Purchase Order yang disetujui para pihak.</p>
  </section>
  <section>
    <h2>2. Keabsahan Dokumen &amp; Pembayaran Elektronik</h2>
    <p>Faktur, Surat Keputusan (SK), Kontrak Kerja (PKWT), dan Berita Acara Serah Terima Barang (BAST) dilengkapi kode verifikasi digital unik yang dapat diperiksa pada halaman <a href="/verifikasi">Verifikasi Dokumen</a>.</p>
  </section>
  <section>
    <h2>3. Kontak Hukum &amp; Korespondensi</h2>
    <p>Pertanyaan terkait ketentuan layanan dapat dikirimkan ke <a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a> atau menghubungi <a href="tel:${escapeHtml(telHref)}">${escapeHtml(c.phone)}</a>.</p>
  </section>
</main>
${footerHtml}`;
  }

  if (routePath === '/kebijakan-privasi') {
    return `${navHtml}
<main>
  <h1>${escapeHtml(meta.h1)}</h1>
  <p>${escapeHtml(c.name)} berkomitmen menjaga kerahasiaan dan keamanan data pribadi klien, mitra, serta karyawan sesuai Undang-Undang Perlindungan Data Pribadi (UU PDP) yang berlaku di Indonesia.</p>
  <section>
    <h2>1. Data yang Dikumpulkan</h2>
    <p>Kami hanya memproses data identitas kontak bisnis, email kerja, nomor telepon, dan informasi administrasi yang relevan untuk penyediaan layanan, penerbitan faktur resmi, dan kepatuhan kontrak.</p>
  </section>
  <section>
    <h2>2. Keamanan &amp; Penyimpanan Data</h2>
    <p>Kredensial akun dan data sensitif dilindungi enkripsi serta kontrol akses berbasis peran (RBAC). Kami tidak menjual atau menyewakan data pribadi kepada pihak ketiga mana pun.</p>
  </section>
  <section>
    <h2>3. Permintaan Akses atau Penghapusan Data</h2>
    <p>Hubungi petugas perlindungan data kami melalui <a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a> atau halaman <a href="/kontak">Kontak</a>.</p>
  </section>
</main>
${footerHtml}`;
  }

  if (routePath === '/verifikasi') {
    return `${navHtml}
<main>
  <h1>${escapeHtml(meta.h1)}</h1>
  <p>Gunakan portal verifikasi resmi untuk memeriksa keaslian Kontrak Kerja (PKWT), Surat Keputusan Pengangkatan (SK), dan Berita Acara Serah Terima Barang (BAST) yang diterbitkan oleh ${escapeHtml(c.name)}.</p>
  <section>
    <h2>Cara Memverifikasi Dokumen</h2>
    <p>Pindai QR Code pada dokumen PDF resmi atau masukkan kode verifikasi (misalnya FF-BAST-... atau FF-SK-...) melalui antarmuka verifikasi publik atau endpoint API <code>/api/documents/verify/{kode}</code>.</p>
  </section>
</main>
${footerHtml}`;
  }

  // Homepage '/' (and '/portal')
  return `${navHtml}
<main>
  <section>
    <h1>${escapeHtml(meta.h1)}</h1>
    <p>${escapeHtml(c.heroSubtitle)}</p>
    <p>Berdiri sejak ${escapeHtml(c.foundedYear)} di ${escapeHtml(c.city)} — ${snap.highlights.activeServicesCount}+ layanan aktif, ${snap.highlights.verifiedClientsCount}+ klien korporasi terdaftar, dan ${snap.highlights.issuedDocumentsCount}+ dokumen resmi terverifikasi.</p>
  </section>
  <section>
    <h2>Tentang ${escapeHtml(c.name)}</h2>
    <p>${escapeHtml(c.aboutDescription)}</p>
    <p><strong>Visi:</strong> ${escapeHtml(c.vision)}</p>
    <ul>
      ${c.pillars.map((p) => `<li><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.description)}</p></li>`).join('\n      ')}
    </ul>
  </section>
  <section>
    <h2>Katalog Layanan Utama</h2>
    <ul>
      ${snap.services
        .slice(0, 6)
        .map(
          (s) =>
            `<li><h3>${escapeHtml(s.name)}</h3><p>${escapeHtml(s.description)} (${escapeHtml(formatIdrPlain(s.unitPrice))} / ${escapeHtml(s.unit)})</p></li>`
        )
        .join('\n      ')}
    </ul>
  </section>
  <section>
    <h2>Portofolio Implementasi</h2>
    <ul>
      ${c.caseStudies
        .map(
          (cs) =>
            `<li><h3>${escapeHtml(cs.title)}</h3><p>${escapeHtml(cs.sector)} — ${escapeHtml(cs.detail)} (${escapeHtml(cs.metric)})</p></li>`
        )
        .join('\n      ')}
    </ul>
  </section>
  <section>
    <h2>Verifikasi Dokumen &amp; Kontak Resmi</h2>
    <form method="GET" action="/verifikasi" toolname="verify_document" tooldescription="Verify authenticity of PKWT employment contract, SK appointment decree, or BAST handover document by code.">
      <label for="ssr-verify-code">Kode Verifikasi Dokumen</label>
      <input id="ssr-verify-code" type="text" name="verify" placeholder="FF-BAST-2026-..." />
      <button type="submit">Verifikasi Dokumen</button>
    </form>
    <address>
      <p>Alamat: ${escapeHtml(c.address)}</p>
      <p>Email: <a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a></p>
      <p>Telepon: <a href="tel:${escapeHtml(telHref)}">${escapeHtml(c.phone)}</a></p>
      ${waDigits ? `<p>WhatsApp: <a href="https://wa.me/${escapeHtml(waDigits)}">${escapeHtml(c.whatsappNumber)}</a></p>` : ''}
    </address>
  </section>
</main>
${footerHtml}`;
}

export function injectAgentReadyHtml(
  baseHtml: string,
  routePath: PublicPageRoute,
  baseUrl: string,
  snap: PublicCompanySnapshot
): string {
  const meta = getPageMetadata(routePath, baseUrl, snap);
  const jsonLd = buildJsonLdGraph(routePath, baseUrl, snap);

  const headInjections = [
    `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(snap.company.name)}" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<link rel="alternate" type="text/markdown" href="${escapeHtml(meta.markdownUrl)}" />`,
    `<link rel="alternate" type="text/plain" href="${escapeHtml(`${baseUrl}/llms.txt`)}" title="LLM Context" />`,
    `<script type="application/ld+json">${safeJsonForHtmlScript(jsonLd)}</script>`,
  ].join('\n    ');

  let html = baseHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace('</head>', `    ${headInjections}\n  </head>`);

  const semanticMarkup = renderSemanticBodyHtml(routePath, baseUrl, snap);
  html = html.replace(
    /<div\s+id="root"\s*>[\s\S]*?<\/div>/i,
    `<div id="root">\n${semanticMarkup}\n    </div>`
  );

  return html;
}

export function renderPageMarkdown(
  routePath: PublicPageRoute,
  baseUrl: string,
  snap: PublicCompanySnapshot
): string {
  const c = snap.company;
  const meta = getPageMetadata(routePath, baseUrl, snap);
  const telHref = normalizeTelHref(c.phone);
  const waDigits = normalizeWaDigits(c.whatsappNumber || c.phone);

  const footerMd = [
    '---',
    '',
    '## Navigasi & Legal',
    `- [Beranda](${baseUrl}/)`,
    `- [Tentang Kami / About](${baseUrl}/about)`,
    `- [Layanan & Harga](${baseUrl}/layanan)`,
    `- [Hubungi Kami / Contact](${baseUrl}/contact)`,
    `- [Syarat & Ketentuan / Terms](${baseUrl}/terms)`,
    `- [Kebijakan Privasi / Privacy](${baseUrl}/privacy)`,
    `- [Verifikasi Dokumen Resmi](${baseUrl}/verifikasi)`,
    `- [Ringkasan LLM (llms.txt)](${baseUrl}/llms.txt)`,
  ].join('\n');

  if (routePath === '/tentang') {
    return [
      `# ${meta.h1}`,
      '',
      `> ${c.tagline}`,
      '',
      c.aboutDescription,
      '',
      '## Visi Perusahaan',
      c.vision,
      '',
      `- Tahun Pendirian: ${c.foundedYear}`,
      `- Kota Kantor Pusat: ${c.city}`,
      `- Klien Terdaftar: ${snap.highlights.verifiedClientsCount}+`,
      '',
      '## Pilar Kapabilitas',
      ...c.pillars.map((p) => `- **${p.title}**: ${p.description}`),
      '',
      footerMd,
    ].join('\n');
  }

  if (routePath === '/layanan') {
    return [
      `# ${meta.h1}`,
      '',
      `> ${c.heroSubtitle}`,
      '',
      '## Katalog Layanan Aktif',
      ...snap.services.map(
        (s) => `- **${s.name}** (${formatIdrPlain(s.unitPrice)} / ${s.unit}): ${s.description}`
      ),
      '',
      '## Studi Kasus Portofolio',
      ...c.caseStudies.map(
        (cs) => `- **${cs.title}** (${cs.sector}): ${cs.detail} — *${cs.metric}*`
      ),
      '',
      footerMd,
    ].join('\n');
  }

  if (routePath === '/kontak') {
    return [
      `# ${meta.h1}`,
      '',
      `> Kontak resmi ${c.name} di ${c.city}.`,
      '',
      `- **Alamat Kantor Pusat**: ${c.address}`,
      `- **Email Resmi**: [${c.email}](mailto:${c.email})`,
      `- **Telepon**: [${c.phone}](tel:${telHref})`,
      ...(waDigits ? [`- **WhatsApp Konsultasi**: [${c.whatsappNumber}](https://wa.me/${waDigits})`] : []),
      `- **Formulir Konsultasi API**: \`POST ${baseUrl}/api/public/contact\``,
      '',
      '## Profil Eksternal',
      ...c.socialLinks.map((url) => `- ${url}`),
      '',
      footerMd,
    ].join('\n');
  }

  if (routePath === '/syarat-ketentuan') {
    return [
      `# ${meta.h1}`,
      '',
      `> Ketentuan penggunaan website, portal penagihan, dan verifikasi dokumen resmi ${c.name}.`,
      '',
      '## 1. Ruang Lingkup Layanan',
      'Seluruh layanan infrastruktur digital, penagihan elektronik, dan pengadaan perangkat keras diatur dalam perjanjian resmi atau Purchase Order yang disepakati bersama.',
      '',
      '## 2. Verifikasi Dokumen & Transaksi',
      `Setiap faktur, kontrak PKWT, SK Pengangkatan, dan BAST dapat diverifikasi keasliannya melalui [Portal Verifikasi Dokumen](${baseUrl}/verifikasi).`,
      '',
      '## 3. Kontak Legal',
      `Korespondensi resmi: [${c.email}](mailto:${c.email}) | [${c.phone}](tel:${telHref}).`,
      '',
      footerMd,
    ].join('\n');
  }

  if (routePath === '/kebijakan-privasi') {
    return [
      `# ${meta.h1}`,
      '',
      `> Komitmen perlindungan data pribadi oleh ${c.name} sesuai regulasi UU PDP Indonesia.`,
      '',
      '## 1. Data yang Diproses',
      'Data kontak bisnis, email kerja, nomor telepon, dan informasi administrasi hanya digunakan untuk pelaksanaan layanan, penagihan, dan verifikasi dokumen.',
      '',
      '## 2. Keamanan Data',
      'Akses portal dilindungi autentikasi terenkripsi dan kontrol akses berbasis peran (RBAC). Kami tidak memperjualbelikan data kepada pihak ketiga.',
      '',
      '## 3. Hubungi Petugas Privasi',
      `Email: [${c.email}](mailto:${c.email}) | Telepon: [${c.phone}](tel:${telHref}).`,
      '',
      footerMd,
    ].join('\n');
  }

  if (routePath === '/verifikasi') {
    return [
      `# ${meta.h1}`,
      '',
      `> Verifikasi keaslian Kontrak Kerja (PKWT), SK Pengangkatan, dan Bukti Serah Terima Barang (BAST) ${c.name}.`,
      '',
      `- Buka antarmuka verifikasi: ${baseUrl}/verifikasi`,
      `- Endpoint JSON API: \`GET ${baseUrl}/api/documents/verify/{kode}\``,
      '',
      footerMd,
    ].join('\n');
  }

  // Homepage '/'
  return [
    `# ${c.name} — ${meta.h1}`,
    '',
    `> ${c.tagline}. ${c.heroSubtitle}`,
    '',
    '## Profil Singkat',
    c.aboutDescription,
    '',
    `**Visi:** ${c.vision}`,
    '',
    `- **Didirikan:** ${c.foundedYear} (${c.city})`,
    `- **Layanan Aktif:** ${snap.highlights.activeServicesCount}+ modul`,
    `- **Klien Korporasi:** ${snap.highlights.verifiedClientsCount}+ perusahaan`,
    `- **Dokumen Resmi Terbit:** ${snap.highlights.issuedDocumentsCount}+ dokumen`,
    '',
    '## Pilar Kapabilitas',
    ...c.pillars.map((p, idx) => `${idx + 1}. **${p.title}**: ${p.description}`),
    '',
    '## Katalog Layanan',
    ...snap.services.slice(0, 6).map(
      (s) => `- **${s.name}** — ${formatIdrPlain(s.unitPrice)} / ${s.unit}: ${s.description}`
    ),
    '',
    '## Kontak Resmi',
    `- Alamat: ${c.address}`,
    `- Email: [${c.email}](mailto:${c.email})`,
    `- Telepon: [${c.phone}](tel:${telHref})`,
    ...(waDigits ? [`- WhatsApp: [${c.whatsappNumber}](https://wa.me/${waDigits})`] : []),
    '',
    footerMd,
  ].join('\n');
}

export function renderRobotsTxt(baseUrl: string): string {
  return [
    'User-agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=no',
    'Allow: /',
    'Allow: /tentang',
    'Allow: /about',
    'Allow: /layanan',
    'Allow: /kontak',
    'Allow: /contact',
    'Allow: /syarat-ketentuan',
    'Allow: /terms',
    'Allow: /kebijakan-privasi',
    'Allow: /privacy',
    'Allow: /verifikasi',
    'Allow: /llms.txt',
    'Allow: /.well-known/mcp/server-card.json',
    'Disallow: /api/',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');
}

export function renderSitemapXml(baseUrl: string, snap: PublicCompanySnapshot): string {
  const routes: Array<{ path: PublicPageRoute; changefreq: string; priority: string }> = [
    { path: '/', changefreq: 'weekly', priority: '1.0' },
    { path: '/tentang', changefreq: 'monthly', priority: '0.8' },
    { path: '/layanan', changefreq: 'weekly', priority: '0.9' },
    { path: '/kontak', changefreq: 'monthly', priority: '0.8' },
    { path: '/verifikasi', changefreq: 'weekly', priority: '0.8' },
    { path: '/syarat-ketentuan', changefreq: 'yearly', priority: '0.5' },
    { path: '/kebijakan-privasi', changefreq: 'yearly', priority: '0.5' },
  ];

  const entries = routes
    .map((r) => {
      const loc = r.path === '/' ? `${baseUrl}/` : `${baseUrl}${r.path}`;
      return [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${escapeXml(snap.lastModifiedDate)}</lastmod>`,
        `    <changefreq>${r.changefreq}</changefreq>`,
        `    <priority>${r.priority}</priority>`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
    '',
  ].join('\n');
}

export function renderLlmsTxt(baseUrl: string, snap: PublicCompanySnapshot): string {
  const c = snap.company;
  const telHref = normalizeTelHref(c.phone);

  return [
    `# ${c.name}`,
    '',
    `> ${c.tagline}. ${c.heroSubtitle}`,
    '',
    `${c.aboutDescription} Kontak resmi: email [${c.email}](mailto:${c.email}), telepon [${c.phone}](tel:${telHref}), alamat ${c.address}.`,
    '',
    '## Halaman Utama',
    `- [Beranda & Profil Perusahaan](${baseUrl}/): Ringkasan bisnis, pilar kapabilitas, portofolio implementasi, dan akses portal.`,
    `- [Tentang Perusahaan](${baseUrl}/tentang): Profil perusahaan, visi, tahun berdiri (${c.foundedYear}), dan lokasi (${c.city}).`,
    `- [Layanan & Penawaran](${baseUrl}/layanan): Daftar layanan infrastruktur digital, penagihan otomatis, dan pengadaan perangkat beserta estimasi tarif.`,
    `- [Kontak & Konsultasi](${baseUrl}/kontak): Alamat kantor pusat, email, telepon, WhatsApp, dan saluran konsultasi proyek.`,
    '',
    '## Layanan Aktif',
    ...snap.services.slice(0, 8).map(
      (s) =>
        `- [${s.name}](${baseUrl}/layanan): ${s.description} (${formatIdrPlain(s.unitPrice)} / ${s.unit}).`
    ),
    '',
    '## Legal & Verifikasi Dokumen',
    `- [Verifikasi Dokumen Resmi](${baseUrl}/verifikasi): Pengecekan keaslian kontrak PKWT, SK Pengangkatan, dan BAST berbarcode.`,
    `- [Syarat & Ketentuan](${baseUrl}/syarat-ketentuan): Ketentuan penggunaan layanan dan portal perusahaan.`,
    `- [Kebijakan Privasi](${baseUrl}/kebijakan-privasi): Kebijakan pengelolaan dan perlindungan data pribadi.`,
    '',
    '## Endpoint Terstruktur (Agent-Readable)',
    `- [Versi Markdown Beranda](${baseUrl}/index.md): Representasi Markdown berhemat token untuk halaman utama.`,
    `- [Sitemap XML](${baseUrl}/sitemap.xml): Peta seluruh halaman publik yang dapat diindeks.`,
    `- [MCP Server Card](${baseUrl}/.well-known/mcp/server-card.json): Metadata penemuan Model Context Protocol (SEP-1649).`,
    '',
  ].join('\n');
}

export function buildMcpServerCard(
  baseUrl: string,
  snap: PublicCompanySnapshot
): Record<string, unknown> {
  const c = snap.company;
  return {
    $schema: 'https://modelcontextprotocol.io/schemas/server-card/v1.json',
    name: 'samztekno-company-portal',
    version: '1.0.0',
    description: `${c.name} — ${c.tagline}`,
    endpoint: `${baseUrl}/api/mcp`,
    protocolVersion: '2025-03-26',
    serverInfo: {
      name: 'samztekno-company-portal',
      title: c.name,
      version: '1.0.0',
      description: `${c.name} — ${c.tagline}`,
      websiteUrl: `${baseUrl}/`,
    },
    transport: {
      type: 'streamable-http',
      endpoint: `${baseUrl}/api/mcp`,
    },
    authentication: {
      required: false,
      schemes: [],
    },
    capabilities: {
      tools: { listChanged: false },
      resources: { listChanged: false },
    },
    tools: [
      {
        name: 'get_company_profile',
        description:
          'Ambil profil perusahaan, kontak resmi, visi, pilar keunggulan, dan studi kasus.',
        inputSchema: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
      },
      {
        name: 'list_services',
        description: 'Ambil daftar layanan dan produk aktif beserta harga satuan dalam IDR.',
        inputSchema: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
      },
      {
        name: 'verify_document',
        description:
          'Verifikasi keaslian nomor atau kode barcode dokumen resmi PKWT, SK, atau BAST.',
        inputSchema: {
          type: 'object',
          properties: {
            code: {
              type: 'string',
              description: 'Kode verifikasi atau nomor surat resmi',
            },
          },
          required: ['code'],
        },
      },
    ],
    resources: [
      {
        uri: 'company://profile',
        name: 'Profil Perusahaan JSON',
        mimeType: 'application/json',
      },
      {
        uri: 'company://llms.txt',
        name: 'Ringkasan Perusahaan (llms.txt)',
        mimeType: 'text/plain',
      },
    ],
  };
}

export function handleMcpRpcRequest(
  req: express.Request,
  res: express.Response,
  baseUrl: string,
  snap: PublicCompanySnapshot
): void {
  const body = req.body as {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
  };

  if (!body || typeof body !== 'object' || !body.method) {
    res.status(400).json({
      jsonrpc: '2.0',
      id: body?.id ?? null,
      error: { code: -32600, message: 'Invalid JSON-RPC request' },
    });
    return;
  }

  const rpcId = body.id ?? null;

  switch (body.method) {
    case 'initialize':
      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        result: {
          protocolVersion: '2025-03-26',
          capabilities: {
            tools: { listChanged: false },
            resources: { listChanged: false },
          },
          serverInfo: {
            name: 'samztekno-company-portal',
            title: snap.company.name,
            version: '1.0.0',
          },
        },
      });
      return;

    case 'notifications/initialized':
      res.status(204).end();
      return;

    case 'ping':
      res.json({ jsonrpc: '2.0', id: rpcId, result: {} });
      return;

    case 'tools/list':
      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        result: {
          tools: (buildMcpServerCard(baseUrl, snap).tools as unknown[]) || [],
        },
      });
      return;

    case 'tools/call': {
      const toolName = String(body.params?.name || '');
      const args = (body.params?.arguments || {}) as Record<string, unknown>;

      if (toolName === 'get_company_profile') {
        const publicCompany = {
          name: snap.company.name,
          tagline: snap.company.tagline,
          email: snap.company.email,
          phone: snap.company.phone,
          address: snap.company.address,
          city: snap.company.city,
          foundedYear: snap.company.foundedYear,
          vision: snap.company.vision,
          aboutDescription: snap.company.aboutDescription,
          pillars: snap.company.pillars,
          caseStudies: snap.company.caseStudies,
          sameAs: snap.company.socialLinks,
          websiteUrl: `${baseUrl}/`,
        };
        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          result: {
            content: [{ type: 'text', text: JSON.stringify(publicCompany, null, 2) }],
          },
        });
        return;
      }

      if (toolName === 'list_services') {
        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          result: {
            content: [{ type: 'text', text: JSON.stringify(snap.services, null, 2) }],
          },
        });
        return;
      }

      if (toolName === 'verify_document') {
        const code = String(args.code || '').trim();
        if (!code) {
          res.json({
            jsonrpc: '2.0',
            id: rpcId,
            result: {
              isError: true,
              content: [{ type: 'text', text: 'Parameter code wajib diisi.' }],
            },
          });
          return;
        }
        const contractRow = db
          .prepare(
            `SELECT contract_number, contract_type, status, signed_date
             FROM employee_contracts
             WHERE UPPER(verification_code) = UPPER(?) OR UPPER(contract_number) = UPPER(?)`
          )
          .get(code, code) as Record<string, unknown> | undefined;

        const handoverRow = contractRow
          ? undefined
          : (db
              .prepare(
                `SELECT handover_number, handover_type, status, handover_date
                 FROM goods_handovers
                 WHERE UPPER(verification_code) = UPPER(?) OR UPPER(handover_number) = UPPER(?)`
              )
              .get(code, code) as Record<string, unknown> | undefined);

        const found = contractRow
          ? {
              valid: true,
              documentKind: 'contract',
              documentNumber: String(contractRow.contract_number || ''),
              documentType: String(contractRow.contract_type || ''),
              status: String(contractRow.status || ''),
              date: String(contractRow.signed_date || ''),
            }
          : handoverRow
          ? {
              valid: true,
              documentKind: 'handover',
              documentNumber: String(handoverRow.handover_number || ''),
              documentType: String(handoverRow.handover_type || ''),
              status: String(handoverRow.status || ''),
              date: String(handoverRow.handover_date || ''),
            }
          : { valid: false, message: 'Dokumen tidak ditemukan dalam arsip resmi.' };

        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          result: {
            content: [{ type: 'text', text: JSON.stringify(found, null, 2) }],
          },
        });
        return;
      }

      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      });
      return;
    }

    case 'resources/list':
      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        result: {
          resources: (buildMcpServerCard(baseUrl, snap).resources as unknown[]) || [],
        },
      });
      return;

    case 'resources/read': {
      const uri = String(body.params?.uri || '');
      if (uri === 'company://profile') {
        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          result: {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(
                  {
                    company: {
                      name: snap.company.name,
                      tagline: snap.company.tagline,
                      email: snap.company.email,
                      phone: snap.company.phone,
                      address: snap.company.address,
                      sameAs: snap.company.socialLinks,
                    },
                    services: snap.services,
                  },
                  null,
                  2
                ),
              },
            ],
          },
        });
        return;
      }
      if (uri === 'company://llms.txt') {
        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          result: {
            contents: [
              {
                uri,
                mimeType: 'text/plain',
                text: renderLlmsTxt(baseUrl, snap),
              },
            ],
          },
        });
        return;
      }
      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        error: { code: -32602, message: `Resource not found: ${uri}` },
      });
      return;
    }

    default:
      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        error: { code: -32601, message: `Method not found: ${body.method}` },
      });
  }
}

export function renderNotFoundResponse(
  req: express.Request,
  res: express.Response,
  baseUrl: string,
  snap: PublicCompanySnapshot
): void {
  const c = snap.company;
  res.setHeader('Vary', 'Accept');
  res.setHeader('Cache-Control', 'no-store');

  if (wantsMarkdown(req)) {
    res.status(404).type('text/markdown; charset=utf-8').send(
      [
        `# 404 — Halaman Tidak Ditemukan`,
        '',
        `Alamat \`${req.path}\` tidak tersedia pada ${c.name}.`,
        '',
        `- [Kembali ke Beranda](${baseUrl}/)`,
        `- [Tentang Perusahaan](${baseUrl}/tentang)`,
        `- [Layanan](${baseUrl}/layanan)`,
        `- [Kontak](${baseUrl}/kontak)`,
      ].join('\n')
    );
    return;
  }

  res.status(404).type('text/html; charset=utf-8').send(`<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex" />
  <title>404 — Halaman Tidak Ditemukan | ${escapeHtml(c.name)}</title>
</head>
<body style="font-family:system-ui,sans-serif;background:#09090b;color:#f4f4f5;margin:0;padding:48px 20px;line-height:1.6;">
  <main style="max-width:640px;margin:0 auto;">
    <h1 style="color:#e5c158;margin:0 0 12px;">404 — Halaman Tidak Ditemukan</h1>
    <p>Halaman <code>${escapeHtml(req.path)}</code> tidak tersedia atau telah dipindahkan.</p>
    <p>
      <a href="/" style="color:#e5c158;">Beranda</a> ·
      <a href="/tentang" style="color:#e5c158;">Tentang Kami</a> ·
      <a href="/layanan" style="color:#e5c158;">Layanan</a> ·
      <a href="/kontak" style="color:#e5c158;">Kontak</a>
    </p>
  </main>
</body>
</html>`);
}
