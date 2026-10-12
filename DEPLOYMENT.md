# Kaviro deployment handover — 2026-09-11

- Live site: https://kavirotrading.com
- Host: 47.90.153.25, Alibaba Cloud Linux 3.
- Website: /var/www/kavirotrading/current, points to a versioned release.
- Nginx configuration: /etc/nginx/conf.d/kavirotrading.conf.
- Account service: /opt/kaviro/auth.py, systemd unit kaviro-auth, localhost:8091.
- Persistent accounts: /var/lib/kaviro/auth.sqlite; owned by kaviro, directory mode 0700. Do not overwrite this directory when deploying site updates.
- Passwords: PBKDF2-SHA256, individual random salts, 600000 iterations. Sessions: random tokens stored hashed in SQLite, Secure/HttpOnly/SameSite cookie, 14-day expiry.
- Local daily backups: /var/lib/kaviro/backups, kaviro-backup.timer. These backups are on the same server, not offsite.
- HTTPS: Let's Encrypt; certbot-renew.timer active; renewal dry run passed. Nginx reload deploy hook installed.
- Cloudflare: apex and www proxied; SSL Full (strict); HTTPS enforced; AI bots protection disabled and managed robots.txt disabled.
- Email Routing: support@kavirotrading.com forwards to verified morrisguidry04@gmail.com. Rule enabled.
- Brevo: domain verified/authenticated; both DKIM CNAMEs, verification TXT and DMARC verified; support sender created and active.
- SPF: one apex SPF record managed by Cloudflare. Brevo domain authentication returned spfError=false. Do not create duplicate SPF records.
- A test email from Brevo to support was logged delivered. Gmail inbox receipt and Gmail send-as authentication still need user-side confirmation.

Gmail Send mail as:
- Address: support@kavirotrading.com
- SMTP server: smtp-relay.brevo.com
- Port: 587, TLS
- Username: ba2a13001@smtp-brevo.com
- Password: a Brevo SMTP key from SMTP & API > SMTP. The API key is not an SMTP password.

Current scope:
- 70 existing catalog products, 140 local product images, 99 generated pages.
- Company information and domain updated. Sensitive personal identification and API credentials are not in the website.
- Removed invented reviews, comparisons, customer statistics and simulated success flows.
- Registration, login, session restoration and logout use the local account service.
- Checkout now collects contact/shipping details in page memory and moves to an on-site card-payment step. Card fields and Pay now are disabled until a payment provider is connected. No payment gateway, purchase processing, order-history system, password-reset or email-verification flow has been implemented.
- Contact form opens an email draft; it does not silently send messages. No newsletter collection is active.

Validation:
- npm run build passed; TypeScript and lint included.
- npm test: 83 passed.
- python -m unittest server/test_auth.py passed: registration, password checks, CSRF origin rejection, duplicate accounts, session revocation and persistence.
- Live API registered a test account, restored profile, revoked logout, and logged in after service restart.
- Browser verified account creation and reload persistence; product image loading and cart-to-checkout navigation.

Source changes are in the local workspace, not committed automatically. No credentials are stored in this document.

Final browser verification: login/logout passed; mobile account entry visible at 390px with no horizontal overflow. Deployment test accounts removed; local backup refreshed. All four services/timers active. Final release: 20260911-complete.

Checkout update: 20260911-checkout. Build passed; browser verified required fields, shipping-to-payment transition, return/edit preservation, disabled card/payment controls, zero checkout mailto links, and no horizontal overflow at 390px. No customer details are submitted by this preview flow.

Payment brand display restored: Visa, Mastercard, American Express and Discover in footer, checkout summary and payment step. Display-only while gateway is pending. Release: 20260911-payment-icons. Build passed.

Email migration 2026-09-20: Cloudflare destination verified and support rule updated to morrisguidry04@gmail.com. New Brevo account domain verified/authenticated and support sender active. SMTP relay enabled; username ba2a13001@smtp-brevo.com, smtp-relay.brevo.com:587 TLS. Gmail SMTP key/Send mail as configuration remains user-managed. No website or server configuration changed.
