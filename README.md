# ⚡ TaskFlow: Distributed Background Processing Engine

![TaskFlow Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![Node.js](https://img.shields.io/badge/Node.js-18.x-green.svg)
![Redis](https://img.shields.io/badge/Redis-Job%20Queue-red.svg)
![BullMQ](https://img.shields.io/badge/BullMQ-Powered-orange.svg)

**TaskFlow** is a highly scalable, event-driven distributed background job architecture.
It decouples heavy, long-running processing tasks from the main API thread, allowing the frontend to remain instantly responsive under massive workloads. It is capable of asynchronous web scraping, AI-style text analysis, and headless media processing.

## 🚀 Core Architecture

TaskFlow uses a modern microservices approach:

1.  **Next.js Dashboard**: Submits jobs and maintains a live, zero-polling WebSocket connection for real-time UI updates.
2.  **Express API Server**: Receives jobs, saves the initial state to **PostgreSQL**, and pushes the heavy tasks into **Redis** using **BullMQ**.
3.  **Node.js Worker Node(s)**: Listens to the Redis queue, pulls tasks off asynchronously, executes complex logic (concurrency-limited), and broadcasts completion statuses.

```mermaid
graph LR
    UI[Next.js Client] -->|HTTP POST| API(Express API)
    UI <-->|WebSocket| API
    API -->|Save State| DB[(PostgreSQL)]
    API -->|Enqueue Job| Redis((Redis Queue))
    Redis -->|Dequeue| Worker[BullMQ Worker]
    Worker -->|Update State| DB
    Worker -->|Emit Status| Redis
```

## 💎 Powerful Processors

TaskFlow includes 4 production-ready worker engines:

- 🕷️ **Web Scraper (`scrape_website`)**
  - Utilizes headless **Puppeteer** to bypass Cloudflare and render dynamic React/SPA websites.
  - Extracts all functional DOM links into structured JSON data.

- 🖼️ **Smart Image Resizer (`resize_image`)**
  - Consumes high-resolution external URLs or raw `data:image` Base64 buffers directly into physical memory.
  - Uses the **Sharp** C++ engine to optimize aspect ratios and flawlessly shrink massive 4K files into lightweight JPEGs without maxing out API RAM.

- 🔮 **AI Text Analytics (`analyze_text`)**
  - Rips pure visible text from dense websites (e.g., Wikipedia).
  - Mathematically calculates **Lexical Density**, **Reading Complexity Level**, and **Sentiment** (Positive/Negative).
  - Automatically generates an **Extractive Summary** by algorithmically scoring the highest impact sentences in the DOM.

- 🔲 **Thumbnail Generator (`generate_thumbnail`)**
  - Implements Sharp's **Entropy Algorithm** to automatically find the most "interesting" subject in a photo (e.g. a face off-center) and perfectly crops a 100x100 square around it.
  - Can fallback to intelligently scrape hidden `og:image` and `twitter:image` tags if handed a text-webpage link.
  - Automatically outputs hyper-compressed WebP files, Dominant CSS Hex Colors, and Microscopic blur-placeholders for React skeleton loaders!

## 🚧 Enterprise-Grade Resilience

TaskFlow is built not to crash.

- **Concurrency Limiting**: The Worker is hard-coded to a strict `concurrency` block. If 10,000 jobs are submitted, it only spins up the CPU for exactly 5 at a time, ensuring zero server-side memory leaks.
- **Exponential Backoff**: Transient network errors? The Queue automatically intercepts errors and retries up to 3 times with exponentially increasing delays (1s \u2192 2s \u2192 4s) before abandoning the task.
- **True Real-time Events**: Long-polling is disabled. Global `QueueEvents` trigger instant WebSocket payloads directly to the active React client the exact millisecond a job is completed anywhere on the network.

## \uD83D\uDCBB Getting Started

### 1. Boot up the Database Cluster

Ensure Docker is installed and running, then start the detached Redis and PostgreSQL instances:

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

Navigate to `http://localhost:3000` to interact with the system!

---

_Architected by a passionate engineer focused on scalability and robust distributed backend architectures._
