# 📚 Knowledge Vault Engine

![Next.js](https://img.shields.io/badge/Next.js-UI-black.svg)
![Node.js](https://img.shields.io/badge/Node.js-18.x-green.svg)
![Redis](https://img.shields.io/badge/Redis-Job%20Queue-red.svg)
![BullMQ](https://img.shields.io/badge/BullMQ-Powered-orange.svg)

**Knowledge Vault Engine** is a stunning, highly scalable read-it-later application powered by an event-driven distributed background job architecture.
It completely decouples heavy, long-running processing tasks (like AI text analysis, Cloudflare bypassing, and smart image cropping) from the main API thread, allowing the gorgeous Next.js frontend to remain instantly responsive.

## ✨ Premium Features

- **📖 Immersive Reader Mode**: Converts messy, ad-filled web pages into a beautiful, native distraction-free reading overlay.
- **🎧 AI Audio Summaries**: Utilizes native browser Web Speech API to read automated AI extractive summaries out loud.
- **🔍 Real-Time Search & Tag Filtering**: Instantly filters articles via dynamically generated tags and text snippets.
- **⚡ Zero-Polling WebSocket UI**: Instantly pushes new articles into the React grid the exact millisecond background workers finish processing them.

## 🚀 Core Architecture

The Knowledge Vault uses a modern microservices approach:

1. **Next.js Dashboard**: A stunning, glassmorphism-inspired UI that submits links and maintains a live WebSocket connection for real-time updates.
2. **Express API Server**: Receives links, serves static high-res thumbnails, saves state to **PostgreSQL**, and pushes tasks to **Redis** using **BullMQ**.
3. **Node.js Worker Node(s)**: Listens to the Redis queue, pulls tasks asynchronously, uses Puppeteer to bypass bot-protections, extracts semantics, and intelligently crops photos.

```mermaid
graph LR
    UI[Next.js Knowledge Vault] -->|HTTP POST URL| API(Express API)
    UI <-->|WebSocket| API
    API -->|Save State| DB[(PostgreSQL)]
    API -->|Enqueue Jobs| Redis((Redis Queue))
    Redis -->|Dequeue| Worker[BullMQ Worker Nodes]
    Worker -->|Scrape & Analyze| Web[(External Sites)]
    Worker -->|Update DB| DB
    Worker -->|Emit Status| Redis
```

## 💎 Powerful Background Processors

Knowledge Vault includes 2 intelligent, production-ready worker engines running asynchronously:

- 🔮 **AI Text Analytics (`analyze_text`)**
  - Defeats WAF blockades (like Cloudflare) using an automated Puppeteer HTTP fallback.
  - Mathematically calculates **Lexical Density**, **Reading Complexity Level**, and **Sentiment** (Positive/Negative).
  - Automatically generates an **Extractive Summary** and extracts Top Keywords by algorithmic DOM scoring.

- 🔲 **Smart Image Resizer (`generate_thumbnail`)**
  - Scrapes `og:image` metadata safely via headless browsers.
  - Implements Sharp's **Entropy Algorithm** to automatically find the most "interesting" subject in a photo (e.g. a face off-center) and perfectly crops an optimized WebP thumbnail around it.
  - Automatically generates **Microscopic blur-placeholders** for React skeleton loaders and extracts dominant Hex colors.

## 🚧 Enterprise-Grade Resilience

- **Concurrency Limiting**: The Worker is hard-coded to a strict `concurrency` block. Heavy Puppeteer windows wait sequentially.
- **Exponential Backoff**: Transient network errors? The Queue automatically intercepts errors and retries up to 3 times before failing gracefully over WebSockets.

## 💻 Getting Started

### 1. Boot up the Database Cluster

Ensure Docker is installed, then start the detached Redis and PostgreSQL instances:

```bash
cd docker
docker-compose up -d
```

### 2. Install Dependencies

Install all package dependencies simultaneously using npm workspaces:

```bash
npm install
```

### 3. Start the Whole Stack

Launch the Next.js UI, the Express Server, and the Background Worker all at once concurrently:

```bash
npm run dev:all
```

Navigate to `http://localhost:3001` (or port mapped output) to interact with your stunning new Knowledge Vault!
