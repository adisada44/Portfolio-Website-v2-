const socialLinks = [
  {
    label: 'GitHub',
    icon: '/figma/homepage-2026-11/github.svg',
    href: 'https://github.com/adisada44',
  },
  {
    label: 'LinkedIn',
    icon: '/figma/homepage-2026-11/linkedin.svg',
    href: 'https://www.linkedin.com/in/aditya-sadashiv-907136222/',
  },
  {
    label: 'Compose an email in Gmail',
    icon: '/figma/homepage-2026-11/email.svg',
    href: 'https://mail.google.com/mail/?view=cm&fs=1&to=adisadashiv44%40gmail.com',
  },
  {
    label: 'Behance',
    icon: '/figma/homepage-2026-11/behance.svg',
    href: 'https://www.behance.net/adityasadashiv',
  },
];

export default function QuickLinks() {
  return (
    <footer className="workspace-footer" aria-label="Quick links">
      <div className="quick-links-row">
        <div className="footer-credit">
          <span>Made with</span>
          <span className="footer-tools">
            <img src="/figma/homepage-2026-11/figma.svg" width={10} height={16} alt="Figma" />
            <img src="/figma/homepage-2026-11/tool-two.png" width={16} height={16} alt="" />
            <img src="/figma/homepage-2026-11/tool-three.png" width={20} height={20} alt="Codex" />
          </span>
        </div>
        <nav className="flex items-center gap-6" aria-label="Social links">
          {socialLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={link.label}
              className="quick-link block size-[22px] text-copy"
            >
              <span
                aria-hidden="true"
                className="quick-link-glyph block size-full"
                style={{
                  mask: `url(${link.icon}) center / contain no-repeat`,
                  WebkitMask: `url(${link.icon}) center / contain no-repeat`,
                }}
              />
            </a>
          ))}
        </nav>

        <div className="footer-location">
          <img src="/figma/homepage-2026-11/cloud.svg" width={24} height={24} alt="" />
          <span>Mumbai, IN</span>
        </div>
      </div>
    </footer>
  );
}
