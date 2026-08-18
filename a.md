# 🚀 Qorix Popup App (Omega Popup) – A to Z সম্পূর্ণ প্রজেক্ট আর্কিটেকচার ও ওয়ার্কফ্লো গাইড (বাংলায়)

স্বাগতম! এই ডকুমেন্টে **Qorix Popup App** (যা Tajuddin.cse / Nextvence দ্বারা ডেভেলপ করা একটি প্রিমিয়াম Shopify Popup অ্যাপ) এর সমস্ত ব্যাকএন্ড, ফ্রন্টএন্ড, ডেটাবেস, এপিআই রুট, শপিফাই থিম এক্সটেনশন, ডিসকাউন্ট ফাংশন এবং ওয়েবহুক সহ সবকিছু **A to Z** সহজ ও পরিষ্কারভাবে বাংলায় ব্যাখ্যা করা হয়েছে।

---

## 📑 সুচিপত্র (Table of Contents)
1. [প্রজেক্টের ওভারভিউ ও টেকনোলজি স্ট্যাক (Overview & Tech Stack)](#1-প্রজেক্টের-ওভারভিউ-ও-টেকনোলজি-স্ট্যাক)
2. [হাই-লেভেল আর্কিটেকচার ও কানেকশন ফ্লো (Architecture & Flow)](#2-হাই-লেভেল-আর্কিটেকচার-ও-কানেকশন-ফ্লো)
3. [ডেটাবেস মডেলসমূহ (`prisma/schema.prisma`)](#3-ডেটাবেস-মডেলসমূহ-prismaschemaprisma)
4. [ব্যাকএন্ড ও এন্ট্রি পয়েন্ট (`app/*`)](#4-ব্যাকএন্ড-ও-এন্ট্রি-পয়েন্ট-app)
5. [অ্যাডমিন পেজ ও ফিচার রুটসমূহ (`app/routes/*`)](#5-অ্যাডমিন-পেজ-ও-ফিচার-রুটসমূহ-approutes)
6. [পাবলিক অ্যাপ প্রক্সি এপিআই (`app/routes/api.*.jsx`)](#6-পাবলিক-অ্যাপ-প্রক্সি-এপিআই-approutesapijsx)
7. [ওয়েবহুকসমূহ (`app/routes/webhooks.*.jsx`)](#7-ওয়েবহুকসমূহ-approuteswebhooksjsx)
8. [স্টোরফ্রন্ট থিম এক্সটেনশন (`extensions/omega-popup/*`)](#8-স্টোরফ্রন্ট-থিম-এক্সটেনশন-extensionsomega-popup)
9. [শপিফাই ডিসকাউন্ট ফাংশন (`extensions/omega-discount-function/*`)](#9-শপিফাই-ডিসকাউন্ট-ফাংশন-extensionsomega-discount-function)
10. [ইউটিলিটি, হেল্পার ও ডাটা সার্ভিসেস (`app/utils`, `app/helper`, `app/data`)](#10-ইউটিলিটি-হেল্পার-ও-ডাটা-সার্ভিসেস)
11. [সেটআপ গাইড এবং পপআপ সেটিংস (`SetupGuide` & `PopupSettings`)](#11-সেটআপ-গাইড-এবং-পপআপ-সেটিংস)
12. [নতুন ডেভেলপারের জন্য সেটআপ গাইড (Developer Setup Guide)](#12-নতুন-ডেভেলপারের-জন্য-সেটআপ-গাইড)

---

## 1. প্রজেক্টের ওভারভিউ ও টেকনোলজি স্ট্যাক

### অ্যাপটি আসলে কি করে?
**Qorix Popup** হলো একটি **Embedded Shopify App**। একজন শপিফাই মার্চেন্ট (দোকান মালিক) তার দোকানে ক্রেতাদের আকৃষ্ট করতে এবং ইমেইল/ফোন নম্বর (Leads) সংগ্রহ করতে বিভিন্ন সুন্দর পপআপ তৈরি ও প্রদর্শন করতে পারেন।

**প্রধান ফিচারসমূহ:**
- **Email Newsletter Popup:** সাধারণ বা ক্লাসিক ইমেইল সাবস্ক্রিপশন পপআপ।
- **Spin Wheel Popup:** কাস্টমারদের আকর্ষণ করার জন্য ইন্টারঅ্যাকটিভ ভাগ্যচক্র বা লাকি হুইল স্পিন পপআপ।
- **Dynamic Discount Code:** সাবস্ক্রাইব করার পর কাস্টমারকে সাথে সাথে অটোমেটিক ডিসকাউন্ট কোড প্রদান করা (যা শপিফাই চেকেআউটে অটো-এপ্লাই হয় বা ইমেইলে চলে যায়)।
- **Smart Triggers:** সাথে সাথে দেখানো (Immediately), কিছু সময় পর (Delay), স্ক্রোল করার পর (Scroll Depth), অথবা ওয়েবসাইট ছেড়ে চলে যাওয়ার সময় (Exit Intent)।
- **Analytics & Lead Tracking:** প্রতিদিন কতজন পপআপ দেখেছে (Views) এবং কতজন সাবস্ক্রাইব করেছে (Subscribers) তার গ্রাফ ও চার্ট।
- **SMTP Email Setup:** মার্চেন্ট তার নিজস্ব ইমেইল সার্ভার দিয়ে কাস্টমারদের ডিসকাউন্ট কোড ইমেইল করতে পারেন।

### ব্যবহৃত টেকনোলজিসমূহ (Tech Stack):
- **Framework:** React Router v7 (Full-stack Server Side Rendering / SSR - Remix Engine)
- **UI Library:** `@shopify/polaris` (v13) & `@shopify/app-bridge-react`
- **Database & ORM:** PostgreSQL + Prisma ORM
- **Shopify API:** `@shopify/shopify-app-react-router` (GraphQL Admin API)
- **Theme Extension:** Liquid + Vanilla JavaScript (`popup.js`, `spin.js`) + CSS
- **Shopify Function:** JavaScript WebAssembly Engine (`omega-discount-function`)
- **Email Service:** `nodemailer`
- **Charts:** `recharts`

---

## 2. হাই-লেভেল আর্কিটেকচার ও কানেকশন ফ্লো

অ্যাপটির মূল ৪টি অংশ রয়েছে যা একে অপরের সাথে যুক্ত:
1. **Shopify Admin App (React/Polaris):** মার্চেন্ট যেখানে পপআপ ডিজাইন ও সেটিংস কনফিগার করেন।
2. **App Backend (Node.js/Prisma):** ডেটাবেসে পপআপ সেভ করা, ডিসকাউন্ট কোড তৈরি করা এবং ইমেইল পাঠানো।
3. **Shopify App Proxy (`/apps/api`):** মার্চেন্টের থিম এবং ব্যাকএন্ডের মধ্যে নিরাপদে ডাটা আদান-প্রদান করা।
4. **Theme App Embed (`omega-popup`):** মার্চেন্টের ওয়েবসাইটের ফ্রন্টএন্ডে পপআপ রেন্ডার করা ও কাস্টমারদের ইন্টারঅ্যাকশন হ্যান্ডেল করা।

```mermaid
sequenceDiagram
    autonumber
    actor Customer as 🛍️ কাস্টমার (Storefront)
    participant Theme as 🎨 Theme App Embed (popup.js)
    participant Proxy as 🔗 App Proxy (/apps/api/popup)
    participant Server as ⚙️ App Backend (Node.js/Remix)
    participant DB as 🗄️ PostgreSQL Database
    participant Shopify as 🛍️ Shopify Admin GraphQL API

    Note over Customer, Theme: ১. কাস্টমার স্টোর ভিজিট করল
    Theme->>Proxy: GET /apps/api/popup?shop=store.myshopify.com
    Proxy->>Server: রিকোয়েস্ট পাস করল
    Server->>DB: সক্রিয় ক্যম্পেইন ও ডিজাইন ডাটা আনল
    DB-->>Server: রিটার্ন করল ক্যম্পেইন কনফিগ
    Server-->>Proxy: HTML + JS Config রেন্ডার করে ফেরত দিল
    Proxy-->>Theme: পপআপ রেন্ডার ডাটা পেল
    Note over Theme, Customer: ২. কাস্টমার স্ক্রোল/ডিলে ট্রিগারে পপআপ দেখল

    Customer->>Theme: ৩. ইমেইল সাবমিট করল (বা স্পিন ঘোরাল)
    Theme->>Proxy: POST /apps/api/popup (Form Data)
    Proxy->>Server: ডাটা রিসিভ করল
    Server->>DB: সাবস্ক্রাইবার চেক ও সেভ করল
    Server->>Shopify: কাস্টমারের জন্য ডাইনামিক ডিসকাউন্ট কোড তৈরি করল
    Shopify-->>Server: কোড জেনারেট হলো (उदा: WELCOME-9821)
    Server->>DB: সাবস্ক্রাইবার লিস্টে সেভ করল
    Server-->>Proxy: ডিসকাউন্ট কোড + Success Message দিল
    Proxy-->>Theme: কাস্টমারকে ডিসকাউন্ট কোড দেখাল / অটো-এপ্লাই করল
```

---

## 3. ডেটাবেস মডেলসমূহ (`prisma/schema.prisma`)

ডেটাবেসের সমস্ত টেবিল ও সম্পর্কসমূহ `prisma/schema.prisma` ফাইলে ডিফাইন করা আছে:

1. **`Session`**: শপিফাই মার্চেন্টের OAuth সেসন, Access Token এবং স্টোর ডোমেইন তথ্য ধরে রাখে।
2. **`Store`**: প্রতিটি মার্চেন্টের স্টোরের মূল রেকর্ড।
3. **`Campaign`**: মার্চেন্টের তৈরি করা একেকটি পপআপ ক্যাম্পেইন (Name, Status: Active/Draft, Total Views, Subscriber Count, Design JSON)।
4. **`PopupContent`**: পপআপের লেখালেখি ও ইনপুট সেটিং (Heading, Subheading, Name/Email/Phone Input toggles, Spin Wheel Slices Data, Success Messages, Reminder Bar Text)।
5. **`PopupSettings`**: পপআপের লজিক সেটিং (Display Trigger: Immediately, Delay, Scroll Depth, Exit Intent; Frequency: Once per session/day/week/month; Discount Type, Value, Expiry Date)।
6. **`Subscriber`**: পপআপের মাধ্যমে সংগৃহীত লিডসমূহ (Email, Name, Phone, Subscribed status, Campaign Link)।
7. **`StoreSettings`**: পুরো স্টোরের গ্লোবাল সেটিংস (Custom Logo, Powered by branding toggle, SMTP Email Credentials: Host, Port, User, Pass)।

---

## 4. ব্যাকএন্ড ও এন্ট্রি পয়েন্ট (`app/*`)

- **`app/shopify.server.js`**: শপিফাই অ্যাপ ব্যাকএন্ডের মূল কনফিগারেশন। এখানে `@shopify/shopify-app-react-router` দিয়ে অথেন্টিকেশন, সেশন স্টোরেজ (Prisma), স্কোপ এবং API Version (`2026-01` / `October25`) সেট করা হয়েছে।
- **`app/db.server.js`**: Prisma Client এর সিঙ্গলটন ইনস্ট্যান্স তৈরি করে যা পুরো ব্যাকএন্ড জুড়ে ডেটাবেস কুয়েরি চালাতে ব্যবহৃত হয়।
- **`app/root.jsx`**: পুরো রিঅ্যাক্ট অ্যাপ্লিকেশনের রুট লেআউট ও মেটাডাটা কনফিগারেশন।
- **`app/entry.server.jsx`**: সার্ভার-সাইড রেন্ডারিং (SSR) এর এন্ট্রি পয়েন্ট।
- **`app/routes/app.jsx`**: শপিফাই অ্যাডমিন প্যানেলের ভিতরের মেনু বা ন্যাভিগেশন বার (`s-app-nav`) কনফিগার করে (Home, Popups, Subscribers, Analytics, Settings)।

---

## 5. অ্যাডমিন পেজ ও ফিচার রুটসমূহ (`app/routes/*`)

মার্চেন্ট শপিফাই অ্যাডমিন থেকে যেসব পেজ দেখতে পান:

| রুট ফাইল | পেজের নাম ও কাজ |
|---|---|
| [`app._index.jsx`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/routes/app._index.jsx) | **Dashboard / Home Page:** অ্যাপ ইমবেড এনেবল আছে কিনা তা চেক করা, কুইক ড্যাশবোর্ড স্ট্যাটস, পপআপ তৈরির শর্টকাট এবং সেটআপ গাইড। |
| [`app.popups_.jsx`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/routes/app.popups_.jsx) | **All Popups List:** মার্চেন্টের সমস্ত পপআপের তালিকা দেখা, সার্চ করা, অন/অফ ফিল্টার করা, ডুप्लिकেট করা বা ডিলেট করা। |
| [`app.popups.$type.$id.jsx`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/routes/app.popups.$type.$id.jsx) | **Popup Builder / Editor:** সবচেয়ে গুরুত্বপূর্ণ পেজ! এখানে ৩টি ট্যাব রয়েছে:<br>১. **Content:** হেডিং, টেক্সট, ফিল্ড (Name/Phone toggle), ফর্ম ইনপুট, স্পিন হুইল স্লাইস।<br>২. **Design:** কালার, ব্যাকগ্রাউন্ড ইমেজ, লোগো, সাইজ, ফন্ট কাস্টমাইজেশন।<br>৩. **Settings:** ট্রিগার (Delay, Scroll, Exit), ডিসকাউন্ট রুলস এবং কুপন কনফিগারেশন। |
| [`app.subscribers.jsx`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/routes/app.subscribers.jsx) | **Subscribers Lead Table:** যারা পপআপে সাবস্ক্রাইব করেছে তাদের নাম, ইমেইল, ফোন নম্বর দেখার পেজ। এখান থেকে **CSV এক্সপোর্ট** করা যায়। |
| [`app.analytics.jsx`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/routes/app.analytics.jsx) | **Analytics Dashboard:** `recharts` লাইব্রেরি ব্যবহার করে পপআপ ভিউ বনাম সাবস্ক্রাইবার কন্ট্রিবিউশন গ্রাফিকাল ভিউ প্রদর্শন করে। |
| [`app.settings.jsx`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/routes/app.settings.jsx) | **App Settings:** মার্চেন্টের নিজস্ব ইমেইল (SMTP credentials) সেটআপ, ব্র্যান্ডিং এবং গ্লোবাল ফন্ট সেটিং। |

---

## 6. পাবলিক অ্যাপ প্রক্সি এপিআই (`app/routes/api.*.jsx`)

শপিফাই স্টোরফ্রন্টে পপআপ চালু করতে অ্যাপ প্রক্সি (`/apps/api`) ব্যবহার করা হয়। এটি সরাসরি স্টোরফ্রন্ট থেকে আমাদের অ্যাপের ব্যাকএন্ডে রিকোয়েস্ট পাঠাতে সাহায্য করে।

### ১. `api.popup.jsx` (পপআপ লোড ও সাবমিশন এপিআই)
- **GET Request:**
  - কাস্টমার যখন মার্চেন্টের ওয়েবসাইট ভিজিট করে, `popup.js` এই এপিআইতে হিট করে (`GET /apps/api/popup?shop=store.myshopify.com`)।
  - ব্যাকএন্ড ওই স্টোরের একটিভ ক্যাম্পেইন এবং তার সেটিংস ফিল্টার করে নিয়ে আসে।
  - সার্ভার সাইডে রিঅ্যাক্ট উপাদানসমূহ (`Email`, `Spin`, `SidebarWidget`, `SuccessMessage`) কে HTML মডিউলে কনভার্ট করে JSON আকারে থিমে পাঠিয়ে দেয়।
- **POST Request:**
  - কাস্টমার যখন পপআপে নিজের ইমেইল/ফোন সাবমিট করে বা স্পিন ঘোরায়, তখন এই এপিআইতে ডাটা আসে।
  - এটি চেক করে ইমেইল ভ্যালিড কিনা বা পূর্বে সাবস্ক্রাইব করেছে কিনা।
  - `createChildDiscount` এর মাধ্যমে মার্চেন্টের শপিফাই স্টোরে একটি ইউনিক অটোমেটিক বা কুপন ডিসকাউন্ট কোড তৈরি করে।
  - সাবস্ক্রাইবারকে `Subscriber` টেবিলে সেভ করে।
  - মার্চেন্টের SMTP কনফিগারেশন থাকলে গ্রাহককে ইমেইলে কুপন কোড পাঠিয়ে দেয়।
  - ফ্রন্টএন্ডে সাফল্য বার্তা (Success Message) ও ডিসকাউন্ট কোড রেসপন্স হিসেবে রিটার্ন করে।

### ২. `api.reminder-bar.jsx` (রিমাইন্ডার বার এপিআই)
- পপআপ বন্ধ করার পর স্ক্রিনের নিচে ছোট রিমাইন্ডার বার রেন্ডার করার ডাটা প্রোভাইড করে।

### ৩. `api.unsubscribe.jsx` (আনসাবস্ক্রাইব এপিআই)
- কাস্টমার ইমেইলের আনসাবস্ক্রাইব লিঙ্কে ক্লিক করলে এই এপিআই ডেটাবেস থেকে সাবস্ক্রিপশন বাতিল আপডেট করে।

---

## 7. ওয়েবহুকসমূহ (`app/routes/webhooks.*.jsx`)

ওয়েবহুক (Webhook) হলো শপিফাই ইভেন্ট ট্র্যাকার। শপিফাই স্টোরে কোনো ঘটনা ঘটলে শপিফাই সাথে সাথে আমাদের ব্যাকএন্ড এপিআই রিচ করে ডাটা আপডেট করতে বলে।

1. **`webhooks.app.uninstalled.jsx`**: মার্চেন্ট অ্যাপ আনইনস্টল করলে শপিফাই এই এপিআইতে নোটিফিকেশন পাঠায়। অ্যাপ সেশন ও স্টোর ডাটা ক্লিনআপ করার জন্য ব্যবহৃত হয়।
2. **`webhooks.app.scopes_update.jsx`**: অ্যাপের অনুমতি বা স্কোপ আপডেট হলে তা সিঙ্ক করে।
3. **GDPR কমপ্লায়েন্স ওয়েবহুকসমূহ:**
   - `webhooks.app.customers_data_request.jsx`: গ্রাহক তার ডাটা দেখতে চাইলে শপিফাই থেকে রিকোয়েস্ট আসে।
   - `webhooks.app.customers_redact.jsx`: গ্রাহকের ডাটা মুছে ফেলার (Privacy Delete) শপিফাই রিকোয়েস্ট।
   - `webhooks.app.shop_redact.jsx`: ৪৮ ঘন্টার মধ্যে স্টোরের ডাটা ডিলিট করার রিকোয়েস্ট।

---

## 8. স্টোরফ্রন্ট থিম এক্সটেনশন (`extensions/omega-popup/*`)

শপিফাই মার্চেন্টের থিমের কোড ম্যানুয়ালি এডিট না করে নিরাপদে পপআপ দেখানোর জন্য **Shopify Theme App Extension** ব্যবহার করা হয়েছে।

- **`blocks/app-embed.liquid`**:
  - এটি শপিফাই থিম এডিটর (Theme Editor) এ একটি **App Embed** ব্লক হিসেবে দেখা যায়।
  - এটি ওয়েবসাইটের HTML এর নিচে ২টি কন্টেইনার ইনজেক্ট করে:
    - `<div id="omega-popup-root"></div>`
    - `<div id="omega-popup-reminder-root"></div>`
  - এটি প্রয়োজনীয় ফন্ট, `style.css`, `spin.css` এবং জাভাস্ক্রিপ্ট ফাইলগুলো লোড করে।

- **`assets/popup.js`**:
  - এটি মূল ক্লায়েন্ট সাইড জাভাস্ক্রিপ্ট ইঞ্জিন!
  - এটি অ্যাপ প্রক্সি থেকে সক্রিয় পপআপের কনফিগারেশন নিয়ে আসে।
  - কাস্টমারের ব্রাউজার লজিক চেক করে (যেমন: `localStorage` বা `sessionStorage` চেক করে যে কাস্টমার আজকের দিনে পপআপ অলরেডি দেখেছে কিনা)।
  - **Triggers:**
    - Delay Trigger (নির্ধারিত সেকেন্ড পর পপআপ ওপেন করা)।
    - Scroll Depth Trigger (পেজের ৪০% বা ৫০% স্ক্রোল করার পর ওপেন হওয়া)।
    - Exit Intent (মাউস পেজের বাইরে নিয়ে গেলে বা ট্যাব ক্লোজ করতে গেলে পপআপ দেখানো)।
  - ইমেইল জমা দেওয়ার পর AJAX দিয়ে `/apps/api/popup` এ ডাটা পাঠায় এবং রেজাল্ট স্ক্রিনে রেন্ডার করে।

- **`assets/spin.js`**:
  - স্পিন পপআপের ক্যানভাস ও হুইল ঘূর্ণন অ্যানিমেশন হ্যান্ডেল করে। কাস্টমার স্পিন বাটনে চাপ দিলে চাকা ঘুরে কোন পুরষ্কার বা ডিসকাউন্ট বিজয়ী হবে তা ক্যালকুলেট করে।

---

## 9. শপিফাই ডিসকাউন্ট ফাংশন (`extensions/omega-discount-function/*`)

শপিফাই এর নতুন **Shopify Functions (Rust/Wasm Engine)** টেকনোলজি ব্যবহার করে একটি কাস্টম ডিসকাউন্ট এক্সটেনশন তৈরি করা হয়েছে।

- **`cart_lines_discounts_generate_run.js`**: কার্টের প্রডাক্টগুলোর ওপর ডাইনামিক পার্সেন্টেজ বা ফিক্সড অ্যামাউন্ট ডিসকাউন্ট ক্যালকুলেট করে।
- **`cart_delivery_options_discounts_generate_run.js`**: ফ্রি শিপিং বা ডিলিভারি চার্জের ওপর ডিসকাউন্ট এপ্লাই করার লজিক সম্পাদন করে।

---

## 10. ইউটিলিটি, হেল্পার ও ডাটা সার্ভিসেস

অ্যাপের `app/utils/`, `app/helper/`, এবং `app/data/` ফোল্ডারে অনেকগুলো দরকারি ইউটিলিটি মোডিউল রয়েছে:

- **[`createMotherDiscount.server.js`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/utils/createMotherDiscount.server.js)**: শপিফাই অ্যাডমিন GraphQL এ কাস্টম অ্যাপ ডিসকাউন্ট রুল বা ফাদার/মাদার ডিসকাউন্ট ডেফিনেশন তৈরি করতে ব্যবহৃত হয়।
- **[`createChildDiscount.server.js`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/utils/createChildDiscount.server.js)**: প্রতিটি সাবস্ক্রাইবার ইমেইল সাবমিট করলে তার জন্য ইউনিক সিঙ্গেল-ইউজ কুপন কোড (যেমন: `SAVE10-A8F2`) তৈরি করে।
- **[`sendEmail.js`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/utils/sendEmail.js)**: `nodemailer` ব্যবহার করে মার্চেন্টের দেওয়া SMTP সার্ভার দিয়ে কাস্টমারদের ইমেইল পাঠায়।
- **[`uploadFileToShopify.js`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/utils/uploadFileToShopify.js)**: পপআপে কোনো লোগো বা ব্যাকগ্রাউন্ড ছবি আপলোড করলে তা শপিফাই Staged Uploads API এর মাধ্যমে শপিফাই সিডিএন-এ আপলোড করে লিঙ্ক তৈরি করে।
- **[`embedStatus.server.js`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/utils/embedStatus.server.js)**: স্টোরের লাইভ থিমে `omega-popup` অ্যাপ ইমবেড চালু (Enabled) আছে নাকি বন্ধ (Disabled) আছে তা GraphQL দিয়ে চেক করে ড্যাশবোর্ডে স সতর্কবার্তা দেখায়।
- **[`exportCsv.js`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/helper/exportCsv.js)**: ব্রাউজারে সংগৃহীত সাবস্ক্রাইবারদের ডাটা ডিরেক্ট `.csv` ফাইলে ডাউনলোডের সুবিধা দেয়।
- **[`appembededLink.js`](file:///Users/tajuddin/Work/Qorix-Popup-App/app/helper/appembededLink.js)**: এক ক্লিকে শপিফাই থিম এডিটরে অ্যাপ ইমবেড অপশন অন করার সরাসরি লিঙ্ক তৈরি করে।

---

## 11. সেটআপ গাইড এবং পপআপ সেটিংস (`SetupGuide` & `PopupSettings`)

### মার্চেন্টের জন্য ৪ ধাপের কুইক স্টার্ট গাইড:
1. **Step 1 - Enable App Embed:** শপিফাই থিম এডিটরে গিয়ে **Qorix Popup** টগলটি অন করা।
2. **Step 2 - Choose Popup Type:** Newsletter Email Popup নাকি Spin Wheel Popup তৈরি করবেন তা সিলেক্ট করা।
3. **Step 3 - Customize & Set Triggers:** পপআপের মেসেজ, কালার, ডিসকাউন্টের ধরণ এবং কখন পপআপ দেখাবে (Delay/Scroll/Exit) তা সেটিং করা।
4. **Step 4 - Publish Campaign:** স্ট্যাটাস Active দিয়ে সেভ করা। পপআপ সাথে সাথে মার্চেন্টের লাইভ সাইটে চালু হয়ে যাবে!

---

## 12. নতুন ডেভেলপারের জন্য সেটআপ গাইড (Developer Setup Guide)

আপনি যদি লোকালি আপনার পিসিতে এই অ্যাপটি রান বা ডেভেলপ করতে চান, তবে নিচের ধাপগুলো অনুসরণ করুন:

### ১. ডিটেন্ডেন্সিজ ইন্সটল করুন (Install Dependencies)
```bash
npm install
```

### ২. এনভায়রনমেন্ট ফাইল সেটআপ (`.env`)
প্রজেক্টের রুটে একটি `.env` ফাইল তৈরি করুন এবং আপনার PostgreSQL ডেটাবেস এবং শপিফাই অ্যাপের ক্রেডেনশিয়াল দিন:
```env
DATABASE_URL="postgresql://username:password@localhost:5432/qorix_popup_db"
SHOPIFY_API_KEY="your_shopify_api_key"
SHOPIFY_API_SECRET="your_shopify_api_secret"
SHOPIFY_APP_URL="https://your-ngrok-or-custom-domain.com"
SCOPES="write_app_proxy,read_files,write_files,write_customers,read_customers,write_discounts,read_discounts,read_themes,read_products"
```

### ৩. ডেটাবেস মাইগ্রেশন (Database Migration)
Prisma দিয়ে ডেটাবেস স্কিমা তৈরি ও মাইগ্রেট করুন:
```bash
npm run setup
```
*(এটি `npx prisma generate` এবং `npx prisma migrate deploy` রান করবে)*

### ৪. লোকাল সার্ভার রান করা (Run Local Dev Server)
Shopify CLI ব্যবহার করে অ্যাপটি রান করুন:
```bash
npm run dev
```

---

### 💡 সংক্ষিপ্ত সারসংক্ষেপ (Summary)
**Qorix Popup App** একটি আধুনিক, সম্পূর্ণ সুরক্ষিত এবং অত্যন্ত দ্রুতগতির শপিফাই অ্যাপ। Tajuddin.cse এর আর্কিটেকচারে এটি শপিফাইয়ের লেটেস্ট স্ট্যান্ডার্ড (React Router SSR, Prisma DB, App Proxy, Theme App Embeds, Shopify Functions) মেনুফ্যাকচার করা হয়েছে। 

আশা করি A to Z এই গাইডটি পড়ে আপনি প্রজেক্টটির সম্পূর্ণ কাজ করার ধরণ খুব সহজেই বুঝতে পেরেছেন! 🎉
