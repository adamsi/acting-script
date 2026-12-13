# Payment Infrastructure for an Israeli Solo SaaS Founder (Stripe & Alternatives, late 2026)

Research date: 2026-12-13. All statuses reflect sources checked July–December 2026 unless noted.

## Is Israel a Stripe-supported country in 2026?

### Takeaway
No. As of December 2026, Israel is not on Stripe's official supported-countries list — not even in "preview"/invite status (which exists for India and Indonesia). Stripe has an Israel sales office and is hiring locally, but Israeli-registered businesses cannot open a Stripe account, and Stripe is not connected to the Israeli clearing system.

### Cited Findings
- Stripe's official global availability page (fetched 2026-12-13) lists ~44 standard sign-up countries plus an "extended network" (via Paystack: Côte d'Ivoire, Ghana, Kenya, Nigeria, South Africa) and two "preview" countries (India, Indonesia). Israel appears nowhere on the page — not as supported, preview, invite-only, or "coming soon" — [Stripe Global](https://stripe.com/global)
- An Israeli CPA guide (updated Aug 2026, checked list July 2026) states Stripe "does not support businesses registered in Israel"; an Israeli osek (sole proprietor) or company cannot open a Stripe account, and Stripe has made no official announcement about supporting Israeli businesses — [Adir CPA: Stripe in Israel 2026](https://adircpa.com/en/guides/stripe-israel-tax)
- A third-party country tracker (checked 2026-10-30, data re-checked 2026-11-08) confirms "Israel does not appear on Stripe's global availability page"; Stripe's nearest supported countries are Cyprus, Greece, and the UAE — [FounderPayouts: Israel](https://founderpayouts.com/country/israel/)
- Stripe launched Israel operations in 2022 — sales and support only, no R&D, and reporting at the time noted "Stripe is not connected to the Israeli financial system, and it is not possible to clear payments via the company to an Israeli bank account" — [Calcalist Tech](https://www.calcalistech.com/articles/0,7340,L-3926338,00.html); [PYMNTS](https://www.pymnts.com/digital-payments/2022/us-fintech-stripe-preps-for-roll-out-in-israel/)
- Globes reported Stripe has "never submitted an official request for a clearing license" from the Bank of Israel, only preliminary talks; the same article notes Israelis could use Stripe Atlas to set up a Delaware company with a US bank account — [Globes](https://en.globes.co.il/en/article-1001381078)
- Stripe is still actively hiring in Israel in 2025–2026 (Country Manager, Account Executive roles), describing Israel as "a strategically important market... with significant opportunities for long-term growth" — [Stripe Careers: Country Manager, Israel](https://stripe.com/careers/listing/country-manager/8267857); [Stripe Careers: AE Funded Startups Israel](https://stripe.com/careers/listing/account-executive-funded-startups-israel/8121421)
- Stripe publishes its own "Payments in Israel" market guide (localized in many languages), describing the Israeli payments landscape rather than announcing account availability — [Stripe: Payments in Israel](https://stripe.com/resources/more/payments-in-israel)
- "Payout-only" nuance: Bandcamp's help page lists Israel (IL) among countries supported for Stripe *payout* accounts (Stripe Connect recipient/Express accounts), which is distinct from opening a Stripe merchant account — [Bandcamp Help](https://get.bandcamp.help/hc/en-us/articles/32854280223511-Which-countries-are-supported-by-Stripe-payments); Polar likewise pays Israeli sellers out via Stripe Connect Express — [FounderPayouts: Israel](https://founderpayouts.com/country/israel/)

### Inferences
- Stripe's Israel office and hiring suggest eventual market entry, but as of late 2026 there is no sign-up path, no announced preview program, and no Bank of Israel clearing license application on record — any "Stripe is coming to Israel" claim is still speculative.
- Stripe Connect payouts reaching Israeli recipients means platforms built *on* Stripe (e.g., Polar, marketplaces) can pay Israelis, even though Israelis can't be Stripe merchants themselves. This is the loophole several MoR-style platforms use.
- Using a borrowed foreign address/Wise/friend-abroad setup to open Stripe is a terms-of-service violation ("false declaration") with documented account freezes and months-long stuck balances (per the Adir CPA guide) — not a viable path.

### Gaps
- Whether Stripe plans an Israel "preview"/invite program (as it did for India) — no source found; Stripe has announced nothing.
- Exact timeline for any Israeli clearing license — unconfirmed; Globes reporting indicates no formal application.

## Workarounds: Stripe Atlas (US entity), Payoneer, Merchant of Record (Paddle, Lemon Squeezy, FastSpring)

### Takeaway
The standard 2026 advice for Israeli SaaS founders is: use a merchant of record (Paddle is the main survivor) as the default, and only consider a Delaware LLC + Stripe once revenue justifies the ~2–2.5% fee gap against thousands of dollars/year in US-entity overhead. Lemon Squeezy is shutting down (March 31, 2027) and its Stripe-based successor does NOT support Israel, so it must be ruled out entirely.

### Cited Findings
- **Stripe Atlas / Delaware LLC**: Atlas historically did not form US LLCs for non-US residents in all cases (Indie Hackers reports conflict — some incorporated from abroad with months-long EIN delays); starting Jan 2025, Atlas lets founders accept payments immediately after incorporation instead of waiting up to ~5 months for an EIN — [Indie Hackers thread](https://www.indiehackers.com/post/how-was-your-experience-using-stripe-atlas-8c75794a7f); [Stripe Atlas 2025 year in review](https://stripe.com/blog/stripe-atlas-startups-in-2025-year-in-review)
- US-entity running costs for an Israeli resident: "thousands of dollars a year" (formation, registered agent, Delaware Franchise Tax, US accounting, IRS Form 5472, double bookkeeping); LLC income remains taxable in Israel (the LLC adds a reporting layer, it does not replace Israeli reporting) — [Adir CPA](https://adircpa.com/en/guides/stripe-israel-tax)
- Break-even math (Stripe ~2.9% + 30¢ vs Paddle ~5% + 50¢, a ~2–2.5% of turnover gap): at $10k/mo MRR the gap is ~$200–250/mo (stay with MoR); at $20k/mo ~$400–500/mo (worth calculating); at ~$50k/mo ~$1,000–1,250/mo (structure starts to pay for itself). Stripe Connect split payments or complex usage-based billing can justify the US entity earlier — [Adir CPA](https://adircpa.com/en/guides/stripe-israel-tax)
- **Paddle**: works with software sellers "anywhere in the world" except an explicit unsupported-countries list; Israel is NOT on the unsupported list — [Paddle Help: supported countries](https://www.paddle.com/help/start/intro-to-paddle/which-countries-are-supported-by-paddle). Paddle's sell-to table lists Israel (IL, ILS, tax-inclusive) as a supported buyer country — [Paddle developer docs](https://developer.paddle.com/concepts/sell/supported-countries-locales). Pricing: 5% + 50¢ per checkout transaction, no monthly fees; custom pricing for high volume; bespoke pricing available for sub-$10 products — [Paddle pricing](https://www.paddle.com/pricing). The Adir CPA guide states "Paddle officially supports sellers from Israel" and recommends the MoR route as the default for Israeli SaaS — [Adir CPA](https://adircpa.com/en/guides/stripe-israel-tax)
- **Lemon Squeezy — shutting down**: banner on its docs states "Lemon Squeezy is no longer accepting new sign-ups and will shut down on March 31, 2027"; Israel was on its bank-payout list, but new sign-ups closed Nov 16, 2026 — [Lemon Squeezy supported countries](https://docs.lemonsqueezy.com/help/getting-started/supported-countries)
- Lemon Squeezy's migration path is Stripe Managed Payments (Stripe's own MoR service, 3.5% standard fee + Stripe processing; 1.5% promo until Dec 1, 2027 for migrators), which supports businesses in only ~37 locations — Israel is NOT among them, leaving Israeli LS sellers with "no default path"; migration tool opened Dec 2, 2026; processing (including renewals) stops Mar 31, 2027 with no extension — [DevToolPicks analysis](https://devtoolpicks.com/blog/lemon-squeezy-to-stripe-managed-payments-what-you-lose)
- **FastSpring**: quote-based pricing (no public rate without a sales call); competitor sources report payouts twice monthly, a reported 45-day hold on first payout, and a reported ~$150 annual fee for small sellers; FastSpring reserves the right to charge additional fees — [Checkoutpage: FastSpring pricing](https://checkoutpage.com/blog/fastspring-pricing); [Dodo Payments: FastSpring pricing](https://dodopayments.com/blogs/fastspring-pricing-explained/); [FastSpring additional fees](https://fastspring.com/additional-fees/). No Israel-specific payout info found.
- **Other MoRs paying out to Israel** (per FounderPayouts, checked Oct–Nov 2026): Polar — Israel is a payout country (via Stripe Connect Express), 5% + 50¢ on free Starter plan + 1.5% non-US cards; Dodo Payments — Israel listed as accepted, 4% + 40¢ US cards / +1.5% international / +0.5% subscriptions / +3% PayPal & BNPL — [FounderPayouts: Israel](https://founderpayouts.com/country/israel/)
- **Receiving-money rails**: Airwallex lists Israel as eligible (onboarded via its Israel entity, approval not guaranteed); Wise does not exclude Israeli businesses — [FounderPayouts: Israel](https://founderpayouts.com/country/israel/). Payoneer's current Israel merchant rules were not verified by that source.
- MoR advantage for Israeli sellers: "You remain a regular Israeli business with a foreign client. The MoR handles global sales taxes" (US sales tax, EU VAT, etc.) — [Adir CPA](https://adircpa.com/en/guides/stripe-israel-tax)

### Inferences
- Paddle is the de facto default MoR for Israeli SaaS in late 2026: Israel is not on its unsupported list, an Israeli CPA guide states it officially supports Israeli sellers, and its main competitor (Lemon Squeezy) is dead for Israelis. Younger alternatives (Polar, Dodo) support Israel and are cheaper on paper but are newer/less proven.
- The Lemon Squeezy → Stripe Managed Payments transition is a strong signal that Stripe's own MoR product also excludes Israel, reinforcing that Israel support is not imminent even indirectly.
- MoR invoices to the founder are a single foreign B2B customer (Paddle UK/US entity), which simplifies Israeli bookkeeping: one monthly zero-rated export invoice to the MoR instead of hundreds of consumer receipts.

### Gaps
- Payoneer's 2026 status for receiving SaaS subscription revenue as a merchant (vs. as a payout recipient from marketplaces) — not verified by any source found.
- Paddle's payout specifics to Israeli banks (currency, schedule, fees) — Paddle docs say payout currency is configurable in the dashboard but Israel-specific payout details were not published; confirm with Paddle support.
- FastSpring's acceptance of Israeli sellers — no explicit statement found either way.
- First-hand founder accounts (Reddit/Indie Hackers) comparing Atlas vs Paddle from Israel — searches surfaced no substantive threads; one Base44 feedback post confirms Israeli startups "struggle with subscription billing... because Stripe is unavailable" — [Base44 feedback](https://feedback.base44.com/p/israeli-recurring-payment)

## Israeli payment processors with recurring billing (PayPlus, Grow/Meshulam, Tranzila, Cardcom, Hyp)

### Takeaway
Several Israeli gateways offer recurring credit-card billing (הוראת קבע בכרטיס אשראי) suitable for charging Israeli customers in ILS, with negotiated (mostly unpublished) fees typically requiring a clearing agreement; they are strong locally but are not a substitute for an MoR for global sales (no global tax handling, limited multi-currency).

### Cited Findings
- **PayPlus** markets a dedicated recurring-payments product: recurring credit-card or direct-debit instructions, trial periods, automatic retries, and automatic daily failure emails until a charge succeeds; no fees published on the page — [PayPlus recurring payments](https://payplus.co.il/en/recurring-payments)
- PayPlus is a Wix-supported Israeli processor accepting credit cards, Apple Pay, bit, and Max Pay — [Wix support (Hebrew)](https://support.wix.com/he/article/חיבור-payplus-כספק-תשלום)
- PayPlus and Cardcom pricing is not fully published and is quoted on inquiry; total cost depends on refunds, chargebacks, 3DS, and setup fees, so get written quotes on identical volume assumptions — [Quasa comparison (Hebrew)](https://quasa.io/he/media/payplus-av-cardcom-htst-hmkhyr-qvbt-yvtr-mhmlh-hmpvrsmt)
- **Grow (formerly Meshulam)**: acts as the clearing provider and collects clearing/transaction fees itself; surcharges reported: +0.3% for bit payments, +0.5% (min 1.7%) for Diners; installment discounting at prime +6% nominal annual interest. One nonprofit's published Grow fee table shows 0.88% + VAT + 1 ILS per transaction (0.85% above 1M ILS) — a negotiated nonprofit tier, not a general price list — [JGive/Grow onboarding](https://intercom.help/jgive-support/he/articles/11931888-תהליך-ההצטרפות-לסליקה-באמצעות-grow-משולם); [Wix: Grow by Meshulam](https://support.wix.com/en/article/connecting-grow-by-meshulam-as-a-payment-provider)
- Grow has a Shopify payments app ("Grow Payments") for Israeli merchants — [Shopify app store](https://apps.shopify.com/grow-payments)
- A 2020 comparison table of Israeli gateways (PayPlus, Meshulam, Tranzila, Cardcom, etc.) exists but is six years old and garbled; not usable for current rates — [Simple Payment comparison](https://simple-payment.yalla-ya.com/2020/04/26/comparison-of-israeli-payment-gateways)
- Green Invoice (Morning) offers in-platform clearing with multiple Israeli providers including Meshulam/Grow, with a provider-comparison page for e-commerce — [Green Invoice clearing marketplace](https://www.greeninvoice.co.il/market/clearing); [Green Invoice × Meshulam](https://www.greeninvoice.co.il/market/clearing/meshulam)

### Inferences
- Israeli gateways are optimized for the local market (ILS, bit, Israeli cards, installments/תשלומים) and integrate natively with Israeli invoicing software — the easiest way to charge Israeli users compliantly from day one.
- For a solo founder, expected all-in local clearing costs are in the ~1–2.5% + per-transaction-fee range depending on negotiation and volume (based on the Grow nonprofit tier and surcharge structure), but every provider requires a quote; none publishes SaaS-style transparent pricing.
- These processors clear to Israeli merchant accounts; they do not act as merchant of record — the founder remains responsible for foreign VAT/sales tax if selling abroad through them.

### Gaps
- Current published per-transaction rates for PayPlus, Tranzila, Cardcom, and Hyp — none publish pricing; quotes required. No reliable 2026 fee data found.
- Hyp (formerly isracard's gateway family) — no usable 2026 information surfaced on fees, recurring billing, or international card acceptance.
- Degree of international-card and multi-currency support per processor (Tranzila/Cardcom historically support USD/EUR clearing, but no current authoritative source was found to cite) — verify with each vendor.

## PayPal availability in Israel

### Takeaway
PayPal works for Israeli businesses: Israeli merchants can receive payments and withdraw to Israeli bank accounts (free above 1,000 ILS when no currency conversion), and PayPal supports recurring/subscription billing generally — but an Israeli CPA guide rates it weak as the backbone of a global subscription SaaS, and Israeli bank accounts can only be used for withdrawals, not as a funding source.

### Cited Findings
- PayPal publishes Israel-specific consumer and merchant fee schedules (latest dated 13 October 2026) — [PayPal IL merchant fees](https://www.paypal.com/il/webapps/mpp/merchant-fees); [IL merchant fees PDF, Oct 2026](https://www.paypalobjects.com/marketing/ua/pdf/IL/en/il-en-merchant-fees-13-october-2026.pdf)
- Withdrawals to a local Israeli bank account: no fee for ≥1,000 ILS with no currency conversion; minimum withdrawal 40 ILS; currency-conversion fee applies when withdrawing from a foreign-currency balance; card withdrawals carry a fixed fee + 18% VAT — [PayPal IL consumer fees PDF, Oct 2026](https://www.paypalobjects.com/marketing/ua/pdf/IL/en/il-en-consumer-fees-13-october-2026.pdf); [PayPal IL help: withdrawing funds](https://paypal.com/il/cshelp/article/כיצד-למשוך-כסף-מחשבון-ה-paypal-שלי-help394)
- Israeli bank accounts can be used "only to withdraw funds"; payments must be funded by card — [PayPal IL help: linking a bank account](https://paypal.com/il/cshelp/article/how-do-i-link-a-bank-account-to-my-paypal-account-help183)
- Direct-to-Israeli-bank withdrawals have existed since ~2009 — [Globes](https://en.globes.co.il/en/article-1000514257)
- The Adir CPA guide: PayPal Business "suits one-time payments, services, and freelance work" but is "weak for global subscription SaaS" — [Adir CPA](https://adircpa.com/en/guides/stripe-israel-tax)

### Inferences
- PayPal is a reasonable supplementary checkout option (some global customers insist on it) and a fallback rail, but with the loss of PayPal support in Stripe Managed Payments and MoRs increasingly dropping it, it's best treated as an add-on, not the core subscription engine.
- Note the exact Israeli merchant receiving rates (domestic vs cross-border percentage + fixed fee) are in the Oct 2026 merchant-fee PDF; they were not fully extracted in this research — pull them from that PDF before final pricing decisions (typically ~3.4%+ plus cross-border and conversion surcharges).

### Gaps
- Exact current PayPal IL merchant receiving rates (percent + fixed, domestic/cross-border) — the fee PDF exists but its rate table was not extracted; cite the PDF directly.
- Whether PayPal Subscriptions (recurring billing product) has any Israel-account limitations — no source found stating restrictions; assume available but verify in the PayPal business dashboard.

## Israeli invoice requirements for SaaS (חשבונית מס automation)

### Takeaway
Every charge to an Israeli customer needs an automatically issued receipt/tax-invoice; Green Invoice (Morning) and iCount both automate this and bundle payment clearing. Separately, Israel's e-invoicing "allocation number" (מספר הקצאה) regime now applies to B2B tax invoices above 5,000 ILS (pre-VAT) from June 1, 2026 — relevant only to larger B2B deals, not typical consumer SaaS subscriptions. Export services (foreign customers) can be zero-rated for VAT.

### Cited Findings
- Green Invoice (Morning) supports recurring credit-card charge links (הוראת קבע): each successful charge automatically issues a receipt or tax-invoice/receipt; requires the "Best" plan or higher plus a connected clearing add-on — [Green Invoice help: recurring charges link](https://www.greeninvoice.co.il/help-center/recurring-charges-link/)
- Green Invoice operates a clearing marketplace (including Meshulam/Grow) and digital-payments products integrated with document issuance — [Green Invoice digital payments](https://www.greeninvoice.co.il/digital-payments/); [clearing marketplace](https://www.greeninvoice.co.il/market/clearing)
- iCount is a cloud business-management/accounting platform (invoicing, CRM, expenses) whose WooCommerce plugin processes payments via iCount's API and auto-generates invoices/receipts per payment; iCount "only supports Israeli-based businesses and the user interface is currently in Hebrew" — [iCount WordPress plugin](https://eu.wordpress.org/plugins/icount/); [iCount on Wix App Market](https://www.wix.com/app-market/icount)
- Allocation-number (מספר הקצאה) thresholds under the Israel Invoices reform: 25,000 ILS (May 2024) → 20,000 ILS (Jan 2025) → 10,000 ILS (Jan 1, 2026) → 5,000 ILS (June 1, 2026), measured pre-VAT; without an allocation number the business customer cannot deduct input VAT — [Gov.il: request allocation number](https://www.gov.il/he/service/request-assignment-number-for-tax-invoice); [CPA Dray: 5,000 ILS threshold June 2026](https://cpa-dray.com/he/blog/חובת-מספר-הקצאה-5000/); [Green Invoice: Israel Invoice requirements from 1.6.26](https://www.greeninvoice.co.il/israel-invoice/)
- Exported services can be zero-rated for Israeli VAT under Section 30(a)(5) of the VAT Law (relevant when invoicing a foreign MoR like Paddle, or foreign customers directly) — [Adir CPA](https://adircpa.com/en/guides/stripe-israel-tax)

### Inferences
- Practical stack for Israeli-customer billing: Israeli gateway (Grow/PayPlus) + Green Invoice or iCount for automatic receipt issuance — this is the standard, well-trodden combination; Green Invoice's own recurring-charge links may even remove the need for separate gateway integration at small scale.
- The allocation-number regime mostly affects B2B invoices ≥5,000 ILS pre-VAT; a consumer SaaS charging tens-to-hundreds of shekels per month is unaffected, but an annual enterprise plan sold to an Israeli company could cross the threshold — invoicing software handles the allocation-number request automatically.
- Under a Paddle-style MoR setup, the founder issues one zero-rated export invoice to the MoR entity per payout period, and the MoR handles end-customer receipts — dramatically simpler Israeli bookkeeping than direct selling.

### Gaps
- No official documentation found for a native iCount ↔ Green Invoice integration (they are competitors; a founder picks one).
- Green Invoice plan pricing for the recurring-billing feature tier — not extracted; check greeninvoice.co.il pricing page.

## Practical recommendation paths (start-in-Israel-then-go-global)

### Takeaway
The commonly advised late-2026 architecture: (A) for global sales, Paddle as MoR from day one (works from an Israeli business entity, handles global tax, ~5% + 50¢); (B) for Israeli users in ILS, a local gateway (Grow/PayPlus) wired to Green Invoice/iCount for automatic חשבונית issuance — or run everything through Paddle and accept that Israeli buyers pay in a checkout that treats Israel as a tax-inclusive ILS market; (C) graduate to a Delaware LLC + real Stripe only around ≳$20–50k/month revenue or when Stripe-specific features are needed.

### Cited Findings
- The Adir CPA guide's three options for Israeli SaaS: (1) MoR (Paddle/LS) — recommended default; (2) PayPal Business — one-time payments/freelance; (3) Delaware entity + Stripe — justified around $20k–50k+/month given the ~2–2.5% fee gap vs thousands of dollars/year in structure costs — [Adir CPA](https://adircpa.com/en/guides/stripe-israel-tax)
- Paddle supports selling *to* Israeli buyers (IL/ILS, tax-inclusive pricing), so a single Paddle integration can cover both Israeli and global customers — [Paddle developer docs](https://developer.paddle.com/concepts/sell/supported-countries-locales)
- Lemon Squeezy must be excluded from any new architecture (closed to new sign-ups Nov 16, 2026; dead Mar 31, 2027; successor excludes Israel) — [Lemon Squeezy docs banner](https://docs.lemonsqueezy.com/help/getting-started/supported-countries); [DevToolPicks](https://devtoolpicks.com/blog/lemon-squeezy-to-stripe-managed-payments-what-you-lose)
- Israeli founders report real pain here: "Israeli small startups often struggle with subscription billing... because Stripe is unavailable there, few alternatives exist" — [Base44 feedback post](https://feedback.base44.com/p/israeli-recurring-payment)
- Rapyd (Israeli-founded, Stripe-invested) is the local large-scale alternative mentioned in press — [Globes](https://en.globes.co.il/en/article-1001495502) — though it targets larger merchants, and no solo-founder-suitable self-serve offering was verified.
- Newer Israel-friendly MoRs with published pricing: Polar (5% + 50¢ + 1.5% intl cards; pays Israel via Stripe Connect Express) and Dodo Payments (4% + 40¢ + modifiers; Israel accepted) — [FounderPayouts: Israel](https://founderpayouts.com/country/israel/)

### Inferences
- For a solo founder selling an acting-tools app: fastest compliant path to revenue is Paddle (single integration, global + Israeli buyers, zero-rated export invoice to Paddle, no US entity, no global tax filings). Add a local gateway + Green Invoice later only if ILS-native checkout/bit support measurably improves Israeli conversion.
- Keep architecture portable (abstract the billing provider behind your own entitlements layer): the MoR landscape is visibly unstable (Lemon Squeezy's death on ~4 months' notice), and a future Stripe Israel launch or a move to Atlas+Stripe at scale would then be a provider swap, not a rewrite.
- Anything claiming "Stripe now works in Israel" (several SEO-style 2026 pages hint at workarounds) should be distrusted; the primary source (stripe.com/global) is unambiguous as of Dec 2026.

### Gaps
- No verified first-hand case studies of Israeli founders running the Atlas-LLC+Stripe path at scale (tax outcomes, LLC transparency election with the Israeli Tax Authority) — consult an Israeli CPA; the Adir guide flags LLC transparency/foreign-tax-credit issues as handled in a separate Delaware guide.
- Rapyd's suitability/self-serve availability for a solo Israeli SaaS — not verified.
- Whether Paddle imposes extra KYC/payout friction specifically on Israeli entities in practice — no founder reports found; confirm during onboarding.
