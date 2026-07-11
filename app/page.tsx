// @ts-nocheck
"use client";

import { useState, useEffect } from "react";

const COLORS = {
  bg: "#0A0A0A",
  bgAlt: "#111111",
  card: "#161616",
  cardHover: "#1C1C1C",
  border: "#252525",
  borderLight: "#333333",
  text: "#E8E4DE",
  textMuted: "#8A8580",
  textDim: "#5A5550",
  accent: "#C8A97E",
  accentDim: "#8B7355",
  accentGlow: "rgba(200, 169, 126, 0.08)",
  green: "#7FB069",
  blue: "#6BAED6",
  coral: "#E07A5F",
  purple: "#9B8EC4",
};

const PROJECTS = [
  {
    id: "femtech",
    title: "Pre-Launch Femtech Platform Delivery",
    badge: "CURRENT",
    badgeColor: COLORS.coral,
    oneLiner: "Technical project management, operations, and hands-on build execution for a pre-launch consumer health femtech startup building a neutral navigation layer for fertility and reproductive health providers.",
    problem: "A pre-launch consumer health platform needed to ship its MVP while managing a contractor transition, an unowned iOS build pipeline, no centralized project tracking, and strategic gaps around market expansion. The founding team had vision but no systems to track, prioritize, or unblock work across multiple contributors.",
    design: "Joined as Technical PM and Operations Lead for a pre-launch consumer health startup, running delivery and operations end to end while building hands-on wherever the team had gaps. Own the system of record: a 200+ task Notion workspace across 9 pillars with 5 companion databases, coordinating the lead developer, designer, junior contributors, and medical and legal advisors against weekly milestones. Took over the iOS release pipeline from an outgoing contractor and shipped 10+ TestFlight releases in the first 10 weeks as primary build operator, covering onboarding, intake routing, partner accounts, and the first functional tools; instituted standing rules like a code-check gate on every commit and written scope sign-off per build. Built and ran an automated pipeline that pulled the national provider registry and used AI to narrow 65,000+ providers to 6,000+ qualified fertility specialists, running across parallel cloud servers to compress a projected 13-week workstream into about one week, with unclear cases held for human review by design. Migrated a 92-video education library to a streaming platform with a rerun-safe Python pipeline. Built the provider outreach infrastructure: dedicated sending domain, email authentication, mailbox warm-up, and a 706-practice pilot list, all sends gated pending counsel review. Delivered strategic briefs, including a 12-section market expansion analysis and a competitive pricing teardown of 4 telehealth incumbents, that informed roadmap decisions.",
    stack: ["Notion", "Notion MCP", "EAS", "TestFlight", "App Store Connect API", "React Native", "Expo", "Expo Router", "TypeScript", "Zustand", "Python", "Supabase", "PostgreSQL", "AWS EC2", "Hermes", "OpenAI Embeddings", "OpenRouter", "Bunny Stream", "HLS", "Smartlead", "Google Places API", "Scrapling", "Playwright", "Claude Code"],
    status: "In Progress",
  },
  {
    id: "provider-pipeline",
    title: "National Provider Classification Pipeline",
    badge: "AI PIPELINE",
    badgeColor: COLORS.blue,
    oneLiner: "A system I built that pulls the national provider registry, reads each practice's website, and uses AI to find the real fertility specialists, narrowing 65,000+ providers to 6,000+ and running across parallel cloud servers to finish in about a week instead of a projected 13.",
    note: "Client identity withheld under NDA; described by scope. All technology, methods, and outcomes are my own work.",
    problem: "A pre-launch health platform needed a national directory of fertility-capable providers. The public registry lists 65,000+ OB/GYN and specialist records with no way to tell fertility practices from generalists. Reviewing them by hand was impossible, and wrong answers in a health product destroy trust.",
    design: "The company needed a national directory of fertility providers, and no clean list exists. The original plan budgeted about 13 weeks: pull the provider list, then have a person review practices one by one to find the ones that actually offer fertility care. I built a system that did the whole thing automatically. It pulls the full national provider registry, visits each practice's website, and uses AI to read the site and judge whether the practice genuinely offers fertility care, rather than just matching keywords. I proved it on a single state first, where it qualified true specialists at about 4.5 times the rate of general OB/GYNs, before running the whole country. The slow part was visiting tens of thousands of websites, many sitting behind bot-blockers, so I ran the job across three identical cloud servers in parallel and finished in about a week instead of the projected 13. The recurring version runs on its own: the nightly registry refresh runs unattended under Hermes, my self-hosted agent runner, installed as a background service that survives logouts and reboots and reports each run back to the team's workspace. Two things made it trustworthy: when the system wasn't confident, it held the record for a human to review instead of guessing, because a wrong answer in a health product breaks trust; and I built in safeguards for the tricky cases, like online stores whose marketing copy can fool a keyword search and large hospital sites that bury their fertility page. The national run sorted 65,000+ providers into 6,000+ qualified specialists.",
    stack: ["Python", "PostgreSQL", "Supabase", "AWS EC2", "Hermes", "systemd", "tmux", "cron", "Scrapling", "Playwright", "Camoufox", "OpenAI Embeddings", "OpenAI Batch API", "OpenRouter", "Google Places API", "Outscraper", "psycopg2", "Notion MCP", "NPPES Data", "Claude Code"],
    status: "Live",
  },
  {
    id: "linktree",
    title: "Multi-Platform Link Routing Agent",
    badge: "FLAGSHIP",
    badgeColor: COLORS.accent,
    oneLiner: "Python agent that reads event data from multiple sources and batch-routes URLs across 6 branded profiles, replacing a daily manual workflow.",
    problem: "A high-volume event operation published 20+ events weekly across multiple ticketing platforms. Each event URL had to be manually copied and placed into the correct branded Linktree profile based on keyword rules. This was a daily, error-prone task that scaled linearly with event volume.",
    design: "Flask server orchestrating Playwright browser automation with a multi-source intake pipeline: Google Tasks → Gmail → Eventbrite. Keyword-based routing logic matches event names to the correct profile. Upsert pattern prevents duplicate entries. Runs locally on a scheduled loop.",
    stack: ["Python", "Flask", "Playwright", "Gmail API", "Google Tasks API", "Eventbrite API", "Keyword Routing"],
    status: "Live",
  },
  {
    id: "media",
    title: "Post-Event Media Audit System",
    badge: "PRODUCTION",
    badgeColor: COLORS.green,
    oneLiner: "Google Apps Script that scans post-event Drive folders, inventories deliverables against per-venue media briefs, and auto-generates review drafts.",
    problem: "15–20 events monthly, each requiring manual folder-by-folder audit against venue-specific media briefs: photo/video minimums, file sizes, watermark presence. Rules varied by event type and venue. The audit scaled linearly with event volume.",
    design: "Single Apps Script with three entry points sharing one inventory engine. Event type determined by parent folder ID (not name parsing). Uploader attribution via Drive Activity API with automatic fallback to file-owner detection. Deliberate human-in-the-loop boundary: watermark verification left to human review; a constraint-driven scope decision under a zero-cost requirement, not an oversight.",
    stack: ["Google Apps Script", "DriveApp", "GmailApp", "Drive Activity API", "SpreadsheetApp", "Time-Based Triggers"],
    status: "Live",
  },
  {
    id: "calendar",
    title: "Event Calendar Intake Agent",
    badge: "LLM ORCHESTRATION",
    badgeColor: COLORS.blue,
    oneLiner: "Conversational agent that parses batched event listings from unstructured text and writes them into a multi-tab master calendar with venue-aware defaults and duplicate detection.",
    problem: "Event listings arrived as unstructured text batches: forwarded emails, Slack messages, spreadsheet dumps. Manual transcription into a complex Google Sheet with a non-obvious block structure, 23-column layout, multiple venue tabs, and protected regions. Per-venue operating hours had to be memorized.",
    design: "LLM agent (Claude) orchestrated by a structured system prompt enforcing a strict workflow: read venue config (single source of truth, never cached) → parse batch → enrich via Eventbrite fetch → fuzzy-match venues → present preview table → wait for explicit user confirmation → execute writes one row at a time → report summary. Hard allowlist of writable columns. Explicit denylist of protected tabs. 'Ask, never guess' rules for ambiguity.",
    stack: ["Claude (LLM Orchestration)", "Google Sheets API", "Eventbrite Web Fetch", "Structured System Prompts", "Fuzzy Matching"],
    status: "Live",
  },
  {
    id: "eventbrite",
    title: "Ticketing Platform Bulk Manager",
    badge: "MULTI-APP",
    badgeColor: COLORS.purple,
    oneLiner: "Three-app Flask platform for bulk ticket operations, pricing, attendee exports, and AI-powered natural language commands across 500+ event listings.",
    problem: "500+ individual event listings across two organizations, six vessel types, multiple time slots, six ticket tiers per listing. A single price change across one ticket category meant clicking through dozens of listings manually. Attendee export inconsistencies undermined operational trust.",
    design: "Three separate Flask apps, not monolithic (Recurring Manager, Single Manager, and Multi-Platform Manager), so a bug in one can't break the others. AI Bulk Operations module added as a Flask Blueprint for isolation: three-step safety process (Parse → Dry Run → Execute). Accepts natural language like 'Set VIP to $75'. Blueprint pattern means rollback = removing two lines of code.",
    stack: ["Python", "Flask", "Flask Blueprints", "Eventbrite REST API v3", "JavaScript", "JSON Data Store", "NLP Command Parsing", "Gunicorn"],
    status: "Live (2 of 3 apps)",
  },
  {
    id: "revenue",
    title: "Multi-Venue Revenue Reporting Pipeline",
    badge: "PRODUCTION",
    badgeColor: COLORS.green,
    oneLiner: "Google Forms → Apps Script pipeline routing nightly manager submissions across 11 venues with automated weekend consolidation.",
    problem: "Eleven venues reported nightly door and bar numbers by managers typing directly into shared spreadsheet tabs. No input validation, accidental formula overwrites, inconsistent formatting, and manual Monday reconciliation across all venues.",
    design: "Google Form as controlled input surface. onFormSubmit trigger routes submissions to correct venue tab via venue map, deliberately skipping formula columns (H, I) to preserve existing calculations. Special-case logic for vessel and event name fields. Monday 6AM consolidation trigger sweeps Wed–Sun data across all venue tabs into a global reporting sheet. Flexible date parser handles inconsistent manager input formats. Failures trigger email alerts with offending payload.",
    stack: ["Google Apps Script", "Google Forms", "SpreadsheetApp", "MailApp", "ScriptApp Triggers", "Timezone-Pinned Scheduling"],
    status: "Live",
  },
];

const APPS = [
  {
    title: "AI Image Generation Platform",
    description: "Per-user model training pipeline with guided prompt builder, multi-layer content moderation, and subscription billing.",
    stack: ["React", "TypeScript", "Express.js", "PostgreSQL", "Drizzle ORM", "Replicate API", "FLUX LoRA", "InsightFace", "Stripe", "OpenAI Moderation API", "Sharp"],
    status: "Prototype",
    highlights: ["Per-user LoRA fine-tuning pipeline", "Face verification (cosine similarity)", "45 scenes × 8 categories (484 variants)", "BIPA/CCPA/EU AI Act compliant privacy docs"],
  },
  {
    title: "AI-Powered Consumer Content App",
    description: "Sarcastic content engine with zodiac compatibility logic, share card generation, and investor-ready pitch materials.",
    stack: ["React", "Canvas API", "Notion API", "Python/openpyxl", "Google Fonts", "IntersectionObserver"],
    status: "MVP Complete",
    highlights: ["456-entry content database", "Instagram Stories share card generator", "3-scenario financial model", "Content production system in Notion"],
  },
  {
    title: "Mobile Consumer Discovery App",
    description: "Location-aware recommendation engine with safety scoring, real-time scheduling data, and ride-hailing deep links.",
    stack: ["React Native", "Expo", "Node.js", "Express", "Supabase", "PostgreSQL", "PostGIS"],
    status: "In Development",
    highlights: ["6-table relational database", "PostGIS geospatial queries", "JSONB vibe scheduling model", "Safety scoring system (4 dimensions)"],
  },
];

const OPS = [
  {
    title: "Multi-Site Security Hardening",
    description: "Investigated and remediated malware across multiple WordPress/Webflow properties. Deployed Sucuri firewall at DNS edge, Wordfence WAF at application layer, coordinated cross-party DNS migrations and nameserver dependencies. Navigated portal-only access constraints (no direct cPanel) with FTP-based workarounds.",
    stack: ["WordPress", "Webflow", "Sucuri", "Wordfence", "Cloudflare DNS", "Google Search Console"],
  },
  {
    title: "Email Infrastructure Remediation",
    description: "Diagnosed and resolved email deliverability crisis: SPF/DKIM/DMARC misconfiguration plus WordPress malware injecting spam. Migrated nameservers, identified fake_captcha malware in theme files, and restored sender reputation.",
    stack: ["SPF", "DKIM", "DMARC", "HostGator", "Cloudflare", "WordPress", "Sucuri"],
  },
];

const SYSTEMS = [
  {
    title: "Personal Knowledge Architecture",
    description: "105+ file Zettelkasten vault with YAML frontmatter, wikilinks, and cross-referenced project/entity/decision notes. Local AI integration via Ollama for batch queries, Claude for complex reasoning. Hybrid routing architecture designed for cost-efficient token usage.",
    stack: ["Obsidian", "Ollama", "Gemma 4", "Claude API", "Zettelkasten", "iCloud Sync"],
  },
  {
    title: "Weekly Event Aggregation Report",
    description: "Automated cross-spreadsheet aggregation of weekly event bookings across multiple venues. Time-triggered Monday reports with venue-specific matching logic and inline HTML email delivery.",
    stack: ["Google Apps Script", "Cross-Sheet Reads", "GmailApp", "HTML Email", "Time Triggers"],
  },
];

const SERVICES = [
  {
    name: "Command Center",
    subhead: "Your startup's entire operation, structured in Notion. Tasks, owners, milestones, and decisions in one system of record.",
    body: "Early teams don't fail for lack of vision; they fail because nobody can see who's doing what by when. I build the operating layer that fixes that: a Notion workspace architected around your actual workstreams, with companion databases for the things that always get lost (decisions, vendors, assets, contacts), a weekly milestone cadence, and documentation so the system survives without me.",
    lists: [
      {
        label: "What's included",
        items: [
          "Operations audit: how work actually moves through your team today",
          "Workspace architecture: pillars mapped to your real workstreams, task system with owners and priorities",
          "Companion databases scoped to what your team loses track of",
          "Weekly milestone cadence and review ritual, installed and rehearsed with your team",
          "Written runbook and a recorded walkthrough",
        ],
      },
    ],
    timeline: "2 to 3 weeks",
    proof: "I run this system live for a pre-launch consumer health startup: a 200+ task workspace across 9 pillars with 5 companion databases, coordinating a developer, designer, junior contributors, and medical and legal advisors against weekly milestones.",
  },
  {
    name: "The Outreach Engine",
    subhead: "Scraped from public data, AI-qualified, human-verified, loaded and ready to send.",
    body: "Buying lead lists gets you names. This gets you the right ones. I build a pipeline that pulls a public directory or data source, reads each prospect's actual website, and uses AI to judge whether they genuinely fit your criteria rather than just matching keywords. Anything the system isn't sure about goes to human review instead of a guess. You get a clean, verified list; if you want it, I also build the sending side.",
    lists: [
      {
        label: "Core scope: the qualified list",
        items: [
          "Source identification and full pull of the relevant public data",
          "AI classification against your real qualification criteria, not keywords",
          "Human review on every uncertain record",
          "Clean delivery in your format of choice (CRM, sheet, database)",
          "Optional recurring refresh that runs unattended and reports back to your workspace",
        ],
      },
      {
        label: "Extended scope: outreach-ready infrastructure",
        items: [
          "Dedicated sending domain with full email authentication (SPF, DKIM, DMARC)",
          "Mailbox warm-up",
          "Segmented send lists built from the qualified data",
        ],
      },
    ],
    timeline: "core list in 2 to 3 weeks depending on volume; extended scope quoted at discovery",
    proof: "For a pre-launch health platform, this pipeline narrowed 65,000+ national provider records to 6,000+ qualified specialists in about one week, replacing a review workstream the project plan had scoped at roughly 13 weeks. The recurring refresh still runs nightly, unattended. I also built the full sending infrastructure behind it, including a 706-practice segmented pilot list.",
  },
  {
    name: "The Monday Report",
    subhead: "Your numbers land Monday morning. Nobody chases them.",
    body: "If your reporting depends on people remembering to type numbers into a shared spreadsheet, you don't have reporting; you have hope. I replace that with a controlled intake (a form your team can't break), validated routing to the right place every time, and a scheduled consolidation that sweeps everything into one report on a timer. When something fails, you get an alert with the offending submission attached, not a silent gap you discover a week later.",
    lists: [
      {
        label: "What's included",
        items: [
          "Controlled input surface replacing direct spreadsheet entry",
          "Validated routing with protection for your existing formulas and calculations",
          "Scheduled consolidation into a single reporting view",
          "Flexible input parsing so inconsistent human entry doesn't break the pipeline",
          "Failure alerts with the exact payload that caused them",
          "Documentation and team walkthrough",
        ],
      },
    ],
    timeline: "about 2 weeks",
    proof: "Built and ran this for a multi-venue operation: nightly submissions from 11+ venues routed automatically, with a Monday 6AM consolidation that eliminated manual reconciliation entirely.",
  },
  {
    name: "Zero Hand-Entry",
    subhead: "Unstructured emails, messages, and forms, parsed into your system of record. Nothing typed by hand again.",
    body: "Information arrives messy: forwarded emails, chat messages, spreadsheet dumps. Someone on your team retypes it all into the real system, and errors ride along. I build an AI intake layer that parses those batches into structured records, shows you a preview of exactly what it wants to write, and only writes after you confirm. It works from a hard allowlist of what it's permitted to touch, and when something is ambiguous it asks instead of guessing.",
    lists: [
      {
        label: "What's included",
        items: [
          "Intake agent configured for your sources and your system of record",
          "Preview-and-confirm gate before anything is written",
          "Hard allowlist of writable fields; protected areas the system cannot touch",
          "Duplicate detection and ask-never-guess rules for ambiguity",
          "Documentation and team walkthrough",
        ],
      },
    ],
    timeline: "2 to 3 weeks",
    proof: "My intake agent for a multi-venue event operation reduced manual data entry from hours to minutes per batch, writing into a complex multi-tab calendar with protected regions the system was never permitted to modify.",
  },
  {
    name: "Agentic OS: Configuration + Install",
    badge: "FLAGSHIP",
    subhead: "An AI operating layer for your business, installed on the tools you already use, documented so your team runs it.",
    body: "This is the full engagement. Instead of one automation, I install an operating system: AI agents connected to your real tools (Google Workspace, Notion, your data), scoped to what they're allowed to do, with a dashboard your team actually uses. It starts with a structured discovery session that maps your domains, workflows, and highest-leverage automations; it ends with a documented handoff, not a dependency on me.",
    lists: [
      {
        label: "How it works",
        ordered: true,
        items: [
          { lead: "Discovery.", rest: " A structured deep-dive session plus a 33-question intake maps your domains, workflows, and where the time actually leaks." },
          { lead: "Knowledge base.", rest: " Your business context, structured so the AI layer works from your reality, not generic assumptions." },
          { lead: "Scope.", rest: " A written engagement plan prioritized by my blast radius and reversibility framework: low-risk, high-leverage automations first." },
          { lead: "Dashboard.", rest: " A simple interface for your team; buttons, not prompts." },
          { lead: "Install.", rest: " Agents and automations connected to your live tools, with scoped permissions and human-in-the-loop gates where errors are expensive." },
          { lead: "Handoff.", rest: " Runbook, training materials, and a walkthrough. You own the system." },
        ],
      },
    ],
    timeline: "typically 4 to 6 weeks from discovery to handoff, scoped per engagement",
    proof: "This is the same architecture I run my own operation on, and the same discipline behind the production systems above: 8+ automation systems shipped for a 500+ event, multi-venue operation, and delivery infrastructure for a pre-launch health platform, including an unattended pipeline that runs nightly under my self-hosted agent runner.",
  },
];

const ALL_TECH = [
  "Python", "JavaScript", "TypeScript", "React", "React Native",
  "Flask", "Express.js", "Node.js", "Expo",
  "PostgreSQL", "Supabase", "PostGIS", "Drizzle ORM",
  "Google Apps Script", "Google Sheets API", "Gmail API", "Drive Activity API",
  "Eventbrite API", "Replicate API", "Notion API", "Stripe API", "Google Places API",
  "Playwright", "FLUX LoRA", "InsightFace", "OpenAI Moderation API",
  "Claude (LLM Orchestration)", "Claude Code", "Ollama", "Gemma 4", "RAG Patterns",
  "Cloudflare", "Sucuri", "WordPress", "Webflow",
  "Canvas API", "Sharp", "Gunicorn", "Flask Blueprints",
  "EAS", "TestFlight", "Crawl4AI", "ScrapeGraphAI",
  "AWS EC2", "OpenAI Embeddings", "Bunny Stream", "HLS",
  "App Store Connect API", "Scrapling", "OpenRouter", "Smartlead", "Zustand",
  "Hermes", "Camoufox", "Outscraper", "OpenAI Batch API", "psycopg2", "systemd", "cron", "tmux", "Notion MCP", "Expo Router",
];

const COMPETENCIES = [
  {
    title: "Operations Leadership",
    bullets: [
      "Multi-venue operations across 500+ events per year",
      "P&L ownership and vendor management",
      "Hiring, staffing, and team enablement",
      "Process design and workflow mapping",
      "Operational analytics and reporting",
      "Cross-functional stakeholder communication",
    ],
  },
  {
    title: "AI & Automation",
    bullets: [
      "LLM orchestration and prompt design",
      "Human-in-the-loop system design",
      "Embeddings and semantic classification",
      "Agentic workflows over MCP integrations",
      "AI-assisted build execution with Claude Code",
      "Model routing across cloud and local inference",
    ],
  },
  {
    title: "Systems Architecture",
    bullets: [
      "Automation pipeline design",
      "API integration with OAuth and webhooks",
      "Data pipelines and rerun-safe migrations",
      "Web automation and scraping infrastructure",
      "Blast radius and reversibility assessment",
      "Documentation and runbooks",
    ],
  },
  {
    title: "Technical Program Delivery",
    bullets: [
      "Technical project management",
      "iOS release pipeline ownership (EAS, TestFlight)",
      "Notion systems of record",
      "Google Workspace automation",
      "Email infrastructure (SPF, DKIM, DMARC)",
      "Security remediation and DNS migration",
    ],
  },
];

// ── Components ──

function Badge({ text, color }) {
  return (
    <span style={{
      display: "inline-block",
      padding: "3px 10px",
      fontSize: "10px",
      fontWeight: 700,
      letterSpacing: "1.5px",
      textTransform: "uppercase",
      color: color || COLORS.accent,
      border: `1px solid ${color || COLORS.accent}`,
      borderRadius: "2px",
      fontFamily: "'JetBrains Mono', monospace",
    }}>{text}</span>
  );
}

function StatusDot({ status }) {
  const color = status === "Live" ? COLORS.green
    : status === "Prototype" || status === "MVP Complete" ? COLORS.accent
    : status.includes("In") ? COLORS.blue
    : COLORS.textMuted;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", color: COLORS.textMuted, fontFamily: "'JetBrains Mono', monospace" }}>
      <span style={{
        width: "6px", height: "6px", borderRadius: "50%", backgroundColor: color,
        boxShadow: `0 0 8px ${color}`,
      }} />
      {status}
    </span>
  );
}

function TechTag({ label }) {
  return (
    <span style={{
      display: "inline-block",
      padding: "3px 8px",
      fontSize: "11px",
      color: COLORS.textMuted,
      backgroundColor: COLORS.bgAlt,
      border: `1px solid ${COLORS.border}`,
      borderRadius: "2px",
      fontFamily: "'JetBrains Mono', monospace",
      letterSpacing: "0.3px",
    }}>{label}</span>
  );
}

function SectionLabel({ children }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: "16px", marginBottom: "48px",
    }}>
      <span style={{
        fontSize: "11px", fontWeight: 700, letterSpacing: "3px", textTransform: "uppercase",
        color: COLORS.accent, fontFamily: "'JetBrains Mono', monospace",
        whiteSpace: "nowrap",
      }}>{children}</span>
      <div style={{ flex: 1, height: "1px", backgroundColor: COLORS.border }} />
    </div>
  );
}

function CompetencyCard({ competency }) {
  return (
    <article className="competency-card" style={{
      backgroundColor: COLORS.card,
      border: `1px solid ${COLORS.border}`,
      borderRadius: "4px",
      padding: "28px",
    }}>
      <div style={{ width: "40px", height: "1px", backgroundColor: COLORS.accent, marginBottom: "18px" }} />
      <h3 style={{
        fontFamily: "'Cormorant Garamond', serif", fontSize: "18px", fontWeight: 600,
        color: COLORS.text, margin: "0 0 14px",
      }}>{competency.title}</h3>
      <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "6px" }}>
        {competency.bullets.map((bullet) => (
          <li key={bullet} style={{ display: "flex", alignItems: "baseline", gap: "10px", fontSize: "13px", lineHeight: 1.7, color: COLORS.textMuted }}>
            <span aria-hidden="true" style={{ width: "4px", height: "4px", flex: "0 0 4px", backgroundColor: COLORS.accent }} />
            <span>{bullet}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function ProjectCard({ project, index }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className="project-card"
      data-expanded={expanded}
      onClick={() => setExpanded(!expanded)}
      style={{
        backgroundColor: COLORS.card,
        border: `1px solid ${expanded ? COLORS.accentDim : COLORS.border}`,
        borderRadius: "4px",
        padding: "32px",
        cursor: "pointer",
        transition: "all 0.3s ease",
        animation: `fadeSlideIn 0.6s ease ${index * 0.1}s both`,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px", flexWrap: "wrap", gap: "8px" }}>
        <Badge text={project.badge} color={project.badgeColor} />
        <StatusDot status={project.status} />
      </div>

      <h3 style={{
        fontSize: "20px", fontWeight: 600, color: COLORS.text, margin: "0 0 12px 0",
        fontFamily: "'Cormorant Garamond', serif", letterSpacing: "0.5px",
      }}>{project.title}</h3>

      <p style={{ fontSize: "14px", lineHeight: 1.7, color: COLORS.textMuted, margin: "0 0 16px 0" }}>
        {project.oneLiner}
      </p>

      {project.note && (
        <p style={{ fontSize: "11.5px", lineHeight: 1.6, color: COLORS.textDim, fontStyle: "italic", margin: "-6px 0 16px 0" }}>
          {project.note}
        </p>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginBottom: expanded ? "24px" : "0" }}>
        {project.stack.slice(0, expanded ? project.stack.length : 4).map((t, i) => (
          <TechTag key={i} label={t} />
        ))}
        {!expanded && project.stack.length > 4 && (
          <span style={{ fontSize: "11px", color: COLORS.textDim, alignSelf: "center", marginLeft: "4px", fontFamily: "'JetBrains Mono', monospace" }}>
            +{project.stack.length - 4}
          </span>
        )}
      </div>

      {expanded && (
        <div style={{ animation: "fadeIn 0.3s ease" }}>
          <div style={{ borderTop: `1px solid ${COLORS.border}`, paddingTop: "24px" }}>
            {[
              { label: "Problem", text: project.problem },
              { label: "Architecture", text: project.design },
            ].map((section, i) => (
              <div key={i} style={{ marginBottom: i < 1 ? "20px" : "0" }}>
                <div style={{
                  fontSize: "10px", fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase",
                  color: COLORS.accent, marginBottom: "8px", fontFamily: "'JetBrains Mono', monospace",
                }}>
                  {section.label}
                </div>
                <p style={{ fontSize: "13px", lineHeight: 1.8, color: COLORS.textMuted, margin: 0 }}>
                  {section.text}
                </p>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "20px" }}>
            {project.stack.map((t, i) => <TechTag key={i} label={t} />)}
          </div>
        </div>
      )}

      <div style={{
        textAlign: "center", marginTop: "16px", fontSize: "11px", color: COLORS.textDim,
        fontFamily: "'JetBrains Mono', monospace",
      }}>
        {expanded ? "▲ collapse" : "▼ expand case study"}
      </div>
    </div>
  );
}

function AppCard({ app, index }) {
  return (
    <div style={{
      backgroundColor: COLORS.card,
      border: `1px solid ${COLORS.border}`,
      borderRadius: "4px",
      padding: "28px",
      animation: `fadeSlideIn 0.6s ease ${index * 0.1}s both`,
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: "8px" }}>
        <h3 style={{
          fontSize: "18px", fontWeight: 600, color: COLORS.text, margin: 0,
          fontFamily: "'Cormorant Garamond', serif",
        }}>{app.title}</h3>
        <StatusDot status={app.status} />
      </div>
      <p style={{ fontSize: "13px", lineHeight: 1.7, color: COLORS.textMuted, margin: "0 0 16px 0" }}>
        {app.description}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "16px" }}>
        {app.highlights.map((h, i) => (
          <span key={i} style={{
            fontSize: "11px", color: COLORS.accent, padding: "4px 10px",
            backgroundColor: COLORS.accentGlow, borderRadius: "2px",
            fontFamily: "'JetBrains Mono', monospace",
          }}>↗ {h}</span>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
        {app.stack.map((t, i) => <TechTag key={i} label={t} />)}
      </div>
    </div>
  );
}

function OpsCard({ item, index }) {
  return (
    <div style={{
      backgroundColor: COLORS.card,
      border: `1px solid ${COLORS.border}`,
      borderRadius: "4px",
      padding: "24px",
      animation: `fadeSlideIn 0.6s ease ${index * 0.1}s both`,
    }}>
      <h4 style={{
        fontSize: "16px", fontWeight: 600, color: COLORS.text, margin: "0 0 10px 0",
        fontFamily: "'Cormorant Garamond', serif",
      }}>{item.title}</h4>
      <p style={{ fontSize: "13px", lineHeight: 1.7, color: COLORS.textMuted, margin: "0 0 14px 0" }}>
        {item.description}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
        {item.stack.map((t, i) => <TechTag key={i} label={t} />)}
      </div>
    </div>
  );
}

function ServiceCard({ service, index }) {
  const labelStyle = {
    fontSize: "10px", fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase",
    color: COLORS.accent, marginBottom: "10px", fontFamily: "'JetBrains Mono', monospace",
  };
  return (
    <div style={{
      backgroundColor: COLORS.card,
      border: `1px solid ${COLORS.border}`,
      borderRadius: "4px",
      padding: "32px",
      animation: `fadeSlideIn 0.6s ease ${index * 0.1}s both`,
    }}>
      {service.badge && (
        <div style={{ marginBottom: "16px" }}>
          <Badge text={service.badge} color={COLORS.accent} />
        </div>
      )}

      <h3 style={{
        fontSize: "22px", fontWeight: 600, color: COLORS.text, margin: "0 0 10px 0",
        fontFamily: "'Cormorant Garamond', serif", letterSpacing: "0.5px",
      }}>{service.name}</h3>

      <p style={{
        fontSize: "14px", lineHeight: 1.6, color: COLORS.textMuted, fontStyle: "italic",
        margin: "0 0 18px 0",
      }}>{service.subhead}</p>

      <p style={{ fontSize: "14px", lineHeight: 1.7, color: COLORS.textMuted, margin: "0 0 24px 0" }}>
        {service.body}
      </p>

      {service.lists.map((list, li) => (
        <div key={li} style={{ marginBottom: "24px" }}>
          <div style={labelStyle}>{list.label}</div>
          {list.ordered ? (
            <ol style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "10px", margin: 0, padding: 0 }}>
              {list.items.map((item, ii) => (
                <li key={ii} style={{
                  display: "flex", alignItems: "baseline", gap: "10px",
                  fontSize: "12px", lineHeight: 1.7, color: COLORS.textMuted,
                  fontFamily: "'JetBrains Mono', monospace",
                }}>
                  <span aria-hidden="true" style={{ flex: "0 0 auto", color: COLORS.accent }}>{ii + 1}.</span>
                  <span>
                    <span style={{ color: COLORS.text, fontWeight: 700 }}>{item.lead}</span>{item.rest}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "9px", margin: 0, padding: 0 }}>
              {list.items.map((item, ii) => (
                <li key={ii} style={{
                  display: "flex", alignItems: "baseline", gap: "10px",
                  fontSize: "12px", lineHeight: 1.7, color: COLORS.textMuted,
                  fontFamily: "'JetBrains Mono', monospace",
                }}>
                  <span aria-hidden="true" style={{ width: "4px", height: "4px", flex: "0 0 4px", backgroundColor: COLORS.accent, alignSelf: "center" }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}

      <div style={{ marginBottom: "18px" }}>
        <div style={labelStyle}>Timeline</div>
        <p style={{ fontSize: "13px", lineHeight: 1.7, color: COLORS.textMuted, margin: 0 }}>
          {service.timeline}
        </p>
      </div>

      <div style={{ marginBottom: "24px" }}>
        <div style={labelStyle}>Proof</div>
        <p style={{ fontSize: "13px", lineHeight: 1.7, color: COLORS.textMuted, margin: 0 }}>
          {service.proof}
        </p>
      </div>

      <a href="https://calendar.app.google/JE6vugTzXoDWv8cx9" target="_blank" rel="noopener noreferrer" style={{
        fontSize: "12px", letterSpacing: "2px", textTransform: "uppercase",
        fontFamily: "'JetBrains Mono', monospace", color: COLORS.accent, fontWeight: 600,
      }}>Book a Call.</a>
    </div>
  );
}

// ── Main ──

export default function Portfolio() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div style={{ backgroundColor: COLORS.bg, color: COLORS.text, minHeight: "100vh", fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=DM+Sans:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500;700&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; }
        ::selection { background: ${COLORS.accent}; color: ${COLORS.bg}; }

        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes lineGrow {
          from { width: 0; }
          to { width: 60px; }
        }
        @keyframes subtleGlow {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.7; }
        }

        a { color: ${COLORS.accent}; text-decoration: none; transition: opacity 0.2s; }
        .nav-link {
          font-size: 11px; letter-spacing: 2px; text-transform: uppercase;
          color: ${COLORS.textMuted}; font-family: 'JetBrains Mono', monospace;
          cursor: pointer; transition: color 0.2s; background: none; border: none; padding: 0;
        }
        .hero { min-height: 100vh; min-height: 100svh; }
        .responsive-grid { grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr)); }
        .mobile-nav-items { display: none; }

        @media (hover: hover) and (pointer: fine) {
          a:hover { opacity: 0.8; }
          .nav-link:hover { color: ${COLORS.accent}; }
          .project-card[data-expanded="false"]:hover { border-color: ${COLORS.borderLight} !important; }
          .competency-card:hover { border-color: ${COLORS.accentDim} !important; }
          .tech-stack-tag:hover { border-color: ${COLORS.accentDim} !important; color: ${COLORS.accent} !important; }
        }

        @media (max-width: 640px) {
          .site-nav { padding: 14px 16px 10px !important; align-items: stretch !important; gap: 2px !important; }
          .nav-items { display: none !important; }
          .mobile-nav-items { display: flex; flex-direction: column; align-items: center; }
          .mobile-nav-row { display: flex; justify-content: center; align-items: center; gap: 16px; width: 100%; }
          .mobile-nav-row .nav-link { display: inline-flex; align-items: center; min-height: 32px; font-size: 9px; letter-spacing: 1px; }
        }

        @media (min-width: 641px) {
          .hero { min-height: auto; padding-top: clamp(140px, 15vh, 180px) !important; padding-bottom: 40px !important; }
          .competencies-section { padding-top: 40px !important; }
        }

        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
        }
      `}</style>

      {/* ── Nav ── */}
      <nav className="site-nav" aria-label="Primary navigation" style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
        backgroundColor: scrolled ? "rgba(10,10,10,0.95)" : "transparent",
        backdropFilter: scrolled ? "blur(12px)" : "none",
        borderBottom: scrolled ? `1px solid ${COLORS.border}` : "1px solid transparent",
        transition: "all 0.3s ease",
        padding: "16px 32px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
      }}>
        <span style={{
          fontSize: "14px", fontWeight: 600, letterSpacing: "3px", textTransform: "uppercase",
          color: COLORS.accent, fontFamily: "'JetBrains Mono', monospace",
        }}>DT</span>
        <div className="nav-items" style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
          {["Competencies", "Projects", "Services", "Apps", "Infrastructure", "Stack", "Contact"].map(s => (
            <button key={s} className="nav-link" onClick={() => {
              document.getElementById(s.toLowerCase())?.scrollIntoView({ behavior: "smooth" });
            }}>{s}</button>
          ))}
          <a className="nav-link" href="/Denise-Torres-Resume-2026.pdf" download>Resume</a>
        </div>
        <div className="mobile-nav-items" aria-label="Mobile navigation">
          <div className="mobile-nav-row">
            {["Competencies", "Projects", "Services", "Apps"].map(s => (
              <button key={s} className="nav-link" onClick={() => {
                document.getElementById(s.toLowerCase())?.scrollIntoView({ behavior: "smooth" });
              }}>{s}</button>
            ))}
          </div>
          <div className="mobile-nav-row">
            {["Infrastructure", "Stack", "Contact"].map(s => (
              <button key={s} className="nav-link" onClick={() => {
                document.getElementById(s.toLowerCase())?.scrollIntoView({ behavior: "smooth" });
              }}>{s}</button>
            ))}
            <a className="nav-link" href="/Denise-Torres-Resume-2026.pdf" download>Resume</a>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="hero" style={{ display: "flex", flexDirection: "column", justifyContent: "center",
        padding: "120px 32px 80px", maxWidth: "900px", margin: "0 auto",
        position: "relative",
      }}>
        <div style={{
          position: "absolute", top: "20%", right: "-10%", width: "300px", height: "300px",
          background: `radial-gradient(circle, ${COLORS.accentGlow} 0%, transparent 70%)`,
          animation: "subtleGlow 6s ease-in-out infinite", pointerEvents: "none",
        }} />

        <div style={{
          fontSize: "11px", letterSpacing: "4px", textTransform: "uppercase",
          color: COLORS.accentDim, fontFamily: "'JetBrains Mono', monospace",
          marginBottom: "24px", animation: "fadeSlideIn 0.6s ease 0.1s both",
        }}>
          Operations Leader · AI Automation · Systems Architect
        </div>

        <h1 style={{
          fontSize: "clamp(42px, 7vw, 72px)", fontWeight: 400, lineHeight: 1.1,
          fontFamily: "'Cormorant Garamond', serif", color: COLORS.text,
          marginBottom: "32px", animation: "fadeSlideIn 0.6s ease 0.2s both",
        }}>
          Denise Torres
        </h1>

        <div style={{
          width: "60px", height: "1px", backgroundColor: COLORS.accent, marginBottom: "32px",
          animation: "lineGrow 0.8s ease 0.4s both",
        }} />

        <p style={{
          fontSize: "18px", lineHeight: 1.8, color: COLORS.textMuted, maxWidth: "640px",
          animation: "fadeSlideIn 0.6s ease 0.5s both",
        }}>
          I'm an operator who builds with AI. I take the workflows that drain
          teams (manual data entry, reporting, intake, bulk updates) and replace
          them with systems that run themselves: AI agents with human-in-the-loop
          guardrails, automations built on the tools a business already uses, and
          reporting that lands on schedule without anyone chasing it. If it's
          repetitive, high-volume, and eating someone's time, I build the system
          that eliminates it.
        </p>

        <div style={{
          display: "flex", gap: "24px", marginTop: "40px", flexWrap: "wrap",
          animation: "fadeSlideIn 0.6s ease 0.7s both",
        }}>
          <a href="#contact" style={{
            padding: "12px 28px", fontSize: "12px", letterSpacing: "2px", textTransform: "uppercase",
            fontFamily: "'JetBrains Mono', monospace", color: COLORS.bg,
            backgroundColor: COLORS.accent, borderRadius: "2px", fontWeight: 600,
            transition: "all 0.2s", display: "inline-block",
          }}>Book a Call.</a>
          <a href="https://www.linkedin.com/in/torres-solutions" target="_blank" rel="noopener noreferrer" style={{
            padding: "12px 28px", fontSize: "12px", letterSpacing: "2px", textTransform: "uppercase",
            fontFamily: "'JetBrains Mono', monospace", color: COLORS.accent,
            border: `1px solid ${COLORS.accentDim}`, borderRadius: "2px",
            transition: "all 0.2s", display: "inline-block",
          }}>LinkedIn</a>
        </div>

        <div style={{
          marginTop: "48px", display: "flex", gap: "32px", flexWrap: "wrap",
          animation: "fadeSlideIn 0.6s ease 0.9s both",
        }}>
          {[
            { num: "15+", label: "Systems Shipped" },
            { num: "65K+", label: "Providers Scraped & Classified" },
            { num: "10+", label: "App Releases Shipped" },
          ].map((stat, i) => (
            <div key={i}>
              <div style={{ fontSize: "28px", fontWeight: 300, color: COLORS.accent, fontFamily: "'Cormorant Garamond', serif" }}>
                {stat.num}
              </div>
              <div style={{ fontSize: "10px", letterSpacing: "2px", textTransform: "uppercase", color: COLORS.textDim, fontFamily: "'JetBrains Mono', monospace" }}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Core Competencies ── */}
      <section id="competencies" className="competencies-section" style={{ padding: "80px 32px", maxWidth: "900px", margin: "0 auto" }}>
        <SectionLabel>Core Competencies</SectionLabel>
        <div className="responsive-grid" style={{ display: "grid", gap: "20px" }}>
          {COMPETENCIES.map((competency) => <CompetencyCard key={competency.title} competency={competency} />)}
        </div>
      </section>

      {/* ── Case Studies ── */}
      <section id="projects" style={{ padding: "80px 32px", maxWidth: "900px", margin: "0 auto" }}>
        <SectionLabel>Case Studies</SectionLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {PROJECTS.map((p, i) => <ProjectCard key={p.id} project={p} index={i} />)}
        </div>
      </section>

      {/* ── Services ── */}
      <section id="services" style={{ padding: "80px 32px", maxWidth: "900px", margin: "0 auto" }}>
        <SectionLabel>Services</SectionLabel>
        <p style={{ fontSize: "14px", lineHeight: 1.8, color: COLORS.textMuted, margin: "0 0 40px", maxWidth: "720px" }}>
          I package the systems I've already built and run in production into fixed-scope engagements. Every offer below follows the same rules I build by: human-in-the-loop where mistakes are expensive, proven on a small slice before it scales, and documented so your team runs it without me. Scope and pricing depend on your operation; every engagement starts with a discovery call.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {SERVICES.map((s, i) => <ServiceCard key={s.name} service={s} index={i} />)}
        </div>
      </section>

      {/* ── Apps In Progress ── */}
      <section id="apps" style={{ padding: "80px 32px", maxWidth: "900px", margin: "0 auto" }}>
        <SectionLabel>Product Development · In Progress</SectionLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {APPS.map((a, i) => <AppCard key={i} app={a} index={i} />)}
        </div>
      </section>

      {/* ── Operations & Infrastructure ── */}
      <section id="infrastructure" style={{ padding: "80px 32px", maxWidth: "900px", margin: "0 auto" }}>
        <SectionLabel>Operations & Infrastructure</SectionLabel>
        <div className="responsive-grid" style={{ display: "grid", gap: "20px" }}>
          {OPS.map((o, i) => <OpsCard key={i} item={o} index={i} />)}
        </div>

        <div style={{ marginTop: "40px" }}>
          <div style={{
            fontSize: "10px", fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase",
            color: COLORS.textDim, fontFamily: "'JetBrains Mono', monospace", marginBottom: "20px",
          }}>Systems & Knowledge Architecture</div>
          <div className="responsive-grid" style={{ display: "grid", gap: "20px" }}>
            {SYSTEMS.map((s, i) => <OpsCard key={i} item={s} index={i} />)}
          </div>
        </div>
      </section>

      {/* ── Tech Stack ── */}
      <section id="stack" style={{ padding: "80px 32px", maxWidth: "900px", margin: "0 auto" }}>
        <SectionLabel>Built With</SectionLabel>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {ALL_TECH.map((t, i) => (
            <span key={i} className="tech-stack-tag" style={{
              display: "inline-block", padding: "8px 14px", fontSize: "12px",
              color: COLORS.textMuted, backgroundColor: COLORS.card,
              border: `1px solid ${COLORS.border}`, borderRadius: "2px",
              fontFamily: "'JetBrains Mono', monospace", letterSpacing: "0.3px",
              transition: "all 0.2s", cursor: "default",
              animation: `fadeSlideIn 0.4s ease ${i * 0.02}s both`,
            }}
            >{t}</span>
          ))}
        </div>
      </section>

      {/* ── Contact ── */}
      <section id="contact" style={{
        padding: "80px 32px 120px", maxWidth: "900px", margin: "0 auto", textAlign: "center",
      }}>
        <SectionLabel>Contact</SectionLabel>
        <h2 style={{
          fontSize: "36px", fontWeight: 400, fontFamily: "'Cormorant Garamond', serif",
          color: COLORS.text, marginBottom: "16px",
        }}>Let's build something.</h2>
        <p style={{ fontSize: "14px", lineHeight: 1.7, color: COLORS.textMuted, margin: "0 auto 40px", maxWidth: "640px" }}>
          Whether you're scoping one of the services above, a contract build, or an operations role, the conversation starts with a 30-minute call. If it's a fit, we'll know quickly.
        </p>
        <a href="https://calendar.app.google/JE6vugTzXoDWv8cx9" target="_blank" rel="noopener noreferrer" style={{
          padding: "12px 28px", fontSize: "12px", letterSpacing: "2px", textTransform: "uppercase",
          fontFamily: "'JetBrains Mono', monospace", color: COLORS.bg, backgroundColor: COLORS.accent,
          borderRadius: "2px", fontWeight: 600, display: "inline-block",
        }}>Book a Call.</a>
        <div style={{ display: "flex", justifyContent: "center", gap: "32px", flexWrap: "wrap", marginTop: "32px" }}>
          <a href="mailto:deetorres.tech@gmail.com" style={{ fontSize: "13px", fontFamily: "'JetBrains Mono', monospace", color: COLORS.accent }}>deetorres.tech@gmail.com</a>
          <a href="https://www.linkedin.com/in/torres-solutions" target="_blank" rel="noopener noreferrer" style={{ fontSize: "13px", fontFamily: "'JetBrains Mono', monospace", color: COLORS.accent }}>LinkedIn</a>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={{
        borderTop: `1px solid ${COLORS.border}`, padding: "24px 32px",
        textAlign: "center", fontSize: "11px", color: COLORS.textDim,
        fontFamily: "'JetBrains Mono', monospace", letterSpacing: "1px",
      }}>
        © 2026 Denise Torres · Built with intent, not templates.
      </footer>
    </div>
  );
}
