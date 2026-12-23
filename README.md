# HVAC WORLD — deploy-ready marketplace starter

## Included
- Responsive public HVAC website and category directory
- Customer enquiry form stored server-side
- Supplier registration form
- Supplier product listing submission (pending owner approval)
- Public catalogue showing owner-approved supplier prices and last-updated date
- Private owner login/dashboard: view enquiries, suppliers, products and payment orders; approve supplier listings; publish prices
- Razorpay order creation and server-side payment-signature verification
- Helmet, rate limiting, bcrypt password hashing, secure production session cookies

## Run locally
Requires Node.js 18+.

```bash
npm install
```
Set environment variables (copy `.env.example` to `.env`, then fill in your own secrets). Do not share or commit `.env`.

PowerShell example:
```powershell
$env:OWNER_USERNAME="owner"
$env:OWNER_PASSWORD="choose-a-long-unique-password"
$env:SESSION_SECRET="a-different-random-secret-at-least-32-characters"
$env:NODE_ENV="development"
npm start
```
Open http://localhost:3000 and owner panel at http://localhost:3000/owner.html.

## Public deployment (account owner must perform/authorize)
This project includes `render.yaml` for a Render deployment. Sign in to your hosting provider, create a new Blueprint from this project repository, and set the environment variables. The persistent disk is important because this starter stores records in `data/submissions.json`. A free hosting tier may not support persistent storage and may sleep; don't use ephemeral storage for real orders.

To use your own domain, buy/register it through a registrar, then add it in your hosting provider's Custom Domains settings and update the DNS records exactly as the host instructs. HTTPS should be enabled before accepting customer information or payments.

## Razorpay payments
1. Register/verify the business with Razorpay and complete its KYC/activation requirements.
2. In Razorpay dashboard, create API keys. Use Test keys first.
3. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in host environment settings. Never place the secret in browser code or commit it.
4. Test order creation and payment verification in test mode. Switch to live keys only after the merchant account is approved and the complete checkout flow is tested.

Payment integration is implemented, but it will deliberately report that payments are not activated until valid keys are supplied. A live key cannot be created by this code or by ChatGPT. Configure refunds, tax invoices, shipping, dispute handling and webhook reconciliation before taking real orders.

## Supplier prices and product data
Supplier-submitted listings remain pending until owner approval. Published prices are supplier-entered asking prices, not an external real-time market feed. Verify stock, GST, shipping and price validity with each supplier. The owner can publish products/prices from the dashboard.

## Before a real commercial launch
- Replace the JSON file store with managed PostgreSQL for multi-user production; configure automated backups.
- Add privacy policy, terms, refund/shipping policy, GST/business details and customer support contact.
- Add email/SMS verification, CAPTCHA, audit logs, stronger admin access controls and payment webhooks.
- Verify all suppliers and product claims. Don't advertise unverified inventory as guaranteed stock.
- Review Indian consumer, tax, data-protection and payment-provider requirements with qualified professionals.

## Important: deployment status
This archive is source code/configuration. It is not itself a public website URL. Hosting account access, domain registration/DNS, business KYC and live payment credentials must be supplied and approved by the owner. No domain or payment credentials are embedded in this project.
