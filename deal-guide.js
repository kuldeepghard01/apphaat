/* AppHaat: the handover guide used in the Deal room (plain words, step by step) */
const DEAL_STEPS = [
  { t: "Price agreed", d: "Both sides accepted the same price on AppHaat." },
  { t: "Buyer pays into escrow", d: "The buyer pays the full price into escrow. The seller does not get it yet." },
  { t: "Seller hands over", d: "Only after the payment is secured, the seller hands over everything." },
  { t: "Buyer checks", d: "The buyer checks that everything works as described, then confirms." },
  { t: "Seller is paid", d: "The seller is paid the price minus AppHaat's fee. The deal is complete." }
];

const HANDOVER_LISTS = {
  website: [
    "Domain name: the seller gives the transfer code and approves the transfer. The buyer accepts it in their own domain account.",
    "Hosting: move the hosting account to the buyer, or make the buyer the owner.",
    "Website files and database: a full backup that really opens and works.",
    "Admin logins (CMS, control panel). The buyer changes every password straight away.",
    "Linked accounts: email, social media pages, analytics, payment and ad accounts.",
    "Anything else the listing promised, such as content, customer lists or supplier contacts."
  ],
  android: [
    "Google Play Console: transfer the app to the buyer's own developer account.",
    "Full source code (Android Studio project) with all libraries.",
    "Signing key: the keystore file with its alias and passwords, or the Play App Signing details.",
    "Backend and Firebase: transfer the project or give owner access (database, APIs, push alerts).",
    "Store listing: texts, screenshots, privacy policy page and support email.",
    "Ads and payment accounts linked to the app, and anything else the listing promised."
  ],
  ios: [
    "App Store Connect: transfer the app to the buyer's own developer account (App Information, then Transfer App).",
    "Full source code (Xcode project) with all libraries.",
    "Certificates and keys, and the push alert setup, or help the buyer create new ones.",
    "Backend and Firebase: transfer the project or give owner access (database, APIs, push alerts).",
    "Store listing: texts, screenshots, privacy policy page and support email.",
    "Ads and payment accounts linked to the app, and anything else the listing promised."
  ],
  cross: [
    "Source code for every part (web, Android and iOS) with all libraries.",
    "Store accounts: transfer each app to the buyer's own developer accounts.",
    "Backend, hosting and domain name, with the transfer code for the domain.",
    "Signing keys and certificates, or help the buyer create new ones.",
    "Linked accounts: email, social media, analytics, payment and ad accounts.",
    "Anything else the listing promised."
  ]
};
HANDOVER_LISTS.bot = [
  "The bot or automation itself: the project, workflow files (for example n8n, Make or Zapier exports) and the full source code.",
  "The prompts and instructions it uses, written down and working.",
  "Accounts for the bot platform (for example the Telegram bot token owner, WhatsApp Business number, Discord app), transferred to the buyer.",
  "AI and API accounts: the buyer sets up their own keys. The seller removes their own keys and billing.",
  "Hosting, server and database: transfer the account or give owner access, with a full backup.",
  "Knowledge base, training files and data the bot needs, if the seller is allowed to pass them on.",
  "Documentation: how it works, how to restart it and what it costs to run each month.",
  "Anything else the listing promised, such as a website, domain or customers."
];
const handoverList = (platform) => HANDOVER_LISTS[platform] || HANDOVER_LISTS.website;

const WHY_SAFE = {
  buyer: [
    "Your money goes into escrow, not to the seller. The seller cannot touch it until you say everything is fine.",
    "The seller only hands over after your payment is secured, so you will not wait for a seller who has not been paid.",
    "You get time to check the website or app properly before you release the payment.",
    "If something is wrong, you raise a problem, and our team helps before any money moves."
  ],
  seller: [
    "The buyer's money is secured in escrow before you hand over anything. You do not have to trust a promise.",
    "Once the buyer confirms, you are paid the price minus AppHaat's fee.",
    "Every step is recorded here, so you can show what you handed over.",
    "If the buyer does not respond or raises a false problem, our team looks at the record and helps."
  ]
};

const DEAL_RULES = [
  "Pay only through the escrow shown in this Deal room. Never pay the seller directly.",
  "Sellers: do not hand over anything until this page says the payment is secured.",
  "Buyers: do not confirm until you have really checked everything.",
  "Share logins only after the payment is secured, and change every password at once.",
  "Keep your messages and agreements inside AppHaat chat, so we can help if there is a problem.",
  "If anyone asks you to pay or ship outside AppHaat, say no and tell us."
];
