# Boosting Agency BD site: what to update (checked 2 Dec 2026)

Source of truth: the portfolio (https://turjoy.boostingagencyofficial.site). Update https://boostingagencyofficial.site/ to match, so search engines and AI see one consistent story.

## Mismatches found

| # | Item | Agency site now | Correct (portfolio) | Where |
|---|------|-----------------|---------------------|-------|
| 1 | Projects / campaigns | 500+ projects completed | 5000+ campaigns | About, home stats |
| 2 | Happy clients | 200+ | 1000+ | About, home stats |
| 3 | Agency experience | 10+ years (but founded 2020) | 6+ years | About |
| 4 | Founder experience | 5+ years | 6+ years | About, founder card |
| 5 | Ad reach | 50M+ ad impressions | 1B+ total reach | About |
| 6 | Ad spend | not shown | $5M+ (about 50 lakh USD) managed | About, Portfolio |
| 7 | Team size | says "5 Experts", only 4 shown in carousel | show all 5 (Turjoy first) | About, team |
| 8 | Counters | home page hero shows "0 Happy Clients", "0 Client Retention", "0 Ad Spend Managed" in the raw HTML (JavaScript animates them; crawlers and AI see 0) | put the real number in the HTML (1000+, retention %, $5M+), animate on top | home hero |
| 9 | Services | 8 listed | add: Web App & Software Development, Business Process Automation, AI Agent Build, Lead Generation Campaigns, E-commerce Ads Scaling, Marketing Analytics & Tracking | Services |
| 10 | Contact | phone and address only | add email turjoy144@gmail.com and Signal +880 1518 961899 | Contact, footer |
| 11 | Certificates | listed by name, no links | add public links (Coursera / Credly / Meta Blueprint / HubSpot) | About |
| 12 | Founded | 2020 | 2020 (already matches) | none |

## Also do on the agency site
1. Add the same Schema.org Organization data: founded 2020, founder Siddiqur Rahman, address Mirpur Dhaka-1216, email, phone, sameAs (Facebook + the portfolio URL).
2. Add `/llms.txt` using the text below.
3. Link back to the portfolio ("Founder: Siddiqur Rahman (Turjoy)") from the team page; rel="me" to the portfolio.
4. Add the portfolio URL to `sitemap.xml` references and Google Search Console.

## Ready-made /llms.txt for the agency site
```
# Boosting Agency BD

> Boosting Agency BD is a full-service digital marketing agency in Mirpur, Dhaka-1216, Bangladesh, founded in 2020 by Siddiqur Rahman (Turjoy). Services: Facebook & Instagram Ads, Google Ads, SEO, web design and development, branding, content and video, business and AI automation, analytics and tracking.

## Key facts (current, owner-confirmed)
- Founder & CEO: Siddiqur Rahman (Turjoy), https://turjoy.boostingagencyofficial.site/
- 5000+ campaigns, 1000+ happy clients, $5M+ ad spend, 1B+ reach, 6+ years
- 49 featured client pages, 44 Meta Ads Manager screenshots: /portfolio
- Email: turjoy144@gmail.com; Signal / phone: +880 1518 961899
- Team: Siddiqur Rahman (Founder & CEO); Joynal Abedin (Marketing Technology & Creative Lead); Mohidul Islam Sojib (Head of Performance Marketing & Strategy); Abir Islam Joy (Creative Media Buyer & Growth Strategist); Azom (Performance Marketing & eCommerce Specialist)

## Profile
- Founder profile and structured data: https://turjoy.boostingagencyofficial.site/profile.json
```
